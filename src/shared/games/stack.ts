// Stack engine (pittu / lagori): break the tower, rebuild it, dodge the ball.
// One table round = a 4-mini match; the break side alternates every mini.
// Throwing uses src/shared/games/ballistics.ts, shared with the client preview.
import { ARENA_R, RUN, WALK, type Act, type GameEvent, type GameView } from '../protocol.ts';
import type { Ctx, Engine, GameDef } from './types.ts';
import { BALL_R, HAND_H, HIT_R, ballSpeed, isResting, launch, stepBall } from './ballistics.ts';

export const STACK_ID = 'stack';
export const BREAK_SECS = 20;
export const REBUILD_SECS = 60;
export const MINIS = 4;
export const THROW_LINE_Z = 9;

export interface StackStone { x: number; z: number; placed: boolean; by: string | null }
export interface StackBall { x: number; y: number; z: number; vx: number; vy: number; vz: number; flying: boolean; holder: string | null }
export interface BotMem { t: number; tx: number; tz: number }

export interface StackS {
  order: string[];
  team: Record<string, 'A' | 'B'>;
  scoreA: number; scoreB: number;
  mini: number; breakSide: 'A' | 'B';
  sub: 'break' | 'rebuild'; left: number;
  thrower: string | null; tries: number;
  stones: StackStone[]; ball: StackBall;
  out: string[]; carrying: Record<string, number>; placed: number;
  lastThrow: string | null; nearMiss: boolean;
  mem: Record<string, BotMem>;
  pend: GameEvent[]; // act-time moments, drained at the next step (see below)
  over: boolean; winners: string[];
}

// Act-time moments must survive to the next step: the table clears its
// outbox at the start of every tick, so anything emitted synchronously from
// an act (a human throw lands between ticks) would never reach the browsers.
// Queue such moments in state and drain them at the top of step() instead.
function drain(s: StackS, ctx: Ctx): void {
  if (s.pend.length === 0) return;
  const ps = s.pend;
  s.pend = [];
  for (const e of ps) ctx.emit(e);
}

function num(x: unknown, fb: number): number {
  return typeof x === 'number' && Number.isFinite(x) ? x : fb;
}

function clamp(v: number, lo: number, hi: number): number {
  if (!Number.isFinite(v)) return lo;
  return Math.min(hi, Math.max(lo, v));
}

