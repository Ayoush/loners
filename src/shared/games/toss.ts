// Toss: turn-based lane throwing. One engine, four faces via def.opts.mode:
// 'pitch' (Touhu arrows), 'bag' (cornhole board), 'marble' (bantay/gude: knock
// glass marbles out of a 2.2 m chalk ring) and 'pins' (gorodki: a tumbling bat
// clears five figures of five pins from a 2 m square 10 m away).
// Pitch/bag score by landing distance; marble/pins simulate every throw with
// the shared deterministic sims in tossphys.ts and publish the sampled paths
// in view.data.detail so the client replays exactly what the server scored.
import { ARENA_R, RUN } from '../protocol.ts';
import type { Act, GameEvent, GameView } from '../protocol.ts';
import type { Ctx, Engine, GameDef } from './types.ts';
import {
  MARBLE_R, PINS_FAR, PINS_HALF, PINS_HALF_LINE, PIN_FIGURES,
  predictLanding, simBoule, simMarble, simPins,
} from './tossphys.ts';
import type { FlatSample } from './tossphys.ts';

export type TossMode = 'pitch' | 'bag' | 'marble' | 'pins' | 'petanque';

export interface TossThrow { by: string; yaw: number; power: number; pitch: number; score: number; lx: number; lz: number }
export interface MarbleTarget { x: number; z: number; live: boolean }
export interface MarbleDetail {
  R: number;
  targets: MarbleTarget[];
  shooters: Record<string, { x: number; z: number }>;
  shots: number;
  lastPaths: { shooter: FlatSample[]; targets: FlatSample[][]; order: number[] } | null;
  hits: FlatSample[];
}
export interface PinsLane {
  fig: number; // figure index 0..4
  pins: { x: number; z: number; live: boolean }[]; // local to the square
  figDown: number; // cleared in the current figure
  throws: number; // throws taken all game
  cleared: number; // pins cleared all game
  line: 'far' | 'half';
}
export interface PinsDetail {
  half: number;
  figs: string[];
  layouts: { x: number; z: number }[][];
  each: Record<string, PinsLane>;
  dist: number; // line used by the last throw
  lastBat: FlatSample[] | null;
  lastPins: FlatSample[][] | null;
  lastOrder: number[]; // lane pin index per lastPins entry
  hits: FlatSample[];
}
export interface BouleDetail {
  jack: { x: number; z: number } | null; // the little wooden jack, tossed first
  boules: Record<string, { x: number; z: number }[]>; // lying boules per player
  thrown: number; // boules tossed this turn
  lastPath: FlatSample[] | null;
  hits: FlatSample[];
}

export interface TossState {
  order: string[];
  mode: TossMode;
  round: number; // 1..3
  turnIdx: number;
  throwIdx: number; // 0..2 throws used this turn
  totals: Record<string, number>;
  throws: Record<string, TossThrow[]>;
  last: TossThrow | null;
  botT: Record<string, number>; // per-thrower aim delay
  idle: number; // seconds since the current turn's last throw
  idleWarn: boolean; // a hurry warning went out for this turn already
  pend: GameEvent[]; // act-time moments, drained at the next step (see drain)
  done: boolean;
  winners: string[];
  t: number;
  detail: { marble?: MarbleDetail; pins?: PinsDetail; boule?: BouleDetail };
}

/** AFK guard: warn the thrower, then auto-throw so one idle player cannot stall the round. */
export const TURN_WARN_S = 15;
export const TURN_IDLE_S = 25;

export const TOSS_ROUNDS = 3;
export const TOSS_THROWS = 3;
/** Petanque: two boules each per round; the jack must rest 3-10 m out. */
export const BOULES_EACH = 2;
export const JACK_MIN = 3;
export const JACK_MAX = 10;

/** Opening ring: one marble in the middle, six round it. */
export const MARBLE_OPEN: { x: number; z: number }[] = [
  { x: 0, z: 0 },
  { x: 0.55, z: 0 }, { x: 0.275, z: 0.476 }, { x: -0.275, z: 0.476 },
  { x: -0.55, z: 0 }, { x: -0.275, z: -0.476 }, { x: 0.275, z: -0.476 },
];

