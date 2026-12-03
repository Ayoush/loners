// Dodge engine (queimada): two halves, soft balls, catches, cemetery.
// Court players hit by a thrown ball go to the cemetery behind the
// opponents' line but can still throw from there. Last team standing wins.
import { ARENA_R, RUN, WALK, type Act, type GameEvent, type GameView } from '../protocol.ts';
import type { Ctx, Engine, GameDef } from './types.ts';
import { BALL_R, HAND_H, ballSpeed, isResting, launch, stepBall } from './ballistics.ts';

export const DODGE_ID = 'dodge';
export const CATCH_WINDOW = 0.4;
export const CATCH_RADIUS = 3.5;

export interface DodgeBall { x: number; y: number; z: number; vx: number; vy: number; vz: number; flying: boolean; holder: string | null; thrower: string | null }
export interface DodgeBot { t: number; tx: number; tz: number; catchT: number }

export interface DodgeS {
  order: string[];
  team: Record<string, 'A' | 'B'>;
  out: string[];
  balls: DodgeBall[];
  left: number;
  mem: Record<string, DodgeBot>;
  pend: GameEvent[]; // act-time moments, drained at the next step (see drain)
  pendMove: { id: string; x: number; z: number }[]; // act-time teleports
  over: boolean;
  winners: string[];
}

// Act-time moments must survive to the next step: the table clears its
// outbox at the start of every tick, so anything emitted or moved
// synchronously from an act (a human throw or catch lands between ticks)
// would never reach the browsers. Queue them in state and drain at step().
function drain(s: DodgeS, ctx: Ctx): void {
  if (s.pendMove.length > 0) {
    const ms = s.pendMove;
    s.pendMove = [];
    for (const m of ms) ctx.move(m.id, m.x, m.z);
  }
  if (s.pend.length === 0) return;
  const ps = s.pend;
  s.pend = [];
  for (const e of ps) ctx.emit(e);
}

function num(x: unknown, fb: number): number {
  return typeof x === 'number' && Number.isFinite(x) ? x : fb;
}

function clamp(v: number, lo: number, hi: number): number {
  if (!Number.isFinite(v)) return lo;
  return Math.min(hi, Math.max(lo, v));
}

function live(s: DodgeS): string[] {
  return s.order.filter((id) => s.team[id] !== undefined);
}

function court(s: DodgeS): string[] {
  return live(s).filter((id) => !s.out.includes(id));
}

function foes(s: DodgeS, id: string): string[] {
  const t = s.team[id];
  return court(s).filter((x) => s.team[x] !== t);
}

function homeZ(s: DodgeS, id: string): number {
  return s.team[id] === 'A' ? 10 : -10;
}

function inCemetery(s: DodgeS, id: string, x: number, z: number): boolean {
  if (!s.out.includes(id)) return false;
  return s.team[id] === 'A' ? z < -16.5 : z > 16.5;
}

function sendToCemetery(s: DodgeS, ctx: Ctx, id: string): void {
  if (!s.out.includes(id)) s.out.push(id);
  const x = (s.out.length % 3) * 2 - 2;
  ctx.move(id, x, s.team[id] === 'A' ? -18.5 : 18.5);
}

function posOf(ctx: Ctx, id: string): { x: number; z: number; yaw: number } | null {
  const p = ctx.pos.get(id);
  if (!p) return null;
  return { x: num(p.x, 0), z: num(p.z, 0), yaw: num(p.yaw, 0) };
}