function angDiff(a: number, b: number): number {
  return ((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
}

function live(s: StackS): string[] {
  return s.order.filter((id) => s.team[id] !== undefined);
}

function liveBreak(s: StackS): string[] {
  return live(s).filter((id) => s.team[id] === s.breakSide && !s.out.includes(id));
}

function liveGuard(s: StackS): string[] {
  return live(s).filter((id) => s.team[id] !== s.breakSide && !s.out.includes(id));
}

function pickThrower(s: StackS, after: string | null): string | null {
  const bs = liveBreak(s);
  if (bs.length === 0) return null;
  if (!after) return bs[0] ?? null;
  const i = bs.indexOf(after);
  return bs[(i + 1) % bs.length] ?? null;
}

function setupMini(s: StackS, ctx: Ctx): void {
  s.sub = 'break';
  s.left = BREAK_SECS;
  s.out = [];
  s.carrying = {};
  s.placed = 7;
  s.lastThrow = null;
  s.nearMiss = false;
  s.stones = [];
  for (let i = 0; i < 7; i++) s.stones.push({ x: 0, z: 0, placed: true, by: null });
  s.tries = 3;
  s.thrower = pickThrower(s, null);
  const tp = s.thrower ? ctx.pos.get(s.thrower) : null;
  s.ball = {
    x: tp ? num(tp.x, 0) : 0, y: HAND_H, z: tp ? num(tp.z, THROW_LINE_Z) : THROW_LINE_Z,
    vx: 0, vy: 0, vz: 0, flying: false, holder: s.thrower,
  };
  let bi = 0;
  let gi = 0;
  for (const id of live(s)) {
    if (id === s.thrower) ctx.move(id, 0, THROW_LINE_Z);
    else if (s.team[id] === s.breakSide) { bi++; ctx.move(id, bi % 2 === 0 ? -2.5 : 2.5, THROW_LINE_Z + 1.5 + Math.floor(bi / 2)); }
    else { gi++; ctx.move(id, (gi % 2 === 0 ? -1 : 1) * (2 + gi), -4 - gi); }
  }
}

function guardSide(s: StackS): 'A' | 'B' {
  return s.breakSide === 'A' ? 'B' : 'A';
}

function point(s: StackS, ctx: Ctx, side: 'A' | 'B', ev: 'pittu' | null): void {
  if (side === 'A') s.scoreA++;
  else s.scoreB++;
  if (ev) ctx.emit({ e: ev });
  else ctx.emit({ e: 'fx', name: 'point', by: side });
}

function nextMini(s: StackS, ctx: Ctx): void {
  s.mini++;
  if (s.mini >= MINIS) {
    s.over = true;
    s.winners = s.scoreA === s.scoreB ? [] : live(s).filter((id) => s.team[id] === (s.scoreA > s.scoreB ? 'A' : 'B'));
    ctx.emit({ e: 'over' });
    return;
  }
  s.breakSide = guardSide(s);
  setupMini(s, ctx);
}

function smash(s: StackS, ctx: Ctx): void {
  s.sub = 'rebuild';
  s.left = REBUILD_SECS;
  s.nearMiss = false;
  s.ball.flying = false;
  s.ball.vx = 0; s.ball.vy = 0; s.ball.vz = 0;
  s.ball.holder = null;
  for (const st of s.stones) {
    const a = ctx.rng() * Math.PI * 2;
    const d = 2.5 + ctx.rng() * 2.5;
    st.x = clamp(Math.cos(a) * d, -(ARENA_R - 2), ARENA_R - 2);
    st.z = clamp(Math.sin(a) * d, -(ARENA_R - 2), ARENA_R - 2);
    st.placed = false;
    st.by = null;
  }
  s.placed = 0;
  ctx.emit({ e: 'smash' });
}

function miss(s: StackS, ctx: Ctx): void {
  s.ball.flying = false;
  s.ball.vx = 0; s.ball.vy = 0; s.ball.vz = 0;
  if (s.tries > 0) {
    s.thrower = pickThrower(s, s.thrower);
    s.ball.holder = s.thrower;
    s.nearMiss = false;
    ctx.emit({ e: 'fx', name: 'miss', id: s.thrower ?? undefined });
  } else {
    point(s, ctx, guardSide(s), null);
    nextMini(s, ctx);
  }
}

function freeStone(s: StackS, pos: { x: number; z: number }): number {
  let best = -1;
  let bestD = Infinity;
  for (let i = 0; i < s.stones.length; i++) {
    const st = s.stones[i];
    if (!st || st.placed || st.by) continue;
    const d = Math.hypot(st.x - pos.x, st.z - pos.z);
    if (d < bestD) { bestD = d; best = i; }
  }
  return best;
}

function posOf(ctx: Ctx, id: string): { x: number; z: number; yaw: number } | null {
  const p = ctx.pos.get(id);
  if (!p) return null;
  return { x: num(p.x, 0), z: num(p.z, 0), yaw: num(p.yaw, 0) };
}

export const engine: Engine<StackS> = {
  id: STACK_ID,

  start(ctx: Ctx): StackS {
    const s: StackS = {
      order: [...ctx.ids], team: {},
      scoreA: 0, scoreB: 0, mini: 0, breakSide: 'A',
      sub: 'break', left: BREAK_SECS, thrower: null, tries: 3,
      stones: [], ball: { x: 0, y: HAND_H, z: THROW_LINE_Z, vx: 0, vy: 0, vz: 0, flying: false, holder: null },
      out: [], carrying: {}, placed: 7, lastThrow: null, nearMiss: false, mem: {}, pend: [], over: false, winners: [],
    };
    s.order.forEach((id, i) => { s.team[id] = i % 2 === 0 ? 'A' : 'B'; });
    ctx.emit({ e: 'start' });
    setupMini(s, ctx);
    return s;
  },

  act(s: StackS, id: string, a: Act, ctx: Ctx): void {
    if (s.over || typeof id !== 'string' || !s.team[id]) return;
    if (!a || typeof a.a !== 'string') return;
    if (a.a === 'throw') {
      const yaw = num(a.yaw, NaN);
      const power = clamp(num(a.power, NaN), 0, 1);
      const pitch = clamp(num(a.n, 0.35), 0.05, 1.1);
      if (!Number.isFinite(yaw) || !Number.isFinite(num(a.power, NaN))) return;
      if (s.ball.flying || s.ball.holder !== id) return;
      const p = posOf(ctx, id);
      if (!p) return;
      let y = yaw;
      if (s.sub === 'break') {
        if (id !== s.thrower) return;
        if (ctx.humans.has(id)) {
          const ideal = Math.atan2(0 - p.x, 0 - p.z);
          y += clamp(angDiff(yaw, ideal), -0.07, 0.07);
        }
        s.tries--;
      } else {
        if (s.team[id] !== guardSide(s) || s.out.includes(id)) return;
        const spd = 5 + power * 11;
        let best: string | null = null;
        let bestAng = 0.12;
        for (const foe of liveBreak(s)) {
          const fp = posOf(ctx, foe);
          if (!fp) continue;
          const want = Math.atan2(fp.x - p.x, fp.z - p.z);
          const off = Math.abs(angDiff(yaw, want));
          if (off < bestAng) { bestAng = off; best = foe; }
        }
        if (best) {
          const fp = posOf(ctx, best);
          if (fp) {
            const d = Math.hypot(fp.x - p.x, fp.z - p.z);
            const t = d / Math.max(4, spd);
            const lx = fp.x + Math.sin(fp.yaw) * RUN * 0.7 * t;
            const lz = fp.z + Math.cos(fp.yaw) * RUN * 0.7 * t;
            y = Math.atan2(lx - p.x, lz - p.z);
          }
        }
      }
      const v = launch(y, pitch, power);
      s.ball.x = p.x; s.ball.y = HAND_H; s.ball.z = p.z;
      s.ball.vx = v.x; s.ball.vy = v.y; s.ball.vz = v.z;
      s.ball.flying = true;
      s.ball.holder = null;
      s.lastThrow = id;
      s.nearMiss = false;
      s.pend.push({ e: 'throw', id });
      return;
    }
    if (a.a === 'pass') {
      if (s.sub !== 'rebuild' || s.ball.holder !== id || s.ball.flying) return;
      const p = posOf(ctx, id);
      if (!p) return;
      let mate: string | null = null;
      let mateD = 13;
      for (const g of liveGuard(s)) {
        if (g === id) continue;
        const gp = posOf(ctx, g);
        if (!gp) continue;
        const d = Math.hypot(gp.x - p.x, gp.z - p.z);
        if (d < mateD) { mateD = d; mate = g; }
      }
      if (!mate) return;
      s.ball.holder = mate;
      s.pend.push({ e: 'fx', name: 'pass', id, by: mate });
    }
  },

  step(s: StackS, ctx: Ctx): string[] | null {
    drain(s, ctx);
    if (s.over) return s.winners;
    // The table owns the round clock; a long duel ends here on the whistle.
    // Leaders take it, ties name nobody (mirrors nextMini's verdict).
    if (ctx.t >= ctx.def.secs) {
      s.over = true;
      s.winners = s.scoreA === s.scoreB ? [] : live(s).filter((id) => s.team[id] === (s.scoreA > s.scoreB ? 'A' : 'B'));
      ctx.emit({ e: 'over' });
      return s.winners;
    }
    s.left -= ctx.dt;
    const b = s.ball;
    if (b.flying) {
      const n = 3;
      for (let i = 0; i < n; i++) {
        stepBall(b, ctx.dt / n);
        if (s.sub === 'break' && b.y < 1.25 && Math.hypot(b.x, b.z) < HIT_R) {
          smash(s, ctx);
          break;
        }
        if (s.sub === 'rebuild' && ballSpeed(b) > 3 && b.y < 2.0 && s.lastThrow) {
          const hitter = s.lastThrow;
          let hit: string | null = null;
          for (const foe of liveBreak(s)) {
            const fp = posOf(ctx, foe);
            if (!fp) continue;
            if (Math.hypot(fp.x - b.x, fp.z - b.z) < 0.65) { hit = foe; break; }
          }
          if (hit) {
            if (!s.out.includes(hit)) s.out.push(hit);
            const ci = s.carrying[hit];
            if (ci !== undefined) {
              const st = s.stones[ci];
              if (st) { const hp = posOf(ctx, hit); st.x = hp ? hp.x : b.x; st.z = hp ? hp.z : b.z; st.by = null; }
              delete s.carrying[hit];
            }
            b.flying = false; b.vx = 0; b.vy = 0; b.vz = 0; b.holder = null;
            ctx.emit({ e: 'hit', by: hitter, id: hit });
            break;
          }
        }
      }
      if (!s.over && b.flying && s.sub === 'break' && !s.nearMiss && b.y < 1.6 && b.vy < 0) {
        const d = Math.hypot(b.x, b.z);
        if (d < 1.6 && d >= HIT_R) {
          s.nearMiss = true;
          ctx.emit({ e: 'fx', name: 'near', id: s.thrower ?? undefined });
        }
      }
      const r = Math.hypot(b.x, b.z);
      if (b.flying && r > ARENA_R + 1) {
        const k = (ARENA_R - 0.5) / Math.max(0.01, r);
        b.x *= k; b.z *= k;
        b.flying = false; b.vx = 0; b.vy = 0; b.vz = 0;
      }
      if (b.flying && isResting(b)) b.flying = false;
    }
    if (!s.over && !b.flying && b.holder === null && (b.y > BALL_R + 0.03 || ballSpeed(b) >= 0.9)) {
      for (let i = 0; i < 3; i++) stepBall(b, ctx.dt / 3);
    }
    if (!s.over && !b.flying && b.holder !== null) {
      const hp = posOf(ctx, b.holder);
      if (hp) { b.x = hp.x; b.z = hp.z; b.y = HAND_H; b.vx = 0; b.vy = 0; b.vz = 0; }
    }
    if (s.over) return s.winners;
    if (s.sub === 'break') {
      if (!b.flying && b.holder === null) miss(s, ctx);
      else if (s.left <= 0) { s.tries = 0; miss(s, ctx); }
      if (!s.over && s.thrower && !liveBreak(s).includes(s.thrower)) {
        s.thrower = pickThrower(s, s.thrower);
        if (!b.flying) b.holder = s.thrower;
      }
      if (!s.over && liveBreak(s).length === 0) {
        point(s, ctx, guardSide(s), null);
        nextMini(s, ctx);
      }
    } else {
      if (!b.flying && b.holder === null && isResting(b)) {
        for (const g of liveGuard(s)) {
          const gp = posOf(ctx, g);
          if (gp && Math.hypot(gp.x - b.x, gp.z - b.z) < 1.3) {
            b.holder = g;
            b.x = gp.x; b.z = gp.z;
            break;
          }
        }
      }
      for (const id of liveBreak(s)) {
        if (s.carrying[id] !== undefined) continue;
        const p = posOf(ctx, id);
        if (!p) continue;
        const si = freeStone(s, p);
        if (si >= 0) {
          const st = s.stones[si] as StackStone;
          if (Math.hypot(st.x - p.x, st.z - p.z) < 1.3) {
            st.by = id;
            s.carrying[id] = si;
          }
        }
      }
      for (const id of [...liveBreak(s)]) {
        if (s.carrying[id] === undefined) continue;
        const p = posOf(ctx, id);
        if (p && Math.hypot(p.x, p.z) < 1.2) {
          const ci = s.carrying[id] as number;
          const st = s.stones[ci];
          if (st) { st.x = 0; st.z = 0; st.placed = true; st.by = null; }
          delete s.carrying[id];
          s.placed++;
          ctx.emit({ e: 'place', id, n: s.placed });
          if (s.placed >= 7) {
            point(s, ctx, s.breakSide, 'pittu');
            nextMini(s, ctx);
            break;
          }
        }
      }
      if (!s.over && liveBreak(s).length === 0) {
        point(s, ctx, guardSide(s), null);
        nextMini(s, ctx);
      } else if (!s.over && s.left <= 0) {
        point(s, ctx, guardSide(s), null);
        nextMini(s, ctx);
      }
    }
    if (s.over) return s.winners;
    return null;
  },

  leave(s: StackS, id: string, ctx: Ctx): void {
    if (!s.team[id]) return;
    delete s.team[id];
    s.order = s.order.filter((x) => x !== id);
    s.out = s.out.filter((x) => x !== id);
    const ci = s.carrying[id];
    if (ci !== undefined) {
      const st = s.stones[ci];
      if (st && !st.placed) { st.by = null; }
      delete s.carrying[id];
    }
    if (s.ball.holder === id) {
      s.ball.holder = null;
      s.ball.flying = false;
      s.ball.vx = 0; s.ball.vy = 0; s.ball.vz = 0;
    }
    if (s.thrower === id) {
      s.thrower = pickThrower(s, id);
      if (s.sub === 'break' && !s.ball.flying) s.ball.holder = s.thrower;
    }
    if (!s.over) {
      const a = live(s).filter((x) => s.team[x] === 'A');
      const bb = live(s).filter((x) => s.team[x] === 'B');
      if (live(s).length === 0) { s.over = true; s.winners = []; }
      else if (a.length === 0 || bb.length === 0) {
        // The table's endRound announces the round; an emit here would be
        // wiped with the rest of the between-tick outbox, then doubled.
        s.over = true;
        s.winners = [...live(s)];
      } else if (s.sub === 'break' && !s.thrower) {
        s.thrower = pickThrower(s, null);
        if (!s.ball.flying) s.ball.holder = s.thrower;
      }
    }
  },

  bots(s: StackS, ids: string[], ctx: Ctx): void {
    for (const id of ids) {
      if (!s.team[id] || s.out.includes(id)) continue;
      const p = posOf(ctx, id);
      if (!p) continue;
      const m = s.mem[id] ?? (s.mem[id] = { t: 0.4 + ctx.rng() * 0.8, tx: p.x, tz: p.z });
      m.t -= ctx.dt;
      const isBreak = s.team[id] === s.breakSide;
      if (s.sub === 'break') {
        if (id === s.thrower && s.ball.holder === id && !s.ball.flying) {
          if (Math.hypot(p.x, p.z - THROW_LINE_Z) > 1.2 || Math.hypot(p.x, 0) > 12) {
            ctx.steer(id, 0, THROW_LINE_Z, RUN);
          } else if (m.t <= 0) {
            m.t = 1.5;
            const ideal = Math.atan2(0 - p.x, 0 - p.z);
            const err = (ctx.rng() - 0.5) * 0.2;
            ctx.steer(id, p.x, p.z, 0.5);
            this.act(s, id, { a: 'throw', yaw: ideal + err, power: 0.5 + (ctx.rng() - 0.5) * 0.14, n: 0.32 + ctx.rng() * 0.15 }, ctx);
          }
        } else if (isBreak) {
          if (m.t <= 0) { m.t = 1 + ctx.rng() * 2; m.tx = (ctx.rng() - 0.5) * 8; m.tz = THROW_LINE_Z + 1.5 + ctx.rng() * 2.5; }
          ctx.steer(id, m.tx, m.tz, 1.6);
        } else {
          if (m.t <= 0) { m.t = 1 + ctx.rng() * 2; m.tx = (ctx.rng() - 0.5) * 10; m.tz = -4 - ctx.rng() * 4; }
          ctx.steer(id, m.tx, m.tz, 1.6);
        }
        continue;
      }
      if (!isBreak) {
        if (s.ball.holder === id && !s.ball.flying) {
          let foe: string | null = null;
          let foeD = Infinity;
          for (const f of liveBreak(s)) {
            const fp = posOf(ctx, f);
            if (!fp) continue;
            const d = Math.hypot(fp.x - p.x, fp.z - p.z);
            if (d < foeD) { foeD = d; foe = f; }
          }
          const fp = foe ? posOf(ctx, foe) : null;
          if (fp && foeD < 13) {
            if (foeD > 9) ctx.steer(id, fp.x, fp.z, WALK);
            else if (m.t <= 0) {
              m.t = 2 + ctx.rng();
              const want = Math.atan2(fp.x - p.x, fp.z - p.z);
              this.act(s, id, { a: 'throw', yaw: want + (ctx.rng() - 0.5) * 0.3, power: clamp((foeD - 1.5) / 14, 0.2, 0.8), n: 0.15 }, ctx);
            }
          } else if (m.t <= 0) {
            m.t = 0.6 + ctx.rng() * 0.6;
            let mate: string | null = null;
            let md = 13;
            for (const g of liveGuard(s)) {
              if (g === id) continue;
              const gp = posOf(ctx, g);
              if (!gp) continue;
              const d = Math.hypot(gp.x - p.x, gp.z - p.z);
              if (d < md) { md = d; mate = g; }
            }
            let wantMate = false;
            if (mate && fp) {
              const gp = posOf(ctx, mate);
              if (gp && Math.hypot(gp.x - fp.x, gp.z - fp.z) < foeD - 2) wantMate = true;
            }
            if (wantMate) this.act(s, id, { a: 'pass' }, ctx);
            else if (fp) ctx.steer(id, fp.x, fp.z, WALK);
          }
        } else if (!s.ball.flying && s.ball.holder === null && isResting(s.ball)) {
          const d = Math.hypot(s.ball.x - p.x, s.ball.z - p.z);
          if (d < 9) ctx.steer(id, s.ball.x, s.ball.z, RUN);
          else if (m.t <= 0) {
            m.t = 0.5 + ctx.rng() * 0.5;
            let foe: string | null = null;
            let foeD = Infinity;
            for (const f of liveBreak(s)) {
              const fp = posOf(ctx, f);
              if (!fp) continue;
              const d2 = Math.hypot(fp.x - p.x, fp.z - p.z);
              if (d2 < foeD) { foeD = d2; foe = f; }
            }
            const fp = foe ? posOf(ctx, foe) : null;
            if (fp) { m.tx = fp.x + (ctx.rng() - 0.5) * 3; m.tz = fp.z + (ctx.rng() - 0.5) * 3; }
          }
          if (Math.hypot(s.ball.x - p.x, s.ball.z - p.z) >= 9) ctx.steer(id, m.tx, m.tz, RUN);
        } else {
          if (m.t <= 0) {
            m.t = 0.4 + ctx.rng() * 0.4;
            let foe: string | null = null;
            let foeD = Infinity;
            for (const f of liveBreak(s)) {
              const fp = posOf(ctx, f);
              if (!fp) continue;
              const d = Math.hypot(fp.x - p.x, fp.z - p.z);
              if (d < foeD) { foeD = d; foe = f; }
            }
            const fp = foe ? posOf(ctx, foe) : null;
            if (fp) { m.tx = fp.x + (ctx.rng() - 0.5) * 2; m.tz = fp.z + (ctx.rng() - 0.5) * 2; }
          }
          ctx.steer(id, m.tx, m.tz, RUN);
        }
        continue;
      }
      if (s.carrying[id] !== undefined) {
        if (s.ball.flying && ballSpeed(s.ball) > 3) {
          const dx = p.x - s.ball.x;
          const dz = p.z - s.ball.z;
          const sp = Math.max(0.01, Math.hypot(s.ball.vx, s.ball.vz));
          const t = (dx * s.ball.vx + dz * s.ball.vz) / (sp * sp);
          if (t > 0 && t < 0.7) {
            const px = s.ball.x + s.ball.vx * t - p.x;
            const pz = s.ball.z + s.ball.vz * t - p.z;
            if (Math.hypot(px, pz) < 1.4) {
              const side = (dx * s.ball.vz - dz * s.ball.vx) > 0 ? 1 : -1;
              ctx.steer(id, p.x + (-s.ball.vz / sp) * 2 * side, p.z + (s.ball.vx / sp) * 2 * side, RUN);
              continue;
            }
          }
        }
        ctx.steer(id, (ctx.rng() - 0.5) * 0.6, (ctx.rng() - 0.5) * 0.6, RUN * 0.95);
      } else {
        if (m.t <= 0) {
          m.t = 0.3 + ctx.rng() * 0.4;
          const si = freeStone(s, p);
          const st = si >= 0 ? s.stones[si] : null;
          if (st) { m.tx = st.x + (ctx.rng() - 0.5) * 1.5; m.tz = st.z + (ctx.rng() - 0.5) * 1.5; }
        }
        ctx.steer(id, m.tx, m.tz, RUN);
      }
    }
  },

  canMove(s: StackS, id: string): boolean {
    return !s.out.includes(id) && s.team[id] !== undefined;
  },

  maxSpeed(s: StackS, id: string): number {
    void s;
    return s.ball.holder === id ? WALK : RUN;
  },

  view(s: StackS, def: GameDef): Partial<GameView> {
    return {
      game: def.id,
      engine: STACK_ID,
      // Break: one thrower aims, the card names them. Rebuild: everyone moves
      // at once, so no single turn (the thrower field keeps the last thrower).
      turn: s.sub === 'break' ? s.thrower : null,
      data: { mini: s.mini, sub: s.sub, nearMiss: s.nearMiss, smashWord: def.localName ?? 'Pittu' },
      kind: 'pittu',
      phase: s.over ? 'over' : s.sub === 'break' ? 'break' : 'play',
      left: Math.max(0, s.left),
      round: Math.min(s.mini + 1, MINIS),
      players: [...s.order],
      out: [...s.out],
      team: Object.fromEntries(live(s).map((id) => [id, s.team[id] === s.breakSide ? 'break' : 'guard'])) as Record<string, 'break' | 'guard'>,
      thrower: s.thrower,
      tries: s.tries,
      stones: s.stones.map((st) => ({ x: st.x, z: st.z, by: st.by, placed: st.placed })),
      ball: { x: s.ball.x, y: s.ball.y, z: s.ball.z, holder: s.ball.holder },
      score: { A: s.scoreA, B: s.scoreB },
      sides: { ...s.team },
      winners: [...s.winners],
    };
  },
};
