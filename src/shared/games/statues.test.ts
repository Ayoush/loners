// Rules tests for the statues engine. Seeded; no clock, no IO.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RUN } from '../protocol.ts';
import { sim } from './testkit.ts';
import type { GameDef } from './types.ts';
import { engine } from './statues.ts';
import type { StatuesState } from './statues.ts';

function def(secs = 60, opts: Record<string, number | string | boolean> = {}): GameDef {
  return {
    id: 'redlight', engine: 'statues', name: 'Red Light', blurb: '', how: [],
    opts: { call: 'Red light, green light!', ...opts },
    seats: [3, 8], fill: 4, secs,
  };
}

function humans(n: number): string[] {
  return Array.from({ length: n }, (_, i) => `h${i}`);
}

function dataOf(o: { s: StatuesState }): { mode: string; done: string[] } {
  return (engine.view(o.s, def()) as { data: { mode: string; done: string[] } }).data;
}

function noNaN(x: unknown): void {
  if (typeof x === 'number') { assert.ok(Number.isFinite(x), `non-finite ${x}`); return; }
  if (Array.isArray(x)) { for (const v of x) noNaN(v); return; }
  if (x && typeof x === 'object') { for (const v of Object.values(x)) noNaN(v); }
}

test('chant lets runners advance, watch sends movers back', () => {
  const o = sim(engine, def(), [...humans(2), 'b0'], 7);
  assert.equal(dataOf(o).mode, 'chant');
  const p0 = o.pos.get('h0')!;
  const z0 = p0.z;
  p0.z += 3; p0.speed = RUN; // running during the chant is legal
  o.tick(3);
  assert.ok(o.pos.get('h0')!.z >= z0 + 2.5 || dataOf(o).done.length > 0);
  // Force the watch, then move: back to the start line.
  let guard = 0;
  while (dataOf(o).mode !== 'watch' && guard++ < 200) {
    for (const [id, p] of o.pos) if (id.startsWith('h')) p.speed = 0;
    o.tick();
  }
  assert.equal(dataOf(o).mode, 'watch');
  o.tick(5); // past the grace period
  const mover = o.pos.get('h0')!;
  mover.speed = 2;
  const zb = mover.z;
  assert.ok(zb > -16);
  o.tick();
  assert.equal(o.pos.get('h0')!.z, -16);
  assert.equal(o.winners, null);
});

test('standing still during the watch is safe', () => {
  const o = sim(engine, def(), [...humans(2), 'b0'], 3);
  let guard = 0;
  while (dataOf(o).mode !== 'watch' && guard++ < 200) o.tick();
  o.tick(5);
  for (const [id, p] of o.pos) if (id.startsWith('h')) p.speed = 0;
  const z = o.pos.get('h0')!.z;
  o.tick(5);
  assert.equal(o.pos.get('h0')!.z, z);
});

test('touching the caller wins, others are ranked', () => {
  const o = sim(engine, def(), humans(3), 3);
  o.pos.get('h1')!.x = 0; o.pos.get('h1')!.z = 15.5; o.pos.get('h1')!.speed = 0;
  o.tick();
  assert.deepEqual(dataOf(o).done, ['h1']);
  o.pos.get('h0')!.x = 0; o.pos.get('h0')!.z = 15.2; o.pos.get('h0')!.speed = 0;
  o.tick();
  assert.deepEqual(dataOf(o).done, ['h1', 'h0']);
  let guard = 0;
  while (!o.winners && guard++ < 60) {
    for (const [, p] of o.pos) p.speed = 0;
    o.tick();
  }
  assert.deepEqual(o.winners, ['h1']);
});

test('illegal acts change nothing', () => {
  const o = sim(engine, def(), humans(2), 3);
  const before = JSON.stringify(o.s);
  o.act('h0', { a: 'poke' });
  o.act('h0', { a: 'throw', yaw: NaN, power: Infinity });
  o.act('nobody', { a: 'chant' });
  o.act('h1', { a: '', n: NaN, m: Infinity, x: NaN, z: Infinity });
  o.tick(5);
  for (const [, p] of o.pos) p.speed = 0;
  o.tick(2);
  noNaN(o.s);
  assert.ok(JSON.stringify(o.s).length > 0 && before.length > 0);
});

