// Kazaki-razboyniki (Cossacks and Robbers). Cossacks chase; caught robbers
// wait in the camp until a free robber touches the camp circle and frees them
// all (3 s immunity). Robbers win if anyone is still free when time runs out.
// The robbers share a secret word, dealt in data and announced as pops.
import { RUN } from '../protocol.ts';
import type { Act, GameView } from '../protocol.ts';
import type { Ctx, Engine, GameDef } from './types.ts';

const TAG = 1.1;
const COUNTDOWN = 5;
const OVER_T = 6;
const CAMP = { x: 0, z: -13, r: 3.2 };

const WORDS: [string, string][] = [
  ['Svoboda', 'freedom'],
  ['Zarya', 'dawn'],
  ['Kostyor', 'bonfire'],
  ['Reka', 'river'],
  ['Veter', 'wind'],
  ['Sokol', 'falcon'],
  ['Luna', 'moon'],
  ['Iskra', 'spark'],
  ['Polyana', 'meadow'],
  ['Tropka', 'path'],
];

export interface JailState {
  phase: 'countdown' | 'play' | 'over';
  left: number;
  members: string[];
  cossacks: string[];
  robbers: string[];
  camp: string[];
  score: Record<string, number>;
  immune: Record<string, number>;
  word: string;
  meaning: string;
  wordT: number;
  winners: string[];
  done: boolean;
  think: Record<string, number>;
  brave: Record<string, number>;
}

function num(x: unknown, fb: number): number {
  return typeof x === 'number' && Number.isFinite(x) ? x : fb;
}

// Random keys + sort = a uniform shuffle for continuous keys.
function shuffled(ids: string[], rng: () => number): string[] {
  return [...ids].map((id) => ({ id, k: rng() })).sort((a, b) => a.k - b.k).map((o) => o.id);
}

function dist(ctx: Ctx, a: string, b: string): number {
  const pa = ctx.pos.get(a);
  const pb = ctx.pos.get(b);
  if (!pa || !pb) return Infinity;
  return Math.hypot(pa.x - pb.x, pa.z - pb.z);
}

function nearCamp(ctx: Ctx, id: string, pad: number): boolean {
  const p = ctx.pos.get(id);
  return !!p && Math.hypot(p.x - CAMP.x, p.z - CAMP.z) <= CAMP.r + pad;
}

function campSpot(k: number): [number, number] {
  return [CAMP.x - 1.2 + (k % 3) * 1.2, CAMP.z - 0.8 + Math.floor(k / 3) * 1.2];
}

function finish(s: JailState, ctx: Ctx, winners: string[]): string[] {
  s.phase = 'over';
  s.left = OVER_T;
  s.winners = [...winners];
  s.done = true;
  ctx.emit({ e: 'over' });
  return [...winners];
}

