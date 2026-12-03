// Rules tests for the senet track in the race engine. Seeded; no clock, no IO.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sim } from './testkit.ts';
import { engine, SENET_LAST, SENET_REBIRTH, SENET_REST, SENET_WATER, type RaceState } from './race.ts';
import type { GameDef } from './types.ts';

function def(secs = 600): GameDef {
  return {
    id: 'senet', engine: 'race', name: 'Senet', blurb: 'race', how: ['a', 'b', 'c'],
    opts: { track: 'senet', tokens: 5 },
    seats: [2, 2], fill: 2, secs, board: true,
  };
}

function rig(s: RaceState, d: number): void {
  s.die = d;
}

test('senet: five pieces start off board, sticks throw 1-5', () => {
  const o = sim(engine, def(), ['h', 'b1'], 3);
  const s = o.s as RaceState;
  assert.equal(s.track, 'senet');
  assert.deepEqual(s.tokens[0], [0, 0, 0, 0, 0]);
  rig(s, 5);
  o.act('h', { a: 'move', n: 2 });
  assert.equal((s.tokens[0] as number[])[2], 5);
  // Rolls stay inside the sticks.
  for (let i = 0; i < 30; i++) {
    const r = sim(engine, def(), ['h', 'b1'], 100 + i);
    (r.s as RaceState).die = 0;
    r.act('h', { a: 'roll' });
    const d = (r.s as RaceState).die;
    assert.ok(d >= 1 && d <= 5, `sticks threw ${d}`);
  }
});

test('senet: the waters send you back to the rebirth house', () => {
  const o = sim(engine, def(), ['h', 'b1'], 3);
  const s = o.s as RaceState;
  (s.tokens[0] as number[])[0] = SENET_WATER - 2;
  s.turn = 0;
  rig(s, 2);
  o.act('h', { a: 'move', n: 0 });
  assert.equal((s.tokens[0] as number[])[0], SENET_REBIRTH);
  assert.equal(s.last?.word, 'waters');
});

test('senet: a lone rival swaps, two rivals block, rest is safe', () => {
  const o = sim(engine, def(), ['h', 'b1'], 3);
  const s = o.s as RaceState;
  // Lone rival on 10: landing swaps it back to our square.
  (s.tokens[0] as number[])[0] = 8;
  (s.tokens[1] as number[])[0] = 10;
  s.turn = 0;
  rig(s, 2);
  o.act('h', { a: 'move', n: 0 });
  assert.equal((s.tokens[0] as number[])[0], 10);
  assert.equal((s.tokens[1] as number[])[0], 8);
  assert.equal(s.last?.word, 'swap');
  // Two rivals on 12 block the move.
  (s.tokens[0] as number[])[0] = 10;
  (s.tokens[1] as number[])[0] = 12;
  (s.tokens[1] as number[])[1] = 12;
  s.turn = 0;
  rig(s, 2);
  const before = JSON.stringify(s.tokens);
  o.act('h', { a: 'move', n: 0 });
  assert.equal(JSON.stringify(s.tokens), before, 'blocked move is rejected');
  // Rest is safe: no swap, pieces stack.
  (s.tokens[0] as number[])[0] = SENET_REST - 1;
  (s.tokens[1] as number[])[0] = SENET_REST;
  (s.tokens[1] as number[])[1] = 4;
  s.turn = 0;
  rig(s, 1);
  o.act('h', { a: 'move', n: 0 });
  assert.equal((s.tokens[0] as number[])[0], SENET_REST);
  assert.equal((s.tokens[1] as number[])[0], SENET_REST, 'rival stays on the rest house');
});

test('senet: exact throw bears off, overshoot stays', () => {
  const o = sim(engine, def(), ['h', 'b1'], 3);
  const s = o.s as RaceState;
  (s.tokens[0] as number[])[0] = SENET_LAST - 1;
  s.turn = 0;
  rig(s, 2);
  o.act('h', { a: 'move', n: 0 });
  assert.equal((s.tokens[0] as number[])[0], SENET_LAST - 1, 'overshoot is illegal');
  rig(s, 1);
  o.act('h', { a: 'move', n: 0 });
  assert.equal((s.tokens[0] as number[])[0], SENET_LAST + 1);
});

