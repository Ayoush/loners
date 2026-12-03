// One table, one game at a time: idle -> countdown (5 s, computer players
// walk in one by one) -> round -> over (8 s) -> next. Drives any Engine,
// owns the lobby, the seats, the round clock, the edge rule and the snapshot.
import { ARENA_R } from '../protocol.ts';
import type { Act, GameEvent, GameView, Phase } from '../protocol.ts';
import type { Ctx, Engine, GameDef, Pos } from './types.ts';
import { BOT_ACCEL, BOT_TURN, makePersona } from '../bots.ts';
import type { BotPersona } from '../bots.ts';

export const COUNTDOWN_S = 5;
export const OVER_S = 8;
export const EDGE_T = 4; // warnings 4..1, then placed back
export const EDGE_BACK_R = ARENA_R - 2;

// DEV-only fast rounds for QA: setDevSecs(40) caps the round clock at 40 s
// (catalog secs scaled down, never up) so full rounds finish fast in tests.
// The live room wires the page's ?secs= to this; engine tests call it
// directly. Null (the default) leaves catalog secs untouched.
let devSecs: number | null = null;
export function setDevSecs(n: number | null): void {
  devSecs = typeof n === 'number' && Number.isFinite(n) && n >= 5
    ? Math.min(600, Math.floor(n)) : null;
}
export function scaledSecs(secs: number): number {
  const s = Math.max(5, Math.floor(num(secs, 90)));
  return devSecs === null ? s : Math.min(s, devSecs);
}

/** Engines read their round clock from ctx.def.secs. The scaled copy keeps
 * engine verdicts (winners) firing under ?secs= instead of the table cutting
 * the round first with no winners. */
export function scaledDef(def: GameDef): GameDef {
  return { ...def, secs: scaledSecs(def.secs) };
}

export interface StepOut {
  events: GameEvent[];
  moves: { id: string; x: number; z: number }[];
  emotes: { id: string; e: string }[];
}

interface Nav { tx: number; tz: number; want: number; ptx: number; ptz: number; pwant: number; react: number; pauseT: number; spd: number }

export interface TableSnap {
  v: 1; defId: string; phase: Phase; left: number; round: number; t: number;
  order: string[]; specs: string[]; bots: string[]; managed: string[];
  pos: Record<string, Pos>; edge: Record<string, number>;
  nav: Record<string, Nav>; personas: Record<string, BotPersona>;
  botSeq: number; joinT: number; winners: string[]; S: unknown;
}

function num(x: unknown, fb: number): number {
  return typeof x === 'number' && Number.isFinite(x) ? x : fb;
}

function cleanPos(p: unknown): Pos | null {
  if (typeof p !== 'object' || p === null) return null;
  const o = p as Record<string, unknown>;
  const x = num(o.x, NaN), z = num(o.z, NaN);
  if (!Number.isFinite(x) || !Number.isFinite(z)) return null;
  return { x, z, yaw: num(o.yaw, 0), speed: num(o.speed, 0) };
}

function clampArena(x: number, z: number, margin: number): [number, number] {
  const max = Math.max(0.5, ARENA_R - margin);
  const r = Math.hypot(x, z);
  if (r > max) { const s = max / r; return [x * s, z * s]; }
  return [x, z];
}

