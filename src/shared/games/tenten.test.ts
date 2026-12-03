// Tenten engine rules, verified against the real simulation.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sim } from './testkit.ts';
import { engine, type TentenState } from './tenten.ts';
import type { GameDef } from './types.ts';

function def(secs = 90): GameDef {
  return {
    id: 'tenten', engine: 'tenten', name: 'Tenten', localName: 'Tenten',
    blurb: 'x', how: [], opts: {}, seats: [2, 8], fill: 4, secs,
  };
}

test('tenten: matching legs score the leader, splits score the follower', () => {
  const o = sim(engine, def(), ['h1', 'h2']);
  const s = o.s as TentenState;
  assert.deepEqual(s.pairs, [{ a: 'h1', b: 'h2' }]);
  o.act('h1', { a: 'leg', n: 0 });
  o.act('h2', { a: 'leg', n: 0 });
  o.tick(12); // past the 1.1 s beat: resolves
  assert.equal(s.scores.h1, 1);
  assert.equal(s.scores.h2 ?? 0, 0);
  o.act('h1', { a: 'leg', n: 0 });
  o.act('h2', { a: 'leg', n: 1 });
  o.tick(12);
  assert.equal(s.scores.h2, 1);
});

test('tenten: off-beat loses the point', () => {
  const o = sim(engine, def(), ['h1', 'h2']);
  const s = o.s as TentenState;
  o.act('h1', { a: 'leg', n: 1 });
  o.tick(12); // h2 never chose: h1 takes it
  assert.equal(s.scores.h1, 1);
  assert.equal(s.scores.h2 ?? 0, 0);
});

test('tenten: tempo rises and 10 points ends the tournament', () => {
  const o = sim(engine, def(600), ['h1', 'h2']);
  const s = o.s as TentenState;
  const i0 = s.interval;
  for (let b = 0; b < 4; b++) {
    o.act('h1', { a: 'leg', n: 0 });
    o.act('h2', { a: 'leg', n: 1 }); // follower scores every beat
    o.tick(12);
  }
  assert.ok(s.interval < i0, 'tempo rises');
  assert.equal(s.scores.h2, 4);
  for (let b = 0; b < 6; b++) {
    o.act('h1', { a: 'leg', n: 0 });
    o.act('h2', { a: 'leg', n: 1 });
    o.tick(12);
  }
  assert.ok(o.winners, 'tournament ends at 10');
  assert.deepEqual(o.winners, ['h2']);
});

test('tenten: illegal acts are rejected silently', () => {
  const o = sim(engine, def(), ['h1', 'h2']);
  const s = o.s as TentenState;
  const before = JSON.stringify([s.scores, s.choices]);
  o.act('h1', { a: 'dance' });
  o.act('h1', { a: 'leg', n: 5 });
  o.act('h1', { a: 'leg', n: NaN });
  o.act('ghost', { a: 'leg', n: 0 });
  assert.equal(JSON.stringify([s.scores, s.choices]), before);
  assert.equal(engine.canMove(s, 'h1'), false);
});

test('tenten: leave mid-round for every role', () => {
  // A follower leaves: the pair repacks.
  const o = sim(engine, def(), ['h1', 'h2', 'h3', 'h4']);
  const s = o.s as TentenState;
  assert.equal(s.pairs.length, 2);
  o.ctx.ids = o.ctx.ids.filter((i) => i !== 'h2');
  engine.leave(s, 'h2', o.ctx);
  assert.equal(s.pairs.length, 1);
  assert.deepEqual(s.pairs[0], { a: 'h1', b: 'h3' });
  assert.equal(s.resting, 'h4');
  o.tick(12);
  assert.equal(o.winners, null);
  // A leader leaves mid-round: the round goes on.
  engine.leave(s, 'h1', o.ctx);
  o.tick(12);
  assert.equal(o.winners, null);
  // Down to one: they take the round.
  engine.leave(s, 'h3', o.ctx);
  o.tick(1);
  assert.deepEqual(o.winners, ['h4']);
  // Empty: sane end.
  const o2 = sim(engine, def(), ['h1', 'h2']);
  engine.leave(o2.s as TentenState, 'h1', o2.ctx);
  engine.leave(o2.s as TentenState, 'h2', o2.ctx);
  o2.tick(1);
  assert.deepEqual(o2.winners, []);
});

test('tenten: all-computer rounds finish with sane winners within secs', () => {
  const o = sim(engine, def(60), ['b1', 'b2', 'b3', 'b4']);
  let n = 0;
  while (!o.winners && n++ < 700) o.tick(1);
  const wb = o.winners ?? [];
  assert.ok(wb.length > 0 && wb.length <= 4);
  const s = o.s as TentenState;
  for (const id of Object.keys(s.scores)) assert.ok(Number.isFinite(s.scores[id]));
});

test('tenten: 5-seed fuzz of random acts has no exception or NaN', () => {
  for (let seed = 1; seed <= 5; seed++) {
    const o = sim(engine, def(60), ['h1', 'b1', 'b2', 'b3'], seed);
    let rngS = seed * 911 + 3;
    const rng = () => (rngS = (rngS * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 650 && !o.winners; i++) {
      const who = ['h1', 'b1', 'b2', 'b3'][Math.floor(rng() * 4)] as string;
      const kind = rng();
      if (kind < 0.7) o.act(who, { a: 'leg', n: Math.floor(rng() * 4 - 1) });
      else if (kind < 0.8) o.act(who, { a: 'leg', n: NaN });
      else o.act(who, { a: String(kind) });
      o.tick(1);
    }
    const s = o.s as TentenState;
    for (const id of Object.keys(s.scores)) assert.ok(Number.isFinite(s.scores[id]), `finite seed ${seed}`);
  }
});

test('tenten: computer vs scripted-human balance is 30-70%', () => {
  let humanWins = 0;
  const ROUNDS = 30;
  for (let r = 1; r <= ROUNDS; r++) {
    const o = sim(engine, def(60), ['h1', 'b1', 'b2', 'b3'], r * 37 + 5);
    let s = r * 29 + 1;
    const rng = () => (s = (s * 16807) % 2147483647) / 2147483647;
    let guard = 0, lastBeat = -1;
    while (!o.winners && guard++ < 700) {
      const st = o.s as TentenState;
      if (st.beat !== lastBeat) {
        lastBeat = st.beat;
        o.act('h1', { a: 'leg', n: rng() < 0.5 ? 0 : 1 });
      }
      o.tick(1);
    }
    const wt = o.winners ?? [];
    assert.ok(wt.length > 0);
    if (wt.includes('h1')) humanWins++;
  }
  const rate = humanWins / ROUNDS;
  assert.ok(rate >= 0.3 && rate <= 0.7, `human win rate ${rate} in 30-70%`);
});
