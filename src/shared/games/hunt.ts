// Bagh Bandi: 2 tigers vs 20 goats on a 5x5 alquerque board.
// Goats are placed one per turn, then move; tigers jump-capture and must finish
// chained jumps. Goats win by trapping both tigers; tigers win with 10 captures.
import type { Act, GameView } from '../protocol.ts';
import type { Ctx, Engine, GameDef } from './types.ts';

export interface HuntState {
  order: [string, string]; // [tigers, goats]
  board: string[]; // 25 cells: '' | 'G' | 'T'
  phase: 'place' | 'move';
  toPlace: number;
  placed: number; // goats set down so far this turn (two per turn)
  turn: 0 | 1;
  chain: number; // tiger cell that must keep jumping, -1 when free
  captured: number;
  auto: string[];
  tTurn: number;
  moves: number;
  over: boolean;
  win: string[] | null;
  last: { from: number; to: number } | null;
}

export const TURN_SECS = 15;
const CAPTURE_GOAL = 10;
const GOATS = 20;

function num(n: unknown): number | null {
  return typeof n === 'number' && Number.isFinite(n) ? n : null;
}
function xy(i: number): [number, number] {
  return [i % 5, Math.floor(i / 5)];
}
function at(x: number, y: number): number {
  return x < 0 || x > 4 || y < 0 || y > 4 ? -1 : y * 5 + x;
}
/** Alquerque lines: orthogonal always, diagonal only from even-parity points. */
export function linked(a: number, b: number): boolean {
  if (a < 0 || a >= 25 || b < 0 || b >= 25 || a === b) return false;
  const [ax, ay] = xy(a);
  const [bx, by] = xy(b);
  const dx = Math.abs(ax - bx), dy = Math.abs(ay - by);
  if (dx > 1 || dy > 1) return false;
  if (dx + dy === 0) return false;
  if (dx === 1 && dy === 1) return (ax + ay) % 2 === 0;
  return true;
}
function midCell(a: number, b: number): number {
  const [ax, ay] = xy(a);
  const [bx, by] = xy(b);
  return at((ax + bx) / 2, (ay + by) / 2);
}

export interface HuntMove { from: number; to: number }
/** All legal actions for the side to move (placement or moves, jumps included). */
export function legalHuntMoves(s: HuntState): HuntMove[] {
  const out: HuntMove[] = [];
  if (s.turn === 1 && s.phase === 'place') {
    for (let i = 0; i < 25; i++) if (s.board[i] === '') out.push({ from: -1, to: i });
    return out;
  }
  const me = s.turn === 0 ? 'T' : 'G';
  if (s.turn === 0 && s.chain >= 0) {
    for (const m of tigerJumps(s, s.chain)) out.push({ from: s.chain, to: m });
    return out;
  }
  for (let i = 0; i < 25; i++) {
    if (s.board[i] !== me) continue;
    if (s.turn === 0) {
      for (const m of tigerJumps(s, i)) out.push({ from: i, to: m });
      if (s.chain < 0) {
        for (let j = 0; j < 25; j++) {
          if (s.board[j] === '' && linked(i, j)) out.push({ from: i, to: j });
        }
      }
    } else {
      for (let j = 0; j < 25; j++) {
        if (s.board[j] === '' && linked(i, j)) out.push({ from: i, to: j });
      }
    }
  }
  return out;
}

function tigerJumps(s: HuntState, from: number): number[] {
  const out: number[] = [];
  const [fx, fy] = xy(from);
  for (let dx = -1; dx <= 1; dx++) {
    for (let dy = -1; dy <= 1; dy++) {
      if (dx === 0 && dy === 0) continue;
      const mx = fx + dx, my = fy + dy;
      const lx = fx + 2 * dx, ly = fy + 2 * dy;
      const mid = at(mx, my), land = at(lx, ly);
      if (mid < 0 || land < 0) continue;
      if (s.board[mid] !== 'G' || s.board[land] !== '') continue;
      if (!linked(from, mid) || !linked(mid, land)) continue;
      out.push(land);
    }
  }
  return out;
}

function tigersTrapped(s: HuntState): boolean {
  for (let i = 0; i < 25; i++) {
    if (s.board[i] !== 'T') continue;
    for (let j = 0; j < 25; j++) {
      if (s.board[j] === '' && linked(i, j)) return false;
    }
    if (tigerJumps(s, i).length > 0) return false;
  }
  return true;
}

