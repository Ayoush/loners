// Ohio county fair: red barn, corn by the mile, ferris wheel lights,
// pie stalls, pumpkins, duck pond. Landmark: barn (north, on axis).
import type { Theme, BuildCtx } from '../kit/theme.ts';
import { lifeBirds, lifeFlags, lifeKites } from '../kit/theme.ts';
import * as P from './pieces.ts';

export const ohio: Theme = {
  id: 'ohio', seed: 2107,
  hour: 'noon',
  sky: { top: '#3f8fd4', horizon: '#f2e0b0', sunDir: [0.4, 0.52, 0.74], cover: 0.55 },
  light: { sun: '#fff0c8', sunIntensity: 2.3, sky: '#cfe0f5', ground: '#7a7a45', hemiIntensity: 0.85, fog: ['#e6ddb8', 85, 330] },
  backdrop: { kind: 'hills', colors: ['#6a8a4a', '#8aa068', '#ccd0b0'], treeLine: false },
  ground: { base: [0.44, 0.5, 0.26], vary: 0.12, arena: [0.72, 0.58, 0.4], path: [0.64, 0.52, 0.34] },
  terrain: { kind: 'flat', amp: 0.45 },
  water: { kind: 'pond', cx: -20, cz: 24, r: 6, sky: '#b8d8d8', deep: '#3a6b5a' },
  landmarkId: 'barn', landmarkScale: 26, heroR: 54, skirt: false,
  hero(ctx: BuildCtx, x: number, z: number, y: number): void {
    P.house(ctx, x, y, z, { wall: '#a8342e', roof: '#e8e0d0', roofKind: 'gable', trim: '#f5f2e8', w: 9, d: 7, wallH: 5, s: 1.6 });
    P.silo(ctx, x + 9, y, z + 2, { h: 14, body: '#c8c0b0' });
    P.ferrisWheel(ctx, x - 10, y, z + 4, { r: 7 });
  },
  build(ctx: BuildCtx): void {
    const { H } = ctx;
    // North: farmhouse, white fences, autumn maples.
    P.house(ctx, 8, H(8, -30), -30, { wall: '#f2ecdc', roof: '#8a8a86', roofKind: 'gable', trim: '#6b4423' });
    P.fence(ctx, -8, H(-8, -26), -26, { len: 10, ry: 0.4 });
    P.fence(ctx, 4, H(4, -28), -28, { len: 10, ry: -0.3 });
    P.fence(ctx, -18, H(-18, -28), -28, { len: 8, ry: 0.1 });
    for (const [x, z] of [[-14, -24], [14, -24], [24, -20], [-26, -22]] as const) {
      P.maple(ctx, x, H(x, z), z, { s: 1.0, leaf: (x + z) % 2 ? '#c86a2a' : '#d88a3a' });
    }
    // East: corn by the mile + hay + scarecrow pole.
    P.crops(ctx, 28, H(28, -6), -6, { kind: 'corn', rows: 5, cols: 8 });
    P.crops(ctx, 28, H(28, 8), 8, { kind: 'corn', rows: 4, cols: 6 });
    P.hay(ctx, 30, H(30, -14), -14, { s: 1.2 });
    P.hay(ctx, 26, H(26, 16), 16, { s: 0.9 });
    P.statue(ctx, 24, H(24, 0), 0, { h: 2.2, body: '#7a5a3a' });
    // South: midway — ferris wheel, pie stalls, bunting.
    P.ferrisWheel(ctx, 22, H(22, 28), 28, { r: 4.5 });
    P.stall(ctx, 14, H(14, 28), 28, { cloth: '#e8a13c', cloth2: '#f5efe0' });
    P.stall(ctx, 28, H(28, 24), 24, { cloth: '#c8443a', cloth2: '#f5efe0' });
    P.crates(ctx, 18, H(18, 30), 30, { n: 4 });
    // West: red barn + silo + pumpkin patch + duck pond.
    P.house(ctx, -30, H(-30, -8), -8, { wall: '#a8342e', roof: '#e8e0d0', roofKind: 'gable', trim: '#f5f2e8', w: 6, d: 5, wallH: 3.4 });
    P.silo(ctx, -24, H(-24, -12), -12, { h: 7, body: '#c8c0b0' });
    for (const [x, z] of [[-14, 28], [-10, 30], [-18, 30], [-12, 26]] as const) {
      P.SP(ctx, 0.45, (x + z) % 2 ? '#d8762a' : '#c85a20', x, H(x, z) + 0.3, z, 1, 0.75, 1);
      P.CY(ctx, 0.05, 0.05, 0.4, '#4a6b2a', x, H(x, z) + 0.6, z, 5);
    }
    P.ducks(ctx, -20, 0.05, 24, { n: 3 });
    P.cat(ctx, -22, H(-22, 18), 18, { hex: '#e8a13c' });
    // Mid ring: pie stall + bunting near the stories lane.
    P.stall(ctx, -20, H(-20, 18), 18, { cloth: '#c8443a', cloth2: '#f5efe0' });
    lifeBirds(ctx.scope, [{ x: 0, y: 17, z: 0, r: 20, sp: 0.22 }], '#3a3a44');
    lifeKites(ctx.scope, [{ x: -6, y: 15, z: 26 }, { x: 10, y: 17, z: -22 }], ['#c8443a', '#3f8ab8']);
    lifeFlags(ctx.scope, H, [{ x: 22, z: 26, hex: '#c8443a' }, { x: -18, z: 16, hex: '#e8a13c' }]);
  },
  custom(ctx: BuildCtx): void {
    const { H } = ctx;
    const ok = (x: number, z: number): boolean => ctx.clear(x, z, 2);
    // Fair midway thickens: pie and lemonade stalls, bales, pumpkins, a windmill-free farm lane of oaks and maples.
    for (const [x, z] of [[-36, -20], [34, -26], [-34, 34], [36, 24], [4, 38]] as const) if (ok(x, z)) { P.maple(ctx, x, H(x, z), z, { s: 1.3, leaf: (x + z) % 2 ? '#d85a2a' : '#e8a13c' }); ctx.block(x, z, 1.4); }
    for (const [x, z] of [[-6, -38], [-38, 2], [38, -12], [22, 36]] as const) if (ok(x, z)) { P.fig(ctx, x, H(x, z), z, { s: 1.4 }); ctx.block(x, z, 1.4); }
    for (const [x, z] of [[8, 30], [-6, 30], [-30, 24]] as const) if (ok(x, z)) P.stall(ctx, x, H(x, z), z, { cloth: (x > 0) ? '#e8c43c' : '#e84a5f', cloth2: '#f5efe0' });
    for (const [x, z] of [[34, 16], [-32, -30], [14, -36], [-14, 36]] as const) if (ok(x, z)) P.hay(ctx, x, H(x, z), z, { s: 1.1 });
    for (const [x, z] of [[-12, 36], [36, -20]] as const) if (ok(x, z)) P.crops(ctx, x, H(x, z), z, { kind: 'corn', rows: 3, cols: 6 });
    for (const [x, z] of [[-26, -30], [20, 34], [-34, 12]] as const) if (ok(x, z)) P.lanternPost(ctx, x, H(x, z), z, { color: '#e8a13c' });
    if (ok(-28, -4)) P.cart(ctx, -28, H(-28, -4), -4, { load: '#e8a13c', ry: 0.4 });
    if (ok(30, -30)) P.cat(ctx, 30, H(30, -30), -30, { hex: '#f2f2f2' });
    if (ok(-20, 36)) P.ducks(ctx, -20, H(-20, 36), 36, { n: 3 });
  },
  dress: {
    palette: { leaf: ['#4a7a35', '#6aaa4f'], trunk: '#5c4530', bush: ['#4a7a35', '#6aaa4f'], flowers: ['#f2a33a', '#e86a2a', '#f5d76a'], grass: [['#4a7a35', '#8fce62'], ['#6b8a2f', '#c8b83a']], rock: '#8a8578', critter: '#f2a33a' },
    recipe: { form: 'round', forms: [{ form: 'round', weight: 3 }, { form: 'maple', weight: 2 }], treeScale: [1.1, 1.6], props: ['hay', 'cane', 'crop'], critters: 'butterflies', density: 1.0 },
  },
  grass: { colors: [['#4a7a35', '#8fce62'], ['#6b8a2f', '#c8b83a']], count: 2000 },
};
