// Rules tests for the flag engine (capture-the-flag + benteng), seeded, no IO.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sim, type Sim } from './testkit.ts';
import { engine, type FlagState } from './flag.ts';
import type { GameDef } from './types.ts';

function def(opts: GameDef['opts'] = {}, secs = 90): GameDef {
  return { id: 'flag', engine: 'flag', name: 'Capture the Flag', blurb: '', how: [], opts, seats: [4, 12], fill: 6, secs };
}

function play(o: Sim<FlagState>): void {
  o.tick(51);
  assert.equal(o.s.phase, 'play');
}

function walkTo(o: Sim<FlagState>, id: string, tx: number, tz: number, speed: number): void {
  const p = o.pos.get(id);
  if (!p) return;
  const dx = tx - p.x;
  const dz = tz - p.z;
  const d = Math.hypot(dx, dz);
  if (d < 1e-6) return;
  const k = Math.min(d, speed * 0.1);
  o.ctx.move(id, p.x + (dx / d) * k, p.z + (dz / d) * k);
}

function assertFinite(o: Sim<FlagState>): void {
  const walk = (v: unknown): void => {
    if (typeof v === 'number') assert.ok(Number.isFinite(v), 'NaN in state');
    else if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === 'object') Object.values(v).forEach(walk);
  };
  walk(o.s);
  o.pos.forEach(walk);
}

function teamOf(o: Sim<FlagState>, side: 'A' | 'B'): string[] {
  return side === 'A' ? o.s.teamA : o.s.teamB;
}

test('flag: steal the enemy flag home to capture', () => {
  const o = sim(engine, def(), ['h0', 'h1', 'b0', 'b1'], 3);
  assert.equal(o.s.mode, 'flag');
  play(o);
  const a = teamOf(o, 'A')[0] as string;
  for (let i = 0; i < 300 && o.s.flagB.carrier !== a; i++) {
    walkTo(o, a, o.s.flagB.x, o.s.flagB.z, 5);
    for (const b of teamOf(o, 'B')) o.ctx.move(b, 15, 8);
    o.tick(1);
  }
  assert.equal(o.s.flagB.carrier, a);
  for (let i = 0; i < 300 && o.s.caps.A < 1; i++) {
    walkTo(o, a, -4, 0, 5);
    for (const b of teamOf(o, 'B')) o.ctx.move(b, 15, 8);
    o.tick(1);
  }
  assert.equal(o.s.caps.A, 1);
  assert.ok(o.events.some((e) => e.e === 'fx' && (e as { name?: string }).name === 'capture'));
});

test('flag: tagged in the enemy half and you sit in jail', () => {
  const o = sim(engine, def(), ['h0', 'h1', 'b0', 'b1'], 4);
  play(o);
  const a = teamOf(o, 'A')[0] as string;
  const b = teamOf(o, 'B')[0] as string;
  o.ctx.move(a, 2, 0);
  o.ctx.move(b, 2.5, 0);
  o.tick(1);
  assert.ok(o.s.jailed.includes(a));
  assert.ok(o.events.some((e) => e.e === 'tag' && e.id === a));
  assert.equal(engine.canMove(o.s, a), false);
});

test('flag: a teammate touching the jail frees everyone', () => {
  const o = sim(engine, def(), ['h0', 'h1', 'b0', 'b1'], 5);
  play(o);
  const [a1, a2] = teamOf(o, 'A');
  const b = teamOf(o, 'B')[0] as string;
  o.ctx.move(a1, 2, 0);
  o.ctx.move(b, 2.5, 0);
  o.tick(1);
  assert.ok(o.s.jailed.includes(a1 as string));
  o.ctx.move(b as string, 15, -8);
  for (let i = 0; i < 200 && o.s.jailed.length > 0; i++) {
    walkTo(o, a2 as string, 13, 8, 5);
    o.tick(1);
  }
  assert.equal(o.s.jailed.length, 0);
  assert.ok(o.events.some((e) => e.e === 'free' && e.id === a1));
});

test('flag: third capture wins the round', () => {
  const o = sim(engine, def(), ['h0', 'h1', 'b0', 'b1'], 6);
  play(o);
  o.s.caps.A = 2;
  const a = teamOf(o, 'A')[0] as string;
  o.s.flagB.carrier = a;
  o.ctx.move(a, -4, 0);
  o.tick(1);
  assert.equal(o.s.phase, 'over');
  assert.deepEqual([...(o.s.winners as string[])].sort(), [...teamOf(o, 'A')].sort());
});

test('flag: most captures wins at time; tie takes everyone', () => {
  const o = sim(engine, def({}, 10), ['h0', 'h1', 'b0', 'b1'], 7);
  play(o);
  o.s.caps.A = 1;
  o.s.left = 0.5;
  for (let i = 0; i < 10 && !o.winners; i++) o.tick(1);
  assert.deepEqual([...(o.winners as string[])].sort(), [...teamOf(o, 'A')].sort());
});