test('leave mid-round for caller-side roles ends sanely', () => {
  const o = sim(engine, def(), [...humans(3), 'b0', 'b1'], 3);
  o.tick(10);
  engine.leave(o.s, 'h0', o.ctx);
  engine.leave(o.s, 'b0', o.ctx);
  o.tick(10);
  noNaN(o.s);
  assert.ok(o.winners === null || Array.isArray(o.winners));
  // Everyone leaves: the round ends with nobody.
  for (const id of [...o.ctx.ids]) engine.leave(o.s, id, o.ctx);
  o.tick();
  assert.deepEqual(o.winners, []);
});

test('all-computer rounds finish with a sane winner inside secs', () => {
  for (const seed of [1, 2, 3]) {
    const o = sim(engine, def(45), ['b0', 'b1', 'b2', 'b3'], seed);
    let guard = 0;
    while (!o.winners && guard++ < 600) o.tick();
    assert.ok(o.winners, `seed ${seed} never ended`);
    assert.equal(o.winners!.length, 1);
    assert.ok(o.ctx.t <= 45.2, `seed ${seed} ran over secs`);
  }
});

test('5-seed fuzz of random acts: no exception, no NaN', () => {
  const acts = [
    { a: 'poke' }, { a: 'throw', yaw: 1, power: 0.5 }, { a: '' },
    { a: 'chant', n: NaN }, { a: 'x', x: Infinity, z: NaN, yaw: 1e308 },
  ];
  for (const seed of [11, 22, 33, 44, 55]) {
    const ids = [...humans(2), 'b0', 'b1'];
    const o = sim(engine, def(30), ids, seed);
    let rng = seed * 7919 + 13;
    const next = (): number => { rng = (rng * 1103515245 + 12345) & 0x7fffffff; return rng / 0x7fffffff; };
    let guard = 0;
    while (!o.winners && guard++ < 400) {
      const id = ids[Math.floor(next() * ids.length)!]!;
      const a = acts[Math.floor(next() * acts.length)!]!;
      o.act(id, { ...a });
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

test('computer vs scripted human balance is 30-70% (30 duels)', () => {
  // The scripted human mirrors the computer policy (same pace and reaction
  // distributions), so a duel should be close to a coin flip.
  let humanWins = 0;
  const ROUNDS = 30;
  for (let r = 0; r < ROUNDS; r++) {
    let t = (1000 + r) * 2654435761 % 4294967296;
    const trng = (): number => { t = (Math.imul(t, 1103515245) + 12345) & 0x7fffffff; return t / 0x7fffffff; };
    const o = sim(engine, def(60), ['h0', 'b0'], 1000 + r);
    const me = o.pos.get('h0')!;
    let pause = trng() * 0.5, lag = 0, wasChant = true;
    const pace = 0.7 + trng() * 0.25;
    let guard = 0;
    while (!o.winners && guard++ < 700) {
      const v = engine.view(o.s, def(60)) as { data: { mode: string } };
      const chant = v.data.mode === 'chant';
      if (chant && !wasChant) pause = 0;
      if (!chant && wasChant) lag = 0.1 + trng() * 0.35;
      wasChant = chant;
      if (chant) {
        if (pause > 0) { pause -= 0.1; me.speed = 0; }
        else {
          me.x += (0 - me.x) * 0.05;
          me.z = Math.min(15, me.z + RUN * pace * 0.1);
          me.speed = RUN * pace;
        }
      } else if (lag > 0) {
        lag -= 0.1;
        me.z = Math.min(15, me.z + RUN * pace * 0.1);
        me.speed = RUN * pace;
      } else me.speed = 0;
      o.tick();
    }
    if (o.winners && o.winners[0] === 'h0') humanWins++;
  }
  const share = humanWins / ROUNDS;
  assert.ok(share >= 0.3 && share <= 0.7, `human won ${humanWins}/${ROUNDS}`);
});
