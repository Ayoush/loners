// Tower Bridge: twin stone towers with blue pyramid caps, a high walkway,
// blue suspension chains and a road deck that ramps down to both banks.
// Local y = 0 is the lake bed; the water surface sits about 1 m above it.
import type { BuildCtx } from '../kit/theme.ts';
import * as P from './pieces.ts';
import { strut } from './london-frame.ts';

const STONE = '#e2d6bb', BAND = '#b9ad94', BLUE = '#3d6db0', SLATE = '#4d6a88', DARK = '#2e3440', ROAD = '#6a6a70';

export function towerBridge(ctx: BuildCtx): void {
  for (const s of [-1, 1]) {
    const x = s * 7.2;
    P.B(ctx, 6.2, 5, 6.2, '#b8ab90', x, 1.5, 0); // pier, mostly under water
    P.B(ctx, 4.8, 14, 4.8, STONE, x, 10.5, 0);
    for (const y of [6, 11, 15.5]) P.B(ctx, 5.1, 0.4, 5.1, BAND, x, y, 0);
    for (const z of [-1, 1]) for (const wy of [8.5, 12.8]) {
      P.B(ctx, 0.7, 1.5, 0.14, DARK, x - 1.2, wy, z * 2.45);
      P.B(ctx, 0.7, 1.5, 0.14, DARK, x + 1.2, wy, z * 2.45);
    }
    P.B(ctx, 5.4, 0.5, 5.4, STONE, x, 17.7, 0);
    for (const a of [-1, 1]) for (const b of [-1, 1]) {
      P.CY(ctx, 0.55, 0.6, 3, STONE, x + a * 2.1, 19.3, b * 2.1, 8);
      P.CO(ctx, 0.75, 2.2, SLATE, x + a * 2.1, 21.9, b * 2.1, 8);
    }
    P.CO(ctx, 3.6, 6.5, SLATE, x, 21, 0, 4, Math.PI / 4);
    P.B(ctx, 1.7, 1.7, 0.16, '#f5f0e0', x, 15.2, 2.45); // clock face
  }
  // High walkway and road deck.
  P.B(ctx, 9.6, 1.1, 2.6, BLUE, 0, 14, 0);
  P.B(ctx, 9.6, 0.25, 3, '#e8e2d0', 0, 14.8, 0);
  P.B(ctx, 15.2, 0.7, 4, ROAD, 0, 5, 0);
  for (const s of [-1, 1]) {
    P.B(ctx, 15.2, 0.8, 0.25, BLUE, 0, 5.7, s * 1.9);
    // Ramps down to the banks (water edge about x = +-14).
    strut(ctx, [s * 14.6, 4.8, 0], [s * 24, 1.7, 0], 0.7, ROAD, 4);
    for (const z of [-1, 1]) {
      strut(ctx, [s * 14.6, 5.6, z * 1.9], [s * 24, 2.5, z * 1.9], 0.25, BLUE);
      strut(ctx, [s * 9.5, 14, z * 1.2], [s * 14.6, 6, z * 1.2], 0.3, BLUE); // chain
      strut(ctx, [s * 14.6, 6, z * 1.2], [s * 24, 2.7, z * 1.2], 0.3, BLUE);
      for (const hx of [11, 13.5]) strut(ctx, [s * hx, 5.4, z * 1.2], [s * hx, 5.4 + (14 - 5.4) * (1 - (hx - 9.5) / 5.1) * 0.8 + 0.4, z * 1.2], 0.12, BLUE);
    }
    P.B(ctx, 3, 3, 4.6, '#b8ab90', s * 25, 0.8, 0); // bank abutment
  }
  ctx.block(0, 0, 10);
}
