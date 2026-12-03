// Computer players: seeded personalities, playful nicknames, human-like steering.
// Pure simulation: no IO, no clock, no Math.random. Legacy games call
// stepBots() every tick and forward drained emotes.
import { ARENA_R, BASES, RUN } from './protocol.ts';
import type { Emote, Look, PlayerState } from './protocol.ts';
import type { GameState, Rng } from './game.ts';
import { mulberry32 } from '../noise.ts';

/** Steering limits: turn rate caps bend paths into curves instead of snaps. */
export const BOT_TURN = 3.4; // rad/s for runners
export const BOT_DEN_TURN = 3.1; // a touch wider than runners, so it can be dodged
export const BOT_ACCEL = 14; // m/s^2

/** Per-bot character, rolled once from the room rng. */
export interface BotPersona {
  maxSpeed: number; // 0.75-0.95 of RUN
  reactMin: number; // 0.18 s
  reactMax: number; // 0.45 s
  bold: number; // 0..1 risk appetite
  stamina: number; // 0.5..1 sprint pool
  attention: number; // 0..1 picks the best target vs a hunch
}

/** Per-bot mutable steering state, kept on the game so rooms stay deterministic. */
export interface BotNav {
  spd: number; energy: number; pauseT: number; react: number;
  tx: number; tz: number; wob: number; wobF: number;
  feintT: number; fx: number; fz: number; throwT: number;
  cheered: boolean; mark: string;
}

export function makePersona(rng: Rng): BotPersona {
  return {
    maxSpeed: RUN * (0.75 + rng() * 0.2),
    reactMin: 0.18, reactMax: 0.45,
    bold: rng(), stamina: 0.5 + rng() * 0.5, attention: 0.35 + rng() * 0.65,
  };
}

function personaFor(g: GameState, id: string, rng: Rng): BotPersona {
  let p = g.persona[id];
  if (!p) { p = makePersona(rng); g.persona[id] = p; }
  return p;
}

function navFor(g: GameState, id: string, rng: Rng): BotNav {
  let n = g.nav[id];
  if (!n) {
    n = {
      spd: 0, energy: 1, pauseT: 0, react: rng() * 0.4,
      tx: 0, tz: 0, wob: rng() * Math.PI * 2, wobF: 2 + rng() * 3,
      feintT: 0, fx: 0, fz: 0, throwT: 1.2, cheered: false, mark: '',
    };
    g.nav[id] = n;
  }
  return n;
}

// ---- identities: playful traveller nicknames, never a realistic full name ----
const NAMES = [
  'Lattu', 'Gilli', 'Titli', 'Bhanwar', 'Goti', 'Jalebi', 'Imli', 'Dholak',
  'Ektara', 'Ghungroo', 'Sitara', 'Bulbul', 'Maina', 'Koel', 'Pipal', 'Bargad',
  'Neem', 'Tinka', 'Boond', 'Dhoop', 'Ret', 'Morchang', 'Khanjari', 'Dafli',
];
const COAT = ['#c9442f', '#e8742a', '#f2b134', '#1673c9', '#2f7d32', '#c8402e', '#e8a2b0', '#9fb8d8'];
const HAT = ['#0b3d91', '#c9442f', '#f2b134', '#2f7d32', '#8b5a34', '#f3e6cf', '#8a7bb8'];
const SKIN = ['#f3e6cf', '#f0d9a6', '#d8b97a', '#8b5a34', '#8a6a55', '#5e4637'];

function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