export const engine: Engine<DodgeS> = {
  id: DODGE_ID,

  start(ctx: Ctx): DodgeS {
    const s: DodgeS = {
      order: [...ctx.ids], team: {}, out: [],
      balls: [
        { x: -2, y: BALL_R, z: 0, vx: 0, vy: 0, vz: 0, flying: false, holder: null, thrower: null },
        { x: 2, y: BALL_R, z: 0, vx: 0, vy: 0, vz: 0, flying: false, holder: null, thrower: null },
      ],
      left: Math.max(20, num(ctx.def.secs, 120)),
      mem: {}, pend: [], pendMove: [], over: false, winners: [],
    };
    s.order.forEach((id, i) => { s.team[id] = i % 2 === 0 ? 'A' : 'B'; });
    let ai = 0;
    let bi = 0;
    for (const id of live(s)) {
      if (s.team[id] === 'A') { ai++; ctx.move(id, -4 + ai * 2.5, 6 + (ai % 2) * 3); }
      else { bi++; ctx.move(id, -4 + bi * 2.5, -6 - (bi % 2) * 3); }
    }
    ctx.emit({ e: 'start' });
    return s;
  },

  act(s: DodgeS, id: string, a: Act, ctx: Ctx): void {
    if (s.over || typeof id !== 'string' || !s.team[id]) return;
    if (!a || typeof a.a !== 'string') return;
    // Between ticks the table outbox is cleared, so act-time moments and
    // teleports queue in state and go out with the next step (see drain).
    const qc: Ctx = {
      ...ctx,
      emit: (e) => { s.pend.push(e); },
      move: (mid, x, z) => { s.pendMove.push({ id: mid, x, z }); },
    };
    if (a.a === 'throw') {
      const b = s.balls.find((bb) => bb.holder === id && !bb.flying);
      if (!b) return;
      const yaw = num(a.yaw, NaN);
      const power = clamp(num(a.power, NaN), 0, 1);
      if (!Number.isFinite(yaw) || !Number.isFinite(num(a.power, NaN))) return;
      const p = posOf(ctx, id);
      if (!p) return;
      let y = yaw;
      const spd = 5 + power * 11;
      let best: string | null = null;
      let bestAng = 0.2;
      for (const f of foes(s, id)) {
        const fp = posOf(ctx, f);
        if (!fp) continue;
        const want = Math.atan2(fp.x - p.x, fp.z - p.z);
        const off = Math.abs(((yaw - want + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
        if (off < bestAng) { bestAng = off; best = f; }
      }
      if (best) {
        const fp = posOf(ctx, best);
        if (fp) {
          const d = Math.hypot(fp.x - p.x, fp.z - p.z);
          const t = d / Math.max(4, spd);
          y = Math.atan2(fp.x + Math.sin(fp.yaw) * RUN * 0.6 * t - p.x, fp.z + Math.cos(fp.yaw) * RUN * 0.6 * t - p.z);
        }
      }
      const v = launch(y, 0.18, power);
      b.x = p.x; b.y = HAND_H; b.z = p.z;
      b.vx = v.x; b.vy = v.y; b.vz = v.z;
      b.flying = true;
      b.holder = null;
      b.thrower = id;
      qc.emit({ e: 'throw', id });
      return;
    }
    if (a.a === 'catch') {
      const p = posOf(ctx, id);
      if (!p || s.out.includes(id)) return;
      for (const b of s.balls) {
        if (!b.flying || !b.thrower || s.team[b.thrower] === s.team[id]) continue;
        const sp = ballSpeed(b);
        if (sp < 2) continue;
        const dx = p.x - b.x;
        const dy = HAND_H - b.y;
        const dz = p.z - b.z;
        const t = (dx * b.vx + dy * b.vy + dz * b.vz) / (sp * sp);
        if (!(t >= 0) || t > CATCH_WINDOW) continue;
        const mx = b.x + b.vx * t - p.x;
        const my = b.y + b.vy * t - HAND_H;
        const mz = b.z + b.vz * t - p.z;
        if (Math.hypot(mx, my, mz) > 1.4) continue;
        const thrower = b.thrower;
        b.flying = false;
        b.vx = 0; b.vy = 0; b.vz = 0;
        b.x = p.x; b.y = BALL_R; b.z = p.z;
        b.thrower = null;
        sendToCemetery(s, qc, thrower);
        qc.emit({ e: 'fx', name: 'catch', id, by: thrower });
        return;
      }
    }
  },

  step(s: DodgeS, ctx: Ctx): string[] | null {
    drain(s, ctx);
    if (s.over) return s.winners;
    s.left -= ctx.dt;
    for (const b of s.balls) {
      if (b.flying) {
        for (let i = 0; i < 3; i++) {
          stepBall(b, ctx.dt / 3);
          if (!(ballSpeed(b) > 3) || b.y > 2.2) continue;
          let hit: string | null = null;
          const mates = b.thrower ? s.team[b.thrower] : null;
          for (const f of court(s)) {
            if (mates !== null && s.team[f] === mates) continue;
            const fp = posOf(ctx, f);
            if (!fp) continue;
            if (Math.hypot(fp.x - b.x, fp.z - b.z) < 0.7) { hit = f; break; }
          }
          if (hit) {
            const by = b.thrower ?? 'x';
            b.flying = false;
            b.vx = 0; b.vy = 0; b.vz = 0;
            b.thrower = null;
            sendToCemetery(s, ctx, hit);
            ctx.emit({ e: 'hit', by, id: hit });
            break;
          }
        }
        const r = Math.hypot(b.x, b.z);
        if (b.flying && r > ARENA_R + 1) {
          const k = (ARENA_R - 0.5) / Math.max(0.01, r);
          b.x *= k; b.z *= k;
          b.flying = false; b.vx = 0; b.vy = 0; b.vz = 0;
        }
        if (b.flying && isResting(b)) {
          b.flying = false;
          b.thrower = null;
        }
      } else if (b.holder === null && (b.y > BALL_R + 0.03 || ballSpeed(b) >= 0.9)) {
        for (let i = 0; i < 3; i++) stepBall(b, ctx.dt / 3);
      }
    }
    if (!s.over) {
      for (const b of s.balls) {
        if (b.flying || b.holder !== null || !isResting(b)) continue;
        let taker: string | null = null;
        let takerD = 1;
        for (const id of court(s).concat(s.out)) {
          if (!s.team[id]) continue;
          const p = posOf(ctx, id);
          if (!p) continue;
          if (s.out.includes(id) && !inCemetery(s, id, p.x, p.z)) continue;
          const d = Math.hypot(p.x - b.x, p.z - b.z);
          if (d < takerD) { takerD = d; taker = id; }
        }
        if (taker) {
          b.holder = taker;
          b.thrower = null;
        }
      }
      for (const id of [...s.out]) {
        const p = posOf(ctx, id);
        if (p && !inCemetery(s, id, p.x, p.z) && court(s).length > 0) {
          const back = s.team[id] === 'A' ? -18.5 : 18.5;
          if (Math.abs(p.z - back) > 3) ctx.move(id, p.x * 0.9, back);
        }
      }
      const a = court(s).filter((id) => s.team[id] === 'A');
      const bb = court(s).filter((id) => s.team[id] === 'B');
      if (a.length === 0 || bb.length === 0) {
        s.over = true;
        s.winners = a.length > 0 ? [...a] : [...bb];
        ctx.emit({ e: 'over' });
      } else if (s.left <= 0) {
        s.over = true;
        s.winners = a.length === bb.length ? [] : a.length > bb.length ? [...a] : [...bb];
        ctx.emit({ e: 'over' });
      }
    }
    if (s.over) return s.winners;
    return null;
  },

  leave(s: DodgeS, id: string, ctx: Ctx): void {
    if (!s.team[id]) return;
    delete s.team[id];
    s.order = s.order.filter((x) => x !== id);
    s.out = s.out.filter((x) => x !== id);
    for (const b of s.balls) {
      if (b.holder === id) {
        b.holder = null;
        b.flying = false;
        b.vx = 0; b.vy = 0; b.vz = 0;
        b.thrower = null;
      }
      if (b.thrower === id) b.thrower = null;
    }
    if (!s.over) {
      const rest = live(s);
      if (rest.length === 0) { s.over = true; s.winners = []; }
      else {
        const a = rest.filter((x) => s.team[x] === 'A');
        const bb = rest.filter((x) => s.team[x] === 'B');
        if (a.length === 0 || bb.length === 0) {
          // The table's endRound announces the round; an emit here would be
          // wiped with the rest of the between-tick outbox, then doubled.
          s.over = true;
          s.winners = [...rest];
        }
      }
    }
  },

  bots(s: DodgeS, ids: string[], ctx: Ctx): void {
    for (const id of ids) {
      if (!s.team[id]) continue;
      const p = posOf(ctx, id);
      if (!p) continue;
      const m = s.mem[id] ?? (s.mem[id] = { t: ctx.rng() * 0.6, tx: p.x, tz: homeZ(s, id), catchT: 0 });
      m.t -= ctx.dt;
      m.catchT -= ctx.dt;
      const isOut = s.out.includes(id);
      const held = s.balls.find((b) => b.holder === id && !b.flying);
      if (held) {
        let foe: string | null = null;
        let foeD = Infinity;
        for (const f of foes(s, id)) {
          const fp = posOf(ctx, f);
          if (!fp) continue;
          const d = Math.hypot(fp.x - p.x, fp.z - p.z);
          if (d < foeD) { foeD = d; foe = f; }
        }
        if (foe && foeD < 14) {
          if (foeD > 8) {
            const fp = posOf(ctx, foe);
            if (fp) ctx.steer(id, fp.x, fp.z, isOut ? RUN : WALK);
          } else if (m.t <= 0) {
            m.t = 1.4 + ctx.rng() * 1.2;
            const fp = posOf(ctx, foe);
            if (fp) {
              const want = Math.atan2(fp.x - p.x, fp.z - p.z);
              this.act(s, id, { a: 'throw', yaw: want + (ctx.rng() - 0.5) * 0.25, power: clamp((foeD - 1) / 13, 0.25, 0.85), n: 0 }, ctx);
            }
          }
        } else if (m.t <= 0 && foe) {
          m.t = 0.6;
          const fp = posOf(ctx, foe);
          if (fp) ctx.steer(id, fp.x, fp.z, isOut ? RUN : WALK);
        }
        continue;
      }
      let danger: DodgeBall | null = null;
      let dangerT = Infinity;
      for (const b of s.balls) {
        if (!b.flying || !b.thrower || s.team[b.thrower] === s.team[id]) continue;
        const sp = ballSpeed(b);
        if (sp < 2) continue;
        const dx = p.x - b.x;
        const dz = p.z - b.z;
        const t = (dx * b.vx + dz * b.vz) / (sp * sp);
        if (!(t > 0) || t > 0.7) continue;
        const mx = b.x + b.vx * t - p.x;
        const mz = b.z + b.vz * t - p.z;
        if (Math.hypot(mx, mz) < 1.6 && t < dangerT) { dangerT = t; danger = b; }
      }
      if (danger && !isOut) {
        if (dangerT < CATCH_WINDOW + 0.12 && m.catchT <= 0 && ctx.rng() < 0.45) {
          m.catchT = 1.2;
          this.act(s, id, { a: 'catch' }, ctx);
        } else if (danger) {
          const b = danger;
          const sp = Math.max(0.01, Math.hypot(b.vx, b.vz));
          const side = ((p.x - b.x) * b.vz - (p.z - b.z) * b.vx) > 0 ? 1 : -1;
          ctx.steer(id, p.x + (-b.vz / sp) * 2.4 * side, p.z + (b.vx / sp) * 2.4 * side, RUN);
        }
        continue;
      }
      const free = s.balls.find((b) => !b.flying && b.holder === null && isResting(b));
      if (free && !isOut) {
        const d = Math.hypot(free.x - p.x, free.z - p.z);
        const mine = s.balls.filter((b) => b.holder === id).length;
        if (d < 10 && mine === 0) {
          ctx.steer(id, free.x, free.z, RUN);
          continue;
        }
      }
      if (isOut) {
        if (m.t <= 0) {
          m.t = 1 + ctx.rng() * 2;
          m.tx = p.x + (ctx.rng() - 0.5) * 4;
          m.tz = (s.team[id] === 'A' ? -18.5 : 18.5) + (ctx.rng() - 0.5) * 2;
        }
        ctx.steer(id, m.tx, m.tz, 1.5);
        continue;
      }
      if (m.t <= 0) {
        m.t = 0.8 + ctx.rng() * 1.2;
        const shade = homeZ(s, id) + (ctx.rng() - 0.5) * 6;
        m.tx = (ctx.rng() - 0.5) * 16;
        m.tz = shade;
      }
      ctx.steer(id, m.tx, m.tz, 2.4);
    }
  },

  canMove(): boolean {
    return true;
  },

  maxSpeed(s: DodgeS, id: string): number {
    void s;
    return s.balls.some((b) => b.holder === id) ? WALK : RUN;
  },

  view(s: DodgeS, def: GameDef): Partial<GameView> {
    const first = s.balls[0] ?? null;
    return {
      game: def.id,
      engine: DODGE_ID,
      turn: null,
      data: {
        balls: s.balls.map((b) => ({ x: b.x, y: b.y, z: b.z, holder: b.holder, flying: b.flying, thrower: b.thrower })),
        catchWindow: CATCH_WINDOW,
      },
      kind: 'pakdam',
      phase: s.over ? 'over' : 'play',
      left: Math.max(0, s.left),
      round: 1,
      players: [...s.order],
      out: [...s.out],
      team: Object.fromEntries(live(s).map((id) => [id, s.team[id] === 'A' ? 'break' : 'guard'])) as Record<string, 'break' | 'guard'>,
      thrower: null,
      tries: 0,
      stones: [],
      ball: first ? { x: first.x, y: first.y, z: first.z, holder: first.holder } : null,
      score: { A: court(s).filter((id) => s.team[id] === 'A').length, B: court(s).filter((id) => s.team[id] === 'B').length },
      sides: { ...s.team } as Record<string, 'A' | 'B'>,
      winners: [...s.winners],
    };
  },
};