function doHuntMove(s: HuntState, ctx: Ctx, from: number, to: number): void {
  const id = s.order[s.turn] as string;
  if (from === -1) {
    s.board[to] = 'G';
    s.toPlace -= 1;
    s.placed += 1;
    s.moves += 1;
    s.last = { from, to };
    ctx.emit({ e: 'fx', name: 'step', id, n: to });
    if (s.toPlace <= 0) { s.phase = 'move'; s.placed = 0; }
    else if (s.placed < 2) { s.tTurn = ctx.t; return; } // second goat still to come
    s.placed = 0;
  } else {
    const piece = s.board[from] as string;
    s.board[from] = '';
    s.board[to] = piece;
    s.moves += 1;
    s.last = { from, to };
    if (s.turn === 0) {
      const [fx, fy] = xy(from);
      const [tx, ty] = xy(to);
      const jumped = Math.max(Math.abs(fx - tx), Math.abs(fy - ty)) === 2;
      const mid = jumped ? midCell(from, to) : -1;
      if (jumped && mid >= 0 && (s.board[mid] as string) === 'G') {
        s.board[mid] = '';
        s.captured += 1;
        ctx.emit({ e: 'fx', name: 'capture', id, n: s.captured, text: 'Dharo!' });
        if (s.captured >= CAPTURE_GOAL) {
          s.over = true; s.win = [s.order[0]];
          ctx.emit({ e: 'over' });
          return;
        }
        if (tigerJumps(s, to).length > 0) {
          s.chain = to; // the same tiger must keep jumping
          s.tTurn = ctx.t;
          return;
        }
      } else {
        ctx.emit({ e: 'fx', name: 'step', id, n: to });
      }
    } else {
      ctx.emit({ e: 'fx', name: 'step', id, n: to });
    }
  }
  s.chain = -1;
  if (!s.over && s.phase === 'move' && s.turn === 1 && tigersTrapped(s)) {
    s.over = true; s.win = [s.order[1]];
    ctx.emit({ e: 'fx', name: 'trap', id: s.order[1], text: 'Atka!' });
    ctx.emit({ e: 'over' });
    return;
  }
  if (!s.over) {
    s.turn = (1 - s.turn) as 0 | 1;
    s.tTurn = ctx.t;
  }
}

// Simple but decent computer: tigers take jumps and stalk the nearest goat,
// goats surround tigers and never gift a jump when they can help it.
function chooseHunt(s: HuntState, rng: () => number): HuntMove | null {
  const moves = legalHuntMoves(s);
  if (moves.length === 0) return null;
  if (rng() < 0.18) return moves[Math.floor(rng() * moves.length)] as HuntMove;
  if (s.turn === 0) {
    const jumps = moves.filter((m) => {
      const [fx, fy] = xy(m.from);
      const [tx, ty] = xy(m.to);
      return Math.max(Math.abs(fx - tx), Math.abs(fy - ty)) === 2;
    });
    if (jumps.length > 0 && rng() > 0.1) return jumps[Math.floor(rng() * jumps.length)] as HuntMove;
    let best = moves[0] as HuntMove, bestV = -Infinity;
    for (const m of moves) {
      const [tx, ty] = xy(m.to);
      let near = Infinity;
      for (let i = 0; i < 25; i++) {
        if (s.board[i] !== 'G') continue;
        const [gx, gy] = xy(i);
        near = Math.min(near, Math.abs(tx - gx) + Math.abs(ty - gy));
      }
      const v = -near + rng() * 0.5;
      if (v > bestV) { bestV = v; best = m; }
    }
    return best;
  }
  let best = moves[0] as HuntMove, bestV = -Infinity;
  for (const m of moves) {
    let v = rng() * 0.6;
    if (m.from === -1) {
      // Development, not blockade: plug the landing of a waiting jump, keep
      // your distance otherwise, and never sit down in a jump lane.
      const [px, py] = xy(m.to);
      let plug = 0, gift = 0, near = 8;
      for (let i = 0; i < 25; i++) {
        if (s.board[i] !== 'T') continue;
        const [tx, ty] = xy(i);
        near = Math.min(near, Math.max(Math.abs(tx - px), Math.abs(ty - py)));
        for (const land of tigerJumps(s, i)) {
          if (land === m.to) plug += 1;
        }
        const dx = px - tx, dy = py - ty;
        if (Math.abs(dx) > 1 || Math.abs(dy) > 1 || (dx === 0 && dy === 0)) continue;
        if (!linked(i, m.to)) continue;
        const land = at(px + dx, py + dy);
        if (land >= 0 && s.board[land] === '' && linked(m.to, land)) gift += 1;
      }
      v += plug * 4 - gift * 6 + near * 0.4 + (2 - Math.abs(px - 2) - Math.abs(py - 2)) * 0.1;
    } else {
      // Press towards the nearest tiger, deny jumps, shrink tiger mobility.
      const [mx, my] = xy(m.to);
      let near = Infinity;
      for (let i = 0; i < 25; i++) {
        if (s.board[i] !== 'T') continue;
        const [tx, ty] = xy(i);
        near = Math.min(near, Math.abs(tx - mx) + Math.abs(ty - my));
      }
      v += -near * 0.7;
      if (giftedJump(s, m)) v -= 8;
      v += (tigerJumpsAfter(s, null) - tigerJumpsAfter(s, m)) * 1.5;
    }
    if (v > bestV) { bestV = v; best = m; }
  }
  return best;
}

