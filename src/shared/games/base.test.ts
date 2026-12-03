// Table rules: lobby, fill, spectators, leave-to-zero, exception safety,
// edge return, JSON snapshot round trip. Seeded rng; no clock, no IO.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mulberry32 } from '../../noise.ts';
import { Table, scaledDef, scaledSecs, setDevSecs } from './base.ts';
import type { Ctx, Engine, GameDef } from './types.ts';
import { ARENA_R } from '../protocol.ts';

const DEF: GameDef = {
  id: 'test', engine: 'test', name: 'Test', blurb: '', how: [],
  opts: {}, seats: [1, 4], fill: 3, secs: 30,
};

interface S { t: number; order: string[] }

function stub(hooks: { onStep?: (s: S, ctx: Ctx) => string[] | null } = {}): Engine<S> {
  return {
    id: 'test',
    start(ctx: Ctx): S {
      const order = [...ctx.ids];
      order.forEach((id, i) => {
        const a = (i / Math.max(1, order.length)) * Math.PI * 2;
        ctx.move(id, Math.cos(a) * 5, Math.sin(a) * 5);
      });
      return { t: 0, order };
    },
    step(s: S, ctx: Ctx): string[] | null {
      s.t += ctx.dt;
      if (hooks.onStep) return hooks.onStep(s, ctx);
      return null;
    },
    act(_s: S, _id: string): void {},
    leave(s: S, id: string): void {
      s.order = s.order.filter((x) => x !== id);
    },
    bots(_s: S, ids: string[], ctx: Ctx): void {
      for (const id of ids) {
        const p = ctx.pos.get(id);
        if (p) ctx.steer(id, -p.x * 0.2, -p.z * 0.2, 3);
      }
    },
    canMove(): boolean { return true; },
    maxSpeed(): number { return 5.5; },
    view(s: S): ReturnType<Engine<S>['view']> {
      const score: Record<string, number> = {};
      for (const id of s.order) score[id] = s.t;
      return { score, it: s.order.slice(0, 1) };
    },
  };
}

function table(def: GameDef = DEF, engine?: Engine<S>, seed = 7): Table {
  return new Table(def, (engine ?? stub()) as Engine<unknown>, mulberry32(seed));
}

function run(t: Table, secs: number, dt = 0.1): { events: number; moves: number } {
  let events = 0, moves = 0;
  for (let i = 0; i < Math.round(secs / dt); i++) {
    const r = t.step(dt);
    events += r.events.length;
    moves += r.moves.length;
  }
  return { events, moves };
}

test('idle starts a 5 s countdown; bots walk in one by one up to fill', () => {
  const t = table();
  assert.equal(t.view().phase, 'idle');
  t.join('h1', true);
  assert.equal(t.view().phase, 'countdown');
  t.step(0.1);
  assert.deepEqual(t.view().players, ['h1'], 'humans first, bots walk in after');
  run(t, 0.5);
  assert.equal(t.view().players.length, 2, 'walk-ins are staggered, not instant');
  run(t, 4.6);
  assert.equal(t.view().phase, 'play');
  assert.deepEqual(t.view().players.length, 3, 'bots fill to def.fill');
  assert.ok(t.view().players.includes('h1'));
});

test('seats max: extras wait as spectators for the next round', () => {
  const d: GameDef = { ...DEF, seats: [1, 2], fill: 4 };
  const t = table(d);
  t.join('h1', true);
  t.join('h2', true);
  t.join('h3', true);
  t.join('h4', true);
  run(t, 5.5);
  assert.equal(t.view().phase, 'play');
  const p = t.view().players;
  assert.ok(p.includes('h1') && p.includes('h2'), 'first seats play');
  assert.ok(!p.includes('h3') && !p.includes('h4'), 'extras wait');
  assert.ok(t.isSpec('h3') && t.isSpec('h4'));
});

test('leaving to zero humans goes idle and frees the table', () => {
  const t = table();
  t.join('h1', true);
  run(t, 6);
  assert.equal(t.view().phase, 'play');
  t.leave('h1');
  assert.equal(t.view().phase, 'idle');
  assert.deepEqual(t.view().players, []);
  t.join('h2', true);
  assert.equal(t.view().phase, 'countdown', 'a newcomer starts a fresh game');
});

test('an engine exception ends the round with no winners, never the table', () => {
  let n = 0;
  const t = table(DEF, stub({ onStep: () => { n += 1; if (n === 3) throw new Error('boom'); return null; } }));
  t.join('h1', true);
  run(t, 5.2);
  assert.equal(t.view().phase, 'play');
  run(t, 2);
  assert.equal(t.view().phase, 'over');
  assert.deepEqual(t.view().winners, []);
  run(t, 9);
  assert.ok(t.view().phase === 'countdown' || t.view().phase === 'play', 'the table plays on');
});

test('over lasts 8 s, then the next round starts while humans remain', () => {
  const t = table(DEF, stub({ onStep: (s) => (s.t > 1 ? ['h1'] : null) }));
  t.join('h1', true);
  run(t, 5.5);
  assert.equal(t.view().phase, 'play');
  run(t, 2);
  assert.equal(t.view().phase, 'over');
  assert.deepEqual(t.view().winners, ['h1']);
  run(t, 8.5);
  assert.ok(t.view().phase === 'countdown' || t.view().phase === 'play');
});

