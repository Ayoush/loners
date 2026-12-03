// Gobak Sodor / Dariabandha (line guards) and Sharks (roamers) in one engine.
// Lines: attackers run the court length and back; guards patrol their own chalk
// line and the server pins them to it. Sharks: minnows cross shore to shore
// while sharks roam the middle; tagged minnows become sharks.
import { RUN } from '../protocol.ts';
import type { Act, GameView } from '../protocol.ts';
import type { Ctx, Engine, GameDef } from './types.ts';

export const COURT_HW = 7;
export const COURT_HL = 12;
const TAG = 1.1;
const COUNTDOWN = 5;
const OVER_T = 6;
const LINES = [-9, -3, 3, 9];
const SHORE = 9;

export interface CrossState {
  phase: 'countdown' | 'play' | 'over';
  left: number;
  half: number;
  halfT: number;
  sharks: boolean;
  members: string[];
  teamA: string[];
  teamB: string[];
  guards: string[];
  attackers: string[];
  guardLine: Record<string, number>;
  roamer: string | null;
  minnows: string[];
  sharkIds: string[];
  target: Record<string, number>;
  dir: Record<string, number>;
  out: string[];
  score: Record<string, number>;
  immune: Record<string, number>;
  callT: number;
  callWord: string;
  order: string[];
  winners: string[];
  done: boolean;
  think: Record<string, number>;
  lane: Record<string, number>;
  ping: Record<string, number>;
}

function num(x: unknown, fb: number): number {
  return typeof x === 'number' && Number.isFinite(x) ? x : fb;
}

// Random keys + sort = a uniform shuffle for continuous keys.
function shuffled(ids: string[], rng: () => number): string[] {
  return [...ids].map((id) => ({ id, k: rng() })).sort((a, b) => a.k - b.k).map((o) => o.id);
}

function topScorers(s: CrossState): string[] {
  let best = -Infinity;
  for (const id of s.members) best = Math.max(best, s.score[id] ?? 0);
  const w = s.members.filter((id) => (s.score[id] ?? 0) === best);
  return w.length > 0 ? w : [...s.members];
}

function optStr(def: GameDef, k: string, fb: string): string {
  const v = def.opts[k];
  return typeof v === 'string' && v.length > 0 ? v : fb;
}

function placeLines(s: CrossState, ctx: Ctx): void {
  s.attackers.forEach((id, i) => {
    const x = s.attackers.length > 1 ? -6 + (12 * i) / (s.attackers.length - 1) : 0;
    ctx.move(id, x, -COURT_HL + 1);
    s.dir[id] = 1;
  });
  s.guards.forEach((id) => {
    if (id === s.roamer) ctx.move(id, 0, 0);
    else {
      const li = s.guardLine[id] ?? 0;
      ctx.move(id, 0, LINES[li % LINES.length] as number);
    }
  });
  s.out.forEach((id, k) => ctx.move(id, 10.5, -6 + k * 1.6));
}

function startHalf(s: CrossState, ctx: Ctx, half: number): void {
  s.half = half;
  s.halfT = Math.max(10, num(ctx.def.secs, 60) / 2);
  s.out = [];
  if (half === 1) {
    s.attackers = [...s.teamA];
    s.guards = [...s.teamB];
  } else {
    s.attackers = [...s.teamB];
    s.guards = [...s.teamA];
  }
  s.roamer = null;
  s.guardLine = {};
  if (s.guards.length >= 3) {
    s.roamer = s.guards[s.guards.length - 1] as string;
    s.guards.slice(0, -1).forEach((id, i) => { s.guardLine[id] = i % LINES.length; });
  } else {
    s.guards.forEach((id, i) => { s.guardLine[id] = i % LINES.length; });
  }
  placeLines(s, ctx);
}

function finish(s: CrossState, ctx: Ctx, winners: string[]): string[] {
  s.phase = 'over';
  s.left = OVER_T;
  s.winners = [...winners];
  s.done = true;
  ctx.emit({ e: 'over' });
  return [...winners];
}

function pinGuards(s: CrossState, ctx: Ctx): void {
  for (const id of s.guards) {
    const p = ctx.pos.get(id);
    if (!p) continue;
    if (id === s.roamer) {
      if (Math.abs(p.x) > 0.05 || Math.abs(p.z) > COURT_HL - 0.5) {
        ctx.move(id, 0, Math.max(-COURT_HL + 0.5, Math.min(COURT_HL - 0.5, p.z)));
      }
    } else {
      const lz = LINES[(s.guardLine[id] ?? 0) % LINES.length] as number;
      if (Math.abs(p.z - lz) > 0.05 || Math.abs(p.x) > COURT_HW - 0.5) {
        ctx.move(id, Math.max(-COURT_HW + 0.5, Math.min(COURT_HW - 0.5, p.x)), lz);
      }
    }
  }
}

