// Hawk (Laoying zhuo xiaoji): one hawk, one hen, chicks in a chain behind the
// hen. The hen blocks the hawk within 1.4 m; the hawk tags the last chick.
// Roles rotate after each catch; most tags wins.
import { RUN } from '../protocol.ts';
import type { Act, GameView } from '../protocol.ts';
import type { Ctx, Engine, GameDef } from './types.ts';

const BLOCK_D = 1.4;
const TAG_D = 1.1;
const LINK = 1.15;

export interface HawkState {
  hawk: string;
  hen: string;
  chain: string[];
  tags: Record<string, number>;
  round: number;
  maxRounds: number;
  over: string[] | null;
  mem: Record<string, { react: number; tx: number; tz: number; wob: number }>;
}

function num(x: unknown, fb: number): number {
  return typeof x === 'number' && Number.isFinite(x) ? x : fb;
}

function dist(ax: number, az: number, bx: number, bz: number): number {
  return Math.hypot(ax - bx, az - bz);
}

function topTags(s: HawkState, ids: string[]): string[] {
  let best = -Infinity;
  for (const id of ids) best = Math.max(best, s.tags[id] ?? 0);
  const w = ids.filter((id) => (s.tags[id] ?? 0) === best);
  return w.length > 0 ? w : [...ids];
}

function placeAll(s: HawkState, ctx: Ctx): void {
  const hen = ctx.pos.get(s.hen);
  const hx = hen ? num(hen.x, 0) : 0;
  const hz = hen ? num(hen.z, 0) : 2;
  ctx.move(s.hen, hx, hz);
  s.chain.forEach((id, i) => ctx.move(id, hx + (i % 2 === 0 ? 0.4 : -0.4), hz + LINK * (i + 1)));
  const hawk = ctx.pos.get(s.hawk);
  ctx.move(s.hawk, hawk ? num(hawk.x, 0) : 0, -4);
}

// Rope anchor for chick i: keep the link to the one in front near LINK,
// preserving the rope's current heading. No hawk term here on purpose:
// steering away from the hawk inside the anchor whips the chain around
// and makes the tail uncatchable. Dodging belongs to the hen.
function anchorFor(s: HawkState, i: number, ctx: Ctx): [number, number] {
  const front = i === 0 ? ctx.pos.get(s.hen) : ctx.pos.get(s.chain[i - 1] as string);
  const me = ctx.pos.get(s.chain[i] as string);
  const fx = front ? num(front.x, 0) : 0;
  const fz = front ? num(front.z, 0) : 2;
  if (!me) return [fx, fz + LINK];
  const cx = num(me.x, 0), cz = num(me.z, 0);
  let dx = cx - fx, dz = cz - fz;
  const d = Math.hypot(dx, dz);
  if (d < 1e-6) return [fx, fz + LINK];
  dx /= d; dz /= d;
  const want = Math.min(Math.max(d, LINK * 0.6), LINK);
  return [fx + dx * want, fz + dz * want];
}

function memFor(s: HawkState, id: string, ctx: Ctx): { react: number; tx: number; tz: number; wob: number } {
  let m = s.mem[id];
  if (!m) { m = { react: 0, tx: 0, tz: 0, wob: ctx.rng() * Math.PI * 2 }; s.mem[id] = m; }
  return m;
}

