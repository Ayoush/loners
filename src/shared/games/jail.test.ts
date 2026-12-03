// Rules tests for the jail engine (Kazaki-razboyniki), seeded, no IO.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sim, type Sim } from './testkit.ts';
import { engine, type JailState } from './jail.ts';
import type { GameDef } from './types.ts';

function def(secs = 90): GameDef {
  return { id: 'kazaki', engine: 'jail', name: 'Kazaki', blurb: '', how: [], opts: {}, seats: [4, 12], fill: 6, secs };
}

function play(o: Sim<JailState>): void {
  o.tick(51);
  assert.equal(o.s.phase, 'play');
}

function walkTo(o: Sim<JailState>, id: string, tx: number, tz: number, speed: number): void {
  const p = o.pos.get(id);
  if (!p) return;
  const dx = tx - p.x;
  const dz = tz - p.z;
  const d = Math.hypot(dx, dz);
  if (d < 1e-6) return;
  const k = Math.min(d, speed * 0.1);
  o.ctx.move(id, p.x + (dx / d) * k, p.z + (dz / d) * k);
}

function assertFinite(o: Sim<JailState>): void {
  const walk = (v: unknown): void => {
    if (typeof v === 'number') assert.ok(Number.isFinite(v), 'NaN in state');
    else if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === 'object') Object.values(v).forEach(walk);
  };
  walk(o.s);
  o.pos.forEach(walk);
}

test('jail: cossacks chase, caught robbers wait in the camp', () => {
  const o = sim(engine, def(), ['h0', 'h1', 'h2', 'b0', 'b1', 'b2'], 3);
  assert.ok(o.s.cossacks.length >= 1 && o.s.cossacks.length <= 2);
  assert.equal(o.s.cossacks.length + o.s.robbers.length, 6);
  play(o);
  assert.ok(o.s.word.length > 0);
  assert.ok(o.events.some((e) => e.e === 'fx' && (e as { name?: string }).name === 'word'));
  const c = o.s.cossacks[0] as string;
  const r = o.s.robbers[0] as string;
  o.ctx.move(r, 0, 0);
  o.ctx.move(c, 0.5, 0);
  o.tick(1);
  assert.ok(o.s.camp.includes(r));
  assert.ok(o.events.some((e) => e.e === 'tag' && e.by === c && e.id === r));
  assert.equal(engine.canMove(o.s, r), false);
  assert.equal(engine.canMove(o.s, c), true);
});

test('jail: a free robber touching the camp frees everyone with immunity', () => {
  const o = sim(engine, def(), ['h0', 'h1', 'h2', 'b0', 'b1'], 4);
  play(o);
  const c = o.s.cossacks[0] as string;
  for (const r of [...o.s.robbers]) {
    o.ctx.move(r, 0, -6);
    o.ctx.move(c, 0.5, -6);
    o.tick(1);
  }
  assert.ok(o.s.camp.length > 0);
  const free = o.s.robbers.find((r) => !o.s.camp.includes(r));
  if (free) {
    for (let i = 0; i < 200 && o.s.camp.length > 0; i++) {
      walkTo(o, free, 0, -12, 5);
      o.tick(1);
    }
    assert.equal(o.s.camp.length, 0);
    assert.ok(o.events.some((e) => e.e === 'free'));
    const p = o.pos.get(free);
    o.ctx.move(c, p!.x + 0.5, p!.z);
    const before = o.s.camp.length;
    o.tick(3);
    assert.equal(o.s.camp.length, before);
  } else {
    assert.ok(o.s.camp.length === o.s.robbers.length);
  }
});

test('jail: robbers win if anyone is free at time; else cossacks', () => {
  const o = sim(engine, def(12), ['h0', 'h1', 'b0'], 5);
  play(o);
  o.s.left = 0.5;
  for (let i = 0; i < 10 && !o.winners; i++) o.tick(1);
  const free = o.s.robbers.filter((r) => !o.s.camp.includes(r));
  assert.deepEqual([...(o.winners as string[])].sort(), (free.length > 0 ? free : o.s.cossacks).sort());
});

test('jail: illegal acts are silently ignored', () => {
  const o = sim(engine, def(), ['h0', 'h1', 'b0', 'b1'], 6);
  play(o);
  o.act('h0', { a: 'free' });
  o.act('b0', { a: 'tag', n: 5 });
  o.act('ghost', { a: 'x', x: NaN });
  o.tick(5);
  assertFinite(o);
});