export function tossMode(def: GameDef): TossMode {
  const m = (def.opts as Record<string, unknown>).mode;
  return m === 'bag' || m === 'marble' || m === 'pins' || m === 'petanque' ? m : 'pitch';
}

function num(x: unknown, fb: number): number {
  return typeof x === 'number' && Number.isFinite(x) ? x : fb;
}

/** Lane anchor: players stand on a ring around the centre target. */
export function laneOf(order: string[], id: string): { x: number; z: number; yaw: number } {
  const i = Math.max(0, order.indexOf(id));
  const n = Math.max(1, order.length);
  const a = (i / n) * Math.PI * 2;
  const r = 9;
  const x = Math.sin(a) * r, z = Math.cos(a) * r;
  return { x, z, yaw: Math.atan2(-x, -z) };
}

/** Target every lane throws at: the centre of the arena. */
export function targetOf(): { x: number; z: number } {
  return { x: 0, z: 0 };
}

// Points by landing distance for the two ballistic faces.
export function scoreThrow(mode: TossMode, lx: number, lz: number): number {
  const t = targetOf();
  const d = Math.hypot(lx - t.x, lz - t.z);
  if (!Number.isFinite(d)) return 0;
  if (mode === 'pitch') return d <= 0.35 ? 3 : d <= 0.8 ? 1 : 0;
  if (mode === 'bag') return d <= 0.28 ? 3 : d <= 1.3 ? 1 : 0;
  return 0; // marble and pins score by knockout, simulated below
}

/** Shooter restart: where it slept, or the nearest point on the line. */
export function marbleRestart(endX: number, endZ: number, R = MARBLE_R): { x: number; z: number } {
  const d = Math.hypot(endX, endZ);
  if (d <= R) return { x: endX, z: endZ };
  const s = R / Math.max(1e-6, d);
  return { x: endX * s, z: endZ * s };
}

/** Fewest throws to clear all five figures wins; else most cleared, then fewest throws. */
export function rankPins(each: Record<string, PinsLane>, order: string[]): string[] {
  const done = order.filter((id) => (each[id]?.cleared ?? 0) >= PIN_FIGURES.length * 5);
  if (done.length > 0) {
    let best = Infinity;
    for (const id of done) best = Math.min(best, each[id]?.throws ?? Infinity);
    return done.filter((id) => (each[id]?.throws ?? Infinity) === best);
  }
  let bestC = -1, bestT = Infinity;
  for (const id of order) {
    const c = each[id]?.cleared ?? -1;
    const t = each[id]?.throws ?? Infinity;
    if (c > bestC || (c === bestC && t < bestT)) { bestC = c; bestT = t; }
  }
  return order.filter((id) => (each[id]?.cleared ?? -1) === bestC && (each[id]?.throws ?? Infinity) === bestT);
}

function current(s: TossState): string | null {
  if (s.done || s.order.length === 0) return null;
  return s.order[s.turnIdx % s.order.length] ?? null;
}

function touchTurn(s: TossState): void {
  s.idle = 0;
  s.idleWarn = false;
}

// Act-time moments must survive to the next step: the table clears its
// outbox at the start of every tick, so anything emitted synchronously from
// an act (a human throw lands between ticks) would never reach the browsers.
// Queue such moments in state and drain them at the top of step() instead.
function drain(s: TossState, ctx: Ctx): void {
  if (s.pend.length === 0) return;
  const ps = s.pend;
  s.pend = [];
  for (const e of ps) ctx.emit(e);
}

function advance(s: TossState): void {
  s.throwIdx += 1;
  if (s.throwIdx >= TOSS_THROWS) {
    s.throwIdx = 0;
    touchTurn(s);
    s.turnIdx += 1;
    if (s.turnIdx >= s.order.length) {
      s.turnIdx = 0;
      s.round += 1;
      if (s.round > TOSS_ROUNDS) {
        s.done = true;
        s.winners = s.mode === 'pins' && s.detail.pins
          ? rankPins(s.detail.pins.each, s.order)
          : topScores(s);
      }
    }
  }
}

