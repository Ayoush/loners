// Lake District cottage farm: whitewashed slate-roofed house, stone barn,
// tall chimney stacks, porch and a dry-stone garden wall with a gate.
import type { BuildCtx } from '../kit/theme.ts';
import * as P from './pieces.ts';
import { gable } from './london-frame.ts';

const WHITE = '#ece5d2', STONE = '#9b968a', STONE_D = '#7f7b72', SLATE = '#4c5764', DARK = '#2f3338';

function win(ctx: BuildCtx, x: number, y: number, z: number, w = 0.9, h = 1.1): void {
  P.B(ctx, w + 0.25, h + 0.25, 0.12, STONE, x, y, z);
  P.B(ctx, w, h, 0.16, '#3c4650', x, y, z + 0.02);
  P.B(ctx, 0.08, h, 0.18, WHITE, x, y, z + 0.03);
}

function chimney(ctx: BuildCtx, x: number, y: number, z: number): void {
  P.B(ctx, 1.0, 3, 1.0, STONE, x, y + 1.5, z);
  P.B(ctx, 1.3, 0.3, 1.3, STONE_D, x, y + 3.1, z);
  P.CY(ctx, 0.28, 0.32, 0.7, '#a8643c', x - 0.25, y + 3.6, z, 8);
  P.CY(ctx, 0.28, 0.32, 0.7, '#a8643c', x + 0.25, y + 3.6, z, 8);
}

export function lakeCottage(ctx: BuildCtx): void {
  // Main house.
  P.B(ctx, 11, 0.5, 6.4, STONE_D, 0, 0.2, 0);
  P.B(ctx, 10.6, 4.4, 6, WHITE, 0, 2.6, 0);
  gable(ctx, 10.6, 6, 3.4, SLATE, 0, 4.8, 0, 0.5);
  chimney(ctx, -4, 4.4, 0); chimney(ctx, 3.8, 4.4, 0);
  for (const x of [-3.4, -1, 3.2]) { win(ctx, x, 3.6, 3.05); win(ctx, x, 1.7, 3.05, 0.9, 1.0); }
  // Porch.
  P.B(ctx, 2.6, 2.8, 1.8, STONE, 1.1, 1.5, 3.9);
  gable(ctx, 2.6, 1.8, 1.0, SLATE, 1.1, 2.9, 3.9, 0.3, Math.PI / 2 * 0);
  P.B(ctx, 1.0, 2.0, 0.12, '#4a6a58', 1.1, 1.1, 4.82);
  // Barn wing in rough stone.
  P.B(ctx, 7.6, 3.4, 5.2, STONE, 9.2, 1.9, -0.4);
  gable(ctx, 7.6, 5.2, 2.6, SLATE, 9.2, 3.6, -0.4, 0.4);
  P.B(ctx, 2.2, 2.2, 0.14, '#5a4636', 9.2, 1.4, 2.25);
  win(ctx, 12, 2.4, 2.2, 0.5, 0.8);
  // Dry-stone garden wall with a gate gap.
  for (const [x0, len] of [[-12, 12], [3.5, 9]] as const) {
    P.B(ctx, len, 1.1, 0.7, STONE, x0 + len / 2 - 0.5, 0.45, 8.4);
    P.B(ctx, len, 0.25, 0.9, STONE_D, x0 + len / 2 - 0.5, 1.1, 8.4);
  }
  for (const x of [-0.6, 3.1]) P.B(ctx, 0.6, 1.8, 0.6, STONE_D, x, 0.8, 8.4);
  // Garden: low flower beds and a stone bench.
  for (let i = 0; i < 5; i++) P.SP(ctx, 0.5, ['#e86a8a', '#f2d23c', '#fff', '#8a6ad8', '#e8a13c'][i]!, -9 + i * 1.5, 0.45, 6.3, 1, 0.7, 1);
  ctx.block(0, 0, 14);
}
