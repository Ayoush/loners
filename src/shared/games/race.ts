// Race board games: ludo, feixingqi and snakes & ladders, picked by def.opts.track.
// One Engine; progress is per-seat so it survives JSON. Dice come from ctx.rng only.
import type { Act, GameView } from '../protocol.ts';
import type { Ctx, Engine, GameDef } from './types.ts';

export type Track = 'ludo' | 'feixing' | 'snakes' | 'senet';

/** Senet specials: rest is safe, the waters send you back to the rebirth house. */
export const SENET_REST = 26;
export const SENET_WATER = 27;
export const SENET_REBIRTH = 15;
export const SENET_LAST = 30;

export interface RaceState {
  track: Track;
  order: string[];
  tokens: number[][]; // ludo/feixing: -1 yard, 0..50 track, 51..56 home run, 57 done; snakes: 0 off, 1..100
  turn: number;
  die: number; // 0 = must roll
  sixes: number;
  auto: string[]; // left players, auto-played
  tTurn: number; // ctx.t of the last roll or turn start
  moves: number;
  over: boolean;
  win: string[] | null;
  last: { from: number; to: number; die: number; word: string } | null;
}

const STARTS = [0, 13, 26, 39];
const SAFE = new Set([0, 8, 13, 21, 26, 34, 39, 47]);
export const TURN_SECS = 15;

export const LADDERS: { from: number; to: number; word: string }[] = [
  { from: 3, to: 22, word: 'Kindness' }, { from: 5, to: 8, word: 'Service' },
  { from: 11, to: 26, word: 'Truth' }, { from: 20, to: 29, word: 'Humility' },
  { from: 21, to: 42, word: 'Charity' }, { from: 27, to: 56, word: 'Devotion' },
  { from: 36, to: 44, word: 'Patience' }, { from: 51, to: 67, word: 'Courage' },
  { from: 71, to: 92, word: 'Wisdom' }, { from: 80, to: 99, word: 'Joy' },
];
export const SNAKES: { from: number; to: number; word: string }[] = [
  { from: 17, to: 4, word: 'Anger' }, { from: 19, to: 7, word: 'Greed' },
  { from: 54, to: 34, word: 'Laziness' }, { from: 62, to: 18, word: 'Lies' },
  { from: 87, to: 24, word: 'Envy' }, { from: 93, to: 73, word: 'Pride' },
  { from: 95, to: 75, word: 'Fear' }, { from: 98, to: 79, word: 'Cruelty' },
];
const LADDER_TO = new Map(LADDERS.map((l) => [l.from, l] as const));
const SNAKE_TO = new Map(SNAKES.map((s) => [s.from, s] as const));

function trackOf(def: GameDef): Track {
  const t = def.opts.track;
  return t === 'feixing' || t === 'snakes' || t === 'senet' ? t : 'ludo';
}
function quotaOf(def: GameDef, track: Track): number {
  if (track === 'snakes') return 1;
  if (track === 'senet') return typeof def.opts.tokens === 'number' && def.opts.tokens >= 2 ? Math.min(5, Math.floor(def.opts.tokens)) : 5;
  // Two tokens a side keeps a round inside eight to ten minutes; four is opt-in.
  return def.opts.tokens === 4 ? 4 : 2;
}
function absOf(seat: number, p: number): number {
  return ((STARTS[seat % 4] ?? 0) + p) % 52;
}
function num(n: unknown): number | null {
  return typeof n === 'number' && Number.isFinite(n) ? n : null;
}

/** Token indices this seat may move with the current die. all = every seat's tokens, for senet blocks. */
export function legalRaceMoves(track: Track, seat: number, mine: number[], die: number, all?: number[][]): number[] {
  if (die <= 0) return [];
  if (track === 'snakes') return mine[0] === 100 ? [] : [0];
  if (track === 'senet') {
    const out: number[] = [];
    for (let i = 0; i < mine.length; i++) {
      const p = mine[i] as number;
      if (p === SENET_LAST + 1) continue;
      const dest = (p <= 0 ? 0 : p) + die > SENET_LAST ? -1 : (p <= 0 ? die : p + die);
      if (dest < 0) continue; // past the last house: exact throw needed
      if (dest === SENET_REST || dest === SENET_LAST) { out.push(i); continue; }
      if (all && senetRivals(all, seat, dest) >= 2) continue; // two rivals block the house
      out.push(i);
    }
    return out;
  }
  const out: number[] = [];
  for (let i = 0; i < mine.length; i++) {
    const p = mine[i] as number;
    if (p === 57) continue;
    if (p === -1) {
      if (track === 'ludo' ? die === 6 : die === 5 || die === 6) out.push(i);
    } else if (p + die <= 57) out.push(i);
  }
  return out;
}

