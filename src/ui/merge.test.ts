import test from 'node:test';
import assert from 'node:assert/strict';
import { mergeMe, sanitizeName, unionStamps, validStamps } from './merge.ts';

test('union keeps every iso and the earliest date', () => {
  const got = unionStamps(
    [{ iso: 'IN', at: 300 }, { iso: 'NP', at: 100 }],
    [{ iso: 'IN', at: 200 }],
  );
  assert.deepEqual(got, [{ iso: 'NP', at: 100 }, { iso: 'IN', at: 200 }]);
});

test('merge with no server keeps local stamps', () => {
  const local = [{ iso: 'IN', at: 50 }];
  assert.deepEqual(mergeMe(local, null), local);
});

test('merge never loses a stamp when offline then signed in', () => {
  const local = [{ iso: 'IN', at: 10 }, { iso: 'BT', at: 30 }];
  const server = { email: 'a@b.c', stamps: [{ iso: 'NP', at: 20 }] };
  const got = mergeMe(local, server);
  assert.deepEqual(got.map((s) => s.iso).sort(), ['BT', 'IN', 'NP']);
});

test('validStamps drops junk but keeps good stamps', () => {
  const got = validStamps([
    { iso: 'IN', at: 5 }, { iso: 'xx', at: 1 }, { iso: 'NP' }, 'nope', null, { iso: 'USA', at: 2 },
  ]);
  assert.deepEqual(got, [{ iso: 'IN', at: 5 }]);
});

test('empty both sides stays empty', () => {
  assert.deepEqual(mergeMe([], null), []);
});

test('union keeps two places in one country apart, earliest at each', () => {
  const got = unionStamps(
    [{ iso: 'IN', at: 300, place: 'thar' }],
    [{ iso: 'IN', at: 200, place: 'punjab' }, { iso: 'IN', at: 100 }],
  );
  assert.deepEqual(got, [
    { iso: 'IN', at: 100 },
    { iso: 'IN', at: 200, place: 'punjab' },
    { iso: 'IN', at: 300, place: 'thar' },
  ]);
});

test('union dedupes a repeat visit to the same place', () => {
  const got = unionStamps(
    [{ iso: 'IN', at: 50, place: 'thar' }],
    [{ iso: 'IN', at: 90, place: 'thar' }],
  );
  assert.deepEqual(got, [{ iso: 'IN', at: 50, place: 'thar' }]);
});

test('validStamps keeps good places and drops bad ones', () => {
  const got = validStamps([
    { iso: 'IN', at: 5, place: 'thar' },
    { iso: 'IN', at: 6, place: 'NO WAY' },
    { iso: 'IN', at: 7, place: 42 },
  ]);
  assert.deepEqual(got, [{ iso: 'IN', at: 5, place: 'thar' }, { iso: 'IN', at: 6 }, { iso: 'IN', at: 7 }]);
});

test('sanitizeName trims, strips controls and caps at 20 chars', () => {
  assert.equal(sanitizeName('  Amma  '), 'Amma');
  assert.equal(sanitizeName('a'.repeat(30)), 'a'.repeat(20));
  assert.equal(sanitizeName('a\tb\nc'), 'abc');
  assert.equal(sanitizeName(42), '');
  assert.equal(sanitizeName(''), '');
});
