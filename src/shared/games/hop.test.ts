// Hop engine rules, verified against the real simulation.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sim } from './testkit.ts';
import { engine, expected, type HopState } from './hop.ts';
import type { GameDef } from './types.ts';

function def(cells = 'engklek', secs = 120): GameDef {
  return {
    id: 'engklek', engine: 'hop', name: 'Engklek', localName: 'Engklek',
    blurb: 'x', how: [], opts: { cells }, seats: [2, 6], fill: 4, secs,
  };
}

// A careful person: steady pace, correct pattern, but an occasional slip.
function playHuman(o: ReturnType<typeof sim<HopState>>, id: string, rng: () => number): void {
  const s = o.s as HopState;
  const p = s.ps[id];
  if (!p || p.done || s.over) return;
  if (p.stage === 'throw') {
    const open = s.layout.map((_, i) => i).find((i) => !p.cleared.includes(i));
    if (open !== undefined) o.act(id, { a: 'stone', n: open });
  } else if (rng() < 0.08) {
    o.act(id, { a: 'hop', n: expected(s, p) + 1 }); // a human slip
  } else {
    const want = expected(s, p);
    const cell = s.layout[want];
    o.act(id, { a: 'hop', n: want, m: cell ? cell.feet : 1 });
  }
}

test('hop: full cycle clears the stone cell', () => {
  const o = sim(engine, def(), ['h1']);
  const s = o.s as HopState;
  o.act('h1', { a: 'stone', n: 2 });
  assert.equal(s.ps.h1?.stage, 'hop');
  // Out: -1 -> 0 -> 1 -> (skip 2) -> 3 -> 4 -> 5 -> 6 -> 7(top).
  const outSeq = [0, 1, 3, 4, 5, 6, 7];
  for (const n of outSeq) {
    assert.equal(expected(s, s.ps.h1 as never), n, `out hop to ${n}`);
    o.act('h1', { a: 'hop', n, m: s.layout[n]?.feet ?? 1 });
  }
  assert.equal(s.ps.h1?.dir, 'back');
  // Back: 6 -> 5 -> 4 -> 3 -> (land 2, pickup) -> 1 -> 0 -> -1 home.
  for (const n of [6, 5, 4, 3, 2, 1, 0, -1]) {
    assert.equal(expected(s, s.ps.h1 as never), n, `back hop to ${n}`);
    o.act('h1', { a: 'hop', n });
  }
  assert.deepEqual(s.ps.h1?.cleared, [2]);
  assert.equal(s.ps.h1?.stage, 'throw');
});

test('hop: view data has every player after start and after a JSON round trip', () => {
  const o = sim(engine, def(), ['h1', 'h2', 'b1']);
  const check = (v: { data: unknown }): void => {
    const d = v.data as { order: string[]; players: Record<string, unknown> };
    assert.ok(d && Array.isArray(d.order) && d.players);
    for (const id of (o.s as HopState).order) assert.ok((d.players as Record<string, unknown>)[id], `entry for ${id}`);
  };
  check(engine.view(o.s as HopState, def()));
  o.tick(30);
  check(engine.view(o.s as HopState, def()));
  check(JSON.parse(JSON.stringify(engine.view(o.s as HopState, def()))) as { data: unknown });
});

test('hop: mistakes end the turn', () => {
  const o = sim(engine, def(), ['h1']);
  const s = o.s as HopState;
  o.act('h1', { a: 'stone', n: 0 });
  o.act('h1', { a: 'hop', n: 5 }); // wrong cell
  assert.equal(s.ps.h1?.faults, 1);
  assert.equal(s.ps.h1?.stage, 'throw');
  assert.deepEqual(s.ps.h1?.cleared, []);
  // Wrong feet also faults.
  o.act('h1', { a: 'stone', n: 3 });
  const w = expected(s, s.ps.h1 as never);
  const cell = s.layout[w] as { feet: 1 | 2 };
  o.act('h1', { a: 'hop', n: w, m: cell.feet === 1 ? 2 : 1 });
  assert.equal(s.ps.h1?.faults, 2);
});

test('hop: layouts differ per country', () => {
  for (const [cells, len] of [['engklek', 8], ['amarelinha', 8], ['suwe', 5], ['segno', 7], ['klassiki', 10]] as const) {
    const o = sim(engine, def(cells), ['h1']);
    assert.equal((o.s as HopState).layout.length, len, cells);
  }
  const o = sim(engine, def('amarelinha'), ['h1']);
  const last = (o.s as HopState).layout.at(-1);
  assert.ok(last?.label.includes('u'));
  const s2 = sim(engine, def('segno'), ['h1']);
  assert.ok((s2.s as HopState).layout[0]?.label.includes('Mon'));
});

test('hop: illegal acts are rejected silently', () => {
  const o = sim(engine, def(), ['h1']);
  const s = o.s as HopState;
  const before = JSON.stringify(s.ps.h1);
  o.act('h1', { a: 'dance' });
  o.act('ghost', { a: 'stone', n: 1 });
  o.act('h1', { a: 'stone', n: 99 }); // out of range
  o.act('h1', { a: 'hop', n: 0 }); // not in hop stage
  assert.equal(JSON.stringify(s.ps.h1), before);
  o.act('h1', { a: 'stone', n: NaN });
  assert.equal(JSON.stringify(s.ps.h1), before);
  assert.equal(engine.canMove(s, 'h1'), false);
});

