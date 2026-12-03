// Rules tests for the beachflags engine. Seeded; no clock, no IO.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RUN } from '../protocol.ts';
import { sim } from './testkit.ts';
import { engine, START_Z } from './beachflags.ts';
import type { FlagsState } from './beachflags.ts';
import type { GameDef } from './types.ts';

function def(secs = 120): GameDef {
  return {
    id: 'beachflags', engine: 'beachflags', name: 'Beach Flags', blurb: 'sprint',
    how: ['a', 'b', 'c'], opts: {}, seats: [2, 16], fill: 8, secs,
  };
}

function noNaN(x: unknown): void {
  if (typeof x === 'number') { assert.ok(Number.isFinite(x), `non-finite ${x}`); return; }
  if (Array.isArray(x)) { for (const v of x) noNaN(v); return; }
  if (x && typeof x === 'object') { for (const v of Object.values(x)) noNaN(v); }
}

// Rush the whistle, then walk the named player onto a free flag.
function rushAndGrab(o: { s: FlagsState; pos: Map<string, { x: number; z: number; yaw: number; speed: number }>; tick(n?: number): void }, id: string): void {
  let guard = 0;
  while ((o.s as FlagsState).phase !== 'rush' && guard++ < 100) o.tick();
  assert.equal((o.s as FlagsState).phase, 'rush', 'whistle blew');
  const f = (o.s as FlagsState).flags.find((g) => !g.taken);
  assert.ok(f, 'a free flag waits');
  const p = o.pos.get(id)!;
  p.x = f.x; p.z = f.z; p.speed = RUN;
  o.tick();
}

test('lineup faces away with one fewer flag than runners', () => {
  const o = sim(engine, def(), ['h1', 'h2', 'b1', 'b2'], 3);
  const s = o.s as FlagsState;
  assert.equal(s.phase, 'wait');
  assert.equal(s.alive.length, 4);
  assert.equal(s.flags.length, 3);
  for (const id of s.alive) {
    const p = o.pos.get(id)!;
    assert.equal(p.z, START_Z);
  }
  // Nobody moves before the whistle: the line holds.
  assert.equal(engine.canMove(s, 'h1'), false);
  assert.ok(noNaN(s) === undefined);
});

test('whistle frees the line, grabbers survive and one sits out', () => {
  const o = sim(engine, def(), ['h1', 'h2', 'b1'], 3);
  rushAndGrab(o, 'h1');
  rushAndGrab(o, 'h2');
  // h1 and h2 hold flags; b1 missed out when the last flag goes.
  const s = o.s as FlagsState;
  assert.deepEqual([...s.alive].sort(), ['h1', 'h2']);
  assert.deepEqual(s.out, ['b1']);
  assert.equal(s.round, 2);
  assert.equal(s.phase, 'wait', 'next rush lines up again');
  assert.equal(s.flags.length, 1, 'two runners, one flag');
  assert.equal(o.winners, null);
});

test('last flag held wins the game', () => {
  const o = sim(engine, def(), ['h1', 'b1'], 3);
  rushAndGrab(o, 'h1');
  assert.deepEqual(o.winners, ['h1']);
  const s = o.s as FlagsState;
  assert.equal(s.phase, 'over');
});

test('dive lunges forward with a cooldown, only mid-rush', () => {
  const o = sim(engine, def(), ['h1', 'h2', 'b1'], 3);
  const s = o.s as FlagsState;
  o.act('h1', { a: 'dive' });
  assert.equal(o.pos.get('h1')!.z, START_Z, 'no dive before the whistle');
  rushAndGrab(o, 'h1');
  rushAndGrab(o, 'h2');
  // b1 sat out; round two is waiting with h1 and h2; dive still waits.
  assert.equal((o.s as FlagsState).phase, 'wait');
  o.act('h1', { a: 'dive' });
  assert.equal(o.pos.get('h1')!.z, START_Z, 'no dive while waiting');
  let guard = 0;
  while ((o.s as FlagsState).phase !== 'rush' && guard++ < 100) o.tick();
  const p = o.pos.get('h1')!;
  const z0 = p.z;
  o.act('h1', { a: 'dive' });
  assert.ok(o.pos.get('h1')!.z > z0 + 1, 'dive lunges toward the flags');
  const z1 = o.pos.get('h1')!.z;
  o.act('h1', { a: 'dive' });
  assert.equal(o.pos.get('h1')!.z, z1, 'cooldown blocks the second dive');
});

