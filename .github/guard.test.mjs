import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scan } from './guard.mjs';

const f = (filename, patch, extra = {}) => ({ filename, status: 'modified', additions: patch.split('\n').length, patch, ...extra });

test('a plain game change is clean', () => {
  const r = scan([f('src/shared/games/hop.ts', '+const cells = 8;\n+export const x = cells * 2;')]);
  assert.deepEqual(r, { high: [], review: [] });
});
test('touching CI, dependencies or the map is high risk', () => {
  const r = scan([f('.github/workflows/ci.yml', '+run: echo hi'), f('package.json', '+"left-pad": "1"'), f('public/data/countries.json', '+[]')]);
  assert.equal(r.high.length, 3);
});
test('dangerous code is high risk', () => {
  for (const line of ['+eval(x)', "+import { execSync } from 'node:child_process'", "+fetch('https://evil.example.com/x')", '+const k = process.env.SECRET', '+const s = atob(payload)', '+document.cookie']) {
    assert.ok(scan([f('src/place/hud.ts', line)]).high.length > 0, line);
  }
});
test('known hosts and removed lines are fine', () => {
  const r = scan([f('worker/sky.ts', "+fetch('https://api.open-meteo.com/v1/forecast')\n-eval(old)")]);
  assert.deepEqual(r.high, []);
});
test('sensitive words in narration are flagged for reading, sources may link anywhere', () => {
  const r = scan([f('src/shared/films/in.json', '+"text": "The army crossed the disputed border."'), f('docs/sources-r1.md', '+- https://whc.unesco.org/en/list/252')]);
  assert.equal(r.high.length, 0);
  assert.ok(r.review.some((x) => x.includes('army')));
});
test('unscannable diffs and invisible characters are reported', () => {
  assert.ok(scan([{ filename: 'src/a.ts', status: 'modified', additions: 9000 }]).review.length > 0);
  assert.ok(scan([f('src/a.ts', '+const a = "‮";')]).high.length > 0);
});
