// Blind (Kanamachi): one seeker hunts blindfold while the rest sneak up,
// poke ({a:'poke'}) within 2.5 m to score, and scatter. Touch the seeker and
// you become the seeker. Most points when time runs out (or first to 5) wins.
import { RUN } from '../protocol.ts';
import type { Act, GameView } from '../protocol.ts';
import type { Ctx, Engine, GameDef } from './types.ts';

const POKE_D = 2.5;
const CATCH_D = 1.0;
const TARGET = 5;
const COOL = 1.5;

export interface BlindState {
  actors: string[];
  seeker: string;
  scores: Record<string, number>;
  cool: Record<string, number>;
  target: number;
  over: string[] | null;
  stepT: number;
  mem: Record<string, { react: number; tx: number; tz: number; flee: number; wob: number }>;
}

function num(x: unknown, fb: number): number {
  return typeof x === 'number' && Number.isFinite(x) ? x : fb;
}

function dist(ax: number, az: number, bx: number, bz: number): number {
  return Math.hypot(ax - bx, az - bz);
}

function leaders(s: BlindState): string[] {
  let best = -Infinity;
  for (const id of s.actors) best = Math.max(best, s.scores[id] ?? 0);
  const w = s.actors.filter((id) => (s.scores[id] ?? 0) === best);
  return w.length > 0 ? w : [...s.actors];
}

function shoutOf(def: GameDef): string {
  const c = def.opts['shout'];
  if (typeof c === 'string' && c.length > 0 && c.length <= 40) return c;
  return 'Bho!';
}

