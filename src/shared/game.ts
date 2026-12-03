// Playground games: pakdam pakdai (tag) and vish amrit (freeze tag).
// Pure simulation: no IO, no clock, no Math.random. The Table (games/base.ts)
// drives rounds through the legacy adapter; step() ticks at 10 Hz and bots
// move with stepBots(). All positions live in the arena disc (centre 0,0);
// touches happen within TAG_DIST metres.
import { ARENA_R } from './protocol.ts';
import type { Emote, GameEvent, GameKind, GameView, Phase, PlayerState } from './protocol.ts';
import type { BotNav, BotPersona } from './bots.ts';

export type Rng = () => number;
export { stepBots } from './bots.ts';

export const TAG_DIST = 1.3;
const COUNTDOWN = 5;
const CHASE_TIME = 90;
const OVER_TIME = 8;
const FILL = 4; // pakdam + vish total players (humans + bots)

export interface GameState {
  kind: GameKind;
  phase: Phase;
  left: number;
  round: number;
  humans: string[];
  pending: string[];
  active: string[];
  bots: string[];
  botSeq: number;
  score: Record<string, number>;
  acc: Record<string, number>;
  freezes: Record<string, number>;
  den: string | null;
  prevDen: string | null;
  immunityT: number;
  dens: string[];
  frozen: string[];
  immune: Record<string, number>;
  lastDen: string[];
  humanDenDrought: number;
  autoFill: boolean; // false when the Table fills seats (legacy adapter)
  time: number;
  pos: Record<string, { x: number; z: number }>;
  needsPlace: string[];
  persona: Record<string, BotPersona>;
  nav: Record<string, BotNav>;
  botEmotes: { id: string; e: Emote }[];
  botQueue: string[]; // bots waiting to walk in during countdown
  botJoinT: number; // seconds until the next walk-in
  trimT: number; // staggers bots leaving when humans take their seats
  winners: string[];
}

function num(x: unknown, fb: number): number {
  return typeof x === 'number' && Number.isFinite(x) ? x : fb;
}

function clampArena(x: number, z: number, margin: number): [number, number] {
  x = num(x, 0); z = num(z, 0);
  const max = Math.max(0.5, ARENA_R - margin);
  const r = Math.hypot(x, z);
  if (r > max) { const s = max / r; x *= s; z *= s; }
  return [x, z];
}

function dist2(ax: number, az: number, bx: number, bz: number): number {
  return Math.hypot(ax - bx, az - bz);
}

function pick<T>(rng: Rng, arr: T[]): T | null {
  if (arr.length === 0) return null;
  return arr[Math.floor(rng() * arr.length) % arr.length] ?? null;
}

function removeId(arr: string[], id: string): void {
  const i = arr.indexOf(id);
  if (i >= 0) arr.splice(i, 1);
}

export function createGame(kind: GameKind): GameState {
  return {
    kind, phase: 'idle', left: 0, round: 0,
    humans: [], pending: [], active: [], bots: [], botSeq: 0,
    score: {}, acc: {}, freezes: {},
    den: null, prevDen: null, immunityT: 0,
    dens: [], frozen: [], immune: {}, lastDen: [], humanDenDrought: 0,
    autoFill: true, time: 0,
    pos: {}, needsPlace: [], persona: {}, nav: {}, botEmotes: [],
    botQueue: [], botJoinT: 0, trimT: 0, winners: [],
  };
}

export function view(g: GameState): GameView {
  return {
    game: g.kind,
    engine: 'legacy',
    turn: null,
    data: {},
    kind: g.kind,
    phase: g.phase,
    left: Math.max(0, num(g.left, 0)),
    round: g.round,
    players: [...g.active],
    it: g.kind === 'pakdam' ? (g.den ? [g.den] : []) : [...g.dens],
    frozen: [...g.frozen],
    out: [],
    team: {},
    thrower: null,
    tries: 0,
    stones: [],
    ball: null,
    score: { ...g.score },
    sides: {},
    winners: [...g.winners],
  };
}

export function joinGame(g: GameState, id: string): void {
  if (typeof id !== 'string' || id === '') return;
  if (g.humans.includes(id) || g.pending.includes(id)) return;
  g.humans.push(id);
  g.score[id] = g.score[id] ?? 0;
  g.acc[id] = 0;
  g.freezes[id] = g.freezes[id] ?? 0;
  // Pakdam runners can enter a live round at once; vish waits for it.
  if (g.kind === 'pakdam' && (g.phase === 'play' || g.phase === 'break')) {
    if (!g.active.includes(id)) {
      g.active.push(id);
      g.needsPlace.push(id);
    }
  } else if (g.phase === 'play' || g.phase === 'break') {
    g.pending.push(id);
  }
}

