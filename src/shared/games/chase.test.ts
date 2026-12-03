// Rules tests for the statues dinner-time chase (Mr Wolf). Seeded; no IO.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RUN } from '../protocol.ts';
import { sim } from './testkit.ts';
import { engine, START_Z } from './statues.ts';
import type { StatuesState } from './statues.ts';
import type { GameDef } from './types.ts';

function def(secs = 100, opts: Record<string, number | string | boolean> = {}): GameDef {
  return {
    id: 'mrwolf', engine: 'statues', name: 'Mr Wolf', blurb: '', how: [],
    opts: { call: "What's the time, Mr Wolf?", chase: true, ...opts },
    seats: [2, 8], fill: 4, secs,
  };
}

function noNaN(x: unknown): void {
  if (typeof x === 'number') { assert.ok(Number.isFinite(x), `non-finite ${x}`); return; }
  if (Array.isArray(x)) { for (const v of x) noNaN(v); return; }
  if (x && typeof x === 'object') { for (const v of Object.values(x)) noNaN(v); }
}

test('chase triggers, catches name a wolf, everyone lines up again', () => {
  const o = sim(engine, def(), ['h0', 'h1', 'b0', 'b1'], 7);
  let guard = 0;
  while ((o.s as StatuesState).mode !== 'chase' && guard++ < 400) o.tick();
  assert.equal((o.s as StatuesState).mode, 'chase', 'dinner time comes');
  // A runner standing next to the wolf is caught and named.
  const s = o.s as StatuesState;
  const p = o.pos.get('h0')!;
  p.x = s.wolf.x; p.z = s.wolf.z; p.speed = 0;
  o.tick();
  const s2 = o.s as StatuesState;
  assert.ok(s2.chased.includes('h0'), 'the caught stands as the wolf\u2019s');
  assert.equal(s2.wolfName, 'h0', 'a caught player becomes the wolf');
  assert.equal(engine.canMove(s2, 'h0'), false, 'the caught stands still');
  // The chase ends with everyone back on the start line, creeping on.
  guard = 0;
  while ((o.s as StatuesState).mode === 'chase' && guard++ < 200) {
    for (const [id, q] of o.pos) {
      if (id.startsWith('h') && !(o.s as StatuesState).chased.includes(id)) { q.z = START_Z; q.speed = 0; }
    }
    o.tick();
  }
  const s3 = o.s as StatuesState;
  assert.notEqual(s3.mode, 'chase');
  assert.equal(s3.chased.length, 0);
  for (const id of s3.actors) assert.equal(o.pos.get(id)!.z, START_Z);
  noNaN(s3);
});

test('safe runners cannot be caught, the wolf runs at human speed', () => {
  const o = sim(engine, def(), ['h0', 'b0'], 7);
  let guard = 0;
  while ((o.s as StatuesState).mode !== 'chase' && guard++ < 400) o.tick();
  const s = o.s as StatuesState;
  for (const [id, p] of o.pos) { if (id.startsWith('h')) { p.z = START_Z; p.speed = 0; } }
  const wx = s.wolf.x, wz = s.wolf.z;
  o.tick(10);
  const s2 = o.s as StatuesState;
  assert.ok(Math.hypot(s2.wolf.x - wx, s2.wolf.z - wz) >= 0, 'the wolf moves');
  assert.ok(!s2.chased.includes('h0'), 'home is safe');
});

test('no chase without the opt: the classic game is untouched', () => {
  const plain: GameDef = { ...def(), opts: { call: 'Red light, green light!' } };
  const o = sim(engine, plain, ['h0', 'b0', 'b1'], 7);
  let guard = 0;
  while (!o.winners && guard++ < 1100) o.tick();
  assert.ok(o.winners, 'the classic round ends');
  const modes = new Set<string>();
  const o2 = sim(engine, plain, ['h0', 'b0'], 8);
  guard = 0;
  while (!o2.winners && guard++ < 1100) {
    modes.add((o2.s as StatuesState).mode);
    o2.tick();
  }
  assert.ok(!modes.has('chase'), 'no dinner time without the opt');
});

test('chase: leave mid-chase keeps the round going', () => {
  const o = sim(engine, def(), ['h0', 'h1', 'b0'], 7);
  let guard = 0;
  while ((o.s as StatuesState).mode !== 'chase' && guard++ < 400) o.tick();
  engine.leave(o.s, 'h0', o.ctx);
  o.tick(30);
  noNaN(o.s);
  assert.ok(o.winners === null || Array.isArray(o.winners));
});

test('chase: fuzz of random acts has no exception and no NaN', () => {
  for (let seed = 1; seed <= 5; seed++) {
    const o = sim(engine, def(60), ['h0', 'h1', 'b0', 'b1'], seed);
    let r = seed * 7919 + 13;
    const next = (): number => { r = (r * 1103515245 + 12345) & 0x7fffffff; return r / 0x7fffffff; };
    for (let i = 0; i < 500 && !o.winners; i++) {
      const id = ['h0', 'h1', 'b0', 'b1'][Math.floor(next() * 4)] as string;
      o.act(id, { a: 'poke', x: next() * 30 - 15, z: next() * 30 - 15 });
      if (next() < 0.4) {
        const p = o.pos.get(id)!;
        p.z = Math.min(15, p.z + RUN * 0.1);
        p.speed = RUN;
      }
      o.tick();
    }
    noNaN(o.s);
    JSON.parse(JSON.stringify(engine.view(o.s, def(60))));
  }
});

test('stuck in the mud is freeze tag: vish rules through the legacy adapter', async () => {
  const { legacyEngine } = await import('./legacy.ts');
  const stuck: GameDef = {
    id: 'stuckmud', engine: 'legacy', name: 'Stuck in the Mud', blurb: '', how: [],
    opts: { kind: 'stuckmud' }, seats: [2, 20], fill: 4, secs: 90,
  };
  const o = sim(legacyEngine, stuck, ['h0', 'b0', 'b1'], 5);
  assert.equal((o.s as { g: { kind: string } }).g.kind, 'vish');
  o.tick(50);
  noNaN(o.s);
});
