// Dubai Creek: abra boats on the water, wind towers, souk stalls, dhows,
// palms, and the far supertall skyline.
import type { Theme, BuildCtx } from '../kit/theme.ts';
import { lifeBirds, lifeFlags, lifeSmoke } from '../kit/theme.ts';
import * as P from './pieces.ts';
import * as S from './masada-shapes.ts';

/** Wind-tower (barjeel) house: coral-stone walls, flat roof, open tower. */
function windTower(ctx: BuildCtx, x: number, y: number, z: number, wall: string): void {
  P.house(ctx, x, y, z, { wall, roof: '#8a7a5a', roofKind: 'flat', trim: '#5a4a30', w: 4 });
  const face = Math.atan2(-x, -z);
  P.B(ctx, 1.4, 2.6, 1.4, wall, x - Math.cos(face) * 0.8, y + 3.2, z + Math.sin(face) * 0.8, face);
  for (const [dx, dz] of [[0, 0.75], [0, -0.75]] as const) {
    P.B(ctx, 0.5, 1.6, 0.1, '#3a2c1e', x - Math.cos(face) * 0.8 + dx, y + 3.4, z + Math.sin(face) * 0.8 + dz, face);
  }
  P.B(ctx, 1.7, 0.25, 1.7, '#5a4a30', x - Math.cos(face) * 0.8, y + 4.6, z + Math.sin(face) * 0.8, face);
}

export const dubai: Theme = {
  id: 'dubai', seed: 2143,
  hour: 'noon',
  sky: { top: '#2f7fd4', horizon: '#cfe4ee', sunDir: [0.4, 0.55, 0.7], sunColor: '#fff6e8', cover: 0.18 },
  light: { sun: '#fff4d8', sunIntensity: 2.5, sky: '#cfe4f5', ground: '#b08a55', hemiIntensity: 0.8, fog: ['#e8dcc0', 90, 340] },
  backdrop: { kind: 'city', colors: ['#8a9aa8', '#b0bcc8', '#d8dee2'], treeLine: false, houses: false },
  ground: { base: [0.72, 0.58, 0.38], vary: 0.1, arena: [0.78, 0.62, 0.4], path: [0.74, 0.58, 0.36], ripples: true },
  terrain: { kind: 'flat', amp: 0.35 },
  water: { kind: 'river', dir: 'x', cz: -30, sky: '#5aa8c0', deep: '#1e5a6a' },
  landmarkId: 'burjkhalifa', ownHero: true, landmarkScale: 26,
  // Burj Khalifa: stepped, tapering glass tiers and a needle, with neighbouring towers.
  hero(ctx: BuildCtx, x: number, z: number, y: number, face: number): void {
    const f = S.frame(x, z, y, face);
    for (let i = 0; i < 15; i++) {
      const r = 5.4 * (1 - i * 0.052);
      S.cyl(ctx, f, 0, 0, -0.5 + i * 2.8, r * 0.95, r, 2.8, i % 2 ? '#a9c4d6' : '#8fb0c6', 6);
      S.cyl(ctx, f, 0, 0, 2 + i * 2.8, r * 1.03, r * 1.03, 0.25, '#e8e0d0', 6);
    }
    S.cone(ctx, f, 0, 0, 41.5, 0.7, 7, '#d8dee2', 6);
    S.tp(ctx, f, -12, 3, -0.5, 6, 6, 22, 0.9, '#8aa8bc');
    S.tp(ctx, f, 11, 4, -0.5, 6.5, 6, 17, 0.85, '#c8c0aa');
    S.tp(ctx, f, 18, -3, -0.5, 5, 5, 12, 0.9, '#9ab4c4');
    S.cone(ctx, f, 11, 4, 16, 1.6, 4, '#c8c0aa', 6);
    for (const [lx, lz, w, h, hex] of [[-26, -8, 5, 26, '#9ab4c4'], [-34, 2, 6, 15, '#c8c0aa'], [26, -10, 5, 30, '#8aa8bc'], [32, 2, 6, 18, '#b0bcc8'], [-19, -14, 4.5, 20, '#d8d0c0']] as const) {
      S.tp(ctx, f, lx, lz, -0.5, w, w, h, 0.8, hex);
    }
    ctx.block(x, z, 14);
  },
  build(ctx: BuildCtx): void {
    const { H } = ctx;
    // Wind towers east and south of the arena.
    windTower(ctx, 28, H(28, 4), 4, '#d9c39a');
    windTower(ctx, 24, H(24, 22), 22, '#c9b088');
    windTower(ctx, -28, H(-28, 2), 2, '#d9c39a');
    // Souk quarter west: stalls, cloth, crates, lanterns.
    P.stall(ctx, -26, H(-26, 12), 12, { cloth: '#c8443a', cloth2: '#f2d76a' });
    P.stall(ctx, -22, H(-22, 18), 18, { cloth: '#2e6b8a', cloth2: '#f5efe0' });
    P.cloth(ctx, -28, H(-28, 20), 20, { w: 2.6, h: 1.5, hex: '#c8443a', hex2: '#f2d76a', ry: 0.5 });
    P.crates(ctx, -24, H(-24, 8), 8, { n: 5 });
    P.cart(ctx, -18, H(-18, 24), 24, { load: '#c9a06a', ry: 0.8 });
    P.lanternPost(ctx, -26, H(-26, 16), 16, { color: '#e8a13c' });
    P.lanternPost(ctx, 26, H(26, 12), 12, { color: '#e86a3a' });
    // Abras crossing the creek, a dhowanchored mid-water.
    P.boat(ctx, -10, -0.35, -30, { len: 3.0, body: '#6b4423', kind: 'row', ry: 1.62 });
    P.boat(ctx, 2, -0.35, -31, { len: 3.0, body: '#8a5f36', kind: 'row', ry: 1.5 });
    P.boat(ctx, 14, -0.35, -29, { len: 4.2, body: '#5a3a22', kind: 'sail', ry: 0.3 });
    // Palms and a small green court south of the creek.
    for (const [x, z] of [[-14, -20], [20, -18], [-6, 28], [12, 30], [32, -10], [-34, -14]] as const) {
      P.palm(ctx, x, H(x, z), z, { s: 1.0 });
    }
    P.crops(ctx, 8, H(8, 26), 26, { kind: 'tea', rows: 3, cols: 5, step: 1.0 });
    P.cat(ctx, -16, H(-16, 18), 18, { hex: '#c9a06a' });
    lifeSmoke(ctx.scope, -24, H(-24, 14) + 0.6, 14);
    lifeBirds(ctx.scope, [{ x: 0, y: 17, z: -24, r: 18, sp: 0.26 }, { x: -14, y: 15, z: 12, r: 14, sp: 0.22 }], '#f5f2e8');
    lifeFlags(ctx.scope, H, [{ x: -28, z: 15, hex: '#2e6b8a' }, { x: 24, z: 19, hex: '#c8443a' }]);
  },
  dress: {
    palette: { leaf: ['#3a7a3a', '#6aaa4f'], trunk: '#7a6a52', bush: ['#3a7a3a', '#6aaa4f'], flowers: ['#e8a13c', '#c8443a', '#f2f2f2'], grass: [['#6b8a3a', '#b8c86a'], ['#4a7a35', '#8fce62']], rock: '#c8b088', critter: '#2e6b8a' },
    recipe: { form: 'palm', treeScale: [1.0, 1.4], props: ['matka', 'hay', 'crop'], critters: 'birds', density: 0.9 },
  },
  grass: { colors: [['#6b8a3a', '#b8c86a'], ['#4a7a35', '#8fce62']], count: 2000 },
};
