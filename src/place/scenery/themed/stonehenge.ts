// Stonehenge downs: chalk grass, a stone circle, sheep, hedgerows,
// thatched cottages, burial mounds, skylarks.
import type { Theme, BuildCtx } from '../kit/theme.ts';
import { lifeBirds, lifeFlags, lifeSmoke } from '../kit/theme.ts';
import * as P from './pieces.ts';
import { frame } from './london-frame.ts';
import { stoneCircle } from './stonehenge-hero.ts';

/** Chunky clay sheep: wool blob, dark face and legs. */
function sheep(ctx: BuildCtx, x: number, z: number, wool = '#f2f0e6', ry = 0): void {
  const y = ctx.H(x, z);
  const fx = Math.sin(ry), fz = Math.cos(ry);
  for (const [e, f] of [[-1, -1], [-1, 1], [1, -1], [1, 1]] as const) {
    P.CY(ctx, 0.08, 0.09, 0.5, '#4a3a30', x + fx * e * 0.2 - fz * f * 0.15, y + 0.25, z + fz * e * 0.2 + fx * f * 0.15, 6);
  }
  P.SP(ctx, 0.5, wool, x, y + 0.75, z, 1, 0.9, 1.3);
  P.SP(ctx, 0.2, '#4a3a30', x + fx * 0.6, y + 0.95, z + fz * 0.6);
  ctx.block(x, z, 0.8);
}

export const stonehenge: Theme = {
  id: 'stonehenge', seed: 2131,
  hour: 'noon', horizon: 'hills',
  sky: { top: '#3f8fd4', horizon: '#e8f0d8', sunDir: [0.35, 0.6, 0.7], cover: 0.35 },
  light: { sun: '#fff4d8', sunIntensity: 2.3, sky: '#cfe0f2', ground: '#7a8a5a', hemiIntensity: 0.85, fog: ['#dfe4c8', 90, 340] },
  backdrop: { kind: 'hills', colors: ['#5a7a48', '#7a9a5e', '#b8c49a'], treeLine: false },
  ground: { base: [0.45, 0.55, 0.3], vary: 0.1, arena: [0.62, 0.6, 0.4], path: [0.66, 0.6, 0.42] },
  terrain: { kind: 'flat', amp: 0.7 },
  landmarkId: 'stonehenge', landmarkScale: 22,
  ownHero: true,
  hero(ctx: BuildCtx, x: number, z: number, y: number, face: number): void {
    frame(ctx, x, y, z, face, 16, stoneCircle);
  },
  build(ctx: BuildCtx): void {
    const { H } = ctx;
    // North: thatched cottage with a hedgerow and sheep.
    P.house(ctx, -8, H(-8, -30), -30, { wall: '#e8d5ae', roof: '#c9a06a', roofKind: 'thatch', trim: '#6b4423', w: 4.5 });
    for (let i = 0; i < 6; i++) {
      const x = -20 + i * 3.2, z = -25 + (i % 2) * 1.2;
      P.SP(ctx, 0.8, i % 2 ? '#3a7a3f' : '#4a8a45', x, H(x, z) + 0.5, z, 1.3, 0.8, 1);
    }
    ctx.block(-11, -25, 9);
    sheep(ctx, -18, -18);
    sheep(ctx, 6, -28);
    // East: cottage plus a grassy burial mound.
    P.house(ctx, 28, H(28, 6), 6, { wall: '#e0cda6', roof: '#b8905a', roofKind: 'thatch', trim: '#6b4423', w: 4 });
    P.SP(ctx, 3.2, '#5a8a48', 30, H(30, -8) + 0.2, -8, 1, 0.45, 1);
    ctx.block(30, -8, 3.4);
    sheep(ctx, 22, -12);
    // South: hay, cart and sheep by the lane.
    P.hay(ctx, -4, H(-4, 28), 28, { s: 1.1 });
    P.cart(ctx, 10, H(10, 26), 26, { load: '#c9a06a' });
    sheep(ctx, 20, 24);
    // West: cottage with a smoking chimney under the skylarks.
    P.house(ctx, -28, H(-28, 6), 6, { wall: '#e8d5ae', roof: '#c9a06a', roofKind: 'thatch', trim: '#6b4423', w: 4 });
    lifeSmoke(ctx.scope, -28, H(-28, 6) + 3.4, 6);
    sheep(ctx, -22, 16);
    lifeBirds(ctx.scope, [
      { x: -14, y: 17, z: -8, r: 12, sp: 0.35 }, { x: 14, y: 19, z: 10, r: 14, sp: 0.3 },
    ], '#5a5a62');
    lifeFlags(ctx.scope, H, [{ x: -12, z: 24, hex: '#c8443a' }, { x: 14, z: -22, hex: '#e8a13c' }]);
  },
  dress: {
    palette: { leaf: ['#3a7a3f', '#5d9a4e'], trunk: '#5c4530', bush: ['#3a7a3f', '#5d9a4e'], flowers: ['#f2f2f2', '#e8a13c', '#c86a8a'], grass: [['#4a7a35', '#8fce62'], ['#5a8a42', '#9ad86a']], rock: '#a8a49a', critter: '#f2f2f2' },
    recipe: { form: 'round', treeScale: [1.0, 1.4], props: ['hay', 'hedge', 'bloom'], critters: 'butterflies', density: 1.0 },
  },
  grass: { colors: [['#4a7a35', '#8fce62'], ['#5a8a42', '#9ad86a']], count: 2600 },
};
