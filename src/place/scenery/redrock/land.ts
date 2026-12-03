import * as THREE from 'three';
import { ARENA_R } from '../../../shared/protocol.ts';
import { fbm3 } from '../../../noise.ts';
import { sstep } from '../common.ts';

export const SUN = new THREE.Vector3(-0.42, 0.52, 0.62).normalize();

export const gauss = (x: number, z: number, cx: number, cz: number, s: number): number => {
  const dx = (x - cx) / s, dz = (z - cz) / s;
  return Math.exp(-(dx * dx + dz * dz));
};

// Creek runs north-south on the west side, in front of the spawn view.
const CREEK: [number, number][] = [[-26, -44], [-31, -22], [-34, 0], [-31, 22], [-27, 44]];
export const creekPts: [number, number][] = CREEK;

export function creekDist(x: number, z: number): number {
  let d = Infinity;
  for (let i = 0; i < CREEK.length - 1; i++) {
    const [ax, az] = CREEK[i]!, [bx, bz] = CREEK[i + 1]!;
    const abx = bx - ax, abz = bz - az;
    const t = Math.min(1, Math.max(0, ((x - ax) * abx + (z - az) * abz) / (abx * abx + abz * abz)));
    d = Math.min(d, Math.hypot(x - (ax + abx * t), z - (az + abz * t)));
  }
  return d;
}

/** Red sand flat, mesas behind, creek dipped west. Exactly 0 inside the arena. */
export function redHeight(x: number, z: number): number {
  const r = Math.hypot(x, z);
  if (r <= ARENA_R + 1) return 0;
  const m = sstep(ARENA_R + 1, ARENA_R + 6, r);
  let h = 0.7 * (fbm3(x * 0.06 + 9.4, 0.7, z * 0.06, 3) * 2 - 1);
  h += 6.0 * gauss(x, z, -42, -30, 10); // mesa north-west
  h += 7.0 * gauss(x, z, 40, -38, 11); // mesa behind the landmark
  h += 5.0 * gauss(x, z, 46, 18, 9); // butte east
  h += 1.6 * gauss(x, z, -22, -40, 7); // knoll carrying the arch
  h += 2.2 * gauss(x, z, 30, 32, 8); // rise under the hoodoos
  const cd = creekDist(x, z);
  h += (-0.45 - h) * (1 - sstep(1.5, 6, cd)); // swale so the creek reads
  h -= 0.45 * (1 - sstep(1.1, 2.6, cd)); // the channel itself
  return m * h;
}

export function paintGround(x: number, z: number): [number, number, number] {
  const n = 0.5 + 0.5 * Math.sin(x * 0.23 + z * 0.31) * Math.sin(x * 0.11 - z * 0.27 + 2);
  const d = 0.9 + n * 0.2;
  let R = 0.74 * d, G = 0.4 * d, B = 0.26 * d;
  const h = redHeight(x, z);
  const rock = sstep(2.4, 5.5, h); // pale caprock up high
  R += (0.82 - R) * rock * 0.7; G += (0.6 - G) * rock * 0.7; B += (0.42 - B) * rock * 0.7;
  const cd = creekDist(x, z);
  if (cd < 3.2) { // wet banks + cottonwood shade
    const wet = 1 - sstep(1.2, 3.2, cd);
    R += (0.42 - R) * wet * 0.6; G += (0.36 - G) * wet * 0.6; B += (0.24 - B) * wet * 0.6;
  }
  if (h < -0.3) { R *= 0.8; G *= 0.8; B *= 0.78; }
  return [R, G, B];
}

/** Tint a geometry with flat clay paint so merged meshes stay colourful. */
export function C(geo: THREE.BufferGeometry, hex: string): THREE.BufferGeometry {
  const col = new THREE.Color(hex);
  const n = geo.attributes.position!.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) arr.set([col.r, col.g, col.b], i * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return geo;
}

export function M4(x: number, y: number, z: number, ry = 0, s = 1, sy?: number): THREE.Matrix4 {
  return new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)),
    new THREE.Vector3(s, sy ?? s, s),
  );
}
