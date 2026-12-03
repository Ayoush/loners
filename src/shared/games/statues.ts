// Statues: red-light-green-light. A wooden caller chants with its back turned
// (players run), then spins round (players freeze). Movers go back to the
// start line; first to touch the caller wins, the rest are ranked.
import { ARENA_R, RUN } from '../protocol.ts';
import type { Act, GameView } from '../protocol.ts';
import type { Ctx, Engine, GameDef } from './types.ts';

export const START_Z = -16;
export const CALLER_Z = 16;
const GRACE = 0.35;
const MOVE_EPS = 0.35;
const TOUCH_D = 1.5;
const RUNOFF = 2.5;

export interface StatuesState {
  actors: string[];
  finished: string[];
  mode: 'chant' | 'watch' | 'chase'; // chase = dinner time: the wolf runs down the runners
  tMode: number;
  chantLen: number;
  watchLen: number;
  syllTotal: number;
  phrase: string;
  quick: number; // chant speedup as the round goes on
  runoff: number;
  wolf: { x: number; z: number }; // where the chasing wolf is
  wolfName: string | null; // the runner the wolf is (null = the old wooden wolf)
  chased: string[]; // runners already caught this chase
  lastBack: string[];
  last: Record<string, { x: number; z: number }>;
  over: string[] | null;
  mem: Record<string, { react: number; pause: number; lag: number; pace: number; tx: number }>;
}

export function phraseOf(def: GameDef): string {
  const c = def.opts['call'];
  if (typeof c === 'string' && c.length > 0 && c.length <= 80) return c;
  return 'Red light, green light!';
}

function num(x: unknown, fb: number): number {
  return typeof x === 'number' && Number.isFinite(x) ? x : fb;
}

function dist(ax: number, az: number, bx: number, bz: number): number {
  return Math.hypot(ax - bx, az - bz);
}

function fakeP(def: GameDef): number {
  const f = def.opts['fakeouts'];
  if (typeof f === 'boolean') return f ? 0.25 : 0;
  return 0.25;
}

function chaseOn(def: GameDef): boolean {
  return def.opts['chase'] === true;
}

function startChant(s: StatuesState, ctx: Ctx, def: GameDef): void {
  s.mode = 'chant';
  s.tMode = 0;
  s.chantLen = Math.max(1.1, (2.2 + ctx.rng() * 1.8) * s.quick);
  s.quick *= 0.94;
  s.lastBack = [];
  ctx.emit({ e: 'fx', name: 'chant' });
}

/** Dinner time: the wolf chases everyone back to the start line. */
function startChase(s: StatuesState, ctx: Ctx): void {
  s.mode = 'chase';
  s.tMode = 0;
  s.chased = [];
  s.wolf = { x: 0, z: CALLER_Z };
  ctx.emit({ e: 'fx', name: 'dinner', text: 'Dinner time!' });
}

/** The chase is over: survivors and the caught line up again and creep on. */
function endChase(s: StatuesState, ctx: Ctx, def: GameDef): void {
  s.chased = [];
  for (const id of s.actors) {
    if (s.finished.includes(id)) continue;
    const p = ctx.pos.get(id);
    const x = p ? num(p.x, 0) : 0;
    ctx.move(id, x, START_Z);
    s.last[id] = { x, z: START_Z };
  }
  s.wolf = { x: 0, z: CALLER_Z };
  startChant(s, ctx, def);
}

function endNow(s: StatuesState, ctx: Ctx): void {
  if (s.over) return;
  if (s.finished.length > 0) {
    s.over = [s.finished[0] as string];
    return;
  }
  let best: string | null = null;
  let bestD = Infinity;
  for (const id of s.actors) {
    const p = ctx.pos.get(id);
    if (!p) continue;
    const d = dist(num(p.x, 0), num(p.z, 0), 0, CALLER_Z);
    if (d < bestD) { bestD = d; best = id; }
  }
  s.over = best ? [best] : [];
}

const CHASE_SECS = 8;
const WOLF_TAG = 1.2;

