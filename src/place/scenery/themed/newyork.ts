// New York Harbor Park: lawn, brownstones, skyline silhouettes,
// autumn maples, hot dog cart, benches, ferry on the Hudson.
import type { Theme, BuildCtx } from '../kit/theme.ts';
import { lifeBirds } from '../kit/theme.ts';
import * as P from './pieces.ts';

export const newyork: Theme = {
  id: 'newyork', seed: 2106,
  hour: 'noon',
  sky: { top: '#4a8fd0', horizon: '#f2d4a0', sunDir: [0.55, 0.38, 0.72], cover: 0.5 },
  light: { sun: '#ffedc4', sunIntensity: 2.1, sky: '#c4d4e8', ground: '#6a7a55', hemiIntensity: 0.85, fog: ['#e0d4bc', 85, 340] },
  backdrop: { kind: 'plain', colors: ['#7a8a9a', '#9aa2ae', '#cfc8bc'], treeLine: false },
  ground: { base: [0.42, 0.52, 0.3], vary: 0.1, arena: [0.68, 0.56, 0.4], path: [0.6, 0.52, 0.36] },
  terrain: { kind: 'flat', amp: 0.35 },
  water: { kind: 'river', cx: 42, dir: 'z', sky: '#9fc4d8', deep: '#33566b' },
  landmarkId: 'liberty', landmarkScale: 26, heroR: 54, skirt: false,
  hero(ctx: BuildCtx, x: number, z: number, y: number, face: number): void {
    P.tower(ctx, x, y, z, { r: 2.0, h: 17, body: '#7a9a6a', top: '#e8a13c', topKind: 'crown' });
    P.house(ctx, x + 5, y, z + 2, { wall: '#8a5a48', roof: '#3a3a3e', roofKind: 'flat', w: 6, d: 4, floors: 2 });
  },
  build(ctx: BuildCtx): void {
    const { H } = ctx;
    // Skyline silhouettes on the far side of the river.
    {
      const rnd = ctx.rnd;
      for (let i = 0; i < 12; i++) {
        const z = -50 + i * 9 + (rnd() - 0.5) * 4;
        const x = 52 + rnd() * 4, w = 4 + rnd() * 3, h = 10 + rnd() * 14;
        P.B(ctx, w, h, w, i % 3 ? '#5a6470' : '#6a7480', x, H(50, z) + h / 2 - 1, z, 0.2);
      }
    }
    // Brownstone row with stoops.
    for (const [x, z, hex] of [[-30, 8, '#8a5a48'], [-30, 16, '#7a4a3e'], [-30, 0, '#9a6a52']] as const) {
      const y = H(x, z);
      P.house(ctx, x, y, z, { wall: hex, roof: '#3a3a3e', roofKind: 'flat', w: 5, d: 4, floors: 2 });
      P.B(ctx, 1.6, 0.5, 2.4, '#6a6a6e', x + 3.2, y + 0.25, z);
    }
    // Autumn maples and lamps.
    for (const [x, z, leaf] of [[-18, -18, '#c86a2a'], [16, 20, '#d88a3a'], [-8, 26, '#e8a13c'], [24, -20, '#b85a2a'], [-14, -28, '#c86a2a']] as const) {
      P.maple(ctx, x, H(x, z), z, { s: 1.1, leaf });
    }
    // Hot dog cart with striped umbrella.
    P.cart(ctx, 16, H(16, 16), 16, { body: '#c8c8cc', ry: 0.8 });
    P.cloth(ctx, 16, H(16, 16), 16, { w: 2.0, h: 1.0, hex: '#c8443a', hex2: '#f5efe0', ry: 0.8 });
    // Benches around the lawn.
    for (const [x, z, ry] of [[-12, -22, 0.2], [20, 12, 1.8], [0, 30, 3.1]] as const) {
      const y = H(x, z);
      P.B(ctx, 1.8, 0.1, 0.5, '#6b4423', x, y + 0.55, z, ry);
      P.B(ctx, 1.8, 0.45, 0.1, '#6b4423', x, y + 0.85, z, ry);
      for (const e of [-0.7, 0.7]) P.B(ctx, 0.12, 0.55, 0.5, '#3a3a3e', x + Math.cos(ry) * e, y + 0.28, z - Math.sin(ry) * e, ry);
      ctx.block(x, z, 1.0);
    }
    // Ferry crossing the Hudson.
    P.boat(ctx, 42, -0.35, -10, { len: 7, body: '#f5efe0', kind: 'ferry', ry: Math.PI / 2 });
    P.pelican(ctx, 32, H(32, 18), 18);
    P.lanternPost(ctx, -18, H(-18, 16), 16, { color: '#3f4a5a' });
    lifeBirds(ctx.scope, [{ x: 10, y: 18, z: -10, r: 20, sp: 0.2 }], '#4a4a52');
  },
  custom(ctx: BuildCtx): void {
    const { H } = ctx;
    const ok = (x: number, z: number): boolean => ctx.clear(x, z, 2);
    // Hudson-valley park: oaks and maples, benches, a hot-dog cart, bike racks, a gazebo and a brick row.
    for (const [x, z] of [[-34, -6], [-26, 30], [34, 30], [-4, 38], [30, -30], [-38, -26]] as const) if (ok(x, z)) { P.maple(ctx, x, H(x, z), z, { s: 1.3, leaf: (x + z) % 3 ? '#4f8a3a' : '#e8a13c' }); ctx.block(x, z, 1.4); }
    for (const [x, z] of [[-22, 34], [36, 8], [12, -36], [-36, 6]] as const) if (ok(x, z)) { P.fig(ctx, x, H(x, z), z, { s: 1.3 }); ctx.block(x, z, 1.4); }
    for (const [x, z] of [[-8, -38], [20, -36]] as const) if (ok(x, z)) P.pine(ctx, x, H(x, z), z, { s: 1.3, leaf: '#2f5b3a' });
    if (ok(-34, 26)) P.pavilion(ctx, -34, H(-34, 26), 26, { r: 2.4, body: '#f5f2e8', roof: '#4a6b5a' });
    for (const [x, z] of [[-30, -18], [-30, -26]] as const) if (ok(x, z)) P.house(ctx, x, H(x, z), z, { wall: '#9a6a52', roof: '#3a3a3e', roofKind: 'flat', w: 5, d: 4, floors: 2 });
    for (const [x, z] of [[8, 32], [-14, 30], [26, 26], [-6, -30]] as const) if (ok(x, z)) P.lanternPost(ctx, x, H(x, z), z, { color: '#3f4a5a' });
    if (ok(6, 36)) P.stall(ctx, 6, H(6, 36), 36, { cloth: '#c8443a', cloth2: '#f5efe0' });
    for (const [x, z] of [[30, 12], [-18, -36]] as const) if (ok(x, z)) P.crates(ctx, x, H(x, z), z, { n: 3 });
    if (ok(28, 28)) P.cat(ctx, 28, H(28, 28), 28, { hex: '#e8a13c' });
    if (ok(-22, 22)) P.statue(ctx, -22, H(-22, 22), 22, { h: 2.0, body: '#8a9a8a' });
  },
  dress: {
    palette: { leaf: ['#8a5a2a', '#c8862a'], trunk: '#5a4230', bush: ['#7a5a2a', '#b8762a'], flowers: ['#e8e8f2', '#c86a8a', '#f2a33a'], grass: [['#5a7038', '#98a848'], ['#4a7a35', '#8fce62']], rock: '#8a8a86', critter: '#f2a33a' },
    recipe: { form: 'round', forms: [{ form: 'round', weight: 4 }, { form: 'maple', weight: 1 }, { form: 'pine', weight: 1 }], treeScale: [1.1, 1.6], props: ['hedge', 'cypress', 'bloom'], critters: 'birds', density: 1.1 },
  },
  grass: { colors: [['#5a7038', '#98a848'], ['#4a7a35', '#8fce62']], count: 2600 },
};
