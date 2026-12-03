// Shared toss ballistics: the server scores with these and the client draws
// the preview arc with the same code, so the dotted arc is exactly the throw.
// Marble (ring) and pins (gorodki) throws are flat 2D simulations shared the
// same way: the server scores with them and the client replays view.paths.
export const GRAV = 9.8;
export const GROUND_Y = 0.12;

/** Chalk ring radius (2.2 m across) for marble mode. */
export const MARBLE_R = 1.1;
/** Marble radius: shooter and targets are the same size. */
export const MARBLE_RAD = 0.045;
/** Rolling friction for marbles, m/s^2. */
export const MARBLE_FRIC = 1.7;
/** Below this speed a marble sleeps, m/s. */
export const MARBLE_STOP = 0.09;
/** Fixed physics substep for the ring simulation. */
export const MARBLE_DT = 1 / 120;

/** Gorodki town square half-size (2 m square). */
export const PINS_HALF = 1;
/** Gorodki pin radius. */
export const PIN_R = 0.06;
/** Bat capsule half-length and radius. */
export const BAT_HALF = 0.28;
export const BAT_R = 0.07;
/** Pin sliding friction, m/s^2, and sleep speed. */
export const PINS_FRIC = 3.4;
export const PINS_STOP = 0.12;
export const PINS_DT = 1 / 120;
/** Throw lines: first pins of a figure go from the far line, then the half line. */
export const PINS_FAR = 10;
export const PINS_HALF_LINE = 5;

function num(x: unknown, fb: number): number {
  return typeof x === 'number' && Number.isFinite(x) ? x : fb;
}

/** Launch speed in m/s for power 0..1. */
export function tossSpeed(power: number): number {
  const p = Math.min(1, Math.max(0, num(power, 0.5)));
  return 4 + p * 10;
}

export interface Vec3 { x: number; y: number; z: number }

/** yaw: forward = (sin yaw, cos yaw). pitch: radians above horizontal. */
export function launch(yaw: number, pitch: number, power: number): Vec3 {
  const y = num(yaw, 0);
  const p = Math.min(1.2, Math.max(0.05, num(pitch, 0.4)));
  const s = tossSpeed(power);
  const h = Math.cos(p);
  return { x: Math.sin(y) * h * s, y: Math.sin(p) * s, z: Math.cos(y) * h * s };
}

/**
 * Advance a ball one step. Bounces on the ground with energy loss and rolls
 * with friction. Returns true while the ball is still moving.
 */
export function stepBall(p: Vec3, v: Vec3, dt: number, radius = GROUND_Y, rest = 0.35): boolean {
  const d = Math.min(0.05, Math.max(1e-4, num(dt, 0.016)));
  v.y -= GRAV * d;
  p.x += v.x * d; p.y += v.y * d; p.z += v.z * d;
  if (p.y < radius) {
    p.y = radius;
    if (Math.abs(v.y) > 0.9) { v.y = -v.y * rest; v.x *= 0.7; v.z *= 0.7; }
    else {
      v.y = 0;
      const f = Math.max(0, 1 - 3.2 * d);
      v.x *= f; v.z *= f;
    }
  } else {
    const f = Math.max(0, 1 - 0.08 * d);
    v.x *= f; v.z *= f;
  }
  return Math.hypot(v.x, v.y, v.z) > 0.25;
}

/** Where this throw first touches the ground (before any bounce). */
export function predictLanding(x0: number, y0: number, z0: number, yaw: number, pitch: number, power: number): { x: number; z: number; t: number } {
  const p: Vec3 = { x: num(x0, 0), y: Math.max(0.3, num(y0, 1.2)), z: num(z0, 0) };
  const v = launch(yaw, pitch, power);
  let t = 0;
  for (let i = 0; i < 600; i++) {
    const d = 1 / 60;
    v.y -= GRAV * d;
    p.x += v.x * d; p.y += v.y * d; p.z += v.z * d;
    t += d;
    if (p.y <= GROUND_Y && v.y < 0) break;
  }
  return { x: p.x, z: p.z, t };
}

