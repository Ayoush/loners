// Capture the Flag (mode 'flag') and Benteng (mode 'base') in one engine.
// Flag: steal the enemy flag home; tagged in the enemy half and you sit in
// their jail until a teammate touches it. Base: whoever left their own post
// last is stronger; tagged players wait by the enemy post; touching the enemy
// post scores. First to 3 or most when time runs out.
import { RUN } from '../protocol.ts';
import type { Act, GameView } from '../protocol.ts';
import type { Ctx, Engine, GameDef } from './types.ts';

const TAG = 1.1;
const COUNTDOWN = 5;
const OVER_T = 6;
const WIN_CAPS = 3;
const FLAG_X = 15;
const JAIL = { A: { x: -13, z: 8 }, B: { x: 13, z: 8 } };
const POST = { A: { x: -14, z: 0 }, B: { x: 14, z: 0 } };

export interface FlagState {
  phase: 'countdown' | 'play' | 'over';
  left: number;
  mode: 'flag' | 'base';
  members: string[];
  teamA: string[];
  teamB: string[];
  flagA: { x: number; z: number; carrier: string | null };
  flagB: { x: number; z: number; carrier: string | null };
  jailed: string[];
  prisoners: string[];
  jailT: Record<string, number>;
  caps: Record<'A' | 'B', number>;
  score: Record<string, number>;
  immune: Record<string, number>;
  leftPost: Record<string, number>;
  winners: string[];
  done: boolean;
  role: Record<string, number>;
  wasHome: Record<string, boolean>;
}

type Side = 'A' | 'B';

function num(x: unknown, fb: number): number {
  return typeof x === 'number' && Number.isFinite(x) ? x : fb;
}

// Random keys + sort = a uniform shuffle for continuous keys.
function shuffled(ids: string[], rng: () => number): string[] {
  return [...ids].map((id) => ({ id, k: rng() })).sort((a, b) => a.k - b.k).map((o) => o.id);
}

function fresherFoe(s: FlagState, ctx: Ctx, id: string, foe: Side, r: number): string | null {
  for (const e of teamOf(s, foe)) {
    if (s.prisoners.includes(e)) continue;
    if (dist(ctx, id, e) < r && (s.leftPost[e] ?? -99) > (s.leftPost[id] ?? -99)) return e;
  }
  return null;
}

const other = (s: Side): Side => (s === 'A' ? 'B' : 'A');
const sideOf = (s: FlagState, id: string): Side => (s.teamA.includes(id) ? 'A' : 'B');
const postOf = (side: Side) => (side === 'A' ? POST.A : POST.B);

function dist(ctx: Ctx, a: string, b: string): number {
  const pa = ctx.pos.get(a);
  const pb = ctx.pos.get(b);
  if (!pa || !pb) return Infinity;
  return Math.hypot(pa.x - pb.x, pa.z - pb.z);
}

function near(ctx: Ctx, id: string, x: number, z: number, r: number): boolean {
  const p = ctx.pos.get(id);
  return !!p && Math.hypot(p.x - x, p.z - z) <= r;
}

function teamOf(s: FlagState, side: Side): string[] {
  return side === 'A' ? s.teamA : s.teamB;
}

// Is a free teammate already closer (by 0.5 m) to this point than id is?
function mateNearer(s: FlagState, ctx: Ctx, side: Side, id: string, x: number, z: number, mine: number, out: (id: string) => boolean): boolean {
  for (const m of teamOf(s, side)) {
    if (m === id || out(m) || m in s.immune) continue;
    const q = ctx.pos.get(m);
    if (q && Math.hypot(q.x - x, q.z - z) < mine - 0.5) return true;
  }
  return false;
}

function freeEach(s: FlagState, t: number, ctx: Ctx, held: string[], by: string, move: (h: string) => void): void {
  for (const h of held) {
    s.jailed = s.jailed.filter((x) => x !== h);
    s.prisoners = s.prisoners.filter((x) => x !== h);
    delete s.jailT[h];
    s.immune[h] = t + 3;
    move(h);
    s.score[by] = (s.score[by] ?? 0) + 1;
    ctx.emit({ e: 'free', by, id: h });
  }
}

function finish(s: FlagState, ctx: Ctx, winners: string[]): string[] {
  s.phase = 'over';
  s.left = OVER_T;
  s.winners = [...winners];
  s.done = true;
  ctx.emit({ e: 'over' });
  return [...winners];
}

