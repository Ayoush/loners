// Frame times while rotating, then a filmstrip of the dive. usage: node scripts/dive.mjs <base>
import { chromium } from 'playwright-core';
const b = await chromium.launch({ args: ['--use-angle=gl-egl', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
p.on('pageerror', (e) => console.log('PAGEERROR', e.message));
await p.addInitScript(() => { localStorage['loners.name'] = '"Asha"'; localStorage['loners.look'] = JSON.stringify({ shape: 'pebble', body: '#e8a13c', band: '#1f6f78', topper: 'leaf' }); localStorage['loners.stamps'] = JSON.stringify([{ iso: 'IN', at: Date.now() }]); localStorage['loners:chatnote'] = '1'; });
await p.goto(process.argv[2]); await p.waitForTimeout(9000);
const rec = () => p.evaluate(() => { window.__f = []; let l = performance.now(); const f = (t) => { window.__f.push(t - l); l = t; window.__r = requestAnimationFrame(f); }; requestAnimationFrame(f); });
const rep = async (n) => console.log(n, await p.evaluate(() => { cancelAnimationFrame(window.__r); const a = window.__f.slice(2).sort((x, y) => x - y); return `frames ${a.length} p50 ${a[a.length >> 1].toFixed(1)} p95 ${a[Math.floor(a.length * .95)].toFixed(1)} max ${a.at(-1).toFixed(1)} ms`; }));
await rec(); await p.mouse.move(640, 500); await p.mouse.down();
for (let i = 0; i < 60; i++) { await p.mouse.move(640 + i * 4, 500 - i, { steps: 1 }); await p.waitForTimeout(16); }
await p.mouse.up(); for (let i = 0; i < 12; i++) { await p.mouse.wheel(0, -60); await p.waitForTimeout(60); } await rep('rotate+zoom');
await p.locator('#q').fill('India'); await p.keyboard.press('Enter'); await p.locator('#q').dispatchEvent('change'); await p.waitForTimeout(4000);
await p.screenshot({ path: 'shots/dive-0.png' });
await rec(); await p.locator('.globe-place', { hasText: 'Stepwell' }).click({ force: true });
for (let i = 1; i <= 14; i++) { await p.waitForTimeout(260); await p.screenshot({ path: `shots/dive-${i}.png` }); }
await p.waitForTimeout(3000); await p.screenshot({ path: 'shots/dive-15.png' }); await rep('dive'); await b.close();
