// Tenten, the Nigerian leg game. Players pair up and face each other; on
// every drum beat both pick left or right ({a:'leg', n:0|1}) inside the
// window. Matching legs score the pair's leader, different legs score the
// follower; a missed beat gives the point away. The tempo rises every beat;
// first to 10 takes the tournament.
import { RUN } from '../protocol.ts';
import type { Act, GameView } from '../protocol.ts';
import type { Ctx, Engine, GameDef } from './types.ts';

export interface TentenPair { a: string; b: string }
export interface TentenState {
  order: string[];
  pairs: TentenPair[];
  resting: string | null;
  scores: Record<string, number>;
  beat: number;
  beatT: number;
  interval: number; // seconds per beat, shrinks as the drums quicken
  choices: Record<string, number>; // id -> 0|1 for the current beat
  actedBeat: Record<string, number>; // id -> beat index already played (bots)
  botT: Record<string, number>;
  winners: string[];
  over: boolean;
  t: number;
}

export const TENTEN_TARGET = 10;
const START_BEAT = 1.1;
const MIN_BEAT = 0.45;

function num(x: unknown, fb: number): number {
  return typeof x === 'number' && Number.isFinite(x) ? x : fb;
}

function repack(s: TentenState, ctx: Ctx): void {
  s.pairs = [];
  for (let i = 0; i + 1 < s.order.length; i += 2) {
    s.pairs.push({ a: s.order[i] as string, b: s.order[i + 1] as string });
  }
  s.resting = s.order.length % 2 === 1 ? (s.order[s.order.length - 1] as string) : null;
  // Face each pair across a clap's width, pairs ringed around the centre.
  s.pairs.forEach((pr, i) => {
    const n = Math.max(1, s.pairs.length);
    const ang = (i / n) * Math.PI * 2;
    const cx = Math.sin(ang) * 4, cz = Math.cos(ang) * 4;
    const px = Math.cos(ang), pz = -Math.sin(ang);
    ctx.move(pr.a, cx + px * 1.1, cz + pz * 1.1);
    ctx.move(pr.b, cx - px * 1.1, cz - pz * 1.1);
  });
  if (s.resting) {
    const a = ctx.rng() * Math.PI * 2;
    ctx.move(s.resting, Math.sin(a) * 8, Math.cos(a) * 8);
  }
}

function topScores(s: TentenState): string[] {
  let best = -Infinity;
  for (const id of s.order) best = Math.max(best, s.scores[id] ?? 0);
  return s.order.filter((id) => (s.scores[id] ?? 0) === best);
}

function resolveBeat(s: TentenState, ctx: Ctx): void {
  for (const pr of s.pairs) {
    const ca = s.choices[pr.a];
    const cb = s.choices[pr.b];
    const okA = ca === 0 || ca === 1;
    const okB = cb === 0 || cb === 1;
    if (okA && okB) {
      if (ca === cb) {
        s.scores[pr.a] = (s.scores[pr.a] ?? 0) + 1;
        ctx.emit({ e: 'fx', name: 'match', id: pr.a, text: 'Gbà!' });
      } else {
        s.scores[pr.b] = (s.scores[pr.b] ?? 0) + 1;
        ctx.emit({ e: 'fx', name: 'split', id: pr.b, text: 'Ewo!' });
      }
    } else if (okA) {
      s.scores[pr.a] = (s.scores[pr.a] ?? 0) + 1;
      ctx.emit({ e: 'fx', name: 'late', id: pr.a, text: 'Late!' });
    } else if (okB) {
      s.scores[pr.b] = (s.scores[pr.b] ?? 0) + 1;
      ctx.emit({ e: 'fx', name: 'late', id: pr.b, text: 'Late!' });
    }
  }
  s.choices = {};
  s.beat += 1;
  s.beatT = 0;
  s.interval = Math.max(MIN_BEAT, s.interval * 0.985);
  ctx.emit({ e: 'fx', name: 'beat', n: s.beat });
}

export const engine: Engine<TentenState> = {
  id: 'tenten',

  start(ctx: Ctx): TentenState {
    const s: TentenState = {
      order: [...ctx.ids], pairs: [], resting: null, scores: {},
      beat: 0, beatT: 0, interval: START_BEAT, choices: {}, actedBeat: {}, botT: {},
      winners: [], over: false, t: 0,
    };
    for (const id of s.order) {
      s.scores[id] = 0;
      s.actedBeat[id] = -1;
      s.botT[id] = ctx.rng() * START_BEAT;
    }
    repack(s, ctx);
    return s;
  },

  step(s: TentenState, ctx: Ctx): string[] | null {
    s.t += ctx.dt;
    if (s.over) return s.winners;
    if (s.order.length === 0) { s.over = true; s.winners = []; return []; }
    s.beatT += ctx.dt;
    if (s.beatT >= s.interval) resolveBeat(s, ctx);
    for (const id of s.order) {
      if ((s.scores[id] ?? 0) >= TENTEN_TARGET) {
        s.over = true;
        s.winners = topScores(s);
        ctx.emit({ e: 'over' });
        return s.winners;
      }
    }
    if (s.t >= ctx.def.secs) {
      s.over = true;
      s.winners = topScores(s);
      ctx.emit({ e: 'over' });
      return s.winners;
    }
    return null;
  },

  act(s: TentenState, id: string, a: Act, ctx: Ctx): void {
    if (s.over || a.a !== 'leg') return;
    if (!s.order.includes(id) || id === s.resting) return;
    const n = num(a.n, NaN);
    if (n !== 0 && n !== 1) return;
    s.choices[id] = n;
    void ctx;
  },

  leave(s: TentenState, id: string, ctx: Ctx): void {
    const i = s.order.indexOf(id);
    if (i < 0) return;
    s.order.splice(i, 1);
    delete s.scores[id];
    delete s.choices[id];
    delete s.actedBeat[id];
    delete s.botT[id];
    if (s.order.length === 0) { s.over = true; s.winners = []; return; }
    if (s.order.length === 1) { s.over = true; s.winners = [...s.order]; return; }
    repack(s, ctx);
  },

  bots(s: TentenState, ids: string[], ctx: Ctx): void {
    if (s.over) return;
    for (const id of ids) {
      if (!s.order.includes(id) || id === s.resting) continue;
      if ((s.actedBeat[id] ?? -1) >= s.beat) continue;
      s.botT[id] = num(s.botT[id], 0.5) - ctx.dt;
      if (s.botT[id] > 0) continue;
      s.botT[id] = ctx.rng() * s.interval;
      // Mostly on the beat, sometimes late (the point slips away).
      if (ctx.rng() < 0.08) { s.actedBeat[id] = s.beat; continue; }
      s.choices[id] = ctx.rng() < 0.5 ? 0 : 1;
      s.actedBeat[id] = s.beat;
    }
  },

  canMove(): boolean { return false; },
  maxSpeed(): number { return RUN; },

  view(s: TentenState, _def: GameDef): Partial<GameView> {
    const score: Record<string, number> = {};
    for (const id of s.order) score[id] = s.scores[id] ?? 0;
    return {
      kind: 'pakdam',
      phase: s.over ? 'over' : 'play',
      turn: null,
      score,
      winners: [...s.winners],
      data: {
        pairs: s.pairs.map((p) => ({ ...p })), resting: s.resting,
        beat: s.beat, interval: s.interval, target: TENTEN_TARGET,
        window: Math.max(0, s.interval - s.beatT),
      },
    };
  },
};
