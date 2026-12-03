// A Whitsunday island: forested green hill ringed by a white silica-sand
// beach, with a smaller islet behind and palms along the shore.
import * as THREE from 'three';
import type { BuildCtx } from '../kit/theme.ts';
import * as P from './pieces.ts';

/** Lumpy ellipsoid with a green forest gradient and darker canopy patches. */
function hill(ctx: BuildCtx, rx: number, ry: number, rz: number, x: number, y: number, z: number, seed: number): void {
  const g = new THREE.SphereGeometry(1, 36, 18, 0, Math.PI * 2, 0, Math.PI / 2);
  const p = g.attributes.position as THREE.BufferAttribute;
  const col = new Float32Array(p.count * 3), lo = new THREE.Color('#3f7a3f'), hi = new THREE.Color('#7fb255'), dk = new THREE.Color('#2f6636'), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const ux = p.getX(i), uy = p.getY(i), uz = p.getZ(i);
    const n = Math.sin(ux * 5 + seed) * Math.cos(uz * 4.3 - seed) + 0.5 * Math.sin(ux * 11 + uz * 9 + seed);
    const k = 1 + 0.12 * n * (0.4 + uy);
    p.setXYZ(i, ux * rx * k, uy * ry * (1 + 0.1 * n), uz * rz * k);
    c.copy(lo).lerp(hi, Math.min(1, uy * 1.1)).lerp(dk, Math.max(0, Math.sin(ux * 14 + uz * 11 + seed)) * 0.45);
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  g.translate(x, y, z);
  ctx.clay.push(g);
}

export function whitsundayIsland(ctx: BuildCtx): void {
  hill(ctx, 24, 15, 13, 0, -0.8, -2, 1.3);
  hill(ctx, 13, 9, 9, 26, -1.2, -9, 4.1);
  hill(ctx, 9, 6, 7, -28, -1.4, -4, 7.7);
  // White beach fringe: a flattened sand ellipsoid wrapping the foot of the hill.
  P.put(ctx, new THREE.SphereGeometry(1, 28, 10, 0, Math.PI * 2, 0, Math.PI / 2), '#f6eed6', 0, -0.9, 4, 31, 2.2, 17);
  P.put(ctx, new THREE.SphereGeometry(1, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2), '#f6eed6', 25, -0.9, -2, 17, 2.0, 12);
  P.put(ctx, new THREE.SphereGeometry(1, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2), '#f6eed6', -28, -0.9, 2, 13, 1.8, 9);
  // Rocky headland and palms on the sand.
  for (const [x, z, r] of [[-16, 6, 1.6], [-14.4, 7.6, 1.0], [17, 8, 1.3]] as const) P.SP(ctx, r, '#9a8f7e', x, 0.6, z, 1.2, 0.8, 1);
  ctx.block(0, 0, 22);
}
