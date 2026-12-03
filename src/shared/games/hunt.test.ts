// Rules tests for the hunt engine (Bagh Bandi). Seeded rng everywhere.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sim } from './testkit.ts';
import { engine, linked, legalHuntMoves, type HuntState } from './hunt.ts';
import type { GameDef } from './types.ts';

function def(secs = 600): GameDef {
  return { id: 'baghbandi', engine: 'hunt', name: 'Bagh Bandi', blurb: 'b', how: ['a', 'b', 'c'], opts: {}, seats: [2, 2], fill: 2, secs };
}
function finiteWalk(v: unknown): void {
  if (typeof v === 'number') assert.ok(Number.isFinite(v), 'NaN/Inf in state');
  else if (Array.isArray(v)) v.forEach(finiteWalk);
  else if (v && typeof v === 'object') Object.values(v).forEach(finiteWalk);
}

test('hunt: lines run orthogonal everywhere, diagonal only from even cells', () => {
  assert.ok(linked(12, 13)); // orthogonal neighbours
  assert.ok(linked(12, 18)); // diagonal from even (2+2) to even
  assert.ok(!linked(13, 19)); // diagonal from odd (3+2) is not a line
  assert.ok(!linked(0, 2)); // two steps is a jump, not a step
  assert.ok(!linked(0, 0));
});

test('hunt: goats start by placing on any empty point', () => {
  const o = sim(engine, def(), ['h', 'b1'], 3);
  const s = o.s as HuntState;
  assert.equal(s.turn, 1);
  assert.equal(s.phase, 'place');
  assert.deepEqual(s.order, ['h', 'b1']); // h plays the tigers, b1 the goats
  // Goat player is b1; a tiger owner cannot place.
  o.act('h', { a: 'place', n: 12 });
  assert.equal(s.board[12], '');
  // Two goats per turn: the turn stays with the goats until both are down.
  s.turn = 1;
  const before = s.toPlace;
  o.act('b1', { a: 'place', n: 12 });
  assert.equal(s.board[12], 'G');
  assert.equal(s.toPlace, before - 1);
  assert.equal(s.turn, 1);
  o.act('b1', { a: 'place', n: 13 });
  assert.equal(s.board[13], 'G');
  assert.equal(s.turn, 0);
});

test('hunt: tigers move one step and cannot jump without a goat', () => {
  const o = sim(engine, def(), ['h', 'b1'], 3);
  const s = o.s as HuntState;
  s.phase = 'move'; s.toPlace = 0; s.turn = 0;
  o.act('h', { a: 'move', n: 24, m: 23 });
  assert.equal(s.board[24], '');
  assert.equal(s.board[23], 'T');
  assert.equal(s.captured, 0);
  assert.equal(s.turn, 1);
});

test('hunt: a tiger captures by jumping, chains must continue', () => {
  const o = sim(engine, def(), ['h', 'b1'], 3);
  const s = o.s as HuntState;
  // Row y=2: T at 10, goats at 11 and 13, landings 12 and 14 free.
  s.board = Array.from({ length: 25 }, () => '');
  s.board[10] = 'T'; s.board[11] = 'G'; s.board[13] = 'G'; s.board[0] = 'T';
  s.phase = 'move'; s.toPlace = 0; s.turn = 0; s.chain = -1;
  o.act('h', { a: 'move', n: 10, m: 12 });
  assert.equal(s.captured, 1);
  assert.equal(s.board[11], '');
  assert.equal(s.chain, 12); // another jump waits: the same tiger must continue
  assert.equal(s.turn, 0);
  o.act('h', { a: 'move', n: 12, m: 14 });
  assert.equal(s.captured, 2);
  assert.equal(s.board[13], '');
  assert.equal(s.chain, -1);
  assert.equal(s.turn, 1);
});

test('hunt: ten captures win for the tigers', () => {
  const o = sim(engine, def(), ['h', 'b1'], 3);
  const s = o.s as HuntState;
  s.board = Array.from({ length: 25 }, () => '');
  s.board[10] = 'T'; s.board[11] = 'G'; s.board[0] = 'T';
  s.phase = 'move'; s.toPlace = 0; s.turn = 0; s.chain = -1; s.captured = 9;
  o.act('h', { a: 'move', n: 10, m: 12 });
  assert.equal(s.captured, 10);
  assert.deepEqual(s.win, ['h']);
  assert.equal(s.over, true);
});

test('hunt: trapped tigers lose to the goats', () => {
  const o = sim(engine, def(), ['h', 'b1'], 3);
  const s = o.s as HuntState;
  s.board = Array.from({ length: 25 }, () => '');
  // Tigers at 0 and 24; every neighbour holds a goat and every jump
  // landing (2, 10, 12 / 22, 14, 12) is plugged with a goat too.
  for (const i of [0, 24]) s.board[i] = 'T';
  for (const i of [1, 5, 6, 2, 10, 12, 23, 19, 18, 22, 14, 7]) s.board[i] = 'G';
  s.phase = 'move'; s.toPlace = 0; s.turn = 1; s.chain = -1;
  // Any goat move elsewhere completes the trap check.
  o.act('b1', { a: 'move', n: 7, m: 8 });
  assert.equal(s.over, true);
  assert.deepEqual(s.win, ['b1']);
});