test('flag: illegal acts are silently ignored', () => {
  const o = sim(engine, def(), ['h0', 'h1', 'b0', 'b1'], 8);
  play(o);
  o.act('h0', { a: 'capture', n: 99 });
  o.act('h0', { a: 'free' });
  o.act('ghost', { a: 'x', x: NaN, z: Infinity });
  o.tick(5);
  assertFinite(o);
  assert.equal(o.s.caps.A, 0);
  assert.equal(o.s.caps.B, 0);
});

test('flag: leaving works for carrier, prisoner and defender', () => {
  const o = sim(engine, def(), ['h0', 'h1', 'h2', 'b0', 'b1', 'b2'], 9);
  play(o);
  const a = teamOf(o, 'A')[0] as string;
  o.s.flagB.carrier = a;
  engine.leave(o.s, a, o.ctx);
  assert.equal(o.s.flagB.carrier, null);
  const a2 = teamOf(o, 'A')[0] as string;
  const b = teamOf(o, 'B')[0] as string;
  o.ctx.move(a2, 2, 0);
  o.ctx.move(b, 2.5, 0);
  o.tick(1);
  assert.ok(o.s.jailed.includes(a2));
  engine.leave(o.s, a2, o.ctx);
  engine.leave(o.s, b, o.ctx);
  o.tick(60);
  assertFinite(o);
  assert.ok(o.s.phase === 'play' || o.s.phase === 'over');
});

test('flag: all-computer rounds finish in time, both modes', () => {
  const modes: Array<GameDef['opts']> = [{}, { mode: 'base' }];
  for (const opts of modes) {
    const o = sim(engine, def(opts, 30), ['b0', 'b1', 'b2', 'b3', 'b4', 'b5'], 11);
    for (let i = 0; i < 420 && !o.winners; i++) o.tick(1);
    assert.ok(o.winners && o.winners.length > 0, `mode ${JSON.stringify(opts)} did not finish`);
    for (const w of o.winners as string[]) assert.ok(o.s.members.includes(w) || o.s.teamA.includes(w) || o.s.teamB.includes(w));
    assertFinite(o);
  }
});

test('flag: 5-seed fuzz of random acts never throws or NaNs', () => {
  for (let seed = 21; seed < 26; seed++) {
    const o = sim(engine, def(seed % 2 ? { mode: 'base' } : {}, 24), ['h0', 'h1', 'b0', 'b1', 'b2', 'b3'], seed);
    let rng = seed * 7919 + 13;
    const next = (): number => {
      rng = (Math.imul(rng, 1103515245) + 12345) & 0x7fffffff;
      return rng / 0x7fffffff;
    };
    for (let i = 0; i < 240 && !o.winners; i++) {
      o.act(['h0', 'h1', 'b0'][Math.floor(next() * 3)] as string, {
        a: ['x', 'capture', ''][Math.floor(next() * 3)] as string,
        n: next() * 10 - 5, x: next() * 40 - 20, z: next() * 40 - 20,
      });
      if (next() < 0.3) {
        const id = ['h0', 'h1'][Math.floor(next() * 2)] as string;
        walkTo(o, id, next() * 30 - 15, next() * 30 - 15, 5);
      }
      o.tick(1);
    }
    assertFinite(o);
  }
});

function baseDuo(seed: number): Sim<FlagState> {
  for (let s = seed; s < seed + 200; s++) {
    const o = sim(engine, def({ mode: 'base' }), ['h0', 'h1', 'b0', 'b1'], s);
    if ([...o.s.teamA].sort().join(',') === 'h0,h1') return o;
  }
  throw new Error('no split seed');
}

function pinB(o: Sim<FlagState>): void {
  for (const e of teamOf(o, 'B')) o.ctx.move(e, 0, 17);
}

test('base: whoever left home last tags; enemy post scores', () => {
  const o = baseDuo(12);
  assert.equal(o.s.mode, 'base');
  play(o);
  pinB(o);
  o.ctx.move('h0', -14, 0);
  o.tick(2);
  pinB(o);
  o.ctx.move('h0', 0, 0);
  o.tick(2);
  pinB(o);
  o.ctx.move('b0', 0.5, 0);
  o.tick(2);
  // h0 left its post last, so h0 is fresher and tags b0.
  assert.ok(o.s.prisoners.includes('b0'), `freshness failed: leftPost ${JSON.stringify(o.s.leftPost)}`);
  assert.ok(o.events.some((e) => e.e === 'tag' && e.id === 'b0' && (e as { by?: string }).by === 'h0'));
  engine.leave(o.s, 'b0', o.ctx);
  for (let i = 0; i < 300 && o.s.caps.B < 1; i++) {
    o.ctx.move('h0', -14, 0);
    o.ctx.move('h1', -14, 0);
    walkTo(o, 'b1', -14, 0, 5);
    o.tick(1);
  }
  assert.equal(o.s.caps.B, 1);
});