function timeWinners(s: FlagState): string[] {
  if (s.caps.A !== s.caps.B) return [...teamOf(s, s.caps.A > s.caps.B ? 'A' : 'B')];
  return [...s.members];
}

export const engine: Engine<FlagState> = {
  id: 'flag',

  start(ctx: Ctx): FlagState {
    const mode = ctx.def.opts.mode === 'base' ? 'base' : 'flag';
    const ids = shuffled(ctx.ids, ctx.rng);
    const h = Math.ceil(ids.length / 2);
    const s: FlagState = {
      phase: 'countdown', left: COUNTDOWN, mode,
      members: [...ctx.ids],
      teamA: ids.slice(0, h), teamB: ids.slice(h),
      flagA: { x: -FLAG_X, z: 0, carrier: null },
      flagB: { x: FLAG_X, z: 0, carrier: null },
      jailed: [], prisoners: [], jailT: {},
      caps: { A: 0, B: 0 }, score: {}, immune: {}, leftPost: {},
      winners: [], done: false, role: {}, wasHome: {},
    };
    for (const id of ctx.ids) {
      s.score[id] = 0;
      s.leftPost[id] = -99;
      s.role[id] = ctx.rng();
    }
    s.teamA.forEach((id, i) => ctx.move(id, -8, -6 + i * 2.4));
    s.teamB.forEach((id, i) => ctx.move(id, 8, -6 + i * 2.4));
    return s;
  },

  step(s: FlagState, ctx: Ctx): string[] | null {
    if (s.done) return null;
    const dt = Math.max(0, Math.min(1, num(ctx.dt, 0.1)));
    const t = ctx.t;
    s.left -= dt;
    if (s.phase === 'countdown') {
      if (s.left <= 0) {
        s.phase = 'play';
        s.left = num(ctx.def.secs, 90);
        ctx.emit({ e: 'start' });
      }
      return null;
    }
    if (s.phase !== 'play') return null;
    for (const id of Object.keys(s.immune)) {
      if ((s.immune[id] ?? 0) <= t) delete s.immune[id];
    }
    // Nobody sits forever: 8 s in jail or prison and you walk out free.
    for (const id of [...s.jailed, ...s.prisoners]) {
      if (t - (s.jailT[id] ?? t) > 8) {
        s.jailed = s.jailed.filter((x) => x !== id);
        s.prisoners = s.prisoners.filter((x) => x !== id);
        delete s.jailT[id];
        s.immune[id] = t + 3;
        ctx.emit({ e: 'fx', name: 'release', id });
      }
    }

    if (s.mode === 'flag') {
      // Pickups of the enemy flag, dropped or at home.
      for (const id of s.members) {
        if (s.jailed.includes(id)) continue;
        const side = sideOf(s, id);
        const foe: Side = other(side);
        const f = foe === 'A' ? s.flagA : s.flagB;
        if (!f.carrier && near(ctx, id, f.x, f.z, 1.2)) {
          f.carrier = id;
          ctx.emit({ e: 'fx', name: 'take', id });
        }
      }
      // Carriers bring it home.
      for (const foe of ['A', 'B'] as Side[]) {
        const f = foe === 'A' ? s.flagA : s.flagB;
        if (!f.carrier) continue;
        const c = f.carrier;
        const p = ctx.pos.get(c);
        if (!p) { f.carrier = null; f.x = foe === 'A' ? -FLAG_X : FLAG_X; f.z = 0; continue; }
        const home = sideOf(s, c) === 'A' ? p.x < 0 : p.x > 0;
        if (home) {
          const wside = sideOf(s, c);
          s.caps[wside] += 1;
          s.score[c] = (s.score[c] ?? 0) + 2;
          f.carrier = null;
          f.x = foe === 'A' ? -FLAG_X : FLAG_X;
          f.z = 0;
          ctx.emit({ e: 'fx', name: 'capture', id: c, n: s.caps[wside] });
          if (s.caps[wside] >= WIN_CAPS) return finish(s, ctx, [...teamOf(s, wside)]);
        } else {
          f.x = p.x;
          f.z = p.z;
        }
      }
      // Tags: holders of the half catch intruders.
      const tagPairs: [string, string][] = [];
      for (const id of s.members) {
        if (s.jailed.includes(id) || id in s.immune) continue;
        const p = ctx.pos.get(id);
        if (!p) continue;
        const side = sideOf(s, id);
        const intruder = side === 'A' ? p.x > 0 : p.x < 0;
        if (!intruder) continue;
        for (const foe of teamOf(s, other(side))) {
          if (s.jailed.includes(foe) || foe in s.immune) continue;
          const q = ctx.pos.get(foe);
          if (!q) continue;
          const foeHome = sideOf(s, foe) === 'A' ? q.x < 0 : q.x > 0;
          if (!foeHome) continue;
          if (dist(ctx, id, foe) <= TAG) {
            tagPairs.push([foe, id]);
            break;
          }
        }
      }
      // Same-tick tags land together: nobody wins a mutual tag on id order.
      for (const [by, id] of tagPairs) {
        if (s.jailed.includes(id)) continue;
        s.jailed.push(id);
        s.jailT[id] = t;
        const j = JAIL[other(sideOf(s, id))];
        const k = s.jailed.length;
        ctx.move(id, j.x + (k % 3) * 1.1, j.z + Math.floor(k / 3) * 1.1);
        s.score[by] = (s.score[by] ?? 0) + 1;
        for (const f of [s.flagA, s.flagB]) {
          if (f.carrier === id) {
            f.carrier = null;
            const fp = ctx.pos.get(id);
            f.x = fp ? fp.x : 0;
            f.z = fp ? fp.z : 0;
          }
        }
        ctx.emit({ e: 'tag', by, id });
      }
      // Rescue: touching the jail frees every teammate held there.
      for (const side of ['A', 'B'] as Side[]) {
        const j = JAIL[side];
        const held = s.jailed.filter((id) => sideOf(s, id) !== side);
        if (held.length === 0) continue;
        for (const id of teamOf(s, other(side))) {
          if (s.jailed.includes(id) || id in s.immune) continue;
          if (near(ctx, id, j.x + 1, j.z, 1.8)) {
            freeEach(s, t, ctx, held, id, (h) => {
              const p = ctx.pos.get(h);
              ctx.move(h, p ? p.x - 3 : j.x - 3, j.z - 2);
            });
            break;
          }
        }
      }
    } else {
      // Benteng: leaving your own post stamps leftPost; later stamp wins tags.
      for (const id of s.members) {
        if (s.prisoners.includes(id)) continue;
        const home = postOf(sideOf(s, id));
        const atHome = near(ctx, id, home.x, home.z, 2);
        if (!atHome && s.wasHome[id]) s.leftPost[id] = t;
        s.wasHome[id] = atHome;
      }
      // Tags between free opponents: later to leave home wins.
      const checked = new Set<string>();
      for (const id of s.members) {
        if (s.prisoners.includes(id) || id in s.immune || checked.has(id)) continue;
        const side = sideOf(s, id);
        if (near(ctx, id, postOf(side).x, postOf(side).z, 2)) continue;
        for (const foe of teamOf(s, other(side))) {
          if (s.prisoners.includes(foe) || foe in s.immune) continue;
          const fhome = postOf(sideOf(s, foe));
          if (near(ctx, foe, fhome.x, fhome.z, 2)) continue;
          if (dist(ctx, id, foe) <= TAG) {
            const fi = s.leftPost[id] ?? -99;
            const ff = s.leftPost[foe] ?? -99;
            if (fi === ff) continue;
            const winner = fi > ff ? id : foe;
            const loser = winner === id ? foe : id;
            const wside = sideOf(s, winner);
            s.prisoners.push(loser);
            s.jailT[loser] = t;
            const ep = wside === 'A' ? POST.A : POST.B;
            ctx.move(loser, ep.x + 2.5, ep.z + 1.5 * (s.prisoners.length % 3));
            s.score[winner] = (s.score[winner] ?? 0) + 1;
            ctx.emit({ e: 'tag', by: winner, id: loser });
            checked.add(id);
            checked.add(foe);
            break;
          }
        }
      }
      // Touching the enemy post scores; prisoners freed by a teammate's touch.
      for (const id of s.members) {
        if (s.prisoners.includes(id) || id in s.immune) continue;
        const side = sideOf(s, id);
        const enemy = postOf(other(side));
        if (near(ctx, id, enemy.x, enemy.z, 1.2)) {
          s.caps[side] += 1;
          s.score[id] = (s.score[id] ?? 0) + 2;
          const home = postOf(side);
          ctx.move(id, home.x, home.z);
          s.leftPost[id] = -99;
          ctx.emit({ e: 'fx', name: 'capture', id, n: s.caps[side] });
          if (s.caps[side] >= WIN_CAPS) return finish(s, ctx, [...teamOf(s, side)]);
        }
      }
      for (const side of ['A', 'B'] as Side[]) {
        const held = s.prisoners.filter((id) => sideOf(s, id) === side);
        if (held.length === 0) continue;
        const anchor = ctx.pos.get(held[0] as string);
        if (!anchor) continue;
        for (const id of teamOf(s, side)) {
          if (s.prisoners.includes(id) || id in s.immune) continue;
          if (near(ctx, id, anchor.x, anchor.z, 1.5)) {
            freeEach(s, t, ctx, held, id, (h) => {
              const p = ctx.pos.get(h);
              if (p) ctx.move(h, p.x - 2, p.z - 2);
            });
            break;
          }
        }
      }
    }

    if (s.left <= 0) return finish(s, ctx, timeWinners(s));
    return null;
  },

  act(_s: FlagState, _id: string, _a: Act, _ctx: Ctx): void {
    // Movement only; every act is illegal and ignored.
  },

  leave(s: FlagState, id: string, ctx: Ctx): void {
    s.members = s.members.filter((x) => x !== id);
    s.teamA = s.teamA.filter((x) => x !== id);
    s.teamB = s.teamB.filter((x) => x !== id);
    s.jailed = s.jailed.filter((x) => x !== id);
    s.prisoners = s.prisoners.filter((x) => x !== id);
    delete s.immune[id];
    delete s.jailT[id];
    delete s.leftPost[id];
    for (const [f, hx] of [[s.flagA, -FLAG_X], [s.flagB, FLAG_X]] as const) {
      if (f.carrier === id) {
        f.carrier = null;
        f.x = hx;
        f.z = 0;
      }
    }
    if (s.done || s.phase !== 'play') return;
    if (s.members.length < 2) {
      finish(s, ctx, [...s.members]);
      return;
    }
    if (s.teamA.length === 0 || s.teamB.length === 0) {
      const rest = s.teamA.length > 0 ? 'A' : 'B';
      finish(s, ctx, [...teamOf(s, rest)]);
    }
  },

  bots(s: FlagState, ids: string[], ctx: Ctx): void {
    if (s.phase !== 'play' || s.done) return;
    const spd = RUN * 0.85;
    const t = ctx.t;
    for (const id of ids) {
      if (!s.members.includes(id)) continue;
      if (s.jailed.includes(id) || s.prisoners.includes(id)) continue;
      const p = ctx.pos.get(id);
      if (!p) continue;
      const side = sideOf(s, id);
      const foe: Side = other(side);
      const atk = (s.role[id] ?? 0.5) < 0.6;
      if (s.mode === 'flag') {
        const myFlag = side === 'A' ? s.flagA : s.flagB;
        const foeFlag = foe === 'A' ? s.flagA : s.flagB;
        if (foeFlag.carrier === id) {
          ctx.steer(id, side === 'A' ? -4 : 4, p.z * 0.5, spd);
          continue;
        }
        // Chase intruders on our half; the closest teammate takes each one.
        // Attackers fall back when intruders outnumber the holders.
        let intruders = 0;
        let holders = 0;
        for (const m of teamOf(s, side)) {
          if (s.jailed.includes(m) || m in s.immune) continue;
          if ((s.role[m] ?? 0.5) >= 0.6) holders++;
        }
        for (const e of teamOf(s, foe)) {
          if (s.jailed.includes(e) || e in s.immune) continue;
          const q = ctx.pos.get(e);
          if (!q) continue;
          if (side === 'A' ? q.x < 0 : q.x > 0) intruders++;
        }
        let chase: string | null = null;
        let chaseD = atk && intruders > holders ? 22 : 12;
        const jailedOut = (m: string): boolean => s.jailed.includes(m);
        for (const e of teamOf(s, foe)) {
          if (s.jailed.includes(e) || e in s.immune) continue;
          const q = ctx.pos.get(e);
          if (!q) continue;
          const intruder = side === 'A' ? q.x < 0 : q.x > 0;
          if (!intruder) continue;
          const d = Math.hypot(p.x - q.x, p.z - q.z);
          if (d < chaseD && !mateNearer(s, ctx, side, id, q.x, q.z, d, jailedOut)) {
            chase = e;
            chaseD = d;
          }
        }
        if (chase) {
          const q = ctx.pos.get(chase);
          if (q) ctx.steer(id, q.x, q.z, spd);
          continue;
        }
        const held = s.jailed.filter((x) => sideOf(s, x) === side);
        if (held.length > 0) {
          // No intruder to take: the closest free teammate runs the rescue.
          const j = JAIL[foe];
          if (!mateNearer(s, ctx, side, id, j.x, j.z, Math.hypot(p.x - j.x, p.z - j.z), jailedOut)) {
            ctx.steer(id, j.x, j.z, spd * 0.9);
            continue;
          }
        }
        if (foeFlag.carrier && sideOf(s, foeFlag.carrier) === side && foeFlag.carrier !== id) {
          const q = ctx.pos.get(foeFlag.carrier);
          if (q) {
            ctx.steer(id, (p.x + q.x) / 2, (p.z + q.z) / 2, spd * 0.9);
            continue;
          }
        }
        if (atk) {
          if (foeFlag.carrier && sideOf(s, foeFlag.carrier) === foe) {
            ctx.steer(id, side === 'A' ? -4 : 4, p.z * 0.5, spd);
          } else {
            ctx.steer(id, foeFlag.x, foeFlag.z, spd * 0.95);
          }
        } else {
          if (myFlag.carrier) {
            const q = ctx.pos.get(myFlag.carrier);
            if (q) { ctx.steer(id, q.x, q.z, spd); continue; }
          }
          ctx.steer(id, side === 'A' ? -11 : 11, 0, spd * 0.8);
        }
      } else {
        const enemy = side === 'A' ? POST.B : POST.A;
        const home = side === 'A' ? POST.A : POST.B;
        const held = s.prisoners.filter((x) => sideOf(s, x) === side);
        if (held.length > 0) {
          const a = ctx.pos.get(held[0] as string);
          if (a && !near(ctx, id, a.x, a.z, 1.4)) {
            const danger = fresherFoe(s, ctx, id, foe, 2.5);
            if (danger) {
              const q = ctx.pos.get(danger);
              if (q) ctx.steer(id, p.x + (p.x - q.x), p.z + (p.z - q.z), spd);
              continue;
            }
            ctx.steer(id, a.x, a.z, spd * 0.95);
            continue;
          }
        }
        const fresh = t - (s.leftPost[id] ?? -99) < 6;
        if (!fresh && Math.hypot(p.x - home.x, p.z - home.z) < 6) {
          ctx.steer(id, home.x, home.z, spd * 0.5);
          continue;
        }
        const danger = fresherFoe(s, ctx, id, foe, 2);
        if (danger) {
          const q = ctx.pos.get(danger);
          if (q) {
            ctx.steer(id, p.x + (p.x - q.x) * 2, p.z + (p.z - q.z) * 2, spd);
            continue;
          }
        }
        ctx.steer(id, enemy.x, enemy.z, spd * 0.95);
      }
    }
  },

  canMove(s: FlagState, id: string): boolean {
    if (s.phase !== 'play') return false;
    if (!s.members.includes(id)) return false;
    if (s.jailed.includes(id) || s.prisoners.includes(id)) return false;
    return true;
  },

  maxSpeed(_s: FlagState, _id: string): number {
    return RUN;
  },

  view(s: FlagState, def: GameDef): Partial<GameView> {
    const sides: Record<string, 'A' | 'B'> = {};
    for (const id of s.teamA) sides[id] = 'A';
    for (const id of s.teamB) sides[id] = 'B';
    const fresh = (id: string): boolean =>
      !s.prisoners.includes(id) && (s.leftPost[id] ?? -99) > -50;
    const it = s.mode === 'flag' ? [] : [...s.members.filter(fresh)];
    return {
      game: def.id,
      engine: 'flag',
      turn: null,
      kind: 'pakdam',
      phase: s.phase,
      left: Math.max(0, s.left),
      round: 1,
      players: [...s.members],
      it,
      frozen: [],
      out: [...s.jailed, ...s.prisoners],
      score: { A: s.caps.A, B: s.caps.B },
      sides,
      winners: [...s.winners],
      data: s.mode === 'flag'
        ? {
          mode: 'flag', caps: { ...s.caps },
          flagA: { ...s.flagA }, flagB: { ...s.flagB },
          jailA: [...s.jailed.filter((id) => sideOf(s, id) === 'B')],
          jailB: [...s.jailed.filter((id) => sideOf(s, id) === 'A')],
          jailPos: JAIL,
        }
        : {
          mode: 'base', caps: { ...s.caps }, post: POST,
          prisoners: [...s.prisoners],
          fresh: Object.fromEntries(s.members.map((id) => [id, fresh(id)])),
        },
    };
  },
};
