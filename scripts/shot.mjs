// usage: node scripts/shot.mjs <path> <out.png> [waitMs] [WxH] [js to run after load]   (own vite + GPU headless screenshot)
import { createServer } from 'vite';
import { chromium } from 'playwright-core';
const [path, out, wait = '5000', size = '1600x900', js] = process.argv.slice(2);
const port = 5300 + Math.floor(Math.random() * 90);
const srv = await (await createServer({ logLevel: 'error', server: { port, hmr: false } })).listen();
const [width, height] = size.split('x').map(Number);
const b = await chromium.launch({ args: ['--use-angle=gl-egl', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width, height } });
p.on('pageerror', (e) => console.log('PAGEERROR', e.message));
await p.goto(`http://localhost:${port}${path}`); await p.waitForTimeout(+wait);
if (js) { await p.evaluate(js); await p.waitForTimeout(3500); }
await p.screenshot({ path: out });
await b.close(); await srv.close();
