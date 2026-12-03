// Rules tests for the cross engine (line guards + sharks), seeded, no IO.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sim, type Sim } from './testkit.ts';
import { engine, type CrossState } from './cross.ts';
import type { GameDef } from './types.ts';

function def(opts: GameDef['opts'] = {}, secs = 40): GameDef {
  return { id: 'gobak', engine: 'cross', name: 'Gobak Sodor', blurb: '', how: [], opts, seats: [4, 12], fill: 6, secs };
}

function play(o: Sim<CrossState>): void {
  o.tick(51);
  assert.equal(o.s.phase, 'play');
}

function walkTo(o: Sim<CrossState>, id: string, tx: number, tz: number, speed: number): void {
  const p = o.pos.get(id);
  if (!p) return;
  const dx = tx - p.x;
  const dz = tz - p.z;
  const d = Math.hypot(dx, dz);
  if (d < 1e-6) return;
  const k = Math.min(d, speed * 0.1);
  o.ctx.move(id, p.x + (dx / d) * k, p.z + (dz / d) * k);
}

function assertFinite(o: Sim<CrossState>): void {
  const seen: unknown[] = [o.s, ...o.pos.values()];
  const walk = (v: unknown): void => {
    if (typeof v === 'number') assert.ok(Number.isFinite(v), `NaN in state: ${v}`);
    else if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === 'object') Object.values(v).forEach(walk);
  };
  seen.forEach(walk);
}

test('lines: start splits teams and lines up the court', () => {
  const o = sim(engine, def(), ['h0', 'h1', 'b0', 'b1', 'b2', 'b3'], 3);
  assert.equal(o.s.phase, 'countdown');
  assert.equal(o.s.members.length, 6);
  assert.equal(o.s.attackers.length + o.s.guards.length, 6);
  for (const a of o.s.attackers) {
    assert.ok(Math.abs((o.pos.get(a)?.z ?? 99) + 11) < 0.01);
  }
  play(o);
});

test('lines: guards are pinned to their line', () => {
  const o = sim(engine, def(), ['h0', 'h1', 'b0', 'b1', 'b2', 'b3'], 4);
  play(o);
  const g = o.s.guards[0] as string;
  o.ctx.move(g, 5, 5);
  o.tick(1);
  const p = o.pos.get(g);
  assert.ok(Math.abs((p?.z ?? 99) - [-9, -3, 3, 9][o.s.guardLine[g] as number]!) < 0.2);
});

test('lines: touch sends the attacker out for the half', () => {
  const o = sim(engine, def(), ['h0', 'h1', 'b0', 'b1', 'b2', 'b3'], 5);
  play(o);
  const a = o.s.attackers[0] as string;
  const g = o.s.guards[0] as string;
  const gp = o.pos.get(g);
  o.ctx.move(a, gp!.x, gp!.z);
  o.tick(1);
  assert.ok(o.s.out.includes(a));
  assert.ok(o.events.some((e) => e.e === 'tag' && e.id === a));
  assert.equal(engine.canMove(o.s, a), false);
});

test('lines: far end and back scores a point', () => {
  const o = sim(engine, def(), ['h0', 'h1', 'b0', 'b1'], 6);
  play(o);
  const a = o.s.attackers[0] as string;
  for (let i = 0; i < 250 && (o.s.score[a] ?? 0) < 1; i++) {
    for (const g of o.s.guards) o.ctx.move(g, 6.5, o.pos.get(g)?.z ?? 0);
    const d = o.s.dir[a] ?? 1;
    walkTo(o, a, 0, d * 11.8, 4);
    o.tick(1);
  }
  assert.equal(o.s.score[a], 1);
});

test('lines: halves swap roles then the round ends', () => {
  const o = sim(engine, def(), ['h0', 'h1', 'b0', 'b1'], 7);
  play(o);
  const atk1 = [...o.s.attackers];
  o.s.halfT = 0.05;
  o.tick(1);
  assert.equal(o.s.half, 2);
  for (const a of atk1) assert.ok(o.s.guards.includes(a) || !o.s.members.includes(a));
  o.s.halfT = 0.05;
  o.tick(2);
  assert.equal(o.s.phase, 'over');
  assert.ok(o.winners && o.winners.length > 0);
});

