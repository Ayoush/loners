// Hop: hopscotch on chalk grids. Everyone plays at once on their own grid
// arranged around the arena, no waiting. Throw a stone onto a cell, hop out
// skipping it, pick it up on the way back; mistakes end the turn. Layouts
// differ per country through def.opts.cells:
// 'engklek' (mountain), 'amarelinha' (ends in "Ceu"), 'suwe' (two columns),
// 'segno' (Monday..Sunday, Amharic day names), 'klassiki' (1-10 squares).
import { ARENA_R, RUN } from '../protocol.ts';
import type { Act, GameView } from '../protocol.ts';
import type { Ctx, Engine, GameDef } from './types.ts';

export interface HopCell { n: number; feet: 1 | 2; label: string }
export interface HopPlayer {
  cell: number; // index into layout, -1 = start/home
  stone: number; // cell index holding the stone, -1 = none
  goal: number; // stone cell this cycle is clearing
  dir: 'out' | 'back';
  stage: 'throw' | 'hop';
  wob: number;
  cleared: number[]; // stone cells fully completed (out, back, pickup, home)
  done: boolean;
  doneT: number;
  faults: number;
  botT: number;
}
export interface HopState {
  layout: HopCell[];
  kind: string;
  ps: Record<string, HopPlayer>;
  order: string[];
  winners: string[];
  over: boolean;
  t: number;
  seen: Record<string, number>; // last act per player; a round where nobody acts ends early
}

export function hopLayout(def: GameDef): HopCell[] {
  const c = (def.opts as Record<string, unknown>).cells;
  const kind = typeof c === 'string' ? c : 'engklek';
  if (kind === 'amarelinha') {
    return [
      { n: 1, feet: 1, label: '1' }, { n: 2, feet: 1, label: '2' },
      { n: 3, feet: 1, label: '3' }, { n: 4, feet: 2, label: '4·5' },
      { n: 6, feet: 1, label: '6' }, { n: 7, feet: 2, label: '7·8' },
      { n: 9, feet: 1, label: '9' }, { n: 10, feet: 1, label: 'Céu' },
    ];
  }
  if (kind === 'suwe') {
    return [1, 2, 3, 4, 5].map((n) => ({ n, feet: 2 as const, label: `${n}` }));
  }
  if (kind === 'segno') {
    const days = ['ሰኞ', 'ማክሰኞ', 'ረቡዕ', 'ሐሙስ', 'ዓርብ', 'ቅዳሜ', 'እሁድ'];
    const latin = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    return days.map((label, i) => ({ n: i + 1, feet: 1 as const, label: `${latin[i]} ${label}` }));
  }
  if (kind === 'klassiki') {
    return Array.from({ length: 10 }, (_, i) => ({ n: i + 1, feet: 1 as const, label: `${i + 1}` }));
  }
  // engklek: mountain shape of 8 single cells.
  return Array.from({ length: 8 }, (_, i) => ({ n: i + 1, feet: (i === 7 ? 2 : 1) as 1 | 2, label: i === 7 ? 'Gunung' : `${i + 1}` }));
}

export function hopKind(def: GameDef): string {
  const c = (def.opts as Record<string, unknown>).cells;
  return typeof c === 'string' ? c : 'engklek';
}

function num(x: unknown, fb: number): number {
  return typeof x === 'number' && Number.isFinite(x) ? x : fb;
}

/** Grid anchor for a player: grids ring the arena so nobody collides. */
export function gridOf(order: string[], id: string): { x: number; z: number; yaw: number } {
  const i = Math.max(0, order.indexOf(id));
  const n = Math.max(1, order.length);
  const a = (i / n) * Math.PI * 2;
  return { x: Math.sin(a) * 11, z: Math.cos(a) * 11, yaw: Math.atan2(-Math.sin(a), -Math.cos(a)) };
}

function fresh(botT: number): HopPlayer {
  return { cell: -1, stone: -1, goal: -1, dir: 'out', stage: 'throw', wob: 0, cleared: [], done: false, doneT: 0, faults: 0, botT };
}

