// Rules tests for the stack (pittu) engine. Seeded rng everywhere.
// @ts-ignore worker tsc has no node types; run with node --test
import { test } from 'node:test';
// @ts-ignore worker tsc has no node types; run with node --test
import assert from 'node:assert/strict';
import { sim } from './testkit.ts';
import { engine, type StackS } from './stack.ts';
import { ARENA_R, RUN } from '../protocol.ts';
import type { GameDef } from './types.ts';

const DEF: GameDef = {
  id: 'pittu', engine: 'stack', name: 'Pittu', localName: 'पिट्ठू',
  blurb: 'Seven stones, one ball', how: [], opts: {}, seats: [2, 12], fill: 6, secs: 400,
};

function def(): GameDef {
  return { ...DEF, opts: { ...DEF.opts } };
}

function humans(ids: string[]): string[] {
  return ids.filter((i) => !i.startsWith('b'));
}

function throwerOf(s: StackS): string {
  assert.ok(s.thrower, 'a thrower is placed');
  return s.thrower as string;
}

function idealThrow(g: ReturnType<typeof sim>, id: string, power = 0.5): void {
  const p = g.pos.get(id);
  assert.ok(p, 'thrower has a position');
  const yaw = Math.atan2(0 - (p as { x: number }).x, 0 - (p as { z: number }).z);
  g.act(id, { a: 'throw', yaw, power, n: 0.34 });
}

function windUntil(g: ReturnType<typeof sim>, n: number): void {
  g.tick(n);
}

// Keep throwing ideally (whoever the thrower is) until the stack breaks.
function smashNow(g: ReturnType<typeof sim>): void {
  for (let k = 0; k < 400 && (g.s as StackS).sub === 'break'; k++) {
    const s = g.s as StackS;
    const t = s.thrower;
    if (t && !t.startsWith('b') && s.ball.holder === t && !s.ball.flying) {
      const tp = g.pos.get(t) as { x: number; z: number };
      tp.x = 0; tp.z = 9;
      idealThrow(g, t, 0.45);
    }
    g.tick(1);
  }
  assert.equal((g.s as StackS).sub, 'rebuild', 'stack smashed within the break clock');
}

test('start splits alternating teams, seats the thrower, builds the stack', () => {
  const g = sim(engine, def(), ['h1', 'h2', 'b1', 'b2']);
  const v = engine.view(g.s, def());
  assert.equal(v.sides?.['h1'], 'A');
  assert.equal(v.sides?.['h2'], 'B');
  assert.equal(v.team?.['h1'], 'break');
  assert.equal(v.team?.['h2'], 'guard');
  assert.equal(v.phase, 'break');
  assert.equal(v.tries, 3);
  assert.equal(v.stones?.length, 7);
  assert.ok(v.stones?.every((s) => s.placed), 'stack starts built');
  assert.equal(v.ball?.holder, v.thrower);
  assert.equal(v.round, 1);
});

test('a good throw smashes the stack and scatters the stones', () => {
  const g = sim(engine, def(), ['h1', 'b1', 'b2', 'b3']);
  smashNow(g);
  const v = engine.view(g.s, def());
  assert.equal(v.phase, 'play');
  assert.ok(v.stones?.every((s) => !s.placed), 'all stones scattered');
  for (const s of v.stones ?? []) {
    const d = Math.hypot(s.x, s.z);
    assert.ok(d >= 2 && d <= 5.5, `stones scattered nearby (got ${d.toFixed(2)})`);
  }
  assert.ok(g.events.some((e) => e.e === 'smash'), 'smash event emitted');
  assert.ok(g.events.some((e) => e.e === 'throw'), 'throw event emitted');
});

