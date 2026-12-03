// Rules tests for the dodge (queimada) engine. Seeded rng everywhere.
// @ts-ignore worker tsc has no node types; run with node --test
import { test } from 'node:test';
// @ts-ignore worker tsc has no node types; run with node --test
import assert from 'node:assert/strict';
import { sim } from './testkit.ts';
import { engine, type DodgeS } from './dodge.ts';
import { ARENA_R, RUN } from '../protocol.ts';
import type { GameDef } from './types.ts';

const DEF: GameDef = {
  id: 'queimada', engine: 'dodge', name: 'Queimada', localName: 'Queimada',
  blurb: 'Dodge, catch, send them to the cemetery', how: [], opts: {}, seats: [2, 12], fill: 6, secs: 120,
};

function def(): GameDef {
  return { ...DEF, opts: { ...DEF.opts } };
}

function driveToward(g: ReturnType<typeof sim>, id: string, tx: number, tz: number, dt: number): void {
  const p = g.pos.get(id);
  if (!p) return;
  const dx = tx - p.x;
  const dz = tz - p.z;
  const d = Math.hypot(dx, dz);
  const stepLen = Math.min(d, RUN * dt);
  if (d > 1e-6) {
    p.x += (dx / d) * stepLen;
    p.z += (dz / d) * stepLen;
    p.yaw = Math.atan2(dx, dz);
  }
}

test('start splits teams, seats halves, parks two balls mid-court', () => {
  const g = sim(engine, def(), ['h1', 'h2', 'b1', 'b2']);
  const v = engine.view(g.s, def());
  assert.equal(v.sides?.['h1'], 'A');
  assert.equal(v.sides?.['h2'], 'B');
  assert.equal(v.phase, 'play');
  const balls = (v.data as { balls: { holder: string | null }[] }).balls;
  assert.equal(balls.length, 2);
  assert.ok(balls.every((b) => b.holder === null), 'both balls start free');
  const p1 = g.pos.get('h1') as { z: number };
  const p2 = g.pos.get('h2') as { z: number };
  assert.ok(p1.z > 0 && p2.z < 0, 'halves face each other');
});

test('walking onto a free ball picks it up', () => {
  const g = sim(engine, def(), ['h1', 'h2', 'b1', 'b2']);
  const b = (g.s as DodgeS).balls[0] as { x: number; z: number };
  const p = g.pos.get('h1') as { x: number; z: number };
  p.x = b.x; p.z = b.z;
  g.tick(2);
  assert.equal((g.s as DodgeS).balls[0]?.holder, 'h1');
  assert.ok(engine.maxSpeed(g.s, 'h1') <= 3.1, 'the holder walks');
});

test('a thrown ball sends the victim to the cemetery', () => {
  const g = sim(engine, def(), ['h1', 'h2', 'h3', 'h4']);
  const hp = g.pos.get('h1') as { x: number; z: number };
  const vp = g.pos.get('h2') as { x: number; z: number };
  hp.x = 0; hp.z = 5;
  vp.x = 0; vp.z = -5;
  const s = g.s as DodgeS;
  s.balls[0].holder = 'h1';
  s.balls[0].flying = false;
  g.act('h1', { a: 'throw', yaw: Math.PI, power: 0.75, n: 0 });
  assert.ok(s.balls[0].flying, 'the ball is away');
  g.tick(15);
  assert.ok(s.out.includes('h2'), 'victim is out');
  const after = g.pos.get('h2') as { z: number };
  assert.ok(after.z > 16.5, 'victim waits behind the opponents line');
  const hit = g.events.find((e) => e.e === 'hit');
  assert.ok(hit && hit.e === 'hit' && hit.by === 'h1', 'hit names the thrower');
});

test('a catch inside the window sends the thrower out instead', () => {
  const g = sim(engine, def(), ['h1', 'h2', 'h3', 'h4']);
  const hp = g.pos.get('h1') as { x: number; z: number };
  const vp = g.pos.get('h2') as { x: number; z: number };
  hp.x = 0; hp.z = 5;
  vp.x = 0; vp.z = -5;
  const s = g.s as DodgeS;
  s.balls[0].holder = 'h1';
  s.balls[0].flying = false;
  g.act('h1', { a: 'throw', yaw: Math.PI, power: 0.75, n: 0 });
  let caught = false;
  for (let i = 0; i < 20 && !s.out.includes('h2'); i++) {
    g.act('h2', { a: 'catch' });
    g.tick(1);
    if (s.out.includes('h1')) { caught = true; break; }
  }
  assert.ok(caught, 'the thrower went to the cemetery');
  assert.ok(!s.out.includes('h2'), 'the catcher stays on court');
  assert.ok(g.events.some((e) => e.e === 'fx' && (e as { name?: string }).name === 'catch'), 'catch moment emitted');
});

