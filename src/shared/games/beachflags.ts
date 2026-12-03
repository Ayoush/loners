// Beach Flags: surf lifesavers' sprint. Everyone lies face down on the start
// line facing away; the whistle frees them; they turn, sprint 15 m and grab
// one of N-1 flags in the sand. Whoever misses sits out; repeat to one winner.
// Computer players react 0.2-0.5 s after the whistle, like a good start.
import { RUN } from '../protocol.ts';
import type { Act, GameView } from '../protocol.ts';
import type { Ctx, Engine, GameDef } from './types.ts';

export const START_Z = -7.5;
const FLAG_Z = 7.5;
const GRAB_D = 1.0;
const DIVE_D = 2.2;
const DIVE_COOL = 1.5;
const RUSH_SECS = 20;

export interface FlagSpot { x: number; z: number; taken: boolean; by: string | null }

export interface FlagsState {
  members: string[];
  alive: string[];
  out: string[];
  round: number;
  phase: 'wait' | 'rush' | 'over';
  waitT: number;
  rushT: number;
  flags: FlagSpot[];
  grabbed: string[]; // alive players holding a flag this rush
  react: Record<string, number>; // whistle reaction delay left per player
  diveT: Record<string, number>; // dive cooldown left per player
  think: Record<string, number>; // bot wobble timer
  lane: Record<string, number>; // bot lateral offset
  winners: string[];
  done: boolean;
}

function num(x: unknown, fb: number): number {
  return typeof x === 'number' && Number.isFinite(x) ? x : fb;
}

function shuffled(ids: string[], rng: () => number): string[] {
  return [...ids].map((id) => ({ id, k: rng() })).sort((a, b) => a.k - b.k).map((o) => o.id);
}

/** Line the survivors up facing away, flags stuck 15 m ahead. */
function setupRound(s: FlagsState, ctx: Ctx): void {
  const n = s.alive.length;
  s.alive.forEach((id, i) => {
    const x = n === 1 ? 0 : -8 + (16 * i) / (n - 1);
    ctx.move(id, x, START_Z);
  });
  s.flags = [];
  const nf = Math.max(1, n - 1);
  for (let i = 0; i < nf; i++) {
    const x = nf === 1 ? 0 : -8 + (16 * i) / (nf - 1);
    s.flags.push({ x, z: FLAG_Z, taken: false, by: null });
  }
  s.grabbed = [];
  s.phase = 'wait';
  s.waitT = 1.5 + ctx.rng() * 2;
  s.rushT = RUSH_SECS;
  s.react = {};
  for (const id of s.alive) s.react[id] = 0.2 + ctx.rng() * 0.3;
}

function freeFlag(s: FlagsState): FlagSpot | null {
  for (const f of s.flags) if (!f.taken) return f;
  return null;
}

function nearestFree(s: FlagsState, ctx: Ctx, id: string): FlagSpot | null {
  const p = ctx.pos.get(id);
  if (!p) return freeFlag(s);
  let best: FlagSpot | null = null;
  let bd = Infinity;
  for (const f of s.flags) {
    if (f.taken) continue;
    const d = Math.hypot(num(p.x, 0) - f.x, num(p.z, 0) - f.z);
    if (d < bd) { bd = d; best = f; }
  }
  return best;
}

function grab(s: FlagsState, ctx: Ctx, id: string): void {
  const p = ctx.pos.get(id);
  if (!p) return;
  for (const f of s.flags) {
    if (f.taken) continue;
    if (Math.hypot(num(p.x, 0) - f.x, num(p.z, 0) - f.z) <= GRAB_D) {
      f.taken = true;
      f.by = id;
      s.grabbed.push(id);
      ctx.emit({ e: 'fx', name: 'grab', id, n: s.flags.filter((g) => g.taken).length });
      return;
    }
  }
}

