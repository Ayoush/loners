// The Lake of Galilee: blue water, fishing boats, eucalyptus, banana
// groves, green hills, olive trees, and storks overhead.
import type { Theme, BuildCtx } from '../kit/theme.ts';
import { lifeBirds } from '../kit/theme.ts';
import * as P from './pieces.ts';
import * as S from './masada-shapes.ts';

/** White stork standing in the shallows: body, neck, red beak and legs. */
function stork(ctx: BuildCtx, x: number, y: number, z: number, ry = 0): void {
  const fx = Math.sin(ry), fz = Math.cos(ry);
  P.SP(ctx, 0.3, '#f2f2ea', x, y + 0.75, z, 1, 1.1, 1.3);
  P.B(ctx, 0.5, 0.12, 0.3, '#2e2e34', x - fx * 0.25, y + 0.85, z - fz * 0.25, ry);
  P.CY(ctx, 0.07, 0.09, 0.6, '#f2f2ea', x + fx * 0.3, y + 1.2, z + fz * 0.3, 6);
  P.SP(ctx, 0.11, '#f2f2ea', x + fx * 0.36, y + 1.55, z + fz * 0.36);
  P.B(ctx, 0.09, 0.08, 0.3, '#c8443a', x + fx * 0.55, y + 1.53, z + fz * 0.55, ry);
  P.CY(ctx, 0.035, 0.035, 0.6, '#c8443a', x + 0.1, y + 0.3, z, 5);
  P.CY(ctx, 0.035, 0.035, 0.6, '#c8443a', x - 0.1, y + 0.3, z, 5);
  ctx.block(x, z, 0.5);
}

/** Eucalyptus: tall pale trunk peeling in strips, sage canopy. */
function eucalyptus(ctx: BuildCtx, x: number, y: number, z: number, s = 1.2): void {
  P.CY(ctx, 0.16 * s, 0.26 * s, 3.4 * s, '#d8ccb8', x, y + 1.65 * s, z, 7);
  P.B(ctx, 0.3 * s, 1.1 * s, 0.06, '#8a6a4a', x, y + 1.6 * s, z + 0.22 * s);
  P.SP(ctx, 1.2 * s, '#7a9a6a', x, y + 4.0 * s, z, 1.25, 0.85, 1.25);
  P.SP(ctx, 0.8 * s, '#8aaa76', x + 0.7 * s, y + 3.5 * s, z + 0.4 * s);
  ctx.block(x, z, 0.5);
}

