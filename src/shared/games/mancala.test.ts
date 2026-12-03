// Rules tests for the mancala engine (congklak, ayo, gebeta). Seeded rng everywhere.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sim } from './testkit.ts';
import { engine, type MancalaState } from './mancala.ts';
import type { GameDef } from './types.ts';

function def(rule: string, secs = 600): GameDef {
  const opts = rule === 'congklak'
    ? { rule, rows: 2, pits: 7, seeds: 7, stores: true }
    : { rule, rows: 2, pits: 6, seeds: 4, stores: false };
  return { id: rule, engine: 'mancala', name: rule, blurb: 'm', how: ['a', 'b', 'c'], opts, seats: [2, 2], fill: 2, secs };
}
function finiteWalk(v: unknown): void {
  if (typeof v === 'number') assert.ok(Number.isFinite(v), 'NaN/Inf in state');
  else if (Array.isArray(v)) v.forEach(finiteWalk);
  else if (v && typeof v === 'object') Object.values(v).forEach(finiteWalk);
}
function total(s: MancalaState): number {
  return s.board.reduce((a, x) => a + x, 0) + s.captured[0] + s.captured[1];
}

test('congklak: sowing into the store grants another turn', () => {
  const o = sim(engine, def('congklak'), ['h', 'b1'], 3);
  const s = o.s as MancalaState;
  assert.deepEqual(s.board.slice(0, 7), [7, 7, 7, 7, 7, 7, 7]);
  o.act('h', { a: 'sow', n: 0 }); // 7 seeds land on 1..7, last in the store
  assert.equal(s.board[7], 1);
  assert.equal(s.turn, 0); // again
  assert.equal(total(s), 98);
});

test('congklak: last seed in an own empty pit captures the opposite', () => {
  const o = sim(engine, def('congklak'), ['h', 'b1'], 3);
  const s = o.s as MancalaState;
  // Opposite of pit 2 is index 12; a stray foe seed at 8 keeps the game alive.
  s.board = [2, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 5, 0, 0, 0];
  o.act('h', { a: 'sow', n: 0 }); // drops on 1, 2; pit 2 was empty, opposite 12 holds 5
  assert.equal(s.board[7], 6);
  assert.equal(s.board[2], 0);
  assert.equal(s.board[12], 0);
  assert.equal(s.turn, 1);
});

test('congklak: a non-empty last pit relays the sow', () => {
  const o = sim(engine, def('congklak'), ['h', 'b1'], 3);
  const s = o.s as MancalaState;
  // Lands on pit 3 holding 2, so the sow relays; a foe seed at 8 keeps it alive.
  s.board = [3, 0, 0, 2, 1, 0, 0, 0, 1, 1, 0, 0, 0, 0, 0, 0];
  o.act('h', { a: 'sow', n: 0 });
  assert.ok(s.lastPath.length > 3); // kept going past the first three drops
  assert.equal(total(s), 8);
  assert.equal(s.over, false);
});

test('ayo: 2s and 3s on the far side are captured walking backwards', () => {
  const o = sim(engine, def('ayo'), ['h', 'b1'], 3);
  const s = o.s as MancalaState;
  // A spare foe seed at 7 keeps the take below the grand-slam line.
  s.board = [0, 0, 0, 0, 1, 1, 2, 1, 0, 0, 0, 0];
  o.act('h', { a: 'sow', n: 5 }); // last seed lands on 6, making 3
  assert.equal(s.captured[0], 3);
  assert.equal(s.board[6], 0);
  assert.equal(s.board[7], 1);
  assert.equal(s.turn, 1);
});

test('ayo: a starved opponent must be fed', () => {
  const o = sim(engine, def('ayo'), ['h', 'b1'], 3);
  const s = o.s as MancalaState;
  s.board = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0]; // foe side empty
  o.act('h', { a: 'sow', n: 0 }); // pit 0 cannot feed -> rejected
  assert.equal(s.board[0], 1);
  assert.equal(s.turn, 0);
  o.act('h', { a: 'sow', n: 5 }); // pit 5 feeds pit 6 -> allowed
  assert.equal(s.board[6], 1);
});