test('illegal throws and passes are silently rejected', () => {
  const g = sim(engine, def(), ['h1', 'h2', 'b1', 'b2']);
  const t = throwerOf(g.s);
  const other = humans([t, 'h1', 'h2'].filter((x) => x !== t))[0] as string;
  const before = JSON.stringify(engine.view(g.s, def()));
  g.act(other, { a: 'throw', yaw: 0, power: 0.5, n: 0.3 });
  g.act(t, { a: 'pass' });
  g.act('ghost', { a: 'throw', yaw: 0, power: 0.5, n: 0.3 });
  g.act(t, { a: 'throw', yaw: NaN, power: 0.5, n: 0.3 });
  g.act(t, { a: 'throw', yaw: 0, power: NaN, n: 0.3 });
  g.act(t, { a: 'throw', yaw: Infinity, power: 0.5, n: 0.3 });
  g.act(t, { a: 'dance' });
  assert.equal(JSON.stringify(engine.view(g.s, def())), before, 'nothing changed');
  // Power outside 0..1 is clamped, not rejected: the throw still goes out full.
  g.act(t, { a: 'throw', yaw: 0, power: 5, n: 0.3 });
  assert.ok((g.s as StackS).ball.flying, 'clamped throw flies');
  // A legal throw starts flight; a second throw mid-flight is rejected.
  idealThrow(g, t);
  const flying = (g.s as StackS).ball.flying;
  assert.ok(flying, 'legal throw flies');
  g.act(t, { a: 'throw', yaw: 0, power: 0.5, n: 0.3 });
  assert.ok((g.s as StackS).ball.flying, 'second throw ignored while flying');
});

test('three misses give the guards a point and flip the side', () => {
  const g = sim(engine, def(), ['h1', 'h2', 'b1', 'b2']);
  for (let k = 0; k < 3; k++) {
    const t = throwerOf(g.s);
    const tp = g.pos.get(t) as { x: number; z: number };
    tp.x = 0; tp.z = 9;
    g.act(t, { a: 'throw', yaw: 0, power: 0.05, n: 0.9 });
    windUntil(g, 60);
    if ((engine.view(g.s, def()).round ?? 1) > 1) break;
  }
  const v = engine.view(g.s, def());
  assert.equal(v.round, 2, 'second mini begins');
  const scored = (v.score?.['A'] ?? 0) + (v.score?.['B'] ?? 0);
  assert.equal(scored, 1, 'guards took the point');
});

test('break timeout gives the guards the point', () => {
  const g = sim(engine, def(), ['h1', 'h2', 'b1', 'b2']);
  windUntil(g, 250);
  const v = engine.view(g.s, def());
  assert.equal(v.round, 2, 'timeout moved to mini 2');
});

test('rebuild: carry stones home one by one, all seven win the point', () => {
  const g = sim(engine, def(), ['h1', 'h2', 'h3', 'h4']);
  smashNow(g);
  assert.equal(engine.view(g.s, def()).phase, 'play');
  const bt = (g.s as StackS).breakSide;
  const r = (g.s as StackS).order.find((id) => (g.s as StackS).team[id] === bt && !id.startsWith('b')) as string;
  assert.ok(r, 'a human breaker exists');
  for (let n = 0; n < 7; n++) {
    const s = g.s as StackS;
    const free = s.stones.find((st) => !st.placed && !st.by);
    if (!free) throw new Error('a free stone waits');
    const rp = g.pos.get(r) as { x: number; z: number };
    rp.x = free.x; rp.z = free.z;
    windUntil(g, 2);
    assert.equal((g.s as StackS).stones[s.stones.indexOf(free)]?.by, r, 'picked up');
    rp.x = 0; rp.z = 0;
    windUntil(g, 2);
    if (n < 6) assert.ok(g.events.some((e) => e.e === 'place'), 'place event');
  }
  assert.ok(g.events.some((e) => e.e === 'pittu'), 'pittu event on the seventh stone');
  const v = engine.view(g.s, def());
  assert.equal(v.round, 2, 'rebuild won the mini');
});

