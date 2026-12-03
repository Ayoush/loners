// Capture the highlight of every AE scene + the flora stretch.
import { chromium } from 'playwright-core';

const PORT = Number(process.env.KIT_PORT || '5199');
const shots = [
  ['welcome', 0, 1, 8], ['welcome', 1, 1, 10],
  ['languages', 0, 1, 9], ['diversity', 0, 2, 18],
  ['traditions', 0, 1, 10], ['traditions', 1, 1, 10],
  ['food', 0, 1, 10], ['history', 0, 1, 12.5],
  ['genius', 0, 2, 14], ['today', 0, 1, 9],
  ['world', 0, 1, 9], ['beliefs', 0, 1, 10],
  ['hospitality', 0, 1, 10], ['border', 0, 1, 8.2],
];
const browser = await chromium.launch({
  args: ['--no-sandbox', '--use-angle=gl-egl', '--enable-gpu', '--ignore-gpu-blocklist'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', (e) => console.log('PAGEERROR', String(e).slice(0, 300)));
for (const [ch, i, s, t] of shots) {
  const url = `http://localhost:5202/scripts/kit-ae.html?ch=${ch}&i=${i}&s=${s}&t=${t}`;
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.waitForTimeout(2500);
  const info = await page.evaluate(() => window.I);
  console.log(ch, i, JSON.stringify(info));
  await page.screenshot({ path: `shots/kit-ae-${ch}-${i}.png` });
}
await page.goto(`http://localhost:5202/scripts/kit-ae.html?ch=flora`, { waitUntil: 'networkidle' });
await page.waitForTimeout(2000);
await page.screenshot({ path: 'shots/kit-ae-flora.png' });
await browser.close();