export function leaveGame(g: GameState, id: string): void {
  removeId(g.humans, id);
  removeId(g.pending, id);
  removeId(g.active, id);
  removeId(g.needsPlace, id);
  removeId(g.frozen, id);
  removeId(g.botQueue, id);
  delete g.pos[id];
  delete g.persona[id];
  delete g.nav[id];
  removeId(g.bots, id);
  if (g.kind === 'pakdam') {
    if (g.prevDen === id) { g.prevDen = null; g.immunityT = 0; }
    if (g.den === id) {
      g.prevDen = null; g.immunityT = 0;
      g.den = g.active[0] ?? null; // deterministic; never breaks the round
    }
  } else {
    removeId(g.dens, id);
    delete g.immune[id];
    if (g.dens.length === 0 && g.phase === 'play') {
      const cand = g.active.find((a) => !g.frozen.includes(a)) ?? null;
      if (cand) g.dens = [cand];
    }
  }
  delete g.score[id]; delete g.acc[id]; delete g.freezes[id];
  // Bots never play alone: no humans left means back to idle.
  if (g.humans.length === 0) toIdle(g);
}

function fillTarget(_g: GameState): number {
  return FILL;
}

// The Table (src/shared/games/base.ts) fills seats itself, one walk-in at a
// time, for every engine. The legacy adapter turns the internal fill off so
// the two never fight; it joins the table's bots through addBotGame instead.
export function setAutoFill(g: GameState, on: boolean): void {
  g.autoFill = on;
}

export function addBotGame(g: GameState, id: string): void {
  if (typeof id !== 'string' || id === '' || g.active.includes(id)) return;
  addBot(g, id);
}

function addBot(g: GameState, id: string): void {
  g.bots.push(id);
  g.active.push(id);
  g.score[id] = 0; g.acc[id] = 0; g.freezes[id] = 0;
}

function dropBot(g: GameState, id: string): void {
  removeId(g.bots, id);
  removeId(g.active, id);
  removeId(g.botQueue, id);
  delete g.score[id]; delete g.acc[id]; delete g.freezes[id];
  delete g.persona[id]; delete g.nav[id];
}

// Queue the missing bots; the countdown lets them walk in one at a time.
function enqueueBots(g: GameState): void {
  if (!g.autoFill) return;
  const target = fillTarget(g);
  while (g.active.length + g.botQueue.length < target) {
    g.botSeq += 1;
    const id = `bot-${g.botSeq}`;
    g.botQueue.push(id);
  }
  g.botJoinT = 0.15;
}

// One walk-in per 0.4-1.6 s, spawning at the arena edge.
function joinTick(g: GameState, dt: number, rng: Rng, moves: { id: string; x: number; z: number }[]): void {
  if (!g.autoFill) return;
  const target = fillTarget(g);
  g.botJoinT -= dt;
  while (g.botQueue.length > 0 && g.active.length < target && g.botJoinT <= 0) {
    const id = g.botQueue.shift() as string;
    addBot(g, id);
    const a = rng() * Math.PI * 2;
    const [x, z] = clampArena(Math.cos(a) * (ARENA_R - 1.5), Math.sin(a) * (ARENA_R - 1.5), 0.3);
    g.pos[id] = { x, z };
    moves.push({ id, x, z });
    g.botJoinT += 0.4 + rng() * 1.2;
  }
  if (g.botQueue.length === 0 || g.active.length >= target) g.botJoinT = Math.max(g.botJoinT, 0);
}

// Humans taking seats push bots out one at a time, never all at once.
function trimTick(g: GameState, dt: number): void {
  if (!g.autoFill) { g.trimT = 0; return; }
  const target = fillTarget(g);
  if (g.active.length <= target || g.bots.length === 0) { g.trimT = 0; return; }
  g.trimT -= dt;
  if (g.trimT <= 0) {
    g.trimT = 0.6;
    for (let i = g.active.length - 1; i >= 0; i--) {
      const id = g.active[i] as string;
      if (g.bots.includes(id)) { dropBot(g, id); break; }
    }
  }
}

function scatter(g: GameState, rng: Rng, ids: string[]): { id: string; x: number; z: number }[] {
  const moves: { id: string; x: number; z: number }[] = [];
  const placed: [number, number][] = [];
  for (const id of ids) {
    let x = 0, z = 0;
    for (let t = 0; t < 8; t++) {
      const a = rng() * Math.PI * 2;
      const r = 3 + Math.sqrt(rng()) * (ARENA_R - 5);
      x = Math.cos(a) * r; z = Math.sin(a) * r;
      if (placed.every(([px, pz]) => dist2(x, z, px, pz) > 2.5)) break;
    }
    [x, z] = clampArena(x, z, 1);
    placed.push([x, z]);
    g.pos[id] = { x, z };
    moves.push({ id, x, z });
  }
  return moves;
}