/** The wolf runs at the nearest runner still out; the caught stand as the wolf's. */
function stepChase(s: StatuesState, ctx: Ctx): void {
  let target: string | null = null;
  let bd = Infinity;
  for (const id of s.actors) {
    if (s.finished.includes(id) || s.chased.includes(id)) continue;
    const p = ctx.pos.get(id);
    if (!p) continue;
    if (num(p.z, 0) <= START_Z + 0.5) continue; // home safe
    const d = Math.hypot(num(p.x, 0) - s.wolf.x, num(p.z, 0) - s.wolf.z);
    if (d < bd) { bd = d; target = id; }
  }
  if (target) {
    const p = ctx.pos.get(target);
    if (p) {
      const dx = num(p.x, 0) - s.wolf.x, dz = num(p.z, 0) - s.wolf.z;
      const d = Math.hypot(dx, dz) || 1;
      const stepLen = Math.min(d, RUN * 0.95 * ctx.dt);
      s.wolf.x += (dx / d) * stepLen;
      s.wolf.z += (dz / d) * stepLen;
      if (d <= WOLF_TAG) {
        s.chased.push(target);
        s.wolfName = target;
        ctx.emit({ e: 'tag', by: 'wolf', id: target });
      }
    }
  }
  let out = 0;
  for (const id of s.actors) {
    if (s.finished.includes(id) || s.chased.includes(id)) continue;
    const p = ctx.pos.get(id);
    if (p && num(p.z, 0) > START_Z + 0.5) out++;
  }
  if (out === 0 || s.tMode >= CHASE_SECS) endChase(s, ctx, ctx.def);
}

