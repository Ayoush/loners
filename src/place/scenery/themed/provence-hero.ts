// Pont du Gard: three tiers of honey limestone arches (4 / 7 / 14) over
// a river, built from arched wall slabs.
import type { BuildCtx } from '../kit/theme.ts';
import * as P from './pieces.ts';
import { archWall } from './london-frame.ts';

const L = 38;

function tier(ctx: BuildCtx, n: number, h: number, d: number, y: number, hex: string, rFrac: number): void {
  const pitch = L / n, arches = [];
  for (let i = 0; i < n; i++) arches.push({ cx: -L / 2 + pitch * (i + 0.5), r: pitch * rFrac });
  archWall(ctx, L, h, d, hex, 0, y, 0, arches);
}

export function pontDuGard(ctx: BuildCtx): void {
  tier(ctx, 4, 9.4, 6.4, -0.8, '#d8bb83', 0.36);
  tier(ctx, 7, 6.6, 4.6, 8.6, '#dec38c', 0.34);
  tier(ctx, 14, 3.6, 3.2, 15.2, '#e3c993', 0.3);
  P.B(ctx, L + 0.6, 0.7, 3.5, '#cfb37c', 0, 19.1, 0); // channel slab
  P.B(ctx, L, 0.5, 2.3, '#a9a57c', 0, 19.6, 0); // grassy channel cover
  for (let i = 0; i < 5; i++) { // cutwaters on the upstream face
    const x = -L / 2 + (L / 4) * i;
    P.B(ctx, 1.9, 6, 1.4, '#cdb078', x, 2.2, 3.7);
  }
  ctx.block(0, 0, 20);
}