/** Stable per id; skips names and looks already taken in the room. */
export function botIdentity(id: string, usedNames: Set<string>, usedLooks: Set<string>): { name: string; look: Look } {
  const rng = mulberry32(hashStr(id) || 1);
  let name = NAMES[Math.floor(rng() * NAMES.length) % NAMES.length] as string;
  if (usedNames.has(name)) {
    let i = 2;
    while (usedNames.has(`${name} ${i}`)) i++;
    name = `${name} ${i}`;
  }
  const roll = (): Look => ({
    base: BASES[Math.floor(rng() * BASES.length) % BASES.length]!,
    coat: COAT[Math.floor(rng() * COAT.length) % COAT.length] as string,
    hat: rng() < 0.25 ? 'none' : (HAT[Math.floor(rng() * HAT.length) % HAT.length] as string),
    skin: SKIN[Math.floor(rng() * SKIN.length) % SKIN.length] as string,
  });
  let look = roll();
  for (let t = 0; t < 12; t++) {
    const key = `${look.base}|${look.coat}|${look.hat}|${look.skin}`;
    if (!usedLooks.has(key)) break;
    look = roll();
  }
  return { name, look };
}

// ---- emotes the engine executes ----
function queueEmote(g: GameState, id: string, e: Emote): void {
  if (g.botEmotes.length < 8) g.botEmotes.push({ id, e });
}

export function drainBotEmotes(g: GameState): { id: string; e: Emote }[] {
  if (g.botEmotes.length === 0) return [];
  const out = [...g.botEmotes];
  g.botEmotes.length = 0;
  return out;
}

function num(x: unknown, fb: number): number {
  return typeof x === 'number' && Number.isFinite(x) ? x : fb;
}

function clampArena(x: number, z: number, margin: number): [number, number] {
  x = num(x, 0); z = num(z, 0);
  const max = Math.max(0.5, ARENA_R - margin);
  const r = Math.hypot(x, z);
  if (r > max) { const s = max / r; x *= s; z *= s; }
  return [x, z];
}

function dist2(ax: number, az: number, bx: number, bz: number): number {
  return Math.hypot(ax - bx, az - bz);
}

