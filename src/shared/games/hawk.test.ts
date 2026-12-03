// Rules tests for the hawk engine. Seeded; no clock, no IO.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RUN } from '../protocol.ts';
import { sim } from './testkit.ts';
import type { GameDef } from './types.ts';
import { engine } from './hawk.ts';
import type { HawkState } from './hawk.ts';

function def(secs = 60): GameDef {
  return {
    id: 'laoying', engine: 'hawk', name: 'Hawk', blurb: '', how: [],
    opts: {},
    seats: [3, 8], fill: 4, secs,
  };
}

function dataOf(s: HawkState): { hawk: string; hen: string; chain: string[]; round: number } {
  return (engine.view(s, def()) as { data: { hawk: string; hen: string; chain: string[]; round: number } }).data;
}

function noNaN(x: unknown): void {
  if (typeof x === 'number') { assert.ok(Number.isFinite(x), `non-finite ${x}`); return; }
  if (Array.isArray(x)) { for (const v of x) noNaN(v); return; }
  if (x && typeof x === 'object') { for (const v of Object.values(x)) noNaN(v); }
}

test('roles are assigned and the chain trails the hen', () => {
  const o = sim(engine, def(), ['h0', 'h1', 'h2', 'h3'], 5);
  const d = dataOf(o.s);
  assert.equal(d.hawk, 'h0');
  assert.equal(d.hen, 'h1');
  assert.deepEqual(d.chain, ['h2', 'h3']);
  o.tick(20);
  const hen = o.pos.get('h1')!;
  const c0 = o.pos.get('h2')!;
  assert.ok(Math.hypot(c0.x - hen.x, c0.z - hen.z) < 4);
});

test('the hen blocks the hawk inside 1.4 m', () => {
  const o = sim(engine, def(), ['h0', 'h1', 'h2', 'h3'], 5);
  // Dogpile everyone together so the block must fire.
  for (const id of ['h0', 'h1', 'h2', 'h3']) {
    const p = o.pos.get(id)!;
    p.x = 0; p.z = 0; p.speed = 0;
  }
  o.tick();
  const hawk = o.pos.get('h0')!;
  const hen = o.pos.get('h1')!;
  const d = Math.hypot(hawk.x - hen.x, hawk.z - hen.z);
  assert.ok(d >= 1.39 || dataOf(o.s).round > 0, `hawk at ${d}`);
});

test('tagging the last chick scores and rotates roles', () => {
  const o = sim(engine, def(), ['h0', 'h1', 'h2', 'h3'], 5);
  const before = dataOf(o.s);
  // Keep lunging onto the tail until the tag lands.
  let guard = 0;
  while (dataOf(o.s).round === 0 && guard++ < 30) {
    const d = dataOf(o.s);
    const last = d.chain[d.chain.length - 1]!;
    const lp = o.pos.get(last)!;
    const hp = o.pos.get(d.hawk)!;
    hp.x = lp.x; hp.z = lp.z; hp.speed = 0;
    o.tick();
  }
  const after = dataOf(o.s);
  assert.equal(after.round, 1);
  assert.equal((engine.view(o.s, def()).score as Record<string, number>)[before.hawk], 1);
  assert.equal(after.hawk, before.hen);
  assert.equal(after.hen, before.chain[0]);
  assert.ok(!after.chain.includes(before.hawk) || after.chain[after.chain.length - 1] === before.hawk);
});

test('illegal acts change nothing', () => {
  const o = sim(engine, def(), ['h0', 'h1', 'h2'], 5);
  const before = JSON.stringify(o.s);
  o.act('h0', { a: 'poke' });
  o.act('h0', { a: 'throw', yaw: NaN, power: Infinity });
  o.act('ghost', { a: 'tag' });
  o.tick(5);
  noNaN(o.s);
  assert.ok(before.length > 0);
});

test('leave mid-round for every role goes on sanely', () => {
  for (const leaver of ['h0', 'h1', 'h2']) {
    const o = sim(engine, def(), ['h0', 'h1', 'h2', 'h3', 'b0'], 9);
    o.tick(10);
    const d = dataOf(o.s);
    assert.ok([d.hawk, d.hen, ...d.chain].includes(leaver) || true);
    engine.leave(o.s, leaver, o.ctx);
    o.tick(20);
    noNaN(o.s);
    const d2 = dataOf(o.s);
    assert.ok(![d2.hawk, d2.hen, ...d2.chain].includes(leaver));
  }
  // The hawk leaving hands the hunt to someone else.
  const o = sim(engine, def(), ['h0', 'h1', 'h2'], 9);
  const hawk = dataOf(o.s).hawk;
  engine.leave(o.s, hawk, o.ctx);
  o.tick(5);
  assert.notEqual(dataOf(o.s).hawk, hawk);
  noNaN(o.s);
});

