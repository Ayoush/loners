// QA round 2: two humans (desktop 1280x800 + phone 390x844 touch) through a
// full round of every game: join, turn indicator within 5 s, 5+ acts each,
// sync, round end with winners + confetti + Play again, play again once.
// usage: node scripts/play-e2e.mjs <base> [placeId...]
// Screenshots: shots/qa2-<game>-{1..4}.png. Exits nonzero on any failure.
import { chromium } from 'playwright-core';
import { PLACES, COUNTRIES } from '../src/shared/world.ts';
import { expected as hopExpected } from '../src/shared/games/hop.ts';

const base = process.argv[2] ?? 'http://localhost:8831';
const only = process.argv.slice(3);
const ISOS = COUNTRIES.map((c) => c.iso);
const LOOK = { base: 'kid', coat: '#3d7a57', hat: '#f2a33a', skin: '#f3e6cf' };
const LOOK2 = { base: 'sailor', coat: '#23395d', hat: '#c8443a', skin: '#e8b98a' };

let bad = 0;
const passes = [];
const fails = [];
function ok(n, v, x = '') {
  console.log(v ? 'PASS' : 'FAIL', n, x);
  if (v) passes.push(n); else { bad++; fails.push(n); }
}

const browser = await chromium.launch({
  args: ['--use-angle=gl-egl', '--enable-gpu', '--ignore-gpu-blocklist'],
});

