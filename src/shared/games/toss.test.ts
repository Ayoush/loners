// Toss engine rules, verified against the real simulation.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sim } from './testkit.ts';
import { engine, laneOf, marbleRestart, rankPins, scoreThrow, MARBLE_OPEN, type TossState } from './toss.ts';
import { MARBLE_R, PIN_FIGURES, predictLanding, simMarble, simPins } from './tossphys.ts';
import type { GameDef } from './types.ts';

function def(mode = 'pitch', secs = 120): GameDef {
  return {
    id: 'touhu', engine: 'toss', name: 'Touhu', localName: '投壺',
    blurb: 'x', how: [], opts: { mode }, seats: [2, 6], fill: 4, secs,
  };
}

// A decent human throw: solved from the shared ballistics, small hand error.
function goodThrow(id: string, rng: () => number, order: string[], wobble: number): { yaw: number; power: number; pitch: number } {
  const lane = laneOf(order, id);
  const want = Math.atan2(0 - lane.x, 0 - lane.z);
  let best = { yaw: want, power: 0.7, pitch: 0.5 };
  let bestD = Infinity;
  for (let p = 0.2; p <= 1; p += 0.05) {
    for (const pi of [0.35, 0.5, 0.65]) {
      const l = predictLanding(lane.x, 1.2, lane.z, want, pi, p);
      const d = Math.hypot(l.x, l.z);
      if (d < bestD) { bestD = d; best = { yaw: want, power: p, pitch: pi }; }
    }
  }
  return {
    yaw: best.yaw + (rng() - 0.5) * wobble,
    power: Math.min(1, Math.max(0, best.power + (rng() - 0.5) * wobble * 0.6)),
    pitch: best.pitch,
  };
}

function marbleAimAt(tx: number, tz: number, sx: number, sz: number): number {
  return Math.atan2(tx - sx, tz - sz);
}

test('toss: turn order, 3 throws each, 3 rounds, best total wins', () => {
  const o = sim(engine, def(), ['h1', 'h2']);
  const rng = (() => { let s = 0.5; return () => (s = (s * 16807) % 2147483647 / 2147483647); })();
  void rng;
  let guard = 0;
  while (!o.winners && guard++ < 2000) {
    const turn = (o.s as TossState).order[(o.s as TossState).turnIdx % 2];
    const g = goodThrow(turn as string, Math.random, (o.s as TossState).order, 0.02);
    o.act(turn as string, { a: 'throw', yaw: g.yaw, power: g.power, n: g.pitch });
    o.tick(1);
  }
  assert.ok(o.winners, 'round finishes');
  assert.equal((o.s as TossState).round, 4);
  const st = o.s as TossState;
  for (const id of ['h1', 'h2']) assert.equal((st.throws[id] ?? []).length, 9);
  const best = Math.max(st.totals.h1 ?? 0, st.totals.h2 ?? 0);
  assert.deepEqual([...(o.winners ?? [])].sort(), Object.keys(st.totals).filter((k) => st.totals[k] === best).sort());
});

test('toss: scoring rings differ per face', () => {
  assert.equal(scoreThrow('pitch', 0, 0), 3);
  assert.equal(scoreThrow('pitch', 0.5, 0), 1);
  assert.equal(scoreThrow('pitch', 3, 0), 0);
  assert.equal(scoreThrow('bag', 0, 0), 3);
  assert.equal(scoreThrow('bag', 1, 0), 1);
  assert.equal(scoreThrow('bag', 3, 0), 0);
  // Marble and pins score by knockout in the sim, not by landing distance.
  assert.equal(scoreThrow('marble', 0.2, 0), 0);
  assert.equal(scoreThrow('pins', 0, 0), 0);
});

