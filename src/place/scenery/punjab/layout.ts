import * as THREE from 'three';

// Shared layout for the Punjab rebuild: flat field rectangles, clearings,
// footpaths and the canal. Imported by the ground painter and the planters
// so paint and planting always agree.

export interface Rect { x0: number; x1: number; z0: number; z1: number }

export const CANAL = { z: -32, x0: -58, x1: 42, half: 1.7, depth: 1.15 };
export const BRIDGE = { x0: 16.5, x1: 21.5 };

/** Brilliant-yellow mustard blocks on every side of the arena. */
export const MUSTARD: Rect[] = [
  { x0: -56, x1: -24, z0: -18, z1: 18 }, // west
  { x0: 26, x1: 58, z0: -16, z1: 24 }, // east
  { x0: -22, x1: 22, z0: 24, z1: 44 }, // north
  { x0: -26, x1: 32, z0: -44, z1: -26 }, // south (canal cuts through)
  { x0: -56, x1: -26, z0: -44, z1: -24 }, // south-west
  { x0: 34, x1: 58, z0: -44, z1: -26 }, // south-east
];

/** Green wheat blocks. */
export const WHEAT: Rect[] = [
  { x0: -56, x1: -28, z0: 22, z1: 42 }, // north-west
  { x0: 28, x1: 56, z0: 28, z1: 44 }, // north-east
  { x0: -56, x1: -34, z0: -22, z1: 20 }, // far west strip
];

/** Trampled dirt clearings (courtyards, works yards). Planting skips these. */
export const CLEARINGS: { x: number; z: number; r: number }[] = [
  { x: 30, z: -16, r: 9 }, // farm courtyard
  { x: -29, z: -8, r: 7 }, // peepal + chabutra
  { x: -9, z: -31, r: 5.5 }, // tubewell yard
  { x: 23, z: 4, r: 3.5 }, // pittu stones
  { x: -26, z: 27, r: 4.5 }, // lohri bonfire
  { x: 48, z: 4, r: 10 }, // gurdwara + langar
  { x: 36.5, z: -21, r: 4 }, // cattle shed + buffaloes
  { x: 24.5, z: -13, r: 3 }, // slate corner
  { x: 7, z: 29, r: 5 }, // north rest nook: mango shade + charpai
  { x: 31, z: 9, r: 2.6 }, // langar story lantern
];

export const inRect = (r: Rect, x: number, z: number): boolean =>
  x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1;

export const inClearing = (x: number, z: number): boolean =>
  CLEARINGS.some((c) => (x - c.x) * (x - c.x) + (z - c.z) * (z - c.z) < c.r * c.r);

export const inCanalBand = (x: number, z: number): boolean =>
  x > CANAL.x0 - 2 && x < CANAL.x1 + 2 && Math.abs(z - CANAL.z) < CANAL.half + 1.1;

/** Dirt footpaths: one direction per block, ~0.9m wide every 8m. */
export function isPath(x: number, z: number): boolean {
  for (const r of MUSTARD) {
    if (!inRect({ x0: r.x0 - 1, x1: r.x1 + 1, z0: r.z0 - 1, z1: r.z1 + 1 }, x, z)) continue;
    const wide = r.x1 - r.x0 > r.z1 - r.z0;
    const t = wide ? z - r.z0 : x - r.x0;
    if (((t % 8) + 8) % 8 < 0.95) return true;
  }
  for (const r of WHEAT) {
    if (!inRect({ x0: r.x0 - 1, x1: r.x1 + 1, z0: r.z0 - 1, z1: r.z1 + 1 }, x, z)) continue;
    const wide = r.x1 - r.x0 > r.z1 - r.z0;
    const t = wide ? z - r.z0 : x - r.x0;
    if (((t % 9) + 9) % 9 < 0.9) return true;
  }
  return false;
}

export const inMustard = (x: number, z: number): boolean =>
  MUSTARD.some((r) => inRect(r, x, z)) && !inCanalBand(x, z) && !inClearing(x, z);

export const inWheat = (x: number, z: number): boolean =>
  !inMustard(x, z) && WHEAT.some((r) => inRect(r, x, z)) && !inCanalBand(x, z) && !inClearing(x, z);

/** Flat Punjab: exactly 0 inside and near the arena, faint ripple far out. */
export function punjabHeight(x: number, z: number): number {
  const r = Math.hypot(x, z);
  const m = Math.min(1, Math.max(0, (r - 21) / 11));
  const n = Math.sin(x * 0.16 + 1.7) * Math.sin(z * 0.19 - 0.6);
  let h = m * 0.22 * (0.5 + 0.5 * n);
  const cxm =
    Math.min(1, Math.max(0, (x - (CANAL.x0 - 2)) / 3)) *
    (1 - Math.min(1, Math.max(0, (x - (CANAL.x1 - 1)) / 3)));
  const czm = 1 - Math.min(1, Math.max(0, (Math.abs(z - CANAL.z) - (CANAL.half - 0.4)) / 1.2));
  const onBridge =
    Math.min(1, Math.max(0, (x - (BRIDGE.x0 - 0.5)) / 1)) *
    (1 - Math.min(1, Math.max(0, (x - (BRIDGE.x1 - 0.5)) / 1))) *
    (1 - Math.min(1, Math.max(0, (Math.abs(z - CANAL.z) - 1.6) / 1)));
  h -= CANAL.depth * cxm * czm * (1 - onBridge);
  return h;
}

export function mat4(x: number, y: number, z: number, ry = 0, s = 1, sy?: number): THREE.Matrix4 {
  return new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)),
    new THREE.Vector3(s, sy ?? s, s),
  );
}