test('hop: leave mid-round for every role', () => {
  const o = sim(engine, def(), ['h1', 'h2', 'b1']);
  const s = o.s as HopState;
  o.act('h1', { a: 'stone', n: 1 });
  o.ctx.ids = o.ctx.ids.filter((i) => i !== 'h1');
  engine.leave(s, 'h1', o.ctx);
  assert.ok(!s.order.includes('h1'));
  o.tick(10);
  assert.equal(o.winners, null);
  engine.leave(s, 'h2', o.ctx);
  engine.leave(s, 'b1', o.ctx);
  o.tick(1);
  assert.deepEqual(o.winners, []);
});

test('hop: all-computer rounds finish with sane winners within secs', () => {
  for (const cells of ['engklek', 'amarelinha', 'suwe', 'segno', 'klassiki']) {
    const o = sim(engine, def(cells, 150), ['b1', 'b2', 'b3']);
    let n = 0;
    while (!o.winners && n++ < 1600) o.tick(1);
    const wb = o.winners ?? [];
    assert.ok(wb.length > 0, `bots finish ${cells}`);
    for (const w of wb) assert.ok(['b1', 'b2', 'b3'].includes(w));
    const s = o.s as HopState;
    for (const id of Object.keys(s.ps)) {
      assert.ok(s.ps[id]?.cleared.every(Number.isFinite));
    }
  }
});

test('hop: 5-seed fuzz of random acts has no exception or NaN', () => {
  for (let seed = 1; seed <= 5; seed++) {
    const o = sim(engine, def('engklek', 90), ['h1', 'b1', 'b2'], seed);
    let rngS = seed * 331 + 7;
    const rng = () => (rngS = (rngS * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 900 && !o.winners; i++) {
      const who = ['h1', 'b1', 'b2'][Math.floor(rng() * 3)] as string;
      const kind = rng();
      if (kind < 0.5) o.act(who, { a: 'stone', n: Math.floor(rng() * 12 - 2) });
      else if (kind < 0.9) o.act(who, { a: 'hop', n: Math.floor(rng() * 12 - 2), m: rng() < 0.5 ? 1 : 2 });
      else o.act(who, { a: 'hop', n: NaN, m: Infinity });
      o.tick(1);
    }
    const s = o.s as HopState;
    for (const id of Object.keys(s.ps)) {
      const p = s.ps[id] as never as { cleared: number[]; faults: number };
      assert.ok(p.cleared.every(Number.isFinite) && Number.isFinite(p.faults), `finite seed ${seed}`);
    }
  }
});

test('hop: computer vs scripted-human balance is 30-70%', () => {
  let humanWins = 0;
  const ROUNDS = 24;
  for (let r = 1; r <= ROUNDS; r++) {
    const o = sim(engine, def('suwe', 100), ['h1', 'b1', 'b2'], r * 77 + 3);
    let s = r * 5 + 1;
    const rng = () => (s = (s * 16807) % 2147483647) / 2147483647;
    let guard = 0;
    while (!o.winners && guard++ < 1100) {
      if (guard % 10 === 0) playHuman(o, 'h1', rng);
      o.tick(1);
    }
    const wt = o.winners ?? [];
    assert.ok(wt.length > 0);
    if (wt.includes('h1')) humanWins++;
  }
  const rate = humanWins / ROUNDS;
  assert.ok(rate >= 0.3 && rate <= 0.7, `human win rate ${rate} in 30-70%`);
});

test('hop: brisk every-tick perfect play never wobbles out', () => {
  // A phone player taps fast. Perfect pattern at full speed must not fault:
  // balance settles between hops, so only frantic mashing wobbles.
  const o = sim(engine, def('suwe', 120), ['h1', 'b1'], 9);
  for (let i = 0; i < 300 && !o.winners; i++) {
    const s = o.s as HopState;
    const p = s.ps['h1'];
    if (p && !p.done) {
      if (p.stage === 'throw') {
        const open = s.layout.map((_, k) => k).find((k) => !p.cleared.includes(k));
        if (open !== undefined) o.act('h1', { a: 'stone', n: open });
      } else {
        const want = expected(s, p);
        const cell = s.layout[want];
        o.act('h1', { a: 'hop', n: want, m: cell ? cell.feet : 1 });
      }
    }
    o.tick();
  }
  const p = (o.s as HopState).ps['h1'];
  assert.equal(p?.faults ?? -1, 0, 'perfect brisk play takes no faults');
  assert.ok((p?.cleared.length ?? 0) > 0, 'brisk play clears cells');
});

test('hop: a table where nobody acts ends early on progress', () => {
  const o = sim(engine, def('engklek', 150), ['h1', 'h2'], 4);
  let n = 0;
  while (!o.winners && n++ < 1500) o.tick();
  assert.ok(o.winners, 'the AFK round ends');
  assert.ok(o.ctx.t < 120, `ends before the clock runs out, at ${o.ctx.t}s`);
});