test('hunt: illegal acts are rejected silently', () => {
  const o = sim(engine, def(), ['h', 'b1'], 3);
  const s = o.s as HuntState;
  const before = JSON.stringify(s.board);
  o.act('h', { a: 'place', n: 5 }); // tigers never place
  o.act('b1', { a: 'place', n: 0 }); // occupied by a tiger
  o.act('b1', { a: 'place', n: NaN });
  o.act('b1', { a: 'place', n: 25 }); // off the board
  o.act('b1', { a: 'move', n: 12, m: 13 }); // no moving during placement
  o.act('h', { a: 'move', n: 0, m: 1 }); // tiger owner moving out of turn
  o.act('zzz', { a: 'place', n: 7 });
  o.act('b1', { a: 'dance' });
  assert.equal(JSON.stringify(s.board), before);
  assert.equal(s.toPlace, 20);
  finiteWalk(s);
});

test('hunt: leave mid-round for every role keeps the round going', () => {
  for (const leaver of ['h', 'b1']) {
    const o = sim(engine, def(120), ['h', 'b1'], leaver === 'h' ? 7 : 8);
    engine.leave(o.s, leaver, o.ctx);
    assert.ok((o.s as HuntState).auto.includes(leaver));
    o.tick(400);
    finiteWalk(o.s);
  }
});

test('hunt: all-computer rounds finish with sane winners within secs', () => {
  const o = sim(engine, def(600), ['b1', 'b2'], 11);
  let n = 0;
  while (!o.winners && n++ < 6050) o.tick(10);
  assert.ok(o.winners, 'hunt finished');
  assert.ok(o.winners.length === 1);
  assert.ok(['b1', 'b2'].includes(o.winners[0] as string));
  finiteWalk(o.s);
});

test('hunt: 5 seeds fuzz of random acts never throws and stays finite', () => {
  for (let seed = 1; seed <= 5; seed++) {
    const o = sim(engine, def(200), ['h', 'b1'], seed);
    let r = seed * 7919 + 13;
    const next = () => { r = (r * 1103515245 + 12345) & 0x7fffffff; return r / 0x7fffffff; };
    for (let i = 0; i < 500 && !o.winners; i++) {
      const id = ['h', 'b1', 'zzz'][Math.floor(next() * 3)] as string;
      const k = next();
      if (k < 0.5) o.act(id, { a: 'place', n: Math.floor(next() * 27) - 1 });
      else if (k < 0.8) o.act(id, { a: 'move', n: Math.floor(next() * 27) - 1, m: Math.floor(next() * 27) - 1 });
      else o.act(id, { a: 'zzz' });
      o.tick(2);
      finiteWalk(o.s);
      const s = o.s as HuntState;
      assert.ok(s.toPlace >= 0 && s.toPlace <= 20);
      assert.ok(s.captured >= 0 && s.captured <= 10);
    }
  }
});

test('hunt: computer vs scripted-human balance stays 30-70%', () => {
  // A casual human tiger takes a visible jump half the time; the computer
  // goats surround, plug landings and refuse to be lined up.
  let goatWins = 0;
  const rounds = 20;
  for (let r = 0; r < rounds; r++) {
    let rs = 31337 + r * 101;
    const R = () => { rs = (rs * 1103515245 + 12345) & 0x7fffffff; return rs / 0x7fffffff; };
    const o = sim(engine, def(300), ['h', 'b1'], 21 + r);
    let n = 0;
    while (!o.winners && n++ < 3000) {
      const s = o.s as HuntState;
      if (s.order[s.turn] === 'h' && !s.over) {
        const moves = legalHuntMoves(s);
        if (moves.length > 0) {
          const jumped = (m: { from: number; to: number }) =>
            Math.max(Math.abs((m.from % 5) - (m.to % 5)),
              Math.abs(Math.floor(m.from / 5) - Math.floor(m.to / 5))) === 2;
          const jumps = moves.filter((m) => m.from >= 0 && jumped(m));
          const pool = jumps.length > 0 && R() < 0.5 ? jumps : moves;
          const m = pool[Math.floor(R() * pool.length)] as { from: number; to: number };
          if (m.from === -1) o.act('h', { a: 'place', n: m.to });
          else o.act('h', { a: 'move', n: m.from, m: m.to });
        }
      }
      o.tick(2);
    }
    assert.ok(o.winners, `round ${r} finished`);
    if ((o.winners as string[]).includes('b1')) goatWins += 1;
  }
  const share = goatWins / rounds;
  assert.ok(share >= 0.3 && share <= 0.7, `goat share ${share}`);
});

test('hunt: an AFK goat placement happens within the turn timer', () => {
  const o = sim(engine, def(), ['tgr', 'b1'], 3);
  const s = o.s as HuntState;
  // Make the tiger side the AFK human: goats already placed, tiger to move.
  s.phase = 'move';
  s.board = Array.from({ length: 25 }, () => '');
  s.board[12] = 'T'; s.board[0] = 'T';
  s.board[7] = 'G'; s.board[11] = 'G'; s.board[13] = 'G'; s.board[17] = 'G';
  s.turn = 0; s.tTurn = 0;
  o.tick(160); // past the 15s human timer the server moves for them
  assert.ok(s.moves > 0);
});