test('lines: illegal acts are silently ignored', () => {
  const o = sim(engine, def(), ['h0', 'h1', 'b0', 'b1'], 8);
  play(o);
  const before = JSON.stringify(o.s);
  const bad: unknown[] = [
    { a: 'fly', x: 99, z: 99 },
    { a: '', n: -1 },
    { a: 'score', n: 100 },
    { x: NaN, z: Infinity },
    { a: 'tag', by: 'h0', id: 'b0' },
  ];
  for (const a of bad) o.act('h0', a as { a: string });
  o.act('ghost', { a: 'x' });
  o.tick(5);
  assert.ok(!o.events.some((e) => e.e === 'tag' && e.id === 'b0'));
  assertFinite(o);
  void before;
});

test('lines: leaving mid-round works for attacker, guard and roamer', () => {
  for (const role of ['attacker', 'guard', 'roamer'] as const) {
    const o = sim(engine, def(), ['h0', 'h1', 'b0', 'b1', 'b2', 'b3'], 9);
    play(o);
    const id = role === 'attacker' ? o.s.attackers[0] as string
      : role === 'roamer' ? (o.s.roamer as string) : o.s.guards.find((g) => g !== o.s.roamer) as string;
    engine.leave(o.s, id, o.ctx);
    o.tick(30);
    assertFinite(o);
    assert.ok(o.s.phase === 'play' || o.s.phase === 'over');
  }
});

test('lines: all-computer round finishes with sane winners in time', () => {
  const o = sim(engine, def({}, 30), ['b0', 'b1', 'b2', 'b3', 'b4', 'b5'], 11);
  const max = Math.ceil((30 + 12) / 0.1);
  for (let i = 0; i < max && !o.winners; i++) o.tick(1);
  assert.ok(o.winners && o.winners.length > 0, 'round did not finish');
  for (const w of o.winners as string[]) assert.ok(['b0', 'b1', 'b2', 'b3', 'b4', 'b5'].includes(w));
  assertFinite(o);
});

test('lines: 5-seed fuzz of random acts never throws or NaNs', () => {
  for (let seed = 21; seed < 26; seed++) {
    const o = sim(engine, def({}, 24), ['h0', 'h1', 'b0', 'b1', 'b2', 'b3'], seed);
    let rng = seed * 7919 + 13;
    const next = (): number => {
      rng = (Math.imul(rng, 1103515245) + 12345) & 0x7fffffff;
      return rng / 0x7fffffff;
    };
    for (let i = 0; i < 240 && !o.winners; i++) {
      o.act(['h0', 'h1', 'b0'][Math.floor(next() * 3)] as string, {
        a: ['x', 'run', 'tag', ''][Math.floor(next() * 4)] as string,
        n: next() * 10 - 5, x: next() * 40 - 20, z: next() * 40 - 20,
      });
      if (next() < 0.3) {
        const id = ['h0', 'h1'][Math.floor(next() * 2)] as string;
        walkTo(o, id, next() * 24 - 12, next() * 30 - 15, 5);
      }
      o.tick(1);
    }
    assertFinite(o);
  }
});

test('sharks: calls, tags, crossings and last-minnow win', () => {
  const o = sim(engine, def({ roamers: true }, 60), ['h0', 'h1', 'b0', 'b1', 'b2', 'b3'], 31);
  assert.ok(o.s.sharkIds.length >= 1 && o.s.sharkIds.length <= 2);
  play(o);
  o.s.callT = 0.2;
  o.tick(3);
  assert.ok(o.events.some((e) => e.e === 'fx' && (e as { name?: string }).name === 'call'));
  const m = o.s.minnows[0] as string;
  const sh = o.s.sharkIds[0] as string;
  o.ctx.move(m, 0, 0);
  o.ctx.move(sh, 0, 0.5);
  o.tick(1);
  assert.ok(!o.s.minnows.includes(m) && o.s.sharkIds.includes(m));
  const m2 = o.s.minnows[0] as string;
  o.s.callT = 999;
  for (let i = 0; i < 200 && o.s.phase === 'play' && (o.s.score[m2] ?? 0) < 1; i++) {
    const p = o.pos.get(m2);
    if (p && Math.abs(p.z) < 8) {
      for (const s2 of o.s.sharkIds) o.ctx.move(s2, 6, 0);
    }
    walkTo(o, m2, 0, 11, 5);
    o.tick(1);
  }
  assert.equal(o.s.score[m2], 1);
});