// The next cell this player must hop to (-1 = home). The stone cell is
// skipped on the way out (except when it is the top: you must touch the top
// to turn); on the way back you land on it and pick the stone up.
export function expected(s: HopState, p: HopPlayer): number {
  const top = s.layout.length - 1;
  if (p.dir === 'out') {
    let next = p.cell + 1;
    if (next === p.stone && next !== top) next += 1;
    if (next > top) {
      p.dir = 'back';
      if (p.stone === top) { p.stone = -1; } // stone was on the top: grabbed on the turn
      return expected(s, p);
    }
    return next;
  }
  return p.cell - 1;
}

function fault(s: HopState, p: HopPlayer, id: string, ctx: Ctx, why: string): void {
  p.faults += 1;
  p.cell = -1; p.stone = -1; p.goal = -1; p.dir = 'out'; p.stage = 'throw'; p.wob = 0;
  ctx.emit({ e: 'fx', name: 'fault', id, text: why });
}

function progress(s: HopState, p: HopPlayer): number {
  if (p.done) return 100000 - p.doneT * 10 - p.faults;
  // Cleared cells first, then how far along the current cycle you are.
  const top = s.layout.length;
  const along = p.stage === 'throw' ? 0
    : p.dir === 'back' ? top + (top - Math.max(0, p.cell)) + 1
    : p.cell + 2;
  return p.cleared.length * 1000 + along * 10 - p.faults * 3;
}

function leaders(s: HopState): string[] {
  let best = -Infinity;
  for (const id of s.order) {
    const p = s.ps[id];
    if (p) best = Math.max(best, progress(s, p));
  }
  return s.order.filter((id) => { const p = s.ps[id]; return p ? progress(s, p) === best : false; });
}

