// The legacy engine (id 'legacy'): pakdam and vish/barafpani, played through
// the simulation in ../game.ts. The def picks the kind via opts.kind. The
// Table owns the lobby, the walk-ins and the round clock; this adapter
// disables the game's internal fill, joins the table's bots directly, and
// fast-forwards the game's own countdown so there is exactly one visible
// countdown. (Pittu moved to the stack engine.)
import { DEFAULT_LOOK, RUN } from '../protocol.ts';
import type { Act, GameView, PlayerState } from '../protocol.ts';
import type { Ctx, Engine, GameDef } from './types.ts';
import {
  addBotGame, createGame, joinGame, leaveGame, setAutoFill, step, stepBots,
  view,
} from '../game.ts';
import type { GameState, Rng } from '../game.ts';
import { drainBotEmotes } from '../bots.ts';
import type { GameKind } from '../protocol.ts';

interface S { g: GameState }

const LOOK = DEFAULT_LOOK;

function num(x: unknown, fb: number): number {
  return typeof x === 'number' && Number.isFinite(x) ? x : fb;
}

function kindOf(def: GameDef): GameKind {
  const k = (def.opts as Record<string, unknown>).kind;
  // Stuck in the Mud is freeze tag: vish rules, where a touch freezes and a
  // friend's touch melts you free. pakdam stays the default chase.
  return k === 'vish' || k === 'stuckmud' ? 'vish' : 'pakdam';
}

function tempPlayers(ctx: Ctx): Map<string, PlayerState> {
  const m = new Map<string, PlayerState>();
  for (const id of ctx.ids) {
    const p = ctx.pos.get(id);
    m.set(id, {
      id, name: id, look: { ...LOOK }, bot: !ctx.humans.has(id),
      x: p?.x ?? 0, z: p?.z ?? 0, yaw: p?.yaw ?? 0, speed: 0,
    });
  }
  return m;
}

function fastForward(s: S, ctx: Ctx): void {
  // Run the game's own countdown over instantly; the Table already counted
  // down in the open. Drops the internal 'start' (the Table emits its own).
  const players = tempPlayers(ctx);
  for (let i = 0; i < 40; i++) {
    const ph = s.g.phase;
    if (ph === 'play' || ph === 'break') return;
    const r = step(s.g, 0.5, players, ctx.rng);
    for (const m of r.moves) ctx.move(m.id, m.x, m.z);
  }
}

function overWinners(s: S): string[] | null {
  return s.g.phase === 'over' ? [...s.g.winners] : null;
}

// The table's clock (shortened by ?secs=) can beat the inner game's own 90 s
// clock. Judge exactly like the inner game would at its whistle: pakdam's
// most free-seconds (game.ts stepPakdam), vish's fewest freezes (stepVish).
function timeoutVerdict(g: GameState): string[] {
  if (g.kind === 'pakdam') {
    let best = -Infinity;
    for (const id of g.active) best = Math.max(best, g.score[id] ?? 0);
    return g.active.filter((id) => (g.score[id] ?? 0) === best);
  }
  const runners = g.active.filter((id) => !g.dens.includes(id));
  let best = Infinity;
  for (const id of runners) best = Math.min(best, g.freezes[id] ?? 0);
  return runners.filter((id) => (g.freezes[id] ?? 0) === best);
}

export const legacyEngine: Engine<S> & { drainEmotes(s: unknown): Array<{ id: string; e: string }> } = {
  id: 'legacy',
  start(ctx: Ctx): S {
    const g = createGame(kindOf(ctx.def));
    setAutoFill(g, false); // the Table walks the bots in, one by one
    const s: S = { g };
    for (const pid of ctx.ids) {
      if (ctx.humans.has(pid)) joinGame(g, pid);
    }
    // One real tick leaves idle for the countdown, so bots joined after it
    // survive startCountdown's prune.
    step(g, 0.1, tempPlayers(ctx), ctx.rng);
    for (const pid of ctx.ids) {
      if (!ctx.humans.has(pid)) addBotGame(g, pid);
    }
    fastForward(s, ctx);
    return s;
  },
  step(st: S, ctx: Ctx): string[] | null {
    const players = tempPlayers(ctx);
    const r = step(st.g, ctx.dt, players, ctx.rng);
    for (const m of r.moves) {
      // Human placements go out as Table moves; bot drift is applied below.
      if (ctx.humans.has(m.id)) ctx.move(m.id, m.x, m.z);
    }
    const w = overWinners(st);
    if (w) return w;
    if (st.g.phase === 'play' && ctx.t >= ctx.def.secs) return timeoutVerdict(st.g);
    // Mid-round countdowns only happen on Table bugs; skip past them.
    if (st.g.phase === 'countdown' || st.g.phase === 'idle') fastForward(st, ctx);
    return overWinners(st);
  },
  act(st: S, _id: string, _a: Act, _ctx: Ctx): void {
    void st; // legacy chase games need no acts; everything is positional
  },
  leave(st: S, id: string, _ctx: Ctx): void {
    leaveGame(st.g, id);
  },
  bots(st: S, ids: string[], ctx: Ctx): void {
    const players = tempPlayers(ctx);
    const temps = ids
      .map((id) => players.get(id))
      .filter((p): p is PlayerState => p !== undefined);
    stepBots(st.g, ctx.dt, temps, players, ctx.rng as Rng);
    for (const b of temps) ctx.move(b.id, b.x, b.z);
  },
  canMove(st: S, id: string): boolean {
    if (st.g.kind === 'vish' && st.g.frozen.includes(id)) return false;
    return true;
  },
  maxSpeed(): number {
    return RUN;
  },
  view(st: S): Partial<GameView> {
    return view(st.g);
  },
  drainEmotes(st: unknown): Array<{ id: string; e: string }> {
    try {
      return drainBotEmotes((st as S).g).map((m) => ({ id: m.id, e: m.e }));
    } catch {
      return [];
    }
  },
};

// Backwards-compatible aliases; the registry and the room use legacyEngine.
export const pakdamEngine = legacyEngine;
export const vishEngine = legacyEngine;
