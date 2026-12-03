// Liwa great dunes: orange sand sea at starry dusk, oasis pond, date
// farms, mud fort, camel caravan, oryx, campfire smoke.
import type { Theme, BuildCtx } from '../kit/theme.ts';
import { lifeBirds, lifeFlags, lifeSmoke } from '../kit/theme.ts';
import * as P from './pieces.ts';
import * as S from './masada-shapes.ts';

export const liwa: Theme = {
  id: 'liwa', seed: 2145,
  hour: 'morning',
  sky: { top: '#3a4a8a', horizon: '#e88a5a', sunDir: [-0.6, 0.2, 0.7], sunColor: '#ff9a5a', cover: 0.3 },
  light: { sun: '#ffe2b0', sunIntensity: 2.4, sky: '#c8d8ec', ground: '#a8703a', hemiIntensity: 0.85, fog: ['#ecc896', 90, 340] },
  backdrop: { kind: 'dunes', colors: ['#c9803f', '#dc9a55', '#f0c88a'], treeLine: false, houses: false },
  ground: { base: [0.86, 0.6, 0.32], vary: 0.12, arena: [0.78, 0.54, 0.3], path: [0.74, 0.5, 0.26], ripples: true },
  terrain: { kind: 'dunes', amp: 1.3 },
  water: { kind: 'pond', cx: 16, cz: 12, r: 8, sky: '#8ac0c8', deep: '#2e5b62' },
  landmarkId: 'liwafort', ownHero: true, landmarkScale: 20,
  // The mud fort on its great orange dune: sloped walls, crenellations, round towers.
  hero(ctx: BuildCtx, x: number, z: number, y: number, face: number): void {
    const f = S.frame(x, z, y, face);
    S.ball(ctx, f, 0, 0, -6, 22, '#d6822e', 1.5, 0.6, 1.2);
    S.tp(ctx, f, 0, 0, 1.5, 22, 18, 7, 0.92, '#b58854');
    S.blk(ctx, f, 0, 0, 8.4, 21, 0.5, 17, '#9a6e40');
    for (let i = -4; i <= 4; i++) for (const lz of [-8, 8]) S.blk(ctx, f, i * 2.4, lz, 8.9, 1.3, 1, 1.3, '#c29a66');
    S.blk(ctx, f, 0, 0, 8.9, 8, 4, 8, '#c4996a'); // keep
    S.blk(ctx, f, 0, 0, 12.9, 4.6, 5.6, 4.6, '#b98f5f');
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      S.cyl(ctx, f, sx * 11.5, sz * 9.5, 0.5, 2.4, 2.9, 11.5, '#b58854', 10);
      S.cyl(ctx, f, sx * 11.5, sz * 9.5, 12, 3.1, 2.4, 0.9, '#8a5a30', 10);
      S.cone(ctx, f, sx * 11.5, sz * 9.5, 12.9, 2.5, 1.6, '#c29a66', 10);
    }
    S.blk(ctx, f, 0, 9.1, 1.5, 3, 4.4, 0.4, '#3a2412'); // gate
    for (const [lx, lz] of [[-20, 12], [20, 14], [-24, -4]] as const) { const [px, pz] = S.wxz(f, lx, lz); P.palm(ctx, px, y - 0.3, pz, { s: 1.3 }); }
    ctx.block(x, z, 24);
  },
  build(ctx: BuildCtx): void {
    const { H } = ctx;
    // Date palms ringing the oasis, all on dry sand.
    for (const [x, z] of [[24, 4], [8, 22], [28, 16], [24, -2], [-4, 24], [-8, 22]] as const) {
      P.palm(ctx, x, H(x, z), z, { s: 1.0 });
    }
    P.lotus(ctx, 16, -0.25, 12, { n: 5, bloom: '#f2a0b0' });
    P.ducks(ctx, 14, -0.2, 10, { n: 3 });
    // Date farm rows on the flat near the water.
    P.crops(ctx, 26, H(26, 22), 22, { kind: 'tea', rows: 3, cols: 5, step: 1.0 });
    // Camel caravan crossing west to east.
    P.camel(ctx, -26, H(-26, -8), -8, { ry: 1.5 });
    P.camel(ctx, -22, H(-22, -12), -12, { ry: 1.4 });
    P.camel(ctx, 30, H(30, -18), -18, { ry: -1.2 });
    P.crates(ctx, -28, H(-28, -4), -4, { n: 4 });
    // Oryx pairs on the east dunes.
    P.deer(ctx, 28, H(28, 8), 8, { hex: '#d8ccb0', ry: 0.8 });
    P.deer(ctx, 31, H(31, 10), 10, { hex: '#d8ccb0', ry: 2.2 });
    P.deer(ctx, -30, H(-30, 16), 16, { hex: '#c9b892', ry: 1.1 });
    // Night camp: low striped canopy, drums, warm lanterns, smoke.
    P.cloth(ctx, -10, H(-10, 28), 28, { w: 2.6, h: 1.3, hex: '#a8763e', hex2: '#f5efe0', ry: 0.4 });
    P.drums(ctx, -14, H(-14, 26), 26, { n: 3, body: '#8a4a2a' });
    P.lanternPost(ctx, -8, H(-8, 26), 26, { color: '#ffbf6a' });
    P.lanternPost(ctx, 12, H(12, 26), 26, { color: '#ffbf6a' });
    P.hay(ctx, 20, H(20, 26), 26, { s: 0.9 });
    lifeSmoke(ctx.scope, -12, H(-12, 27) + 0.6, 27);
    lifeBirds(ctx.scope, [{ x: 0, y: 22, z: -10, r: 20, sp: 0.18 }], '#2e2a30');
    lifeFlags(ctx.scope, H, [{ x: -10, z: 25, hex: '#c8443a' }]);
  },
  dress: {
    palette: { leaf: ['#4a7a3a', '#7aaa4f'], trunk: '#6b4a30', bush: ['#7a8a4a', '#a8a055'], flowers: ['#e8a13c', '#f2f2f2', '#c86a8a'], grass: [['#a8803f', '#d0a855'], ['#8a6b35', '#b8965a']], rock: '#b08a5a', critter: '#ffbf6a' },
    recipe: { form: 'palm', treeScale: [0.9, 1.3], props: ['yucca', 'boulder', 'hay'], critters: 'birds', density: 0.6 },
  },
  grass: { colors: [['#a8803f', '#d0a855'], ['#8a6b35', '#b8965a']], count: 1500 },
};
