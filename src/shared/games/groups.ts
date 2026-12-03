// Groups (Fire on the Mountain): everyone runs in a circle while the drum
// plays, then a number is called and you have 4 s to stand in a group of
// exactly that many. Leftovers are out; the last two win.
import { RUN } from '../protocol.ts';
import type { Act, GameView } from '../protocol.ts';
import type { Ctx, Engine, GameDef } from './types.ts';

const GATHER_T = 4;
const LINK_D = 1.6;

export interface GroupsState {
  alive: string[];
  out: string[];
  mode: 'run' | 'gather';
  tMode: number;
  runLen: number;
  n: number;
  score: Record<string, number>;
  groups: string[][];
  started: number;
  over: string[] | null;
  mem: Record<string, { react: number; tx: number; tz: number; lone: boolean }>;
}

function num(x: unknown, fb: number): number {
  return typeof x === 'number' && Number.isFinite(x) ? x : fb;
}

function dist(ax: number, az: number, bx: number, bz: number): number {
  return Math.hypot(ax - bx, az - bz);
}

// Clusters of players standing within LINK_D of each other (transitive).
export function clusters(s: GroupsState, ctx: Ctx): string[][] {
  const groups: string[][] = [];
  const seen = new Set<string>();
  for (const id of s.alive) {
    if (seen.has(id)) continue;
    const p = ctx.pos.get(id);
    if (!p) continue;
    const g: string[] = [id];
    seen.add(id);
    let grew = true;
    while (grew) {
      grew = false;
      for (const other of s.alive) {
        if (seen.has(other)) continue;
        const q = ctx.pos.get(other);
        if (!q) continue;
        if (g.some((m) => { const r = ctx.pos.get(m); return r && dist(num(r.x, 0), num(r.z, 0), num(q.x, 0), num(q.z, 0)) <= LINK_D; })) {
          g.push(other);
          seen.add(other);
          grew = true;
        }
      }
    }
    groups.push(g);
  }
  return groups;
}

function orderScore(s: GroupsState): string[] {
  return [...s.alive].sort((a, b) => (s.score[b] ?? 0) - (s.score[a] ?? 0));
}

function endTimeout(s: GroupsState, ctx: Ctx): void {
  const ranked = orderScore(s);
  s.over = ranked.slice(0, Math.min(2, ranked.length));
  if (s.over.length === 0) s.over = [...s.out.slice(-2)];
  ctx.emit({ e: 'over' });
}