test('sharks: leaving works for shark and minnow; last minnow wins', () => {
  const o = sim(engine, def({ roamers: true }), ['h0', 'h1', 'b0', 'b1'], 32);
  play(o);
  engine.leave(o.s, o.s.sharkIds[0] as string, o.ctx);
  engine.leave(o.s, o.s.minnows[0] as string, o.ctx);
  o.tick(50);
  assertFinite(o);
  const o2 = sim(engine, def({ roamers: true }, 60), ['h0', 'h1', 'b0', 'b1'], 34);
  play(o2);
  while (o2.s.minnows.length > 1) engine.leave(o2.s, o2.s.minnows[0] as string, o2.ctx);
  o2.tick(2);
  assert.equal(o2.s.phase, 'over');
  assert.deepEqual(o2.s.winners, [...o2.s.minnows]);
});

test('sharks: all-computer round finishes in time', () => {
  const o = sim(engine, def({ roamers: true }, 30), ['b0', 'b1', 'b2', 'b3', 'b4'], 33);
  for (let i = 0; i < 420 && !o.winners; i++) o.tick(1);
  assert.ok(o.winners && o.winners.length > 0);
  assertFinite(o);
});

test('cross: humans hold 30-70% of points vs computers', () => {
  let hPts = 0;
  let bPts = 0;
  const rounds = 10;
  for (let r = 0; r < rounds; r++) {
    const o = sim(engine, def({}, 36), ['h0', 'h1', 'h2', 'b0', 'b1', 'b2'], 100 + r);
    for (let i = 0; i < 420 && !o.winners; i++) {
      if (o.s.phase === 'play') {
        for (const h of ['h0', 'h1', 'h2']) {
          if (o.s.attackers.includes(h) && !o.s.out.includes(h)) {
            const d = o.s.dir[h] ?? 1;
            let tx = (r % 2 === 0 ? -4 : 4);
            let tz = d * 11.8;
            const p = o.pos.get(h);
            for (const g of o.s.guards) {
              const q = o.pos.get(g);
              if (p && q) {
                const dd = Math.hypot(p.x - q.x, p.z - q.z);
                if (dd < 1.5 && dd > 1e-3) tx += ((p.x - q.x) / dd) * 1;
              }
            }
            walkTo(o, h, tx, tz, 2.8);
          } else if (o.s.guards.includes(h)) {
            if (h === o.s.roamer) {
              walkTo(o, h, 0, Math.sin(i / 25 + r * 2) * 10, 3.2);
            } else {
              const lz = [-9, -3, 3, 9][o.s.guardLine[h] ?? 0] ?? 0;
              walkTo(o, h, Math.sin(i / 25 + r * 2) * 5.5, lz, 3.2);
            }
          }
        }
      }
      o.tick(1);
    }
    assert.ok(o.winners, `round ${r} did not finish`);
    for (const h of ['h0', 'h1', 'h2']) hPts += o.s.score[h] ?? 0;
    for (const b of ['b0', 'b1', 'b2']) bPts += o.s.score[b] ?? 0;
    assertFinite(o);
  }
  assert.ok(hPts + bPts >= 5, `too few points to judge balance (H${hPts} B${bPts})`);
  const share = hPts / (hPts + bPts);
  assert.ok(share >= 0.3 && share <= 0.7, `human point share ${share} (H${hPts} B${bPts})`);
});

test('sharks: a leaver is dropped from the tag order and can never win', () => {
  const o = sim(engine, def({ roamers: true }), ['h1', 'b1', 'b2', 'b3'], 11);
  play(o);
  // Swimmers cross until the first tag lands in the order.
  let guard = 0;
  while (o.s.order.length === 0 && guard++ < 200) o.tick();
  assert.ok(o.s.order.length > 0, 'a tag landed first');
  const tagged = o.s.order[0] as string;
  engine.leave(o.s, tagged, o.ctx);
  assert.ok(!o.s.order.includes(tagged), 'tag order drops the leaver');
  let n = 0;
  while (!o.winners && n++ < 600) o.tick();
  const wb = o.winners ?? [];
  assert.ok(!wb.includes(tagged), 'a leaver never wins');
});
