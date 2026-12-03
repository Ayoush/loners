// Globe click-through: every one of the 38 places via label AND via mesh.
// usage: node scripts/click-all.mjs <base>
// Seeds localStorage like scripts/click.mjs so dives pass dialogs silently.
// Fast path: only waits for location.hash (the dive landing), not place load.
import { chromium } from 'playwright-core';

const PLACES = [
  ['thar', 'IN', 'India', 'The Stepwell Village'], ['punjab', 'IN', 'India', 'The Mustard Fields'],
  ['meghalaya', 'IN', 'India', 'The Root Bridge'], ['fatehpur', 'IN', 'India', 'The Pachisi Courtyard'],
  ['thanjavur', 'IN', 'India', 'The Temple Town'],
  ['guilin', 'CN', 'China', 'The Karst River'], ['beijing', 'CN', 'China', 'The Hutong Yard'],
  ['dunhuang', 'CN', 'China', 'The Singing Sands'], ['hangzhou', 'CN', 'China', 'The West Lake'],
  ['redrock', 'US', 'United States', 'Red Rock Meadow'], ['newyork', 'US', 'United States', 'The Harbor Park'],
  ['ohio', 'US', 'United States', 'The County Fair'], ['keys', 'US', 'United States', 'The Lighthouse Key'],
  ['java', 'ID', 'Indonesia', 'The Terraces'], ['minang', 'ID', 'Indonesia', 'The Horn-Roof Village'],
  ['toraja', 'ID', 'Indonesia', 'The Boat-Roof Valley'], ['bali', 'ID', 'Indonesia', 'The Water Temple'],
  ['lahore', 'PK', 'Pakistan', 'The Walled Garden'], ['swat', 'PK', 'Pakistan', 'The Pine Valley'],
  ['sindh', 'PK', 'Pakistan', 'The Old Brick City'], ['ziarat', 'PK', 'Pakistan', 'The Juniper Hills'],
  ['zuma', 'NG', 'Nigeria', 'Under the Great Rock'], ['osogbo', 'NG', 'Nigeria', 'The Sacred Grove'],
  ['calabar', 'NG', 'Nigeria', 'The River Coast'], ['kano', 'NG', 'Nigeria', 'The Old City Gate'],
  ['rio', 'BR', 'Brazil', 'The Bay Beach'], ['iguacu', 'BR', 'Brazil', 'The Great Falls'],
  ['salvador', 'BR', 'Brazil', 'The Coloured Street'], ['manaus', 'BR', 'Brazil', 'The River Forest'],
  ['paharpur', 'BD', 'Bangladesh', 'The Mango Country'], ['srimangal', 'BD', 'Bangladesh', 'The Tea Garden'],
  ['sundarban', 'BD', 'Bangladesh', 'The Mangrove Village'],
  ['karelia', 'RU', 'Russia', 'The Birch Lake'], ['moscow', 'RU', 'Russia', 'The Old Courtyard'],
  ['baikal', 'RU', 'Russia', 'The Deep Lake'],
  ['simien', 'ET', 'Ethiopia', 'The Highland Meadow'], ['harar', 'ET', 'Ethiopia', 'The Coloured Lanes'],
  ['konso', 'ET', 'Ethiopia', 'The Stone Terraces'],
];

const base = process.argv[2];
const b = await chromium.launch({ args: ['--use-angle=gl-egl', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
p.on('pageerror', (e) => console.log('PAGEERROR', e.message));
await p.addInitScript(() => {
  localStorage['loners.name'] = '"Asha"';
  localStorage['loners.look'] = JSON.stringify({ shape: 'pebble', body: '#e8a13c', band: '#1f6f78', topper: 'leaf' });
  localStorage['loners.stamps'] = JSON.stringify(['IN', 'CN', 'US', 'ID', 'PK', 'NG', 'BR', 'BD', 'RU', 'ET'].map((iso) => ({ iso, at: Date.now() })));
  localStorage['loners:seen-enter'] = '1';
  localStorage['loners:chatnote'] = '1';
});

const state = () => p.evaluate(() => window.__lonersGlobeState ? window.__lonersGlobeState() : null);
async function ready() {
  await p.goto(base, { waitUntil: 'load' });
  await p.waitForFunction(() => {
    const s = window.__lonersGlobeState ? window.__lonersGlobeState() : null;
    return s && s.anchors.length >= 5;
  }, null, { timeout: 30000 });
  await p.waitForTimeout(1500);
}
async function focusCountry(iso, name) {
  for (let i = 0; i < 30; i++) {
    const s = await state();
    if (s && s.focus === iso && s.anchors.some((a) => a.kind === 'place')) return true;
    if (i === 0) {
      const lab = p.locator('.globe-card.globe-country', { hasText: name }).first();
      if (await lab.count()) {
        const r = await lab.boundingBox().catch(() => null);
        if (r) await p.mouse.click(r.x + r.width / 2, r.y + r.height / 2).catch(() => {});
      }
    }
    await p.waitForTimeout(1000);
  }
  return false;
}

let pass = 0, fail = 0;
const fails = [];
for (const way of ['label', 'mesh']) {
  for (const [id, iso, cname, pname] of PLACES) {
    const want = `#/${iso}/${id}`;
    let ok = false;
    try {
      await ready();
      const focused = await focusCountry(iso, cname);
      if (!focused) throw new Error('country never focused');
      if (way === 'label') {
        const el = p.locator('.globe-place', { hasText: pname }).first();
        const r = await el.boundingBox({ timeout: 8000 });
        if (!r) throw new Error('no label box');
        await p.mouse.click(r.x + r.width / 2, r.y + r.height / 2);
      } else {
        const s = await state();
        const a = s.anchors.find((x) => x.key === id && x.kind === 'place');
        if (!a) throw new Error('no place anchor');
        const box = await p.locator('#scene canvas').boundingBox();
        await p.mouse.click(box.x + a.x, box.y + a.y);
      }
      await p.waitForFunction((w) => location.hash === w, want, { timeout: 15000 });
      ok = true;
    } catch (e) {
      fails.push(`${way} ${want} (${String(e.message).slice(0, 60)})`);
    }
    if (ok) pass++; else fail++;
    console.log(way, want, ok ? 'OK' : 'FAIL');
  }
}
console.log(`\nRESULT ${pass}/${pass + fail} landed`);
if (fails.length) console.log('FAILURES:\n' + fails.join('\n'));
await b.close();
if (fail) process.exit(1);