export const engine: Engine<StatuesState> = {
  id: 'statues',

  start(ctx: Ctx): StatuesState {
    const phrase = phraseOf(ctx.def);
    const s: StatuesState = {
      actors: [...ctx.ids],
      finished: [],
      mode: 'chant',
      tMode: 0,
      chantLen: 2.5 + ctx.rng() * 2,
      watchLen: 1.5,
      syllTotal: Math.max(2, phrase.split(/[\s,!?;]+/).filter((w) => w.length > 0).length),
      phrase,
      quick: 1,
      runoff: 0,
      wolf: { x: 0, z: CALLER_Z },
      wolfName: null,
      chased: [],
      lastBack: [],
      last: {},
      over: null,
      mem: {},
    };
    const n = Math.max(1, s.actors.length);
    s.actors.forEach((id, i) => {
      const x = n === 1 ? 0 : -10 + (20 * i) / (n - 1);
      ctx.move(id, x, START_Z);
      s.last[id] = { x, z: START_Z };
      s.mem[id] = { react: 0, pause: ctx.rng() * 0.5, lag: 0, pace: 0.7 + ctx.rng() * 0.25, tx: x * 0.3 };
    });
    ctx.emit({ e: 'start' });
    return s;
  },

  step(s: StatuesState, ctx: Ctx): string[] | null {
    if (s.over) return s.over;
    if (ctx.t >= ctx.def.secs) { endNow(s, ctx); return s.over; }
    // Measured speed beats reported speed: testkit steer() and lying
    // clients report 0 while moving. Jumps beyond a sprint are teleports.
    const spd = new Map<string, number>();
    for (const id of s.actors) {
      const p = ctx.pos.get(id);
      if (!p) continue;
      const px = num(p.x, 0), pz = num(p.z, 0);
      let est = 0;
      const l = s.last[id];
      if (l) {
        const d = Math.hypot(px - l.x, pz - l.z);
        est = d > RUN * ctx.dt * 1.4 + 0.3 || !(ctx.dt > 0) ? 0 : d / ctx.dt;
      }
      s.last[id] = { x: px, z: pz };
      spd.set(id, Math.max(num(p.speed, 0), est));
    }
    s.tMode += ctx.dt;
    if (s.mode === 'chant') {
      if (s.tMode >= s.chantLen) {
        if (chaseOn(ctx.def) && ctx.rng() < 0.35) {
          startChase(s, ctx);
        } else if (ctx.rng() < fakeP(ctx.def) && s.finished.length === 0) {
          s.tMode = 0;
          s.chantLen = 0.8 + ctx.rng() * 0.8;
          ctx.emit({ e: 'fx', name: 'fake', text: s.phrase });
        } else {
          s.mode = 'watch';
          s.tMode = 0;
          s.watchLen = 1.2 + ctx.rng() * 1.8;
          s.lastBack = [];
          for (const id of s.actors) {
            const m = s.mem[id];
            if (m) { m.lag = 0.1 + ctx.rng() * 0.35; m.react = 0; }
          }
          ctx.emit({ e: 'fx', name: 'turn' });
        }
      }
    } else if (s.mode === 'chase') {
      stepChase(s, ctx);
    } else if (s.tMode >= s.watchLen) {
      startChant(s, ctx, ctx.def);
    } else if (s.tMode > GRACE) {
      for (const id of s.actors) {
        if (s.finished.includes(id)) continue;
        const p = ctx.pos.get(id);
        if (!p) continue;
        if ((spd.get(id) ?? 0) > MOVE_EPS) {
          ctx.move(id, num(p.x, 0), START_Z);
          s.last[id] = { x: num(p.x, 0), z: START_Z };
          s.lastBack.push(id);
          ctx.emit({ e: 'fx', name: 'back', id });
        }
      }
    }
    // Touching the caller ranks you; the round ends shortly after the first.
    // Nobody ranks mid-chase: the wolf is running, not waiting to be touched.
    for (const id of s.mode === 'chase' ? [] : s.actors) {
      if (s.finished.includes(id)) continue;
      const p = ctx.pos.get(id);
      if (!p) continue;
      if (dist(num(p.x, 0), num(p.z, 0), 0, CALLER_Z) < TOUCH_D) {
        s.finished.push(id);
        ctx.emit({ e: 'fx', name: 'finish', id, n: s.finished.length });
      }
    }
    if (s.finished.length > 0) {
      s.runoff += ctx.dt;
      if (s.runoff >= RUNOFF) {
        s.over = [s.finished[0] as string];
        ctx.emit({ e: 'over' });
        return s.over;
      }
    }
    return null;
  },

  act(_s: StatuesState, _id: string, _a: Act, _ctx: Ctx): void {
    // Movement comes through state updates; there is nothing to tap.
  },

  leave(s: StatuesState, id: string, _ctx: Ctx): void {
    s.actors = s.actors.filter((a) => a !== id);
    s.finished = s.finished.filter((a) => a !== id);
    delete s.mem[id];
    delete s.last[id];
    if (s.actors.length === 0 && !s.over) s.over = [];
  },

  bots(s: StatuesState, ids: string[], ctx: Ctx): void {
    for (const id of ids) {
      const m = s.mem[id];
      const p = ctx.pos.get(id);
      if (!m || !p) continue;
      if (s.finished.includes(id)) { ctx.steer(id, p.x, p.z, 0); continue; }
      if (s.mode === 'chase') {
        if (s.chased.includes(id)) { ctx.steer(id, p.x, p.z, 0); continue; }
        ctx.steer(id, p.x, START_Z, RUN * m.pace); // dinner time: run home
        continue;
      }
      if (s.mode === 'chant') {
        if (m.pause > 0) { m.pause -= ctx.dt; ctx.steer(id, p.x, p.z, 0); continue; }
        if (ctx.rng() < 0.012) m.pause = 0.3 + ctx.rng() * 0.4;
        if (Math.abs(p.x - m.tx) < 0.5 && ctx.rng() < 0.05) m.tx = (ctx.rng() - 0.5) * 8;
        ctx.steer(id, m.tx, CALLER_Z, RUN * m.pace);
      } else {
        if (m.lag > 0) { m.lag -= ctx.dt; ctx.steer(id, m.tx, CALLER_Z, RUN * m.pace); }
        else ctx.steer(id, p.x, p.z, 0);
      }
    }
  },

  canMove(s: StatuesState, id: string): boolean {
    if (s.finished.includes(id)) return false;
    if (s.mode === 'chase' && s.chased.includes(id)) return false; // the wolf's catch stands still
    return true;
  },

  maxSpeed(_s: StatuesState, _id: string): number {
    return RUN;
  },

  view(s: StatuesState, def: GameDef): Partial<GameView> {
    const prog = s.mode === 'chant' ? Math.min(1, s.tMode / Math.max(0.01, s.chantLen)) : 1;
    const score: Record<string, number> = {};
    for (const id of s.actors) score[id] = s.finished.includes(id) ? 999 : 0;
    return {
      data: {
        mode: s.mode,
        facing: s.mode === 'watch',
        syll: Math.floor(prog * s.syllTotal),
        totalSyll: s.syllTotal,
        phrase: s.phrase,
        back: [...s.lastBack],
        done: [...s.finished],
        caller: [0, CALLER_Z],
        startZ: START_Z,
        wolf: { ...s.wolf },
        wolfName: s.wolfName,
        chased: [...s.chased],
      },
      score,
      winners: s.over ?? [],
      it: [],
      frozen: [],
      out: [],
    };
  },
};

export function arenaOK(): boolean {
  return Math.abs(START_Z) < ARENA_R && Math.abs(CALLER_Z) < ARENA_R;
}
