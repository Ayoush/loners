// Whistle verdicts for the legacy chase games: when the table's clock (short
// under ?secs=) beats the inner game's own 90 s clock, the timeout names the
// same winners the inner game would name at its whistle. Seeded, no IO.
// @ts-ignore worker tsc has no node types; run with node --test
import { test } from 'node:test';
// @ts-ignore worker tsc has no node types; run with node --test
import assert from 'node:assert/strict';
import { sim } from './testkit.ts';
import { legacyEngine } from './legacy.ts';
import type { GameState } from '../game.ts';
import type { GameDef } from './types.ts';

function def(kind: 'pakdam' | 'vish'): GameDef {
  return {
    id: kind, engine: 'legacy', name: kind, blurb: '', how: [],
    opts: { kind }, seats: [2, 20], fill: 4, secs: 6,
  };
}

function inner(g: ReturnType<typeof sim>): GameState {
  return (g.s as unknown as { g: GameState }).g;
}

// Nobody moves, so nobody is tagged: the runner banks free-seconds while the
// den banks nothing. The whistle must name the runner, never the den.
test('pakdam whistle names the runners, not the den', () => {
  const g = sim(legacyEngine, def('pakdam'), ['h1', 'h2']);
  assert.equal(inner(g).phase, 'play', 'fast-forward skips the inner countdown');
  g.tick(80);
  assert.ok(g.winners !== null, 'the whistle ends the round');
  const den = inner(g).den;
  assert.ok(den, 'a den was picked');
  assert.ok(!(g.winners ?? []).includes(den as string), 'the den does not win on time');
  assert.ok((g.winners ?? []).length > 0, 'the runners win on time');
});

test('vish whistle names the unfrozen runners, never the dens', () => {
  const g = sim(legacyEngine, def('vish'), ['h1', 'h2']);
  assert.equal(inner(g).phase, 'play');
  g.tick(80);
  assert.ok(g.winners !== null, 'the whistle ends the round');
  const dens = inner(g).dens;
  assert.ok(dens.length > 0, 'poison was carried');
  for (const w of g.winners ?? []) {
    assert.ok(!dens.includes(w), `${w} carries poison and must not win on time`);
  }
  assert.ok((g.winners ?? []).length > 0, 'the runners win on time');
});
