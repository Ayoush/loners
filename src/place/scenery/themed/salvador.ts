// Salvador coloured street: pastel houses, blue church with twin towers,
// drums in the square, ribbons, palms, bay boats. Landmark: pelourinho.
import type { Theme, BuildCtx } from '../kit/theme.ts';
import { lifeBirds, lifeFlags } from '../kit/theme.ts';
import * as P from './pieces.ts';

const PASTELS: Array<[number, number, string]> = [
  [-30, 4, '#f2b8c0'], [-30, 12, '#a8d0c0'], [-30, -4, '#f2d8a0'],
  [28, 6, '#b8c8e0'], [34, 12, '#e8a0b0'], [24, -8, '#a0c8b0'],
  [-22, -14, '#f2d76a'], [22, -16, '#e8a0b0'],
];

export const salvador: Theme = {
  id: 'salvador', seed: 2119,
  hour: 'noon',
  sky: { top: '#3490d4', horizon: '#f2d4a8', sunDir: [0.5, 0.45, 0.72], cover: 0.5 },
  light: { sun: '#ffedc4', sunIntensity: 2.2, sky: '#cfe0f5', ground: '#9a7a55', hemiIntensity: 0.85, fog: ['#e4d8bc', 85, 330] },
  backdrop: { kind: 'sea', colors: ['#4a7a72', '#6a9a90', '#bcc8ba'], treeLine: false },
  ground: { base: [0.58, 0.5, 0.38], vary: 0.1, arena: [0.6, 0.52, 0.42], path: [0.62, 0.54, 0.4] },
  terrain: { kind: 'flat', amp: 0.4 },
  water: { kind: 'sea', r: 46, sky: '#7ac4d8', deep: '#2a5b7a' },
  landmarkId: 'pelourinho', landmarkScale: 26, heroR: 54, skirt: false,
  hero(ctx: BuildCtx, x: number, z: number, y: number, face: number): void {
    P.house(ctx, x, y, z, { wall: '#e8ecf2', roof: '#2f4a8a', roofKind: 'gable', w: 9, d: 7, wallH: 7, s: 1.4, trim: '#f2d76a' });
    P.tower(ctx, x + 8, y, z + 2, { r: 1.6, h: 17, body: '#e8ecf2', top: '#2f4a8a', topKind: 'cone' });
    P.tower(ctx, x - 8, y, z + 2, { r: 1.6, h: 17, body: '#e8ecf2', top: '#2f4a8a', topKind: 'cone' });
    void face;
  },
  build(ctx: BuildCtx): void {
    const { H } = ctx;
    // East + west: Pelourinho rows, pastel gables stepping down the hill.
    for (const [x, z, hex] of PASTELS) {
      P.house(ctx, x, H(x, z), z, { wall: hex, roof: '#7a3a2e', roofKind: 'gable', trim: '#f5f2e8', w: 4.5, d: 4 });
    }
    // North: blue church with twin bell towers on the rise.
    P.house(ctx, 8, H(8, -30), -30, { wall: '#dfe8f2', roof: '#2f4a8a', roofKind: 'gable', w: 6, d: 5, wallH: 4, trim: '#f2d76a' });
    P.tower(ctx, 3, H(3, -32), -32, { r: 1.1, h: 9, body: '#dfe8f2', top: '#2f4a8a', topKind: 'cone' });
    P.tower(ctx, 13, H(13, -32), -32, { r: 1.1, h: 9, body: '#dfe8f2', top: '#2f4a8a', topKind: 'cone' });
    P.lanternPost(ctx, 0, H(0, -26), -26, { color: '#e8a13c' });
    // South square: drum circles, ribbon lines, market stalls.
    P.drums(ctx, -16, H(-16, 18), 18, { n: 4 });
    P.drums(ctx, 16, H(16, 22), 22, { n: 3 });
    P.drums(ctx, 2, H(2, 26), 26, { n: 2 });
    P.stall(ctx, -8, H(-8, 24), 24, { cloth: '#e84a5f', cloth2: '#f2d76a' });
    P.stall(ctx, 10, H(10, 28), 28, { cloth: '#2f6b8a', cloth2: '#f5efe0' });
    P.crates(ctx, -2, H(-2, 20), 20, { n: 3 });
    P.cat(ctx, 20, H(20, 16), 16, { hex: '#3a3a44' });
    // Palms framing the bay + canoe pulled up on the sand.
    P.palm(ctx, -12, H(-12, -20), -20, { s: 1.1 });
    P.palm(ctx, 18, H(18, -16), -16, { s: 1.0 });
    P.palm(ctx, -26, H(-26, 24), 24, { s: 0.9 });
    P.boat(ctx, 36, -0.35, 32, { len: 3.4, body: '#6b4423', kind: 'canoe', ry: 0.5 });
    P.boat(ctx, -34, -0.35, 30, { len: 3.0, body: '#e8a13c', kind: 'row', ry: 2.6 });
    lifeFlags(ctx.scope, H, [
      { x: -26, z: 8, hex: '#e84a5f' }, { x: 26, z: 10, hex: '#f2d76a' },
      { x: -14, z: 27, hex: '#2f6b8a' }, { x: 14, z: 24, hex: '#3d7a57' },
    ]);
    lifeBirds(ctx.scope, [{ x: 20, y: 15, z: 20, r: 14, sp: 0.28 }], '#f5f2e8');
  },
  custom(ctx: BuildCtx): void {
    const { H } = ctx;
    const ok = (x: number, z: number): boolean => ctx.clear(x, z, 2);
    // Bahian square: coconut palms, mango trees, tropical-almond shade, bunting posts, acaraje stalls, drums and a capoeira ring of lamps.
    for (const [x, z] of [[-36, -10], [36, -6], [-34, 32], [34, 34], [8, 38], [-2, -44]] as const) if (ok(x, z)) { P.palm(ctx, x, H(x, z), z, { s: 1.2 }); ctx.block(x, z, 1.2); }
    for (const [x, z] of [[-18, 34], [22, 32], [38, 20], [-38, 18]] as const) if (ok(x, z)) { P.fig(ctx, x, H(x, z), z, { s: 1.3 }); ctx.block(x, z, 1.4); }
    for (const [x, z] of [[-24, -30], [30, -26]] as const) if (ok(x, z)) P.house(ctx, x, H(x, z), z, { wall: '#f2b8c0', roof: '#7a3a2e', roofKind: 'gable', trim: '#f5f2e8', w: 4.5, d: 4 });
    for (const [x, z] of [[-26, 28], [26, 28], [32, -2]] as const) if (ok(x, z)) P.stall(ctx, x, H(x, z), z, { cloth: (x > 0) ? '#f2d76a' : '#e84a5f', cloth2: '#f5efe0' });
    for (const [x, z] of [[-34, 22], [38, 8]] as const) if (ok(x, z)) P.drums(ctx, x, H(x, z), z, { n: 3 });
    for (const [x, z] of [[-10, 30], [10, 34], [-22, 24], [24, 24], [-34, -2]] as const) if (ok(x, z)) P.lanternPost(ctx, x, H(x, z), z, { color: '#e8a13c' });
    for (const [x, z] of [[-32, 38], [32, 38]] as const) if (ok(x, z)) P.crates(ctx, x, H(x, z), z, { n: 4 });
    if (ok(-20, -34)) P.cat(ctx, -20, H(-20, -34), -34, { hex: '#e8a13c' });
  },
  dress: {
    palette: { leaf: ['#3b8a44', '#5fc46a'], trunk: '#8a6a4a', bush: ['#2f7a3a', '#5fc46a'], flowers: ['#e84a5f', '#f2a33a', '#f5efe0'], grass: [['#4a7a35', '#8fce62'], ['#6b9a4a', '#b8c86a']], rock: '#a89880', critter: '#ffffff' },
    recipe: { form: 'palm', forms: [{ form: 'coconut', weight: 3 }, { form: 'palm', weight: 1 }, { form: 'round', weight: 2 }, { form: 'banana', weight: 1 }], treeScale: [1.1, 1.6], props: ['umbrella', 'surfboard', 'sandcastle', 'bloom'], critters: 'birds', density: 1.1 },
  },
  grass: { colors: [['#4a7a35', '#8fce62'], ['#6b9a4a', '#b8c86a']], count: 2400 },
};
