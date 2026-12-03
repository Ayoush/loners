// Shared hero helpers for the Round-5 place heroes: build a landmark in a
// local frame (y = 0 ground, +z faces the arena) and drop it on the terrain.
import * as THREE from 'three';
import type { BuildCtx } from '../kit/theme.ts';
import * as P from './pieces.ts';

/** Run fn in local coordinates, then rotate by face and move to (x, y, z). */
export function frame(ctx: BuildCtx, x: number, y: number, z: number, face: number, blockR: number, fn: (c: BuildCtx) => void, sc = 1): void {
  const tmp: THREE.BufferGeometry[] = [];
  fn({ ...ctx, clay: tmp, H: () => 0, block: () => {} });
  for (const g of tmp) { if (sc !== 1) g.scale(sc, sc, sc); g.rotateY(face); g.translate(x, y, z); ctx.clay.push(g); }
  ctx.block(x, z, blockR);
}

const UP = new THREE.Vector3(0, 1, 0);
/** Box strut from a to b (local coords), square section t (tz optional depth). */
export function strut(ctx: BuildCtx, a: [number, number, number], b: [number, number, number], t: number, hex: string, tz = t): void {
  const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b);
  const d = vb.clone().sub(va), len = d.length();
  const g = new THREE.BoxGeometry(t, len, tz);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()));
  const m = va.add(vb).multiplyScalar(0.5);
  P.put(ctx, g, hex, m.x, m.y, m.z);
}

/** Wall slab (width w, height h, thickness d) with round-arched openings; centred on x, base at y. */
export function archWall(ctx: BuildCtx, w: number, h: number, d: number, hex: string, x: number, y: number, z: number, arches: { cx: number; r: number; base?: number }[], ry = 0): void {
  const sh = new THREE.Shape();
  sh.moveTo(-w / 2, 0); sh.lineTo(w / 2, 0); sh.lineTo(w / 2, h); sh.lineTo(-w / 2, h); sh.lineTo(-w / 2, 0);
  for (const a of arches) {
    const b = a.base ?? 0, hole = new THREE.Path();
    hole.moveTo(a.cx - a.r, b);
    hole.lineTo(a.cx - a.r, b + a.r * 0.9);
    hole.absarc(a.cx, b + a.r * 0.9, a.r, Math.PI, 0, true);
    hole.lineTo(a.cx + a.r, b);
    hole.lineTo(a.cx - a.r, b);
    sh.holes.push(hole);
  }
  const g = new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: false, curveSegments: 8 });
  g.translate(0, 0, -d / 2);
  P.put(ctx, g, hex, x, y, z, 1, 1, 1, ry);
}

/** True gable roof: ridge along local x, base at y, eaves overhang by o. */
export function gable(ctx: BuildCtx, w: number, d: number, h: number, hex: string, x: number, y: number, z: number, o = 0.3, ry = 0): void {
  const sh = new THREE.Shape();
  sh.moveTo(-d / 2 - o, 0); sh.lineTo(d / 2 + o, 0); sh.lineTo(0, h); sh.lineTo(-d / 2 - o, 0);
  const g = new THREE.ExtrudeGeometry(sh, { depth: w + o * 2, bevelEnabled: false });
  g.translate(0, 0, -(w + o * 2) / 2);
  g.rotateY(Math.PI / 2);
  P.put(ctx, g, hex, x, y, z, 1, 1, 1, ry);
}