test('outside the circle: edge warns 4..1, then places back inside', () => {
  const t = table();
  t.join('h1', true);
  run(t, 5.5);
  assert.equal(t.view().phase, 'play');
  t.setPos('h1', ARENA_R + 5, 0, 0, 0);
  const lefts: number[] = [];
  let backed: { x: number; z: number } | null = null;
  for (let i = 0; i < 50; i++) {
    const r = t.step(0.1);
    for (const e of r.events) {
      if (e.e === 'edge' && e.id === 'h1') lefts.push(e.left);
    }
    for (const m of r.moves) {
      if (m.id === 'h1' && Math.hypot(m.x, m.z) <= ARENA_R) backed = { x: m.x, z: m.z };
    }
    // The room keeps reporting the client spot; the table must not gain from it.
    const p = t.posOf('h1');
    if (p && Math.hypot(p.x, p.z) > ARENA_R) t.setPos('h1', p.x, p.z, 0, 0);
  }
  assert.deepEqual(lefts.slice(0, 4), [4, 3, 2, 1]);
  assert.ok(backed !== null, 'placed back inside the circle');
  assert.ok(Math.hypot((backed as { x: number; z: number }).x, (backed as { x: number; z: number }).z) <= ARENA_R - 1.5);
});

test('board games skip the edge rule', () => {
  const d: GameDef = { ...DEF, board: true };
  const t = table(d);
  t.join('h1', true);
  run(t, 5.5);
  t.setPos('h1', ARENA_R + 5, 0, 0, 0);
  const r = t.step(0.5);
  assert.ok(!r.events.some((e) => e.e === 'edge'));
});

test('snapshot survives a JSON round trip', () => {
  const t = table();
  t.join('h1', true);
  run(t, 6);
  assert.equal(t.view().phase, 'play');
  const snap = JSON.parse(JSON.stringify(t.snapshot()));
  const t2 = Table.restore(snap, DEF, stub() as Engine<unknown>, mulberry32(99));
  assert.deepEqual(t2.view(), t.view());
  assert.deepEqual(t2.players(), t.players());
  t2.step(0.1);
  assert.equal(t2.view().phase, 'play');
});

test('an engine opening countdown shows as countdown with the engine seconds', () => {
  const eng = stub();
  const counting: Engine<S> = {
    ...eng,
    view: (s) => ({ ...eng.view(s), phase: 'countdown', left: 4.2 }),
  };
  const t = table(DEF, counting);
  t.join('h1', true);
  run(t, 5.5); // the table countdown ends and the round starts
  const v = t.view();
  assert.equal(v.phase, 'countdown');
  assert.ok(Math.abs(v.left - 4.2) < 1e-9, `engine seconds surface, got ${v.left}`);
});

test('events emitted by a player act between ticks reach the next step output', async () => {
  const { Table } = await import('./base.ts');
  const { CATALOG } = await import('./catalog.ts');
  const def = CATALOG.find((d) => d.id === 'ludo')!;
  const t = new (Table as any)(def);
  (t as any).events.push({ e: 'fx', name: 'probe' });
  const out = t.step(0.1);
  assert.ok(out.events.some((e: any) => e.e === 'fx' && e.name === 'probe'), 'act-time event survives');
  assert.equal(t.step(0.1).events.filter((e: any) => e.name === 'probe').length, 0, 'sent only once');
});

test('DEV-only setDevSecs caps the round clock, never extends it', () => {
  try {
    assert.equal(scaledSecs(600), 600);
    assert.equal(scaledSecs(90), 90);
    setDevSecs(40);
    assert.equal(scaledSecs(600), 40, 'long catalog rounds shrink to 40 s');
    assert.equal(scaledSecs(90), 40);
    assert.equal(scaledSecs(20), 20, 'short rounds keep their own clock');
    setDevSecs(4);
    assert.equal(scaledSecs(600), 600, 'below-minimum values are ignored');
    setDevSecs(Number.NaN);
    assert.equal(scaledSecs(600), 600, 'NaN is ignored');
    const t = table({ ...DEF, secs: 600 });
    setDevSecs(40);
    t.join('h1', true);
    run(t, 5.5);
    assert.equal(t.view().phase, 'play');
    assert.ok(t.view().left <= 40 && t.view().left > 39, `round clock capped, got ${t.view().left}`);
  } finally {
    setDevSecs(null);
  }
  assert.equal(scaledSecs(600), 600, 'null restores catalog clocks');
});

test('engines see the scaled round clock while a DEV override is set', () => {
  try {
    const seen: number[] = [];
    const eng = stub({ onStep: (_s, ctx) => { seen.push(ctx.def.secs); return null; } });
    setDevSecs(40);
    assert.equal(scaledDef({ ...DEF, secs: 600 }).secs, 40, 'scaled copy caps the clock');
    const t = table({ ...DEF, secs: 600 }, eng);
    t.join('h1', true);
    run(t, 7);
    assert.equal(t.view().phase, 'play');
    assert.ok(seen.length > 0, 'engine steps ran');
    assert.ok(seen.every((s) => s === 40), `every engine step saw 40 s, saw ${seen[0]}`);
  } finally {
    setDevSecs(null);
  }
  assert.equal(scaledDef({ ...DEF, secs: 600 }).secs, 600, 'no override: catalog clock');
});