// How many capture jumps the tigers would have after the goat move m
// (null = right now). Goats that deny jumps climb out of reach.
function tigerJumpsAfter(s: HuntState, m: HuntMove | null): number {
  const board = m ? [...s.board] : s.board;
  if (m) { board[m.from] = ''; board[m.to] = 'G'; }
  const probe: HuntState = { ...s, board };
  let n = 0;
  for (let i = 0; i < 25; i++) {
    if (board[i] !== 'T') continue;
    n += tigerJumps(probe, i).length;
  }
  return n;
}

// Would this goat move land where a tiger can jump over it next turn?
function giftedJump(s: HuntState, m: HuntMove): boolean {
  const [mx, my] = xy(m.to);
  for (let dx = -1; dx <= 1; dx++) {
    for (let dy = -1; dy <= 1; dy++) {
      if (dx === 0 && dy === 0) continue;
      const t = at(mx - dx, my - dy), land = at(mx + dx, my + dy);
      if (t < 0 || land < 0) continue;
      if (s.board[t] !== 'T' || s.board[land] !== '') continue;
      if (linked(t, m.to) && linked(m.to, land)) return true;
    }
  }
  return false;
}

export const engine: Engine<HuntState> = {
  id: 'hunt',
  start(ctx: Ctx): HuntState {
    const order = [ctx.ids[0] ?? 'p1', ctx.ids[1] ?? 'p2'] as [string, string];
    const board = Array.from({ length: 25 }, () => '');
    board[0] = 'T'; board[24] = 'T';
    ctx.move(order[0], 0, -5.4);
    ctx.move(order[1], 0, 5.4);
    return {
      order, board, phase: 'place', toPlace: GOATS, turn: 1, placed: 0,
      chain: -1, captured: 0, auto: [], tTurn: 0, moves: 0, over: false, win: null, last: null,
    };
  },
  step(s: HuntState, ctx: Ctx): string[] | null {
    if (s.over) return s.win;
    if (ctx.t >= ctx.def.secs || s.moves > 300) {
      if (!s.over) {
        s.over = true;
        s.win = [s.order[s.captured >= 5 ? 0 : 1] as string];
      }
      return s.win;
    }
    const moves = legalHuntMoves(s);
    if (moves.length === 0) {
      // The side to move is stuck: tigers stuck means the trap worked.
      if (!s.over) {
        s.over = true;
        s.win = [s.order[s.turn === 0 ? 1 : 0] as string];
        ctx.emit({ e: 'over' });
      }
      return s.win;
    }
    const id = s.order[s.turn] as string;
    const isBot = id.startsWith('b') || s.auto.includes(id);
    if (ctx.t - s.tTurn >= (isBot ? 0.9 : TURN_SECS)) {
      const m = chooseHunt(s, ctx.rng);
      if (m) doHuntMove(s, ctx, m.from, m.to);
      else { s.over = true; s.win = [s.order[(1 - s.turn) as 0 | 1] as string]; }
    }
    if (s.over) return s.win;
    return null;
  },
  act(s: HuntState, id: string, a: Act, ctx: Ctx): void {
    if (s.over || id !== s.order[s.turn]) return;
    const moves = legalHuntMoves(s);
    if (a.a === 'place') {
      if (s.turn !== 1 || s.phase !== 'place') return;
      const to = num(a.n);
      if (to === null || !Number.isInteger(to)) return;
      if (!moves.some((m) => m.from === -1 && m.to === to)) return;
      doHuntMove(s, ctx, -1, to);
      return;
    }
    if (a.a === 'move') {
      if (s.phase !== 'move' && !(s.turn === 0)) return;
      if (s.turn === 1 && s.phase === 'place') return;
      const from = num(a.n), to = num(a.m);
      if (from === null || to === null || !Number.isInteger(from) || !Number.isInteger(to)) return;
      if (!moves.some((m) => m.from === from && m.to === to)) return;
      doHuntMove(s, ctx, from, to);
      return;
    }
  },
  leave(s: HuntState, id: string, _ctx: Ctx): void {
    if ((s.order as string[]).includes(id) && !s.auto.includes(id)) s.auto.push(id);
  },
  bots(s: HuntState, ids: string[], ctx: Ctx): void {
    if (s.over) return;
    const id = s.order[s.turn] as string;
    if (!ids.includes(id)) return;
    if (ctx.t - s.tTurn < 0.9) return;
    const m = chooseHunt(s, ctx.rng);
    if (m) doHuntMove(s, ctx, m.from, m.to);
  },
  canMove(_s: HuntState, _id: string): boolean {
    return false;
  },
  maxSpeed(_s: HuntState, _id: string): number {
    return 0;
  },
  view(s: HuntState, _def: GameDef): Partial<GameView> {
    const goats = s.board.filter((c) => c === 'G').length;
    return {
      turn: s.order[s.turn] ?? null,
      data: {
        order: [...s.order],
        board: [...s.board],
        phase: s.phase,
        toPlace: s.toPlace,
        chain: s.chain,
        captured: s.captured,
        legal: legalHuntMoves(s),
        last: s.last ? { ...s.last } : null,
        auto: [...s.auto],
      },
      score: { [s.order[0]]: s.captured, [s.order[1]]: goats + s.toPlace },
    };
  },
};
