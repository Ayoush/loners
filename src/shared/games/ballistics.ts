// Shared throw physics for the stack (pittu) engine and its client preview.
// Both sides use these exact functions, so the dotted arc is what happens.
export const GRAV = 9.8;
/** Visible ball radius, metres. */
export const BALL_R = 0.13;
/** Generous hit radius around the stack centre / a runner, metres. */
export const HIT_R = 0.55;
/** Launch height: a hand above the head. */
export const HAND_H = 1.35;

export interface Vel { x: number; y: number; z: number }

function num(x: unknown, fb: number): number {
  return typeof x === 'number' && Number.isFinite(x) ? x : fb;
}

function clamp(v: number, lo: number, hi: number): number {
  if (!Number.isFinite(v)) return lo;
  return Math.min(hi, Math.max(lo, v));
}

/** Flight velocity for a throw. power 0..1, pitch (n) is the loft angle in radians. */
export function launch(yaw: number, pitch: number, power: number): Vel {
  yaw = num(yaw, 0);
  const p = clamp(pitch, 0.05, 1.1);
  const pw = clamp(power, 0, 1);
  const speed = 5 + pw * 11;
  const h = speed * Math.cos(p);
  return { x: Math.sin(yaw) * h, y: speed * Math.sin(p), z: Math.cos(yaw) * h };
}

export interface BallBody { x: number; y: number; z: number; vx: number; vy: number; vz: number }

/** One physics step. Returns true when the ball bounced this step. NaN-proof. */
export function stepBall(b: BallBody, dt: number): boolean {
  dt = num(dt, 0);
  if (!(dt > 0)) return false;
  dt = Math.min(dt, 0.05);
  for (const k of ['x', 'y', 'z', 'vx', 'vy', 'vz'] as const) {
    if (!Number.isFinite(b[k])) b[k] = k === 'y' ? HAND_H : 0;
  }
  b.vy -= GRAV * dt;
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  b.z += b.vz * dt;
  if (b.y <= BALL_R) {
    b.y = BALL_R;
    if (b.vy < 0) {
      b.vy = -b.vy * 0.45;
      b.vx *= 0.7;
      b.vz *= 0.7;
      if (Math.abs(b.vy) < 0.6) b.vy = 0;
      // Rolling friction so a thrown ball always comes to rest.
      const sp = Math.hypot(b.vx, b.vz);
      if (sp > 0) {
        const ns = Math.max(0, sp - 2.4 * dt);
        if (sp > 1e-9) { b.vx *= ns / sp; b.vz *= ns / sp; }
      }
      return true;
    }
  }
  if (b.y <= BALL_R + 0.001) {
    const sp = Math.hypot(b.vx, b.vz);
    if (sp > 0) {
      const ns = sp < 0.35 ? 0 : Math.max(0, sp - 2.4 * dt);
      if (sp > 1e-9) { b.vx *= ns / sp; b.vz *= ns / sp; }
    }
  }
  return false;
}

export function ballSpeed(b: { vx: number; vy: number; vz: number }): number {
  const s = Math.hypot(num(b.vx, 0), num(b.vy, 0), num(b.vz, 0));
  return Number.isFinite(s) ? s : 0;
}

/** True when the ball has come to rest on the ground. */
export function isResting(b: BallBody): boolean {
  return b.y <= BALL_R + 0.03 && ballSpeed(b) < 0.9;
}

export interface Landing { x: number; z: number; t: number; hitStack: boolean }

/** First landing spot of a throw from (x0,z0), plus whether it meets the stack. */
export function landing(x0: number, z0: number, yaw: number, pitch: number, power: number): Landing {
  x0 = num(x0, 0); z0 = num(z0, 0);
  const v = launch(yaw, pitch, power);
  const b: BallBody = { x: x0, y: HAND_H, z: z0, vx: v.x, vy: v.y, vz: v.z };
  const dt = 1 / 60;
  let t = 0;
  let hitStack = false;
  for (let i = 0; i < 300; i++) {
    stepBall(b, dt);
    t += dt;
    if (b.y < 1.2 && Math.hypot(b.x, b.z) < HIT_R) hitStack = true;
    if (b.y <= BALL_R + 0.001 && ballSpeed(b) < 1.2) break;
  }
  return { x: b.x, z: b.z, t, hitStack };
}

/** Sampled flight path for the preview arc. Writes into out as xyz triples. */
export function arcPoints(
  x0: number, z0: number, yaw: number, pitch: number, power: number, out: Float32Array | number[],
): number {
  x0 = num(x0, 0); z0 = num(z0, 0);
  const v = launch(yaw, pitch, power);
  const b: BallBody = { x: x0, y: HAND_H, z: z0, vx: v.x, vy: v.y, vz: v.z };
  const dt = 0.07;
  let n = 0;
  const max = Math.floor(out.length / 3);
  for (let i = 0; i < max; i++) {
    out[i * 3] = b.x;
    out[i * 3 + 1] = Math.max(b.y, 0.05);
    out[i * 3 + 2] = b.z;
    n++;
    stepBall(b, dt);
    if (b.y <= BALL_R + 0.001 && ballSpeed(b) < 1.5) {
      for (let j = i + 1; j < max; j++) {
        out[j * 3] = b.x;
        out[j * 3 + 1] = 0.05;
        out[j * 3 + 2] = b.z;
        n++;
      }
      break;
    }
  }
  return n;
}
