// The engine registry resolves every engine the catalog names.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ENGINES, engineFor } from './registry.ts';
import { CATALOG } from './catalog.ts';

test('every catalog engine resolves to a live engine', () => {
  const ids = new Set(CATALOG.map((g) => g.engine));
  for (const id of ids) {
    const e = engineFor(id);
    assert.ok(e, `${id} resolves`);
    assert.equal(e!.id, id);
    assert.ok(typeof e!.start === 'function' && typeof e!.view === 'function');
  }
});

test('the new engines are registered', () => {
  assert.ok(ENGINES.beachflags, 'beachflags registered');
  assert.equal(engineFor('beachflags')?.id, 'beachflags');
  assert.equal(engineFor('race')?.id, 'race');
  assert.equal(engineFor('toss')?.id, 'toss');
  assert.equal(engineFor('statues')?.id, 'statues');
  assert.equal(engineFor('nope'), undefined);
});
