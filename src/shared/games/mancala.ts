// Mancala: congklak, ayo and gebeta, picked by def.opts.rule (or pits/stores).
// Sowing is atomic: one act resolves relays and captures. Seeds survive JSON as numbers.
import type { Act, GameView } from '../protocol.ts';
import type { Ctx, Engine, GameDef } from './types.ts';

export type Rule = 'congklak' | 'ayo' | 'gebeta';

export interface MancalaState {
  rule: Rule;
  pits: number; // pits per side
  board: number[]; // congklak: 2P pits + 2 stores (own store at P, foe at 2P+1); else 2P pits
  order: [string, string];
  turn: 0 | 1;
  captured: [number, number]; // ayo/gebeta scored seeds (congklak scores live in stores)
  auto: string[];
  tTurn: number;
  moves: number;
  over: boolean;
  win: string[] | null;
  lastPath: number[]; // pit indices touched by the last sow, for the client hop animation
  lastGain: number;
}

export const TURN_SECS = 15;

function ruleOf(def: GameDef): Rule {
  const r = def.opts.rule;
  if (r === 'ayo' || r === 'gebeta' || r === 'congklak') return r;
  const pits = def.opts.pits;
  if (pits === 7 || def.opts.stores === true) return 'congklak';
  return 'ayo';
}
function pitsOf(def: GameDef, rule: Rule): number {
  const p = def.opts.pits;
  if (typeof p === 'number' && (p === 6 || p === 7)) return p;
  return rule === 'congklak' ? 7 : 6;
}
function seedsOf(def: GameDef, rule: Rule): number {
  const n = def.opts.seeds;
  if (typeof n === 'number' && n >= 2 && n <= 8) return Math.floor(n);
  return rule === 'congklak' ? 7 : 4;
}
function num(n: unknown): number | null {
  return typeof n === 'number' && Number.isFinite(n) ? n : null;
}
function storeIdx(pits: number, side: 0 | 1): number {
  return side === 0 ? pits : 2 * pits + 1;
}
function ownPit(rule: Rule, pits: number, side: 0 | 1, i: number): boolean {
  if (rule === 'congklak') return side === 0 ? i < pits : i > pits && i < 2 * pits + 1;
  return side === 0 ? i < pits : i >= pits;
}
function oppPit(pits: number, side: 0 | 1, i: number): number {
  // Opposite pit of i for side's capture. Congklak board has stores interleaved.
  void side;
  return 2 * pits - i;
}

/** Pit indices (board positions) the side to move may sow from. */
export function legalMancalaMoves(s: MancalaState): number[] {
  const { rule, pits, board, turn } = s;
  const out: number[] = [];
  if (rule === 'congklak') {
    const lo = turn === 0 ? 0 : pits + 1;
    for (let i = lo; i < lo + pits; i++) if ((board[i] as number) > 0) out.push(i);
    return out;
  }
  const foeEmpty = sideEmpty(s, (1 - turn) as 0 | 1);
  const lo = turn === 0 ? 0 : pits;
  for (let i = lo; i < lo + pits; i++) {
    if ((board[i] as number) <= 0) continue;
    if (rule === 'ayo' && foeEmpty && !feeds(s, i)) continue; // must feed the opponent
    out.push(i);
  }
  return out;
}

function sideEmpty(s: MancalaState, side: 0 | 1): boolean {
  const { rule, pits, board } = s;
  if (rule === 'congklak') {
    const lo = side === 0 ? 0 : pits + 1;
    for (let i = lo; i < lo + pits; i++) if ((board[i] as number) > 0) return false;
    return true;
  }
  const lo = side === 0 ? 0 : pits;
  for (let i = lo; i < lo + pits; i++) if ((board[i] as number) > 0) return false;
  return true;
}

// Would sowing from i put at least one seed on the opponent side? (ayo feeding rule)
function feeds(s: MancalaState, from: number): boolean {
  const { pits, board } = s;
  const n = board[from] as number;
  for (let k = 1; k <= n; k++) {
    let j = (from + k) % (2 * pits);
    if (j === from) { // full lap skips the starting pit, shifting everything one further
      j = (j + 1) % (2 * pits);
    }
    const foe = s.turn === 0 ? j >= pits : j < pits;
    if (foe) return true;
  }
  return false;
}

