// Dunhuang: high singing dunes, crescent lake oasis, pagoda, camels,
// poplars, Mogao cave facade.
import type { Theme, BuildCtx } from '../kit/theme.ts';
import { lifeBirds, lifeSmoke } from '../kit/theme.ts';
import * as P from './pieces.ts';

export const dunhuang: Theme = {
  id: 'dunhuang', seed: 2104,
  hour: 'noon',
  sky: { top: '#3a86d4', horizon: '#f2cf9a', sunDir: [-0.55, 0.38, 0.72], sunColor: '#ffdf9e', cover: 0.4 },
  light: { sun: '#ffedc4', sunIntensity: 2.4, sky: '#c8d8ec', ground: '#b08a55', hemiIntensity: 0.7, fog: ['#ecd0a0', 90, 340] },
  backdrop: { kind: 'dunes', colors: ['#c09a5e', '#d0aa6a', '#e8d0a0'], treeLine: false, houses: false },
  ground: { base: [0.72, 0.55, 0.32], vary: 0.12, arena: [0.78, 0.6, 0.38], path: [0.74, 0.57, 0.34], ripples: true },
  terrain: { kind: 'dunes', amp: 0.9 },
  water: { kind: 'pond', cx: 26, cz: -22, r: 9, sky: '#a8d8d0', deep: '#2e6b62' },
  landmarkId: 'mogao', landmarkScale: 26, heroR: 54, skirt: false,
  hero(ctx: BuildCtx, x: number, z: number, y: number, face: number): void {
    P.caveFacade(ctx, x, y, z, { w: 34, h: 20, rock: '#a8794e', ry: face });
    P.pagoda(ctx, x + 16, y, z + 6, { tiers: 4, body: '#b8443a', roof: '#3f4a5a', s: 1.4 });
  },
  build(ctx: BuildCtx): void {
    const { H } = ctx;
    // Crescent lake: reeds, a lone willow, ducks.
    P.lotus(ctx, 26, -0.25, -22, { n: 5, bloom: '#f2f2f2' });
    P.willow(ctx, 26, H(26, -10), -10, { s: 0.9 });
    P.ducks(ctx, 24, -0.2, -20, { n: 3 });
    // Pagoda and white stupa on the sand.
    P.pagoda(ctx, -33, H(-33, 6), 6, { tiers: 3, body: '#b8443a', roof: '#3f6b5a', s: 1.2 });
    P.tower(ctx, -34, H(-34, 20), 20, { r: 1.4, h: 5, body: '#f2ecdc', top: '#e8a13c', topKind: 'cone' });
    // Poplar windbreak, camel caravan, crates.
    for (const [x, z] of [[-12, 28], [-6, 30], [0, 31], [30, 8], [32, 14]] as const) {
      P.birch(ctx, x, H(x, z), z, { s: 1.3 });
    }
    P.camel(ctx, -14, H(-14, -28), -28, { ry: 0.6 });
    P.camel(ctx, -10, H(-10, -30), -30, { ry: 0.5 });
    P.camel(ctx, 12, H(12, 26), 26, { ry: 2.4 });
    P.crates(ctx, -18, H(-18, -24), -24, { n: 5 });
    P.cart(ctx, 26, H(26, 20), 20, { load: '#d9b45a', ry: 2.0 });
    P.lanternPost(ctx, -26, H(-26, 8), 8, { color: '#e8a13c' });
    lifeBirds(ctx.scope, [{ x: 0, y: 20, z: -10, r: 22, sp: 0.2 }, { x: -20, y: 17, z: 20, r: 14, sp: 0.26 }], '#3a3230');
    lifeSmoke(ctx.scope, -16, H(-16, -26) + 0.6, -26);
  },
  custom(ctx: BuildCtx): void {
    const { H } = ctx;
    const ok = (x: number, z: number): boolean => ctx.clear(x, z, 2);
    // Oasis: poplars, willow and camel-thorn scrub around the crescent lake, caravan and kiln huts.
    for (const [x, z] of [[34, -12], [36, -26], [18, -32], [32, -34], [-38, -2], [-30, 34]] as const) if (ok(x, z)) { P.birch(ctx, x, H(x, z), z, { s: 1.5 }); ctx.block(x, z, 1.0); }
    for (const [x, z] of [[16, -14], [38, -20]] as const) if (ok(x, z)) P.willow(ctx, x, H(x, z), z, { s: 1.1 });
    for (const [x, z] of [[-30, -28], [-20, 34], [20, 34], [36, 24]] as const) if (ok(x, z)) P.camel(ctx, x, H(x, z), z, { ry: x * 0.1 });
    for (const [x, z] of [[-36, -14], [32, 30]] as const) if (ok(x, z)) P.house(ctx, x, H(x, z), z, { wall: '#d8b888', roof: '#b8905a', roofKind: 'flat', w: 4 });
    for (const [x, z] of [[-24, 28], [30, 4], [-12, -36]] as const) if (ok(x, z)) P.stall(ctx, x, H(x, z), z, { cloth: '#c8443a', cloth2: '#f2d76a' });
    for (const [x, z] of [[-6, 34], [22, 22], [-28, -6]] as const) if (ok(x, z)) P.lanternPost(ctx, x, H(x, z), z, { color: '#e8a13c' });
    for (const [x, z] of [[8, -36], [-30, 14]] as const) if (ok(x, z)) P.crates(ctx, x, H(x, z), z, { n: 4 });
  },
  dress: {
    palette: { leaf: ['#5a7a3a', '#8aa653'], trunk: '#6b4a30', bush: ['#7a8a4a', '#a8a055'], flowers: ['#e8a13c', '#f2f2f2', '#c86a8a'], grass: [['#8a7a3a', '#c8a855'], ['#6b7a35', '#a8a055']], rock: '#b08a5a', critter: '#e8a13c' },
    recipe: { form: 'round', forms: [{ form: 'poplar', weight: 3 }, { form: 'willow', weight: 1 }, { form: 'acacia', weight: 1 }], treeScale: [1.0, 1.5], props: ['boulder', 'yucca', 'hay'], critters: 'birds', density: 1.0 },
  },
  grass: { colors: [['#8a7a3a', '#c8a855'], ['#6b7a35', '#a8a055']], count: 1800 },
};
