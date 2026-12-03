// Gena hockey rules, verified against the real simulation.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sim } from './testkit.ts';
import { engine, GOAL_Z, type HockeyState } from './hockey.ts';
import { RUN } from '../protocol.ts';
import type { GameDef } from './types.ts';

function def(secs = 120): GameDef {
  return {
    id: 'gena', engine: 'hockey', name: 'Gena', localName: 'ገና',
    blurb: 'x', how: [], opts: {}, seats: [2, 8], fill: 6, secs,
  };
}

// A scripted person: steers toward the ball every tick but only swings about
// every 0.3 s, like someone watching and timing it.
function playHuman(o: ReturnType<typeof sim<HockeyState>>, id: string, rng: () => number, tick: number): void {
  const s = o.s as Tossless;
  const p = o.ctx.pos.get(id);
  if (!p || s.over) return;
  const team = s.teams[id] === 'B' ? 'B' : 'A';
  const dx = s.ball.x - p.x, dz = s.ball.z - p.z;
  const d = Math.hypot(dx, dz);
  if (d > 0.7) {
    const step = Math.min(d, RUN * 0.85 * 0.1);
    o.ctx.move(id, p.x + (dx / (d || 1)) * step, p.z + (dz / (d || 1)) * step);
  }
  if (d < 2.8 && tick % 3 === 0) {
    const gz = team === 'A' ? GOAL_Z : -GOAL_Z;
    const yaw = Math.atan2(0 - p.x, gz - p.z) + (rng() - 0.5) * 0.3;
    o.act(id, { a: 'hit', yaw, power: 0.5 + rng() * 0.4 });
  }
}
type Tossless = HockeyState;

test('hockey: hitting the ball into the goal scores', () => {
  const o = sim(engine, def(), ['h1', 'h2']);
  const s = o.s as HockeyState;
  assert.equal(s.teams.h1, 'A');
  assert.equal(s.teams.h2, 'B');
  // Park the striker behind the ball, facing team A's goal (+z); the other
  // end is empty so nobody can intercept.
  o.ctx.move('h1', 0, 2);
  o.ctx.move('h2', -8, -11);
  s.ball = { x: 0, z: 3, vx: 0, vz: 0 };
  o.act('h1', { a: 'hit', yaw: 0, power: 1 });
  let guard = 0;
  while (s.scoreA === 0 && guard++ < 60) o.tick(1);
  assert.equal(s.scoreA, 1);
  assert.deepEqual([s.ball.x, s.ball.z], [0, 0]); // kickoff resets
});

test('hockey: walking into the ball pushes it; far hits whiff', () => {
  const o = sim(engine, def(), ['h1', 'b1']);
  const s = o.s as HockeyState;
  s.ball = { x: 0, z: 0, vx: 0, vz: 0 };
  o.ctx.move('h1', 0.5, 0);
  o.tick(5);
  assert.ok(Math.hypot(s.ball.x, s.ball.z) > 0.01, 'the ball was shoved');
  const before = { ...s.ball };
  o.ctx.move('h1', 10, 10);
  o.act('h1', { a: 'hit', yaw: 0, power: 1 });
  assert.deepEqual({ ...s.ball }, before); // too far: no touch
});

test('hockey: first to 5 wins the match', () => {
  const o = sim(engine, def(600), ['h1', 'h2']);
  const s = o.s as HockeyState;
  for (let k = 0; k < 5; k++) {
    o.ctx.move('h1', 0, 2);
    o.ctx.move('h2', -8, -11);
    s.ball = { x: 0, z: 3, vx: 0, vz: 0 };
    o.act('h1', { a: 'hit', yaw: 0, power: 1 });
    let guard = 0;
    while (s.scoreA === k && guard++ < 60) o.tick(1);
  }
  const champs = o.winners ?? [];
  assert.ok(champs.includes('h1'), 'match ends at 5');
});

