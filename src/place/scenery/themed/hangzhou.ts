// Hangzhou West Lake: lotus lake, arched stone bridges, willows,
// peach blossom, tea hills, pavilion, boats.
import type { Theme, BuildCtx } from '../kit/theme.ts';
import { lifeBirds } from '../kit/theme.ts';
import * as P from './pieces.ts';

export const hangzhou: Theme = {
  id: 'hangzhou', seed: 2105,
  hour: 'noon',
  sky: { top: '#5fa8d8', horizon: '#f2e4c4', sunDir: [0.45, 0.4, 0.78], cover: 0.55 },
  light: { sun: '#ffedc8', sunIntensity: 2.0, sky: '#c8dcea', ground: '#5f7a52', hemiIntensity: 0.9, fog: ['#e2e4d2', 70, 300] },
  backdrop: { kind: 'hills', colors: ['#5f8461', '#8aa086', '#cfd8cc'], treeLine: false },
  ground: { base: [0.36, 0.48, 0.26], vary: 0.12, arena: [0.7, 0.58, 0.4], path: [0.62, 0.52, 0.36], puddles: true },
  terrain: { kind: 'terraces', amp: 0.5 },
  water: { kind: 'lake', cx: -36, cz: -6, r: 10, bridges: [], sky: '#b8d8cc', deep: '#2e6b62' },
  landmarkId: 'leifeng', landmarkScale: 26, heroR: 54, skirt: false,
  hero(ctx: BuildCtx, x: number, z: number, y: number): void {
    P.pagoda(ctx, x, y, z, { tiers: 5, body: '#8a5a3a', roof: '#3f4a42', s: 2.0 });
  },
  build(ctx: BuildCtx): void {
    const { H } = ctx;
    // Lotus carpets on the lake, sail boats bobbing.
    P.lotus(ctx, -36, -0.25, -6, { n: 8, bloom: '#e87a9a' });
    P.lotus(ctx, -32, -0.25, -2, { n: 5, bloom: '#f2f2f2' });
    for (const [x, z, kind] of [[-34, -4, 'sail'], [-38, -8, 'row']] as const) {
      P.boat(ctx, x, -0.3, z, { len: 3.6, body: '#6b4423', kind, ry: x * 0.4 });
    }
    // Garden bridge on the bank by the lotus shore, set along the shoreline.
    P.bridge(ctx, -24, H(-24, -4), -4, { len: 8, mat: '#b8b2a4', ry: -0.17 });
    // Willows and peach blossom ringing the water.
    P.willow(ctx, -24, H(-24, -14), -14, { s: 1.2 });
    P.willow(ctx, -48, H(-48, -10), -10, { s: 1.0 });
    P.willow(ctx, -36, H(-36, -20), -20, { s: 1.1 });
    for (const [x, z] of [[8, 26], [20, 18], [-4, 32]] as const) P.blossom(ctx, x, H(x, z), z, { s: 1.1, petal: '#e8a0b0' });
    // Tea hills: terraces with tea rows.
    P.crops(ctx, 28, H(28, -8), -8, { kind: 'tea', rows: 5, cols: 8 });
    P.crops(ctx, 32, H(32, 8), 8, { kind: 'tea', rows: 4, cols: 7 });
    P.pavilion(ctx, 14, H(14, -24), -24, { r: 2.4, body: '#b8443a', roof: '#3f6b5a' });
    P.pavilion(ctx, -8, H(-8, 26), 26, { r: 1.8, body: '#8a3a32', roof: '#3f6b5a' });
    P.birch(ctx, 24, H(24, 20), 20, { s: 1.0 });
    lifeBirds(ctx.scope, [{ x: -20, y: 14, z: 0, r: 16, sp: 0.24 }], '#f5f2e8');
  },
  custom(ctx: BuildCtx): void {
    const { H } = ctx;
    const ok = (x: number, z: number): boolean => ctx.clear(x, z, 2);
    // West Lake: bamboo groves, osmanthus and peach blossom, tea terraces, painted boats and a pavilion path.
    for (const [x, z] of [[-30, 14], [-44, 6], [-20, 30], [34, -24], [-44, -22]] as const) if (ok(x, z)) { P.willow(ctx, x, H(x, z), z, { s: 1.2 }); ctx.block(x, z, 1.2); }
    for (const [x, z] of [[12, 34], [-12, 36], [30, 24], [36, -6], [-8, -36], [24, -34]] as const) if (ok(x, z)) { P.blossom(ctx, x, H(x, z), z, { s: 1.2, petal: '#f0a8b8' }); ctx.block(x, z, 1.2); }
    for (const [x, z] of [[32, -18], [-30, -24], [20, 36]] as const) if (ok(x, z)) P.crops(ctx, x, H(x, z), z, { kind: 'tea', rows: 3, cols: 6 });
    for (const [x, z] of [[-24, 22], [4, 36], [26, 14]] as const) if (ok(x, z)) P.lanternPost(ctx, x, H(x, z), z, { color: '#d8443a' });
    if (ok(-38, -16)) P.boat(ctx, -38, -0.3, -14, { len: 4, body: '#8a3a32', kind: 'house', ry: 0.5 });
    if (ok(-14, -12)) P.stall(ctx, -14, H(-14, -12), -12, { cloth: '#e8a0b0', cloth2: '#f5efe0' });
    if (ok(-8, -34)) P.house(ctx, -8, H(-8, -34), -34, { wall: '#f2ecdc', roof: '#3f4a42', roofKind: 'hip', trim: '#6b4423', w: 5 });
    if (ok(34, 8)) P.house(ctx, 34, H(34, 8), 8, { wall: '#f2ecdc', roof: '#3f4a42', roofKind: 'hip', trim: '#6b4423', w: 4 });
    if (ok(-24, -2)) P.statue(ctx, -24, H(-24, -2), -2, { h: 1.6, body: '#9a9a90' });
  },
  dress: {
    palette: { leaf: ['#3f7a40', '#6aaa4f'], trunk: '#5f4632', bush: ['#3f7a40', '#6aaa4f'], flowers: ['#e87a9a', '#f2f2f2', '#e8a04a'], grass: [['#3a7a35', '#6aaa4f'], ['#2f6b2f', '#5da24e']], rock: '#9a9a90', critter: '#f5f2e8' },
    recipe: { form: 'round', forms: [{ form: 'bamboo', weight: 3 }, { form: 'round', weight: 2 }, { form: 'blossom', weight: 2 }, { form: 'willow', weight: 1 }], treeScale: [1.1, 1.6], props: ['bamboo', 'limestone', 'bloom'], critters: 'birds', density: 1.0 },
  },
  grass: { colors: [['#3d7a3a', '#7cbf5a'], ['#2f6b35', '#69a84f']], count: 1800 },
};