function pruneBots(g: GameState): void {
  for (const b of [...g.bots]) dropBot(g, b);
}

function resetRoundScores(g: GameState): void {
  for (const id of g.active) { g.score[id] = 0; g.acc[id] = 0; g.freezes[id] = 0; }
}

function startCountdown(g: GameState, rng: Rng): { id: string; x: number; z: number }[] {
  g.round += 1;
  g.phase = 'countdown';
  g.left = COUNTDOWN;
  g.winners = [];
  g.active = [...g.humans];
  pruneBots(g);
  enqueueBots(g); // walk-ins happen during the countdown via joinTick
  return scatter(g, rng, g.active);
}

function pickPakdamDen(g: GameState, rng: Rng): string | null {
  return pick(rng, g.active);
}

function pickVishDens(g: GameState, rng: Rng): string[] {
  if (g.active.length === 0) return [];
  const humansIn = g.active.filter((id) => g.humans.includes(id));
  let pool = g.active.filter((id) => !g.lastDen.includes(id));
  if (pool.length === 0) pool = [...g.active];
  // With several humans the den must rotate; humans must get den turns too.
  if (humansIn.length > 1) {
    const rot = pool.filter((id) => !g.lastDen.includes(id));
    if (rot.length > 0) pool = rot;
  }
  if (humansIn.length > 0 && g.humanDenDrought >= 2) {
    const hp = pool.filter((id) => humansIn.includes(id));
    if (hp.length > 0) pool = hp;
  }
  const first = pick(rng, pool) ?? g.active[0] as string;
  const dens = [first];
  if (g.active.length >= 8) {
    const rest = g.active.filter((id) => id !== first);
    const second = pick(rng, rest);
    if (second) dens.push(second);
  }
  g.lastDen = [...dens];
  g.humanDenDrought = dens.some((d) => humansIn.includes(d)) ? 0 : g.humanDenDrought + 1;
  return dens;
}

function startRound(g: GameState, rng: Rng): { id: string; x: number; z: number }[] {
  for (const id of g.pending) {
    if (!g.humans.includes(id)) g.humans.push(id);
    g.score[id] = g.score[id] ?? 0; g.acc[id] = 0; g.freezes[id] = g.freezes[id] ?? 0;
  }
  g.pending = [];
  // Keep the bots that walked in during the countdown; top up any shortfall.
  g.botQueue = [];
  g.active = [...g.humans, ...g.bots];
  enqueueBots(g);
  while (g.botQueue.length > 0) addBot(g, g.botQueue.shift() as string); // round starts full
  g.needsPlace = [];
  if (g.kind === 'pakdam') {
    g.phase = 'play'; g.left = CHASE_TIME;
    g.frozen = []; g.immune = {};
    resetRoundScores(g);
    g.den = pickPakdamDen(g, rng);
    g.prevDen = null; g.immunityT = 0;
    return scatter(g, rng, g.active);
  }
  g.phase = 'play'; g.left = CHASE_TIME;
  g.den = null; g.prevDen = null;
  resetRoundScores(g);
  g.frozen = []; g.immune = {};
  g.dens = pickVishDens(g, rng);
  return scatter(g, rng, g.active);
}

function toOver(g: GameState, winners: string[]): GameEvent[] {
  g.phase = 'over';
  g.left = OVER_TIME;
  g.winners = [...winners];
  return [{ e: 'over' }];
}

function toIdle(g: GameState): void {
  const kind = g.kind;
  const fresh = createGame(kind);
  fresh.botSeq = g.botSeq;
  fresh.lastDen = g.lastDen;
  Object.assign(g, fresh);
}

function topScorers(g: GameState): string[] {
  let best = -Infinity;
  for (const id of g.active) best = Math.max(best, g.score[id] ?? 0);
  return g.active.filter((id) => (g.score[id] ?? 0) === best);
}

export function step(
  g: GameState,
  dt: number,
  players: Map<string, PlayerState>,
  rng: Rng,
): { events: GameEvent[]; moves: { id: string; x: number; z: number }[] } {
  const events: GameEvent[] = [];
  const moves: { id: string; x: number; z: number }[] = [];
  dt = num(dt, 0);
  if (!(dt > 0)) dt = 0;
  dt = Math.min(dt, 0.5);
  if (dt > 0) g.time += dt;
  for (const [id, p] of players) {
    const [x, z] = clampArena(p.x, p.z, 0.3);
    g.pos[id] = { x, z };
  }
  if (g.phase === 'idle') {
    if (g.humans.length > 0) moves.push(...startCountdown(g, rng));
    return { events, moves };
  }
  if (g.phase === 'countdown') {
    g.left -= dt;
    joinTick(g, dt, rng, moves);
    trimTick(g, dt);
    if (g.left <= 0) {
      moves.push(...startRound(g, rng));
      events.push({ e: 'start' });
    }
    return { events, moves };
  }
  if (g.phase === 'over') {
    g.left -= dt;
    if (g.left <= 0) {
      if (g.humans.length > 0) {
        moves.push(...startCountdown(g, rng));
      } else {
        toIdle(g);
      }
    }
    return { events, moves };
  }
  // Late pakdam joiners placed at once get their spawn now.
  if (g.needsPlace.length > 0) {
    moves.push(...scatter(g, rng, [...g.needsPlace]));
    g.needsPlace = [];
  }
  trimTick(g, dt);
  if (g.kind === 'pakdam') stepPakdam(g, dt, events);
  else stepVish(g, dt, events);
  return { events, moves };
}