function angDiff(a: number, b: number): number {
  return ((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
}

export class Table {
  def: GameDef;
  engine: Engine<unknown>;
  phase: Phase = 'idle';
  left = 0;
  round = 0;
  winners: string[] = [];
  private rng: () => number;
  private order: string[] = []; // humans in join order (players + spectators)
  private specs: string[] = []; // humans waiting for the next round
  private bots: string[] = []; // every computer player in the round
  private managed: string[] = []; // bots the table walks in and steers
  private pos = new Map<string, Pos>();
  private edge = new Map<string, number>();
  private warned = new Map<string, number>();
  private nav = new Map<string, Nav>();
  private personas = new Map<string, BotPersona>();
  private botSeq = 0;
  private joinT = 0;
  private t = 0;
  private S: unknown = null;
  private ctx: Ctx;
  private ctxIds: string[] = [];
  private ctxHumans = new Set<string>();
  private events: GameEvent[] = [];
  private emotes: { id: string; e: string }[] = [];
  private moves: { id: string; x: number; z: number }[] = [];
  private roundDef: GameDef;

  constructor(def: GameDef, engine: Engine<unknown>, rng: () => number) {
    this.def = def;
    this.engine = engine;
    this.rng = rng;
    const table = this;
    this.roundDef = scaledDef(def);
    this.ctx = {
      def: this.roundDef, ids: this.ctxIds, humans: this.ctxHumans,
      pos: this.pos as ReadonlyMap<string, Pos>,
      rng: () => table.rng(),
      dt: 0.1, t: 0,
      emit: (e) => { table.events.push(e); },
      move: (id, x, z) => { table.adoptMove(id, x, z); },
      steer: (id, x, z, speed) => { table.adoptSteer(id, x, z, speed); },
    };
  }

  humans(): string[] { return [...this.order]; }
  players(): string[] { return [...this.order.filter((id) => !this.specs.includes(id)), ...this.bots]; }
  isSpec(id: string): boolean { return this.specs.includes(id); }

  botStates(): Array<{ id: string; x: number; z: number; yaw: number; speed: number }> {
    const out: Array<{ id: string; x: number; z: number; yaw: number; speed: number }> = [];
    for (const id of this.bots) {
      const p = this.pos.get(id);
      if (p) out.push({ id, x: p.x, z: p.z, yaw: p.yaw, speed: p.speed });
    }
    return out;
  }

  posOf(id: string): Pos | null { return this.pos.get(id) ?? null; }

  maxSeats(): number { return this.def.seats[1] ?? 12; }
  fillN(): number { return this.def.fill; }

  join(id: string, human: boolean): void {
    if (typeof id !== 'string' || id === '') return;
    if (!human) return; // engines never add directly; the table walks bots in
    if (this.order.includes(id)) {
      // Rejoining mid-round from the waiting list stays waiting.
      return;
    }
    this.order.push(id);
    if (!this.pos.has(id)) this.pos.set(id, { x: 0, z: 0, yaw: 0, speed: 0 });
    if (this.phase === 'idle') this.startCountdown();
    else if (this.phase === 'countdown' || this.phase === 'over') {
      if (!this.specs.includes(id) && !this.active().includes(id)) this.specs.push(id);
      this.packLobby();
    } else if (!this.specs.includes(id)) {
      this.specs.push(id); // mid-round joiners wait for the next round
    }
  }

  leave(id: string): void {
    const oi = this.order.indexOf(id);
    if (oi >= 0) this.order.splice(oi, 1);
    const si = this.specs.indexOf(id);
    if (si >= 0) this.specs.splice(si, 1);
    const bi = this.bots.indexOf(id);
    if (bi >= 0) {
      this.bots.splice(bi, 1);
      const mi = this.managed.indexOf(id);
      if (mi >= 0) this.managed.splice(mi, 1);
      this.pos.delete(id);
      this.nav.delete(id);
    }
    if (this.S !== null) {
      try { this.engine.leave(this.S, id, this.ctx); } catch { /* the round goes on regardless */ }
    }
    this.edge.delete(id);
    this.warned.delete(id);
    if (this.order.length === 0) this.toIdle();
  }

  setPos(id: string, x: number, z: number, yaw: number, speed: number): void {
    if (!Number.isFinite(x) || !Number.isFinite(z)) return;
    let p = this.pos.get(id);
    if (!p) {
      p = { x: 0, z: 0, yaw: 0, speed: 0 };
      this.pos.set(id, p);
    }
    p.x = x; p.z = z;
    if (Number.isFinite(yaw)) p.yaw = yaw;
    p.speed = num(speed, 0);
  }

  act(id: string, a: Act): void {
    if (this.phase !== 'play' || this.S === null) return;
    if (!this.active().includes(id)) return; // spectators and outsiders sit out
    try { this.engine.act(this.S, id, a, this.ctx); } catch { /* illegal acts die silently */ }
  }

  swapDef(def: GameDef, engine: Engine<unknown>): void {
    if (this.phase !== 'over' && this.phase !== 'idle') return;
    this.def = def;
    this.engine = engine;
    this.roundDef = scaledDef(def);
    this.ctx.def = this.roundDef;
    this.S = null;
    this.winners = [];
  }

  step(dt: number): StepOut {
    // Arrays already hold what player acts emitted since the last tick: they ride out with this one.
    dt = Math.min(0.5, Math.max(0, num(dt, 0)));
    if (this.phase === 'countdown') {
      this.left -= dt;
      this.walkIn(dt);
      if (this.left <= 0) this.startRound();
    } else if (this.phase === 'play') {
      this.t += dt;
      this.left -= dt;
      const winners = this.safeStep(dt);
      if (winners !== null) {
        this.endRound(winners);
      } else if (this.left <= 0) {
        this.endRound([]);
      } else {
        this.edgeRule(dt);
        this.safeBots(dt);
        this.integrateBots(dt);
      }
    } else if (this.phase === 'over') {
      this.left -= dt;
      if (this.left <= 0) {
        if (this.order.length > 0) this.startCountdown();
        else this.toIdle();
      }
    }
    const out = { events: this.events, moves: this.moves, emotes: this.emotes };
    // Everything returned now is sent; the next step starts empty (acts after this point are kept).
    this.events = []; this.emotes = []; this.moves = [];
    return out;
  }

  view(): GameView {
    let part: Partial<GameView> = {};
    if (this.S !== null) {
      try { part = this.engine.view(this.S, this.def) ?? {}; } catch { part = {}; }
    }
    const active = this.active();
    let phase: Phase = this.phase;
    // Engines with their own opening countdown (cross, flag, jail) freeze
    // movement until it ends; surface it so the client shows the count and
    // the real seconds instead of a full timer over a frozen round.
    let left = Math.max(0, this.left);
    if (this.phase === 'play') {
      if (part.phase === 'break') phase = 'break';
      else if (part.phase === 'countdown') {
        phase = 'countdown';
        left = Math.max(0, num(part.left, this.left));
      }
    }
    return {
      game: this.def.id,
      engine: this.def.engine,
      turn: part.turn ?? null,
      data: part.data ?? {},
      kind: part.kind ?? 'pakdam',
      phase,
      left,
      round: this.round,
      players: active,
      it: part.it ?? [],
      frozen: part.frozen ?? [],
      out: part.out ?? [],
      team: part.team ?? {},
      thrower: part.thrower ?? null,
      tries: part.tries ?? 0,
      stones: part.stones ?? [],
      ball: part.ball ?? null,
      score: part.score ?? {},
      sides: part.sides ?? {},
      winners: this.phase === 'over' ? [...this.winners] : [],
    };
  }

  snapshot(): TableSnap {
    const pos: Record<string, Pos> = {};
    for (const [id, p] of this.pos) pos[id] = { ...p };
    const nav: Record<string, Nav> = {};
    for (const [id, n] of this.nav) nav[id] = { ...n };
    const personas: Record<string, BotPersona> = {};
    for (const [id, p] of this.personas) personas[id] = { ...p };
    const edge: Record<string, number> = {};
    for (const [id, t] of this.edge) edge[id] = t;
    let S: unknown = null;
    try { S = this.S === undefined ? null : JSON.parse(JSON.stringify(this.S)); } catch { S = null; }
    return {
      v: 1, defId: this.def.id, phase: this.phase, left: this.left, round: this.round, t: this.t,
      order: [...this.order], specs: [...this.specs], bots: [...this.bots], managed: [...this.managed],
      pos, edge, nav, personas, botSeq: this.botSeq, joinT: this.joinT,
      winners: [...this.winners], S,
    };
  }

  static restore(snap: TableSnap, def: GameDef, engine: Engine<unknown>, rng: () => number): Table {
    const t = new Table(def, engine, rng);
    const str = (v: unknown): v is string => typeof v === 'string' && v !== '';
    if (snap.phase === 'countdown' || snap.phase === 'play' || snap.phase === 'over') t.phase = snap.phase;
    t.left = num(snap.left, 0);
    t.round = Math.max(0, Math.floor(num(snap.round, 0)));
    t.t = num(snap.t, 0);
    t.order = Array.isArray(snap.order) ? snap.order.filter(str) : [];
    t.specs = Array.isArray(snap.specs) ? snap.specs.filter((s) => str(s) && t.order.includes(s)) : [];
    t.bots = Array.isArray(snap.bots) ? snap.bots.filter(str) : [];
    t.managed = Array.isArray(snap.managed) ? snap.managed.filter((s) => str(s) && t.bots.includes(s)) : [];
    t.pos = new Map();
    if (snap.pos && typeof snap.pos === 'object') {
      for (const [id, p] of Object.entries(snap.pos)) {
        const c = cleanPos(p);
        if (c && str(id)) t.pos.set(id, c);
      }
    }
    t.edge = new Map();
    if (snap.edge && typeof snap.edge === 'object') {
      for (const [id, e] of Object.entries(snap.edge)) {
        if (str(id) && Number.isFinite(e)) t.edge.set(id, e as number);
      }
    }
    t.nav = new Map();
    if (snap.nav && typeof snap.nav === 'object') {
      for (const [id, n] of Object.entries(snap.nav)) {
        if (str(id) && typeof n === 'object' && n !== null) t.nav.set(id, n as Nav);
      }
    }
    t.personas = new Map();
    if (snap.personas && typeof snap.personas === 'object') {
      for (const [id, p] of Object.entries(snap.personas)) {
        if (str(id) && typeof p === 'object' && p !== null) t.personas.set(id, p as BotPersona);
      }
    }
    t.botSeq = Math.max(0, Math.floor(num(snap.botSeq, 0)));
    t.joinT = num(snap.joinT, 0);
    t.winners = Array.isArray(snap.winners) ? snap.winners.filter(str) : [];
    try { t.S = snap.S === undefined ? null : JSON.parse(JSON.stringify(snap.S)); } catch { t.S = null; }
    if (t.phase !== 'idle' && t.order.length === 0) {
      t.phase = 'idle'; t.S = null; t.bots = []; t.managed = [];
    }
    return t;
  }

  private active(): string[] {
    if (this.phase === 'idle') return [];
    const humans = this.order.filter((id) => !this.specs.includes(id));
    return [...humans, ...this.bots];
  }

  private syncCtx(dt: number): void {
    this.ctxIds.length = 0;
    this.ctxHumans.clear();
    for (const id of this.active()) this.ctxIds.push(id);
    for (const id of this.order) this.ctxHumans.add(id);
    this.ctx.def = this.roundDef;
    this.ctx.dt = dt;
    this.ctx.t = this.t;
  }

  private startCountdown(): void {
    this.round += 1;
    this.phase = 'countdown';
    this.left = COUNTDOWN_S;
    this.winners = [];
    this.S = null;
    this.edge.clear();
    this.warned.clear();
    this.packLobby();
    this.joinT = 0.15;
  }

  // First seats go to the longest-waiting humans; the rest spectate.
  private packLobby(): void {
    const max = this.maxSeats();
    const seated = this.order.filter((id) => !this.specs.includes(id));
    if (seated.length > max) {
      for (const id of seated.slice(max)) {
        if (!this.specs.includes(id)) this.specs.push(id);
      }
    } else if (seated.length < max) {
      for (const id of [...this.specs]) {
        if (seated.length >= max) break;
        this.specs.splice(this.specs.indexOf(id), 1);
        seated.push(id);
      }
    }
  }

  private toIdle(): void {
    this.phase = 'idle';
    this.left = 0;
    this.S = null;
    this.bots = [];
    this.managed = [];
    this.specs = [];
    this.edge.clear();
    this.warned.clear();
    this.winners = [];
  }

  private walkIn(dt: number): void {
    const max = this.maxSeats();
    const target = Math.min(this.fillN(), max);
    const active = this.active().length;
    if (active >= target) { this.joinT = Math.max(this.joinT, 0); return; }
    this.joinT -= dt;
    if (this.joinT > 0) return;
    this.botSeq += 1;
    const id = `bot-${this.botSeq}`;
    this.bots.push(id);
    this.managed.push(id);
    const a = this.rng() * Math.PI * 2;
    const [x, z] = clampArena(Math.cos(a) * (ARENA_R - 1.5), Math.sin(a) * (ARENA_R - 1.5), 0.3);
    this.pos.set(id, { x, z, yaw: Math.atan2(-x, -z), speed: 0 });
    this.personas.set(id, makePersona(this.rng));
    this.nav.set(id, {
      tx: 0, tz: 0, want: 0, ptx: 0, ptz: 0, pwant: 0,
      react: 0.3, pauseT: 0, spd: 0,
    });
    this.moves.push({ id, x, z });
    this.joinT = 0.4 + this.rng() * 1.2;
  }

  private startRound(): void {
    this.packLobby();
    this.roundDef = scaledDef(this.def);
    this.t = 0;
    this.left = scaledSecs(this.def.secs);
    this.phase = 'play';
    this.syncCtx(0.1);
    try {
      this.S = this.engine.start(this.ctx);
    } catch {
      this.S = null;
      this.endRound([]);
      return;
    }
    this.events.push({ e: 'start' });
    // Engine placements (line-ups) go out as moves the room delivers.
    for (const [id, p] of this.pos) {
      if (this.active().includes(id)) this.moves.push({ id, x: p.x, z: p.z });
    }
  }

  private endRound(winners: string[]): void {
    // The frozen state feeds the over screen; the next countdown starts fresh.
    this.winners = [...winners];
    this.phase = 'over';
    this.left = OVER_S;
    this.edge.clear();
    this.warned.clear();
    this.events.push({ e: 'over' });
  }

  private safeStep(dt: number): string[] | null {
    if (this.S === null) return [];
    this.syncCtx(dt);
    try {
      const r = this.engine.step(this.S, this.ctx);
      return r;
    } catch {
      return []; // an engine exception ends the round with no winners, never the table
    }
  }

  private safeBots(dt: number): void {
    if (this.S === null) return;
    this.syncCtx(dt);
    try {
      this.engine.bots(this.S, [...this.managed], this.ctx);
      // Legacy bots wave and cheer; new engines have no emote channel.
      const d = (this.engine as unknown as {
        drainEmotes?: (s: unknown) => Array<{ id: string; e: string }>;
      }).drainEmotes;
      if (typeof d === 'function') {
        const list = d.call(this.engine, this.S) ?? [];
        for (const m of list) {
          if (m && typeof m.id === 'string' && m.id !== '') this.emotes.push({ id: m.id, e: String(m.e) });
        }
      }
    } catch { /* a bot bug must not stop the round */ }
  }

  // Outside the circle, with no advantage for it: warn 4..1, then bring back.
  private edgeRule(dt: number): void {
    if (this.def.board === true) return;
    for (const id of this.active()) {
      const p = this.pos.get(id);
      if (!p) continue;
      const r = Math.hypot(p.x, p.z);
      if (r <= ARENA_R) {
        if (this.edge.has(id)) { this.edge.delete(id); this.warned.delete(id); }
        continue;
      }
      const was = this.edge.get(id) ?? -1;
      if (was < 0) {
        this.edge.set(id, 0);
        this.warned.set(id, 4);
        this.events.push({ e: 'edge', id, left: 4 });
        continue;
      }
      const now = was + dt;
      this.edge.set(id, now);
      const stepNo = Math.floor(now);
      const last = this.warned.get(id) ?? 4;
      if (stepNo >= 1 && stepNo <= 3 && last > 4 - stepNo) {
        this.warned.set(id, 4 - stepNo);
        this.events.push({ e: 'edge', id, left: 4 - stepNo });
      }
      if (now >= EDGE_T) {
        const k = (EDGE_BACK_R / r) || 0;
        p.x *= k; p.z *= k;
        this.moves.push({ id, x: p.x, z: p.z });
        this.edge.delete(id);
        this.warned.delete(id);
      }
    }
  }

  private adoptMove(id: string, x: number, z: number): void {
    if (typeof id !== 'string' || id === '') return;
    if (!Number.isFinite(x) || !Number.isFinite(z)) return;
    let p = this.pos.get(id);
    if (!p) {
      p = { x: 0, z: 0, yaw: 0, speed: 0 };
      this.pos.set(id, p);
      if (!this.bots.includes(id) && !this.order.includes(id)) this.bots.push(id);
    }
    const [cx, cz] = clampArena(x, z, 0.3);
    const dx = cx - p.x, dz = cz - p.z;
    const moved = Math.hypot(dx, dz);
    if (moved > 1e-6) {
      p.yaw = Math.atan2(dx, dz);
      p.speed = moved / Math.max(1e-3, this.ctx.dt);
    } else {
      p.speed = 0;
    }
    p.x = cx; p.z = cz;
  }

  private adoptSteer(id: string, x: number, z: number, speed: number): void {
    if (typeof id !== 'string' || id === '') return;
    if (!this.managed.includes(id)) return; // people and engine-driven bots steer themselves
    if (!Number.isFinite(x) || !Number.isFinite(z)) return;
    let n = this.nav.get(id);
    if (!n) {
      n = { tx: 0, tz: 0, want: 0, ptx: 0, ptz: 0, pwant: 0, react: 0, pauseT: 0, spd: 0 };
      this.nav.set(id, n);
    }
    n.ptx = x; n.ptz = z; n.pwant = Math.max(0, num(speed, 0));
    const per = this.personas.get(id);
    if (n.react <= 0 && per) n.react = per.reactMin + this.rng() * (per.reactMax - per.reactMin);
  }

  private integrateBots(dt: number): void {
    if (dt <= 0) return;
    for (const id of this.managed) {
      const p = this.pos.get(id);
      const n = this.nav.get(id);
      const per = this.personas.get(id);
      if (!p || !n || !per) continue;
      if (this.S !== null) {
        try {
          if (!this.engine.canMove(this.S, id)) {
            n.spd = Math.max(0, n.spd - BOT_ACCEL * dt);
            p.speed = 0;
            continue;
          }
        } catch { /* a stuck bot still gets steering */
        }
      }
      if (n.react > 0) {
        n.react -= dt;
        if (n.react <= 0) { n.tx = n.ptx; n.tz = n.ptz; n.want = n.pwant; }
      }
      if (n.pauseT > 0) {
        n.pauseT -= dt;
        n.spd = Math.max(0, n.spd - BOT_ACCEL * dt);
        p.speed = 0;
        continue;
      }
      if (this.rng() < dt * 0.12) n.pauseT = 0.3 + this.rng() * 0.5; // look-around pause
      let cap = per.maxSpeed;
      if (this.S !== null) {
        try { cap = Math.min(cap, this.engine.maxSpeed(this.S, id)); } catch { /* keep going */ }
      }
      const dx = n.tx - p.x, dz = n.tz - p.z;
      const d = Math.hypot(dx, dz);
      const wantYaw = d > 1e-6 ? Math.atan2(dx, dz) : p.yaw;
      const turn = Math.max(-BOT_TURN * dt, Math.min(BOT_TURN * dt, angDiff(p.yaw, wantYaw)));
      p.yaw += turn;
      let want = Math.min(n.want, cap) * Math.min(1, d / 1.2);
      want *= Math.max(0.35, 1 - Math.abs(angDiff(p.yaw, wantYaw)) / 2.2);
      n.spd += Math.max(-BOT_ACCEL * dt, Math.min(BOT_ACCEL * dt, want - n.spd));
      if (!(n.spd > 0)) { n.spd = 0; p.speed = 0; continue; }
      const stepLen = n.spd * dt;
      const [nx, nz] = clampArena(p.x + Math.sin(p.yaw) * stepLen, p.z + Math.cos(p.yaw) * stepLen, 0.5);
      const moved = Math.hypot(nx - p.x, nz - p.z);
      p.x = nx; p.z = nz;
      p.speed = moved / dt;
    }
  }
}
