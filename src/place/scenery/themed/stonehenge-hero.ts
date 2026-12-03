// Stonehenge: sarsen ring with lintels, inner trilithon horseshoe, a few
// fallen stones, the heel stone, and a low grassy bank around it.
import * as THREE from 'three';
import type { BuildCtx } from '../kit/theme.ts';
import * as P from './pieces.ts';

const ROCK = ['#a29c90', '#948e84', '#aaa59a', '#8f8a80'], LICHEN = '#8c9672';

function stone(ctx: BuildCtx, w: number, h: number, d: number, x: number, z: number, ry: number, tilt = 0, sink = 0.3): void {
  const g = new THREE.BoxGeometry(w, h, d, 2, 3, 2);
  const p = g.attributes.position as THREE.BufferAttribute; // chip the corners so it reads as rough rock
  for (let i = 0; i < p.count; i++) {
    const k = 1 + 0.07 * Math.sin(p.getX(i) * 3.1 + p.getY(i) * 2.3 + x) + 0.05 * Math.cos(p.getZ(i) * 4 + p.getY(i));
    p.setXYZ(i, p.getX(i) * k, p.getY(i), p.getZ(i) * k);
  }
  g.computeVertexNormals();
  const hex = ROCK[Math.floor(Math.abs(x * 7 + z * 3)) % ROCK.length]!;
  P.put(ctx, g, hex, x, h / 2 - sink, z, 1, 1, 1, ry, 0, tilt);
  P.B(ctx, w * 0.8, 0.22, d * 0.8, LICHEN, x, h - sink + 0.05, z, ry); // mossy cap
}

export function stoneCircle(ctx: BuildCtx): void {
  const N = 17, R = 9.5;
  const ang = (i: number): number => (i / N) * Math.PI * 2;
  for (let i = 0; i < N; i++) {
    if (i === 12 || i === 5) continue; // fallen / missing
    const a = ang(i);
    stone(ctx, 2.0, 4.6 + 0.35 * Math.sin(i * 2.7), 1.15, Math.cos(a) * R, Math.sin(a) * R, -a + Math.PI / 2, 0.03 * Math.sin(i * 5));
  }
  for (let i = 0; i < N; i++) { // lintels where two neighbours stand
    const j = (i + 1) % N;
    if ([12, 5, 11, 4].includes(i) || [12, 5].includes(j)) continue;
    const a = ang(i) + Math.PI / N;
    P.B(ctx, 3.9, 0.85, 1.25, '#b0aba0', Math.cos(a) * R, 4.9, Math.sin(a) * R, -a + Math.PI / 2);
  }
  stone(ctx, 2.0, 1.0, 4.4, Math.cos(ang(12)) * R + 1, Math.sin(ang(12)) * R + 0.8, 0.6, 0, 0); // fallen sarsen
  // Inner trilithons.
  for (let k = 0; k < 5; k++) {
    const a = Math.PI * 0.55 + (k / 4) * Math.PI * 1.2 + 0.2;
    const c = Math.cos(a) * 4.2, s = Math.sin(a) * 4.2, tx = -Math.sin(a), tz = Math.cos(a), hgt = 5.2 + (k === 2 ? 1.2 : 0);
    stone(ctx, 1.7, hgt, 1.2, c + tx * 1.3, s + tz * 1.3, -a);
    stone(ctx, 1.7, hgt, 1.2, c - tx * 1.3, s - tz * 1.3, -a);
    P.B(ctx, 4.4, 0.9, 1.3, '#b0aba0', c, hgt + 0.3, s, -a);
  }
  // Heel stone and scattered bluestones.
  stone(ctx, 1.6, 3.4, 1.3, 17.5, -4, 0.5, 0.08);
  for (let i = 0; i < 9; i++) stone(ctx, 0.8, 1.5 + (i % 3) * 0.3, 0.7, Math.cos(i * 0.7) * 6.2, Math.sin(i * 0.7) * 6.2, i, 0, 0.1);
  // Grassy bank that ties the circle into the down.
  const g = new THREE.TorusGeometry(15.5, 1.1, 6, 40);
  g.rotateX(Math.PI / 2);
  P.put(ctx, g, '#76a059', 0, -0.2, 0, 1, 0.45, 1);
  ctx.block(0, 0, 16);
}