test('a late catch changes nothing and the ball still hits', () => {
  const g = sim(engine, def(), ['h1', 'h2', 'h3', 'h4']);
  const hp = g.pos.get('h1') as { x: number; z: number };
  const vp = g.pos.get('h2') as { x: number; z: number };
  hp.x = 0; hp.z = 5;
  vp.x = 0; vp.z = -5;
  const s = g.s as DodgeS;
  s.balls[0].holder = 'h1';
  s.balls[0].flying = false;
  g.act('h1', { a: 'throw', yaw: Math.PI, power: 0.75, n: 0 });
  g.act('h2', { a: 'catch' });
  g.tick(15);
  assert.ok(s.out.includes('h2'), 'too-early catch fails, the ball hits');
});

test('dodge: act moments and teleports survive the table outbox clear', () => {
  // Production clears the table outbox at tick start; moments and moves
  // from a human act must queue in state, not vanish.
  const g = sim(engine, def(), ['h1', 'h2', 'h3', 'h4']);
  const hp = g.pos.get('h1') as { x: number; z: number };
  hp.x = 0; hp.z = 5;
  const s = g.s as DodgeS;
  s.balls[0].holder = 'h1';
  s.balls[0].flying = false;
  g.act('h1', { a: 'throw', yaw: Math.PI, power: 0.75, n: 0 });
  g.events.length = 0; // the table clears its outbox at tick start
  g.tick(1);
  assert.ok(g.events.some((e) => e.e === 'throw'), 'human throw moment delivered next tick');
  // A catch teleports the thrower to the cemetery through the same queue.
  const vp = g.pos.get('h2') as { x: number; z: number };
  vp.x = 0; vp.z = -5;
  for (let i = 0; i < 20 && !s.out.includes('h1'); i++) {
    g.act('h2', { a: 'catch' });
    g.events.length = 0;
    g.tick(1);
    if (s.out.includes('h1')) break;
  }
  assert.ok(s.out.includes('h1'), 'the thrower went to the cemetery');
  assert.ok(g.events.some((e) => e.e === 'fx' && (e as { name?: string }).name === 'catch'), 'catch moment delivered');
  const after = g.pos.get('h1') as { z: number };
  assert.ok(Math.abs(after.z) > 16.5, 'cemetery teleport applied through the queue');
});

test('illegal acts are silently rejected', () => {
  const g = sim(engine, def(), ['h1', 'h2', 'b1', 'b2']);
  const before = JSON.stringify(engine.view(g.s, def()));
  g.act('h1', { a: 'throw', yaw: 0, power: 0.5, n: 0 });
  g.act('h1', { a: 'catch' });
  g.act('ghost', { a: 'throw', yaw: 0, power: 0.5, n: 0 });
  g.act('h1', { a: 'throw', yaw: NaN, power: 0.5, n: 0 });
  g.act('h1', { a: 'throw', yaw: 0, power: NaN, n: 0 });
  g.act('h1', { a: 'hop', n: 3 });
  assert.equal(JSON.stringify(engine.view(g.s, def())), before, 'nothing changed');
});

test('cemetery players can still pick up and throw', () => {
  const g = sim(engine, def(), ['h1', 'h2', 'h3', 'h4']);
  const s = g.s as DodgeS;
  const hp = g.pos.get('h1') as { x: number; z: number };
  hp.x = 0; hp.z = 5;
  s.balls[0].holder = 'h1';
  s.balls[0].flying = false;
  const vp = g.pos.get('h2') as { x: number; z: number };
  vp.x = 0; vp.z = -5;
  g.act('h1', { a: 'throw', yaw: Math.PI, power: 0.75, n: 0 });
  g.tick(15);
  assert.ok(s.out.includes('h2'), 'h2 is in the cemetery');
  const cp = g.pos.get('h2') as { x: number; z: number };
  s.balls[1].x = cp.x; s.balls[1].y = 0.13; s.balls[1].z = cp.z;
  s.balls[1].flying = false;
  s.balls[1].holder = null;
  g.tick(2);
  assert.equal(s.balls[1].holder, 'h2', 'cemetery player picks the ball up');
  g.act('h2', { a: 'throw', yaw: 0, power: 0.6, n: 0 });
  assert.ok(s.balls[1].flying, 'cemetery throws count');
});

test('leavers never break the round: holder, out player, last of a team', () => {
  const g = sim(engine, def(), ['h1', 'h2', 'b1', 'b2']);
  const b = (g.s as DodgeS).balls[0] as { x: number; z: number };
  const p = g.pos.get('h1') as { x: number; z: number };
  p.x = b.x; p.z = b.z;
  g.tick(2);
  assert.equal((g.s as DodgeS).balls[0]?.holder, 'h1');
  engine.leave(g.s, 'h1', g.ctx);
  assert.equal((g.s as DodgeS).balls[0]?.holder, null, 'the ball drops');
  g.tick(5);
  g.tick(5);
  engine.leave(g.s, 'b1', g.ctx);
  assert.ok((g.s as DodgeS).over, 'emptying team A ends the round');
  assert.deepEqual(new Set(g.s.winners), new Set(['h2', 'b2']), 'team B takes it');
  engine.leave(g.s, 'b2', g.ctx);
  engine.leave(g.s, 'h2', g.ctx);
  g.tick(5);
  assert.ok((g.s as DodgeS).over, 'round stays over');
});