function scoreOf(s: MancalaState, side: 0 | 1): number {
  if (s.rule === 'congklak') return s.board[storeIdx(s.pits, side)] as number;
  let v = s.captured[side] as number;
  const lo = side === 0 ? 0 : s.pits;
  for (let i = lo; i < lo + s.pits; i++) v += s.board[i] as number;
  return v;
}

function leader(s: MancalaState): string[] {
  const a = scoreOf(s, 0), b = scoreOf(s, 1);
  if (a === b) return [...s.order];
  return [s.order[a > b ? 0 : 1] as string];
}

// Resolves one full sow from pit `from`, mutating a board copy. Returns gain + path.
function simulate(rule: Rule, pits: number, board: number[], side: 0 | 1, from: number): { board: number[]; gain: number; path: number[]; again: boolean } {
  const b = [...board];
  const path: number[] = [];
  let gain = 0;
  let again = false;
  if (rule === 'congklak') {
    const mine = storeIdx(pits, side);
    const foe = storeIdx(pits, (1 - side) as 0 | 1);
    let hand = b[from] as number;
    b[from] = 0;
    let pos = from;
    let guard = 0;
    for (;;) {
      while (hand > 0 && guard++ < 2000) {
        pos = pos + 1 > 2 * pits + 1 ? 0 : pos + 1;
        if (pos === foe) continue;
        b[pos] = (b[pos] as number) + 1;
        path.push(pos);
        hand -= 1;
      }
      if (pos === mine) { again = true; break; }
      const wasSingle = (b[pos] as number) === 1;
      if (ownPit(rule, pits, side, pos) && wasSingle) {
        const opp = oppPit(pits, side, pos);
        const oppSeeds = b[opp] as number;
        if (oppSeeds > 0) { // last seed in an own empty pit captures the opposite
          gain += (b[pos] as number) + oppSeeds;
          b[mine] = (b[mine] as number) + (b[pos] as number) + oppSeeds;
          b[pos] = 0; b[opp] = 0;
        }
        break;
      }
      if ((b[pos] as number) > 1) { // relay: pick up a non-empty last pit and keep sowing
        hand = b[pos] as number;
        b[pos] = 0;
        continue;
      }
      break;
    }
    return { board: b, gain, path, again };
  }
  // ayo + gebeta: no stores, full laps skip the starting pit.
  let hand = b[from] as number;
  b[from] = 0;
  let pos = from;
  let guard = 0;
  const sowOnce = (): void => {
    while (hand > 0 && guard++ < 2000) {
      pos = (pos + 1) % (2 * pits);
      if (pos === from) pos = (pos + 1) % (2 * pits);
      b[pos] = (b[pos] as number) + 1;
      path.push(pos);
      hand -= 1;
    }
  };
  sowOnce();
  for (;;) {
    if (rule === 'ayo') {
      // Capture 2s and 3s on the opponent side walking backwards from the last seed.
      let j = pos;
      const took: number[] = [];
      for (;;) {
        const foe = side === 0 ? j >= pits : j < pits;
        const v = b[j] as number;
        if (!foe || (v !== 2 && v !== 3)) break;
        took.push(j);
        j = (j - 1 + 2 * pits) % (2 * pits);
        if (took.length >= 2 * pits) break;
      }
      const foeCount = side === 0
        ? b.slice(pits).reduce((a, x) => a + (x as number), 0)
        : b.slice(0, pits).reduce((a, x) => a + (x as number), 0);
      const taking = took.reduce((a, j2) => a + (b[j2] as number), 0);
      if (took.length > 0 && taking < foeCount) { // grand slam captures nothing
        for (const j2 of took) { gain += b[j2] as number; b[j2] = 0; }
      }
      break;
    }
    // gebeta: the last seed making exactly 4 captures the pit; a non-empty last pit relays.
    if ((b[pos] as number) === 4) {
      gain += 4;
      b[pos] = 0;
      break;
    }
    if ((b[pos] as number) > 1) {
      hand = b[pos] as number;
      b[pos] = 0;
      sowOnce();
      continue;
    }
    break;
  }
  return { board: b, gain, path, again: false };
}