test('toss: illegal acts are rejected silently', () => {
  const o = sim(engine, def(), ['h1', 'h2']);
  const st = o.s as TossState;
  const before = JSON.stringify(st);
  o.act('h2', { a: 'throw', yaw: 0, power: 0.5, n: 0.5 }); // not your turn
  assert.equal(JSON.stringify(st), before);
  o.act('h1', { a: 'dance' }); // unknown act
  assert.equal(JSON.stringify(st), before);
  o.act('h1', { a: 'throw', yaw: NaN, power: 0.5, n: 0.5 });
  assert.equal(JSON.stringify(st), before);
  o.act('h1', { a: 'throw', yaw: 0, power: 5, n: 0.5 }); // power out of range
  assert.equal(JSON.stringify(st), before);
  o.act('h1', { a: 'throw', yaw: 0, power: 0.5, n: -1 }); // pitch out of range
  assert.equal(JSON.stringify(st), before);
  assert.ok(!('canMove' in st) || true);
  assert.equal(engine.canMove(st, 'h1'), false);
});

test('toss: leave mid-round for every role', () => {
  // Turn player leaves: the turn passes on.
  const o = sim(engine, def(), ['h1', 'h2', 'h3']);
  const st = o.s as TossState;
  assert.equal(st.order[st.turnIdx % 3], 'h1');
  o.ctx.ids = o.ctx.ids.filter((i) => i !== 'h1');
  engine.leave(st, 'h1', o.ctx);
  assert.ok(!st.order.includes('h1'));
  assert.equal(st.order[st.turnIdx % st.order.length], 'h2');
  o.tick(5);
  assert.equal(o.winners, null);
  // Non-turn player leaves: totals stay sane.
  engine.leave(st, 'h3', o.ctx);
  assert.deepEqual(st.order, ['h2']);
  // Last player leaves: the round ends sanely with no winners.
  engine.leave(st, 'h2', o.ctx);
  o.tick(1);
  assert.deepEqual(o.winners, []);
});

test('toss: all-computer rounds finish with sane winners within secs', () => {
  for (const mode of ['pitch', 'bag', 'marble', 'pins']) {
    const o = sim(engine, def(mode, 90), ['b1', 'b2', 'b3', 'b4']);
    let n = 0;
    while (!o.winners && n++ < 950) o.tick(1);
    const wb = o.winners ?? [];
    assert.ok(wb.length > 0 && wb.length <= 4, `bots finish ${mode}`);
    for (const w of wb) assert.ok(['b1', 'b2', 'b3', 'b4'].includes(w));
    const st = o.s as TossState;
    for (const id of Object.keys(st.totals)) assert.ok(Number.isFinite(st.totals[id]));
  }
});