export const engine: Engine<BlindState> = {
  id: 'blind',

  start(ctx: Ctx): BlindState {
    const ids = [...ctx.ids];
    const s: BlindState = {
      actors: ids,
      seeker: ids[Math.floor(ctx.rng() * ids.length) % Math.max(1, ids.length)] ?? '',
      scores: {},
      cool: {},
      target: num(ctx.def.opts['target'], TARGET) || TARGET,
      over: null,
      stepT: 0,
      mem: {},
    };
    ids.forEach((id, i) => {
      s.scores[id] = 0;
      s.cool[id] = 0;
      const a = (i / Math.max(1, ids.length)) * Math.PI * 2;
      const r = id === s.seeker ? 0 : 6 + ctx.rng() * 4;
      ctx.move(id, Math.sin(a) * r, Math.cos(a) * r);
      s.mem[id] = { react: ctx.rng() * 0.5, tx: 0, tz: 0, flee: 0, wob: ctx.rng() * Math.PI * 2 };
    });
    ctx.emit({ e: 'start' });
    return s;
  },

  step(s: BlindState, ctx: Ctx): string[] | null {
    if (s.over) return s.over;
    if (s.actors.length < 2) {
      s.over = [...s.actors];
      return s.over;
    }
    if (ctx.t >= ctx.def.secs) {
      s.over = leaders(s);
      ctx.emit({ e: 'over' });
      return s.over;
    }
    for (const id of Object.keys(s.cool)) {
      s.cool[id] = Math.max(0, num(s.cool[id], 0) - ctx.dt);
    }
    const sp = ctx.pos.get(s.seeker);
    // Footstep ripples for the seeker's ears: moving players give themselves
    // away a few times a second. The art draws them from these events.
    s.stepT -= ctx.dt;
    if (s.stepT <= 0) {
      s.stepT = 0.5;
      for (const id of s.actors) {
        if (id === s.seeker) continue;
        const p = ctx.pos.get(id);
        if (p && num(p.speed, 0) > 1) ctx.emit({ e: 'fx', name: 'step', id, x: num(p.x, 0), z: num(p.z, 0) });
      }
    }
    // Fresh blindfolds need a breath: the new seeker cannot catch during the
    // handoff grace, so one tag cannot cascade down a piled-up crowd.
    if (sp && (s.cool[s.seeker] ?? 0) <= 0) {
      const sx = num(sp.x, 0), sz = num(sp.z, 0);
      for (const id of s.actors) {
        if (id === s.seeker) continue;
        const p = ctx.pos.get(id)!;
        if (dist(sx, sz, num(p.x, 0), num(p.z, 0)) < CATCH_D) {
          const old = s.seeker;
          s.scores[old] = (s.scores[old] ?? 0) + 1;
          s.seeker = id;
          s.cool[id] = Math.max(s.cool[id] ?? 0, 1);
          ctx.emit({ e: 'tag', by: id, id: old });
          ctx.emit({ e: 'fx', name: 'catch', id, text: shoutOf(ctx.def) });
          const winner = (s.scores[old] ?? 0) >= s.target ? old
            : (s.scores[id] ?? 0) >= s.target ? id : null;
          if (winner) {
            s.over = [winner];
            ctx.emit({ e: 'over' });
            return s.over;
          }
          break;
        }
      }
    }
    return null;
  },

  act(s: BlindState, id: string, a: Act, ctx: Ctx): void {
    if (s.over || a.a !== 'poke') return;
    if (!ctx.pos.get(id) || id === s.seeker) return;
    if (!Object.prototype.hasOwnProperty.call(s.scores, id)) return;
    if ((s.cool[id] ?? 0) > 0) return;
    const sp = ctx.pos.get(s.seeker);
    const p = ctx.pos.get(id)!;
    if (!sp) return;
    if (dist(num(sp.x, 0), num(sp.z, 0), num(p.x, 0), num(p.z, 0)) > POKE_D) return;
    s.scores[id] = (s.scores[id] ?? 0) + 1;
    s.cool[id] = COOL;
    ctx.emit({ e: 'fx', name: 'poke', id, text: shoutOf(ctx.def) });
    if ((s.scores[id] ?? 0) >= s.target) {
      s.over = [id];
      ctx.emit({ e: 'over' });
    }
  },

  leave(s: BlindState, id: string, ctx: Ctx): void {
    s.actors = s.actors.filter((a) => a !== id);
    delete s.mem[id];
    delete s.cool[id];
    delete s.scores[id];
    if (s.actors.length === 0) { s.over = s.over ?? []; return; }
    if (s.seeker === id) {
      let best = s.actors[0] as string;
      for (const r of s.actors) {
        if ((s.scores[r] ?? 0) > (s.scores[best] ?? 0)) best = r;
      }
      s.seeker = best;
      ctx.emit({ e: 'fx', name: 'catch', id: best });
    }
    if (s.actors.length === 1 && !s.over) s.over = [...s.actors];
  },

  bots(s: BlindState, ids: string[], ctx: Ctx): void {
    const sp = ctx.pos.get(s.seeker);
    const sx = sp ? num(sp.x, 0) : 0;
    const sz = sp ? num(sp.z, 0) : 0;
    for (const id of ids) {
      const m = s.mem[id];
      const p = ctx.pos.get(id);
      if (!m || !p) continue;
      const px = num(p.x, 0), pz = num(p.z, 0);
      m.react -= ctx.dt;
      if (id === s.seeker) {
        // Sweep toward the nearest footsteps, with delay and error.
        if (m.react <= 0) {
          m.react = 0.25 + ctx.rng() * 0.4;
          let best: string | null = null;
          let bestD = Infinity;
          for (const other of s.actors) {
            if (other === id) continue;
            const q = ctx.pos.get(other);
            if (!q) continue;
            const d = dist(px, pz, num(q.x, 0), num(q.z, 0));
            if (d < bestD) { bestD = d; best = other; }
          }
          if (best) {
            const q = ctx.pos.get(best)!;
            m.tx = num(q.x, 0) + (ctx.rng() - 0.5) * 2.5;
            m.tz = num(q.z, 0) + (ctx.rng() - 0.5) * 2.5;
          }
        }
        ctx.steer(id, m.tx, m.tz, RUN * 0.85);
        continue;
      }
      // Sneak in, poke, flee. Pokes land from a 2 m standoff ring: running
      // right onto the seeker is how you get caught, so hold the ring and
      // only dart in to poke.
      const d = dist(px, pz, sx, sz);
      const nx = d > 1e-3 ? (px - sx) / d : 1;
      const nz = d > 1e-3 ? (pz - sz) / d : 0;
      if (m.flee > 0) {
        m.flee -= ctx.dt;
        if (m.react <= 0) {
          m.react = 0.3;
          m.tx = px + (px - sx) * 1.5 + (ctx.rng() - 0.5) * 3;
          m.tz = pz + (pz - sz) * 1.5 + (ctx.rng() - 0.5) * 3;
        }
        ctx.steer(id, m.tx, m.tz, RUN);
      } else if (d > POKE_D - 0.3) {
        if (m.react <= 0) {
          m.react = 0.3 + ctx.rng() * 0.4;
          const wob = Math.sin(ctx.t * 2 + m.wob) * 1.2;
          m.tx = sx + nx * (POKE_D - 0.3) + (ctx.rng() - 0.5) * 0.6 + wob * 0.3;
          m.tz = sz + nz * (POKE_D - 0.3) + (ctx.rng() - 0.5) * 0.6;
        }
        ctx.steer(id, m.tx, m.tz, RUN * 0.9);
      } else {
        engine.act(s, id, { a: 'poke' }, ctx);
        m.flee = 1 + ctx.rng() * 0.8;
        m.react = 0;
      }
    }
  },

  canMove(_s: BlindState, _id: string): boolean {
    return true;
  },

  maxSpeed(s: BlindState, id: string): number {
    return id === s.seeker ? RUN * 0.85 : RUN;
  },

  view(s: BlindState, _def: GameDef): Partial<GameView> {
    return {
      data: { seeker: s.seeker, target: s.target },
      score: { ...s.scores },
      winners: s.over ?? [],
      it: [s.seeker],
      frozen: [],
      out: [],
    };
  },
};