function gameOverByEmpty(s: MancalaState): boolean {
  return sideEmpty(s, 0) || sideEmpty(s, 1);
}

// 2-ply with mistakes: immediate gain minus the opponent's best immediate reply.
function chooseMove(s: MancalaState, rng: () => number): number {
  const moves = legalMancalaMoves(s);
  if (moves.length === 0) return -1;
  if (moves.length === 1 || rng() < 0.25) return moves[Math.floor(rng() * moves.length)] as number;
  let best = moves[0] as number, bestV = -Infinity;
  for (const m of moves) {
    const r = simulate(s.rule, s.pits, s.board, s.turn, m);
    let v = r.gain;
    if (r.again) v += 2;
    const probe: MancalaState = {
      ...s, board: r.board, captured: [...s.captured] as [number, number],
      turn: (r.again ? s.turn : (1 - s.turn)) as 0 | 1,
    };
    if (!r.again) {
      probe.captured[s.turn] += r.gain;
      const replies = legalMancalaMoves(probe);
      let worst = 0;
      for (const q of replies) {
        const r2 = simulate(probe.rule, probe.pits, probe.board, probe.turn, q);
        if (r2.gain > worst) worst = r2.gain;
      }
      v -= worst;
    }
    v += rng() * 0.5;
    if (v > bestV) { bestV = v; best = m; }
  }
  return best;
}

function doSow(s: MancalaState, ctx: Ctx, from: number): void {
  const side = s.turn;
  const id = s.order[side] as string;
  const r = simulate(s.rule, s.pits, s.board, side, from);
  s.board = r.board;
  s.lastPath = r.path;
  s.lastGain = r.gain;
  s.moves += 1;
  if (s.rule === 'congklak') {
    if (r.gain > 0) ctx.emit({ e: 'fx', name: 'capture', id, n: r.gain, text: 'Panen!' });
    else if (r.again) ctx.emit({ e: 'fx', name: 'again', id, text: 'Lagi!' });
    else ctx.emit({ e: 'fx', name: 'step', id, n: from });
  } else if (s.rule === 'ayo') {
    s.captured[side] += r.gain;
    if (r.gain > 0) ctx.emit({ e: 'fx', name: 'capture', id, n: r.gain, text: 'Gba!' });
    else ctx.emit({ e: 'fx', name: 'step', id, n: from });
  } else {
    s.captured[side] += r.gain;
    if (r.gain > 0) ctx.emit({ e: 'fx', name: 'capture', id, n: r.gain, text: 'Melkam!' });
    else ctx.emit({ e: 'fx', name: 'step', id, n: from });
  }
  if (gameOverByEmpty(s)) {
    finish(s, ctx);
    return;
  }
  if (s.rule === 'congklak' && r.again) {
    s.tTurn = ctx.t; // same player sows again
    return;
  }
  s.turn = (1 - side) as 0 | 1;
  s.tTurn = ctx.t;
}

function finish(s: MancalaState, ctx: Ctx): void {
  // Remainder: congklak stores keep what they hold and side pits go to that side's
  // store; ayo/gebeta keep captured plus their own side.
  if (s.rule === 'congklak') {
    for (const side of [0, 1] as const) {
      const lo = side === 0 ? 0 : s.pits + 1;
      let rest = 0;
      for (let i = lo; i < lo + s.pits; i++) { rest += s.board[i] as number; s.board[i] = 0; }
      s.board[storeIdx(s.pits, side)] = (s.board[storeIdx(s.pits, side)] as number) + rest;
    }
  }
  s.over = true;
  s.win = leader(s);
  ctx.emit({ e: 'over' });
}

