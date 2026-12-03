// Rules tests for the petanque toss mode: gravel physics and the jack game.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sim } from './testkit.ts';
import { BOULES_EACH, JACK_MAX, JACK_MIN, engine, scoreBouleRound, type TossState } from './toss.ts';
import { laneOf } from './toss.ts';
import { simBoule } from './tossphys.ts';
import type { GameDef } from './types.ts';

function def(secs = 180): GameDef {
  return {
    id: 'petanque', engine: 'toss', name: 'Petanque', localName: 'pétanque',
    blurb: 'x', how: ['a', 'b', 'c'], opts: { mode: 'petanque' }, seats: [2, 6], fill: 4, secs,
  };
}

function noNaN(x: unknown): void {
  if (typeof x === 'number') { assert.ok(Number.isFinite(x), `non-finite ${x}`); return; }
  if (Array.isArray(x)) { for (const v of x) noNaN(v); return; }
  if (x && typeof x === 'object') { for (const v of Object.values(x)) noNaN(v); }
}

// A decent human toss: tries a few arcs like the bots, then misses like one.
function goodToss(lane: { x: number; z: number }, mark: { x: number; z: number }, lying: { x: number; z: number }[], jack: boolean, rng: () => number): { yaw: number; power: number; pitch: number } {
  const base = Math.atan2(mark.x - lane.x, mark.z - lane.z) + (rng() - 0.5) * 0.34;
  let best = { yaw: base, power: 0.5, pitch: 0.5 };
  let bestD = Infinity;
  for (const power of [0.4, 0.6]) {
    for (const pitch of [0.5]) {
      const res = simBoule(lane.x, lane.z, base, pitch, power, lying, jack ? mark : { x: 1e6, z: 1e6 });
      const rest = res.ends[0] ?? { x: lane.x, z: lane.z };
      const dd = jack
        ? Math.hypot(rest.x - mark.x, rest.z - mark.z)
        : Math.abs(Math.hypot(rest.x - lane.x, rest.z - lane.z) - (JACK_MIN + JACK_MAX) / 2);
      if (dd < bestD) { bestD = dd; best = { yaw: base, power, pitch }; }
    }
  }
  return best;
}

test('boule sim is deterministic and the landing digs into the gravel', () => {
  const a = simBoule(0, 9, Math.PI, 0.5, 0.5, [], { x: 0, z: 0 });
  const b = simBoule(0, 9, Math.PI, 0.5, 0.5, [], { x: 0, z: 0 });
  assert.deepEqual(a, b);
  assert.ok(a.path.length > 4 && a.path.length < 400, 'flight plus roll stays bounded');
  for (const p of a.path) assert.ok([p.x, p.z].every(Number.isFinite));
  const thrown = a.ends[0]!;
  assert.ok(Math.hypot(thrown.x, thrown.z - 9) > 1, 'the boule travels from the lane');
  // A dead-centre hit shoves the jack away.
  const hit = simBoule(0, -4, 0, 0.35, 0.19, [], { x: 0, z: 0 });
  assert.ok(hit.hits.length === 1, 'first contact is recorded');
  const jackEnd = hit.ends[hit.ends.length - 1]!;
  assert.ok(Math.hypot(jackEnd.x, jackEnd.z) > 0.05, 'the jack is shoved');
});

test('boule sim never NaNs, even landing dead on a lying boule', () => {
  const r = simBoule(0, 1, 0, 0.4, 0.3, [{ x: 0, z: -2 }], { x: 0, z: -2 });
  for (const p of [...r.path, ...r.ends, ...r.hits]) assert.ok([p.x, p.z].every(Number.isFinite));
});

test('closest boule to the jack takes the point, ties share it', () => {
  const jack = { x: 0, z: 0 };
  const boules = { h1: [{ x: 0.2, z: 0 }], h2: [{ x: 0.5, z: 0 }] };
  assert.deepEqual(scoreBouleRound(boules, jack, ['h1', 'h2']), ['h1']);
  const tied = { h1: [{ x: 0.2, z: 0 }], h2: [{ x: -0.2, z: 0 }] };
  assert.deepEqual(scoreBouleRound(tied, jack, ['h1', 'h2']), ['h1', 'h2']);
  assert.deepEqual(scoreBouleRound({ h1: [] }, jack, ['h1']), [], 'no boules, no point');
});

test('the jack is tossed first, then two boules each', () => {
  const o = sim(engine, def(), ['h1', 'h2']);
  const st = o.s as TossState;
  assert.equal(st.detail.boule?.jack, null);
  const lane = laneOf(st.order, 'h1');
  const want = Math.atan2(0 - lane.x, 0 - lane.z);
  o.act('h1', { a: 'throw', yaw: want, power: 0.45, n: 0.5 });
  const jack = st.detail.boule?.jack;
  assert.ok(jack, 'the jack is placed');
  const out = Math.hypot(jack.x - lane.x, jack.z - lane.z);
  assert.ok(out >= JACK_MIN && out <= JACK_MAX, `jack rests in range, got ${out.toFixed(2)}`);
  // A duffed jack is retossed by the same player: backwards lands short.
  (st.detail.boule as { jack: { x: number; z: number } | null }).jack = null;
  o.act('h1', { a: 'throw', yaw: want + Math.PI, power: 0.05, n: 1.1 });
  assert.equal(st.detail.boule?.jack, null, 'too short: same player throws again');
  assert.equal(st.order[st.turnIdx % 2], 'h1');
});