/** Launch speed for a marble flick, power 0..1. */
export function marbleSpeed(power: number): number {
  const p = Math.min(1, Math.max(0, num(power, 0.5)));
  return 1.2 + p * 6;
}

export interface FlatSample { x: number; z: number }

export interface MarbleResult {
  shooter: FlatSample[];          // sampled shooter path, every 6th substep
  targets: FlatSample[][];        // sampled path per target, index-aligned
  hits: FlatSample[];             // first-contact point per target hit, in order
  knocked: boolean[];             // target left the ring, index-aligned
  endX: number; endZ: number;      // where the shooter slept
  shooterOut: boolean;            // the shooter itself left the ring
}

/**
 * One marble flick: equal-mass 2D circle collisions with rolling friction,
 * fixed 120 Hz substeps, no randomness. A target counts when its centre
 * crosses the chalk line.
 */
export function simMarble(
  sx: number, sz: number, yaw: number, power: number, targets: { x: number; z: number }[], R = MARBLE_R,
): MarbleResult {
  const sp = marbleSpeed(power);
  const y = num(yaw, 0);
  return simMarbleVel(num(sx, 0), num(sz, 0), Math.sin(y) * sp, Math.cos(y) * sp, targets, R);
}

/** Same as simMarble but with an explicit launch velocity. */
export function simMarbleVel(
  sx: number, sz: number, svx: number, svz: number, targets: { x: number; z: number }[], R = MARBLE_R,
): MarbleResult {
  const n = targets.length;
  const px = [num(sx, 0)];
  const pz = [num(sz, 0)];
  const vx = [num(svx, 0)];
  const vz = [num(svz, 0)];
  for (let i = 0; i < n; i++) {
    px.push(num(targets[i]?.x, 0));
    pz.push(num(targets[i]?.z, 0));
    vx.push(0); vz.push(0);
  }
  const r = MARBLE_RAD;
  const paths: FlatSample[][] = px.map((x, i) => [{ x, z: pz[i] as number }]);
  const hitDone = new Array<boolean>(n).fill(false);
  const hits: FlatSample[] = [];
  const maxSteps = 1200; // 10 s of ring play
  for (let step = 0; step < maxSteps; step++) {
    // Integrate + friction.
    let moving = false;
    for (let i = 0; i <= n; i++) {
      const s = Math.hypot(vx[i] as number, vz[i] as number);
      if (s > 0) {
        const ns = Math.max(0, s - MARBLE_FRIC * MARBLE_DT);
        if (ns < MARBLE_STOP) { vx[i] = 0; vz[i] = 0; }
        else { vx[i] = ((vx[i] as number) / s) * ns; vz[i] = ((vz[i] as number) / s) * ns; }
      }
      px[i] = (px[i] as number) + (vx[i] as number) * MARBLE_DT;
      pz[i] = (pz[i] as number) + (vz[i] as number) * MARBLE_DT;
      if (Math.hypot(vx[i] as number, vz[i] as number) > 0) moving = true;
    }
    // Equal-mass elastic collisions, positional split.
    for (let i = 0; i <= n; i++) {
      for (let j = i + 1; j <= n; j++) {
        const dx = (px[j] as number) - (px[i] as number);
        const dz = (pz[j] as number) - (pz[i] as number);
        const d = Math.hypot(dx, dz);
        if (d >= 2 * r || d === 0) continue;
        const nx = dx / d, nz = dz / d;
        const overlap = 2 * r - d;
        px[i] = (px[i] as number) - (nx * overlap) / 2;
        pz[i] = (pz[i] as number) - (nz * overlap) / 2;
        px[j] = (px[j] as number) + (nx * overlap) / 2;
        pz[j] = (pz[j] as number) + (nz * overlap) / 2;
        const vi = (vx[i] as number) * nx + (vz[i] as number) * nz;
        const vj = (vx[j] as number) * nx + (vz[j] as number) * nz;
        const di = (vx[i] as number) - vi * nx;
        const dzi = (vz[i] as number) - vi * nz;
        vx[i] = di + vj * nx; vz[i] = dzi + vj * nz;
        vx[j] = ((vx[j] as number) - vj * nx) + vi * nx;
        vz[j] = ((vz[j] as number) - vj * nz) + vi * nz;
        if (i === 0 && !hitDone[j - 1]) {
          hitDone[j - 1] = true;
          hits.push({ x: (px[j] as number), z: (pz[j] as number) });
        }
      }
    }
    if (step % 6 === 5) {
      for (let i = 0; i <= n; i++) (paths[i] as FlatSample[]).push({ x: px[i] as number, z: pz[i] as number });
    }
    if (!moving) break;
  }
  for (let i = 0; i <= n; i++) {
    const last = (paths[i] as FlatSample[])[(paths[i] as FlatSample[]).length - 1] as FlatSample;
    if (Math.abs(last.x - (px[i] as number)) > 1e-9 || Math.abs(last.z - (pz[i] as number)) > 1e-9) {
      (paths[i] as FlatSample[]).push({ x: px[i] as number, z: pz[i] as number });
    }
  }
  const endKnocked = targets.map((_, i) => Math.hypot(px[i + 1] as number, pz[i + 1] as number) > R);
  return {
    shooter: paths[0] as FlatSample[],
    targets: paths.slice(1),
    hits,
    knocked: endKnocked,
    endX: px[0] as number, endZ: pz[0] as number,
    shooterOut: Math.hypot(px[0] as number, pz[0] as number) > R,
  };
}