function angDiff(a: number, b: number): number {
  return ((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}

// Steering with acceleration + turn-rate limits. Separation and the arena edge
// fold into the desired heading, so paths bend instead of snapping.
function drive(g: GameState, b: PlayerState, dt: number, tx: number, tz: number, want: number, turnMax: number): void {
  const n = g.nav[b.id] as BotNav;
  const p = g.persona[b.id] as BotPersona;
  const me = g.pos[b.id] ?? { x: num(b.x, 0), z: num(b.z, 0) };
  if (!Number.isFinite(b.yaw)) b.yaw = 0;
  if (n.pauseT > 0) {
    n.pauseT -= dt;
    n.spd = Math.max(0, n.spd - BOT_ACCEL * dt);
    n.energy = Math.min(1, n.energy + dt / 7);
    b.speed = 0;
    return;
  }
  let dx = num(tx, me.x) - me.x, dz = num(tz, me.z) - me.z;
  const d = Math.hypot(dx, dz);
  if (d > 1e-6) { dx /= d; dz /= d; } else { dx = 0; dz = 0; }
  let sx = 0, sz = 0;
  for (const id of g.active) {
    if (id === b.id) continue;
    const o = g.pos[id];
    if (!o) continue;
    const ox = me.x - o.x, oz = me.z - o.z;
    const od = Math.hypot(ox, oz);
    if (od > 1e-6 && od < 2.2) { const f = (2.2 - od) / 2.2; sx += (ox / od) * f; sz += (oz / od) * f; }
  }
  const r = Math.hypot(me.x, me.z);
  let ex = 0, ez = 0;
  if (r > ARENA_R - 4 && r > 1e-6) {
    const f = ((r - (ARENA_R - 4)) / 4) * 2;
    ex = (-me.x / r) * f; ez = (-me.z / r) * f;
  }
  const w = Math.sin(g.time * n.wobF + n.wob) * 0.3;
  let mx = dx + -dz * w + sx + ex;
  let mz = dz + dx * w + sz + ez;
  const ml = Math.hypot(mx, mz);
  if (ml > 1e-6) { mx /= ml; mz /= ml; } else { mx = 0; mz = 0; }
  const wantYaw = Math.atan2(mx, mz);
  const turn = clamp(angDiff(b.yaw, wantYaw), -turnMax * dt, turnMax * dt);
  b.yaw += turn;
  let v = want * Math.min(1, d / 1.2);
  v *= Math.max(0.35, 1 - Math.abs(angDiff(b.yaw, wantYaw)) / 2.2);
  const cap = n.energy < 0.3 ? p.maxSpeed * 0.55 : p.maxSpeed;
  v = Math.min(v, cap);
  if (v > p.maxSpeed * 0.75 && d > 0.4) n.energy -= dt / (4 * p.stamina);
  else n.energy = Math.min(1, n.energy + dt / 10);
  if (n.energy < 0) n.energy = 0;
  n.spd += clamp(v - n.spd, -BOT_ACCEL * dt, BOT_ACCEL * dt);
  if (!(n.spd > 0)) { n.spd = 0; b.speed = 0; return; }
  const stepLen = n.spd * dt;
  const [nx, nz] = clampArena(me.x + Math.sin(b.yaw) * stepLen, me.z + Math.cos(b.yaw) * stepLen, 0.5);
  const moved = Math.hypot(nx - me.x, nz - me.z);
  b.x = nx; b.z = nz;
  b.speed = dt > 0 ? moved / dt : 0;
}

function nearest(pos: Record<string, { x: number; z: number }>, x: number, z: number, ids: string[]): string | null {
  let best: string | null = null;
  let bestD = Infinity;
  for (const id of ids) {
    const q = pos[id];
    if (!q) continue;
    const d = dist2(x, z, q.x, q.z);
    if (d < bestD) { bestD = d; best = id; }
  }
  return best;
}

function reactFor(p: BotPersona, rng: Rng): number {
  return p.reactMin + rng() * (p.reactMax - p.reactMin);
}

// The den scores targets by distance + how far off its nose they are, then
// usually takes the best and sometimes follows a hunch instead. Bots are fair
// game too: the den does not always hunt the nearest human.
function pickChaseTarget(
  g: GameState, pos: Record<string, { x: number; z: number }>,
  b: PlayerState, me: { x: number; z: number }, cands: string[], immune: string[], rng: Rng,
): string | null {
  const p = g.persona[b.id] as BotPersona;
  const pool = cands.filter((id) => id !== b.id && !immune.includes(id) && pos[id]);
  if (pool.length === 0) return null;
  if (rng() < (1 - p.attention) * 0.08) return pool[Math.floor(rng() * pool.length) % pool.length] as string;
  const fx = Math.sin(b.yaw), fz = Math.cos(b.yaw);
  const scored = pool.map((id) => {
    const q = pos[id] as { x: number; z: number };
    const d = dist2(me.x, me.z, q.x, q.z);
    const cos = d > 1e-6 ? (((q.x - me.x) / d) * fx + ((q.z - me.z) / d) * fz) : 1;
    return { id, s: d - 4.5 * Math.max(0, cos) + rng() * 1.5 * (1 - p.attention) };
  });
  scored.sort((a, b2) => a.s - b2.s);
  const best = scored[0] as { id: string; s: number };
  const second = scored[1];
  if (second && g.humans.includes(best.id) && !g.humans.includes(second.id) && second.s - best.s < 2.5 && rng() < 0.1) {
    return second.id;
  }
  return best.id;
}

function wanderTarget(me: { x: number; z: number }, rng: Rng, spread: number): [number, number] {
  const a = rng() * Math.PI * 2;
  const r = Math.sqrt(rng()) * spread;
  return clampArena(me.x + Math.cos(a) * r, me.z + Math.sin(a) * r, 1);
}

function celebrate(g: GameState, b: PlayerState, n: BotNav): void {
  if (g.phase !== 'over' || n.cheered) return;
  if (!g.winners.includes(b.id)) return;
  n.cheered = true;
  n.pauseT = Math.max(n.pauseT, 0.8);
  queueEmote(g, b.id, 'cheer');
}

function millAbout(g: GameState, b: PlayerState, dt: number, n: BotNav, p: BotPersona, me: { x: number; z: number }, rng: Rng): void {
  celebrate(g, b, n);
  if (n.react <= 0) {
    n.react = 0.8 + rng() * 2;
    if (g.phase === 'countdown') n.cheered = false;
    if (rng() < 0.12) {
      const es: Emote[] = ['wave', 'dance', 'namaste'];
      queueEmote(g, b.id, es[Math.floor(rng() * es.length) % es.length] as Emote);
      n.pauseT = Math.max(n.pauseT, 0.6 + rng() * 0.8); // look-around pause
    } else if (rng() < 0.3) {
      n.pauseT = Math.max(n.pauseT, 0.4 + rng() * 0.6);
    }
    const [tx, tz] = wanderTarget(me, rng, 8);
    n.tx = tx; n.tz = tz;
  }
  drive(g, b, dt, n.tx, n.tz, 1.4, BOT_TURN);
}

function chaseBrain(
  g: GameState, pos: Record<string, { x: number; z: number }>,
  b: PlayerState, dt: number, n: BotNav, p: BotPersona, me: { x: number; z: number },
  denId: string | null, isDen: boolean, cands: string[], immune: string[], rng: Rng,
): void {
  if (isDen) {
    n.pauseT = 0; // locked on: no look-around pauses mid-chase
    if (n.react <= 0) {
      n.react = reactFor(p, rng);
      const t = pickChaseTarget(g, pos, b, me, cands, immune, rng);
      if (t && t !== n.mark) {
        n.mark = t;
        n.pauseT = Math.max(n.pauseT, rng() * 0.15); // hesitation before committing
      }
      const tp = t ? pos[t] : null;
      n.tx = (tp?.x ?? 0) + (rng() - 0.5) * 1;
      n.tz = (tp?.z ?? 0) + (rng() - 0.5) * 1;
    }
    // Trot to distant targets to save the sprint pool for the catch.
    const far = dist2(me.x, me.z, n.tx, n.tz) > 10;
    drive(g, b, dt, n.tx, n.tz, far ? p.maxSpeed * 0.7 : p.maxSpeed, BOT_DEN_TURN);
    return;
  }
  const dp = denId ? pos[denId] : null;
  const dd = dp ? dist2(me.x, me.z, dp.x, dp.z) : 99;
  if (n.react <= 0) {
    n.react = reactFor(p, rng);
    if (n.feintT <= 0 && dp && dd < 6 && rng() < p.bold * 0.45) {
      // Feint: jink sideways to the den instead of running straight.
      n.feintT = 0.35;
      const s = rng() < 0.5 ? 1 : -1;
      n.fx = me.x + (-(me.z - dp.z) / Math.max(dd, 0.01)) * 3 * s;
      n.fz = me.z + ((me.x - dp.x) / Math.max(dd, 0.01)) * 3 * s;
    }
    if (dp && dd < 12) {
      n.tx = me.x + (me.x - dp.x) * 1.2;
      n.tz = me.z + (me.z - dp.z) * 1.2;
    } else {
      const [tx, tz] = wanderTarget(me, rng, 10);
      n.tx = tx; n.tz = tz;
      if (rng() < 0.2) n.pauseT = Math.max(n.pauseT, 0.3 + rng() * 0.5);
    }
  }
  if (n.feintT > 0) {
    n.feintT -= dt;
    const [cx, cz] = clampArena(n.fx, n.fz, 0.5);
    drive(g, b, dt, cx, cz, p.maxSpeed, BOT_TURN);
  } else {
    drive(g, b, dt, n.tx, n.tz, dd < 8 ? p.maxSpeed : 2.4, BOT_TURN);
  }
}

export function stepBots(
  g: GameState,
  dt: number,
  bots: PlayerState[],
  players: Map<string, PlayerState>,
  rng: Rng,
): void {
  dt = num(dt, 0);
  if (!(dt > 0)) { for (const b of bots) if (b) b.speed = 0; return; }
  dt = Math.min(dt, 0.5);
  const pos: Record<string, { x: number; z: number }> = {};
  for (const [id, pl] of players) {
    const [x, z] = clampArena(pl.x, pl.z, 0.3);
    pos[id] = { x, z };
  }
  for (const b of bots) {
    if (!b || typeof b.id !== 'string') continue;
    if (!Number.isFinite(b.x) || !Number.isFinite(b.z)) { b.x = 0; b.z = 0; }
    [b.x, b.z] = clampArena(b.x, b.z, 0.5);
    pos[b.id] = { x: b.x, z: b.z };
  }
  for (const b of bots) {
    if (!b || typeof b.id !== 'string') continue;
    const p = personaFor(g, b.id, rng);
    const n = navFor(g, b.id, rng);
    n.react -= dt;
    const me = pos[b.id] ?? { x: 0, z: 0 };
    if (g.phase !== 'play' && g.phase !== 'break') {
      millAbout(g, b, dt, n, p, me, rng);
      continue;
    }
    if (g.kind === 'pakdam') {
      const immune = g.immunityT > 0 && g.prevDen ? [g.prevDen] : [];
      chaseBrain(g, pos, b, dt, n, p, me, g.den, b.id === g.den,
        g.active.filter((id) => id !== g.den), immune, rng);
      continue;
    }
    if (g.kind === 'vish') {
      if (g.dens.includes(b.id)) {
        chaseBrain(g, pos, b, dt, n, p, me, null, true,
          g.active.filter((id) => !g.dens.includes(id) && !g.frozen.includes(id)),
          Object.keys(g.immune), rng);
      } else if (g.frozen.includes(b.id)) {
        b.speed = 0; // frozen solid; the server ignores movement anyway
      } else {
        const ds = g.dens.filter((id) => pos[id]);
        const dn = nearest(pos, me.x, me.z, ds);
        const dp = dn ? pos[dn] : null;
        const dd = dp ? dist2(me.x, me.z, dp.x, dp.z) : 99;
        if (n.react <= 0) {
          n.react = reactFor(p, rng);
          // Weigh the rescue: only risk it when the den is off the frozen mate,
          // unless bold. Otherwise flee, or wander when nobody needs help.
          let mate: string | null = null;
          let mateD = Infinity;
          for (const f of g.frozen) {
            const fp = pos[f];
            if (!fp) continue;
            const nd = dn && dp ? dist2(fp.x, fp.z, dp.x, dp.z) : 99;
            if (nd < 2 + (1 - p.bold) * 5.5) continue;
            const d = dist2(me.x, me.z, fp.x, fp.z);
            if (d < mateD) { mateD = d; mate = f; }
          }
          if (mate && (dd > 4 || p.bold > 0.55)) {
            const mp = pos[mate] as { x: number; z: number };
            n.tx = mp.x; n.tz = mp.z;
          } else if (dp && dd < 12) {
            n.tx = me.x + (me.x - dp.x) * 1.2;
            n.tz = me.z + (me.z - dp.z) * 1.2;
          } else {
            const [tx, tz] = wanderTarget(me, rng, 10);
            n.tx = tx; n.tz = tz;
            if (rng() < 0.2) n.pauseT = Math.max(n.pauseT, 0.3 + rng() * 0.5);
          }
        }
        drive(g, b, dt, n.tx, n.tz, dd < 8 ? p.maxSpeed : 2.8, BOT_TURN);
      }
      continue;
    }
    // Unknown kinds mill about instead of standing still.
    millAbout(g, b, dt, n, p, me, rng);
  }
  for (const b of bots) {
    if (!b || typeof b.id !== 'string') continue;
    g.pos[b.id] = { x: b.x, z: b.z };
  }
}
