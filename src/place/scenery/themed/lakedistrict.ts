// Lake District fells: a lake with rowing boats, fells, dry-stone walls,
// Herdwick sheep, slate cottages, daffodils, a waterfall.
import type { Theme, BuildCtx } from '../kit/theme.ts';
import { lifeBirds, lifeFlags } from '../kit/theme.ts';
import * as P from './pieces.ts';
import { frame } from './london-frame.ts';
import { lakeCottage } from './lakedistrict-hero.ts';

/** Herdwick sheep: dark brown wool, darker face. */
function herdwick(ctx: BuildCtx, x: number, z: number, ry = 0): void {
  const y = ctx.H(x, z);
  const fx = Math.sin(ry), fz = Math.cos(ry);
  for (const [e, f] of [[-1, -1], [-1, 1], [1, -1], [1, 1]] as const) {
    P.CY(ctx, 0.08, 0.09, 0.5, '#3a3230', x + fx * e * 0.2 - fz * f * 0.15, y + 0.25, z + fz * e * 0.2 + fx * f * 0.15, 6);
  }
  P.SP(ctx, 0.5, '#6b5a4a', x, y + 0.75, z, 1, 0.9, 1.3);
  P.SP(ctx, 0.2, '#3a3230', x + fx * 0.6, y + 0.95, z + fz * 0.6);
  ctx.block(x, z, 0.8);
}

export const lakedistrict: Theme = {
  id: 'lakedistrict', seed: 2132,
  hour: 'morning', horizon: 'hills',
  sky: { top: '#4a90d4', horizon: '#e4ecda', sunDir: [-0.4, 0.5, 0.75], cover: 0.4 },
  light: { sun: '#ffedc4', sunIntensity: 2.1, sky: '#c8d8ea', ground: '#5a6a52', hemiIntensity: 0.9, fog: ['#d8e0cc', 85, 330] },
  backdrop: { kind: 'hills', colors: ['#4f7440', '#7a9a60', '#b4c49c'], treeLine: false },
  ground: { base: [0.42, 0.52, 0.3], vary: 0.1, arena: [0.6, 0.58, 0.4], path: [0.64, 0.58, 0.4] },
  terrain: { kind: 'hills', amp: 0.6 },
  water: { kind: 'lake', cx: -14, cz: -46, r: 16, sky: '#b8d8d8', deep: '#2e5b6b' },
  landmarkId: 'lakecottage', landmarkScale: 26,
  ownHero: true,
  hero(ctx: BuildCtx, x: number, z: number, y: number, face: number): void {
    frame(ctx, x, y, z, face, 17, lakeCottage, 1.3);
  },
  build(ctx: BuildCtx): void {
    const { H } = ctx;
    // Rowing boats on the lake.
    P.boat(ctx, -14, -0.2, -46, { len: 3.4, body: '#7a3a2e', kind: 'row', ry: 0.5 });
    P.boat(ctx, -9, -0.2, -42, { len: 3.0, body: '#2f5b6e', kind: 'row', ry: 2.4 });
    P.boat(ctx, -20, -0.2, -50, { len: 3.2, body: '#3d7a57', kind: 'row', ry: 4.0 });
    // Trees and sheep round the cottage, a beck-side willow by the lake.
    for (const [x, z, k] of [[-2, -52, 0], [24, -50, 1], [22, -62, 0], [-4, -62, 1], [26, -40, 0]] as const) {
      if (k) P.pine(ctx, x, H(x, z), z, { s: 1.5, leaf: '#3f6b44' }); else P.maple(ctx, x, H(x, z), z, { s: 1.4, leaf: '#5a8a48' });
    }
    P.willow(ctx, -26, H(-26, -40), -40, { s: 1.5 });
    herdwick(ctx, 14, -46); herdwick(ctx, 18, -44); herdwick(ctx, 4, -46);
    herdwick(ctx, 2, -26);
    // Dry-stone walls running east and west.
    P.wallRun(ctx, 26, H(26, -8), -8, { len: 12, h: 1.1, body: '#8a8a86', cap: '#6a6a68', ry: Math.PI / 2 });
    P.wallRun(ctx, -24, H(-24, 22), 22, { len: 12, h: 1.1, body: '#8a8a86', cap: '#6a6a68', ry: 0.3 });
    // Slate cottages east and south.
    P.house(ctx, 26, H(26, 12), 12, { wall: '#b8b0a0', roof: '#4a5a66', roofKind: 'gable', w: 4.5, trim: '#3a3a3c' });
    P.house(ctx, -8, H(-8, 30), 30, { wall: '#a8a094', roof: '#42525e', roofKind: 'hip', w: 5, trim: '#3a3a3c' });
    herdwick(ctx, 18, 22);
    herdwick(ctx, -18, 28);
    // Daffodil clumps by the walls and cottages.
    for (const [x, z] of [[20, 6], [-16, 18], [4, 26], [-28, 2], [28, 20], [-4, -24]] as const) {
      const y = H(x, z);
      P.CY(ctx, 0.04, 0.05, 0.5, '#3a7a35', x, y + 0.25, z, 5);
      P.SP(ctx, 0.14, '#f2d23c', x, y + 0.55, z);
      P.SP(ctx, 0.07, '#e8803a', x, y + 0.62, z + 0.1);
    }
    lifeBirds(ctx.scope, [
      { x: -24, y: 12, z: -8, r: 10, sp: 0.3 }, { x: 10, y: 16, z: 16, r: 16, sp: 0.24 },
    ], '#4a5a62');
    lifeFlags(ctx.scope, H, [{ x: 22, z: 4, hex: '#f2d23c' }, { x: -14, z: 26, hex: '#3d7a57' }]);
  },
  dress: {
    palette: { leaf: ['#3a6b3a', '#5d9a4e'], trunk: '#5c4a36', bush: ['#3a6b3a', '#5d9a4e'], flowers: ['#f2d23c', '#f2f2f2', '#e87a9a'], grass: [['#4a7a35', '#8fce62'], ['#3a6b30', '#7cc45e']], rock: '#8a8a86', critter: '#f2d23c' },
    recipe: { form: 'round', treeScale: [1.0, 1.4], props: ['boulder', 'fern', 'bloom'], critters: 'birds', density: 1.0 },
  },
  grass: { colors: [['#4a7a35', '#8fce62'], ['#3a6b30', '#7cc45e']], count: 2600 },
};
