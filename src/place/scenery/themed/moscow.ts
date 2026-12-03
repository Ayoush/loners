// Moscow old courtyard: coloured onion domes, lilac, lime trees,
// tram, benches, swings, samovar stall.
import type { Theme, BuildCtx } from '../kit/theme.ts';
import { lifeBirds, lifeFlags } from '../kit/theme.ts';
import * as P from './pieces.ts';
import * as S from './masada-shapes.ts';

export const moscow: Theme = {
  id: 'moscow', seed: 2123,
  hour: 'morning',
  sky: { top: '#4a8fd4', horizon: '#f2dcc0', sunDir: [0.45, 0.42, 0.76], cover: 0.4 },
  light: { sun: '#ffedc4', sunIntensity: 2.0, sky: '#c4d4e8', ground: '#6a7a55', hemiIntensity: 0.9, fog: ['#e0d8c4', 80, 320] },
  backdrop: { kind: 'plain', colors: ['#6a8a6a', '#8aa088', '#c8c4b4'], treeLine: false },
  ground: { base: [0.44, 0.5, 0.32], vary: 0.1, arena: [0.7, 0.6, 0.44], path: [0.62, 0.54, 0.38] },
  terrain: { kind: 'flat', amp: 0.4 },
  landmarkId: 'stbasil', ownHero: true, landmarkScale: 22,
  // St Basil's: red-brick chapels with striped onion domes around a tall tent tower.
  hero(ctx: BuildCtx, x: number, z: number, y: number, face: number): void {
    const f = S.frame(x, z, y, face);
    S.blk(ctx, f, 0, 0, -0.5, 24, 7.5, 18, '#c0503c');
    S.blk(ctx, f, 0, 0, 7, 25, 0.6, 19, '#f2ead8');
    for (let i = -5; i <= 5; i++) S.blk(ctx, f, i * 2.2, 9.05, 1.5, 0.7, 4, 0.2, '#f2ead8'); // white pilasters
    S.cyl(ctx, f, 0, 0, 7.5, 3.8, 4.4, 10, '#c0503c', 12);
    S.cone(ctx, f, 0, 0, 17.5, 3.8, 9, '#3d8a5a', 12);
    S.onion(ctx, f, 0, 0, 25, 1.1, '#e8b53c');
    const cols = ['#e8b53c', '#3d8a5a', '#2f6b9a', '#c8443a', '#f2e6c8', '#8a5ab8', '#3d8a5a', '#e8b53c'];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.4, lx = Math.cos(a) * 9.5, lz = Math.sin(a) * 6.8;
      S.cyl(ctx, f, lx, lz, 6.8, 1.9, 2.1, 5, i % 2 ? '#f2ead8' : '#d8664a', 10);
      S.onion(ctx, f, lx, lz, 11.6, 2.1, cols[i]!);
    }
    S.blk(ctx, f, 0, -12, -0.5, 46, 7.5, 2.4, '#a8453a'); // Kremlin wall behind
    for (let i = -10; i <= 10; i++) S.blk(ctx, f, i * 2.2, -12, 7, 1.2, 1.2, 2.4, '#a8453a');
    ctx.block(x, z, 22);
  },
  build(ctx: BuildCtx): void {
    const { H } = ctx;
    // Courtyard houses with lilac and lime trees.
    P.house(ctx, -28, H(-28, 6), 6, { wall: '#e8d5ae', roof: '#5a7a4a', roofKind: 'hip', trim: '#6b4423', w: 6 });
    P.house(ctx, 28, H(28, 8), 8, { wall: '#d9c39a', roof: '#4a5a6a', roofKind: 'hip', trim: '#6b4423', w: 6 });
    for (const [x, z] of [[-18, -16], [16, -18], [-10, 24], [12, 26]] as const) {
      P.blossom(ctx, x, H(x, z), z, { s: 1.1, petal: '#b89ad8' });
    }
    for (const [x, z] of [[-24, -6], [24, -4], [0, 32]] as const) P.fig(ctx, x, H(x, z), z, { s: 1.05 });
    // Tram rolling past the north edge.
    {
      const x = 0, z = -34, y = H(x, z);
      P.B(ctx, 8, 2.2, 2.4, '#2f6b8a', x, y + 1.6, z, 0.05);
      P.B(ctx, 8.2, 0.5, 2.5, '#e8a13c', x, y + 2.85, z, 0.05);
      for (let i = -3; i <= 3; i++) P.B(ctx, 0.9, 0.8, 0.1, '#cfe4f2', x + i * 1.05, y + 1.7, z + 1.22, 0.05);
      for (const e of [-2.5, 2.5]) P.CY(ctx, 0.4, 0.4, 0.3, '#2e2a26', x + e, y + 0.4, z, 8);
      ctx.block(x, z, 4.5);
    }
    // Benches, swings, samovar stall.
    for (const [x, z, ry] of [[-14, 14, 0.4], [14, 16, 2.6]] as const) {
      const y = H(x, z);
      P.B(ctx, 1.8, 0.1, 0.5, '#6b4423', x, y + 0.55, z, ry);
      for (const e of [-0.7, 0.7]) P.B(ctx, 0.12, 0.55, 0.5, '#4a2d15', x + Math.cos(ry) * e, y + 0.28, z - Math.sin(ry) * e, ry);
      ctx.block(x, z, 1.0);
    }
    P.stall(ctx, -8, H(-8, 20), 20, { cloth: '#c8443a', cloth2: '#f5efe0' });
    P.CY(ctx, 0.35, 0.45, 0.6, '#e8a13c', 10, H(10, 20) + 0.9, 20, 8);
    P.cat(ctx, 20, H(20, -14), -14, { hex: '#8a8a92' });
    lifeBirds(ctx.scope, [{ x: 0, y: 16, z: 0, r: 20, sp: 0.22 }], '#4a4a52');
    lifeFlags(ctx.scope, H, [{ x: -26, z: 10, hex: '#c8443a' }]);
  },
  dress: {
    palette: { leaf: ['#3a7a3f', '#6cab55'], trunk: '#e3ddd0', bush: ['#3a7a3f', '#6cab55'], flowers: ['#8a6ad8', '#f2f2f2', '#e87a9a'], grass: [['#3a7a3f', '#6cab55'], ['#4a8a4a', '#7cbf6a']], rock: '#8a8a86', critter: '#f2f2f2' },
    recipe: { form: 'tall', treeScale: [1.0, 1.5], props: ['mushroom', 'woodpile', 'lupin'], critters: 'butterflies', density: 1.0 },
  },
  grass: { colors: [['#3a7a3f', '#6cab55'], ['#4a8a4a', '#7cbf6a']], count: 2600 },
};