/** Marble passes the turn on every miss: a knockout shoots again, anything else moves on. */
function nextPlayer(s: TossState): void {
  s.throwIdx = 0;
  touchTurn(s);
  s.turnIdx += 1;
  if (s.turnIdx >= s.order.length) {
    s.turnIdx = 0;
    s.round += 1;
    if (s.round > TOSS_ROUNDS) {
      s.done = true;
      s.winners = topScores(s);
    }
  }
}

function topScores(s: TossState): string[] {
  let best = -Infinity;
  for (const id of s.order) best = Math.max(best, s.totals[id] ?? 0);
  return s.order.filter((id) => (s.totals[id] ?? 0) === best);
}

function pushThrow(s: TossState, th: TossThrow): void {
  const list = (s.throws[th.by] ??= []);
  list.push(th);
  if (list.length > 120) list.splice(0, list.length - 120);
  s.last = th;
}

function doBallistic(s: TossState, id: string, yaw: number, pitch: number, power: number, ctx: Ctx): boolean {
  if (s.done || current(s) !== id) return false;
  const lane = laneOf(s.order, id);
  const land = predictLanding(lane.x, 1.2, lane.z, yaw, pitch, power);
  const score = scoreThrow(s.mode, land.x, land.z);
  pushThrow(s, { by: id, yaw, power, pitch, score, lx: land.x, lz: land.z });
  s.totals[id] = (s.totals[id] ?? 0) + score;
  ctx.emit({ e: 'throw', id });
  if (score > 0) ctx.emit({ e: 'fx', name: score >= 3 ? 'bull' : 'score', id, n: score, x: land.x, z: land.z });
  advance(s);
  return true;
}

function liveTargets(s: TossState): { x: number; z: number; idx: number }[] {
  return (s.detail.marble?.targets ?? [])
    .map((t, idx) => ({ x: t.x, z: t.z, idx }))
    .filter((t) => (s.detail.marble?.targets[t.idx]?.live ?? false));
}

function doMarble(s: TossState, id: string, yaw: number, power: number, ctx: Ctx): boolean {
  const d = s.detail.marble;
  if (!d || s.done || current(s) !== id) return false;
  const start = d.shooters[id] ?? { x: 0, z: -MARBLE_R };
  const live = liveTargets(s);
  const res = simMarble(start.x, start.z, yaw, power, live, d.R);
  let score = 0;
  const order: number[] = [];
  for (let li = 0; li < live.length; li++) {
    const t = d.targets[live[li]?.idx ?? -1];
    if (!t || !t.live) continue;
    order.push(live[li]?.idx ?? -1);
    const end = res.targets[li]?.[(res.targets[li]?.length ?? 1) - 1];
    if (res.knocked[li]) { t.live = false; score += 1; }
    else if (end) { t.x = end.x; t.z = end.z; }
  }
  d.shots += 1;
  const next = marbleRestart(res.endX, res.endZ, d.R);
  d.shooters[id] = next;
  d.lastPaths = { shooter: res.shooter, targets: res.targets, order };
  d.hits = res.hits.slice(0, 8);
  pushThrow(s, { by: id, yaw, power, pitch: 0, score, lx: res.endX, lz: res.endZ });
  s.totals[id] = (s.totals[id] ?? 0) + score;
  ctx.emit({ e: 'throw', id });
  for (const h of d.hits) ctx.emit({ e: 'fx', name: 'clack', id, x: h.x, z: h.z });
  if (score > 0) ctx.emit({ e: 'fx', name: score >= 2 ? 'bull' : 'score', id, n: score, x: res.endX, z: res.endZ });
  if (!d.targets.some((t) => t.live)) {
    s.done = true;
    s.winners = topScores(s);
    ctx.emit({ e: 'over' });
    return true;
  }
  if (score === 0) nextPlayer(s); // a knockout shoots again, a miss moves on
  return true;
}