export const galilee: Theme = {
  id: 'galilee', seed: 2125,
  stories: [[-14, -22], [-28, 8], [26, 12]],
  hour: 'noon',
  sky: { top: '#3a90d4', horizon: '#e8ecd8', sunDir: [0.45, 0.55, 0.6], cover: 0.3 },
  light: { sun: '#fff4d8', sunIntensity: 2.3, sky: '#cfe0f5', ground: '#7a8a55', hemiIntensity: 0.85, fog: ['#d8e0c0', 90, 340] },
  backdrop: { kind: 'hills', colors: ['#4a7a44', '#6a9a55', '#c8d8a8'], treeLine: false, houses: false },
  ground: { base: [0.42, 0.52, 0.26], vary: 0.1, arena: [0.5, 0.55, 0.32], path: [0.48, 0.53, 0.3] },
  accents: { bloom: ['#f2d76a', '#e87a9a', '#f5efe0'], cloth: ['#2f6b8a', '#f2d76a'] },
  terrain: { kind: 'hills', amp: 0.3 },
  water: { kind: 'lake', cx: 8, cz: -36, r: 13, sky: '#8ad4e0', deep: '#2a6b9a' },
  landmarkId: 'galilee', ownHero: true, landmarkScale: 18, heroR: 60,
  // Mount Arbel: green olive-covered hill with a pale limestone cliff face, harbour village below.
  hero(ctx: BuildCtx, x: number, z: number, y: number, face: number): void {
    const f = S.frame(x, z, y, face);
    S.tp(ctx, f, 0, -6, -0.8, 54, 26, 8, 0.74, '#5a9a45'); // lower green slopes
    S.tp(ctx, f, 0, -6, 7.2, 38, 19, 5.5, 0.9, '#c2b494'); // pale limestone cliff
    S.tp(ctx, f, 0, -6, 12.7, 35, 17, 4, 0.68, '#6aaa50'); // green crown
    S.ball(ctx, f, -30, -6, -1, 12, '#6aa850', 1.5, 0.9, 1.1);
    S.ball(ctx, f, 31, -6, -1, 13, '#4f8a40', 1.5, 0.85, 1.1);
    for (let i = 0; i < 9; i++) { // olive trees on the slope
      const lx = -16 + i * 4 + (i % 2) * 1.5, lz = 9 + (i % 3) * 1.4;
      S.cyl(ctx, f, lx, lz, 0, 0.2, 0.3, 1.6, '#6a5a44', 6);
      S.ball(ctx, f, lx, lz, 2.4, 1.7, i % 2 ? '#7a9a55' : '#8aa862', 1.3, 0.85, 1.3);
    }
    for (let i = 0; i < 5; i++) { // whitewashed fishing village
      const lx = -12 + i * 6.2, lz = 14 + (i % 2) * 2.2, [hx, hz] = S.wxz(f, lx, lz);
      P.house(ctx, hx, y, hz, { wall: '#f2ead8', roof: i % 2 ? '#c86a3a' : '#b8503a', roofKind: 'hip', w: 3.6, trim: '#2f6b8a' });
    }
    const [bx, bz] = S.wxz(f, -4, 19);
    P.palm(ctx, bx, y, bz, { s: 1.3 });
    ctx.block(x, z, 22);
  },
  build(ctx: BuildCtx): void {
    const { H } = ctx;
    // Fishing boats riding on the blue lake.
    P.boat(ctx, 4, -0.25, -32, { len: 4.0, body: '#2f6b8a', kind: 'sail', ry: 0.6 });
    P.boat(ctx, 12, -0.25, -38, { len: 3.6, body: '#8a5f36', kind: 'row', ry: 2.4 });
    P.boat(ctx, 8, -0.25, -44, { len: 3.2, body: '#c86a3a', kind: 'row', ry: 1.2 });
    // Eucalyptus windbreak west, banana grove east, olives north.
    for (const [x, z] of [[-30, 4], [-34, 12], [-28, -6]] as const) {
      eucalyptus(ctx, x, H(x, z), z, 1.2 + ((x + z) % 3) * 0.05);
    }
    for (const [x, z] of [[30, -2], [34, 6], [28, 12]] as const) {
      P.banana(ctx, x, H(x, z), z, { s: 1.2 });
    }
    for (const [x, z] of [[-6, 32], [4, 34], [14, 30]] as const) {
      P.maple(ctx, x, H(x, z), z, { s: 1.1, leaf: '#7a8a5a' });
    }
    // Storks in the shallows and circling high.
    stork(ctx, -2, H(-2, -24), -24, 2.8);
    stork(ctx, 20, H(20, -28), -28, 1.9);
    P.stall(ctx, -22, H(-22, 20), 20, { cloth: '#2f6b8a', cloth2: '#f5efe0' });
    P.crates(ctx, -18, H(-18, 22), 22, { n: 3 });
    lifeBirds(ctx.scope, [
      { x: -10, y: 18, z: -10, r: 20, sp: 0.22 },
      { x: 20, y: 22, z: 10, r: 16, sp: 0.18 },
    ], '#f2f2ea');
  },
  dress: {
    palette: { leaf: ['#3b8a44', '#5fc46a'], trunk: '#8a6a4a', bush: ['#2f7a3a', '#e8a13c'], flowers: ['#f2d76a', '#e87a9a', '#f5efe0'], grass: [['#4a7a35', '#8fce62'], ['#6b9a4a', '#b8c86a']], rock: '#a89880', critter: '#ffffff' },
    recipe: { form: 'tall', treeScale: [1.1, 1.6], props: ['banana', 'hedge', 'crop'], critters: 'birds', density: 0.7 },
  },
  grass: { colors: [['#4a7a35', '#8fce62'], ['#6b9a4a', '#b8c86a']], count: 2400 },
};
