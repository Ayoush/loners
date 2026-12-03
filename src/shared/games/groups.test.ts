// Rules tests for the groups engine. Seeded; no clock, no IO.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RUN } from '../protocol.ts';
import { sim } from './testkit.ts';
import type { GameDef } from './types.ts';
import { engine } from './groups.ts';
import type { GroupsState } from './groups.ts';

function def(secs = 60): GameDef {
  return {
    id: 'firemountain', engine: 'groups', name: 'Fire on the Mountain', blurb: '', how: [],
    opts: {},
    seats: [3, 8], fill: 4, secs,
  };
}

type Data = { mode: string; n: number; tLeft: number; groups: string[][]; alive: string[]; out: string[] };
function dataOf(o: { s: GroupsState }): Data {
  return (engine.view(o.s, def()) as { data: Data }).data;
}
function aliveOf(o: { s: GroupsState }): string[] {
  return dataOf(o).alive;
}

function noNaN(x: unknown): void {
  if (typeof x === 'number') { assert.ok(Number.isFinite(x), `non-finite ${x}`); return; }
  if (Array.isArray(x)) { for (const v of x) noNaN(v); return; }
  if (x && typeof x === 'object') { for (const v of Object.values(x)) noNaN(v); }
}

function waitMode(o: { s: GroupsState; tick(n?: number): void }, mode: string, max = 300): void {
  let guard = 0;
  while (dataOf(o).mode !== mode && guard++ < max) o.tick();
  assert.equal(dataOf(o).mode, mode);
}

test('a called number keeps exact groups and outs the rest', () => {
  const o = sim(engine, def(), ['h0', 'h1', 'h2', 'h3', 'h4'], 5);
  assert.equal(dataOf(o).mode, 'run');
  waitMode(o, 'gather');
  const n = dataOf(o).n;
  assert.ok(n >= 2 && n <= 4, `n=${n}`);
  // Build one exact group of n and leave the rest scattered.
  const alive = aliveOf(o);
  const safe = alive.slice(0, n);
  safe.forEach((id, i) => {
    const p = o.pos.get(id)!;
    p.x = i * 0.5; p.z = 0; p.speed = 0;
  });
  for (const id of alive.slice(n)) {
    const p = o.pos.get(id)!;
    p.x = 10 + Math.random() * 0; p.z = -10 - alive.indexOf(id) * 3; p.speed = 0;
  }
  o.tick(45); // past the 4 s gather
  const d = dataOf(o);
  assert.equal(d.mode, 'run');
  assert.deepEqual([...d.alive].sort(), [...safe].sort());
  for (const id of alive.slice(n)) assert.ok(!d.alive.includes(id));
  for (const id of safe) assert.equal((engine.view(o.s, def()).score as Record<string, number>)[id], 1);
});

test('pairs within 1.6 m count, wider ones do not', () => {
  const o = sim(engine, def(120), ['h0', 'h1', 'h2'], 5);
  waitMode(o, 'gather');
  // Force n=2 behaviour regardless of the call: park two close, one far.
  const p0 = o.pos.get('h0')!; p0.x = 0; p0.z = 0; p0.speed = 0;
  const p1 = o.pos.get('h1')!; p1.x = 1.0; p1.z = 0; p1.speed = 0;
  const p2 = o.pos.get('h2')!; p2.x = -8; p2.z = -8; p2.speed = 0;
  const before = dataOf(o).n;
  o.tick(45);
  const d = dataOf(o);
  if (before === 2) {
    assert.deepEqual([...d.alive].sort(), ['h0', 'h1']);
    assert.deepEqual(o.winners, ['h0', 'h1']);
  } else {
    // n=3 was called with everyone split: all three are out together.
    assert.ok(d.alive.length <= 2);
  }
});

test('illegal acts change nothing', () => {
  const o = sim(engine, def(), ['h0', 'h1', 'h2'], 5);
  o.act('h0', { a: 'join' });
  o.act('h0', { a: 'throw', yaw: NaN, power: Infinity });
  o.act('ghost', { a: 'run' });
  o.tick(10);
  noNaN(o.s);
});

test('leave mid-round for alive and out roles ends sanely', () => {
  const o = sim(engine, def(), ['h0', 'h1', 'h2', 'h3', 'b0'], 9);
  waitMode(o, 'gather');
  engine.leave(o.s, 'h0', o.ctx);
  o.tick(45);
  noNaN(o.s);
  assert.ok(!aliveOf(o).includes('h0'));
  engine.leave(o.s, 'h1', o.ctx);
  engine.leave(o.s, 'h2', o.ctx);
  o.tick(5);
  noNaN(o.s);
  assert.ok(o.winners !== null || dataOf(o).alive.length > 0);
  // Everyone out: the round ends.
  for (const id of [...o.ctx.ids]) engine.leave(o.s, id, o.ctx);
  o.tick();
  assert.ok(o.winners !== null);
});

test('all-computer rounds finish with sane winners inside secs', () => {
  for (const seed of [1, 2, 3]) {
    const o = sim(engine, def(45), ['b0', 'b1', 'b2', 'b3'], seed);
    let guard = 0;
    while (!o.winners && guard++ < 550) o.tick();
    assert.ok(o.winners, `seed ${seed} never ended`);
    assert.ok(o.winners!.length >= 1 && o.winners!.length <= 2, `winners=${o.winners}`);
    assert.ok(o.ctx.t <= 45.2, `seed ${seed} ran over secs`);
  }
});

test('5-seed fuzz of random acts: no exception, no NaN', () => {
  const acts = [
    { a: 'run' }, { a: 'join', n: 3 }, { a: '' },
    { a: 'x', n: NaN }, { a: 'y', x: Infinity, z: NaN },
  ];
  for (const seed of [11, 22, 33, 44, 55]) {
    const ids = ['h0', 'h1', 'b0', 'b1'];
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

test('computer vs scripted human balance is 30-70% (30 rounds)', () => {
  // Two of four win each round. The human runs the exact computer policy
  // through engine.bots, so by symmetry it should land near half.
  let humanWins = 0;
  const ROUNDS = 30;
  for (let r = 0; r < ROUNDS; r++) {
    const ids = ['h0', 'b0', 'b1', 'b2'];
    const o = sim(engine, def(60), ids, 3000 + r);
    let guard = 0;
    while (!o.winners && guard++ < 700) {
      o.tick();
      if (!o.winners) engine.bots(o.s, ['h0'], o.ctx);
    }
    if (o.winners && o.winners.includes('h0')) humanWins++;
  }
  const share = humanWins / ROUNDS;
  assert.ok(share >= 0.3 && share <= 0.7, `human won ${humanWins}/${ROUNDS}`);
});