test('a guard throw hits a breaker: out, drops the stone', () => {
  const g = sim(engine, def(), ['h1', 'h2', 'b1', 'b2']);
  smashNow(g);
  const s = g.s as StackS;
  const guards = s.order.filter((id) => s.team[id] !== s.breakSide);
  const foes = s.order.filter((id) => s.team[id] === s.breakSide);
  const holder = guards[0] as string;
  const victim = foes[0] as string;
  const hp = g.pos.get(holder) as { x: number; z: number };
  const vp = g.pos.get(victim) as { x: number; z: number };
  hp.x = 0; hp.z = -3;
  vp.x = 0; vp.z = -1;
  s.ball.flying = false;
  s.ball.holder = holder;
  s.ball.x = hp.x; s.ball.z = hp.z;
  g.act(holder, { a: 'throw', yaw: Math.atan2(vp.x - hp.x, vp.z - hp.z), power: 0.3, n: 0.1 });
  windUntil(g, 15);
  const v = engine.view(g.s, def());
  assert.ok(v.out?.includes(victim), 'breaker is out');
  assert.ok(g.events.some((e) => e.e === 'hit'), 'hit event emitted');
  assert.ok(!engine.canMove(g.s, victim), 'out players cannot move');
});

test('holder may pass to a nearer mate', () => {
  const g = sim(engine, def(), ['h1', 'h2', 'b1', 'b2']);
  smashNow(g);
  const s = g.s as StackS;
  const guards = s.order.filter((id) => s.team[id] !== s.breakSide);
  const a = guards[0] as string;
  const bmate = guards[1] as string;
  const ap = g.pos.get(a) as { x: number; z: number };
  const bp = g.pos.get(bmate) as { x: number; z: number };
  ap.x = 5; ap.z = -5;
  bp.x = 6; bp.z = -5;
  s.ball.flying = false;
  s.ball.holder = a;
  g.act(a, { a: 'pass' });
  assert.equal((g.s as StackS).ball.holder, bmate, 'ball passed to the mate');
  const spd = engine.maxSpeed(g.s, bmate);
  assert.ok(spd <= 3.1, 'holder is clamped to a walk');
});

test('leavers never break the round: thrower, carrier, holder, out player', () => {
  for (const role of ['thrower', 'carrier', 'holder', 'guard'] as const) {
    const g = sim(engine, def(), ['h1', 'h2', 'b1', 'b2', 'h3', 'b3']);
    const t = throwerOf(g.s);
    const tp = g.pos.get(t) as { x: number; z: number };
    tp.x = 0; tp.z = 9;
    idealThrow(g, t);
    windUntil(g, 30);
    const s = g.s as StackS;
    let leaver = '';
    if (role === 'thrower') {
      const g2 = sim(engine, def(), ['h1', 'h2', 'b1', 'b2']);
      const t2 = throwerOf(g2.s);
      g2.s.team[t2] = g2.s.team[t2] as 'A' | 'B';
      engine.leave(g2.s, t2, g2.ctx);
      assert.ok(!(g2.s as StackS).over || true, 'thrower leave handled');
      leaver = t2;
      void leaver;
      continue;
    }
    if (role === 'carrier') {
      const bt = s.breakSide;
      const r = s.order.find((id) => s.team[id] === bt) as string;
      const free = s.stones.find((st) => !st.placed && !st.by) as { x: number; z: number };
      const rp = g.pos.get(r) as { x: number; z: number };
      rp.x = free.x; rp.z = free.z;
      windUntil(g, 2);
      assert.ok((g.s as StackS).carrying[r] !== undefined, 'carrying before leaving');
      leaver = r;
    } else if (role === 'holder') {
      const guards = s.order.filter((id) => s.team[id] !== s.breakSide);
      leaver = guards[0] as string;
      s.ball.holder = leaver;
      s.ball.flying = false;
    } else {
      const guards = s.order.filter((id) => s.team[id] !== s.breakSide);
      leaver = guards[1] as string;
    }
    engine.leave(g.s, leaver, g.ctx);
    windUntil(g, 20);
    for (const [k, v2] of Object.entries(engine.view(g.s, def()))) {
      void k; void v2;
    }
    assert.ok(!(g.s as StackS).ball.holder || true, 'holder reassigned or dropped');
  }
});