/** Five gorodki figures, five pins each, inside the 2 m square. */
export const PIN_FIGURES: { name: string; pins: { x: number; z: number }[] }[] = [
  { name: 'pushka', pins: [{ x: -0.5, z: -0.4 }, { x: 0, z: -0.4 }, { x: 0.5, z: -0.4 }, { x: -0.25, z: 0.35 }, { x: 0.25, z: 0.35 }] },
  { name: 'zvezda', pins: [{ x: 0, z: 0 }, { x: -0.42, z: -0.42 }, { x: 0.42, z: -0.42 }, { x: -0.42, z: 0.42 }, { x: 0.42, z: 0.42 }] },
  { name: 'kolodets', pins: [{ x: -0.5, z: -0.5 }, { x: 0.5, z: -0.5 }, { x: -0.5, z: 0.5 }, { x: 0.5, z: 0.5 }, { x: 0, z: 0 }] },
  { name: 'artilleriya', pins: [{ x: -0.6, z: 0.1 }, { x: -0.2, z: 0.1 }, { x: 0.2, z: 0.1 }, { x: 0.6, z: 0.1 }, { x: 0, z: -0.5 }] },
  { name: 'pulemyotnoye gnezdo', pins: [{ x: 0, z: -0.5 }, { x: -0.3, z: 0 }, { x: 0.3, z: 0 }, { x: -0.15, z: 0.45 }, { x: 0.15, z: 0.45 }] },
];

export interface PinsResult {
  bat: FlatSample[];              // sampled bat centre path
  pins: FlatSample[][];           // sampled path per pin, index-aligned
  hits: FlatSample[];             // where the bat first touched each pin
  cleared: boolean[];             // pin ended fully outside the square
  endPins: { x: number; z: number }[];
}

/** Launch speed for a gorodki bat, power 0..1. */
export function batSpeed(power: number): number {
  const p = Math.min(1, Math.max(0, num(power, 0.5)));
  return 9 + p * 9;
}

