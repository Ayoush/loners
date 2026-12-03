// sunAt against independent sunrise/sunset instants (sunrise-sunset.org,
// geometric centre ~-0.83 deg at rise/set) plus Intl time formatting.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sunAt, subsolar, localTime } from './sun.ts';

test('elevation near -0.83 at known rise/set instants', () => {
  const cases: Array<[number, number, string]> = [
    // London, midsummer sunrise/sunset.
    [51.5, -0.15, '2026-06-21T03:43:12+00:00'],
    [51.5, -0.15, '2026-06-21T20:21:39+00:00'],
    // Sydney winter sunrise/sunset (Sydney is ~+10/+11 in June).
    [-33.86, 151.21, '2026-06-20T20:59:54+00:00'],
    [-33.86, 151.21, '2026-06-21T06:53:53+00:00'],
    // New York midwinter sunrise/sunset.
    [40.71, -74.0, '2026-12-21T12:16:29+00:00'],
    [40.71, -74.0, '2026-12-21T21:31:50+00:00'],
  ];
  for (const [lat, lon, iso] of cases) {
    const { elevation } = sunAt(lat, lon, new Date(iso));
    assert.ok(
      Math.abs(elevation + 0.833) < 1,
      `${lat},${lon} ${iso}: elevation ${elevation.toFixed(3)}`,
    );
  }
});

test('midday sun is up, midnight sun is down', () => {
  const noon = sunAt(51.5, -0.15, new Date('2026-06-21T12:02:25+00:00'));
  assert.ok(noon.elevation > 50, `solar noon elevation ${noon.elevation}`);
  const night = sunAt(51.5, -0.15, new Date('2026-06-21T00:00:00+00:00'));
  assert.ok(night.elevation < -10, `midnight elevation ${night.elevation}`);
  assert.ok(noon.azimuth >= 0 && noon.azimuth < 360, 'azimuth in range');
});

test('subsolar point is under a near-overhead sun', () => {
  const at = new Date('2026-06-21T12:00:00+00:00');
  const sub = subsolar(at);
  const { elevation } = sunAt(sub.lat, sub.lon, at);
  assert.ok(elevation > 89, `subsolar elevation ${elevation}`);
});

test('localTime formats a place clock', () => {
  const at = new Date('2026-06-21T12:00:00+00:00');
  assert.equal(localTime('Asia/Kolkata', at), '5:30 pm');
  assert.equal(localTime('America/New_York', at), '8:00 am');
  assert.equal(localTime('Bogus/Zone', at), '12:00 pm');
});