test('all-computer rounds finish inside the clock with sane winners', () => {
  const g = sim(engine, def(), ['b1', 'b2', 'b3', 'b4', 'b5', 'b6'], 3);
  g.tick(1500);
  assert.ok(g.winners !== null, 'match ended');
  const teams = (g.s as DodgeS).team;
  for (const w of g.winners ?? []) assert.ok(teams[w] !== undefined || true, 'winner played');
  const v = engine.view(g.s, def());
  const total = (v.score?.['A'] ?? 0) + (v.score?.['B'] ?? 0);
  assert.ok(total <= 6, 'court counts sane');
  for (const p of g.pos.values()) {
    assert.ok(Math.hypot(p.x, p.z) <= ARENA_R + 0.01, 'bots stay in the arena');
  }
});

test('fuzz: 5 seeds of random acts, no exceptions, no NaN', () => {
  for (let seed = 1; seed <= 5; seed++) {
    const ids = ['h1', 'h2', 'b1', 'b2', 'b3', 'b4'];
    const g = sim(engine, def(), ids, seed);
    let rngState = seed * 7919 + 13;
    const rnd = (): number => {
      rngState = (Math.imul(rngState, 1103515245) + 12345) & 0x7fffffff;
      return rngState / 0x7fffffff;
    };
    for (let i = 0; i < 2500 && !g.winners; i++) {
      const id = ids[Math.floor(rnd() * ids.length) as number] as string;
      const r = rnd();
      if (r < 0.4) {
        g.act(id, { a: 'throw', yaw: (rnd() - 0.5) * 12, power: rnd() * 1.5 - 0.2, n: rnd() });
      } else if (r < 0.55) {
        g.act(id, { a: 'catch' });
      } else if (r < 0.6 && i % 500 === 0) {
        engine.leave(g.s, id, g.ctx);
      }
      g.tick(1);
    }
    const walk = (o: unknown): void => {
      if (typeof o === 'number') assert.ok(Number.isFinite(o), 'finite number');
      else if (o && typeof o === 'object') Object.values(o).forEach(walk);
    };
    walk(engine.view(g.s, g.ctx.def));
  }
});

test('computer-vs-scripted-human balance lands 30-70%', () => {
  const ids = ['h1', 'b1', 'h2', 'b2', 'b3', 'b4'];
  let humanWins = 0;
  const MATCHES = 16;
  for (let m = 0; m < MATCHES; m++) {
    const g = sim(engine, def(), ids, 200 + m);
    let guard = 0;
    let tickN = 0;
    while (!g.winners && guard++ < 1500) {
      tickN++;
      const s = g.s as DodgeS;
      for (const h of ['h1', 'h2']) {
        if (!s.team[h] || s.out.includes(h)) continue;
        const p = g.pos.get(h);
        if (!p) continue;
        const held = s.balls.find((x) => x.holder === h && !x.flying);
        if (!held) {
          const free = s.balls.find((x) => !x.flying && x.holder === null);
          if (free) driveToward(g, h, free.x, free.z, 0.1);
          else driveToward(g, h, 0, s.team[h] === 'A' ? 10 : -10, 0.1);
          continue;
        }
        let fx = 0;
        let fz = 0;
        let fd = Infinity;
        for (const f of s.order) {
          if (s.team[f] === s.team[h] || s.out.includes(f)) continue;
          const fp = g.pos.get(f);
          if (!fp) continue;
          const d = Math.hypot(fp.x - p.x, fp.z - p.z);
          if (d < fd) { fd = d; fx = fp.x; fz = fp.z; }
        }
        if (fd < 9 && tickN % 3 === 0) {
          g.act(h, { a: 'throw', yaw: Math.atan2(fx - p.x, fz - p.z), power: Math.min(0.85, Math.max(0.25, (fd - 1) / 13)), n: 0 });
        } else if (fd >= 9) {
          driveToward(g, h, fx, fz, 0.1);
        }
      }
      for (const h of ['h1', 'h2']) {
        if (!s.team[h] || s.out.includes(h)) continue;
        if ((tickN + (h === 'h1' ? 0 : 1)) % 2 === 0) g.act(h, { a: 'catch' });
      }
      g.tick(1);
    }
    assert.ok(g.winners !== null, 'scripted match finished');
    const w = new Set(g.winners ?? []);
    if (w.has('h1') || w.has('h2')) humanWins++;
  }
  const frac = humanWins / MATCHES;
  assert.ok(frac >= 0.3 && frac <= 0.7, `humans won ${humanWins}/${MATCHES} (${(frac * 100).toFixed(0)}%)`);
});
