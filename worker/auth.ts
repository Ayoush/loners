// Auth: email OTP login, sessions, passport stamps. Same response whether an
// account exists or not; brute force is stopped by atomic attempt counting.
import { COUNTRIES, placeById } from '../src/shared/world.ts';
import type { Board, BoardEntry, Me, Stamp } from '../src/shared/protocol.ts';
import { sanitizeName } from '../src/ui/merge.ts';
import { isDev } from './env.ts';
import type { Env } from './env.ts';

const SESSION_DAYS = 90;
const OTP_TTL = 10 * 60 * 1000;
const STAMP_FLOOR = Date.UTC(2026, 0, 1);
const MAX_BODY = 8192;

export function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
  });
}

export async function readJson(req: Request): Promise<unknown | null> {
  try {
    const text = await req.text();
    if (text.length > MAX_BODY) return null;
    if (!text) return null;
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  }
}

// POST/DELETE need the page's own origin; JSON content-type only when a body is sent.
export function sameOriginJson(req: Request): boolean {
  const origin = req.headers.get('Origin');
  if (!origin) return false;
  try {
    if (new URL(origin).origin !== new URL(req.url).origin) return false;
  } catch {
    return false;
  }
  const ct = req.headers.get('Content-Type') ?? '';
  if (ct.includes('application/json')) return true;
  const len = req.headers.get('Content-Length');
  return len === null || len === '0'; // bodiless calls (logout) need no content type
}

export function normEmail(input: unknown): string | null {
  if (typeof input !== 'string') return null;
  const email = input.trim().toLowerCase();
  if (email.length === 0 || email.length > 254) return null;
  if (!/^[^\s@]{1,64}@[^\s@]+\.[^\s@]+$/.test(email)) return null;
  return email;
}

