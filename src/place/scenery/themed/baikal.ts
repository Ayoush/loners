// Baikal deep lake: vast blue water, marble rock, larch,
// log cabins, ribbon poles, taiga, seals.
import type { Theme, BuildCtx } from '../kit/theme.ts';
import { lifeBirds } from '../kit/theme.ts';
import * as P from './pieces.ts';
import * as S from './masada-shapes.ts';

export const baikal: Theme = {
  id: 'baikal', seed: 2124,
  stories: [[5, -26], [-27, 13], [25, 18]],
  hour: 'noon',
  sky: { top: '#2f7fd4', horizon: '#e8f0f0', sunDir: [-0.45, 0.48, 0.72], cover: 0.3 },
  light: { sun: '#fff2d8', sunIntensity: 2.2, sky: '#cfe0f5', ground: '#5f6b55', hemiIntensity: 0.85, fog: ['#dce2dc', 90, 340] },
  backdrop: { kind: 'hills', colors: ['#5a6b72', '#8a9aa2', '#d8dee2'], treeLine: false },
  ground: { base: [0.4, 0.46, 0.3], vary: 0.12, arena: [0.66, 0.55, 0.4], path: [0.6, 0.5, 0.34] },
  terrain: { kind: 'hills', amp: 0.8 },
  water: { kind: 'lake', cx: -12, cz: -54, r: 22, sky: '#7ab8d8', deep: '#123a5a' },
  landmarkId: 'shamanrock', ownHero: true, landmarkScale: 20,
  // Shaman Rock: a granite crag with two peaks, orange lichen and prayer-ribbon poles.
  hero(ctx: BuildCtx, x: number, z: number, y: number, face: number): void {
    const f = S.frame(x, z, y, face);
    S.ball(ctx, f, -4, 0, 5, 9, '#9a9a94', 1.1, 1.5, 0.95);
    S.ball(ctx, f, 7, 2, 3, 6.5, '#a8a8a0', 1, 1.4, 0.9);
    S.ball(ctx, f, -9, 1, 1, 5, '#8c8c88', 1.2, 0.9, 1);
    S.ball(ctx, f, -4, 3, 11, 5, '#b4b4ac', 1.1, 1.1, 0.9);
    S.ball(ctx, f, 12, 4, 1, 4, '#908f8a');
    S.talus(ctx, x, y - 0.3, z, 14, 8, '#85857f', 14, 1.5);
    for (const [lx, hex] of [[-9, '#c8443a'], [-3, '#2f6b9a'], [4, '#e8a13c'], [10, '#f2f2f2']] as const) { // ribbon poles
      const [px, pz] = S.wxz(f, lx, 11);
      P.penjor(ctx, px, y, pz, { h: 5.5, hex });
    }
    ctx.block(x, z, 14);
  },
  build(ctx: BuildCtx): void {
    const { H } = ctx;
    // Log cabins with snow-dusted roofs.
    P.house(ctx, -28, H(-28, 8), 8, { wall: '#6b4a30', roof: '#e8ecf0', roofKind: 'gable', trim: '#e8a13c', w: 4.5 });
    P.house(ctx, 28, H(28, 10), 10, { wall: '#7a5a3a', roof: '#e8ecf0', roofKind: 'gable', trim: '#e8a13c', w: 4.5 });
    P.house(ctx, 8, H(8, 30), 30, { wall: '#6b4a30', roof: '#d8dee2', roofKind: 'hip', w: 4 });
    // Larch taiga.
    for (const [x, z] of [[-20, -14], [-32, -2], [22, -16], [32, 0], [-10, 26], [18, 28], [-34, 22]] as const) {
      P.pine(ctx, x, H(x, z), z, { s: 1.15, leaf: '#5a8a4a' });
    }
    // Ribbon poles, ice-fishing holes, seals on the shore.
    for (const [x, z, hex] of [[-16, 20, '#c8443a'], [16, 22, '#2f6b8a'], [-24, 18, '#e8a13c']] as const) {
      P.penjor(ctx, x, H(x, z), z, { h: 4.5, hex });
    }
    P.seal(ctx, -14, H(-14, -31), -31, { ry: 0.7 });
    P.seal(ctx, -4, H(-4, -33), -33, { ry: 2.4 });
    P.boat(ctx, -14, -0.35, -44, { len: 3.4, body: '#5a3a22', kind: 'row', ry: 0.6 });
    P.fence(ctx, -28, H(-28, 12), 12, { len: 8, ry: 0.3 });
    lifeBirds(ctx.scope, [{ x: 0, y: 18, z: -30, r: 18, sp: 0.24 }], '#2e3a44');
  },
  dress: {
    palette: { leaf: ['#2f5b3a', '#4a7a4a'], trunk: '#5a4230', bush: ['#2f5b3a', '#4a7a4a'], flowers: ['#f2f2f2', '#8a6ad8', '#e87a9a'], grass: [['#3a6b35', '#6aaa4f'], ['#2f5b3a', '#5a8a4a']], rock: '#8a8a86', critter: '#ffffff' },
    recipe: { form: 'tall', treeScale: [1.0, 1.5], props: ['mushroom', 'woodpile', 'lupin'], critters: 'butterflies', density: 1.0 },
  },
  grass: { colors: [['#3a6b35', '#6aaa4f'], ['#2f5b3a', '#5a8a4a']], count: 2400 },
};
