// Teatro Amazonas: salmon-pink opera house, columned gallery, and the
// tiled dome in green, yellow and blue.
import * as THREE from 'three';
import type { BuildCtx } from '../kit/theme.ts';
import * as P from './pieces.ts';

const WALL = '#e8a08c', CREAM = '#f3e6cc', DARK = '#3a2f33', GOLD = '#e8b43c';

/** Hemisphere dome with a checkerboard of flag-coloured tiles. */
function tiledDome(ctx: BuildCtx, r: number, y: number): void {
  const g = new THREE.SphereGeometry(r, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2);
  const p = g.attributes.position as THREE.BufferAttribute;
  const cols = ['#2f9a52', '#f2c82a', '#2f6bb8'].map((c) => new THREE.Color(c));
  const arr = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const a = Math.atan2(p.getZ(i), p.getX(i)), h = Math.acos(Math.min(1, p.getY(i) / r));
    const c = cols[(Math.floor((a + Math.PI) / (Math.PI / 6)) + Math.floor(h / 0.2)) % 3]!;
    arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  g.translate(0, y, 0);
  ctx.clay.push(g);
}

export function teatro(ctx: BuildCtx): void {
  P.B(ctx, 26, 8.4, 11, WALL, 0, 4.2, 0);
  P.B(ctx, 27, 0.7, 12, CREAM, 0, 8.6, 0); // cornice
  P.B(ctx, 26.4, 1.2, 11.4, '#d98d78', 0, 0.6, 0); // base course
  // Upper gallery: tall arched windows between cream pilasters.
  for (let i = -5; i <= 5; i++) {
    P.B(ctx, 0.6, 7.4, 0.5, CREAM, i * 2.2, 4.4, 5.7);
    if (i < 5) {
      P.B(ctx, 1.2, 2.6, 0.2, DARK, i * 2.2 + 1.1, 6.1, 5.62);
      P.B(ctx, 1.2, 1.9, 0.2, DARK, i * 2.2 + 1.1, 2.7, 5.62);
      P.CY(ctx, 0.6, 0.6, 0.2, DARK, i * 2.2 + 1.1, 7.4, 5.6, 10);
    }
  }
  // Portico with columns and pediment.
  P.B(ctx, 9, 0.6, 3.6, CREAM, 0, 3.6, 7.4);
  for (const x of [-3.8, -1.3, 1.3, 3.8]) P.CY(ctx, 0.5, 0.55, 5.2, CREAM, x, 6.3, 8.6, 10);
  P.B(ctx, 9.6, 0.9, 3.8, CREAM, 0, 9.1, 7.4);
  const tri = new THREE.Shape();
  tri.moveTo(-4.8, 0); tri.lineTo(4.8, 0); tri.lineTo(0, 2.2); tri.lineTo(-4.8, 0);
  const pg = new THREE.ExtrudeGeometry(tri, { depth: 3.8, bevelEnabled: false });
  pg.translate(0, 9.6, 5.5);
  P.put(ctx, pg, CREAM, 0, 0, 0);
  P.B(ctx, 2.2, 3.4, 0.3, '#7a4a3a', 0, 1.7, 9.4); // door
  for (let i = 0; i < 4; i++) P.B(ctx, 9.5 + i * 1.4, 0.3, 1 - i * 0.05, '#cfc2a8', 0, 0.15 + (3 - i) * 0.0, 10 + i * 0.5 - 1.4);
  // Drum, dome and lantern.
  P.CY(ctx, 5, 5.3, 2.6, CREAM, 0, 10.2, -0.5, 24);
  tiledDome(ctx, 4.9, 11.5);
  P.CY(ctx, 0.7, 0.9, 1.6, CREAM, 0, 16.9, -0.5, 8);
  P.SP(ctx, 0.55, GOLD, 0, 18.1, -0.5);
  for (const s of [-1, 1]) { // corner turrets
    P.CY(ctx, 0.9, 1.0, 1.6, CREAM, s * 12, 9.6, 4.6, 8);
    P.CO(ctx, 1.0, 1.2, '#2f9a52', s * 12, 11, 4.6, 8);
  }
  ctx.block(0, 0, 14);
}