test('ayo: grand-slam captures nothing', () => {
  const o = sim(engine, def('ayo'), ['h', 'b1'], 3);
  const s = o.s as MancalaState;
  // Foe pits hold 2 each; sowing onto all of them would take everything.
  s.board = [0, 0, 0, 0, 0, 6, 2, 2, 2, 2, 2, 2];
  o.act('h', { a: 'sow', n: 5 });
  assert.equal(s.captured[0], 0);
});

test('gebeta: the last seed making exactly 4 captures the pit', () => {
  const o = sim(engine, def('gebeta'), ['h', 'b1'], 3);
  const s = o.s as MancalaState;
  // Stray seeds keep both sides alive so the round goes on.
  s.board = [1, 0, 1, 3, 0, 0, 2, 0, 0, 0, 0, 0];
  o.act('h', { a: 'sow', n: 2 }); // lands on pit 3, making exactly 4
  assert.equal(s.captured[0], 4);
  assert.equal(s.board[3], 0);
  assert.equal(s.turn, 1);
});

test('gebeta: a non-empty last pit relays', () => {
  const o = sim(engine, def('gebeta'), ['h', 'b1'], 3);
  const s = o.s as MancalaState;
  // Lands on pit 3 holding 1 (now 2, not 4), so the sow relays; foe seed at 6 keeps it alive.
  s.board = [3, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0];
  o.act('h', { a: 'sow', n: 0 });
  assert.ok(s.lastPath.length > 3);
  assert.equal(total(s), 5);
  assert.equal(s.over, false);
});

test('mancala: illegal acts are rejected silently', () => {
  for (const rule of ['congklak', 'ayo', 'gebeta']) {
    const o = sim(engine, def(rule), ['h', 'b1'], 3);
    const s = o.s as MancalaState;
    const before = JSON.stringify(s.board);
    o.act('b1', { a: 'sow', n: 0 }); // not your turn
    o.act('h', { a: 'sow', n: NaN });
    o.act('h', { a: 'sow', n: 99 });
    o.act('h', { a: 'roll' }); // unknown act
    o.act('h', { a: 'sow', n: rule === 'congklak' ? 8 : 6 }); // foe pit
    assert.equal(JSON.stringify(s.board), before);
    // Empty pits are illegal too.
    const empty = s.board.findIndex((v) => v === 0);
    if (empty >= 0) {
      const lo = rule === 'congklak' ? 0 : 0;
      void lo;
      if (empty < (rule === 'congklak' ? 7 : 6)) o.act('h', { a: 'sow', n: empty });
      assert.equal(JSON.stringify(s.board), before);
    }
    finiteWalk(s);
  }
});

test('mancala: leave mid-round for every role keeps the round going', () => {
  for (const rule of ['congklak', 'ayo', 'gebeta']) {
    for (const leaver of ['h', 'b1']) {
      const o = sim(engine, def(rule, 120), ['h', 'b1'], leaver === 'h' ? 7 : 8);
      engine.leave(o.s, leaver, o.ctx);
      assert.ok((o.s as MancalaState).auto.includes(leaver));
      o.tick(600);
      finiteWalk(o.s);
    }
  }
});

test('mancala: all-computer rounds finish with sane winners within secs', () => {
  for (const rule of ['congklak', 'ayo', 'gebeta']) {
    const o = sim(engine, def(rule, 600), ['b1', 'b2'], 11);
    let n = 0;
    while (!o.winners && n++ < 6050) o.tick(10);
    assert.ok(o.winners, `${rule} finished`);
    assert.ok(o.winners.length >= 1 && o.winners.length <= 2);
    for (const w of o.winners) assert.ok(['b1', 'b2'].includes(w));
    finiteWalk(o.s);
  }
});

