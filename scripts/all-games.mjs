// Starts the one game of each given place in a real browser and photographs it. usage: node scripts/all-games.mjs <base> <place...>
import { chromium } from 'playwright-core';
import { PLACES, COUNTRIES } from '../src/shared/world.ts';
const [base, ...ids] = process.argv.slice(2);
const K = { name: 'loners.name', look: 'loners.look', stamps: 'loners.stamps' };
const b = await chromium.launch({ args: ['--use-angle=gl-egl', '--enable-gpu', '--ignore-gpu-blocklist'] });
let bad = 0;
for (const id of ids) {
  const place = PLACES.find((p) => p.id === id);
  const p = await b.newPage({ viewport: { width: 1000, height: 640 } });
  const errs = []; let game = null;
  p.on('pageerror', (e) => errs.push(e.message));
  p.on('websocket', (w) => w.on('framereceived', (f) => { const m = JSON.parse(String(f.payload)); if (m.t === 'game') game = m.g; if (m.t === 'welcome') game = m.game; }));
  await p.addInitScript(([k, isos]) => {
    localStorage.setItem(k.name, '"Asha"');
    localStorage.setItem(k.look, JSON.stringify({ shape: 'pebble', body: '#e8a13c', band: '#1f6f78', topper: 'leaf' }));
    localStorage.setItem(k.stamps, JSON.stringify(isos.map((iso) => ({ iso, at: Date.now() }))));
  }, [K, COUNTRIES.map((c) => c.iso)]);
  await p.goto(`${base}/#/${place.iso}/${id}`);
  try {
    await p.waitForSelector('.pl-game .pl-playbig', { timeout: 25000 });
    await p.waitForTimeout(3500);
    await p.locator('.pl-game .pl-playbig').click();
    // First Play opens the 3-card tutorial; "Got it, play" starts the round.
    await p.waitForTimeout(600);
    const tut = p.locator('dialog.pl-tut .pl-tut-go');
    if (await tut.count() > 0) {
      const cards = await p.locator('dialog.pl-tut .pl-tut-card').count();
      console.log('tutorial', id, `${cards} cards`);
      if (cards !== 3) { bad++; console.log('FAIL', id, 'tutorial cards', cards); }
      await tut.click();
    }
    for (let k = 0; k < 30 && !['play', 'break'].includes(game?.phase); k++) await p.waitForTimeout(400);
    await p.waitForTimeout(5500);
    await p.screenshot({ path: `shots/game-${place.game}.png` });
    const right = game?.game === place.game, run = ['play', 'break', 'over'].includes(game?.phase);
    const fps = await p.evaluate(() => new Promise((r) => { let n = 0; const t = performance.now(); const f = () => { n++; performance.now() - t < 1000 ? requestAnimationFrame(f) : r(n); }; f(); }));
    if (!right || !run || errs.length) bad++;
    console.log(right && run && !errs.length ? 'PASS' : 'FAIL', id, place.game, game?.game, game?.phase, `${game?.players.length}p`, `${fps}fps`, errs.slice(0, 2).join(' | '));
  } catch (e) { bad++; console.log('FAIL', id, place.game, e.message.split('\n')[0], errs.slice(0, 2).join(' | ')); await p.screenshot({ path: `shots/game-${place.game}.png` }); }
  await p.close();
  await new Promise((r) => setTimeout(r, 1500));
}
await b.close(); console.log('bad', bad); process.exit(bad ? 1 : 0);