export const engine: Engine<JailState> = {
  id: 'jail',

  start(ctx: Ctx): JailState {
    const ids = shuffled(ctx.ids, ctx.rng);
    const nCos = Math.max(1, Math.floor(ids.length / 5));
    const w = WORDS[Math.floor(ctx.rng() * WORDS.length) % WORDS.length] as [string, string];
    const s: JailState = {
      phase: 'countdown', left: COUNTDOWN,
      members: [...ctx.ids],
      cossacks: ids.slice(0, nCos),
      robbers: ids.slice(nCos),
      camp: [], score: {}, immune: {},
      word: w[0], meaning: w[1], wordT: 2,
      winners: [], done: false, think: {}, brave: {},
    };
    for (const id of ctx.ids) {
      s.score[id] = 0;
      s.brave[id] = ctx.rng();
    }
    s.cossacks.forEach((id, i) => ctx.move(id, -4 + i * 2.5, 6));
    s.robbers.forEach((id, i) => ctx.move(id, -8 + (i % 5) * 4, -4 - Math.floor(i / 5) * 3));
    return s;
  },

  step(s: JailState, ctx: Ctx): string[] | null {
    if (s.done) return null;
    const dt = Math.max(0, Math.min(1, num(ctx.dt, 0.1)));
    const t = ctx.t;
    s.left -= dt;
    if (s.phase === 'countdown') {
      if (s.left <= 0) {
        s.phase = 'play';
        s.left = num(ctx.def.secs, 90);
        ctx.emit({ e: 'start' });
        ctx.emit({ e: 'fx', name: 'word', text: s.word });
      }
      return null;
    }
    if (s.phase !== 'play') return null;
    for (const id of Object.keys(s.immune)) {
      if ((s.immune[id] ?? 0) <= t) delete s.immune[id];
    }
    s.wordT -= dt;
    if (s.wordT <= 0) {
      s.wordT = 20;
      ctx.emit({ e: 'fx', name: 'word', text: s.word });
    }

    // Cossacks catch free robbers.
    for (const r of s.robbers) {
      if (s.camp.includes(r) || r in s.immune) continue;
      for (const c of s.cossacks) {
        if (dist(ctx, r, c) <= TAG) {
          s.camp.push(r);
          const [x, z] = campSpot(s.camp.length - 1);
          ctx.move(r, x, z);
          s.score[c] = (s.score[c] ?? 0) + 1;
          ctx.emit({ e: 'tag', by: c, id: r });
          break;
        }
      }
    }
    // A free robber touching the camp frees everyone held.
    if (s.camp.length > 0) {
      for (const r of s.robbers) {
        if (s.camp.includes(r) || r in s.immune) continue;
        if (nearCamp(ctx, r, 0.4)) {
          const freed = [...s.camp];
          s.camp = [];
          freed.forEach((h, k) => {
            ctx.move(h, CAMP.x - 2 + k * 1.3, CAMP.z + CAMP.r + 1);
            s.immune[h] = t + 3;
          });
          s.immune[r] = t + 3;
          s.score[r] = (s.score[r] ?? 0) + freed.length;
          for (const h of freed) ctx.emit({ e: 'free', by: r, id: h });
          break;
        }
      }
    }

    if (s.left <= 0) {
      const free = s.robbers.filter((r) => !s.camp.includes(r));
      return finish(s, ctx, free.length > 0 ? free : [...s.cossacks]);
    }
    return null;
  },

  act(_s: JailState, _id: string, _a: Act, _ctx: Ctx): void {
    // Movement only; every act is illegal and ignored.
  },

  leave(s: JailState, id: string, ctx: Ctx): void {
    s.members = s.members.filter((x) => x !== id);
    s.cossacks = s.cossacks.filter((x) => x !== id);
    s.robbers = s.robbers.filter((x) => x !== id);
    s.camp = s.camp.filter((x) => x !== id);
    delete s.immune[id];
    if (s.done || s.phase !== 'play') return;
    if (s.members.length < 2) {
      finish(s, ctx, [...s.members]);
      return;
    }
    if (s.cossacks.length === 0 && s.robbers.length > 0) {
      s.cossacks = [s.robbers[0] as string];
      s.robbers = s.robbers.slice(1);
      s.camp = s.camp.filter((x) => x !== s.cossacks[0]);
    }
    if (s.robbers.length === 0) finish(s, ctx, [...s.cossacks]);
  },

  bots(s: JailState, ids: string[], ctx: Ctx): void {
    if (s.phase !== 'play' || s.done) return;
    const spd = RUN * 0.82;
    for (const id of ids) {
      if (!s.members.includes(id)) continue;
      if (s.camp.includes(id)) continue;
      const p = ctx.pos.get(id);
      if (!p) continue;
      const think = (s.think[id] ?? 0) - ctx.dt;
      s.think[id] = think;
      if (s.cossacks.includes(id)) {
        let best: string | null = null;
        let bd = Infinity;
        for (const r of s.robbers) {
          if (s.camp.includes(r) || r in s.immune) continue;
          const d = dist(ctx, id, r);
          if (d < bd) { bd = d; best = r; }
        }
        if (best) {
          const q = ctx.pos.get(best);
          if (q) ctx.steer(id, q.x, q.z, spd);
        } else {
          ctx.steer(id, 0, -6, spd * 0.5);
        }
        continue;
      }
      if (!s.robbers.includes(id)) continue;
      // Brave robbers run rescue; others scatter from the nearest cossack.
      const held = s.camp.length;
      const brave = (s.brave[id] ?? 0.5) > (held > 0 ? 0.35 : 0.9);
      if (brave && held > 0 && think <= 0) s.think[id] = 0.4 + ctx.rng() * 0.6;
      if (brave && held > 0) {
        let danger: string | null = null;
        let dd = 2.2;
        for (const c of s.cossacks) {
          const d = dist(ctx, id, c);
          if (d < dd) { dd = d; danger = c; }
        }
        if (danger) {
          const q = ctx.pos.get(danger);
          if (q) ctx.steer(id, p.x + (p.x - q.x) * 2, p.z + (p.z - q.z) * 2, spd);
          continue;
        }
        ctx.steer(id, CAMP.x, CAMP.z + CAMP.r + 0.6, spd);
        continue;
      }
      let tx = p.x * 1.1;
      let tz = p.z * 1.1 - 2;
      for (const c of s.cossacks) {
        const q = ctx.pos.get(c);
        if (!q) continue;
        const d = Math.hypot(p.x - q.x, p.z - q.z);
        if (d < 4 && d > 1e-3) {
          tx += ((p.x - q.x) / d) * 4;
          tz += ((p.z - q.z) / d) * 4;
        }
      }
      const r = Math.hypot(tx, tz);
      if (r > 17) { tx *= 17 / r; tz *= 17 / r; }
      ctx.steer(id, tx, tz, spd * 0.95);
    }
  },

  canMove(s: JailState, id: string): boolean {
    if (s.phase !== 'play') return false;
    if (!s.members.includes(id)) return false;
    if (s.camp.includes(id)) return false;
    return true;
  },

  maxSpeed(_s: JailState, _id: string): number {
    return RUN;
  },

  view(s: JailState, def: GameDef): Partial<GameView> {
    const sides: Record<string, 'A' | 'B'> = {};
    for (const id of s.cossacks) sides[id] = 'A';
    for (const id of s.robbers) sides[id] = 'B';
    return {
      game: def.id,
      engine: 'jail',
      turn: null,
      kind: 'pakdam',
      phase: s.phase,
      left: Math.max(0, s.left),
      round: 1,
      players: [...s.members],
      it: [...s.cossacks],
      frozen: [],
      out: [...s.camp],
      score: { ...s.score },
      sides,
      winners: [...s.winners],
      data: {
        camp: { ...CAMP }, held: [...s.camp],
        word: s.word, meaning: s.meaning,
      },
    };
  },
};
