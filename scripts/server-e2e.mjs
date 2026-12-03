// End-to-end check for the worker: two socket clients (chat near/far, game),
// OTP flow incl. wrong-code lockout, presence. Run: node scripts/server-e2e.mjs <base> [otp-code]
// <base> like http://localhost:8791. Needs worker/schema.sql applied to D1 local first.
const base = (process.argv[2] || 'http://localhost:8791').replace(/\/$/, '');
const fixedCode = process.argv[3] || null;
const wsBase = base.replace(/^http/, 'ws');

let failures = 0;
const ok = (cond, name) => {
  console.log(`${cond ? 'PASS' : 'FAIL'} ${name}`);
  if (!cond) failures += 1;
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const next = (arr, pred, timeout = 6000) => new Promise((resolve, reject) => {
  const t0 = Date.now();
  const iv = setInterval(() => {
    const i = arr.findIndex(pred);
    if (i >= 0) { clearInterval(iv); resolve(arr.splice(i, 1)[0]); }
    else if (Date.now() - t0 > timeout) { clearInterval(iv); reject(new Error('timeout')); }
  }, 50);
});

function connect(room) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(`${wsBase}${room}`);
    const msgs = [];
    ws.addEventListener('message', (e) => { try { msgs.push(JSON.parse(e.data)); } catch { /* ignore */ } });
    ws.addEventListener('open', () => resolve({ ws, msgs }));
    ws.addEventListener('error', reject);
    setTimeout(() => reject(new Error('connect timeout')), 8000);
  });
}
const hello = (c, name) => c.ws.send(JSON.stringify({
  t: 'hello', name, look: { shape: 'pebble', body: '#e8a13c', band: '#1f6f78', topper: 'leaf' },
}));
const state = (c, x, z) => c.ws.send(JSON.stringify({ t: 'state', x, z, yaw: 0, speed: 0 }));
// Walk like a real client: the server rejects teleports, so step in small
// increments. Position is learned from the server's place-back replies.
async function walkTo(c, tx, tz) {
  let cur = null;
  const onPlace = (e) => {
    try { const m = JSON.parse(e.data); if (m.t === 'place') cur = { x: m.x, z: m.z }; } catch { /* ignore */ }
  };
  c.ws.addEventListener('message', onPlace);
  state(c, 1000, 1000); // absurd jump: the server answers with our real spot
  await sleep(300);
  for (let i = 0; i < 40 && cur; i++) {
    const d = Math.hypot(tx - cur.x, tz - cur.z);
    if (d < 0.5) break;
    const n = Math.min(d, 1.5);
    cur = { x: cur.x + ((tx - cur.x) / d) * n, z: cur.z + ((tz - cur.z) / d) * n };
    state(c, cur.x, cur.z);
    await sleep(150);
  }
  c.ws.removeEventListener('message', onPlace);
}

// 1. bad room + bad shard are refused
try { await connect('/room/nope/1'); ok(false, 'bad place refused'); } catch { ok(true, 'bad place refused'); }
try { await connect('/room/thar/99'); ok(false, 'bad shard refused'); } catch { ok(true, 'bad shard refused'); }

// 2. two clients, chat near and far
const a = await connect('/room/thar/1');
const b = await connect('/room/thar/1');
hello(a, 'e2e-anna'); hello(b, 'e2e-ben');
const wa = await next(a.msgs, (m) => m.t === 'welcome');
const wb = await next(b.msgs, (m) => m.t === 'welcome');
ok(!!wa.id && wa.id !== wb.id, 'welcome ids differ');
ok(wa.game && wa.game.kind === 'pakdam', 'thar plays pakdam');
state(a, 0, 0); state(b, 2, 0); // the first state is the spawn point
await walkTo(a, 0, 0); await walkTo(b, 2, 0); // near
a.ws.send(JSON.stringify({ t: 'chat', text: 'hello-near' }));
let nearB = null;
try { nearB = await next(b.msgs, (m) => m.t === 'chat' && m.text === 'hello-near'); } catch { /* no */ }
ok(!!nearB, 'near chat delivered');
await walkTo(b, 30, 30); // far
b.msgs.length = 0;
a.ws.send(JSON.stringify({ t: 'chat', text: 'hello-far' }));
let farGot = false;
try { await next(b.msgs, (m) => m.t === 'chat' && m.text === 'hello-far', 1200); farGot = true; } catch { /* expected */ }
ok(!farGot, 'far chat not delivered');
// history is never replayed to a newcomer
const c = await connect('/room/thar/1');
hello(c, 'e2e-cat');
await next(c.msgs, (m) => m.t === 'welcome');
await sleep(600);
ok(!c.msgs.some((m) => m.t === 'chat'), 'no chat replay for newcomers');

// 3. game join: countdown -> play with bots filling to 4
a.ws.send(JSON.stringify({ t: 'play', on: true }));
b.ws.send(JSON.stringify({ t: 'play', on: true }));
let g = null;
for (let i = 0; i < 60 && (!g || g.g.phase !== 'play'); i++) {
  try { g = await next(a.msgs, (m) => m.t === 'game', 500); } catch { /* keep waiting */ }
}
ok(!!g && g.g.phase === 'play', 'game reaches play');
ok(g && g.g.players.length === 4 && g.g.players.includes(wa.id) && g.g.players.includes(wb.id), 'bots fill to 4');
ok(g && g.g.it.length === 1, 'pakdam has one den');

// 4. report does not crash the room
b.ws.send(JSON.stringify({ t: 'report', id: wa.id }));
await sleep(300);
ok(a.ws.readyState === 1 && b.ws.readyState === 1, 'room alive after report');