test('hockey: illegal acts are rejected silently', () => {
  const o = sim(engine, def(), ['h1', 'b1']);
  const s = o.s as HockeyState;
  const before = JSON.stringify(s.ball);
  o.act('h1', { a: 'dance' });
  o.act('h1', { a: 'hit', yaw: NaN, power: 0.5 });
  o.act('h1', { a: 'hit', yaw: 0, power: 5 });
  o.act('ghost', { a: 'hit', yaw: 0, power: 0.5 });
  assert.equal(JSON.stringify(s.ball), before);
  assert.equal(engine.canMove(s, 'h1'), true);
});

test('hockey: leave mid-round for every role', () => {
  const o = sim(engine, def(), ['h1', 'b1', 'b2']);
  const s = o.s as HockeyState; // h1: A, b1: B, b2: A
  o.ctx.ids = o.ctx.ids.filter((i) => i !== 'b1');
  engine.leave(s, 'b1', o.ctx); // team B empties: the rest take it
  o.tick(1);
  assert.deepEqual([...(o.winners ?? [])].sort(), ['b2', 'h1'].sort());
  const o2 = sim(engine, def(), ['h1', 'b1', 'b2', 'b3']);
  const s2 = o2.s as HockeyState;
  engine.leave(s2, 'b3', o2.ctx); // one winger leaves: the match goes on
  o2.tick(5);
  assert.equal(o2.winners, null);
  assert.ok(o2.s.teams['h1']);
});

test('hockey: all-computer rounds finish with sane winners within secs', () => {
  const o = sim(engine, def(120), ['b1', 'b2', 'b3', 'b4', 'b5', 'b6']);
  let n = 0;
  while (!o.winners && n++ < 1300) o.tick(1);
  const wb = o.winners ?? [];
  assert.ok(wb.length > 0, 'bots finish');
  const s = o.s as HockeyState;
  assert.ok(Number.isFinite(s.scoreA) && Number.isFinite(s.scoreB));
});

test('hockey: 5-seed fuzz of random acts has no exception or NaN', () => {
  for (let seed = 1; seed <= 5; seed++) {
    const o = sim(engine, def(90), ['h1', 'b1', 'b2', 'b3'], seed);
    let rngS = seed * 577 + 11;
    const rng = () => (rngS = (rngS * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 950 && !o.winners; i++) {
      const who = ['h1', 'b1', 'b2', 'b3'][Math.floor(rng() * 4)] as string;
      const kind = rng();
      if (kind < 0.5) o.act(who, { a: 'hit', yaw: (rng() - 0.5) * 7, power: rng() * 1.5 - 0.2 });
      else if (kind < 0.6) o.act(who, { a: 'hit', yaw: NaN, power: Infinity });
      else if (kind < 0.7) o.act(who, { a: 'jump' });
      else {
        const p = o.ctx.pos.get(who);
        if (p) o.ctx.move(who, p.x + (rng() - 0.5) * 8, p.z + (rng() - 0.5) * 8);
      }
      o.tick(1);
    }
    const s = o.s as HockeyState;
    assert.ok([s.ball.x, s.ball.z, s.ball.vx, s.ball.vz, s.scoreA, s.scoreB].every(Number.isFinite), `finite seed ${seed}`);
  }
});

test('hockey: computer vs scripted-human balance is 30-70%', () => {
  let humanWins = 0;
  const ROUNDS = 20;
  for (let r = 1; r <= ROUNDS; r++) {
    const o = sim(engine, def(90), ['h1', 'b1', 'b2', 'b3'], r * 91 + 3);
    let s = r * 17 + 1;
    const rng = () => (s = (s * 16807) % 2147483647) / 2147483647;
    let guard = 0;
    while (!o.winners && guard++ < 950) {
      playHuman(o, 'h1', rng, guard);
      o.tick(1);
    }
    const wt = o.winners ?? [];
    assert.ok(wt.length > 0);
    if (wt.includes('h1')) humanWins++;
  }
  const rate = humanWins / ROUNDS;
  assert.ok(rate >= 0.3 && rate <= 0.7, `human win rate ${rate} in 30-70%`);
});