test('base: a teammate touching a prisoner frees them', () => {
  const o = baseDuo(40);
  play(o);
  pinB(o);
  o.ctx.move('h0', -14, 0);
  o.tick(2);
  pinB(o);
  o.ctx.move('h0', 0, 0);
  o.tick(2);
  pinB(o);
  o.ctx.move('b0', 0.5, 0);
  o.tick(2);
  assert.ok(o.s.prisoners.includes('b0'));
  const hp = o.pos.get('b0');
  if (!hp) throw new Error('prisoner has no position');
  const hx = hp.x;
  const hz = hp.z;
  o.ctx.move('b1', 0, 10);
  for (let i = 0; i < 200 && o.s.prisoners.length > 0; i++) {
    o.ctx.move('h0', -14, 0);
    o.ctx.move('h1', -14, 0);
    walkTo(o, 'b1', hx, hz, 5);
    o.tick(1);
  }
  assert.equal(o.s.prisoners.length, 0);
  assert.ok(o.events.some((e) => e.e === 'free'));
});

test('flag: humans take 30-70% of rounds vs computers', () => {
  // Scripted humans run the same greedy policy as the computers, at a sprint.
  const SPD = 5.2;
  const atk: Record<string, boolean> = { h0: true, h1: false, h2: true };
  let aWins = 0;
  const rounds = 10;
  let seed = 1;
  for (let r = 0; r < rounds; r++) {
    let o: Sim<FlagState> | null = null;
    for (; seed < 4000; seed++) {
      const cand = sim(engine, def({}, 60), ['h0', 'h1', 'h2', 'b0', 'b1', 'b2'], seed);
      const t = [...cand.s.teamA].sort().join(',');
      if (t === 'h0,h1,h2') { o = cand; seed++; break; }
    }
    if (!o) throw new Error('no all-human teamA seed found');
    const g: Sim<FlagState> = o;
    for (let i = 0; i < 660 && !g.winners; i++) {
      if (g.s.phase === 'play') {
        for (const h of ['h0', 'h1', 'h2']) {
          if (g.s.jailed.includes(h)) continue;
          const p = g.pos.get(h);
          if (!p) continue;
          if (g.s.flagB.carrier === h) {
            walkTo(g, h, -4, p.z * 0.5, SPD);
            continue;
          }
          let intruders = 0;
          let holders = 0;
          for (const m of teamOf(g, 'A')) {
            if (g.s.jailed.includes(m) || m in g.s.immune) continue;
            if (!atk[m]) holders++;
          }
          for (const e of teamOf(g, 'B')) {
            if (g.s.jailed.includes(e) || e in g.s.immune) continue;
            const q = g.pos.get(e);
            if (!q) continue;
            if (q.x < 0) intruders++;
          }
          let chase: string | null = null;
          let chaseD = atk[h] && intruders > holders ? 22 : 12;
          for (const e of teamOf(g, 'B')) {
            if (g.s.jailed.includes(e) || e in g.s.immune) continue;
            const q = g.pos.get(e);
            if (!q || q.x >= 0) continue;
            const dd = Math.hypot(p.x - q.x, p.z - q.z);
            if (dd >= chaseD) continue;
            let mine = true;
            for (const m of teamOf(g, 'A')) {
              if (m === h || g.s.jailed.includes(m) || m in g.s.immune) continue;
              const mq = g.pos.get(m);
              if (mq && Math.hypot(mq.x - q.x, mq.z - q.z) < dd - 0.5) { mine = false; break; }
            }
            if (mine) { chase = e; chaseD = dd; }
          }
          if (chase) {
            const q = g.pos.get(chase);
            if (q) walkTo(g, h, q.x, q.z, SPD);
            continue;
          }
          const held = g.s.jailed.filter((x) => teamOf(g, 'A').includes(x));
          if (held.length > 0) {
            let closest = true;
            for (const m of teamOf(g, 'A')) {
              if (m === h || g.s.jailed.includes(m) || m in g.s.immune) continue;
              const mq = g.pos.get(m);
              if (mq && Math.hypot(mq.x - 13, mq.z - 8) < Math.hypot(p.x - 13, p.z - 8) - 0.5) {
                closest = false;
                break;
              }
            }
            if (closest) {
              walkTo(g, h, 13, 8, SPD);
              continue;
            }
          }
          if (g.s.flagB.carrier && teamOf(g, 'A').includes(g.s.flagB.carrier) && g.s.flagB.carrier !== h) {
            const q = g.pos.get(g.s.flagB.carrier);
            if (q) walkTo(g, h, (p.x + q.x) / 2, (p.z + q.z) / 2, SPD);
            continue;
          }
          if (atk[h]) {
            walkTo(g, h, g.s.flagB.x, g.s.flagB.z, SPD);
          } else if (g.s.flagA.carrier) {
            const q = g.pos.get(g.s.flagA.carrier);
            if (q) walkTo(g, h, q.x, q.z, SPD);
          } else {
            walkTo(g, h, -11, 0, SPD);
          }
        }
      }
      g.tick(1);
    }
    assert.ok(g.winners, `round ${r} did not finish`);
    if ([...(g.winners as string[])].every((w) => teamOf(g, 'A').includes(w))) aWins++;
    assertFinite(g);
  }
  const rate = aWins / rounds;
  assert.ok(rate >= 0.3 && rate <= 0.7, `human team win rate ${rate}`);
});
