// Gena hockey: two goals, a wooden ball and curved sticks. Players split into
// teams A and B; walk into the ball to push it or strike it with
// {a:'hit', yaw, power}. The ball rolls with friction and bounces off the
// arena edge and the goal walls; first team to 5 takes the match.
import { ARENA_R, RUN } from '../protocol.ts';
import type { Act, GameView } from '../protocol.ts';
import type { Ctx, Engine, GameDef } from './types.ts';

export interface HockeyBall { x: number; z: number; vx: number; vz: number }
export interface HockeyState {
  order: string[];
  teams: Record<string, 'A' | 'B'>;
  ball: HockeyBall;
  scoreA: number;
  scoreB: number;
  winners: string[];
  over: boolean;
  t: number;
  botT: Record<string, number>;
  cool: Record<string, number>; // stick-swing recovery per player
}

export const GENA_TARGET = 5;
export const GOAL_Z = 14;
export const GOAL_HALF = 2.2;
const BALL_R = 0.25;
const MAX_V = 16;

function num(x: unknown, fb: number): number {
  return typeof x === 'number' && Number.isFinite(x) ? x : fb;
}

function anchor(team: 'A' | 'B', i: number, n: number): { x: number; z: number } {
  // Goalie first, then a line that spreads with team size.
  const s = team === 'A' ? -1 : 1;
  if (i === 0) return { x: 0, z: s * 11 };
  const k = Math.ceil(i / 2) * (i % 2 === 0 ? -1 : 1);
  const spread = Math.min(6, 2 + n);
  return { x: (k / Math.max(1, Math.ceil(n / 2))) * spread, z: s * (4 + (i % 3)) };
}

function formation(s: HockeyState, ctx: Ctx): void {
  const a = s.order.filter((id) => s.teams[id] === 'A');
  const b = s.order.filter((id) => s.teams[id] === 'B');
  a.forEach((id, i) => { const p = anchor('A', i, a.length); ctx.move(id, p.x, p.z); });
  b.forEach((id, i) => { const p = anchor('B', i, b.length); ctx.move(id, p.x, p.z); });
}

function teamOf(s: HockeyState, id: string): 'A' | 'B' {
  return s.teams[id] === 'B' ? 'B' : 'A';
}

function teamPlayers(s: HockeyState, t: 'A' | 'B'): string[] {
  return s.order.filter((id) => teamOf(s, id) === t);
}

function teamScore(s: HockeyState): string[] {
  if (s.scoreA === s.scoreB) return [...s.order];
  const win = s.scoreA > s.scoreB ? 'A' : 'B';
  return teamPlayers(s, win);
}

function kickoff(s: HockeyState, ctx: Ctx): void {
  s.ball = { x: 0, z: 0, vx: 0, vz: 0 };
  formation(s, ctx);
}

function goal(s: HockeyState, scorer: 'A' | 'B', ctx: Ctx): string[] | null {
  if (scorer === 'A') s.scoreA += 1; else s.scoreB += 1;
  const by = teamPlayers(s, scorer)[0] ?? '';
  ctx.emit({ e: 'fx', name: 'goal', id: by, n: scorer === 'A' ? s.scoreA : s.scoreB });
  kickoff(s, ctx);
  if (s.scoreA >= GENA_TARGET || s.scoreB >= GENA_TARGET) {
    s.over = true;
    s.winners = teamScore(s);
    ctx.emit({ e: 'over' });
    return s.winners;
  }
  return null;
}

function stepBall(s: HockeyState, ctx: Ctx): string[] | null {
  const b = s.ball;
  b.x = num(b.x, 0); b.z = num(b.z, 0); b.vx = num(b.vx, 0); b.vz = num(b.vz, 0);
  b.x += b.vx * ctx.dt;
  b.z += b.vz * ctx.dt;
  // Rolling friction on the packed earth (a full-power strike from your own
  // half still reaches the far goal).
  const f = Math.max(0, 1 - 0.55 * ctx.dt);
  b.vx *= f; b.vz *= f;
  if (Math.hypot(b.vx, b.vz) < 0.2) { b.vx = 0; b.vz = 0; }
  // Goal mouths in the end walls; the wall itself bounces.
  if (Math.abs(b.z) > GOAL_Z) {
    if (Math.abs(b.x) < GOAL_HALF) {
      return goal(s, b.z > 0 ? 'A' : 'B', ctx);
    }
    b.z = Math.sign(b.z) * GOAL_Z;
    b.vz = -b.vz * 0.6;
  }
  const r = Math.hypot(b.x, b.z);
  const max = ARENA_R - BALL_R;
  if (r > max) {
    const nx = b.x / r, nz = b.z / r;
    b.x = nx * max; b.z = nz * max;
    const dot = b.vx * nx + b.vz * nz;
    if (dot > 0) { b.vx -= 1.6 * dot * nx; b.vz -= 1.6 * dot * nz; }
  }
  return null;
}

