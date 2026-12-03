// The Lighthouse Key: turquoise sea, white sand, palms, mangroves,
// pastel cottages, pelicans, wooden pier. Landmark: lighthouse.
import type { Theme, BuildCtx } from '../kit/theme.ts';
import { lifeBirds, lifeKites } from '../kit/theme.ts';
import * as P from './pieces.ts';

export const keys: Theme = {
  id: 'keys', seed: 2108,
  hour: 'noon',
  sky: { top: '#2f8fd4', horizon: '#f2ecd8', sunDir: [0.3, 0.55, 0.77], cover: 0.5 },
  light: { sun: '#fff4d8', sunIntensity: 2.4, sky: '#cfe4f5', ground: '#c8b088', hemiIntensity: 0.9, fog: ['#e8e4d0', 90, 340] },
  backdrop: { kind: 'sea', colors: ['#5f9a8a', '#8ab0a2', '#d0d8cc'], treeLine: false },
  ground: { base: [0.8, 0.72, 0.5], vary: 0.08, arena: [0.8, 0.7, 0.55], path: [0.78, 0.68, 0.52] },
  terrain: { kind: 'flat', amp: 0.3 },
  water: { kind: 'sea', r: 38, sky: '#7ad0d8', deep: '#1e6b7a' },
  landmarkId: 'lighthouse', landmarkScale: 26, heroR: 54, skirt: false,
  hero(ctx: BuildCtx, x: number, z: number, y: number): void {
    P.tower(ctx, x, y, z, { r: 2.2, h: 18, body: '#e86a5a', top: '#2e3a48', topKind: 'light' });
    P.house(ctx, x + 6, y, z + 2, { wall: '#f2ecdc', roof: '#7ab8d0', roofKind: 'gable', w: 4 });
  },
  build(ctx: BuildCtx): void {
    const { H } = ctx;
    // North: pastel cottages climbing the key + keeper's house.
    const pastels: Array<[number, number, string]> = [
      [-24, 10, '#f2b8c0'], [-28, 18, '#a8d0c0'], [24, 12, '#f2d8a0'],
      [20, 22, '#b8c8e0'], [-14, -26, '#f2c8a0'], [12, -28, '#c0d8c0'],
    ];
    for (const [x, z, hex] of pastels) {
      P.house(ctx, x, H(x, z), z, { wall: hex, roof: '#f5f2e8', roofKind: 'hip', trim: '#5a7a72', w: 3.6 });
    }
    // East + west: palms leaning over the waterline, mangrove roots.
    for (const [x, z] of [[-18, -20], [14, -24], [30, -6], [-32, -4], [8, 30], [-12, 30], [28, 20]] as const) {
      P.palm(ctx, x, H(x, z), z, { s: 1.0 + (((x + z) % 3) + 3) % 3 * 0.08 });
    }
    P.mangrove(ctx, -30, H(-30, -14), -14, { s: 1.2 });
    P.mangrove(ctx, 32, H(32, 4), 4, { s: 1.0 });
    // South: wooden pier walking out over the sea + moored boats.
    {
      const x = 0, z0 = 34;
      for (let i = 0; i < 5; i++) {
        const z = z0 + i * 2.4;
        P.B(ctx, 2.2, 0.25, 2.4, '#8a6a4a', x, 0.55, z);
        for (const e of [-0.9, 0.9]) P.CY(ctx, 0.12, 0.12, 2.6, '#5a3a22', x + e, -0.7, z, 6);
      }
      P.B(ctx, 3.4, 0.25, 3.0, '#8a6a4a', x, 0.55, z0 + 12);
    }
    P.boat(ctx, -8, -0.35, 40, { len: 3.2, body: '#f5f2e8', kind: 'canoe', ry: 0.4 });
    P.boat(ctx, 9, -0.35, 41, { len: 3.8, body: '#c85a3a', kind: 'sail', ry: 2.2 });
    P.boat(ctx, -16, -0.35, 38, { len: 2.8, body: '#3f6b8a', kind: 'row', ry: 1.1 });
    // Pelicans on the posts, beach stall, striped windbreak.
    P.pelican(ctx, -14, H(-14, 24), 24);
    P.pelican(ctx, 10, H(10, 28), 28);
    P.pelican(ctx, 26, H(26, -2), -2);
    P.stall(ctx, -8, H(-8, 20), 20, { cloth: '#7ab8d0', cloth2: '#f5f2e8' });
    P.cloth(ctx, 16, H(16, 18), 18, { w: 2.2, h: 1.2, hex: '#e86a5a', hex2: '#f5f2e8', ry: 0.6 });
    P.crates(ctx, -4, H(-4, 24), 24, { n: 3 });
    lifeKites(ctx.scope, [{ x: 14, y: 14, z: 24 }], ['#e86a5a']);
    lifeBirds(ctx.scope, [{ x: 0, y: 14, z: 30, r: 16, sp: 0.3 }, { x: -20, y: 16, z: -10, r: 14, sp: 0.26 }], '#f5f2e8');
  },
  custom(ctx: BuildCtx): void {
    const { H } = ctx;
    const ok = (x: number, z: number): boolean => ctx.clear(x, z, 2);
    // Conch-republic shore: more coconut palms, mangroves, cottages with porches, a bait-shack stall, crates and rowboats.
    for (const [x, z] of [[-36, 14], [36, -20], [-24, 34], [20, 36], [-6, -38], [34, 30], [-38, -12]] as const) if (ok(x, z)) { P.palm(ctx, x, H(x, z), z, { s: 1.1 + ((x + 40) % 3) * 0.08 }); ctx.block(x, z, 1.2); }
    for (const [x, z] of [[-34, 26], [28, -34]] as const) if (ok(x, z)) P.mangrove(ctx, x, H(x, z), z, { s: 1.1 });
    for (const [x, z] of [[-38, 2], [34, 18], [-4, -36]] as const) if (ok(x, z)) P.house(ctx, x, H(x, z), z, { wall: '#7ab8d0', roof: '#f5f2e8', roofKind: 'hip', trim: '#f5f2e8', w: 3.6 });
    for (const [x, z] of [[-26, 26], [32, 6], [-30, -22]] as const) if (ok(x, z)) P.stall(ctx, x, H(x, z), z, { cloth: '#f2a33c', cloth2: '#f5f2e8' });
    for (const [x, z] of [[-30, 20], [26, -22], [-12, 36]] as const) if (ok(x, z)) P.crates(ctx, x, H(x, z), z, { n: 3 });
    for (const [x, z] of [[-22, 30], [24, 32], [30, -10], [-34, -8]] as const) if (ok(x, z)) P.lanternPost(ctx, x, H(x, z), z, { color: '#f2a33c' });
    if (ok(34, 26)) P.cat(ctx, 34, H(34, 26), 26, { hex: '#f2f2f2' });
    if (ok(-18, -34)) P.macaw(ctx, -18, H(-18, -34) + 2.2, -34, { hex: '#e84a5f' });
  },
  dress: {
    palette: { leaf: ['#3b8a44', '#5fc46a'], trunk: '#8a6a4a', bush: ['#2f7a3a', '#5fc46a'], flowers: ['#e84a5f', '#f2a33a', '#f5efe0'], grass: [['#6b9a4a', '#b8c86a'], ['#4a7a35', '#8fce62']], rock: '#d8ccb0', critter: '#ffffff' },
    recipe: { form: 'palm', forms: [{ form: 'coconut', weight: 3 }, { form: 'palm', weight: 2 }, { form: 'mangrove', weight: 1 }], treeScale: [1.1, 1.6], props: ['umbrella', 'surfboard', 'sandcastle', 'bloom'], critters: 'birds', density: 1.2 },
  },
  grass: { colors: [['#6b9a4a', '#b8c86a'], ['#4a7a35', '#8fce62']], count: 2200 },
};