function segDist(bx: number, bz: number, ang: number, qx: number, qz: number): { d: number; nx: number; nz: number } {
  const ax = Math.cos(ang) * BAT_HALF, az = Math.sin(ang) * BAT_HALF;
  const ex = bx + ax, ez = bz + az, sx = bx - ax, sz = bz - az;
  const dx = ex - sx, dz = ez - sz;
  const len2 = dx * dx + dz * dz;
  let t = len2 > 0 ? ((qx - sx) * dx + (qz - sz) * dz) / len2 : 0;
  t = Math.min(1, Math.max(0, t));
  const cx = sx + dx * t, cz = sz + dz * t;
  const ox = qx - cx, oz = qz - cz;
  const d = Math.hypot(ox, oz);
  return { d, nx: d > 1e-9 ? ox / d : 1, nz: d > 1e-9 ? oz / d : 0 };
}

/**
 * One gorodki throw: the bat flies from (0,-dist) toward the square,
 * tumbling end over end. Pins it overlaps by capsule get its velocity and
 * slide; a pin fully outside the square counts as cleared. Deterministic.
 */
export function simPins(
  yaw: number, power: number, pins: { x: number; z: number }[], dist: number, half = PINS_HALF,
): PinsResult {
  const n = pins.length;
  const sp = batSpeed(power);
  const dx0 = Math.sin(num(yaw, 0)), dz0 = Math.cos(num(yaw, 0));
  let bx = 0, bz = -Math.max(2, num(dist, PINS_FAR));
  let bvx = dx0 * sp, bvz = dz0 * sp;
  let ang = Math.atan2(dz0, dx0) + Math.PI / 2;
  const spin = 7 + num(power, 0.5) * 9;
  const qx = pins.map((p) => num(p.x, 0));
  const qz = pins.map((p) => num(p.z, 0));
  const qvx = new Array<number>(n).fill(0);
  const qvz = new Array<number>(n).fill(0);
  const cool = new Array<number>(n).fill(0);
  const batPath: FlatSample[] = [{ x: bx, z: bz }];
  const pinPaths: FlatSample[][] = qx.map((x, i) => [{ x, z: qz[i] as number }]);
  const hitDone = new Array<boolean>(n).fill(false);
  const hits: FlatSample[] = [];
  const maxSteps = 900; // 7.5 s
  for (let step = 0; step < maxSteps; step++) {
    ang += spin * PINS_DT;
    const bs = Math.hypot(bvx, bvz);
    if (bs > 0) {
      // The tumbling bat digs in past the town and stops quickly.
      const drag = bz > half + 3 ? 14 : 2;
      const ns = Math.max(0, bs - drag * PINS_DT);
      bvx = (bvx / bs) * ns; bvz = (bvz / bs) * ns;
    }
    bx += bvx * PINS_DT; bz += bvz * PINS_DT;
    for (let i = 0; i < n; i++) {
      if (cool[i] as number > 0) cool[i] = (cool[i] as number) - PINS_DT;
      const s = Math.hypot(qvx[i] as number, qvz[i] as number);
      if (s > 0) {
        const ns = Math.max(0, s - PINS_FRIC * PINS_DT);
        if (ns < PINS_STOP) { qvx[i] = 0; qvz[i] = 0; }
        else { qvx[i] = ((qvx[i] as number) / s) * ns; qvz[i] = ((qvz[i] as number) / s) * ns; }
      }
      qx[i] = (qx[i] as number) + (qvx[i] as number) * PINS_DT;
      qz[i] = (qz[i] as number) + (qvz[i] as number) * PINS_DT;
    }
    // Capsule overlap: bat segment vs pin circles.
    for (let i = 0; i < n; i++) {
      if ((cool[i] as number) > 0) continue;
      const { d, nx, nz } = segDist(bx, bz, ang, qx[i] as number, qz[i] as number);
      if (d >= PIN_R + BAT_R) continue;
      const push = 2.2;
      qvx[i] = bvx * 0.85 + nx * push;
      qvz[i] = bvz * 0.85 + nz * push;
      const bl = Math.hypot(bvx, bvz);
      if (bl > 0) { bvx *= 0.8; bvz *= 0.8; }
      cool[i] = 0.1;
      if (!hitDone[i]) {
        hitDone[i] = true;
        hits.push({ x: qx[i] as number, z: qz[i] as number });
      }
    }
    if (step % 4 === 3) {
      batPath.push({ x: bx, z: bz });
      for (let i = 0; i < n; i++) (pinPaths[i] as FlatSample[]).push({ x: qx[i] as number, z: qz[i] as number });
    }
    const batMoving = Math.hypot(bvx, bvz) > 0.05;
    let pinsMoving = false;
    for (let i = 0; i < n; i++) {
      if (Math.hypot(qvx[i] as number, qvz[i] as number) > 0) { pinsMoving = true; break; }
    }
    if (!batMoving && !pinsMoving) break;
  }
  batPath.push({ x: bx, z: bz });
  for (let i = 0; i < n; i++) (pinPaths[i] as FlatSample[]).push({ x: qx[i] as number, z: qz[i] as number });
  const lim = half + PIN_R;
  const cleared = qx.map((x, i) => Math.abs(x) > lim || Math.abs(qz[i] as number) > lim);
  return {
    bat: batPath, pins: pinPaths, hits, cleared,
    endPins: qx.map((x, i) => ({ x, z: qz[i] as number })),
  };
}