export async function sha256Hex(s: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

// No early exit: compare every character so timing reveals nothing.
export function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export function randomHex(bytes: number): string {
  const v = crypto.getRandomValues(new Uint8Array(bytes));
  return [...v].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function randomCode(): string {
  const v = crypto.getRandomValues(new Uint32Array(1))[0] as number;
  return String(v % 1000000).padStart(6, '0');
}

function cookieHeader(token: string, dev: boolean): string {
  const parts = [`s=${token}`, 'HttpOnly', 'Path=/', 'SameSite=Lax', `Max-Age=${SESSION_DAYS * 86400}`];
  if (!dev) parts.push('Secure');
  return parts.join('; ');
}

function clearCookie(dev: boolean): string {
  const parts = ['s=', 'HttpOnly', 'Path=/', 'SameSite=Lax', 'Max-Age=0'];
  if (!dev) parts.push('Secure');
  return parts.join('; ');
}

export function getSessionToken(req: Request): string | null {
  const header = req.headers.get('Cookie');
  if (!header) return null;
  for (const part of header.split(';')) {
    const [k, ...rest] = part.trim().split('=');
    if (k === 's') {
      try {
        const v = decodeURIComponent(rest.join('='));
        if (/^[0-9a-f]{64}$/.test(v)) return v;
      } catch {
        return null;
      }
    }
  }
  return null;
}

export async function sessionEmail(db: D1Database, req: Request): Promise<string | null> {
  const token = getSessionToken(req);
  if (!token) return null;
  const row = await db
    .prepare('SELECT email, expires FROM sessions WHERE hash = ?1')
    .bind(await sha256Hex(token))
    .first<{ email: string; expires: number }>();
  if (!row || row.expires < Date.now()) return null;
  return row.email;
}

export async function loadStamps(db: D1Database, email: string): Promise<Stamp[]> {
  // Country stamps plus one row per visited place, so a new device learns both.
  const [stamps, visits] = await db.batch([
    db.prepare('SELECT iso, at FROM stamps WHERE email = ?1').bind(email),
    db.prepare('SELECT iso, at, place FROM visits WHERE email = ?1').bind(email),
  ]);
  const out: Stamp[] = ((stamps.results ?? []) as { iso: string; at: number }[]).map((r) => ({ iso: r.iso, at: r.at }));
  for (const r of ((visits.results ?? []) as { iso: string; at: number; place: string }[])) {
    out.push({ iso: r.iso, at: r.at, place: r.place });
  }
  return out;
}

// Leaderboard cache (60 s); cleared on any write below.
let boardCache: { at: number; rows: BoardRow[] } | null = null;
const BOARD_TTL = 60000;

function clampAt(at: unknown, now: number): number | null {
  let t = Math.floor(Number(at));
  if (!Number.isFinite(t)) return null;
  return Math.min(now, Math.max(STAMP_FLOOR, t)); // earliest real visit wins
}

async function upsertStamp(db: D1Database, email: string, iso: string, at: number): Promise<void> {
  await db
    .prepare(
      'INSERT INTO stamps (email, iso, at) VALUES (?1, ?2, ?3) ' +
        'ON CONFLICT(email, iso) DO UPDATE SET at = excluded.at WHERE excluded.at < stamps.at',
    )
    .bind(email, iso, at)
    .run();
}

// Place visits dedupe on (email, place); the iso always comes from PLACES, never the client.
async function upsertVisit(db: D1Database, email: string, place: string, iso: string, at: number): Promise<void> {
  await db.batch([
    db.prepare(
      'INSERT INTO visits (email, place, iso, at) VALUES (?1, ?2, ?3, ?4) ' +
        'ON CONFLICT(email, place) DO UPDATE SET at = excluded.at WHERE excluded.at < visits.at',
    ).bind(email, place, iso, at),
    db.prepare(
      'INSERT INTO stamps (email, iso, at) VALUES (?1, ?2, ?3) ' +
        'ON CONFLICT(email, iso) DO UPDATE SET at = excluded.at WHERE excluded.at < stamps.at',
    ).bind(email, iso, at),
  ]);
}

export async function mergeStamps(db: D1Database, email: string, stamps: unknown, now: number): Promise<Stamp[]> {
  const list = Array.isArray(stamps) ? stamps.slice(0, 200) : [];
  for (const s of list) {
    if (!s || typeof s !== 'object') continue;
    const { iso, at, place } = s as { iso: unknown; at: unknown; place: unknown };
    const t = clampAt(at, now);
    if (t === null) continue;
    if (typeof place === 'string' && place) {
      const p = placeById(place);
      if (!p) continue; // validated against PLACES
      await upsertVisit(db, email, p.id, p.iso, t);
      boardCache = null;
    } else if (typeof iso === 'string' && COUNTRIES.some((c) => c.iso === iso)) {
      await upsertStamp(db, email, iso, t);
      boardCache = null;
    }
  }
  return loadStamps(db, email);
}

// ---- traveller accounts: display name + leaderboard visibility ----

interface Account { name: string; public: boolean }

async function getAccount(db: D1Database, email: string): Promise<Account> {
  const row = await db
    .prepare('SELECT name, public FROM accounts WHERE email = ?1')
    .bind(email)
    .first<{ name: string; public: number }>();
  return { name: row?.name ?? '', public: (row?.public ?? 1) !== 0 };
}

async function setAccount(db: D1Database, email: string, patch: { name?: string; public?: boolean }): Promise<Account> {
  const cur = await getAccount(db, email);
  const next: Account = {
    name: patch.name !== undefined ? patch.name : cur.name,
    public: patch.public !== undefined ? patch.public : cur.public,
  };
  await db
    .prepare(
      'INSERT INTO accounts (email, name, public) VALUES (?1, ?2, ?3) ' +
        'ON CONFLICT(email) DO UPDATE SET name = excluded.name, public = excluded.public',
    )
    .bind(email, next.name, next.public ? 1 : 0)
    .run();
  boardCache = null;
  return next;
}

async function meFor(db: D1Database, email: string): Promise<Me> {
  const [stamps, account] = await Promise.all([loadStamps(db, email), getAccount(db, email)]);
  const me: Me = { email, stamps };
  if (account.name) me.name = account.name;
  me.public = account.public;
  return me;
}

// ---- leaderboard: most travelled, public accounts only, cached 60 s ----

interface BoardRow { email: string; name: string; places: number; countries: number }

function displayName(email: string, name: string): string {
  if (name) return name;
  const local = email.split('@')[0] ?? '';
  return local.slice(0, 20) || 'traveller';
}

async function computeBoard(db: D1Database): Promise<BoardRow[]> {
  const [visits, stamps, accounts] = await db.batch([
    db.prepare('SELECT email, place, iso FROM visits'),
    db.prepare('SELECT email, iso FROM stamps'),
    db.prepare('SELECT email, name, public FROM accounts'),
  ]);
  const agg = new Map<string, { places: Set<string>; countries: Set<string> }>();
  const touch = (email: string): { places: Set<string>; countries: Set<string> } => {
    let a = agg.get(email);
    if (!a) { a = { places: new Set(), countries: new Set() }; agg.set(email, a); }
    return a;
  };
  for (const r of ((visits.results ?? []) as { email: string; place: string; iso: string }[])) {
    const a = touch(r.email);
    a.places.add(r.place);
    a.countries.add(r.iso);
  }
  for (const r of ((stamps.results ?? []) as { email: string; iso: string }[])) touch(r.email).countries.add(r.iso);
  const pub = new Map<string, { name: string; show: boolean }>();
  for (const r of ((accounts.results ?? []) as { email: string; name: string; public: number }[])) {
    pub.set(r.email, { name: sanitizeName(r.name), show: r.public !== 0 });
  }
  const rows: (BoardRow & { show: boolean })[] = [];
  for (const [email, a] of agg) {
    const acc = pub.get(email);
    if (!acc || !acc.show) continue;
    rows.push({ email, name: displayName(email, acc.name), places: a.places.size, countries: a.countries.size, show: true });
  }
  rows.sort((x, y) => y.places - x.places || y.countries - x.countries || (x.email < y.email ? -1 : 1));
  return rows;
}

export async function handleLeaderboard(env: Env, req: Request): Promise<Response> {
  const now = Date.now();
  if (!boardCache || now - boardCache.at > BOARD_TTL) {
    boardCache = { at: now, rows: await computeBoard(env.DB) };
  }
  const top: BoardEntry[] = boardCache.rows.slice(0, 50).map((r) => ({ name: r.name, places: r.places, countries: r.countries }));
  const board: Board = { top };
  const email = await sessionEmail(env.DB, req);
  if (email) {
    // Opted-out travellers still see the rank they would hold, without appearing in top.
    const mine = boardCache.rows.findIndex((r) => r.email === email);
    if (mine >= 0) {
      const r = boardCache.rows[mine]!;
      board.me = { rank: mine + 1, places: r.places, countries: r.countries };
    } else {
      const vCount = await env.DB.prepare('SELECT COUNT(*) AS n FROM visits WHERE email = ?1').bind(email).first<{ n: number }>();
      const places = vCount?.n ?? 0;
      const countries = new Set<string>();
      const sRows = await env.DB.prepare('SELECT iso FROM stamps WHERE email = ?1').bind(email).all<{ iso: string }>();
      for (const r of (sRows.results ?? [])) countries.add(r.iso);
      const vIso = await env.DB.prepare('SELECT iso FROM visits WHERE email = ?1').bind(email).all<{ iso: string }>();
      for (const r of (vIso.results ?? [])) countries.add(r.iso);
      const better = boardCache.rows.filter(
        (r) => r.places > places || (r.places === places && r.countries > countries.size),
      ).length;
      board.me = { rank: better + 1, places, countries: countries.size };
    }
  }
  return new Response(JSON.stringify(board), {
    headers: { 'content-type': 'application/json', 'cache-control': 'public, max-age=60' },
  });
}

async function sendMail(env: Env, email: string, code: string): Promise<boolean> {
  const dev = isDev(env);
  if (!env.RESEND_API_KEY || !env.MAIL_FROM) {
    if (dev) {
      console.log(`[otp] ${email} code ${code}`);
      return true;
    }
    return false; // production without mail configured: never log codes
  }
  if (dev) console.log(`[otp] sending code to ${email}`);
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'content-type': 'application/json' },
      body: JSON.stringify({
        from: env.MAIL_FROM,
        to: email,
        subject: 'Your Loners login code',
        text: `Your Loners login code is ${code}. It expires in 10 minutes.`,
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function handleOtp(env: Env, req: Request): Promise<Response> {
  const body = await readJson(req);
  const email = normEmail((body as { email?: unknown } | null)?.email);
  if (!email) return json({ error: 'enter a valid email address' }, 400);
  const now = Date.now();
  const ip = req.headers.get('CF-Connecting-IP') ?? 'local';
  const emailCount = await env.DB.prepare('SELECT COUNT(*) AS n FROM otp_send_log WHERE key = ?1 AND at > ?2')
    .bind(`email:${email}`, now - 15 * 60 * 1000)
    .first<{ n: number }>();
  if ((emailCount?.n ?? 0) >= 3) return json({ error: 'too many codes requested, try again later' }, 429);
  const ipCount = await env.DB.prepare('SELECT COUNT(*) AS n FROM otp_send_log WHERE key = ?1 AND at > ?2')
    .bind(`ip:${await sha256Hex(ip)}`, now - 60 * 60 * 1000)
    .first<{ n: number }>();
  if ((ipCount?.n ?? 0) >= 10) return json({ error: 'too many codes requested, try again later' }, 429);
  const code = randomCode();
  const salt = randomHex(16);
  const hash = await sha256Hex(`${code}:${email}:${salt}`);
  await env.DB.batch([
    env.DB.prepare('INSERT INTO otp (email, hash, salt, expires, tries, created) VALUES (?1, ?2, ?3, ?4, 0, ?5) ON CONFLICT(email) DO UPDATE SET hash = excluded.hash, salt = excluded.salt, expires = excluded.expires, tries = 0, created = excluded.created').bind(
      email, hash, salt, now + OTP_TTL, now,
    ),
    env.DB.prepare('INSERT INTO otp_send_log (key, at) VALUES (?1, ?2)').bind(`email:${email}`, now),
    env.DB.prepare('INSERT INTO otp_send_log (key, at) VALUES (?1, ?2)').bind(`ip:${await sha256Hex(ip)}`, now),
  ]);
  if (!(await sendMail(env, email, code))) return json({ error: 'email is unavailable right now' }, 503);
  return json({ ok: true });
}

interface OtpRow { hash: string; salt: string; expires: number }

export async function handleVerify(env: Env, req: Request): Promise<Response> {
  const body = (await readJson(req)) as { email?: unknown; code?: unknown; stamps?: unknown; name?: unknown } | null;
  const email = normEmail(body?.email);
  const code = typeof body?.code === 'number' ? String(body.code) : typeof body?.code === 'string' ? body.code.trim() : '';
  if (!email || !/^[0-9]{4,32}$/.test(code)) return json({ error: 'invalid or expired code' }, 400);
  const now = Date.now();
  // Atomic attempt counting: the increment and the tries<5 gate are one statement,
  // so concurrent guesses cannot race past the 5-try lockout.
  const row = await env.DB.prepare(
    'UPDATE otp SET tries = tries + 1 WHERE email = ?1 AND tries < 5 RETURNING hash, salt, expires',
  )
    .bind(email)
    .first<OtpRow>();
  if (!row || row.expires < now) {
    if (row) await env.DB.prepare('DELETE FROM otp WHERE email = ?1').bind(email).run();
    return json({ error: 'invalid or expired code' }, 400);
  }
  if (!timingSafeEqual(row.hash, await sha256Hex(`${code}:${email}:${row.salt}`))) {
    return json({ error: 'invalid or expired code' }, 400);
  }
  await env.DB.prepare('DELETE FROM otp WHERE email = ?1').bind(email).run(); // single use
  await mergeStamps(env.DB, email, body?.stamps, now);
  const name = sanitizeName(body?.name);
  if (name) await setAccount(env.DB, email, { name });
  const me = await meFor(env.DB, email);
  const token = randomHex(32);
  await env.DB.prepare('INSERT INTO sessions (hash, email, created, expires) VALUES (?1, ?2, ?3, ?4)')
    .bind(await sha256Hex(token), email, now, now + SESSION_DAYS * 86400000)
    .run();
  return new Response(JSON.stringify(me), {
    status: 200,
    headers: {
      'content-type': 'application/json',
      'cache-control': 'no-store',
      'set-cookie': cookieHeader(token, isDev(env)),
    },
  });
}

export async function handleMe(env: Env, req: Request): Promise<Response> {
  const email = await sessionEmail(env.DB, req);
  if (!email) return json({ error: 'not signed in' }, 401);
  return json(await meFor(env.DB, email));
}

export async function handleStamp(env: Env, req: Request): Promise<Response> {
  const email = await sessionEmail(env.DB, req);
  if (!email) return json({ error: 'not signed in' }, 401);
  const body = (await readJson(req)) as { iso?: unknown; place?: unknown; name?: unknown } | null;
  const now = Date.now();
  if (typeof body?.place === 'string' && body.place) {
    const p = placeById(body.place);
    if (!p) return json({ error: 'unknown place' }, 400);
    await upsertVisit(env.DB, email, p.id, p.iso, now);
  } else if (typeof body?.iso === 'string' && COUNTRIES.some((c) => c.iso === body.iso)) {
    await upsertStamp(env.DB, email, body.iso as string, now);
  } else {
    return json({ error: 'country not open yet' }, 400);
  }
  const name = sanitizeName(body?.name);
  if (name) await setAccount(env.DB, email, { name });
  else boardCache = null;
  return json(await meFor(env.DB, email));
}

export async function handleAccount(env: Env, req: Request): Promise<Response> {
  const email = await sessionEmail(env.DB, req);
  if (!email) return json({ error: 'not signed in' }, 401);
  const body = (await readJson(req)) as { name?: unknown; public?: unknown } | null;
  const patch: { name?: string; public?: boolean } = {};
  if (typeof body?.name === 'string') {
    const name = sanitizeName(body.name);
    if (name) patch.name = name;
  }
  if (typeof body?.public === 'boolean') patch.public = body.public;
  if (patch.name === undefined && patch.public === undefined) return json({ error: 'nothing to update' }, 400);
  const account = await setAccount(env.DB, email, patch);
  return json({ name: account.name, public: account.public });
}

export async function handleLogout(env: Env, req: Request): Promise<Response> {
  const token = getSessionToken(req);
  if (token) {
    await env.DB.prepare('DELETE FROM sessions WHERE hash = ?1').bind(await sha256Hex(token)).run();
  }
  return new Response(JSON.stringify({ ok: true }), {
    status: 200,
    headers: {
      'content-type': 'application/json',
      'cache-control': 'no-store',
      'set-cookie': clearCookie(isDev(env)),
    },
  });
}

export async function handleDeleteMe(env: Env, req: Request): Promise<Response> {
  const email = await sessionEmail(env.DB, req);
  if (!email) return json({ error: 'not signed in' }, 401);
  await env.DB.batch([
    env.DB.prepare('DELETE FROM sessions WHERE email = ?1').bind(email),
    env.DB.prepare('DELETE FROM stamps WHERE email = ?1').bind(email),
    env.DB.prepare('DELETE FROM visits WHERE email = ?1').bind(email),
    env.DB.prepare('DELETE FROM accounts WHERE email = ?1').bind(email),
    env.DB.prepare('DELETE FROM otp WHERE email = ?1').bind(email),
  ]);
  boardCache = null;
  const token = getSessionToken(req);
  if (token) {
    await env.DB.prepare('DELETE FROM sessions WHERE hash = ?1').bind(await sha256Hex(token)).run();
  }
  return new Response(JSON.stringify({ ok: true }), {
    status: 200,
    headers: {
      'content-type': 'application/json',
      'cache-control': 'no-store',
      'set-cookie': clearCookie(isDev(env)),
    },
  });
}

// Daily cron: chat older than 30 days (reported ones kept 90), expired otps/sessions/logs.
export async function cleanupDb(db: D1Database, now: number): Promise<void> {
  const day = 86400000;
  await db.batch([
    db.prepare('DELETE FROM chat WHERE reported = 0 AND at < ?1').bind(now - 30 * day),
    db.prepare('DELETE FROM chat WHERE reported != 0 AND at < ?1').bind(now - 90 * day),
    db.prepare('DELETE FROM otp WHERE expires < ?1').bind(now),
    db.prepare('DELETE FROM sessions WHERE expires < ?1').bind(now),
    db.prepare('DELETE FROM otp_send_log WHERE at < ?1').bind(now - day),
  ]);
}