function creditTime(g: GameState, dt: number, ids: string[]): void {
  for (const id of ids) {
    g.acc[id] = num(g.acc[id], 0) + dt;
    while ((g.acc[id] ?? 0) >= 1) {
      g.acc[id] = (g.acc[id] ?? 1) - 1;
      g.score[id] = (g.score[id] ?? 0) + 1;
    }
  }
}

function stepPakdam(g: GameState, dt: number, events: GameEvent[]): void {
  if (g.active.length === 0) { events.push(...toOver(g, [])); return; }
  if (!g.den || !g.active.includes(g.den)) g.den = g.active[0] as string;
  g.left -= dt;
  g.immunityT = Math.max(0, g.immunityT - dt);
  creditTime(g, dt, g.active.filter((id) => id !== g.den));
  const denPos = g.pos[g.den];
  if (denPos) {
    for (const id of g.active) {
      if (id === g.den) continue;
      if (id === g.prevDen && g.immunityT > 0) continue; // no tag-back
      const p = g.pos[id];
      if (p && dist2(denPos.x, denPos.z, p.x, p.z) < TAG_DIST) {
        const old = g.den as string;
        g.prevDen = old;
        g.den = id;
        g.immunityT = 1.5;
        events.push({ e: 'tag', by: old, id });
        break;
      }
    }
  }
  if (g.left <= 0) events.push(...toOver(g, topScorers(g)));
}

function stepVish(g: GameState, dt: number, events: GameEvent[]): void {
  if (g.active.length === 0) { events.push(...toOver(g, [])); return; }
  g.dens = g.dens.filter((d) => g.active.includes(d));
  if (g.dens.length === 0) {
    const cand = g.active.find((a) => !g.frozen.includes(a)) ?? null;
    if (cand) g.dens = [cand]; else { events.push(...toOver(g, [])); return; }
  }
  g.left -= dt;
  for (const id of Object.keys(g.immune)) {
    g.immune[id] = Math.max(0, num(g.immune[id], 0) - dt);
    if ((g.immune[id] ?? 0) <= 0) delete g.immune[id];
  }
  // Tags freeze.
  for (const d of [...g.dens]) {
    const dp = g.pos[d];
    if (!dp) continue;
    for (const id of g.active) {
      if (g.dens.includes(id) || g.frozen.includes(id)) continue;
      if ((g.immune[id] ?? 0) > 0) continue;
      const p = g.pos[id];
      if (p && dist2(dp.x, dp.z, p.x, p.z) < TAG_DIST) {
        g.frozen.push(id);
        g.freezes[id] = (g.freezes[id] ?? 0) + 1;
        events.push({ e: 'freeze', by: d, id });
        break;
      }
    }
  }
  // Free teammates rescue with a touch.
  for (const f of [...g.frozen]) {
    const fp = g.pos[f];
    if (!fp) continue;
    for (const id of g.active) {
      if (g.dens.includes(id) || g.frozen.includes(id)) continue;
      const p = g.pos[id];
      if (p && dist2(fp.x, fp.z, p.x, p.z) < TAG_DIST) {
        removeId(g.frozen, f);
        g.immune[f] = 2;
        g.score[id] = (g.score[id] ?? 0) + 5;
        events.push({ e: 'free', by: id, id: f });
        break;
      }
    }
  }
  creditTime(g, dt, g.active.filter((id) => !g.dens.includes(id) && !g.frozen.includes(id)));
  const runners = g.active.filter((id) => !g.dens.includes(id));
  if (runners.length > 0 && runners.every((id) => g.frozen.includes(id))) {
    for (const d of g.dens) g.score[d] = (g.score[d] ?? 0) + 10;
    events.push(...toOver(g, [...g.dens]));
    return;
  }
  if (g.left <= 0) {
    let best = Infinity;
    for (const id of runners) best = Math.min(best, g.freezes[id] ?? 0);
    events.push(...toOver(g, runners.filter((id) => (g.freezes[id] ?? 0) === best)));
  }
}