/** Rival pieces sitting on a senet house. */
function senetRivals(all: number[][], seat: number, dest: number): number {
  let n = 0;
  for (let q = 0; q < all.length; q++) {
    if (q === seat) continue;
    for (const p of all[q] ?? []) if (p === dest) n++;
  }
  return n;
}

/** The lone rival piece on a senet house: landing swaps places with it. */
function senetLone(all: number[][], seat: number, dest: number): { seat: number; tok: number } | null {
  let found: { seat: number; tok: number } | null = null;
  let rivals = 0;
  for (let q = 0; q < all.length; q++) {
    if (q === seat) continue;
    const arr = all[q] ?? [];
    for (let i = 0; i < arr.length; i++) {
      if (arr[i] === dest) { rivals++; found = { seat: q, tok: i }; }
    }
  }
  return rivals === 1 ? found : null;
}

function progress(s: RaceState, seat: number): number {
  let v = 0;
  for (const p of s.tokens[seat] ?? []) {
    v += s.track === 'senet' ? (p === SENET_LAST + 1 ? 60 : Math.max(0, p)) : p >= 57 ? 60 : Math.max(0, p);
  }
  return v;
}

function advance(s: RaceState): void {
  s.turn = (s.turn + 1) % Math.max(1, s.order.length);
  s.die = 0; s.sixes = 0;
}

function emitFx(ctx: Ctx, name: string, id: string, n?: number, text?: string): void {
  ctx.emit({ e: 'fx', name, id, n, text });
}

// Senet: off-board pieces enter on the throw; the waters send you back to
// the rebirth house; a lone rival swaps places; rest and last are safe.
function applySenet(s: RaceState, ctx: Ctx, seat: number, tok: number): boolean {
  const id = s.order[seat] as string;
  const mine = s.tokens[seat] as number[];
  const from = mine[tok] as number;
  const die = s.die;
  let dest = (from <= 0 ? 0 : from) + die;
  if (dest > SENET_LAST || dest < 1) return false;
  let word = '';
  if (dest === SENET_WATER) { dest = SENET_REBIRTH; word = 'waters'; }
  if (dest === SENET_LAST) {
    mine[tok] = SENET_LAST + 1;
    s.moves += 1;
    s.last = { from, to: SENET_LAST + 1, die, word: 'off' };
    emitFx(ctx, 'home', id, tok);
  } else {
    const lone = dest === SENET_REST ? null : senetLone(s.tokens, seat, dest);
    if (lone) {
      (s.tokens[lone.seat] as number[])[lone.tok] = from <= 0 ? 0 : from;
      word = 'swap';
    }
    mine[tok] = dest;
    s.moves += 1;
    s.last = { from, to: dest, die, word };
    if (word === 'waters') emitFx(ctx, 'waters', id, dest);
    else if (word === 'swap') emitFx(ctx, 'capture', id, tok, 'Badal!');
    else if (dest === SENET_REST) emitFx(ctx, 'rest', id, dest);
    else ctx.emit({ e: 'fx', name: 'step', id, n: dest });
  }
  if (mine.every((p) => p === SENET_LAST + 1)) {
    s.over = true; s.win = [id];
    ctx.emit({ e: 'over' });
  }
  return false;
}