export const engine: Engine<HopState> = {
  id: 'hop',

  start(ctx: Ctx): HopState {
    const layout = hopLayout(ctx.def);
    const s: HopState = { layout, kind: hopKind(ctx.def), ps: {}, order: [...ctx.ids], winners: [], over: false, t: 0, seen: {} };
    for (const id of s.order) {
      s.ps[id] = fresh(0.6 + ctx.rng() * 1.4);
      const gp = gridOf(s.order, id);
      ctx.move(id, gp.x, gp.z);
    }
    return s;
  },

  step(s: HopState, ctx: Ctx): string[] | null {
    s.t += ctx.dt;
    if (s.over) return s.winners;
    if (s.order.length === 0) { s.over = true; s.winners = []; return []; }
    for (const id of s.order) {
      const p = s.ps[id];
      if (p && !p.done) {
        // Balance settles between hops, so brisk tapping never faults;
        // only truly frantic mashing wobbles out.
        p.wob = Math.max(0, p.wob - ctx.dt * 0.6);
        if (p.wob > 1) fault(s, p, id, ctx, 'wobble');
      }
    }
    const allDone = s.order.every((id) => s.ps[id]?.done);
    if (allDone || s.t >= ctx.def.secs) {
      s.over = true;
      s.winners = leaders(s);
      ctx.emit({ e: 'over' });
      return s.winners;
    }
    // Nobody has touched a stone or a cell for a while: the table is AFK.
    // End it early on progress instead of burning the whole clock.
    if (s.t > 25) {
      const pending = s.order.filter((id) => !s.ps[id]?.done);
      if (pending.length > 0 && pending.every((id) => s.t - (s.seen[id] ?? 0) > 20)) {
        s.over = true;
        s.winners = leaders(s);
        ctx.emit({ e: 'over' });
        return s.winners;
      }
    }
    return null;
  },

  act(s: HopState, id: string, a: Act, ctx: Ctx): void {
    const p = s.ps[id];
    if (!p || s.over || p.done) return;
    s.seen[id] = s.t;
    if (a.a === 'stone') {
      if (p.stage !== 'throw') return;
      const n = Math.floor(num(a.n, NaN));
      if (!Number.isFinite(n) || n < 0 || n >= s.layout.length) return;
      if (p.cleared.includes(n)) return; // already cleared: throw again, no penalty
      p.stone = n; p.goal = n;
      p.stage = 'hop';
      p.cell = -1; p.dir = 'out'; p.wob = 0;
      ctx.emit({ e: 'fx', name: 'toss', id, n });
      return;
    }
    if (a.a === 'hop') {
      if (p.stage !== 'hop') return;
      const n = Math.floor(num(a.n, NaN));
      if (!Number.isFinite(n) || n < -1 || n >= s.layout.length) return;
      const want = expected(s, p);
      if (n !== want) { fault(s, p, id, ctx, 'pattern'); return; }
      if (n >= 0) {
        const cell = s.layout[n];
        if (!cell) { fault(s, p, id, ctx, 'pattern'); return; }
        if (a.m !== undefined && Math.floor(num(a.m, -1)) !== cell.feet) { fault(s, p, id, ctx, 'feet'); return; }
      }
      p.cell = n;
      p.wob += 0.02 + ctx.rng() * 0.06;
      ctx.emit({ e: 'fx', name: 'hop', id, n });
      if (n === s.layout.length - 1 && p.dir === 'out') {
        p.dir = 'back'; // touched the top: turn around
        if (p.stone === n) p.stone = -1; // the stone was waiting on the top
        ctx.emit({ e: 'fx', name: 'turn', id });
      }
      if (p.dir === 'back' && n === p.stone && p.stone >= 0) {
        p.stone = -1; // picked the stone up off the cell
        ctx.emit({ e: 'fx', name: 'pickup', id });
      }
      if (p.dir === 'back' && n === -1 && p.stone === -1) {
        // Home with the stone: the goal cell is cleared, next turn.
        if (p.goal >= 0 && !p.cleared.includes(p.goal)) p.cleared.push(p.goal);
        p.goal = -1;
        p.stage = 'throw'; p.dir = 'out'; p.wob = 0;
        ctx.emit({ e: 'fx', name: 'clear', id, n: p.cleared.length });
        if (p.cleared.length >= s.layout.length) {
          p.done = true; p.doneT = s.t;
          ctx.emit({ e: 'fx', name: 'finish', id });
        }
      }
      return;
    }
  },

  leave(s: HopState, id: string, ctx: Ctx): void {
    const i = s.order.indexOf(id);
    if (i < 0) return;
    s.order.splice(i, 1);
    delete s.ps[id];
    if (s.order.length === 0) { s.over = true; s.winners = []; return; }
    void ctx;
  },

  bots(s: HopState, ids: string[], ctx: Ctx): void {
    if (s.over) return;
    for (const id of ids) {
      const p = s.ps[id];
      if (!p || p.done) continue;
      const gp = gridOf(s.order, id);
      ctx.steer(id, gp.x, gp.z, 1.4);
      p.botT -= ctx.dt;
      if (p.botT > 0) continue;
      p.botT = 0.5 + ctx.rng() * 0.9;
      if (p.stage === 'throw') {
        const open = s.layout.map((_, i) => i).filter((i) => !p.cleared.includes(i));
        if (open.length === 0) continue;
        const target = open[Math.floor(ctx.rng() * open.length) % open.length] as number;
        engine.act(s, id, { a: 'stone', n: target }, ctx);
      } else {
        const want = expected(s, p);
        if (want === -2) {
          engine.act(s, id, { a: 'hop', n: p.stone }, ctx);
        } else if (ctx.rng() < 0.1) {
          engine.act(s, id, { a: 'hop', n: want + 1 }, ctx); // a human slip
        } else {
          const cell = s.layout[want];
          engine.act(s, id, { a: 'hop', n: want, m: cell ? cell.feet : 1 }, ctx);
        }
      }
    }
  },

  canMove(): boolean { return false; },
  maxSpeed(): number { return RUN; },

  view(s: HopState, _def: GameDef): Partial<GameView> {
    const score: Record<string, number> = {};
    for (const id of s.order) { const p = s.ps[id]; score[id] = p ? Math.round(progress(s, p)) : 0; }
    const data: Record<string, unknown> = {};
    for (const id of s.order) {
      const p = s.ps[id] ?? fresh(1);
      data[id] = { cell: p.cell, stone: p.stone, goal: p.goal, dir: p.dir, stage: p.stage, done: p.done, faults: p.faults, cleared: [...p.cleared] };
    }
    return {
      kind: 'pakdam',
      phase: s.over ? 'over' : 'play',
      turn: null,
      score,
      winners: [...s.winners],
      data: { kind: s.kind, layout: s.layout, players: data, order: [...s.order] },
    };
  },
};