test('senet: bearing all five off wins the round', () => {
  const o = sim(engine, def(), ['h', 'b1'], 3);
  const s = o.s as RaceState;
  const t = s.tokens[0] as number[];
  t[0] = SENET_LAST + 1; t[1] = SENET_LAST + 1; t[2] = SENET_LAST + 1; t[3] = SENET_LAST + 1;
  t[4] = SENET_LAST - 1;
  s.turn = 0;
  rig(s, 1);
  o.act('h', { a: 'move', n: 4 });
  assert.equal(s.over, true);
  assert.deepEqual(s.win, ['h']);
});

test('senet: illegal acts are rejected silently', () => {
  const o = sim(engine, def(), ['h', 'b1'], 3);
  const s = o.s as RaceState;
  const before = JSON.stringify(s.tokens);
  o.act('b1', { a: 'roll' });
  o.act('h', { a: 'move', n: 0 });
  o.act('h', { a: 'dance' });
  s.die = 3;
  o.act('h', { a: 'move', n: 99 });
  o.act('h', { a: 'move', n: -1 });
  assert.equal(JSON.stringify(s.tokens), before);
});

test('senet: leave keeps the round going, all-computer rounds finish', () => {
  const o = sim(engine, def(120), ['h', 'b1', 'b2'], 8);
  engine.leave(o.s, 'b1', o.ctx);
  assert.ok((o.s as RaceState).auto.includes('b1'));
  o.tick(200);
  assert.ok(o.winners !== undefined);
  const full = sim(engine, def(600), ['b1', 'b2'], 11);
  let n = 0;
  while (!full.winners && n++ < 6000) full.tick(10);
  assert.ok(full.winners, 'two-computer senet finishes');
  assert.ok(full.winners.length >= 1);
});

test('senet: 5-seed fuzz of random acts never throws and stays finite', () => {
  for (let seed = 1; seed <= 5; seed++) {
    const o = sim(engine, def(120), ['h', 'b1'], seed);
    let r = seed * 7919 + 13;
    const next = (): number => { r = (r * 1103515245 + 12345) & 0x7fffffff; return r / 0x7fffffff; };
    for (let i = 0; i < 400 && !o.winners; i++) {
      const id = ['h', 'b1', 'zzz'][Math.floor(next() * 3)] as string;
      const k = next();
      if (k < 0.4) o.act(id, { a: 'roll' });
      else if (k < 0.8) o.act(id, { a: 'move', n: Math.floor(next() * 6) - 1 });
      else o.act(id, { a: 'zzz', n: NaN });
      o.tick(3);
    }
    for (const row of (o.s as RaceState).tokens) {
      for (const p of row) assert.ok(Number.isFinite(p));
    }
  }
});

test('senet: computer vs scripted-human balance stays 30-70%', () => {
  let computerWins = 0;
  const rounds = 30;
  for (let r = 0; r < rounds; r++) {
    let rs = 4241 + r * 97;
    const R = (): number => { rs = (rs * 1103515245 + 12345) & 0x7fffffff; return rs / 0x7fffffff; };
    const o = sim(engine, def(240), ['h', 'b1'], 100 + r);
    let n = 0;
    while (!o.winners && n++ < 2400) {
      const s = o.s as RaceState;
      if (s.order[s.turn] === 'h' && !s.over) {
        if (s.die === 0) o.act('h', { a: 'roll' });
        else {
          const mine = s.tokens[s.turn] as number[];
          const legal: number[] = [];
          for (let i = 0; i < mine.length; i++) {
            const p = mine[i] as number;
            if (p === SENET_LAST + 1) continue;
            const dest = (p <= 0 ? 0 : p) + s.die;
            if (dest > SENET_LAST) continue;
            legal.push(i);
          }
          let bi = legal[0] as number;
          if (R() < 0.25) bi = legal[Math.floor(R() * legal.length)] as number;
          else {
            let bv = -Infinity;
            for (const i of legal) {
              const p = mine[i] as number;
              const dest = (p <= 0 ? 0 : p) + s.die;
              let v = dest * 0.6;
              if (dest === SENET_LAST) v += 60;
              if (dest === SENET_REST) v += 15;
              if (dest === SENET_WATER) v -= 25;
              if (v > bv) { bv = v; bi = i; }
            }
          }
          o.act('h', { a: 'move', n: bi });
        }
      }
      o.tick(2);
    }
    assert.ok(o.winners, `round ${r} finished`);
    if ((o.winners as string[]).some((w) => w.startsWith('b'))) computerWins += 1;
  }
  const share = computerWins / rounds;
  assert.ok(share >= 0.3 && share <= 0.7, `computer share ${share}`);
});
