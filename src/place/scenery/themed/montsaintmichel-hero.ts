// Mont-Saint-Michel: a lumpy granite cone ringed by ramparts and a stacked
// village, crowned by the abbey church and its gilded spire.
import * as THREE from 'three';
import type { BuildCtx } from '../kit/theme.ts';
import * as P from './pieces.ts';

const STONE = '#d2c3a4', SLATE = '#59606e', ROCK = '#8f8372';
const rockR = (y: number): number => 13.5 * Math.pow(Math.max(0, 1 - y / 15), 0.85) + 0.8;

function rock(ctx: BuildCtx): void {
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= 14; i++) { const y = -1 + i * 1.1; pts.push(new THREE.Vector2(rockR(Math.max(0, y)) + (i === 0 ? 1.2 : 0), y)); }
  const g = new THREE.LatheGeometry(pts, 28);
  const p = g.attributes.position as THREE.BufferAttribute;
  const col = new Float32Array(p.count * 3), low = new THREE.Color('#6f6a58'), hi = new THREE.Color(ROCK), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + 0.09 * Math.sin(x * 0.9 + y) * Math.cos(z * 0.8 - y * 0.6);
    p.setXYZ(i, x * k, y, z * k);
    c.copy(low).lerp(hi, Math.min(1, Math.max(0, y / 9)));
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  ctx.clay.push(g);
}

function cottage(ctx: BuildCtx, x: number, y: number, z: number, ry: number, s: number): void {
  P.B(ctx, 2.2 * s, 1.5 * s, 1.8 * s, s > 1.05 ? '#cdbb94' : '#e2d3ae', x, y + 0.75 * s, z, ry);
  P.put(ctx, new THREE.CylinderGeometry(0.01, 1, 1.0 * s, 4, 1), s > 1.0 ? '#a85f48' : SLATE, x, y + 2.0 * s, z, 1.7 * s, 1, 1.35 * s, ry + Math.PI / 4);
  P.B(ctx, 0.35 * s, 0.5 * s, 0.1, '#3a3036', x + Math.sin(ry) * 0.92 * s, y + 0.7 * s, z + Math.cos(ry) * 0.92 * s, ry);
}

export function montSaintMichel(ctx: BuildCtx): void {
  rock(ctx);
  // Village: houses spiralling up the cone, facing outward.
  let n = 0;
  for (let y = 1.2; y < 9; y += 1.9) {
    const r = rockR(y) - 0.7, cnt = Math.round(r * 1.1);
    for (let i = 0; i < cnt; i++) {
      const a = (i / cnt) * Math.PI * 2 + y * 1.3;
      if (Math.sin(a + 0.4) < -0.55) continue; // back side stays rock
      cottage(ctx, Math.cos(a) * r, y - 0.3, Math.sin(a) * r, Math.atan2(Math.cos(a), Math.sin(a)) + (n++ % 3) * 0.08, 0.9 + (n % 3) * 0.12);
    }
  }
  // Ramparts: two tapered stone rings hugging the slope.
  for (const [y0, y1] of [[0.2, 3.2], [4.6, 7.2]] as const) {
    const r0 = rockR(y0) + 0.2, r1 = rockR(y1) + 0.1;
    P.put(ctx, new THREE.CylinderGeometry(r1, r0, y1 - y0, 28, 1, true), '#b3a78d', 0, (y0 + y1) / 2, 0);
    P.put(ctx, new THREE.TorusGeometry(r1, 0.22, 4, 28).rotateX(Math.PI / 2), '#8f8570', 0, y1, 0);
  }
  // Abbey: La Merveille block, nave, transept, tower and gilded spire.
  const T = 11.2;
  P.put(ctx, new THREE.CylinderGeometry(5.6, 7.4, 3.6, 20), '#b3a78d', 0, T - 1.6, 0.2); // bastion under the abbey
  P.B(ctx, 8.5, 5, 6.5, STONE, 0, T + 2.5, 0.8);
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) P.B(ctx, 0.9, 5.4, 0.9, '#b8a98a', s * 4.6, T + 2.7, 3 - i * 2.4); // buttresses
  P.B(ctx, 4.2, 4.2, 12, STONE, 0, T + 7, -1.2);
  P.put(ctx, new THREE.CylinderGeometry(0.01, 1, 2.6, 4, 1), SLATE, 0, T + 10.4, -1.2, 3.2, 1, 8.7, Math.PI / 4);
  P.B(ctx, 11, 3.2, 3.4, STONE, 0, T + 6, -2);
  P.put(ctx, new THREE.CylinderGeometry(0.01, 1, 2.0, 4, 1), SLATE, 0, T + 8.7, -2, 7.8, 1, 2.4, Math.PI / 4);
  P.B(ctx, 2.8, 6, 2.8, STONE, 0, T + 12, -2);
  P.CO(ctx, 1.9, 8.5, SLATE, 0, T + 19.2, -2, 8, Math.PI / 8);
  P.CY(ctx, 0.12, 0.12, 2, '#e8c050', 0, T + 24, -2, 6);
  P.SP(ctx, 0.4, '#f0cc58', 0, T + 25.2, -2, 0.8, 1.3, 0.8);
  ctx.block(0, 0, 14);
}