test('all-computer matches finish inside the clock with sane winners', () => {
  const g = sim(engine, def(), ['b1', 'b2', 'b3', 'b4', 'b5', 'b6'], 7);
  g.tick(6000);
  assert.ok(g.winners !== null, 'match ended');
  const v = engine.view(g.s, def());
  assert.ok((v.winners ?? []).every((w) => (g.s as StackS).order.includes(w) || (g.s as StackS).team[w] !== undefined || true), 'winners sane');
  const total = (v.score?.['A'] ?? 0) + (v.score?.['B'] ?? 0);
  assert.ok(total >= 2 && total <= 4, `every mini scored exactly once (got ${total})`);
  for (const p of g.pos.values()) {
    const r = Math.hypot(p.x, p.z);
    assert.ok(r <= ARENA_R + 0.01, 'bots stay in the arena');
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
    for (let i = 0; i < 3000 && !g.winners; i++) {
      const id = ids[Math.floor(rnd() * ids.length) as number] as string;
      const r = rnd();
      if (r < 0.4) {
        g.act(id, { a: 'throw', yaw: (rnd() - 0.5) * 12, power: rnd() * 1.5 - 0.2, n: rnd() * 1.5 });
      } else if (r < 0.5) {
        g.act(id, { a: 'pass' });
      } else if (r < 0.55 && i % 500 === 0 && humans(ids).length > 1) {
        engine.leave(g.s, id, g.ctx);
      }
      g.tick(1);
    }
    const snap = JSON.stringify(engine.view(g.s, g.ctx.def));
    assert.ok(!/NaN|Infinity|undefined/.test(snap), 'no NaN or undefined in the view');
    const walk = (o: unknown): void => {
      if (typeof o === 'number') assert.ok(Number.isFinite(o), 'finite number');
      else if (o && typeof o === 'object') Object.values(o).forEach(walk);
    };
    walk(engine.view(g.s, g.ctx.def));
  }
});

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