test('illegal acts change nothing', () => {
  const o = sim(engine, def(), ['h1', 'b1'], 3);
  const s = o.s as FlagsState;
  const before = JSON.stringify(s);
  o.act('h1', { a: 'dance' });
  o.act('h1', { a: 'dive', n: NaN });
  o.act('nobody', { a: 'dive' });
  o.act('b1', { a: 'dive' }); // not your rush yet, still waiting
  assert.equal(JSON.stringify(s), before);
  noNaN(s);
});

test('leave mid-round for every role keeps the round going', () => {
  for (const leaver of ['h1', 'b1', 'b2']) {
    const o = sim(engine, def(), ['h1', 'b1', 'b2', 'b3'], 9);
    engine.leave(o.s, leaver, o.ctx);
    o.tick(50);
    noNaN(o.s);
    assert.ok(o.winners === null || Array.isArray(o.winners));
  }
  // The last one standing takes it: h1 walks out, b1 holds the sand.
  const o = sim(engine, def(), ['h1', 'b1'], 9);
  engine.leave(o.s, 'h1', o.ctx);
  o.tick(2);
  assert.deepEqual(o.winners, ['b1']);
});

test('all-computer games end with one winner inside secs', () => {
  for (const seed of [1, 2, 3]) {
    const o = sim(engine, def(120), ['b1', 'b2', 'b3', 'b4'], seed);
    let n = 0;
    while (!o.winners && n++ < 4000) o.tick(2);
    assert.ok(o.winners, `seed ${seed} finished`);
    assert.equal(o.winners!.length, 1);
    assert.ok(['b1', 'b2', 'b3', 'b4'].includes(o.winners![0] as string));
    noNaN(o.s);
  }
});

test('5-seed fuzz of random acts: no exception, no NaN', () => {
  for (let seed = 1; seed <= 5; seed++) {
    const o = sim(engine, def(60), ['h1', 'b1', 'b2'], seed);
    let r = seed * 7919 + 13;
    const next = (): number => { r = (r * 1103515245 + 12345) & 0x7fffffff; return r / 0x7fffffff; };
    for (let i = 0; i < 600 && !o.winners; i++) {
      const id = ['h1', 'b1', 'b2', 'zzz'][Math.floor(next() * 4)] as string;
      o.act(id, { a: next() < 0.7 ? 'dive' : 'zzz', n: next() * 4 });
      if (next() < 0.5) {
        const p = o.pos.get(id);
        if (p && engine.canMove(o.s, id)) { p.z += RUN * 0.1; p.speed = RUN; }
      }
      o.tick();
    }
    noNaN(o.s);
    JSON.parse(JSON.stringify(engine.view(o.s, def(60))));
  }
});

test('computer vs scripted human balance is 30-70% (40 duels)', () => {
  // Mirror match: the human reacts like a good bot and runs straight at the
  // nearest free flag, diving when close. Starts are symmetric, so a duel is
  // close to a coin flip.
  let humanWins = 0;
  const ROUNDS = 40;
  for (let r = 0; r < ROUNDS; r++) {
    let t = (1000 + r) * 2654435761 % 4294967296;
    const trng = (): number => { t = (Math.imul(t, 1103515245) + 12345) & 0x7fffffff; return t / 0x7fffffff; };
    const o = sim(engine, def(60), ['h0', 'b0'], 1000 + r);
    const me = o.pos.get('h0')!;
    let react = 0.2 + trng() * 0.3;
    let guard = 0;
    while (!o.winners && guard++ < 900) {
      const s = o.s as FlagsState;
      if (s.phase === 'rush') {
        if (react > 0) { react -= 0.1; me.speed = 0; }
        if (react <= 0) {
          let bx = Infinity, tx = 0, tz = 0;
          for (const f of s.flags) {
            if (f.taken) continue;
            const dd = Math.hypot(me.x - f.x, me.z - f.z);
            if (dd < bx) { bx = dd; tx = f.x; tz = f.z; }
          }
          if (bx < Infinity) {
            const dx = tx - me.x, dz = tz - me.z;
            const dd = Math.hypot(dx, dz) || 1;
            me.x += (dx / dd) * RUN * 0.92 * 0.1;
            me.z += (dz / dd) * RUN * 0.92 * 0.1;
            me.speed = RUN * 0.92;
            // Dive range is measured after the stride, like the bots do.
            if (Math.hypot(tx - me.x, tz - me.z) < 3.5) o.act('h0', { a: 'dive' });
          }
        }
      }
      o.tick();
    }
    if (o.winners && o.winners[0] === 'h0') humanWins++;
  }
  const share = humanWins / ROUNDS;
  assert.ok(share >= 0.3 && share <= 0.7, `human won ${humanWins}/${ROUNDS}`);
});