export const engine: Engine<GroupsState> = {
  id: 'groups',

  start(ctx: Ctx): GroupsState {
    const s: GroupsState = {
      alive: [...ctx.ids],
      out: [],
      mode: 'run',
      tMode: 0,
      runLen: 5 + ctx.rng() * 2,
      n: 0,
      score: {},
      groups: [],
      started: ctx.ids.length,
      over: null,
      mem: {},
    };
    for (const id of s.alive) s.score[id] = 0;
    const n = s.alive.length;
    s.alive.forEach((id, i) => {
      const a = (i / Math.max(1, n)) * Math.PI * 2;
      ctx.move(id, Math.sin(a) * 8, Math.cos(a) * 8);
      s.mem[id] = { react: ctx.rng(), tx: 0, tz: 0, lone: ctx.rng() < 0.12 };
    });
    ctx.emit({ e: 'start' });
    return s;
  },

  step(s: GroupsState, ctx: Ctx): string[] | null {
    if (s.over) return s.over;
    if (ctx.t >= ctx.def.secs) { endTimeout(s, ctx); return s.over; }
    s.groups = clusters(s, ctx);
    s.tMode += ctx.dt;
    if (s.mode === 'run') {
      if (s.tMode >= s.runLen) {
        const maxN = Math.min(5, s.alive.length - 1);
        if (maxN < 2 || s.alive.length <= 2) {
          s.over = [...s.alive];
          ctx.emit({ e: 'over' });
          return s.over;
        }
        s.n = 2 + Math.floor(ctx.rng() * (maxN - 1));
        s.mode = 'gather';
        s.tMode = 0;
        for (const id of s.alive) {
          const m = s.mem[id];
          if (m) { m.react = 0.2 + ctx.rng() * 0.5; m.lone = ctx.rng() < 0.12; }
        }
        ctx.emit({ e: 'fx', name: 'number', n: s.n, text: String(s.n) });
      }
      return null;
    }
    // Gather: resolve when the 4 s are up.
    if (s.tMode < GATHER_T) return null;
    const safe: string[] = [];
    const lost: string[] = [];
    for (const g of clusters(s, ctx)) {
      if (g.length === s.n) safe.push(...g);
      else lost.push(...g);
    }
    for (const id of lost) s.score[id] = s.score[id] ?? 0;
    for (const id of safe) s.score[id] = (s.score[id] ?? 0) + 1;
    s.out.push(...lost);
    s.alive = safe;
    if (s.alive.length === 0) {
      // A total wipeout names no heroes: draw from the last group standing.
      const pool = [...lost];
      for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(ctx.rng() * (i + 1)) % (i + 1);
        const t = pool[i] as string; pool[i] = pool[j] as string; pool[j] = t;
      }
      s.over = pool.slice(0, Math.min(2, pool.length));
      ctx.emit({ e: 'over' });
      return s.over;
    }
    if (s.alive.length <= 2) {
      s.over = [...s.alive];
      ctx.emit({ e: 'fx', name: 'safe', text: 'safe' });
      ctx.emit({ e: 'over' });
      return s.over;
    }
    s.mode = 'run';
    s.tMode = 0;
    s.runLen = 4 + ctx.rng() * 2;
    ctx.emit({ e: 'fx', name: 'safe', text: 'run' });
    return null;
  },

  act(_s: GroupsState, _id: string, _a: Act, _ctx: Ctx): void {
    // Everything happens by running together; there is nothing to tap.
  },

  leave(s: GroupsState, id: string, _ctx: Ctx): void {
    s.alive = s.alive.filter((a) => a !== id);
    s.out = s.out.filter((a) => a !== id);
    delete s.mem[id];
    if (!s.over && s.started > 2 && s.alive.length <= 2) {
      s.over = [...s.alive];
    } else if (!s.over && s.alive.length === 0) {
      s.over = [...s.out.slice(-1)];
    }
  },

  bots(s: GroupsState, ids: string[], ctx: Ctx): void {
    for (const id of ids) {
      const m = s.mem[id];
      const p = ctx.pos.get(id);
      if (!m || !p) continue;
      const px = num(p.x, 0), pz = num(p.z, 0);
      if (!s.alive.includes(id)) { ctx.steer(id, px, pz, 0); continue; }
      if (s.mode === 'run') {
        // Trot round the circle.
        const a = Math.atan2(px, pz) + 0.45;
        ctx.steer(id, Math.sin(a) * 8, Math.cos(a) * 8, RUN * 0.6);
        continue;
      }
      // Gather: join the nearest group that still has room (joining a full
      // group sinks it too), with mistakes. Piling onto one blob wipes out.
      m.react -= ctx.dt;
      if (m.react <= 0) {
        m.react = 0.4 + ctx.rng() * 0.5;
        if (m.lone) {
          m.tx = px + (ctx.rng() - 0.5) * 14;
          m.tz = pz + (ctx.rng() - 0.5) * 14;
        } else {
          const cands = s.alive
            .filter((o) => o !== id && ctx.pos.get(o))
            .map((o) => {
              const q = ctx.pos.get(o)!;
              return { o, d: dist(px, pz, num(q.x, 0), num(q.z, 0)), q };
            })
            .sort((a, b) => a.d - b.d);
          let placed = false;
          for (const c of cands) {
            if (c.d <= 0.05) continue;
            const cx = num(c.q.x, 0), cz = num(c.q.z, 0);
            const near = s.alive.filter((o) => {
              if (o === id) return false;
              const r = ctx.pos.get(o);
              return r && dist(cx, cz, num(r.x, 0), num(r.z, 0)) <= LINK_D;
            }).length;
            if (near < s.n - 1) {
              m.tx = cx + (ctx.rng() - 0.5) * 1.2;
              m.tz = cz + (ctx.rng() - 0.5) * 1.2;
              placed = true;
              break;
            }
          }
          if (!placed) {
            m.tx = px + (ctx.rng() - 0.5) * 12;
            m.tz = pz + (ctx.rng() - 0.5) * 12;
          }
        }
      }
      ctx.steer(id, m.tx, m.tz, RUN);
    }
  },

  canMove(s: GroupsState, id: string): boolean {
    return s.alive.includes(id);
  },

  maxSpeed(_s: GroupsState, _id: string): number {
    return RUN;
  },

  view(s: GroupsState, _def: GameDef): Partial<GameView> {
    return {
      data: {
        mode: s.mode,
        n: s.n,
        tLeft: s.mode === 'gather' ? Math.max(0, GATHER_T - s.tMode) : 0,
        groups: s.groups.map((g) => [...g]),
        alive: [...s.alive],
        out: [...s.out],
      },
      score: { ...s.score },
      winners: s.over ?? [],
      it: [],
      frozen: [],
      out: [...s.out],
    };
  },
};