// Applies a chosen move; sets s.last for the client. Returns true when the seat keeps the turn.
function applyMove(s: RaceState, ctx: Ctx, seat: number, tok: number): boolean {
  const id = s.order[seat] as string;
  const mine = s.tokens[seat] as number[];
  const die = s.die;
  if (s.track === 'snakes') {
    const from = mine[0] as number;
    let to = from === 0 ? die : from + die;
    let word = '';
    if (from > 0 && to > 100) {
      s.last = { from, to: from, die, word: '' };
      emitFx(ctx, 'bounce', id, die);
      return false;
    }
    if (to > 100) to = 100;
    const lad = LADDER_TO.get(to);
    const snk = !lad ? SNAKE_TO.get(to) : undefined;
    if (lad) { to = lad.to; word = lad.word; }
    else if (snk) { to = snk.to; word = snk.word; }
    mine[0] = to;
    s.moves += 1;
    s.last = { from, to, die, word };
    if (word) emitFx(ctx, lad ? 'ladder' : 'snake', id, to, word);
    else ctx.emit({ e: 'fx', name: 'step', id, n: to });
    if (to === 100) {
      s.over = true; s.win = [id];
      ctx.emit({ e: 'over' });
    }
    return false;
  }
  const from = mine[tok] as number;
  if (s.track === 'senet') return applySenet(s, ctx, seat, tok);
  let to = from === -1 ? 0 : from + die;
  let captured = false;
  let extra = die === 6;
  if (s.track === 'feixing') {
    if (from === -1) to = 0;
    else if (to === 18) { to = 30; emitFx(ctx, 'flight', id, to); } // shortcut flight of 12
    else if (to <= 50 && to % 4 === 0) { to = Math.min(50, to + 4); emitFx(ctx, 'jump', id, to); } // own-colour jump
  }
  mine[tok] = to;
  if (to <= 50) {
    const abs = absOf(seat, to);
    if (!SAFE.has(abs)) {
      for (let q = 0; q < s.order.length; q++) {
        if (q === seat) continue;
        const theirs = s.tokens[q] as number[];
        for (let i = 0; i < theirs.length; i++) {
          const p = theirs[i] as number;
          if (p >= 0 && p <= 50 && absOf(q, p) === abs) {
            theirs[i] = -1;
            captured = true;
          }
        }
      }
    }
    if (captured) {
      extra = true;
      emitFx(ctx, 'capture', id, tok, s.track === 'feixing' ? 'Zhuiluo!' : 'Pakda!');
    }
  }
  if (to === 57) {
    extra = true;
    emitFx(ctx, 'home', id, tok);
  }
  s.moves += 1;
  s.last = { from, to, die, word: captured ? 'capture' : '' };
  if (!captured && to !== 57) ctx.emit({ e: 'fx', name: 'step', id, n: to });
  const done = mine.every((p) => p === 57);
  if (done) {
    s.over = true; s.win = [id];
    ctx.emit({ e: 'over' });
    return false;
  }
  return extra;
}

/** Throwing sticks: five white sticks, 1-5; a blank throw counts five. */
function rollDie(s: RaceState, rng: () => number): number {
  return 1 + Math.floor(rng() * (s.track === 'senet' ? 5 : 6));
}

function heuristic(s: RaceState, seat: number, moves: number[]): number {
  const mine = s.tokens[seat] as number[];
  if (moves.length === 1) return moves[0] as number;
  if (s.track === 'senet') {
    let best = moves[0] as number, bestScore = -Infinity;
    for (const tok of moves) {
      const p = mine[tok] as number;
      const dest = (p <= 0 ? 0 : p) + s.die;
      let v = dest * 0.6 + s.die;
      if (dest === SENET_LAST) v += 60;
      else if (dest === SENET_REST) v += 15;
      else if (dest === SENET_WATER) v -= 25;
      else if (senetLone(s.tokens, seat, dest)) v += 30;
      if (v > bestScore) { bestScore = v; best = tok; }
    }
    return best;
  }
  let best = moves[0] as number, bestScore = -Infinity;
  for (const tok of moves) {
    const p = mine[tok] as number;
    let v = 0;
    if (p === -1) v += 20;
    else {
      const to = p + s.die;
      v += to * 0.5;
      if (to === 57) v += 40;
      if (s.track === 'ludo' && to <= 50 && !SAFE.has(absOf(seat, to))) {
        for (let q = 0; q < s.order.length; q++) {
          if (q === seat) continue;
          for (const op of s.tokens[q] ?? []) {
            if (op >= 0 && op <= 50 && absOf(q, op) === absOf(seat, to)) v += 50;
          }
        }
      }
      if (s.track === 'ludo' && to <= 50 && SAFE.has(absOf(seat, to))) v += 10;
      if (s.track === 'feixing' && (to === 18 || (to <= 50 && to % 4 === 0))) v += 25;
    }
    if (v > bestScore) { bestScore = v; best = tok; }
  }
  return best;
}

