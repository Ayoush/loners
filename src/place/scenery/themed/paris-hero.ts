// Eiffel Tower: four curved lattice legs, two platforms, cabin and spire.
import * as THREE from 'three';
import type { BuildCtx } from '../kit/theme.ts';
import * as P from './pieces.ts';
import { strut } from './london-frame.ts';

const IRON = '#8d6b52', IRON_L = '#a98a6c', DECK = '#6e5644';
// [height, corner offset] of the leg profile: wide splayed foot, slim top.
const PROF: [number, number][] = [[0, 7.2], [3.5, 5.6], [8, 3.9], [12.5, 2.8], [18, 1.6], [23, 0.7]];

export function eiffel(ctx: BuildCtx): void {
  const sg = [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const;
  for (let i = 0; i < PROF.length - 1; i++) {
    const [y0, c0] = PROF[i]!, [y1, c1] = PROF[i + 1]!;
    const t = 1.3 - i * 0.2;
    for (const [sx, sz] of sg) strut(ctx, [sx * c0, y0, sz * c0], [sx * c1, y1, sz * c1], t, IRON);
    // Lattice: X-bracing and a girder on each of the four faces.
    for (let f = 0; f < 4; f++) {
      const [ax, az] = sg[f]!, [bx, bz] = sg[(f + 1) % 4]!;
      const A = (c: number, y: number): [number, number, number] => [ax * c, y, az * c];
      const Bp = (c: number, y: number): [number, number, number] => [bx * c, y, bz * c];
      strut(ctx, A(c0, y0), Bp(c1, y1), 0.22, IRON_L);
      strut(ctx, Bp(c0, y0), A(c1, y1), 0.22, IRON_L);
      strut(ctx, A(c1, y1), Bp(c1, y1), 0.4, IRON);
    }
  }
  // Great arches between the feet.
  for (let f = 0; f < 4; f++) {
    const g = new THREE.TorusGeometry(4.6, 0.38, 6, 18, Math.PI);
    g.rotateY(f * Math.PI / 2);
    const off = 6.1;
    P.put(ctx, g, IRON, f % 2 ? (f === 1 ? off : -off) : 0, 0.2, f % 2 ? 0 : (f === 0 ? off : -off));
  }
  // Platforms, cabin, spire.
  P.B(ctx, 12.2, 0.7, 12.2, DECK, 0, 3.5, 0);
  P.B(ctx, 12.6, 0.25, 12.6, IRON_L, 0, 3.95, 0);
  P.B(ctx, 8.2, 0.6, 8.2, DECK, 0, 12.5, 0);
  P.B(ctx, 8.6, 0.22, 8.6, IRON_L, 0, 12.9, 0);
  P.B(ctx, 3.2, 3.2, 3.2, IRON, 0, 20.6, 0);
  P.B(ctx, 3.8, 0.4, 3.8, IRON_L, 0, 22.4, 0);
  P.CO(ctx, 0.55, 9, IRON, 0, 27, 0, 8);
  P.SP(ctx, 0.22, '#f5e2a0', 0, 31.6, 0);
  ctx.block(0, 0, 8);
}