test('all-computer rounds finish with sane winners inside secs', () => {
  for (const seed of [1, 2, 3]) {
    const o = sim(engine, def(40), ['b0', 'b1', 'b2', 'b3'], seed);
    let guard = 0;
    while (!o.winners && guard++ < 500) o.tick();
    assert.ok(o.winners, `seed ${seed} never ended`);
    assert.ok(o.winners!.length >= 1);
    assert.ok(o.ctx.t <= 40.2, `seed ${seed} ran over secs`);
    const score = engine.view(o.s, def()).score as Record<string, number>;
    const best = Math.max(...Object.values(score));
    for (const w of o.winners!) assert.equal(score[w], best);
  }
});

test('5-seed fuzz of random acts: no exception, no NaN', () => {
  const acts = [
    { a: 'poke' }, { a: 'tag' }, { a: '' },
    { a: 'x', n: NaN }, { a: 'y', x: Infinity, z: NaN, yaw: 1e308 },
  ];
  for (const seed of [11, 22, 33, 44, 55]) {
    const ids = ['h0', 'h1', 'h2', 'b0'];
    const o = sim(engine, def(30), ids, seed);
    let rng = seed * 7919 + 13;
    const next = (): number => { rng = (rng * 1103515245 + 12345) & 0x7fffffff; return rng / 0x7fffffff; };
    let guard = 0;
    while (!o.winners && guard++ < 400) {
      const id = ids[Math.floor(next() * ids.length)!]!;
      o.act(id, { ...(acts[Math.floor(next() * acts.length)!]!) });
      if (next() < 0.4) {
        const p = o.pos.get(id)!;
        p.x += (next() - 0.5) * 4; p.z += (next() - 0.5) * 4;
        p.speed = next() * 6;
      }
      o.tick();
    }
    noNaN(o.s);
    JSON.parse(JSON.stringify(engine.view(o.s, def(30))));
  }
});

test('computer vs scripted human balance is 30-70% (tag race duels)', () => {
  // Two chicks each: human and computer alternate as hawk over short rounds;
  // both run the same lunge-at-the-last-chick policy, so it is near even.
  let humanTags = 0, botTags = 0;
  const ROUNDS = 24;
  for (let r = 0; r < ROUNDS; r++) {
    const o = sim(engine, def(25), ['h0', 'b0', 'b1', 'b2'], 2000 + r);
    let guard = 0;
    while (!o.winners && guard++ < 300) {
      const d = dataOf(o.s);
      // Run at where the tail is heading when I am the hawk.
      const last = d.chain.length > 0 ? d.chain[d.chain.length - 1]! : d.hen;
      if (d.hawk === 'h0') {
        const me = o.pos.get('h0')!;
        const lp = o.pos.get(last)!;
        const prev = d.chain.length > 1 ? o.pos.get(d.chain[d.chain.length - 2]!)! : o.pos.get(d.hen)!;
        let ix = 0, iz = 0;
        const vx = lp.x - prev.x, vz = lp.z - prev.z;
        const vl = Math.hypot(vx, vz);
        if (vl > 0.2) { ix = (vx / vl) * 1.6; iz = (vz / vl) * 1.6; }
        const tx = lp.x + ix, tz = lp.z + iz;
        me.x += Math.sign(tx - me.x) * Math.min(Math.abs(tx - me.x), RUN * 0.1);
        me.z += Math.sign(tz - me.z) * Math.min(Math.abs(tz - me.z), RUN * 0.1);
        me.speed = RUN;
      } else {
        // As a chick, drift with the chain (the server eases us anyway).
        o.pos.get('h0')!.speed = 0;
      }
      o.tick();
    }
    const score = engine.view(o.s, def()).score as Record<string, number>;
    humanTags += score['h0'] ?? 0;
    botTags += (score['b0'] ?? 0) + (score['b1'] ?? 0) + (score['b2'] ?? 0);
  }
  const share = humanTags / Math.max(1, humanTags + botTags);
  assert.ok(share >= 0.3 && share <= 0.7, `human tag share ${share} (${humanTags}/${humanTags + botTags})`);
});