// 5. presence reflects the room
const online = await (await fetch(`${base}/api/online`)).json();
ok(online.total >= 3 && (online.places.thar?.playing ?? 0) >= 2, `presence counts players (${JSON.stringify(online.places.thar)})`);
ok(online.places.thar?.game === 'pakdam', `presence names the place game (${JSON.stringify(online.places.thar)})`);

// 5b. guest leaderboard: top list, no me
const board0 = await (await fetch(`${base}/api/leaderboard`)).json();
ok(Array.isArray(board0.top) && !('me' in board0), 'guest board has top and no me');

// 6. OTP: valid request, wrong-code lockout, rate limit
const stamp = Date.now();
const mail1 = `e2e+${stamp}@example.com`;
let r = await fetch(`${base}/api/otp`, {
  method: 'POST', headers: { 'content-type': 'application/json', Origin: base }, body: JSON.stringify({ email: mail1 }),
});
ok(r.status === 200 && (await r.json()).ok === true, 'otp request accepted');
for (let i = 0; i < 5; i++) {
  r = await fetch(`${base}/api/verify`, {
    method: 'POST', headers: { 'content-type': 'application/json', Origin: base },
    body: JSON.stringify({ email: mail1, code: '000000' }),
  });
  ok(r.status === 400, `wrong code attempt ${i + 1} rejected`);
}
r = await fetch(`${base}/api/verify`, {
  method: 'POST', headers: { 'content-type': 'application/json', Origin: base },
  body: JSON.stringify({ email: mail1, code: '000000' }),
});
ok(r.status === 400, 'locked out after 5 tries');
const mail2 = `e2e+rate+${stamp}@example.com`;
let limited = false;
for (let i = 0; i < 4; i++) {
  r = await fetch(`${base}/api/otp`, {
    method: 'POST', headers: { 'content-type': 'application/json', Origin: base }, body: JSON.stringify({ email: mail2 }),
  });
  if (r.status === 429) limited = true;
}
ok(limited, 'otp rate limited (4th request in 15 min)');
if (fixedCode) {
  const mail3 = `e2e+ok+${stamp}@example.com`;
  await fetch(`${base}/api/otp`, {
    method: 'POST', headers: { 'content-type': 'application/json', Origin: base }, body: JSON.stringify({ email: mail3 }),
  });
  r = await fetch(`${base}/api/verify`, {
    method: 'POST', headers: { 'content-type': 'application/json', Origin: base },
    body: JSON.stringify({ email: mail3, code: fixedCode, stamps: [{ iso: 'IN', at: Date.now() }] }),
  });
  ok(r.status === 200, 'correct code verifies');
  const setCookie = r.headers.get('set-cookie') || '';
  const jar = setCookie.split(';')[0];
  const me = await (await fetch(`${base}/api/me`, { headers: { Cookie: jar } })).json();
  ok(me.email === mail3 && me.stamps.some((s) => s.iso === 'IN'), 'session works, stamp merged');
  // 6b. place visits, names, leaderboard, visibility toggle
  const authed = (path, body) => fetch(`${base}${path}`, {
    method: 'POST', headers: { 'content-type': 'application/json', Origin: base, Cookie: jar }, body: JSON.stringify(body),
  });
  r = await authed('/api/stamp', { iso: 'IN', place: 'thar', name: 'E2E Board <b>' });
  ok(r.status === 200, 'place visit stamped');
  const me2 = await r.json();
  ok(me2.stamps.some((s) => s.place === 'thar'), 'visit echoed with place');
  ok(me2.name === 'E2E Board <b>' && me2.public === true, 'name stored raw, public by default');
  r = await authed('/api/stamp', { place: 'nowhere' });
  ok(r.status === 400, 'unknown place rejected');
  r = await authed('/api/account', { name: 'y'.repeat(40) });
  ok(r.status === 200 && (await r.json()).name === 'y'.repeat(20), 'name capped at 20 chars');
  await authed('/api/account', { name: 'E2E Board' });
  await authed('/api/stamp', { place: 'punjab' });
  let board = await (await fetch(`${base}/api/leaderboard`, { headers: { Cookie: jar } })).json();
  ok(board.me && board.me.rank >= 1 && board.me.places === 2 && board.me.countries === 1, `board ranks me (${JSON.stringify(board.me)})`);
  ok(board.top.some((e) => e.name === 'E2E Board' && e.places === 2), 'board lists traveller with place count');
  r = await authed('/api/account', { public: false });
  ok(r.status === 200 && (await r.json()).public === false, 'opt out saved');
  board = await (await fetch(`${base}/api/leaderboard`, { headers: { Cookie: jar } })).json();
  ok(!board.top.some((e) => e.name === 'E2E Board') && !!board.me, 'opted out: off the board, keeps a rank');
  await authed('/api/account', { public: true });
  r = await fetch(`${base}/api/me`, { method: 'DELETE', headers: { Origin: base, Cookie: jar } });
  ok(r.status === 200, 'account deleted');
  board = await (await fetch(`${base}/api/leaderboard`)).json();
  ok(!board.top.some((e) => e.name === 'E2E Board'), 'deleted account leaves the board');
}

// 7. bad origin is refused for POST
r = await fetch(`${base}/api/otp`, {
  method: 'POST', headers: { 'content-type': 'application/json', Origin: 'https://evil.example' },
  body: JSON.stringify({ email: mail1 }),
});
ok(r.status === 403, 'bad origin refused');

for (const cl of [a, b, c]) { try { cl.ws.close(); } catch { /* */ } }
await sleep(500);
console.log(failures === 0 ? 'E2E ALL PASS' : `E2E ${failures} FAILURES`);
process.exit(failures === 0 ? 0 : 1);