test('mancala: 5 seeds fuzz of random acts never throws and stays finite', () => {
  for (let seed = 1; seed <= 5; seed++) {
    const rule = seed % 3 === 0 ? 'gebeta' : seed % 3 === 1 ? 'congklak' : 'ayo';
    const o = sim(engine, def(rule, 200), ['h', 'b1'], seed);
    let r = seed * 7919 + 13;
    const next = () => { r = (r * 1103515245 + 12345) & 0x7fffffff; return r / 0x7fffffff; };
    for (let i = 0; i < 500 && !o.winners; i++) {
      const id = ['h', 'b1', 'zzz'][Math.floor(next() * 3)] as string;
      const k = next();
      if (k < 0.6) o.act(id, { a: 'sow', n: Math.floor(next() * 18) - 1 });
      else o.act(id, { a: 'zzz', n: next() * 10 });
      o.tick(2);
      finiteWalk(o.s);
      const s = o.s as MancalaState;
      assert.ok(total(s) >= 0);
    }
  }
});

test('mancala: computer vs scripted-human balance stays 30-70%', () => {
  // A 1-ply capture-aware human against the 2-ply computer: close, shared wins.
  const P = 7;
  let rs = 0;
  const R = () => { rs = (rs * 1103515245 + 12345) & 0x7fffffff; return rs / 0x7fffffff; };
  const humanPick = (s: MancalaState): number => {
    const mine = s.turn === 0 ? P : 2 * P + 1;
    const foe = s.turn === 0 ? 2 * P + 1 : P;
    const lo = s.turn === 0 ? 0 : P + 1;
    const legal: number[] = [];
    for (let i = lo; i < lo + P; i++) if ((s.board[i] as number) > 0) legal.push(i);
    // Same 25% mistake rate as the computer: dice-level luck decides the rest.
    if (R() < 0.25) return legal[Math.floor(R() * legal.length)] as number;
    let bi = legal[0] as number, bv = -Infinity;
    for (const m of legal) {
      const b = [...s.board];
      let hand = b[m] as number;
      b[m] = 0;
      let pos = m;
      while (hand-- > 0) {
        pos = pos + 1 > 2 * P + 1 ? 0 : pos + 1;
        if (pos === foe) { hand++; continue; }
        b[pos] = (b[pos] as number) + 1;
      }
      let v = pos === mine ? 3 : 0;
      const own = s.turn === 0 ? pos < mine : pos > mine;
      if (pos !== mine && own && (b[pos] as number) === 1) {
        const opp = 2 * P - pos;
        v += (b[opp] as number) + 1;
      }
      if (v > bv) { bv = v; bi = m; }
    }
    return bi;
  };
  let computerWins = 0;
  const rounds = 20;
  for (let r = 0; r < rounds; r++) {
    rs = 9000 + r * 57;
    const o = sim(engine, def('congklak', 300), ['h', 'b1'], 50 + r);
    let n = 0;
    while (!o.winners && n++ < 3000) {
      const s = o.s as MancalaState;
      if (s.order[s.turn] === 'h' && !s.over) o.act('h', { a: 'sow', n: humanPick(s) });
      o.tick(2);
    }
    assert.ok(o.winners, `round ${r} finished`);
    if ((o.winners as string[]).includes('b1')) computerWins += 1;
  }
  const share = computerWins / rounds;
  assert.ok(share >= 0.3 && share <= 0.7, `computer share ${share}`);
});

test('mancala: an AFK turn auto-sows within the turn timer', () => {
  const o = sim(engine, def('ayo'), ['h', 'b1'], 3);
  const s = o.s as MancalaState;
  s.tTurn = 0;
  o.tick(160); // past the 15s human timer the server sows for them
  assert.ok(s.moves > 0);
  assert.equal(s.turn, 1);
});
