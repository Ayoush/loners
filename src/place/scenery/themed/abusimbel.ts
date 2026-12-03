// Abu Simbel lakeside: blue Lake Nasser, sandstone, bright Nubian painted
// houses, palms, fishing boats, wheeling birds.
import type { Theme, BuildCtx } from '../kit/theme.ts';
import { lifeBirds, lifeFlags } from '../kit/theme.ts';
import * as P from './pieces.ts';
import * as S from './masada-shapes.ts';

export const abusimbel: Theme = {
  id: 'abusimbel', seed: 2142,
  sky: { top: '#2f7fd4', horizon: '#cfe4ee', sunDir: [0.35, 0.55, 0.72], sunColor: '#fff6e8', cover: 0.22 },
  light: { sun: '#fff4d8', sunIntensity: 2.4, sky: '#cfe4f5', ground: '#a8804f', hemiIntensity: 0.85, fog: ['#e8dcc0', 90, 340] },
  backdrop: { kind: 'mesa', colors: ['#b08a5a', '#c9a06a', '#e8d0a0'], treeLine: false, houses: false },
  ground: { base: [0.7, 0.55, 0.35], vary: 0.12, arena: [0.76, 0.6, 0.38], path: [0.72, 0.56, 0.34], ripples: true },
  terrain: { kind: 'flat', amp: 0.4 },
  water: { kind: 'lake', cx: 30, cz: -18, r: 15, sky: '#5aa8d0', deep: '#144a6a' },
  landmarkId: 'abusimbel', ownHero: true, landmarkScale: 19,
  // The Great Temple: sloped rock-cut facade with four seated colossi and a cornice frieze.
  hero(ctx: BuildCtx, x: number, z: number, y: number, face: number): void {
    const f = S.frame(x, z, y, face);
    S.ball(ctx, f, 0, -16, -4, 20, '#bf9360', 1.9, 0.75, 0.9); // the cliff it is cut from
    S.tp(ctx, f, 0, 0, -0.8, 34, 14, 22, 0.86, '#c9a068');
    S.blk(ctx, f, 0, 4.6, 20.4, 28.6, 1.2, 1.6, '#a87c4a'); // frieze band
    for (let i = 0; i < 12; i++) S.ball(ctx, f, -12.1 + i * 2.2, 5.6, 22.2, 0.55, '#b88c58', 1, 1.2, 1); // baboon row
    S.blk(ctx, f, 0, 5.6, 0, 2.8, 4.4, 0.5, '#2c1c10'); // doorway
    S.blk(ctx, f, 0, 5.7, 4.4, 3.8, 0.6, 0.5, '#8a5a30');
    for (let i = 0; i < 4; i++) {
      const lx = -9.3 + i * 6.2, hex = '#bf9158';
      S.blk(ctx, f, lx, 7, -0.5, 4.2, 2.6, 3.6, hex); // throne
      S.blk(ctx, f, lx, 6.2, 2, 3.4, 5.4, 2.4, hex); // torso
      S.blk(ctx, f, lx, 7.6, 3.4, 3.2, 1.3, 2.6, hex); // thighs
      for (const e of [-1, 1]) S.cyl(ctx, f, lx + e * 0.9, 9, 0, 0.75, 0.85, 3.6, hex, 8); // shins
      S.ball(ctx, f, lx, 6.3, 8.6, 1.3, '#c89a62');
      S.blk(ctx, f, lx, 6.3, 7.7, 3.4, 2.6, 1.8, '#9a6e40'); // headcloth
      S.blk(ctx, f, lx, 6.3, 10.1, 1.4, 1.2, 1.4, '#d8b070'); // double crown
    }
    S.talus(ctx, x, y - 0.6, z, 20, 11, '#a8784a', 14, 1.7);
    ctx.block(x, z, 20);
  },
  build(ctx: BuildCtx): void {
    const { H } = ctx;
    // Nubian painted houses: saturated blue, gold, white, flat roofs.
    P.house(ctx, -26, H(-26, 6), 6, { wall: '#3f8ab8', roof: '#f5efe0', roofKind: 'flat', trim: '#e8a13c', w: 4 });
    P.house(ctx, -28, H(-28, 16), 16, { wall: '#e8a13c', roof: '#3f8ab8', roofKind: 'flat', trim: '#f5efe0', w: 3.6 });
    P.house(ctx, -8, H(-8, 30), 30, { wall: '#f5efe0', roof: '#3f8ab8', roofKind: 'flat', trim: '#e8a13c', w: 4 });
    P.house(ctx, 8, H(8, 32), 32, { wall: '#3f8ab8', roof: '#e8a13c', roofKind: 'flat', trim: '#2e3a48', w: 3.4 });
    P.wallRun(ctx, -20, H(-20, 24), 24, { len: 9, h: 1.4, body: '#e8d5ae', cap: '#3f8ab8', ry: 0.5 });
    // Palms on the west and north shores of the lake.
    for (const [x, z] of [[14, -30], [20, -32], [12, -22], [-20, -24], [24, -2], [-14, 28]] as const) {
      P.palm(ctx, x, H(x, z), z, { s: 1.05 });
    }
    // Fishing boats, lotus, ducks on the blue water.
    P.boat(ctx, 28, -0.25, -16, { len: 3.4, body: '#5a3a22', kind: 'row', ry: 0.7 });
    P.boat(ctx, 34, -0.25, -22, { len: 3.0, body: '#8a5f36', kind: 'sail', ry: 2.2 });
    P.lotus(ctx, 26, -0.25, -8, { n: 5, bloom: '#f2f2f2' });
    P.ducks(ctx, 32, -0.2, -12, { n: 3 });
    // Colossi flanking the approach to the temple.
    P.statue(ctx, -4, H(-4, -31), -31, { h: 2.6, body: '#a1764e' });
    P.statue(ctx, 17, H(17, -31), -31, { h: 2.6, body: '#a1764e' });
    // Craft stalls, crates, lanterns and a village cat.
    P.stall(ctx, -30, H(-30, 20), 20, { cloth: '#3f8ab8', cloth2: '#e8a13c' });
    P.cloth(ctx, 18, H(18, 22), 22, { w: 2.4, h: 1.4, hex: '#e8a13c', hex2: '#3f8ab8', ry: 0.7 });
    P.crates(ctx, -24, H(-24, 8), 8, { n: 4 });
    P.lanternPost(ctx, -24, H(-24, 11), 11, { color: '#e8a13c' });
    P.cat(ctx, 12, H(12, 26), 26, { hex: '#e8a13c' });
    lifeBirds(ctx.scope, [{ x: 24, y: 15, z: -16, r: 15, sp: 0.28 }, { x: -10, y: 17, z: 10, r: 16, sp: 0.22 }], '#f5f2e8');
    lifeFlags(ctx.scope, H, [{ x: -26, z: 11, hex: '#3f8ab8' }, { x: 8, z: 29, hex: '#e8a13c' }]);
  },
  dress: {
    palette: { leaf: ['#3a7a3a', '#6aaa4f'], trunk: '#7a6a52', bush: ['#3a7a3a', '#6aaa4f'], flowers: ['#e8a13c', '#3f8ab8', '#f2f2f2'], grass: [['#8a7a3a', '#c8a855'], ['#6b8a3a', '#b8c86a']], rock: '#b08a5a', critter: '#3f8ab8' },
    recipe: { form: 'palm', treeScale: [1.0, 1.4], props: ['matka', 'hay', 'boulder'], critters: 'birds', density: 0.9 },
  },
  grass: { colors: [['#8a7a3a', '#c8a855'], ['#6b8a3a', '#b8c86a']], count: 1900 },
};