function pinsLane(fig = 0): PinsLane {
  const layout = PIN_FIGURES[fig]?.pins ?? PIN_FIGURES[0].pins;
  return {
    fig,
    pins: layout.map((p) => ({ x: p.x, z: p.z, live: true })),
    figDown: 0, throws: 0, cleared: 0, line: 'far',
  };
}

function doPins(s: TossState, id: string, yaw: number, power: number, ctx: Ctx): boolean {
  const d = s.detail.pins;
  const lane = d?.each[id];
  if (!d || !lane || s.done || current(s) !== id) return false;
  lane.line = lane.figDown === 0 ? 'far' : 'half';
  const dist = lane.line === 'far' ? PINS_FAR : PINS_HALF_LINE;
  const live = lane.pins
    .map((p, idx) => ({ x: p.x, z: p.z, idx }))
    .filter((p) => lane.pins[p.idx]?.live ?? false);
  const res = simPins(yaw, power, live, dist, d.half);
  let score = 0;
  const order: number[] = [];
  for (let li = 0; li < live.length; li++) {
    const p = lane.pins[live[li]?.idx ?? -1];
    if (!p || !p.live) continue;
    order.push(live[li]?.idx ?? -1);
    const end = res.endPins[li];
    p.x = end?.x ?? p.x;
    p.z = end?.z ?? p.z;
    if (res.cleared[li]) { p.live = false; score += 1; }
  }
  lane.throws += 1;
  lane.cleared += score;
  lane.figDown += score;
  d.dist = dist;
  d.lastBat = res.bat;
  d.lastPins = res.pins;
  d.lastOrder = order;
  d.hits = res.hits.slice(0, 8);
  s.totals[id] = (s.totals[id] ?? 0) + score;
  pushThrow(s, {
    by: id, yaw, power, pitch: 0, score,
    lx: res.bat[res.bat.length - 1]?.x ?? 0, lz: res.bat[res.bat.length - 1]?.z ?? 0,
  });
  ctx.emit({ e: 'throw', id });
  for (const h of d.hits) ctx.emit({ e: 'fx', name: 'clack', id, x: h.x, z: h.z });
  if (score > 0) {
    ctx.emit({
      e: 'fx', name: 'score', id, n: score,
      text: `${PIN_FIGURES[lane.fig]?.name ?? 'figure'} +${score}`,
    });
  }
  if (lane.figDown >= 5) {
    if (lane.fig >= PIN_FIGURES.length - 1) {
      s.done = true; // all five figures cleared: fewest throws wins
      s.winners = rankPins(d.each, s.order);
      ctx.emit({ e: 'over' });
      return true;
    }
    lane.fig += 1;
    const fresh = pinsLane(lane.fig);
    lane.pins = fresh.pins;
    lane.figDown = 0;
    ctx.emit({ e: 'fx', name: 'figure', id, text: PIN_FIGURES[lane.fig]?.name ?? '' });
  }
  advance(s);
  return true;
}

/** Closest lying boule to the jack takes one point; dead-even ties share it. */
export function scoreBouleRound(boules: Record<string, { x: number; z: number }[]>, jack: { x: number; z: number }, order: string[]): string[] {
  let best = Infinity;
  for (const id of order) {
    for (const b of boules[id] ?? []) best = Math.min(best, Math.hypot(b.x - jack.x, b.z - jack.z));
  }
  if (!Number.isFinite(best)) return [];
  const eps = 0.01;
  const won: string[] = [];
  for (const id of order) {
    if ((boules[id] ?? []).some((b) => Math.hypot(b.x - jack.x, b.z - jack.z) <= best + eps)) won.push(id);
  }
  return won;
}