export const engine: Engine<MancalaState> = {
  id: 'mancala',
  start(ctx: Ctx): MancalaState {
    const rule = ruleOf(ctx.def);
    const pits = pitsOf(ctx.def, rule);
    const seeds = seedsOf(ctx.def, rule);
    const order = [ctx.ids[0] ?? 'p1', ctx.ids[1] ?? 'p2'] as [string, string];
    let board: number[];
    if (rule === 'congklak') {
      board = Array.from({ length: 2 * pits + 2 }, (_, i) =>
        i === pits || i === 2 * pits + 1 ? 0 : seeds);
    } else {
      board = Array.from({ length: 2 * pits }, () => seeds);
    }
    const a = Math.PI / 2;
    ctx.move(order[0], Math.cos(a) * 5.4, Math.sin(a) * 5.4);
    ctx.move(order[1], -Math.cos(a) * 5.4, -Math.sin(a) * 5.4);
    return {
      rule, pits, board, order, turn: 0, captured: [0, 0],
      auto: [], tTurn: 0, moves: 0, over: false, win: null, lastPath: [], lastGain: 0,
    };
  },
  step(s: MancalaState, ctx: Ctx): string[] | null {
    if (s.over) return s.win;
    if (ctx.t >= ctx.def.secs || s.moves > 400) {
      if (!s.over) finish(s, ctx);
      return s.win;
    }
    const moves = legalMancalaMoves(s);
    if (moves.length === 0) {
      // Ayo: the side to move cannot feed a starved opponent, so the other
      // side takes every seed left on the board; other rules just count down.
      if (s.rule === 'ayo' && sideEmpty(s, (1 - s.turn) as 0 | 1)) {
        const foe = (1 - s.turn) as 0 | 1;
        const lo = foe === 0 ? 0 : s.pits;
        for (let i = lo; i < lo + s.pits; i++) {
          s.captured[foe] += s.board[i] as number;
          s.board[i] = 0;
        }
      }
      if (!s.over) finish(s, ctx);
      return s.win;
    }
    const id = s.order[s.turn] as string;
    const isBot = id.startsWith('b') || s.auto.includes(id);
    if (ctx.t - s.tTurn >= (isBot ? 0.9 : TURN_SECS)) {
      const m = chooseMove(s, ctx.rng);
      if (m >= 0) doSow(s, ctx, m);
      else { if (!s.over) finish(s, ctx); return s.win; }
    }
    if (s.over) return s.win;
    return null;
  },
  act(s: MancalaState, id: string, a: Act, ctx: Ctx): void {
    if (s.over || id !== s.order[s.turn]) return;
    if (a.a !== 'sow') return;
    const pit = num(a.n);
    if (pit === null || !Number.isInteger(pit)) return;
    if (!legalMancalaMoves(s).includes(pit)) return;
    doSow(s, ctx, pit);
  },
  leave(s: MancalaState, id: string, _ctx: Ctx): void {
    if ((s.order as string[]).includes(id) && !s.auto.includes(id)) s.auto.push(id);
  },
  bots(s: MancalaState, ids: string[], ctx: Ctx): void {
    if (s.over) return;
    const id = s.order[s.turn] as string;
    if (!ids.includes(id)) return;
    if (ctx.t - s.tTurn < 0.9) return;
    const m = chooseMove(s, ctx.rng);
    if (m >= 0) doSow(s, ctx, m);
  },
  canMove(_s: MancalaState, _id: string): boolean {
    return false;
  },
  maxSpeed(_s: MancalaState, _id: string): number {
    return 0;
  },
  view(s: MancalaState, _def: GameDef): Partial<GameView> {
    return {
      turn: s.order[s.turn] ?? null,
      data: {
        rule: s.rule,
        pits: s.pits,
        board: [...s.board],
        order: [...s.order],
        captured: [...s.captured],
        legal: legalMancalaMoves(s),
        lastPath: [...s.lastPath],
        lastGain: s.lastGain,
        auto: [...s.auto],
      },
      score: { [s.order[0]]: scoreOf(s, 0), [s.order[1]]: scoreOf(s, 1) },
    };
  },
};
