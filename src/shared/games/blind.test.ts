// Rules tests for the blind engine. Seeded; no clock, no IO.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sim } from './testkit.ts';
import type { GameDef } from './types.ts';
import { engine } from './blind.ts';
import type { BlindState } from './blind.ts';

function def(secs = 60, opts: Record<string, number | string | boolean> = {}): GameDef {
  return {
    id: 'kanamachi', engine: 'blind', name: 'Kanamachi', blurb: '', how: [],
    opts: { target: 5, shout: 'Kanamachi bho bho!', ...opts },
    seats: [2, 8], fill: 4, secs,
  };
}

type Data = { seeker: string; target: number };
function dataOf(o: { s: BlindState }): Data {
  return (engine.view(o.s, def()) as { data: Data }).data;
}
function scoreOf(o: { s: BlindState }): Record<string, number> {
  return engine.view(o.s, def()).score as Record<string, number>;
}

function noNaN(x: unknown): void {
  if (typeof x === 'number') { assert.ok(Number.isFinite(x), `non-finite ${x}`); return; }
  if (Array.isArray(x)) { for (const v of x) noNaN(v); return; }
  if (x && typeof x === 'object') { for (const v of Object.values(x)) noNaN(v); }
}

function other(ids: string[], seeker: string): string {
  return ids.find((i) => i !== seeker) as string;
}

test('a poke next to the seeker scores, then cools down', () => {
  const ids = ['h0', 'h1', 'h2'];
  const o = sim(engine, def(), ids, 4);
  const seeker = dataOf(o).seeker;
  const id = other(ids, seeker);
  const sp = o.pos.get(seeker)!;
  const p = o.pos.get(id)!;
  p.x = sp.x + 2; p.z = sp.z; p.speed = 0; // within 2.5 m
  sp.speed = 0;
  o.act(id, { a: 'poke' });
  assert.equal(scoreOf(o)[id], 1);
  o.act(id, { a: 'poke' }); // still cooling: ignored
  assert.equal(scoreOf(o)[id], 1);
  o.tick(20); // cooldown (1.5 s) wears off
  o.act(id, { a: 'poke' });
  assert.equal(scoreOf(o)[id], 2);
});

test('pokes from far away, by the seeker, or by strangers are ignored', () => {
  const ids = ['h0', 'h1'];
  const o = sim(engine, def(), ids, 4);
  const seeker = dataOf(o).seeker;
  const id = other(ids, seeker);
  const sp = o.pos.get(seeker)!;
  const p = o.pos.get(id)!;
  p.x = sp.x + 10; p.z = sp.z; // too far
  o.act(id, { a: 'poke' });
  assert.equal(scoreOf(o)[id], 0);
  o.act(seeker, { a: 'poke' }); // the seeker cannot poke
  assert.equal(scoreOf(o)[seeker], 0);
  o.act('ghost', { a: 'poke' });
  o.act(id, { a: 'dance' });
  o.act(id, { a: 'poke', n: NaN });
  o.tick(5);
  noNaN(o.s);
  assert.equal(scoreOf(o)[id], 0);
});

test('the seeker catching someone swaps the blindfold and scores', () => {
  const ids = ['h0', 'h1', 'h2'];
  const o = sim(engine, def(), ids, 4);
  const seeker = dataOf(o).seeker;
  const id = other(ids, seeker);
  const sp = o.pos.get(seeker)!;
  const p = o.pos.get(id)!;
  p.x = sp.x + 0.5; p.z = sp.z; // inside the catch radius
  o.tick();
  assert.equal(dataOf(o).seeker, id);
  assert.equal(scoreOf(o)[seeker], 1);
});

test('first to the target wins at once', () => {
  const ids = ['h0', 'h1'];
  const o = sim(engine, def(60, { target: 2 }), ids, 4);
  const seeker = dataOf(o).seeker;
  const id = other(ids, seeker);
  for (let i = 0; i < 2; i++) {
    const sp = o.pos.get(dataOf(o).seeker)!;
    const p = o.pos.get(id)!;
    p.x = sp.x + 2; p.z = sp.z;
    o.act(id, { a: 'poke' });
    o.tick(20);
  }
  // The poke or a catch ends it; either way someone reached 2.
  if (!o.winners) {
    const sp = o.pos.get(dataOf(o).seeker)!;
    const p = o.pos.get(id)!;
    p.x = sp.x + 2; p.z = sp.z;
    o.act(id, { a: 'poke' });
  }
  assert.ok(o.winners && o.winners.length === 1, `winners=${JSON.stringify(o.winners)}`);
  assert.equal(scoreOf(o)[o.winners![0]!], 2);
});

test('leave mid-round for seeker and runner ends sanely', () => {
  const ids = ['h0', 'h1', 'h2', 'b0'];
  const o = sim(engine, def(), ids, 4);
  o.tick(20);
  const seeker = dataOf(o).seeker;
  engine.leave(o.s, seeker, o.ctx);
  o.tick(10);
  noNaN(o.s);
  assert.notEqual(dataOf(o).seeker, seeker);
  assert.ok(o.s.actors.includes(dataOf(o).seeker));
  const runner = other(o.s.actors, dataOf(o).seeker);
  engine.leave(o.s, runner, o.ctx);
  o.tick(10);
  noNaN(o.s);
  // Leaving everyone keeps the last one standing as the sane winner.
  const rest = [...o.s.actors];
  for (const id of rest) engine.leave(o.s, id, o.ctx);
  o.tick();
  noNaN(o.s);
  assert.ok(o.winners !== null && o.winners!.length <= 1);
});

test('all-computer rounds finish with sane winners inside secs', () => {
  for (const seed of [1, 2, 3]) {
    const o = sim(engine, def(40), ['b0', 'b1', 'b2', 'b3'], seed);
    let guard = 0;
    while (!o.winners && guard++ < 500) o.tick();
    assert.ok(o.winners, `seed ${seed} never ended`);
    assert.ok(o.winners!.length >= 1);
    assert.ok(o.ctx.t <= 40.2, `seed ${seed} ran over secs`);
    const score = scoreOf(o);
    const best = Math.max(...o.winners!.map((w) => score[w] ?? 0));
    for (const w of o.winners!) assert.equal(score[w], best);
  }
});

test('5-seed fuzz of random acts: no exception, no NaN', () => {
  const acts = [
    { a: 'poke' }, { a: 'tag' }, { a: '' },
    { a: 'poke', n: NaN }, { a: 'x', x: Infinity, z: NaN },
  ];
  for (const seed of [11, 22, 33, 44, 55]) {
    const ids = ['h0', 'h1', 'b0'];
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

test('computer vs scripted human balance is 30-70% (30 duels)', () => {
  // A poke duel: the human runs the exact computer policy, so it is a coin
  // flip whether the human or the computer ends on top.
  let humanWins = 0;
  const ROUNDS = 30;
  for (let r = 0; r < ROUNDS; r++) {
    const o = sim(engine, def(45), ['h0', 'b0'], 4000 + r);
    let guard = 0;
    while (!o.winners && guard++ < 500) {
      o.tick();
      if (!o.winners) engine.bots(o.s, ['h0'], o.ctx);
    }
    if (o.winners && o.winners.includes('h0')) humanWins++;
  }
  const share = humanWins / ROUNDS;
  assert.ok(share >= 0.3 && share <= 0.7, `human won ${humanWins}/${ROUNDS}`);
});
