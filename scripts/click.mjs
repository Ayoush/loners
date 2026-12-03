// Real clicks: landmark meshes + labels on the globe, then every emote button. usage: node scripts/click.mjs <base>
import { chromium } from 'playwright-core';
const b = await chromium.launch({ args: ['--use-angle=gl-egl', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
p.on('pageerror', (e) => console.log('PAGEERROR', e.message));
p.on('websocket', (w) => { w.on('framesent', (f) => { const m = JSON.parse(String(f.payload)); if (m.t === 'emote') console.log('sent', m.e); }); });
await p.addInitScript(() => { localStorage['loners.name'] = '"Asha"'; localStorage['loners.look'] = JSON.stringify({ shape: 'pebble', body: '#e8a13c', band: '#1f6f78', topper: 'leaf' }); localStorage['loners.stamps'] = JSON.stringify(['IN','CN','US','ID','PK','NG','BR','BD','RU','ET'].map((iso) => ({ iso, at: Date.now() }))); localStorage['loners:chatnote'] = '1'; });
const go = async () => { await p.goto('about:blank'); await p.goto(process.argv[2]); await p.waitForTimeout(8000); };
for (const way of ['label', 'mesh']) {
  await go();
  const lab = p.locator('.globe-place', { hasText: 'India' }); const r = await lab.boundingBox();
  console.log(way, 'india label', JSON.stringify(r));
  if (way === 'label') await lab.click(); else await p.mouse.click(r.x + r.width / 2, r.y + r.height + 38);
  await p.waitForTimeout(3500); await p.screenshot({ path: `shots/click-${way}-1.png` });
  const pl = p.locator('.globe-place:visible', { hasText: 'Stepwell' }); const q = await pl.boundingBox().catch(() => null);
  console.log(way, 'place label', JSON.stringify(q)); if (!q) continue;
  if (way === 'label') await pl.click(); else await p.mouse.click(q.x + q.width / 2, q.y + q.height + 38);
  await p.waitForTimeout(11000); console.log(way, 'landed at', p.url());
}
await p.waitForTimeout(2000);
for (const [i, n] of ['wave', 'sit', 'dance', 'cheer', 'namaste'].entries()) { await p.locator('.pl-emote').nth(i).click(); await p.waitForTimeout(700); await p.screenshot({ path: `shots/emote-${n}.png` }); await p.waitForTimeout(2500); }
await b.close();