/** One petanque turn: the jack first, then two boules each. Landing on rivals is fair. */
function doBoule(s: TossState, id: string, yaw: number, pitch: number, power: number, ctx: Ctx): boolean {
  const d = s.detail.boule;
  if (!d || s.done || current(s) !== id) return false;
  const lane = laneOf(s.order, id);
  if (!d.jack) {
    // The jack flies and rolls on its own; too short or too long is retossed.
    const res = simBoule(lane.x, lane.z, yaw, pitch, power, [], { x: 1e6, z: 1e6 });
    const rest = res.ends[0] ?? { x: lane.x, z: lane.z };
    const out = Math.hypot(rest.x - lane.x, rest.z - lane.z);
    if (!Number.isFinite(out) || out < JACK_MIN || out > JACK_MAX) {
      ctx.emit({ e: 'fx', name: out < JACK_MIN ? 'short' : 'long', id });
      return false;
    }
    d.jack = { x: rest.x, z: rest.z };
    d.lastPath = res.path;
    pushThrow(s, { by: id, yaw, power, pitch, score: 0, lx: rest.x, lz: rest.z });
    ctx.emit({ e: 'throw', id });
    ctx.emit({ e: 'fx', name: 'jack', id, x: rest.x, z: rest.z });
    return true;
  }
  const lying: { x: number; z: number }[] = [];
  for (const pid of s.order) for (const b of d.boules[pid] ?? []) lying.push({ ...b });
  const res = simBoule(lane.x, lane.z, yaw, pitch, power, lying, d.jack);
  const ends = res.ends;
  let k = 1;
  for (const pid of s.order) {
    const arr = d.boules[pid] ?? [];
    for (let i = 0; i < arr.length; i++, k++) {
      const e = ends[k] ?? { x: arr[i]?.x ?? 0, z: arr[i]?.z ?? 0 };
      arr[i] = { x: e.x, z: e.z };
    }
  }
  const rest = ends[0] ?? { x: lane.x, z: lane.z };
  (d.boules[id] ??= []).push({ x: rest.x, z: rest.z });
  d.jack = { ...(ends[ends.length - 1] ?? d.jack) };
  d.lastPath = res.path;
  d.hits = res.hits.slice(0, 8);
  pushThrow(s, { by: id, yaw, power, pitch, score: 0, lx: rest.x, lz: rest.z });
  ctx.emit({ e: 'throw', id });
  for (const h of d.hits) ctx.emit({ e: 'fx', name: 'clack', id, x: h.x, z: h.z });
  d.thrown += 1;
  if (d.thrown >= BOULES_EACH) {
    d.thrown = 0;
    touchTurn(s);
    s.turnIdx += 1;
    if (s.turnIdx >= s.order.length) {
      const won = scoreBouleRound(d.boules, d.jack, s.order);
      for (const w of won) {
        s.totals[w] = (s.totals[w] ?? 0) + 1;
        ctx.emit({ e: 'fx', name: 'score', id: w, n: 1 });
      }
      s.turnIdx = 0;
      touchTurn(s);
      s.round += 1;
      d.jack = null;
      d.boules = {};
      for (const pid of s.order) d.boules[pid] = [];
      if (s.round > TOSS_ROUNDS) {
        s.done = true;
        s.winners = topScores(s);
        ctx.emit({ e: 'over' });
        return true;
      }
    }
  }
  return true;
}

function bouleBot(s: TossState, id: string, ctx: Ctx): void {
  const d = s.detail.boule;
  if (!d) return;
  const lane = laneOf(s.order, id);
  // Try a few arcs and keep the rest spot nearest the mark, then miss like us.
  const powers = [0.3, 0.45, 0.6, 0.75];
  const pitches = [0.35, 0.55, 0.75];
  let best = { yaw: 0, power: 0.5, pitch: 0.5 };
  let bestD = Infinity;
  if (!d.jack) {
    const want = Math.atan2(0 - lane.x, 0 - lane.z);
    const yaw = want + (ctx.rng() - 0.5) * 0.15;
    for (const power of powers) {
      for (const pitch of pitches) {
        const res = simBoule(lane.x, lane.z, yaw, pitch, power, [], { x: 1e6, z: 1e6 });
        const rest = res.ends[0] ?? { x: lane.x, z: lane.z };
        const out = Math.hypot(rest.x - lane.x, rest.z - lane.z);
        if (out < JACK_MIN || out > JACK_MAX) continue;
        const dd = Math.abs(out - (JACK_MIN + JACK_MAX) / 2);
        if (dd < bestD) { bestD = dd; best = { yaw, power, pitch }; }
      }
    }
    if (bestD === Infinity) best = { yaw: want, power: 0.5, pitch: 0.5 };
    doBoule(s, id, best.yaw, best.pitch, best.power, ctx);
    return;
  }
  const lying: { x: number; z: number }[] = [];
  for (const pid of s.order) for (const b of d.boules[pid] ?? []) lying.push({ ...b });
  const yawBase = Math.atan2(d.jack.x - lane.x, d.jack.z - lane.z);
  const yaw = yawBase + (ctx.rng() - 0.5) * 0.1;
  for (const power of powers) {
    for (const pitch of pitches) {
      const res = simBoule(lane.x, lane.z, yaw, pitch, power, lying, d.jack);
      const rest = res.ends[0] ?? { x: lane.x, z: lane.z };
      const dd = Math.hypot(rest.x - d.jack.x, rest.z - d.jack.z);
      if (dd < bestD) { bestD = dd; best = { yaw, power, pitch }; }
    }
  }
  doBoule(s, id, best.yaw, best.pitch, best.power, ctx);
}

