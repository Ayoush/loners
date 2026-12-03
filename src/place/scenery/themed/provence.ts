// Provence lavender village: lavender rows, olives and plane trees,
// stone mas houses, a Roman aqueduct, sunflowers, a boules court.
import type { Theme, BuildCtx } from '../kit/theme.ts';
import { lifeBirds, lifeFlags } from '../kit/theme.ts';
import * as P from './pieces.ts';
import { frame } from './london-frame.ts';
import { pontDuGard } from './provence-hero.ts';

export const provence: Theme = {
  id: 'provence', seed: 2134,
  hour: 'noon', horizon: 'hills',
  sky: { top: '#3f8fd4', horizon: '#f2e4c0', sunDir: [0.4, 0.62, 0.68], cover: 0.3 },
  light: { sun: '#fff4d8', sunIntensity: 2.4, sky: '#d4e0f2', ground: '#8a7a55', hemiIntensity: 0.85, fog: ['#e4d8b8', 90, 340] },
  backdrop: { kind: 'hills', colors: ['#6a7a52', '#9aa06a', '#c8c49a'], treeLine: false },
  ground: { base: [0.5, 0.52, 0.28], vary: 0.1, arena: [0.68, 0.58, 0.4], path: [0.7, 0.6, 0.42] },
  accents: { bloom: ['#7a5ac8', '#e8a13c', '#c8443a'], cloth: ['#c8443a', '#f2f2f2'] },
  terrain: { kind: 'flat', amp: 0.5 },
  water: { kind: 'lake', cx: 9.5, cz: -57.2, r: 16, rimFirst: true, sky: '#a8d0d8', deep: '#3f8a9a' },
  landmarkId: 'pontdugard', landmarkScale: 26,
  ownHero: true,
  hero(ctx: BuildCtx, x: number, z: number, y: number, face: number): void {
    frame(ctx, x, y, z, face, 20, pontDuGard);
  },
  build(ctx: BuildCtx): void {
    const { H } = ctx;
    // Lavender rows, west and east.
    for (const [cx, cz] of [[-27, -8], [25, -14], [-34, -24], [34, -30], [-12, 34]] as const) {
      for (let i = 0; i < 5; i++) for (let j = 0; j < 9; j++) {
        const px = cx + (i - 2) * 1.5, pz = cz + (j - 4) * 1.3;
        P.SP(ctx, 0.45, (i + j) % 2 ? '#7a5ac8' : '#8a6ad8', px, H(px, pz) + 0.35, pz, 1, 0.8, 1);
      }
      ctx.block(cx, cz, 6);
    }
    // Olive grove to the south.
    for (const [x, z] of [[-12, 28], [-4, 30], [4, 28], [12, 30], [0, 26]] as const) {
      const y = H(x, z);
      P.CY(ctx, 0.16, 0.24, 1.6, '#6b5a48', x, y + 0.75, z, 7);
      P.SP(ctx, 1.0, '#7a9a5a', x, y + 2.1, z, 1.25, 0.75, 1.25);
      P.SP(ctx, 0.6, '#8aaa62', x + 0.7, y + 1.7, z + 0.3, 1.2, 0.7, 1.2);
      ctx.block(x, z, 0.6);
    }
    // Stone mas houses north and west.
    P.house(ctx, -6, H(-6, -32), -32, { wall: '#d8b988', roof: '#a8583a', roofKind: 'gable', trim: '#6b5a48', w: 5.5 });
    P.house(ctx, -30, H(-30, 10), 10, { wall: '#cba877', roof: '#98603a', roofKind: 'gable', trim: '#6b5a48', w: 4.5 });
    // Plane trees shading the lane.
    P.maple(ctx, 14, H(14, 6), 6, { s: 1.3, leaf: '#5a8a48' });
    P.maple(ctx, -16, H(-16, -20), -20, { s: 1.2, leaf: '#5a8a48' });
    // Olives and lavender flanking the walk to the aqueduct.
    for (const [x, z] of [[-10, -24], [12, -24]] as const) {
      const y = H(x, z);
      P.CY(ctx, 0.16, 0.24, 1.6, '#6b5a48', x, y + 0.75, z, 7);
      P.SP(ctx, 1.0, '#7a9a5a', x, y + 2.1, z, 1.25, 0.75, 1.25);
      ctx.block(x, z, 0.6);
    }
    for (let i = 0; i < 2; i++) for (let j = 0; j < 4; j++) {
      const px = 18 + (i - 0.5) * 1.7, pz = -24 + (j - 1.5) * 1.5;
      P.SP(ctx, 0.45, (i + j) % 2 ? '#7a5ac8' : '#8a6ad8', px, H(px, pz) + 0.35, pz, 1, 0.8, 1);
    }
    ctx.block(18, -24, 3.5);
    // Sunflowers along the east lane.
    for (let i = 0; i < 6; i++) {
      const x = 30, z = -2 + i * 2.6, y = H(x, z);
      P.CY(ctx, 0.05, 0.06, 1.5, '#4a7a2f', x, y + 0.75, z, 5);
      P.SP(ctx, 0.16, '#5a3a22', x, y + 1.6, z + 0.12);
      for (let p = 0; p < 4; p++) {
        const a = (p / 4) * Math.PI * 2;
        P.SP(ctx, 0.12, '#e8b83a', x + Math.cos(a) * 0.22, y + 1.6, z + 0.12 + Math.sin(a) * 0.22);
      }
    }
    ctx.block(30, 6, 4);
    // Boules court with boules and the jack.
    {
      const x = 14, z = 24, y = H(x, z);
      P.CY(ctx, 3.2, 3.2, 0.15, '#d8bd8a', x, y + 0.05, z, 14);
      P.SP(ctx, 0.09, '#c8443a', x + 0.6, y + 0.2, z - 0.4);
      const cols = ['#4a4a52', '#4a4a52', '#e8dcc0', '#e8dcc0'];
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + 0.7;
        P.SP(ctx, 0.12, cols[i]!, x + Math.cos(a) * (1.2 + (i % 2) * 0.7), y + 0.2, z + Math.sin(a) * (1.2 + (i % 2) * 0.7));
      }
      ctx.block(x, z, 3.6);
    }
    lifeBirds(ctx.scope, [{ x: 0, y: 17, z: 0, r: 18, sp: 0.26 }], '#4a4a52');
    lifeFlags(ctx.scope, H, [{ x: -20, z: 16, hex: '#c8443a' }, { x: 22, z: 20, hex: '#f2f2f2' }]);
  },
  dress: {
    palette: { leaf: ['#5a7a45', '#8aaa62'], trunk: '#6b5a48', bush: ['#5a7a45', '#7a9a5a'], flowers: ['#e8a13c', '#c8443a', '#f2f2f2'], grass: [['#7a8a45', '#b8b86a'], ['#5a7a35', '#9ac86a']], rock: '#b8a888', critter: '#e8a13c' },
    recipe: { form: 'round', treeScale: [1.0, 1.4], props: ['cypress', 'bloom', 'boulder'], critters: 'butterflies', density: 1.0 },
  },
  grass: { colors: [['#7a8a45', '#b8b86a'], ['#5a7a35', '#9ac86a']], count: 2400 },
};
