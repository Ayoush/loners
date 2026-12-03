// Contact sheet material for places: spawn view + high view. usage: PORT=n node scripts/places.mjs <id...>  -> shots/pl-<id>-{0,4}.png
import { createServer } from 'vite';
import { chromium } from 'playwright-core';
const port = Number(process.env.PORT ?? 5391);
const srv = await (await createServer({ logLevel: 'error', server: { port, hmr: false } })).listen();
const b = await chromium.launch({ args: ['--use-angle=gl-egl', '--enable-gpu', '--ignore-gpu-blocklist'] });
for (const id of process.argv.slice(2)) for (const v of [5, 4]) {
  const p = await b.newPage({ viewport: { width: 800, height: 500 } });
  p.on('pageerror', (e) => console.log(id, 'ERR', e.message)); p.on('console', (m) => m.type() === 'error' && /shader|assert/i.test(m.text()) && console.log(id, m.text().slice(0, 200)));
  const t = Date.now(); await p.goto(`http://localhost:${port}/scripts/sheet.html?id=${id}&v=${v}`); await p.waitForTimeout(1600);
  console.log(id, v, await p.evaluate('window.I').catch(() => '?')); await p.screenshot({ path: `shots/pl-${id}-${v}.png` }); await p.close();
}
await b.close(); await srv.close();