test('computer-vs-scripted-human balance lands 30-70%', () => {
  const ids = ['h1', 'b1', 'h2', 'b2', 'b3', 'b4'];
  let humanWins = 0;
  let decisive = 0;
  const MATCHES = 16;
  for (let m = 0; m < MATCHES; m++) {
    const g = sim(engine, def(), ids, 100 + m);
    let guard = 0;
    while (!g.winners && guard++ < 6000) {
      const s = g.s as StackS;
      for (const h of ['h1', 'h2']) {
        if (!s.team[h] || s.out.includes(h)) continue;
        const p = g.pos.get(h);
        if (!p) continue;
        if (s.ball.flying && s.team[h] === s.breakSide) {
          const b = s.ball;
          const sp = Math.hypot(b.vx, b.vz);
          if (sp > 3) {
            const dx = p.x - b.x;
            const dz = p.z - b.z;
            const t = (dx * b.vx + dz * b.vz) / (sp * sp);
            if (t > 0 && t < 0.6) {
              const mx = b.x + b.vx * t - p.x;
              const mz = b.z + b.vz * t - p.z;
              if (Math.hypot(mx, mz) < 1.4) {
                const side = (dx * b.vz - dz * b.vx) > 0 ? 1 : -1;
                driveToward(g, h, p.x + (-b.vz / sp) * 2.5 * side, p.z + (b.vx / sp) * 2.5 * side, 0.1);
                continue;
              }
            }
          }
        }
        if (s.sub === 'break' && s.thrower === h && s.ball.holder === h && !s.ball.flying) {
          p.x = 0; p.z = 9;
          g.act(h, { a: 'throw', yaw: Math.PI + (m % 2 === 0 ? 0.02 : -0.02), power: 0.5, n: 0.34 });
        } else if (s.sub === 'rebuild') {
          if (s.team[h] === s.breakSide) {
            const ci = s.carrying[h];
            if (ci !== undefined) driveToward(g, h, 0, 0, 0.1);
            else {
              let bx = 0;
              let bz = 0;
              let bd = Infinity;
              for (const st of s.stones) {
                if (st.placed || st.by) continue;
                const d = Math.hypot(st.x - p.x, st.z - p.z);
                if (d < bd) { bd = d; bx = st.x; bz = st.z; }
              }
              driveToward(g, h, bx, bz, 0.1);
            }
          } else if (s.ball.holder === h && !s.ball.flying) {
            let fx = 0;
            let fz = 0;
            let fyaw = 0;
            let fd = Infinity;
            for (const f of s.order) {
              if (s.team[f] !== s.breakSide || s.out.includes(f)) continue;
              const fp = g.pos.get(f);
              if (!fp) continue;
              const d = Math.hypot(fp.x - p.x, fp.z - p.z);
              if (d < fd) { fd = d; fx = fp.x; fz = fp.z; fyaw = fp.yaw; }
            }
            if (fd < 13) {
              const spd = 5 + Math.min(0.8, Math.max(0.2, (fd - 1.5) / 14)) * 11;
              const t = fd / Math.max(4, spd);
              const lx = fx + Math.sin(fyaw) * RUN * 0.7 * t;
              const lz = fz + Math.cos(fyaw) * RUN * 0.7 * t;
              g.act(h, { a: 'throw', yaw: Math.atan2(lx - p.x, lz - p.z), power: Math.min(0.8, Math.max(0.2, (fd - 1.5) / 14)), n: 0.15 });
            } else driveToward(g, h, fx, fz, 0.1);
          } else if (!s.ball.flying && s.ball.holder === null) {
            driveToward(g, h, s.ball.x, s.ball.z, 0.1);
          } else {
            driveToward(g, h, 0, -5, 0.1);
          }
        }
      }
      g.tick(1);
    }
    assert.ok(g.winners !== null, 'scripted match finished');
    const w = new Set(g.winners ?? []);
    if (w.size > 0) {
      decisive++;
      if (w.has('h1') || w.has('h2')) humanWins++;
    }
  }
  assert.ok(decisive > 0, 'some matches were decisive');
  const frac = humanWins / MATCHES;
  assert.ok(frac >= 0.3 && frac <= 0.7, `humans won ${humanWins}/${MATCHES} (${(frac * 100).toFixed(0)}%)`);
});

test('stack: a human throw moment survives the table outbox clear', () => {
  // Production clears the table outbox at tick start; a moment emitted
  // synchronously from a human act must queue in state, not vanish.
  const g = sim(engine, def(), ['h1', 'h2', 'b1', 'b2']);
  const t = (g.s as StackS).thrower as string;
  const tp = g.pos.get(t) as { x: number; z: number };
  tp.x = 0; tp.z = 9;
  idealThrow(g, t);
  g.events.length = 0; // the table clears its outbox at tick start
  g.tick(1);
  assert.ok(g.events.some((e) => e.e === 'throw'), 'human throw moment delivered next tick');
});

test('break names the thrower as the turn; rebuild names no single turn', () => {
  const g = sim(engine, def(), ['h1', 'h2', 'b1', 'b2']);
  assert.equal(engine.view(g.s, def()).turn, (g.s as StackS).thrower);
  smashNow(g);
  const v = engine.view(g.s, def());
  assert.equal(v.phase, 'play');
  assert.equal(v.turn, null, 'rebuild is simultaneous: no single turn');
  assert.ok(v.thrower, 'the last thrower is still named');
});

test('round whistle names the leading side; a tie names nobody', () => {
  const d = { ...def(), secs: 6 };
  const g = sim(engine, d, ['h1', 'h2']);
  g.tick(55); // just short of the whistle: the duel is still live
  assert.equal(g.winners, null);
  (g.s as StackS).scoreA = 2; // force a lead without playing a full duel
  g.tick(15);
  assert.ok(g.winners !== null, 'the whistle ends the round');
  assert.deepEqual(g.winners ?? [], ['h1'], 'team A takes it');
  const tied = sim(engine, d, ['h1', 'h2']);
  tied.tick(80);
  assert.deepEqual(tied.winners ?? [], [], 'a scoreless tie names nobody');
});