test('two boules each, closest takes the round point', () => {
  const o = sim(engine, def(), ['h1', 'h2']);
  const st = o.s as TossState;
  const lane = laneOf(st.order, 'h1');
  const want = Math.atan2(0 - lane.x, 0 - lane.z);
  o.act('h1', { a: 'throw', yaw: want, power: 0.45, n: 0.5 });
  const jack = { ...(st.detail.boule?.jack as { x: number; z: number }) };
  o.act('h1', { a: 'throw', yaw: Math.atan2(jack.x - lane.x, jack.z - lane.z), power: 0.4, n: 0.4 });
  o.act('h1', { a: 'throw', yaw: Math.atan2(jack.x - lane.x, jack.z - lane.z), power: 0.4, n: 0.4 });
  assert.equal((st.detail.boule?.boules.h1 ?? []).length, BOULES_EACH);
  assert.equal(st.order[st.turnIdx % st.order.length], 'h2', 'two boules pass the turn');
  o.tick(1);
  noNaN(st);
});

test('petanque: illegal acts are rejected silently', () => {
  const o = sim(engine, def(), ['h1', 'h2']);
  const st = o.s as TossState;
  const before = JSON.stringify(st);
  o.act('h2', { a: 'throw', yaw: 0, power: 0.5, n: 0.5 });
  o.act('h1', { a: 'dance' });
  o.act('h1', { a: 'throw', yaw: NaN, power: 0.5, n: 0.5 });
  o.act('h1', { a: 'throw', yaw: 0, power: 5, n: 0.5 });
  o.act('h1', { a: 'throw', yaw: 0, power: 0.5, n: -1 });
  assert.equal(JSON.stringify(st), before);
});

test('petanque: leave mid-round keeps the round going', () => {
  const o = sim(engine, def(), ['h1', 'h2', 'h3']);
  const st = o.s as TossState;
  engine.leave(st, 'h1', o.ctx);
  assert.ok(!st.order.includes('h1'));
  assert.ok(!('h1' in (st.detail.boule?.boules ?? {})));
  o.tick(5);
  assert.equal(o.winners, null);
});

test('petanque: all-computer rounds finish with sane winners inside secs', () => {
  const o = sim(engine, def(120), ['b1', 'b2', 'b3'], 9);
  let n = 0;
  while (!o.winners && n++ < 2000) o.tick(1);
  assert.ok(o.winners, 'bots finish petanque');
  assert.ok((o.winners ?? []).length > 0);
  noNaN(o.s);
});

test('petanque: 5-seed fuzz of random acts has no exception or NaN', () => {
  for (let seed = 1; seed <= 5; seed++) {
    const o = sim(engine, def(90), ['h1', 'b1', 'b2'], seed);
    let r = seed * 7919 + 13;
    const rng = (): number => (r = (r * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 500 && !o.winners; i++) {
      const who = ['h1', 'b1', 'b2'][Math.floor(rng() * 3)] as string;
      o.act(who, { a: 'throw', yaw: (rng() - 0.5) * 7, power: rng() * 1.6 - 0.3, n: rng() * 1.8 - 0.3 });
      o.tick(1);
    }
    noNaN(o.s);
    JSON.parse(JSON.stringify(engine.view(o.s, def(90))));
  }
});

test('petanque: computer vs scripted human balance is 30-70%', () => {
  let humanWins = 0;
  const ROUNDS = 24;
  for (let r = 1; r <= ROUNDS; r++) {
    const o = sim(engine, def(150), ['h1', 'b1', 'b2'], r * 101 + 7);
    let s = r * 131 + 1;
    const rng = (): number => (s = (s * 16807) % 2147483647) / 2147483647;
    let guard = 0;
    while (!o.winners && guard++ < 2500) {
      const st = o.s as TossState;
      const turn = st.order[st.turnIdx % st.order.length] as string;
      if (turn === 'h1') {
        const d = st.detail.boule!;
        const lane = laneOf(st.order, 'h1');
        const mark = d.jack ?? { x: 0, z: 0 };
        const lying: { x: number; z: number }[] = [];
        for (const pid of st.order) for (const b of d.boules[pid] ?? []) lying.push({ ...b });
        const g = goodToss(lane, mark, lying, !!d.jack, rng);
        o.act(turn, { a: 'throw', yaw: g.yaw, power: g.power, n: g.pitch });
      }
      o.tick(1);
    }
    const wt = o.winners ?? [];
    assert.ok(wt.length > 0, `round ${r} finishes`);
    if (wt.includes('h1')) humanWins++;
  }
  const rate = humanWins / ROUNDS;
  assert.ok(rate >= 0.3 && rate <= 0.7, `human win rate ${rate}`);
});