/** One automatic action for the current seat: roll, move, or pass. */
function autoAct(s: RaceState, ctx: Ctx): void {
  const seat = s.turn;
  const id = s.order[seat] as string;
  if (s.track === 'snakes') {
    s.die = rollDie(s, ctx.rng);
    s.tTurn = ctx.t;
    applyMove(s, ctx, seat, 0);
    if (!s.over) advance(s);
    s.tTurn = ctx.t;
    return;
  }
  if (s.die === 0) {
    s.die = rollDie(s, ctx.rng);
    s.tTurn = ctx.t;
    if (s.die === 6) {
      emitFx(ctx, 'six', id, 6, s.track === 'feixing' ? 'Qifei!' : 'Chhakka!');
      if (s.track === 'ludo') {
        s.sixes += 1;
        if (s.sixes >= 3) { // three sixes in a row forfeits the turn
          emitFx(ctx, 'forfeit', id);
          advance(s);
          s.tTurn = ctx.t;
          return;
        }
      }
    }
    const moves = legalRaceMoves(s.track, seat, s.tokens[seat] as number[], s.die, s.tokens);
    if (moves.length === 0) {
      s.tTurn = ctx.t; // hold the rolled face so clients can show it, then pass
      return;
    }
    return;
  }
  const mine = s.tokens[seat] as number[];
  const moves = legalRaceMoves(s.track, seat, mine, s.die, s.tokens);
  if (moves.length === 0) return; // step() passes it after the 1.2s beat
  const pick = ctx.rng() < 0.25
    ? moves[Math.floor(ctx.rng() * moves.length)] as number
    : heuristic(s, seat, moves);
  const rolled = s.die;
  const keep = applyMove(s, ctx, seat, pick);
  if (!s.over) {
    if (rolled !== 6) s.sixes = 0;
    if (keep) s.die = 0;
    else advance(s);
    s.tTurn = ctx.t;
  }
}

function passTurn(s: RaceState, ctx: Ctx): void {
  advance(s);
  s.tTurn = ctx.t;
}

function leader(s: RaceState): string[] {
  let best = -1, win = '';
  for (let i = 0; i < s.order.length; i++) {
    const v = progress(s, i);
    if (v > best) { best = v; win = s.order[i] as string; }
  }
  return win ? [win] : [];
}