function marbleBot(s: TossState, id: string, ctx: Ctx): void {
  const d = s.detail.marble;
  if (!d) return;
  const start = d.shooters[id] ?? { x: 0, z: -MARBLE_R };
  let bx = Infinity, tx = 0, tz = 0;
  for (const t of d.targets) {
    if (!t.live) continue;
    const dd = Math.hypot(t.x - start.x, t.z - start.z);
    if (dd < bx) { bx = dd; tx = t.x; tz = t.z; }
  }
  if (!Number.isFinite(bx)) return;
  const yaw = Math.atan2(tx - start.x, tz - start.z) + (ctx.rng() - 0.5) * 0.24;
  const power = Math.min(1, Math.max(0.25, 0.3 + bx * 0.28 + (ctx.rng() - 0.5) * 0.2));
  doMarble(s, id, yaw, power, ctx);
}

function pinsBot(s: TossState, id: string, ctx: Ctx): void {
  const d = s.detail.pins;
  const lane = d?.each[id];
  if (!d || !lane) return;
  const dist = lane.figDown === 0 ? PINS_FAR : PINS_HALF_LINE;
  let bx = Infinity, tx = 0, tz = 0;
  for (const p of lane.pins) {
    if (!p.live) continue;
    const dd = Math.hypot(p.x, p.z + dist);
    if (dd < bx) { bx = dd; tx = p.x; tz = p.z; }
  }
  if (!Number.isFinite(bx)) return;
  const yaw = Math.atan2(tx, tz + dist) + (ctx.rng() - 0.5) * 0.12;
  const power = Math.min(1, Math.max(0.3, 0.55 + ctx.rng() * 0.35));
  doPins(s, id, yaw, power, ctx);
}

function ballisticBot(s: TossState, id: string, ctx: Ctx): void {
  // Solve the arc like a person learning the lane, then miss like one. The
  // bag ring is forgiving, so cornhole bots hold a tighter group than touhu.
  const want = Math.atan2(0 - laneOf(s.order, id).x, 0 - laneOf(s.order, id).z);
  const lane = laneOf(s.order, id);
  const tight = s.mode === 'bag';
  const yawErr = tight ? 0.25 : 0.3;
  const powErr = tight ? 0.16 : 0.2;
  let power = 0.7, pitch = 0.5, bestD = Infinity;
  for (let p = 0.2; p <= 1; p += 0.1) {
    for (const pi of [0.35, 0.5, 0.65]) {
      const l = predictLanding(lane.x, 1.2, lane.z, want, pi, p);
      const dd = Math.hypot(l.x, l.z);
      if (dd < bestD) { bestD = dd; power = p; pitch = pi; }
    }
  }
  const yaw = want + (ctx.rng() - 0.5) * yawErr;
  power = Math.min(1, Math.max(0.1, power + (ctx.rng() - 0.5) * powErr));
  doBallistic(s, id, yaw, pitch, power, ctx);
}

