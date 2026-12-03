// Sydney Opera House: low sandstone podium and three groups of white
// tiled sails (curved three-sided shells leaning against each other).
import * as THREE from 'three';
import type { BuildCtx } from '../kit/theme.ts';
import * as P from './pieces.ts';

const SAIL = '#f7f2e8', SAIL_B = '#e6decd', SAND = '#d9b98c', SAND_D = '#c4a074';

/** One shell: concave three-sided spire of base radius R and height H. */
function sail(ctx: BuildCtx, R: number, H: number, x: number, z: number, ry: number, lean: number, hex = SAIL): void {
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= 8; i++) { const t = i / 8; pts.push(new THREE.Vector2(R * Math.pow(1 - t, 1.25) + 0.02, H * t)); }
  const g = new THREE.LatheGeometry(pts, 3, 0.4);
  g.scale(1, 1, 0.7);
  g.rotateZ(lean);
  P.put(ctx, g, hex, x, 0.2, z, 1, 1, 1, ry);
}

export function operaHouse(ctx: BuildCtx): void {
  // Podium reaches well below the shoreline so it reads as a sandstone sea wall.
  P.B(ctx, 38, 4.3, 18, SAND, 0, -1.7, 0);
  P.B(ctx, 34, 0.4, 15, SAND_D, 0, 0.6, -0.5);
  for (let i = 0; i < 3; i++) P.B(ctx, 20 - i * 0.8, 0.3, 1.3, SAND, 0, 0.2 + i * 0.1, 9.6 + (2 - i) * 1.0);
  const row: [number, number, number][] = [[-15.5, 6.6, 12], [-8.6, 7.8, 15.5], [-0.6, 8.8, 18]];
  for (const [x, R, H] of row) {
    sail(ctx, R, H, x, -2.8, 0, -0.32);
    sail(ctx, R * 0.78, H * 0.78, x + 3.4, 3.0, Math.PI, -0.32, SAIL_B);
  }
  sail(ctx, 5.2, 9, 10.5, -1.2, 0, -0.3);
  sail(ctx, 4.2, 7, 14, 2.6, Math.PI, -0.3, SAIL_B);
  P.B(ctx, 9, 2.4, 6, '#c9b290', 4, 1.6, 5.4);
  ctx.block(0, 0, 18);
}