/** The whistle settles a rush: flagless runners sit out, one winner ends it. */
function settle(s: FlagsState, ctx: Ctx): void {
  const missed = s.alive.filter((id) => !s.grabbed.includes(id));
  for (const id of missed) {
    if (!s.out.includes(id)) s.out.push(id);
    ctx.emit({ e: 'fx', name: 'miss', id });
  }
  s.alive = s.alive.filter((id) => s.grabbed.includes(id));
  if (s.alive.length <= 1) {
    s.done = true;
    s.phase = 'over';
    s.winners = [...s.alive];
    ctx.emit({ e: 'over' });
    return;
  }
  s.round += 1;
  setupRound(s, ctx);
  ctx.emit({ e: 'fx', name: 'whistle', text: `Round ${s.round}` });
}

export const engine: Engine<FlagsState> = {
  id: 'beachflags',

  start(ctx: Ctx): FlagsState {
    const s: FlagsState = {
      members: [...ctx.ids], alive: shuffled(ctx.ids, ctx.rng), out: [],
      round: 1, phase: 'wait', waitT: 0, rushT: RUSH_SECS,
      flags: [], grabbed: [], react: {}, diveT: {}, think: {}, lane: {},
      winners: [], done: false,
    };
    setupRound(s, ctx);
    for (const id of ctx.ids) {
      s.diveT[id] = 0;
      s.think[id] = 0;
      s.lane[id] = 0;
    }
    ctx.emit({ e: 'start' });
    return s;
  },

  step(s: FlagsState, ctx: Ctx): string[] | null {
    if (s.done) return s.winners;
    if (s.alive.length === 0) {
      s.done = true;
      s.phase = 'over';
      return [];
    }
    if (s.alive.length === 1 && s.phase !== 'over') {
      s.done = true;
      s.phase = 'over';
      s.winners = [...s.alive];
      ctx.emit({ e: 'over' });
      return s.winners;
    }
    const dt = Math.max(0, Math.min(1, num(ctx.dt, 0.1)));
    for (const id of s.alive) s.diveT[id] = Math.max(0, num(s.diveT[id], 0) - dt);
    if (ctx.t >= ctx.def.secs) {
      s.done = true;
      s.phase = 'over';
      s.winners = [...s.alive];
      ctx.emit({ e: 'over' });
      return s.winners;
    }
    if (s.phase === 'wait') {
      s.waitT -= dt;
      if (s.waitT <= 0) {
        s.phase = 'rush';
        s.rushT = RUSH_SECS;
        ctx.emit({ e: 'fx', name: 'whistle' });
        ctx.emit({ e: 'start' });
      }
      return null;
    }
    // Rush: grabs land, then the round settles when every flag is held.
    for (const id of [...s.alive]) {
      if (!s.grabbed.includes(id)) grab(s, ctx, id);
    }
    if (s.flags.length > 0 && s.flags.every((f) => f.taken)) {
      settle(s, ctx);
      return s.done ? s.winners : null;
    }
    s.rushT -= dt;
    if (s.rushT <= 0) {
      // Stragglers decide it: the flagless runner nearest a flag survives alone.
      if (s.grabbed.length === 0 && s.alive.length > 0) {
        let best = s.alive[0] as string;
        let bd = Infinity;
        for (const id of s.alive) {
          const p = ctx.pos.get(id);
          const d = p ? Math.hypot(num(p.x, 0), num(p.z, 0) - FLAG_Z) : Infinity;
          if (d < bd) { bd = d; best = id; }
        }
        s.grabbed = [best];
        const f = freeFlag(s);
        if (f) { f.taken = true; f.by = best; }
      } else {
        // Late runners without a flag are out; the grabbed carry on.
        for (const id of [...s.alive]) {
          if (!s.grabbed.includes(id) && !s.out.includes(id)) s.out.push(id);
        }
        s.alive = [...s.grabbed];
      }
      if (s.alive.length <= 1) {
        s.done = true;
        s.phase = 'over';
        s.winners = [...s.alive];
        ctx.emit({ e: 'over' });
        return s.winners;
      }
      s.round += 1;
      setupRound(s, ctx);
      ctx.emit({ e: 'fx', name: 'whistle', text: `Round ${s.round}` });
    }
    return null;
  },

  act(s: FlagsState, id: string, a: Act, ctx: Ctx): void {
    if (s.done || s.phase !== 'rush' || !s.alive.includes(id)) return;
    if (s.grabbed.includes(id)) return;
    if (a.a !== 'dive') return;
    if (num(s.diveT[id], 0) > 0) return;
    const p = ctx.pos.get(id);
    if (!p) return;
    s.diveT[id] = DIVE_COOL;
    ctx.move(id, num(p.x, 0), Math.min(FLAG_Z + 1, num(p.z, 0) + DIVE_D));
    ctx.emit({ e: 'fx', name: 'dive', id });
  },

  leave(s: FlagsState, id: string, ctx: Ctx): void {
    s.members = s.members.filter((x) => x !== id);
    s.alive = s.alive.filter((x) => x !== id);
    s.grabbed = s.grabbed.filter((x) => x !== id);
    s.out = s.out.filter((x) => x !== id);
    delete s.react[id];
    delete s.diveT[id];
    for (const f of s.flags) {
      if (f.by === id) { f.taken = false; f.by = null; }
    }
    if (s.done) return;
    if (s.alive.length <= 1) {
      s.done = true;
      s.phase = 'over';
      s.winners = [...s.alive];
      return;
    }
    if (s.phase === 'rush' && s.flags.length > 0 && s.flags.every((f) => f.taken)) {
      settle(s, ctx);
    }
  },

  bots(s: FlagsState, ids: string[], ctx: Ctx): void {
    if (s.done || s.phase !== 'rush') return;
    for (const id of ids) {
      if (!s.alive.includes(id) || s.grabbed.includes(id)) continue;
      const left = num(s.react[id], 0) - ctx.dt;
      s.react[id] = left;
      if (left > 0) continue; // still face down, counting the whistle
      const p = ctx.pos.get(id);
      if (!p) continue;
      const f = nearestFree(s, ctx, id);
      if (!f) continue;
      const think = num(s.think[id], 0) - ctx.dt;
      s.think[id] = think;
      if (think <= 0) {
        s.think[id] = 0.3 + ctx.rng() * 0.5;
        s.lane[id] = (ctx.rng() * 2 - 1) * 0.8;
      }
      const tx = f.x + num(s.lane[id], 0);
      ctx.steer(id, tx, f.z, RUN * 0.92);
      const d = Math.hypot(num(p.x, 0) - f.x, num(p.z, 0) - f.z);
      if (d < 3.5 && num(s.diveT[id], 0) <= 0) {
        s.diveT[id] = DIVE_COOL;
        ctx.move(id, num(p.x, 0), Math.min(FLAG_Z + 1, num(p.z, 0) + DIVE_D));
        ctx.emit({ e: 'fx', name: 'dive', id });
      }
    }
  },

  canMove(s: FlagsState, id: string): boolean {
    return s.phase === 'rush' && s.alive.includes(id) && !s.grabbed.includes(id);
  },

  maxSpeed(): number {
    return RUN;
  },

  view(s: FlagsState, def: GameDef): Partial<GameView> {
    const score: Record<string, number> = {};
    for (const id of s.members) score[id] = s.round - (s.alive.includes(id) ? 1 : 0);
    return {
      game: def.id,
      engine: 'beachflags',
      turn: null,
      kind: 'pakdam',
      phase: s.done ? 'over' : 'play',
      left: Math.max(0, s.phase === 'wait' ? s.waitT : s.rushT),
      round: s.round,
      players: [...s.alive],
      it: [],
      frozen: [],
      out: [...s.out],
      score,
      winners: [...s.winners],
      data: {
        mode: s.phase,
        flags: s.flags.map((f) => ({ ...f })),
        startZ: START_Z,
        whistleIn: s.phase === 'wait' ? Math.max(0, s.waitT) : 0,
      },
    };
  },
};