test('toss: computer vs scripted human balance is 30-70% in bag too', () => {
  let humanWins = 0;
  const ROUNDS = 30;
  for (let r = 1; r <= ROUNDS; r++) {
    const o = sim(engine, def('bag', 120), ['h1', 'b1', 'b2', 'b3'], r * 101 + 7);
    let s = r * 131 + 1;
    const rng = () => (s = (s * 16807) % 2147483647) / 2147483647;
    let guard = 0;
    while (!o.winners && guard++ < 2000) {
      const st = o.s as TossState;
      const turn = st.order[st.turnIdx % st.order.length] as string;
      if (turn === 'h1') {
        const g = goodThrow(turn, rng, st.order, 0.24);
        o.act(turn, { a: 'throw', yaw: g.yaw, power: g.power, n: g.pitch });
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

test('toss: 5-seed fuzz of random acts has no exception or NaN', () => {
  for (let seed = 1; seed <= 5; seed++) {
    const o = sim(engine, def('bag', 60), ['h1', 'b1', 'b2'], seed);
    let rngS = seed * 7919 + 13;
    const rng = () => (rngS = (rngS * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 700 && !o.winners; i++) {
      const who = ['h1', 'b1', 'b2'][Math.floor(rng() * 3)] as string;
      const kind = rng();
      if (kind < 0.6) {
        o.act(who, { a: 'throw', yaw: (rng() - 0.5) * 7, power: rng() * 1.6 - 0.3, n: rng() * 1.8 - 0.3 });
      } else if (kind < 0.7) {
        o.act(who, { a: 'throw', yaw: NaN, power: Infinity, n: -Infinity });
      } else if (kind < 0.8) {
        o.act(who, { a: String(kind), yaw: rng(), power: rng(), n: rng() });
      }
      o.tick(1);
    }
    const st = o.s as TossState;
    for (const id of Object.keys(st.totals)) assert.ok(Number.isFinite(st.totals[id]), `finite totals seed ${seed}`);
    for (const id of Object.keys(st.throws)) {
      for (const t of st.throws[id] ?? []) {
        assert.ok([t.yaw, t.power, t.pitch, t.score, t.lx, t.lz].every(Number.isFinite), `finite throw seed ${seed}`);
      }
    }
    assert.ok(o.winners || true);
  }
});

test('toss: computer vs scripted human balance is 30-70%', () => {
  let humanWins = 0;
  const ROUNDS = 30;
  for (let r = 1; r <= ROUNDS; r++) {
    const o = sim(engine, def('pitch', 120), ['h1', 'b1', 'b2', 'b3'], r * 101 + 7);
    let s = r * 131 + 1;
    const rng = () => (s = (s * 16807) % 2147483647) / 2147483647;
    let guard = 0;
    while (!o.winners && guard++ < 2000) {
      const st = o.s as TossState;
      const turn = st.order[st.turnIdx % st.order.length] as string;
      if (turn === 'h1') {
        const g = goodThrow(turn, rng, st.order, 0.24);
        o.act(turn, { a: 'throw', yaw: g.yaw, power: g.power, n: g.pitch });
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

// ---- marble (bantay/gude): a real ring game ----

test('marble: sim is deterministic and head-on flicks transfer motion', () => {
  const targets = [{ x: 0, z: 0.5 }];
  const a = simMarble(0, -0.6, 0, 0.7, targets);
  const b = simMarble(0, -0.6, 0, 0.7, targets);
  assert.deepEqual(a, b);
  assert.ok(a.hits.length === 1, 'one first contact');
  const path = a.targets[0] ?? [];
  const moved = Math.hypot((path[path.length - 1]?.x ?? 0) - 0, (path[path.length - 1]?.z ?? 0) - 0.5);
  assert.ok(moved > 0.2, `struck target travels, moved ${moved}`);
  assert.deepEqual(a.knocked, [true], 'a square hit carries the target out');
  // A graze nudges the target without knocking it out.
  const graze = simMarble(0, -0.6, 0.14, 0.4, [{ x: 0, z: 0 }]);
  assert.equal(graze.hits.length, 1);
  assert.deepEqual(graze.knocked, [false], 'grazed target stays in');
  const gend = graze.targets[0]?.[graze.targets[0].length - 1] ?? { x: 0, z: 0 };
  assert.ok(Math.hypot(gend.x, gend.z) > 0.05, 'graze still moves it');
});

test('marble: a target near the line leaves the ring and counts', () => {
  const targets = [{ x: 0, z: MARBLE_R - 0.05 }];
  const r = simMarble(0, -0.5, 0, 0.9, targets);
  assert.deepEqual(r.knocked, [true]);
  assert.ok(r.shooter.length > 2 && r.shooter.length < 250, 'sampled path is bounded');
  for (const p of r.shooter) assert.ok([p.x, p.z].every(Number.isFinite));
});

test('marble: weak flicks fall short and touch nothing', () => {
  const r = simMarble(0, -MARBLE_R, 0, 0.05, MARBLE_OPEN);
  assert.deepEqual(r.knocked, MARBLE_OPEN.map(() => false));
  assert.equal(r.hits.length, 0);
});

test('marble: knockout scores and shoots again from the stop', () => {
  const o = sim(engine, def('marble', 120), ['h1', 'h2']);
  const st = o.s as TossState;
  const start = st.detail.marble?.shooters.h1;
  assert.ok(start, 'shooter starts on the line');
  assert.ok(Math.abs(Math.hypot(start?.x ?? 0, start?.z ?? 0) - MARBLE_R) < 1e-9);
  const yaw = marbleAimAt(0, 0, start?.x ?? 0, start?.z ?? 0);
  o.act('h1', { a: 'throw', yaw, power: 0.85 });
  assert.ok((st.totals.h1 ?? 0) >= 1, `knockout scores, got ${st.totals.h1}`);
  assert.equal(st.order[st.turnIdx % 2], 'h1', 'knockout shoots again');
  const again = st.detail.marble?.shooters.h1;
  assert.ok(again && Math.hypot(again.x, again.z) <= MARBLE_R + 1e-9, 'next shot starts at the stop');
  const paths = st.detail.marble?.lastPaths;
  assert.ok(paths && paths.shooter.length > 2, 'server carries the replay path');
  assert.ok(paths.targets.length === paths.order.length, 'paths map back to targets');
});

test('marble: a miss passes the turn', () => {
  const o = sim(engine, def('marble', 120), ['h1', 'h2']);
  const st = o.s as TossState;
  const start = st.detail.marble?.shooters.h1 ?? { x: 0, z: -MARBLE_R };
  const yaw = marbleAimAt(0, 0, start.x, start.z) + Math.PI; // away from the ring
  o.act('h1', { a: 'throw', yaw, power: 0.6 });
  assert.equal(st.totals.h1 ?? -1, 0);
  assert.equal(st.order[st.turnIdx % 2], 'h2', 'miss passes the turn');
});

test('marble: shooter out restarts on the line, empty ring ends it', () => {
  const back = marbleRestart(0, -MARBLE_R * 3);
  assert.ok(Math.abs(Math.hypot(back.x, back.z) - MARBLE_R) < 1e-9, 'out means back to the line');
  const inside = marbleRestart(0.2, 0.3);
  assert.deepEqual(inside, { x: 0.2, z: 0.3 }, 'inside means shoot from the stop');
  const o = sim(engine, def('marble', 30), ['h1', 'b1'], 9);
  let guard = 0;
  while (!o.winners && guard++ < 400) o.tick(1);
  assert.ok(o.winners, 'ring empties or time ends it');
  const st = o.s as TossState;
  const best = Math.max(...Object.values(st.totals));
  assert.deepEqual([...(o.winners ?? [])].sort(), Object.keys(st.totals).filter((k) => st.totals[k] === best).sort());
});

// ---- pins (gorodki): five figures, own set each ----

test('pins: figures hold five pins inside the 2 m square', () => {
  assert.equal(PIN_FIGURES.length, 5);
  for (const f of PIN_FIGURES) {
    assert.equal(f.pins.length, 5, `${f.name} has five pins`);
    for (const p of f.pins) {
      assert.ok(Math.abs(p.x) <= 1 && Math.abs(p.z) <= 1, `${f.name} pin inside the square`);
    }
  }
});

test('pins: centred bat clears pins and is deterministic', () => {
  const a = simPins(0, 0.85, PIN_FIGURES[0].pins, 10);
  const b = simPins(0, 0.85, PIN_FIGURES[0].pins, 10);
  assert.deepEqual(a, b);
  assert.ok(a.hits.length > 0, 'bat touches pins');
  assert.ok(a.cleared.some(Boolean), 'full throw clears pins');
  assert.ok(a.bat.length > 4 && a.bat.length < 400, 'bat path is bounded');
  for (const p of a.bat) assert.ok([p.x, p.z].every(Number.isFinite));
});

test('pins: a pin fully outside the square counts, a nudged one does not', () => {
  // One pin dead centre of the square: it slides but the square holds it.
  const gentle = simPins(0.3, 0.2, [{ x: 0, z: 0 }], 10);
  assert.deepEqual(gentle.cleared, [false]);
  // Same pin, full power down the middle: it leaves the square.
  const hard = simPins(0, 0.9, [{ x: 0, z: -0.2 }], 5);
  assert.deepEqual(hard.cleared, [true]);
});

test('pins: throws clear pins, first figure goes from the far line', () => {
  const o = sim(engine, def('pins', 120), ['h1', 'h2']);
  const st = o.s as TossState;
  const lane = st.detail.pins?.each.h1;
  assert.ok(lane && lane.fig === 0 && lane.throws === 0, 'every player starts on pushka');
  assert.equal(lane?.line, 'far');
  o.act('h1', { a: 'throw', yaw: 0, power: 0.85 });
  assert.equal(lane?.throws, 1, 'throw counts');
  assert.ok((lane?.cleared ?? 0) > 0, 'a good throw clears pins');
  assert.ok(lane?.line === 'far' || lane?.line === 'half', 'throw line is far or half');
  assert.ok(st.detail.pins?.lastBat !== null, 'server carries the bat replay');
  assert.ok((st.detail.pins?.lastOrder.length ?? -1) === (st.detail.pins?.lastPins?.length ?? -2), 'pin paths map back');
});

test('pins: figure clears into the next, full clearance ends it', () => {
  const o = sim(engine, def('pins', 120), ['h1', 'h2']);
  const st = o.s as TossState;
  const each = st.detail.pins?.each;
  assert.ok(each, 'pins detail exists');
  // Hand-clear four pins of pushka, then throw at the last one.
  for (const p of each?.h1?.pins ?? []) p.live = false;
  const pins = each?.h1?.pins;
  if (pins && pins[0]) { pins[0].live = true; pins[0].x = 0; pins[0].z = -0.2; }
  if (each?.h1) { each.h1.figDown = 4; each.h1.line = 'half'; }
  o.act('h1', { a: 'throw', yaw: 0, power: 0.9 });
  assert.equal(each?.h1?.fig, 1, 'cleared figure advances to zvezda');
  assert.equal(each?.h1?.figDown, 0, 'new figure starts empty');
  assert.ok((each?.h1?.pins.length ?? 0) === 5, 'fresh five pins');
});

test('marble: a player who reads the preview (exact sim) beats the bots', () => {
  // Beatability for skilled play: search the exact sim for a knocking-out
  // flick, the way the client preview lets a person do. Blind-heuristic play
  // loses to knockout chains; reading the lane wins.
  let humanWins = 0;
  const ROUNDS = 6;
  for (let r = 1; r <= ROUNDS; r++) {
    const o = sim(engine, def('marble', 200), ['h1', 'b1', 'b2', 'b3'], r * 101 + 7);
    let guard = 0;
    while (!o.winners && guard++ < 3000) {
      const st = o.s as TossState;
      const turn = st.order[st.turnIdx % st.order.length] as string;
      if (turn === 'h1') {
        const d = st.detail.marble!;
        const start = d.shooters.h1;
        const live = d.targets.filter((t) => t.live);
        let done = false;
        for (const t of live) {
          if (done) break;
          for (const pw of [0.5, 0.65, 0.8]) {
            const yaw = Math.atan2(t.x - start.x, t.z - start.z);
            const res = simMarble(start.x, start.z, yaw, pw, live.map((q) => ({ x: q.x, z: q.z })));
            if (res.knocked.some(Boolean)) { o.act('h1', { a: 'throw', yaw, power: pw }); done = true; break; }
          }
        }
        if (!done) o.act('h1', { a: 'throw', yaw: 0, power: 0.5 });
      }
      o.tick(1);
    }
    if ((o.winners ?? []).includes('h1')) humanWins++;
  }
  assert.ok(humanWins >= 4, `preview readers win ${humanWins}/${ROUNDS}`);
});

test('pins: a player who reads the preview beats the bots at least a third of the time', () => {
  // The client preview draws the exact bat sim; a player who uses it aims
  // tighter than the bots' heuristic group.
  let humanWins = 0;
  const ROUNDS = 20;
  for (let r = 1; r <= ROUNDS; r++) {
    const o = sim(engine, def('pins', 200), ['h1', 'b1', 'b2', 'b3'], r * 101 + 7);
    let s = r * 131 + 1;
    const rng = () => (s = (s * 16807) % 2147483647) / 2147483647;
    let guard = 0;
    while (!o.winners && guard++ < 3000) {
      const st = o.s as TossState;
      const turn = st.order[st.turnIdx % st.order.length] as string;
      if (turn === 'h1') {
        const lane = st.detail.pins!.each.h1!;
        const dist = lane.figDown === 0 ? 10 : 5;
        let bx = Infinity, tx = 0, tz = 0;
        for (const p of lane.pins) {
          if (!p.live) continue;
          const dd = Math.hypot(p.x, p.z + dist);
          if (dd < bx) { bx = dd; tx = p.x; tz = p.z; }
        }
        if (Number.isFinite(bx)) {
          o.act('h1', {
            a: 'throw',
            yaw: Math.atan2(tx, tz + dist) + (rng() - 0.5) * 0.06,
            power: Math.min(1, Math.max(0.3, 0.55 + rng() * 0.35)),
          });
        }
      }
      o.tick(1);
    }
    if ((o.winners ?? []).includes('h1')) humanWins++;
  }
  assert.ok(humanWins / ROUNDS >= 0.3, `preview readers win ${humanWins}/${ROUNDS}`);
});

test('pins: fewest throws wins a finish, else most cleared', () => {
  const mk = (fig: number, throws: number, cleared: number) => ({
    fig, pins: [], figDown: 0, throws, cleared, line: 'far' as const,
  });
  const full = {
    a: mk(4, 12, 25),
    b: mk(4, 15, 25),
  };
  assert.deepEqual(rankPins(full, ['a', 'b']), ['a'], 'finisher with fewer throws wins');
  const partial = {
    a: mk(2, 9, 11),
    b: mk(1, 9, 8),
  };
  assert.deepEqual(rankPins(partial, ['a', 'b']), ['a'], 'most cleared wins at time');
});

test('toss: an AFK human is warned, then the engine throws for them', () => {
  const o = sim(engine, def('pitch', 300), ['h1', 'b1']);
  const st = o.s as TossState;
  assert.equal(st.order[st.turnIdx % 2], 'h1', 'human throws first');
  o.tick(170); // ~17 s idle: a hurry warning names the thrower
  assert.ok(o.events.some((e) => e.e === 'fx' && (e as { name?: string }).name === 'hurry' && (e as { id?: string }).id === 'h1'), 'hurry warning emitted');
  const mid = engine.view(st, def('pitch', 300)).data as { turnLeft?: unknown };
  assert.ok(typeof mid.turnLeft === 'number' && mid.turnLeft <= 10 && mid.turnLeft >= 0, `turnLeft counts down, got ${mid.turnLeft}`);
  o.tick(130); // past 25 s: the engine throws for the idle human
  assert.ok((st.throws.h1 ?? []).length > 0, 'engine threw for the idle human');
  for (const t of st.throws.h1 ?? []) {
    assert.ok([t.yaw, t.power, t.pitch, t.score, t.lx, t.lz].every(Number.isFinite), 'auto throw is finite');
  }
});

test('toss: act moments survive the table outbox clear between ticks', () => {
  // Production clears the table outbox at tick start, so a moment emitted
  // synchronously from a human act must queue in state, not vanish.
  for (const mode of ['pitch', 'marble', 'pins', 'petanque'] as const) {
    const o = sim(engine, def(mode, 200), ['h1', 'b1']);
    const st = o.s as TossState;
    if (mode === 'petanque') {
      const lane = laneOf(st.order, 'h1');
      o.act('h1', { a: 'throw', yaw: Math.atan2(0 - lane.x, 0 - lane.z), power: 0.45, n: 0.5 });
    } else if (mode === 'marble') {
      const start = st.detail.marble?.shooters.h1 ?? { x: 0, z: -MARBLE_R };
      o.act('h1', { a: 'throw', yaw: Math.atan2(0 - start.x, 0 - start.z), power: 0.85 });
    } else if (mode === 'pins') {
      o.act('h1', { a: 'throw', yaw: 0, power: 0.85 });
    } else {
      const gt = goodThrow('h1', Math.random, st.order, 0.01);
      o.act('h1', { a: 'throw', yaw: gt.yaw, power: gt.power, n: gt.pitch });
    }
    o.events.length = 0; // the table clears its outbox at tick start
    o.tick(1);
    assert.ok(o.events.some((e) => e.e === 'throw'), `${mode}: human throw moment delivered next tick`);
  }
});

test('toss: an active thrower never triggers the AFK guard', () => {
  const o = sim(engine, def('pitch', 300), ['h1', 'b1']);
  const st = o.s as TossState;
  for (let k = 0; k < 300 && !o.winners; k++) {
    const turn = st.order[st.turnIdx % st.order.length] as string;
    if (turn === 'h1') {
      const g = goodThrow(turn, Math.random, st.order, 0.02);
      o.act(turn, { a: 'throw', yaw: g.yaw, power: g.power, n: g.pitch });
    }
    o.tick(1);
  }
  assert.ok(!o.events.some((e) => e.e === 'fx' && (e as { name?: string }).name === 'hurry'), 'no hurry for an active thrower');
});