/** Steel boule radius and the little wooden jack radius. */
export const BOULE_R = 0.037;
export const JACK_R = 0.015;
/** Gravel grips hard: rolling friction m/s^2, sleep speed, bounce kept. */
export const GRAVEL_FRIC = 4.2;
export const GRAVEL_STOP = 0.15;
export const GRAVEL_REST = 0.25;
export const GRAVEL_DT = 1 / 120;

export interface BouleResult {
  path: FlatSample[];      // sampled thrown-boule path, flight then roll
  ends: FlatSample[];      // resting place per mover: [thrown, ...boules, jack]
  hits: FlatSample[];      // first-contact point per mover hit, in order
}

/**
 * One petanque toss: ballistic flight from the circle, then a gravel roll
 * that shoves the boules and the jack already lying there. Equal-mass 2D
 * circle collisions, fixed 120 Hz substeps, no randomness. Movers index 0 is
 * the thrown boule, then the boules given, then the jack last.
 */
export function simBoule(
  sx: number, sz: number, yaw: number, pitch: number, power: number,
  boules: { x: number; z: number }[], jack: { x: number; z: number },
): BouleResult {
  const y = num(yaw, 0), p = Math.min(1.2, Math.max(0.05, num(pitch, 0.4)));
  const sp = tossSpeed(power);
  const h = Math.cos(p);
  // Flight: integrate to the first ground touch, then roll.
  let fx = num(sx, 0), fz = num(sz, 0);
  let fy = 1.2;
  let vx = Math.sin(y) * h * sp, vy = Math.sin(p) * sp, vz = Math.cos(y) * h * sp;
  const flight: FlatSample[] = [{ x: fx, z: fz }];
  for (let i = 0; i < 600; i++) {
    const d = 1 / 60;
    vy -= GRAV * d;
    fx += vx * d; fy += vy * d; fz += vz * d;
    if (fy <= GROUND_Y && vy < 0) break;
    if (i % 2 === 1) flight.push({ x: fx, z: fz });
  }
  flight.push({ x: fx, z: fz });
  const damp = 0.45; // the landing digs into the gravel
  vx *= damp; vz *= damp;
  const n = boules.length + 1;
  const px = [fx, ...boules.map((b) => num(b.x, 0)), num(jack.x, 0)];
  const pz = [fz, ...boules.map((b) => num(b.z, 0)), num(jack.z, 0)];
  const qx = [vx, ...boules.map(() => 0), 0];
  const qz = [vz, ...boules.map(() => 0), 0];
  const rad = [BOULE_R, ...boules.map(() => BOULE_R), JACK_R];
  const paths: FlatSample[][] = px.map((x, i) => [{ x, z: pz[i] as number }]);
  const hitDone = new Array<boolean>(n + 1).fill(false);
  const hits: FlatSample[] = [];
  for (let step = 0; step < 900; step++) {
    let moving = false;
    for (let i = 0; i <= n; i++) {
      const s = Math.hypot(qx[i] as number, qz[i] as number);
      if (s > 0) {
        const ns2 = Math.max(0, s - GRAVEL_FRIC * GRAVEL_DT);
        if (ns2 < GRAVEL_STOP) { qx[i] = 0; qz[i] = 0; }
        else { qx[i] = ((qx[i] as number) / s) * ns2; qz[i] = ((qz[i] as number) / s) * ns2; }
      }
      px[i] = (px[i] as number) + (qx[i] as number) * GRAVEL_DT;
      pz[i] = (pz[i] as number) + (qz[i] as number) * GRAVEL_DT;
      if (Math.hypot(qx[i] as number, qz[i] as number) > 0) moving = true;
    }
    for (let i = 0; i <= n; i++) {
      for (let j = i + 1; j <= n; j++) {
        const dx = (px[j] as number) - (px[i] as number);
        const dz = (pz[j] as number) - (pz[i] as number);
        const rr = (rad[i] as number) + (rad[j] as number);
        const d = Math.hypot(dx, dz);
        if (d >= rr) continue;
        const nx = d === 0 ? 1 : dx / d, nz = d === 0 ? 0 : dz / d;
        const overlap = rr - d;
        px[i] = (px[i] as number) - (nx * overlap) / 2;
        pz[i] = (pz[i] as number) - (nz * overlap) / 2;
        px[j] = (px[j] as number) + (nx * overlap) / 2;
        pz[j] = (pz[j] as number) + (nz * overlap) / 2;
        const vi = (qx[i] as number) * nx + (qz[i] as number) * nz;
        const vj = (qx[j] as number) * nx + (qz[j] as number) * nz;
        const tix = (qx[i] as number) - vi * nx, tiz = (qz[i] as number) - vi * nz;
        qx[i] = tix + vj * nx * GRAVEL_REST; qz[i] = tiz + vj * nz * GRAVEL_REST;
        qx[j] = ((qx[j] as number) - vj * nx) + vi * nx * GRAVEL_REST;
        qz[j] = ((qz[j] as number) - vj * nz) + vi * nz * GRAVEL_REST;
        if (i === 0 && !hitDone[j]) {
          hitDone[j] = true;
          hits.push({ x: (px[j] as number), z: (pz[j] as number) });
        }
      }
    }
    if (step % 6 === 5) {
      for (let i = 0; i <= n; i++) (paths[i] as FlatSample[]).push({ x: px[i] as number, z: pz[i] as number });
    }
    if (!moving) break;
  }
  for (let i = 0; i <= n; i++) {
    const line = paths[i] as FlatSample[];
    const last = line[line.length - 1] as FlatSample;
    if (Math.abs(last.x - (px[i] as number)) > 1e-9 || Math.abs(last.z - (pz[i] as number)) > 1e-9) {
      line.push({ x: px[i] as number, z: pz[i] as number });
    }
  }
  const full: FlatSample[] = [...flight, ...(paths[0] as FlatSample[]).slice(1)];
  return {
    path: full,
    ends: px.map((x, i) => ({ x, z: pz[i] as number })),
    hits,
  };
}

/** Sampled flight path for the client preview dots. */
export function arcPoints(x0: number, y0: number, z0: number, yaw: number, pitch: number, power: number, n = 22): Vec3[] {
  const p: Vec3 = { x: num(x0, 0), y: Math.max(0.3, num(y0, 1.2)), z: num(z0, 0) };
  const v = launch(yaw, pitch, power);
  const out: Vec3[] = [];
  const d = 1 / 30;
  for (let i = 0; i < n; i++) {
    v.y -= GRAV * d;
    p.x += v.x * d; p.y += v.y * d; p.z += v.z * d;
    if (p.y < GROUND_Y) p.y = GROUND_Y;
    out.push({ x: p.x, y: p.y, z: p.z });
    if (p.y <= GROUND_Y + 1e-6) break;
  }
  return out;
}