export const engine: Engine<HawkState> = {
  id: 'hawk',

  start(ctx: Ctx): HawkState {
    const order = [...ctx.ids];
    const s: HawkState = {
      hawk: order[0] ?? '',
      hen: order[1] ?? order[0] ?? '',
      chain: order.slice(2),
      tags: {},
      round: 0,
      maxRounds: Math.max(3, order.length),
      over: null,
      mem: {},
    };
    for (const id of order) s.tags[id] = 0;
    placeAll(s, ctx);
    ctx.move(s.hen, 0, 2);
    s.chain.forEach((id, i) => ctx.move(id, i % 2 === 0 ? 0.4 : -0.4, 2 + LINK * (i + 1)));
    ctx.move(s.hawk, 0, -4);
    ctx.emit({ e: 'start' });
    return s;
  },

  step(s: HawkState, ctx: Ctx): string[] | null {
    if (s.over) return s.over;
    if (ctx.t >= ctx.def.secs) {
      s.over = topTags(s, ctx.ids.filter((id) => ctx.pos.get(id)));
      ctx.emit({ e: 'over' });
      return s.over;
    }
    // Ease human chicks toward their chain slot (they steer sideways freely).
    const hawk = ctx.pos.get(s.hawk);
    const hx = hawk ? num(hawk.x, 0) : 0;
    const hz = hawk ? num(hawk.z, 0) : -8;
    s.chain.forEach((id, i) => {
      if (id.startsWith('b')) return; // bots steer themselves below
      const p = ctx.pos.get(id);
      if (!p) return;
      const [sx, sz] = anchorFor(s, i, ctx);
      const k = 1 - Math.exp(-3 * ctx.dt);
      ctx.move(id, num(p.x, 0) + (sx - num(p.x, 0)) * k, num(p.z, 0) + (sz - num(p.z, 0)) * k);
    });
    // The hen blocks: the hawk cannot pass within 1.4 m of her.
    const hen = ctx.pos.get(s.hen);
    if (hawk && hen) {
      const d = dist(hx, hz, num(hen.x, 0), num(hen.z, 0));
      if (d < BLOCK_D && d > 1e-6) {
        const push = (BLOCK_D - d) / Math.max(d, 0.01);
        ctx.move(s.hawk, hx + (hx - num(hen.x, 0)) * push, hz + (hz - num(hen.z, 0)) * push);
      }
    }
    // The hawk tags the last chick (or the hen when there is no chain).
    const last = s.chain.length > 0 ? (s.chain[s.chain.length - 1] as string) : s.hen;
    const lp = ctx.pos.get(last);
    const hp = ctx.pos.get(s.hawk);
    if (lp && hp && dist(num(hp.x, 0), num(hp.z, 0), num(lp.x, 0), num(lp.z, 0)) < TAG_D) {
      s.tags[s.hawk] = (s.tags[s.hawk] ?? 0) + 1;
      s.round += 1;
      ctx.emit({ e: 'tag', by: s.hawk, id: last });
      if (s.chain.length > 0) {
        const oldHawk = s.hawk;
        s.hawk = s.hen;
        s.hen = s.chain[0] as string;
        s.chain = [...s.chain.slice(1), oldHawk];
      } else {
        const t = s.hawk; s.hawk = s.hen; s.hen = t;
      }
      placeAll(s, ctx);
      if (s.round >= s.maxRounds) {
        s.over = topTags(s, ctx.ids.filter((id) => ctx.pos.get(id)));
        ctx.emit({ e: 'over' });
        return s.over;
      }
    }
    return null;
  },

  act(_s: HawkState, _id: string, _a: Act, _ctx: Ctx): void {
    // Everything happens by running; there is nothing to tap.
  },

  leave(s: HawkState, id: string, ctx: Ctx): void {
    delete s.mem[id];
    delete s.tags[id];
    const rest = [s.hawk, s.hen, ...s.chain].filter((a) => a !== id);
    if (rest.length < 2) { s.over = [...rest]; return; }
    s.hawk = rest[0] as string;
    s.hen = rest[1] as string;
    s.chain = rest.slice(2);
    if (!ctx.pos.get(s.hen) || !ctx.pos.get(s.hawk)) return;
  },

  bots(s: HawkState, ids: string[], ctx: Ctx): void {
    const hp = ctx.pos.get(s.hawk);
    const henp = ctx.pos.get(s.hen);
    const hx = hp ? num(hp.x, 0) : 0;
    const hz = hp ? num(hp.z, 0) : -8;
    for (const id of ids) {
      const m = memFor(s, id, ctx);
      const p = ctx.pos.get(id);
      if (!p) continue;
      m.react -= ctx.dt;
      const px = num(p.x, 0), pz = num(p.z, 0);
      if (id === s.hawk) {
        const last = s.chain.length > 0 ? (s.chain[s.chain.length - 1] as string) : s.hen;
        const lp = ctx.pos.get(last);
        if (m.react <= 0) {
          m.react = 0.2 + ctx.rng() * 0.3;
          const lx = lp ? num(lp.x, 0) : 0;
          const lz = lp ? num(lp.z, 0) : 2;
          // Run at where the tail is heading, not where it is.
          const fp = s.chain.length > 1 ? ctx.pos.get(s.chain[s.chain.length - 2] as string) : henp;
          let ix = 0, iz = 0;
          if (lp && fp) {
            const vx = num(lp.x, 0) - num(fp.x, 0);
            const vz = num(lp.z, 0) - num(fp.z, 0);
            const vl = Math.hypot(vx, vz);
            if (vl > 0.2) { ix = (vx / vl) * 1.6; iz = (vz / vl) * 1.6; }
          }
          // Swerve around the hen instead of barging through her.
          let ox = 0, oz = 0;
          if (henp) {
            const hd = dist(hx, hz, num(henp.x, 0), num(henp.z, 0));
            if (hd < 3.5) {
              const s2 = (hx - num(henp.x, 0)) / Math.max(hd, 0.01);
              const t2 = (hz - num(henp.z, 0)) / Math.max(hd, 0.01);
              ox = -t2 * 2; oz = s2 * 2;
            }
          }
          m.tx = lx + ix + ox * 0.4 + (ctx.rng() - 0.5) * 1.2;
          m.tz = lz + iz + oz * 0.4 + (ctx.rng() - 0.5) * 1.2;
        }
        ctx.steer(id, m.tx, m.tz, RUN);
      } else if (id === s.hen) {
        // Meet the hawk: stand just off the first chick on the hawk's side.
        const first = s.chain.length > 0 ? ctx.pos.get(s.chain[0] as string) : null;
        const fx = first ? num(first.x, 0) : px;
        const fz = first ? num(first.z, 0) : pz;
        let dx = hx - fx, dz = hz - fz;
        const dl = Math.hypot(dx, dz) || 1;
        dx /= dl; dz /= dl;
        ctx.steer(id, fx + dx * 1.0, fz + dz * 1.0, RUN * 0.9);
      } else {
        const i = s.chain.indexOf(id);
        if (i < 0) continue;
        const [sx, sz] = anchorFor(s, i, ctx);
        // Sidestep only when the hawk is close; otherwise hold the rope.
        let jx = 0, jz = 0;
        const hd = dist(px, pz, hx, hz);
        if (hd < 3) {
          const wob = Math.sin(ctx.t * 4 + m.wob) > 0 ? 1 : -1;
          const hx2 = hx - px, hz2 = hz - pz;
          const hl = Math.hypot(hx2, hz2) || 1;
          jx = (-hz2 / hl) * wob * 0.9; jz = (hx2 / hl) * wob * 0.9;
        }
        ctx.steer(id, sx + jx, sz + jz, RUN * 0.9);
      }
    }
  },

  canMove(_s: HawkState, _id: string): boolean {
    return true;
  },

  maxSpeed(s: HawkState, id: string): number {
    // The hawk runs full tilt; the hen and chicks give up steps dragging
    // the chain. Without the edge the tail is uncatchable.
    return id === s.hawk ? RUN : RUN * 0.8;
  },

  view(s: HawkState, _def: GameDef): Partial<GameView> {
    return {
      data: { hawk: s.hawk, hen: s.hen, chain: [...s.chain], round: s.round, maxRounds: s.maxRounds },
      score: { ...s.tags },
      winners: s.over ?? [],
      it: [s.hawk],
      frozen: [],
      out: [],
    };
  },
};