test('jail: leaving works for cossack, prisoner and free robber', () => {
  const o = sim(engine, def(), ['h0', 'h1', 'h2', 'b0', 'b1', 'b2'], 7);
  play(o);
  const c = o.s.cossacks[0] as string;
  const r = o.s.robbers[0] as string;
  o.ctx.move(r, 0, -6);
  o.ctx.move(c, 0.5, -6);
  o.tick(1);
  assert.ok(o.s.camp.includes(r));
  engine.leave(o.s, r, o.ctx);
  assert.ok(!o.s.camp.includes(r));
  const r2 = o.s.robbers.find((x) => !o.s.camp.includes(x)) as string;
  engine.leave(o.s, c, o.ctx);
  assert.ok(o.s.cossacks.length > 0);
  engine.leave(o.s, r2, o.ctx);
  o.tick(60);
  assertFinite(o);
  assert.ok(o.s.phase === 'play' || o.s.phase === 'over');
});

test('jail: all-computer round finishes in time with sane winners', () => {
  const o = sim(engine, def(30), ['b0', 'b1', 'b2', 'b3', 'b4', 'b5'], 8);
  for (let i = 0; i < 420 && !o.winners; i++) o.tick(1);
  assert.ok(o.winners && o.winners.length > 0);
  for (const w of o.winners as string[]) {
    assert.ok(['b0', 'b1', 'b2', 'b3', 'b4', 'b5'].includes(w));
  }
  assertFinite(o);
});

test('jail: 5-seed fuzz of random acts never throws or NaNs', () => {
  for (let seed = 21; seed < 26; seed++) {
    const o = sim(engine, def(24), ['h0', 'h1', 'b0', 'b1', 'b2', 'b3'], seed);
    let rng = seed * 7919 + 13;
    const next = (): number => {
      rng = (Math.imul(rng, 1103515245) + 12345) & 0x7fffffff;
      return rng / 0x7fffffff;
    };
    for (let i = 0; i < 240 && !o.winners; i++) {
      o.act(['h0', 'h1', 'b0'][Math.floor(next() * 3)] as string, {
        a: ['x', 'free', ''][Math.floor(next() * 3)] as string,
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

test('jail: humans hold 30-70% of robber wins vs computers', () => {
  const SPD = 4.2;
  const H = ['h0', 'h1', 'h2', 'h3', 'h4'];
  let robberWins = 0;
  const rounds = 10;
  let seed = 1;
  for (let q = 0; q < rounds; q++) {
    let o: Sim<JailState> | null = null;
    for (; seed < 6000; seed++) {
      const cand = sim(engine, def(60), [...H, 'b0'], seed);
      if (cand.s.cossacks.length === 1 && cand.s.cossacks[0] === 'b0') {
        o = cand;
        seed++;
        break;
      }
    }
    if (!o) throw new Error('no all-human robber seed found');
    const g: Sim<JailState> = o;
    for (let i = 0; i < 660 && !g.winners; i++) {
      if (g.s.phase === 'play') {
        const cop = g.pos.get('b0');
        for (let hi = 0; hi < H.length; hi++) {
          const h = H[hi] as string;
          if (g.s.camp.includes(h)) continue;
          const p = g.pos.get(h);
          if (!p) continue;
          // Closest free human to the camp runs the rescue; the rest fan out.
          const held = g.s.camp.length;
          let rescuer: string | null = null;
          let rd = Infinity;
          if (held > 0) {
            for (const m of H) {
              if (g.s.camp.includes(m)) continue;
              const q = g.pos.get(m);
              if (!q) continue;
              const d = Math.hypot(q.x, q.z + 13);
              if (d < rd) { rd = d; rescuer = m; }
            }
          }
          if (rescuer === h) {
            const campGuard = cop ? Math.hypot(cop.x, cop.z + 13) : Infinity;
            if (campGuard > 6.5) {
              walkTo(g, h, 0, -12, SPD);
              continue;
            }
            const ang = Math.atan2(p.x, p.z + 13) + 0.08;
            walkTo(g, h, Math.sin(ang) * 11, -13 + Math.cos(ang) * 11, SPD * 0.9);
            continue;
          }
          let ang = Math.atan2(p.x, p.z);
          if (cop) ang = Math.atan2(p.x - cop.x, p.z - cop.z) + (hi - 2) * 0.3;
          walkTo(g, h, Math.sin(ang) * 15, Math.cos(ang) * 15, SPD);
        }
      }
      g.tick(1);
    }
    assert.ok(g.winners, `round ${q} did not finish`);
    if (g.s.robbers.some((x) => (g.winners as string[]).includes(x))) robberWins++;
    assertFinite(g);
  }
  const rate = robberWins / rounds;
  assert.ok(rate >= 0.3 && rate <= 0.7, `robber win rate ${rate} (SPD ${SPD})`);
});