/** The engine throws for an AFK human with the same aim the bots use: fair, never stuck. */
function autoThrow(s: TossState, id: string, ctx: Ctx): void {
  if (s.mode === 'marble') marbleBot(s, id, ctx);
  else if (s.mode === 'pins') pinsBot(s, id, ctx);
  else if (s.mode === 'petanque') bouleBot(s, id, ctx);
  else ballisticBot(s, id, ctx);
}

export const engine: Engine<TossState> = {
  id: 'toss',

  start(ctx: Ctx): TossState {
    const order = [...ctx.ids];
    const mode = tossMode(ctx.def);
    const s: TossState = {
      order, mode, round: 1, turnIdx: 0, throwIdx: 0,
      totals: {}, throws: {}, last: null, botT: {}, idle: 0, idleWarn: false,
      pend: [], done: false, winners: [], t: 0,
      detail: {},
    };
    for (const id of order) {
      s.totals[id] = 0;
      s.throws[id] = [];
      s.botT[id] = 0.8 + ctx.rng() * 1.2;
      const lane = laneOf(order, id);
      ctx.move(id, lane.x, lane.z);
    }
    if (mode === 'marble') {
      const shooters: Record<string, { x: number; z: number }> = {};
      for (const id of order) {
        const lane = laneOf(order, id);
        const dl = Math.hypot(lane.x, lane.z) || 1;
        shooters[id] = { x: (lane.x / dl) * MARBLE_R, z: (lane.z / dl) * MARBLE_R };
      }
      s.detail.marble = {
        R: MARBLE_R,
        targets: MARBLE_OPEN.map((p) => ({ ...p, live: true })),
        shooters, shots: 0, lastPaths: null, hits: [],
      };
    } else if (mode === 'petanque') {
      const boules: Record<string, { x: number; z: number }[]> = {};
      for (const id of order) boules[id] = [];
      s.detail.boule = { jack: null, boules, thrown: 0, lastPath: null, hits: [] };
    } else if (mode === 'pins') {
      const each: Record<string, PinsLane> = {};
      for (const id of order) each[id] = pinsLane(0);
      s.detail.pins = {
        half: PINS_HALF,
        figs: PIN_FIGURES.map((f) => f.name),
        layouts: PIN_FIGURES.map((f) => f.pins.map((p) => ({ ...p }))),
        each, dist: PINS_FAR, lastBat: null, lastPins: null, lastOrder: [], hits: [],
      };
    }
    return s;
  },

  step(s: TossState, ctx: Ctx): string[] | null {
    drain(s, ctx);
    s.t += ctx.dt;
    if (s.done) return s.winners;
    if (s.order.length === 0) { s.done = true; s.winners = []; return []; }
    if (s.mode === 'marble' && s.detail.marble && !s.detail.marble.targets.some((t) => t.live)) {
      s.done = true;
      s.winners = topScores(s);
      ctx.emit({ e: 'over' });
      return s.winners;
    }
    if (s.t >= ctx.def.secs) {
      s.done = true;
      s.winners = s.mode === 'pins' && s.detail.pins ? rankPins(s.detail.pins.each, s.order) : topScores(s);
      ctx.emit({ e: 'over' });
      return s.winners;
    }
    // One idle human must not stall the round: warn, then throw for them.
    const turn = current(s);
    if (turn && ctx.humans.has(turn)) {
      s.idle += ctx.dt;
      if (!s.idleWarn && s.idle >= TURN_WARN_S) {
        s.idleWarn = true;
        ctx.emit({ e: 'fx', name: 'hurry', id: turn });
      }
      if (s.idle >= TURN_IDLE_S) {
        touchTurn(s);
        autoThrow(s, turn, ctx);
      }
    } else {
      s.idle = 0;
      s.idleWarn = false;
    }
    return null;
  },

  act(s: TossState, id: string, a: Act, ctx: Ctx): void {
    if (a.a !== 'throw' || s.done || current(s) !== id) return;
    const yaw = num(a.yaw, NaN);
    const power = num(a.power, NaN);
    if (!Number.isFinite(yaw) || !Number.isFinite(power)) return;
    if (power < 0 || power > 1) return;
    // Between ticks the table outbox is cleared, so act-time moments queue
    // in state and go out with the next step (see drain).
    const qc: Ctx = { ...ctx, emit: (e) => { s.pend.push(e); } };
    if (s.mode === 'petanque') {
      const pitch = num(a.n, NaN);
      if (!Number.isFinite(pitch) || pitch <= 0 || pitch > 1.2) return;
      s.botT[id] = 0.8 + ctx.rng() * 1.2;
      if (doBoule(s, id, yaw, pitch, power, qc)) touchTurn(s);
      return;
    }
    if (s.mode !== 'marble' && s.mode !== 'pins') {
      const pitch = num(a.n, NaN);
      if (!Number.isFinite(pitch) || pitch <= 0 || pitch > 1.2) return;
      s.botT[id] = 0.8 + ctx.rng() * 1.2;
      if (doBallistic(s, id, yaw, pitch, power, qc)) touchTurn(s);
      return;
    }
    s.botT[id] = 0.8 + ctx.rng() * 1.2;
    if (s.mode === 'marble') { if (doMarble(s, id, yaw, power, qc)) touchTurn(s); }
    else if (doPins(s, id, yaw, power, qc)) touchTurn(s);
  },

  leave(s: TossState, id: string, ctx: Ctx): void {
    const i = s.order.indexOf(id);
    if (i < 0) return;
    const wasTurn = current(s) === id;
    s.order.splice(i, 1);
    delete s.totals[id];
    delete s.throws[id];
    delete s.botT[id];
    delete s.detail.marble?.shooters[id];
    delete s.detail.pins?.each[id];
    if (s.detail.boule) {
      delete s.detail.boule.boules[id];
      if (wasTurn) s.detail.boule.thrown = 0;
    }
    if (s.order.length === 0) { s.done = true; s.winners = []; return; }
    if (i < s.turnIdx) s.turnIdx -= 1;
    s.turnIdx = s.order.length === 0 ? 0 : s.turnIdx % s.order.length;
    if (wasTurn) { s.throwIdx = 0; touchTurn(s); }
    void ctx;
  },

  bots(s: TossState, ids: string[], ctx: Ctx): void {
    if (s.done) return;
    const turn = current(s);
    if (!turn || !ids.includes(turn)) return;
    // One guided thrower at a time; the rest cheer from their lanes.
    for (const id of ids) {
      if (id !== turn) { ctx.steer(id, laneOf(s.order, id).x, laneOf(s.order, id).z, 1.2); continue; }
      const lane = laneOf(s.order, id);
      ctx.steer(id, lane.x, lane.z, 1.2);
      s.botT[id] = num(s.botT[id], 1) - ctx.dt;
      if (s.botT[id] > 0) continue;
      s.botT[id] = 0.8 + ctx.rng() * 1.4;
      if (s.mode === 'marble') marbleBot(s, id, ctx);
      else if (s.mode === 'pins') pinsBot(s, id, ctx);
      else if (s.mode === 'petanque') bouleBot(s, id, ctx);
      else ballisticBot(s, id, ctx);
    }
  },

  canMove(): boolean { return false; },
  maxSpeed(): number { return RUN; },

  view(s: TossState, def: GameDef): Partial<GameView> {
    const score: Record<string, number> = {};
    for (const id of s.order) score[id] = s.totals[id] ?? 0;
    return {
      kind: 'pakdam',
      phase: s.done ? 'over' : 'play',
      turn: current(s),
      round: Math.min(s.round, TOSS_ROUNDS),
      score,
      winners: [...s.winners],
      data: {
        mode: s.mode, rounds: TOSS_ROUNDS, throwsEach: TOSS_THROWS,
        order: [...s.order], turnIdx: s.turnIdx, throwIdx: s.throwIdx,
        turnLeft: Math.max(0, Math.ceil(TURN_IDLE_S - s.idle)),
        totals: { ...s.totals }, last: s.last ? { ...s.last } : null,
        target: targetOf(), localName: typeof def.opts === 'object' ? (def as GameDef).localName ?? null : null,
        detail: JSON.parse(JSON.stringify(s.detail)),
      },
    };
  },
};

export type { GameEvent };