export const engine: Engine<HockeyState> = {
  id: 'hockey',

  start(ctx: Ctx): HockeyState {
    const s: HockeyState = {
      order: [...ctx.ids], teams: {}, ball: { x: 0, z: 0, vx: 0, vz: 0 },
      scoreA: 0, scoreB: 0, winners: [], over: false, t: 0, botT: {}, cool: {},
    };
    s.order.forEach((id, i) => { s.teams[id] = i % 2 === 0 ? 'A' : 'B'; });
    for (const id of s.order) { s.botT[id] = ctx.rng() * 0.5; s.cool[id] = 0; }
    formation(s, ctx);
    return s;
  },

  step(s: HockeyState, ctx: Ctx): string[] | null {
    s.t += ctx.dt;
    if (s.over) return s.winners;
    if (s.order.length === 0) { s.over = true; s.winners = []; return []; }
    for (const id of s.order) s.cool[id] = Math.max(0, num(s.cool[id], 0) - ctx.dt);
    // Walking into the ball shoves it.
    for (const id of s.order) {
      const p = ctx.pos.get(id);
      if (!p) continue;
      const dx = s.ball.x - p.x, dz = s.ball.z - p.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.9 && d > 1e-6) {
        s.ball.vx += (dx / d) * 7 * ctx.dt * 10 * 0.1;
        s.ball.vz += (dz / d) * 7 * ctx.dt * 10 * 0.1;
        const sp = Math.hypot(s.ball.vx, s.ball.vz);
        if (sp > MAX_V) { s.ball.vx *= MAX_V / sp; s.ball.vz *= MAX_V / sp; }
      }
    }
    const end = stepBall(s, ctx);
    if (end) return end;
    if (s.t >= ctx.def.secs) {
      s.over = true;
      s.winners = teamScore(s);
      ctx.emit({ e: 'over' });
      return s.winners;
    }
    return null;
  },

  act(s: HockeyState, id: string, a: Act, ctx: Ctx): void {
    if (s.over || a.a !== 'hit') return;
    if (!s.order.includes(id)) return;
    const yaw = num(a.yaw, NaN);
    const power = num(a.power, NaN);
    if (!Number.isFinite(yaw) || !Number.isFinite(power) || power < 0 || power > 1) return;
    const p = ctx.pos.get(id);
    if (!p) return;
    const d = Math.hypot(s.ball.x - p.x, s.ball.z - p.z);
    if (d > 3) return; // too far from the ball: whiffed air
    if (num(s.cool[id], 0) > 0) return; // stick still recovering
    s.cool[id] = 0.6;
    const sp = 4 + power * 10;
    s.ball.vx = Math.sin(yaw) * sp;
    s.ball.vz = Math.cos(yaw) * sp;
    ctx.emit({ e: 'hit', by: id, id });
  },

  leave(s: HockeyState, id: string, ctx: Ctx): void {
    const i = s.order.indexOf(id);
    if (i < 0) return;
    s.order.splice(i, 1);
    delete s.teams[id];
    delete s.botT[id];
    delete s.cool[id];
    void ctx;
    if (s.order.length === 0) { s.over = true; s.winners = []; return; }
    const a = teamPlayers(s, 'A').length, b = teamPlayers(s, 'B').length;
    if (a === 0 || b === 0) {
      s.over = true;
      s.winners = [...s.order];
      return;
    }
  },

  bots(s: HockeyState, ids: string[], ctx: Ctx): void {
    if (s.over) return;
    for (const id of ids) {
      if (!s.order.includes(id)) continue;
      const me = ctx.pos.get(id);
      if (!me) continue;
      const team = teamOf(s, id);
      const mates = teamPlayers(s, team);
      const idx = Math.max(0, mates.indexOf(id));
      // Closest to the ball on each team goes for it; the rest hold shape.
      let champ: string | null = null;
      let champD = Infinity;
      for (const m of mates) {
        const q = ctx.pos.get(m);
        if (!q) continue;
        const d = Math.hypot(s.ball.x - q.x, s.ball.z - q.z);
        if (d < champD) { champD = d; champ = m; }
      }
      if (champ === id) {
        ctx.steer(id, s.ball.x, s.ball.z, RUN * 0.95);
        s.botT[id] = num(s.botT[id], 0.4) - ctx.dt;
        if (s.botT[id] <= 0 && champD < 2.8) {
          s.botT[id] = 0.3 + ctx.rng() * 0.4;
          const gz = team === 'A' ? GOAL_Z : -GOAL_Z;
          const yaw = Math.atan2(0 - me.x, gz - me.z) + (ctx.rng() - 0.5) * 0.24;
          engine.act(s, id, { a: 'hit', yaw, power: 0.5 + ctx.rng() * 0.4 }, ctx);
        }
      } else {
        const home = anchor(team, idx, mates.length);
        // Hold shape, shaded a little toward the ball.
        const hx = home.x * 0.7 + s.ball.x * 0.3;
        const hz = home.z * 0.7 + s.ball.z * 0.3;
        ctx.steer(id, hx, hz, RUN * 0.6);
      }
    }
  },

  canMove(s: HockeyState, _id: string): boolean {
    void s;
    return true;
  },
  maxSpeed(): number { return RUN; },

  view(s: HockeyState, _def: GameDef): Partial<GameView> {
    const sides: Record<string, 'A' | 'B'> = {};
    for (const id of s.order) sides[id] = teamOf(s, id);
    return {
      kind: 'pakdam',
      phase: s.over ? 'over' : 'play',
      turn: null,
      score: { A: s.scoreA, B: s.scoreB },
      sides,
      winners: [...s.winners],
      data: {
        ball: { ...s.ball }, scoreA: s.scoreA, scoreB: s.scoreB,
        teams: { ...s.teams }, target: GENA_TARGET, goalZ: GOAL_Z, goalHalf: GOAL_HALF,
      },
    };
  },
};