export const engine: Engine<RaceState> = {
  id: 'race',
  start(ctx: Ctx): RaceState {
    const track = trackOf(ctx.def);
    const quota = quotaOf(ctx.def, track);
    const order = ctx.ids.slice(0, 4);
    const tokens = order.map(() => track === 'snakes' || track === 'senet' ? Array.from({ length: quota }, () => 0) : Array.from({ length: quota }, () => -1));
    order.forEach((id, i) => {
      const a = (-Math.PI / 2 + (i * Math.PI * 2) / Math.max(1, order.length));
      ctx.move(id, Math.cos(a) * 5.4, Math.sin(a) * 5.4);
    });
    return { track, order, tokens, turn: 0, die: 0, sixes: 0, auto: [], tTurn: 0, moves: 0, over: false, win: null, last: null };
  },
  step(s: RaceState, ctx: Ctx): string[] | null {
    if (s.over) return s.win;
    if (s.order.length === 0) return [];
    if (ctx.t >= ctx.def.secs || s.moves > 500) {
      s.over = true; s.win = leader(s);
      return s.win;
    }
    const id = s.order[s.turn] as string;
    const isBot = id.startsWith('b') || s.auto.includes(id);
    if (s.die !== 0 && s.track !== 'snakes') {
      const moves = legalRaceMoves(s.track, s.turn, s.tokens[s.turn] as number[], s.die, s.tokens);
      if (moves.length === 0 && ctx.t - s.tTurn > 1.2) { passTurn(s, ctx); return null; }
    }
    const wait = isBot ? 0.9 : TURN_SECS;
    if (ctx.t - s.tTurn >= wait) autoAct(s, ctx);
    if (s.over) return s.win;
    return null;
  },
  act(s: RaceState, id: string, a: Act, ctx: Ctx): void {
    if (s.over) return;
    if (id !== s.order[s.turn]) return;
    if (s.track === 'snakes') {
      if (a.a !== 'roll') return; // roll moves the piece immediately
      if (s.die !== 0) return; // one roll per turn: no double rolls
      s.die = rollDie(s, ctx.rng);
      applyMove(s, ctx, s.turn, 0);
      if (!s.over) { advance(s); s.tTurn = ctx.t; }
      return;
    }
    if (a.a === 'roll') {
      if (s.die !== 0) return; // one cast per turn: no double rolls
      s.die = rollDie(s, ctx.rng);
      s.tTurn = ctx.t;
      if (s.die === 6) {
        emitFx(ctx, 'six', id, 6, s.track === 'feixing' ? 'Qifei!' : 'Chhakka!');
        if (s.track === 'ludo') {
          s.sixes += 1;
          if (s.sixes >= 3) {
            emitFx(ctx, 'forfeit', id);
            advance(s);
            s.tTurn = ctx.t;
            return;
          }
        }
      }
      const moves = legalRaceMoves(s.track, s.turn, s.tokens[s.turn] as number[], s.die, s.tokens);
      if (moves.length === 0) { s.tTurn = ctx.t; } // show the rolled face, then pass after the beat in step()
      return;
    }
    if (a.a === 'move') {
      if (s.die === 0) return;
      const tok = num(a.n);
      if (tok === null || !Number.isInteger(tok)) return;
      const moves = legalRaceMoves(s.track, s.turn, s.tokens[s.turn] as number[], s.die, s.tokens);
      if (!moves.includes(tok)) return;
      const keep = applyMove(s, ctx, s.turn, tok);
      if (!s.over) {
        if (s.die !== 6) s.sixes = 0;
        if (keep) s.die = 0;
        else advance(s);
        s.tTurn = ctx.t;
      }
      return;
    }
  },
  leave(s: RaceState, id: string, _ctx: Ctx): void {
    if (s.order.includes(id) && !s.auto.includes(id)) s.auto.push(id);
    if (s.order.length > 0 && s.order.every((o) => s.auto.includes(o))) {
      // Everyone left: the round still ends sanely on the next step, not here.
    }
  },
  bots(s: RaceState, ids: string[], ctx: Ctx): void {
    if (s.over || s.order.length === 0) return;
    const id = s.order[s.turn] as string;
    if (!ids.includes(id)) return;
    if (ctx.t - s.tTurn < 0.9) return;
    if (s.track === 'snakes') { autoAct(s, ctx); return; }
    if (s.die !== 0) {
      const moves = legalRaceMoves(s.track, s.turn, s.tokens[s.turn] as number[], s.die, s.tokens);
      if (moves.length === 0) return; // step() passes it after the 1.2s beat
      const pick = ctx.rng() < 0.25
        ? moves[Math.floor(ctx.rng() * moves.length)] as number
        : heuristic(s, s.turn, moves);
      const keep = applyMove(s, ctx, s.turn, pick);
      if (!s.over) {
        if (s.die !== 6) s.sixes = 0;
        if (keep) s.die = 0;
        else advance(s);
        s.tTurn = ctx.t;
      }
      return;
    }
    autoAct(s, ctx);
  },
  canMove(_s: RaceState, _id: string): boolean {
    return false;
  },
  maxSpeed(_s: RaceState, _id: string): number {
    return 0;
  },
  view(s: RaceState, _def: GameDef): Partial<GameView> {
    const score: Record<string, number> = {};
    s.order.forEach((id, i) => { score[id] = progress(s, i); });
    const cur = s.order[s.turn];
    const mine = s.order.length > 0 ? s.tokens[s.turn] as number[] : [];
    return {
      turn: cur ?? null,
      data: {
        track: s.track,
        order: [...s.order],
        tokens: Object.fromEntries(s.order.map((id, i) => [id, [...(s.tokens[i] as number[])]])),
        die: s.die,
        legal: s.die === 0 ? [] : legalRaceMoves(s.track, s.turn, mine, s.die, s.tokens),
        last: s.last ? { ...s.last } : null,
        auto: [...s.auto],
        snakes: SNAKES.map((x) => ({ ...x })),
        ladders: LADDERS.map((x) => ({ ...x })),
        senet: { rest: SENET_REST, water: SENET_WATER, rebirth: SENET_REBIRTH, last: SENET_LAST },
      },
      score,
    };
  },
};