async function newHuman(name, look, vp, touch) {
  const ctx = await browser.newContext({
    viewport: vp, hasTouch: touch, isMobile: touch,
    userAgent: touch
      ? 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15'
      : undefined,
  });
  const p = await ctx.newPage();
  const H = { me: null, game: null, evs: [], chats: [], states: 0, joins: [], errors: [] };
  p.on('pageerror', (e) => H.errors.push(`${name}: ${e.message?.split('\n')[0] ?? e}`));
  p.on('websocket', (w) => {
    w.on('framereceived', (f) => {
      let m; try { m = JSON.parse(String(f.payload)); } catch { return; }
      if (m.t === 'welcome') { H.me = m.id; H.game = m.game; }
      else if (m.t === 'game') H.game = m.g;
      else if (m.t === 'ev') H.evs.push(m.ev);
      else if (m.t === 'chat') H.chats.push(m);
      else if (m.t === 'join') H.joins.push(m);
      else if (m.t === 'state' && m.id !== H.me) H.states++;
    });
    // Own movement the client sends: positions for the walk servo.
    w.on('framesent', (f) => {
      let m; try { m = JSON.parse(String(f.payload)); } catch { return; }
      if (m.t === 'state' && Number.isFinite(m.x)) H.sent = { x: m.x, z: m.z, yaw: m.yaw, speed: m.speed, at: Date.now() };
    });
  });
  await p.addInitScript(([isos, nm, lk]) => {
    localStorage.setItem('loners.name', JSON.stringify(nm));
    localStorage.setItem('loners.look', JSON.stringify(lk));
    localStorage.setItem('loners.stamps', JSON.stringify(isos.map((iso) => ({ iso, at: Date.now() }))));
  }, [ISOS, name, look]);
  return { p, H, name };
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function waitFor(fn, ms, step = 250) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    if (await fn()) return true;
    await sleep(step);
  }
  return await fn();
}
// Click a button by role name; blur afterwards so Space/Enter hit the game, not the button.
async function press(p, name) {
  const b = p.getByRole('button', { name });
  await b.first().waitFor({ timeout: 8000 });
  try { await b.first().tap({ timeout: 4000 }); }
  catch { await b.first().click({ timeout: 8000 }); }
  await p.evaluate(() => (document.activeElement instanceof HTMLElement) && document.activeElement.blur());
}
async function blur(p) {
  await p.evaluate(() => (document.activeElement instanceof HTMLElement) && document.activeElement.blur());
}
async function hint(p) {
  try { return ((await p.locator('.pl-livehint').first().textContent({ timeout: 2000 })) ?? '').trim(); }
  catch { return ''; }
}
// Closed-loop walk to (tx, tz): probe W and A to learn the camera-relative
// headings from the client's own sent positions, then tap the best key.
async function servoTo(p, H, tx, tz, ms = 9000) {
  await blur(p);
  if (!H.sent) return false;
  async function probe(key, dur = 450) {
    const a = { x: H.sent.x, z: H.sent.z };
    await p.keyboard.down(key);
    await sleep(dur);
    await p.keyboard.up(key);
    await sleep(180);
    const b = H.sent;
    return Math.atan2(b.x - a.x, b.z - a.z);
  }
  const wDir = await probe('w');
  const aDir = await probe('a');
  const keys = [['w', wDir], ['a', aDir], ['s', wDir + Math.PI], ['d', aDir + Math.PI]];
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    const cur = H.sent;
    const dx = tx - cur.x, dz = tz - cur.z;
    if (Math.hypot(dx, dz) < 0.9) return true;
    const want = Math.atan2(dx, dz);
    let best = keys[0], bd = Infinity;
    for (const k of keys) {
      const rel = Math.abs(((want - k[1] + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
      if (rel < bd) { bd = rel; best = k; }
    }
    await p.keyboard.down(best[0]);
    await sleep(350);
    await p.keyboard.up(best[0]);
  }
  const cur = H.sent;
  return Math.hypot(tx - cur.x, tz - cur.z) < 1.4;
}

// Keep walking: camera-relative keys, face-centre happens on round start.
async function stroll(p, ms) {
  const keys = ['w', 'a', 'w', 'd', 'w', 's', 'w', 'a'];
  const t0 = Date.now();
  let i = 0;
  await blur(p);
  while (Date.now() - t0 < ms) {
    const k = keys[i++ % keys.length];
    await p.keyboard.down(k);
    await sleep(450 + Math.random() * 350);
    await p.keyboard.up(k);
    await sleep(120);
  }
}

// DEV-only fast rounds: the page's ?secs= rides the socket to the room,
// which scales the catalog clock down (never up) when DEV=1. SECS=0 (or a
// non-numeric value) disables the override and runs full catalog clocks.
const SECS = Number(process.env.SECS ?? '40');
const secsQ = Number.isFinite(SECS) && SECS >= 5 ? `?secs=${Math.min(600, Math.floor(SECS))}` : '';

async function joinBoth(A, B, place) {
  await A.p.goto(`${base}/${secsQ}#/${place.iso}/${place.id}`);
  await B.p.goto(`${base}/${secsQ}#/${place.iso}/${place.id}`);
  await A.p.waitForSelector('.pl-game', { timeout: 30000 });
  await B.p.waitForSelector('.pl-game', { timeout: 30000 });
  const gotA = await waitFor(() => A.H.me !== null, 20000);
  const gotB = await waitFor(() => B.H.me !== null, 20000);
  if (!gotA || !gotB) return false;
  await sleep(2500); // let the scene settle, arrival reveal
  return true;
}

async function startRound(A, B) {
  // Both press back-to-back so both land in the same 5 s countdown.
  await press(A.p, /^Play/);
  try { await press(B.p, /^Play/); } catch { /* B may already be in */ }
  for (let i = 0; i < 4; i++) {
    let any = false;
    for (const H of [A, B]) {
      const tut = H.p.locator('dialog.pl-tut .pl-tut-go');
      if (await tut.count() > 0) {
        any = true;
        try { await tut.click({ timeout: 3000 }); } catch { /* already closed */ }
      }
    }
    if (!any) break;
    await sleep(600);
  }
  const started = await waitFor(
    () => ['play', 'break'].includes(A.H.game?.phase) || ['play', 'break'].includes(B.H.game?.phase), 30000);
  return started;
}

function bothIn(game, A, B) {
  return !!game && game.players.includes(A.H.me) && game.players.includes(B.H.me);
}

async function runPlace(place) {
  const game = place.game;
  console.log('\n###', place.id, game);
  const A = await newHuman('Asha', LOOK, { width: 1280, height: 800 }, false);
  const B = await newHuman('Ben', LOOK2, { width: 390, height: 844 }, true);
  const tag = `qa2-${game}`;
  try {
    if (!await joinBoth(A, B, place)) { ok(`${tag} join`, false, 'no welcome'); return; }
    ok(`${tag} join`, true);
    await A.p.screenshot({ path: `shots/${tag}-1.png` });
    if (!await startRound(A, B)) { ok(`${tag} round-start`, false, JSON.stringify(A.H.game?.phase)); return; }
    ok(`${tag} round-start`, true, `${A.H.game?.phase} ${(A.H.game?.players.length ?? 0)}p`);
    // Whose turn / what to do, within 5 s of the round starting.
    const hintOk = await waitFor(async () => (await hint(A.p)).length > 3 && (await hint(B.p)).length > 3, 5000);
    const ha = await hint(A.p), hb = await hint(B.p);
    ok(`${tag} hint-5s`, hintOk, `A:"${ha.slice(0, 60)}" B:"${hb.slice(0, 60)}"`);
    await A.p.screenshot({ path: `shots/${tag}-3.png` });
    const over = await drive(place, A, B, tag);
    ok(`${tag} round-end`, over.seen, over.detail);
    if (over.seen) {
      await A.p.screenshot({ path: `shots/${tag}-4.png` }).catch(() => {});
      await sleep(400);
      const winText = await A.p.locator('.pl-winners').first().textContent().catch(() => '');
      const confetti = await A.p.locator('.pl-confetti').count().catch(() => 0);
      ok(`${tag} winners`, /win|No winners/i.test(winText ?? ''), (winText ?? '').slice(0, 80));
      ok(`${tag} confetti`, confetti > 0);
      // Play again once, fast: the over screen only lives 8 s.
      await press(A.p, /Play again/).catch(() => {});
      await press(B.p, /Play again/).catch(() => {});
      const again = await waitFor(
        () => ['countdown', 'play', 'break'].includes(A.H.game?.phase), 25000);
      ok(`${tag} play-again`, again, A.H.game?.phase ?? '?');
    }
    const errs = [...A.H.errors, ...B.H.errors];
    ok(`${tag} no-page-errors`, errs.length === 0, errs.slice(0, 3).join(' | '));
  } catch (e) {
    ok(`${tag} harness`, false, String(e).split('\n')[0]);
  } finally {
    await A.p.context().close().catch(() => {});
    await B.p.context().close().catch(() => {});
  }
}

// Act counters live on the harness humans.
async function drive(place, A, B, tag) {
  const engine = A.H.game?.engine ?? B.H.game?.engine ?? 'legacy';
  const t0 = Date.now();
  const acts = { A: 0, B: 0 };
  const count = { A: 0, B: 0 }; // game acts per human (rolls/moves/throws/hops/dives/pokes)
  await B.p.screenshot({ path: `shots/${tag}-2.png` }).catch(() => {});
  const clockCap = { race: 660000, mancala: 660000, toss: 260000, stack: 700000, dodge: 340000 }[engine] ?? 200000;
  const need = 5;
  let midShot = false;
  let overs = 0;
  let round = (A.H.game ?? B.H.game)?.round ?? 1;
  while (Date.now() - t0 < clockCap) {
    const g = A.H.game ?? B.H.game;
    if (!g) { await sleep(500); continue; }
    if (g.round !== round && (g.phase === 'play' || g.phase === 'break')) {
      round = g.round; // fresh round: acts accumulate across rounds
    }
    if (g.phase === 'over') {
      if (!bothIn(g, A, B)) {
        console.log(`... round ${g.round} without both humans, playing on`);
        await sleep(9000); // let the table start the next countdown
        continue;
      }
      overs++;
      if ((count.A < need || count.B < need) && overs < 5) {
        console.log(`... round ${g.round} both in but acts short (A:${count.A} B:${count.B}), playing on`);
        await sleep(9000);
        continue;
      }
      const syncOk = B.H.game?.phase === 'over' || (await waitFor(() => B.H.game?.phase === 'over', 5000));
      ok(`${tag} sync-over`, syncOk);
      const actsOk = count.A >= need && count.B >= need;
      ok(`${tag} acts-5-each`, actsOk, `A:${count.A} B:${count.B} walk:${acts.A}/${acts.B}`);
      return { seen: true, detail: `round=${g.round} winners=${JSON.stringify(g.winners).slice(0, 60)}` };
    }
    if (!midShot && Date.now() - t0 > 15000) {
      midShot = true;
      await B.p.screenshot({ path: `shots/${tag}-2.png` }).catch(() => {});
    }
    try {
      if (engine === 'race') await driveRace(A, B, acts, count);
      else if (engine === 'mancala') await driveMancala(A, B, acts, count);
      else if (engine === 'hop') await driveHop(A, B, acts, count);
      else if (engine === 'toss') await driveToss(A, B, acts, count);
      else if (engine === 'stack') await driveStack(A, B, acts, count);
      else if (engine === 'dodge') await driveDodge(A, B, acts, count);
      else if (engine === 'beachflags') await driveBeach(A, B, acts, count);
      else if (engine === 'blind') await driveBlind(A, B, acts, count);
      else await driveRun(A, B, acts, count);
    } catch { /* one bad beat must not kill the round */ }
    await sleep(400);
  }
  const g = A.H.game;
  return { seen: g?.phase === 'over', detail: `timeout phase=${g?.phase} A:${count.A} B:${count.B}` };
}

function gameOf(H) { return H.H.game; }
function myTurn(H) {
  const g = gameOf(H);
  return !!g && g.turn === H.H.me && (g.phase === 'play' || g.phase === 'break');
}

async function driveRace(A, B, acts, count) {
  for (const H of [A, B]) {
    const g = gameOf(H);
    if (!g || g.phase === 'over') continue;
    if (g.turn !== H.H.me || g.phase !== 'play') continue;
    const d = g.data;
    if (d.die === 0) {
      try { await press(H.p, /^(Roll|Cast)$/); count[H === A ? 'A' : 'B']++; }
      catch { await H.p.keyboard.press('r'); count[H === A ? 'A' : 'B']++; }
      await sleep(1700);
    } else if ((d.legal ?? []).length > 0) {
      await blur(H.p);
      await H.p.keyboard.press('Enter');
      count[H === A ? 'A' : 'B']++;
      await sleep(900);
    } else {
      await sleep(1400); // no moves: the server passes after the beat
    }
  }
}

async function driveMancala(A, B, acts, count) {
  for (const H of [A, B]) {
    const g = gameOf(H);
    if (!g || g.phase === 'over') continue;
    if (g.turn !== H.H.me || g.phase !== 'play') continue;
    if ((g.data?.legal ?? []).length === 0) { await sleep(1000); continue; }
    await blur(H.p);
    await H.p.keyboard.press('Enter');
    count[H === A ? 'A' : 'B']++;
    await sleep(1100);
  }
}

async function driveHop(A, B, acts, count) {
  for (const H of [A, B]) {
    const g = gameOf(H);
    if (!g || g.phase !== 'play') continue;
    const me = H.H.me;
    const p = g.data?.players?.[me];
    if (!p || p.done) continue;
    if (p.stage === 'throw') {
      await blur(H.p);
      await H.p.keyboard.press('t');
      count[H === A ? 'A' : 'B']++;
      await sleep(700);
    } else {
      const layout = g.data?.layout ?? [];
      const cp = { ...p };
      let want = -99;
      try { want = hopExpected({ layout }, cp); } catch { want = -99; }
      if (want === -99 || want < -1 || want >= layout.length) { await sleep(700); continue; }
      const feet = want >= 0 ? (layout[want]?.feet ?? 1) : 1;
      await blur(H.p);
      await H.p.keyboard.press(feet === 2 ? 'ArrowUp' : 'ArrowLeft');
      count[H === A ? 'A' : 'B']++;
      await sleep(650);
    }
  }
}

async function driveToss(A, B, acts, count) {
  for (const H of [A, B]) {
    const g = gameOf(H);
    if (!g || g.phase !== 'play') continue;
    if (g.turn !== H.H.me) continue;
    const mode = g.data?.mode ?? 'pitch';
    const label = mode === 'marble' ? 'Flick' : mode === 'petanque' ? 'Toss' : 'Throw';
    try { await press(H.p, new RegExp(`^${label}`)); }
    catch { await H.p.keyboard.press(' '); }
    count[H === A ? 'A' : 'B']++;
    await sleep(1200);
  }
}

async function driveStack(A, B, acts, count) {
  for (const H of [A, B]) {
    const g = gameOf(H);
    if (!g) continue;
    if (g.phase === 'over') continue;
    const me = H.H.me;
    const mine = (g.phase === 'break' && g.thrower === me) ||
      (g.phase === 'play' && g.ball?.holder === me);
    if (mine) {
      await blur(H.p);
      await H.p.keyboard.down('Space');
      await sleep(650);
      await H.p.keyboard.up('Space');
      count[H === A ? 'A' : 'B']++;
      await sleep(1500);
    } else if (g.phase === 'play') {
      await stroll(H.p, 900); // dodge, chase stones
      acts[H === A ? 'A' : 'B']++;
    } else {
      await sleep(800);
    }
  }
}

async function driveDodge(A, B, acts, count) {
  for (const H of [A, B]) {
    const g = gameOf(H);
    if (!g || g.phase !== 'play') continue;
    const me = H.H.me;
    const balls = g.data?.balls ?? [];
    const mine = balls.find((b) => b.holder === me && !b.flying);
    if (mine) {
      await blur(H.p);
      await H.p.keyboard.down('Space');
      await sleep(300);
      await H.p.keyboard.up('Space');
      count[H === A ? 'A' : 'B']++;
      await sleep(1200);
    } else {
      // Walk to the nearest loose ball and pick it up by proximity.
      const free = balls.filter((b) => !b.flying && !b.holder);
      if (free.length > 0 && H.H.sent) {
        let best = free[0], bd = Infinity;
        for (const b of free) {
          const d = Math.hypot(b.x - H.H.sent.x, b.z - H.H.sent.z);
          if (d < bd) { bd = d; best = b; }
        }
        if (bd > 1.0) await servoTo(H.p, H, best.x, best.z, 2600);
        else await sleep(300);
        acts[H === A ? 'A' : 'B']++;
      } else {
        if (balls.some((b) => b.flying) && Math.random() < 0.4) {
          await blur(H.p);
          await H.p.keyboard.press('c');
          count[H === A ? 'A' : 'B']++;
        }
        await stroll(H.p, 900); // cross the court when no ball is loose
        acts[H === A ? 'A' : 'B']++;
      }
    }
  }
}

async function driveBeach(A, B, acts, count) {
  for (const H of [A, B]) {
    const g = gameOf(H);
    if (!g || g.phase !== 'play') continue;
    const mode = g.data?.mode;
    if (mode === 'go') {
      try { await press(H.p, /^Dive/); }
      catch { await H.p.keyboard.press(' '); }
      count[H === A ? 'A' : 'B']++;
      await sleep(1500);
    } else {
      await stroll(H.p, 900);
      acts[H === A ? 'A' : 'B']++;
    }
  }
}

async function driveBlind(A, B, acts, count) {
  for (const H of [A, B]) {
    const g = gameOf(H);
    if (!g || g.phase !== 'play') continue;
    if (Math.random() < 0.5) {
      try { await press(H.p, /^Poke/); }
      catch { await H.p.keyboard.press(' '); }
      count[H === A ? 'A' : 'B']++;
      await sleep(800);
    }
    await stroll(H.p, 900);
    acts[H === A ? 'A' : 'B']++;
  }
}

async function driveRun(A, B, acts, count) {
  for (const H of [A, B]) {
    const g = gameOf(H);
    if (!g || g.phase !== 'play') continue;
    await stroll(H.p, 900);
    acts[H === A ? 'A' : 'B']++;
    count[H === A ? 'A' : 'B']++; // runs are this game's acts
  }
}

const places = only.length > 0
  ? only.map((id) => PLACES.find((p) => p.id === id)).filter(Boolean)
  : PLACES;
if (places.length === 0) { console.log('no such place'); process.exit(2); }
for (const place of places) await runPlace(place);
await browser.close();
console.log(`\n${passes.length} passes, ${fails.length} failures`);
if (fails.length > 0) console.log('failures:', [...new Set(fails.map((f) => f.split(' ').slice(0, 2).join(' ')))].join(', '));
process.exit(bad ? 1 : 0);