function clampMiddle(sid: string, ctx: Ctx): void {
  const p = ctx.pos.get(sid);
  if (!p) return;
  if (Math.abs(p.z) > SHORE + 0.5) ctx.move(sid, p.x, Math.sign(p.z) * (SHORE + 0.5));
}

function dist(ctx: Ctx, a: string, b: string): number {
  const pa = ctx.pos.get(a);
  const pb = ctx.pos.get(b);
  if (!pa || !pb) return Infinity;
  return Math.hypot(pa.x - pb.x, pa.z - pb.z);
}

export const engine: Engine<CrossState> = {
  id: 'cross',

  start(ctx: Ctx): CrossState {
    const sharks = ctx.def.opts.roamers === true;
    const ids = shuffled(ctx.ids, ctx.rng);
    const s: CrossState = {
      phase: 'countdown', left: COUNTDOWN, half: 1,
      halfT: Math.max(10, num(ctx.def.secs, 60) / 2),
      sharks, members: [...ctx.ids],
      teamA: [], teamB: [], guards: [], attackers: [],
      guardLine: {}, roamer: null, minnows: [], sharkIds: [],
      target: {}, dir: {}, out: [], score: {}, immune: {},
      callT: 8, callWord: optStr(ctx.def, 'callWord', 'Minnows, cross!'),
      order: [], winners: [], done: false, think: {}, lane: {}, ping: {},
    };
    for (const id of ctx.ids) s.score[id] = 0;
    if (sharks) {
      const n = ctx.ids.length >= 6 ? 2 : 1;
      s.sharkIds = ids.slice(0, n);
      s.minnows = ids.slice(n);
      s.teamA = [...s.sharkIds];
      s.teamB = [...s.minnows];
      s.minnows.forEach((id, i) => {
        const x = s.minnows.length > 1 ? -6 + (12 * i) / (s.minnows.length - 1) : 0;
        ctx.move(id, x, -COURT_HL + 1);
        s.target[id] = 1;
      });
      s.sharkIds.forEach((id, i) => ctx.move(id, (i % 2 === 0 ? -1 : 1) * 3, 0));
    } else {
      const h = Math.ceil(ids.length / 2);
      s.teamA = ids.slice(0, h);
      s.teamB = ids.slice(h);
      startHalf(s, ctx, 1);
    }
    return s;
  },

  step(s: CrossState, ctx: Ctx): string[] | null {
    if (s.done) return null;
    const dt = Math.max(0, Math.min(1, num(ctx.dt, 0.1)));
    s.left -= dt;
    if (s.phase === 'countdown') {
      if (s.left <= 0) {
        s.phase = 'play';
        s.left = s.sharks ? num(ctx.def.secs, 60) : s.halfT;
        ctx.emit({ e: 'start' });
      }
      return null;
    }
    if (s.phase !== 'play') return null;
    const t = ctx.t;

    if (s.sharks) {
      s.callT -= dt;
      if (s.callT <= 0) {
        s.callT = 8;
        ctx.emit({ e: 'fx', name: 'call', text: s.callWord });
      }
      for (const id of s.sharkIds) clampMiddle(id, ctx);
      for (const m of [...s.minnows]) {
        const p = ctx.pos.get(m);
        if (!p) continue;
        const tg = s.target[m] ?? 1;
        if (tg === 1 && p.z >= SHORE + 0.5) {
          s.target[m] = -1;
          s.score[m] = (s.score[m] ?? 0) + 1;
          ctx.emit({ e: 'fx', name: 'score', id: m, n: s.score[m] });
        } else if (tg === -1 && p.z <= -SHORE - 0.5) {
          s.target[m] = 1;
          s.score[m] = (s.score[m] ?? 0) + 1;
          ctx.emit({ e: 'fx', name: 'score', id: m, n: s.score[m] });
        }
        if (Math.abs(p.z) >= SHORE) continue;
        for (const sh of s.sharkIds) {
          if (dist(ctx, m, sh) <= TAG) {
            s.minnows = s.minnows.filter((x) => x !== m);
            s.sharkIds.push(m);
            s.order.push(m);
            const sp = ctx.pos.get(sh);
            ctx.move(m, sp ? sp.x : 0, sp ? sp.z : 0);
            ctx.emit({ e: 'tag', by: sh, id: m });
            break;
          }
        }
      }
      if (s.minnows.length === 0) {
        const last = s.order[s.order.length - 1];
        return finish(s, ctx, last ? [last] : [...s.sharkIds]);
      }
      if (s.minnows.length === 1 && s.members.length >= 3) {
        return finish(s, ctx, [...s.minnows]);
      }
      if (s.left <= 0) {
        const alive = [...s.minnows];
        return finish(s, ctx, alive.length > 0 ? alive : [s.order[s.order.length - 1] as string]);
      }
      return null;
    }

    pinGuards(s, ctx);
    for (const a of [...s.attackers]) {
      if (s.out.includes(a)) continue;
      const p = ctx.pos.get(a);
      if (!p) continue;
      for (const g of s.guards) {
        if (dist(ctx, a, g) <= TAG) {
          s.out.push(a);
          ctx.move(a, 10.5, -6 + (s.out.length - 1) * 1.6);
          ctx.emit({ e: 'tag', by: g, id: a });
          break;
        }
      }
      if (s.out.includes(a)) continue;
      const d = s.dir[a] ?? 1;
      if (d === 1 && p.z >= COURT_HL - 0.5) {
        s.dir[a] = -1;
        ctx.emit({ e: 'fx', name: 'turn', id: a });
      } else if (d === -1 && p.z <= -COURT_HL + 0.5) {
        s.dir[a] = 1;
        s.score[a] = (s.score[a] ?? 0) + 1;
        ctx.emit({ e: 'fx', name: 'score', id: a, n: s.score[a] });
      }
    }
    const active = s.attackers.filter((a) => !s.out.includes(a));
    s.halfT -= dt;
    if (active.length === 0 || s.halfT <= 0) {
      if (s.half === 1) {
        startHalf(s, ctx, 2);
        s.left = s.halfT;
        ctx.emit({ e: 'fx', name: 'half', text: 'Swap sides!' });
        return null;
      }
      return finish(s, ctx, topScorers(s));
    }
    s.left = Math.min(s.left, s.halfT);
    return null;
  },

  act(_s: CrossState, _id: string, _a: Act, _ctx: Ctx): void {
    // Movement only; every act is illegal and ignored.
  },

  leave(s: CrossState, id: string, ctx: Ctx): void {
    s.members = s.members.filter((x) => x !== id);
    s.teamA = s.teamA.filter((x) => x !== id);
    s.teamB = s.teamB.filter((x) => x !== id);
    s.guards = s.guards.filter((x) => x !== id);
    s.attackers = s.attackers.filter((x) => x !== id);
    s.minnows = s.minnows.filter((x) => x !== id);
    s.sharkIds = s.sharkIds.filter((x) => x !== id);
    s.out = s.out.filter((x) => x !== id);
    s.order = s.order.filter((x) => x !== id); // tagged order feeds the winners; a leaver must not win
    if (s.roamer === id) {
      s.roamer = s.guards.length > 0 ? (s.guards[s.guards.length - 1] as string) : null;
      if (s.roamer && !(s.roamer in s.guardLine)) delete s.guardLine[s.roamer];
    }
    delete s.guardLine[id];
    delete s.dir[id];
    delete s.target[id];
    if (s.done || s.phase !== 'play') return;
    if (s.members.length < 2) {
      finish(s, ctx, topScorers(s));
      return;
    }
    if (s.sharks) {
      if (s.sharkIds.length === 0 && s.minnows.length > 0) {
        s.sharkIds = [s.minnows[0] as string];
        s.minnows = s.minnows.slice(1);
      }
      if (s.minnows.length <= 1) finish(s, ctx, s.minnows.length > 0 ? [...s.minnows] : [...s.sharkIds]);
      return;
    }
    if (s.attackers.filter((a) => !s.out.includes(a)).length === 0) {
      if (s.half === 1) {
        startHalf(s, ctx, 2);
        s.left = s.halfT;
      } else finish(s, ctx, topScorers(s));
    }
  },

  bots(s: CrossState, ids: string[], ctx: Ctx): void {
    if (s.phase !== 'play' || s.done) return;
    const spd = RUN * 0.85;
    for (const id of ids) {
      if (!s.members.includes(id)) continue;
      const p = ctx.pos.get(id);
      if (!p) continue;
      const think = (s.think[id] ?? 0) - ctx.dt;
      s.think[id] = think;
      if (think <= 0) {
        s.think[id] = 0.3 + ctx.rng() * 0.5;
        s.lane[id] = (ctx.rng() * 2 - 1) * 5.5;
        s.ping[id] = ctx.rng() * Math.PI * 2;
      }
      const lane = s.lane[id] ?? 0;
      const wob = Math.sin(ctx.t * 3 + (s.ping[id] ?? 0)) * 1.2;
      if (s.sharks) {
        // Sharks glide a touch slower than minnows sprint: the intercept still
        // favours them, but a minnow that picks its angle survives the dash.
        if (s.sharkIds.includes(id)) {
          let best: string | null = null;
          let bd = Infinity;
          for (const m of s.minnows) {
            const d = dist(ctx, id, m);
            if (d < bd) { bd = d; best = m; }
          }
          if (best) {
            const q = ctx.pos.get(best);
            if (q) ctx.steer(id, q.x, Math.max(-SHORE, Math.min(SHORE, q.z)), RUN * 0.78);
          } else ctx.steer(id, 0, 0, spd * 0.5);
        } else if (s.minnows.includes(id)) {
          const tg = s.target[id] ?? 1;
          let tx = lane * 0.6 + wob;
          let tz = tg * (COURT_HL - 1);
          for (const sh of s.sharkIds) {
            const q = ctx.pos.get(sh);
            if (!q) continue;
            const d = Math.hypot(p.x - q.x, p.z - q.z);
            if (d < 3.5 && d > 1e-3) {
              tx += ((p.x - q.x) / d) * 3;
              tz += ((p.z - q.z) / d) * 2;
            }
          }
          ctx.steer(id, tx, tz, RUN * 0.92);
        }
        continue;
      }
      if (s.out.includes(id)) continue;
      if (s.guards.includes(id)) {
        if (id === s.roamer) {
          let best: string | null = null;
          let bd = Infinity;
          for (const a of s.attackers) {
            if (s.out.includes(a)) continue;
            const d = dist(ctx, id, a);
            if (d < bd) { bd = d; best = a; }
          }
          const q = best ? ctx.pos.get(best) : null;
          ctx.steer(id, 0, q ? Math.max(-COURT_HL + 0.5, Math.min(COURT_HL - 0.5, q.z)) : 0, spd * 0.9);
        } else {
          const lz = LINES[(s.guardLine[id] ?? 0) % LINES.length] as number;
          const cur = (s.lane[id] ?? 0) >= 0 ? 1 : -1;
          let nx = p.x + cur * 3;
          if (nx > COURT_HW - 0.7 || nx < -COURT_HW + 0.7) {
            s.lane[id] = -(s.lane[id] ?? 1);
            nx = p.x - cur * 3;
          }
          ctx.steer(id, nx, lz, spd * 0.8);
        }
        continue;
      }
      if (s.attackers.includes(id)) {
        const d = s.dir[id] ?? 1;
        if (think <= 0 && ctx.rng() < 0.35) {
          let gx = 0;
          let gd = Infinity;
          for (const g of s.guards) {
            const q = ctx.pos.get(g);
            if (!q) continue;
            const dd = Math.abs(p.x - q.x) + Math.abs(p.z - q.z) * 0.3;
            if (dd < gd) { gd = dd; gx = q.x; }
          }
          s.lane[id] = Math.max(-5.5, Math.min(5.5, p.x + (p.x >= gx ? 2.5 : -2.5) + (ctx.rng() * 2 - 1) * 2));
        }
        let tx = (s.lane[id] ?? 0) + wob;
        const tz = d * (COURT_HL - 0.5);
        for (const g of s.guards) {
          const q = ctx.pos.get(g);
          if (!q) continue;
          const dd = Math.hypot(p.x - q.x, p.z - q.z);
          if (dd < 3 && dd > 1e-3) {
            tx += ((p.x - q.x) / dd) * 2.5;
          }
        }
        ctx.steer(id, tx, tz, spd);
      }
    }
  },

  canMove(s: CrossState, id: string): boolean {
    if (s.phase !== 'play') return false;
    if (!s.members.includes(id)) return false;
    if (!s.sharks && s.out.includes(id)) return false;
    return true;
  },

  maxSpeed(_s: CrossState, _id: string): number {
    return RUN;
  },

  view(s: CrossState, def: GameDef): Partial<GameView> {
    const sides: Record<string, 'A' | 'B'> = {};
    for (const id of s.teamA) sides[id] = 'A';
    for (const id of s.teamB) sides[id] = 'B';
    return {
      game: def.id,
      engine: 'cross',
      turn: null,
      kind: 'pakdam',
      phase: s.phase,
      left: Math.max(0, s.left),
      round: s.half,
      players: [...s.members],
      it: s.sharks ? [...s.sharkIds] : [...s.guards],
      frozen: [],
      out: [...s.out],
      score: { ...s.score },
      sides,
      winners: [...s.winners],
      data: s.sharks
        ? { variant: 'sharks', sharks: [...s.sharkIds], target: { ...s.target }, callIn: Math.max(0, s.callT), callWord: s.callWord }
        : {
          variant: 'lines', half: s.half, roamer: s.roamer,
          guardLine: { ...s.guardLine }, dir: { ...s.dir },
          court: { hw: COURT_HW, hl: COURT_HL },
        },
    };
  },
};

