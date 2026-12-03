// The River Bridge: Thames embankment, red buses and black cabs,
// Victorian terraces, plane trees, red phone box, pigeons, benches.
// Landmark: towerbridge (south, over the river, on the story axis).
import type { Theme, BuildCtx } from '../kit/theme.ts';
import { lifeBirds, lifeFlags, lifeSmoke } from '../kit/theme.ts';
import * as P from './pieces.ts';
import { frame } from './london-frame.ts';
import { towerBridge } from './london-hero.ts';

/** Red phone box: glowing sign band, glass panes, cap. */
function phoneBox(ctx: BuildCtx, x: number, y: number, z: number, ry = 0): void {
  P.B(ctx, 1.0, 2.5, 1.0, '#c03028', x, y + 1.25, z, ry);
  P.B(ctx, 1.1, 0.25, 1.1, '#a02820', x, y + 2.6, z, ry);
  const c = Math.cos(ry), s = Math.sin(ry);
  for (const e of [-1, 1]) for (const f of [-1, 1]) {
    P.B(ctx, 0.6, 1.6, 0.06, '#cfe4f2', x + c * e * 0.3 + s * f * 0.51, y + 1.35, z - s * e * 0.3 + c * f * 0.51, ry);
  }
  ctx.block(x, z, 0.9);
}

/** Double-decker: red body, cream window band, white roof. */
function bus(ctx: BuildCtx, x: number, y: number, z: number, ry = 0): void {
  P.B(ctx, 5.2, 1.5, 2.0, '#c03028', x, y + 1.15, z, ry);
  P.B(ctx, 5.3, 0.9, 2.05, '#f2e8d0', x, y + 2.3, z, ry);
  P.B(ctx, 5.2, 0.9, 2.0, '#c03028', x, y + 3.2, z, ry);
  P.B(ctx, 5.3, 0.25, 2.05, '#e8e0d0', x, y + 3.75, z, ry);
  const c = Math.cos(ry), s = Math.sin(ry);
  for (const e of [-1.9, -0.6, 0.7, 2.0]) {
    P.B(ctx, 0.9, 0.7, 0.08, '#2e3a44', x + c * e + s * 1.04, y + 2.3, z - s * e + c * 1.04, ry);
  }
  for (const e of [-2, 2]) P.CY(ctx, 0.45, 0.45, 0.3, '#2e2a26', x + c * e, y + 0.45, z - s * e, 8);
  ctx.block(x, z, 3.0);
}

/** Black cab: tall dark body, lit roof sign. */
function cab(ctx: BuildCtx, x: number, y: number, z: number, ry = 0): void {
  P.B(ctx, 2.8, 1.1, 1.5, '#2e2e34', x, y + 0.85, z, ry);
  P.B(ctx, 2.6, 0.7, 1.4, '#2e2e34', x, y + 1.7, z, ry);
  P.B(ctx, 2.0, 0.5, 1.3, '#9ab8d0', x, y + 1.7, z, ry);
  P.B(ctx, 0.3, 0.18, 0.5, '#e8a13c', x, y + 2.15, z, ry);
  const c = Math.cos(ry), s = Math.sin(ry);
  for (const e of [-0.9, 0.9]) P.CY(ctx, 0.32, 0.32, 0.25, '#1e1e22', x + c * e, y + 0.32, z - s * e, 8);
  ctx.block(x, z, 1.8);
}

/** Park bench facing the river. */
function bench(ctx: BuildCtx, x: number, y: number, z: number, ry = 0): void {
  P.B(ctx, 1.8, 0.1, 0.5, '#3f6b4a', x, y + 0.55, z, ry);
  P.B(ctx, 1.8, 0.5, 0.1, '#3f6b4a', x - Math.sin(ry) * 0.25, y + 0.85, z - Math.cos(ry) * 0.25, ry);
  const c = Math.cos(ry), s = Math.sin(ry);
  for (const e of [-0.7, 0.7]) P.B(ctx, 0.12, 0.55, 0.5, '#2e2a26', x + c * e, y + 0.28, z - s * e, ry);
  ctx.block(x, z, 1.0);
}

const TERRACES: Array<[number, number, string]> = [
  [-14, -30, '#b0704f'], [-8, -31, '#e8dcc0'], [-2, -31, '#b0704f'],
  [13, -32, '#e8dcc0'], [20, -31, '#c08050'],
];

export const london: Theme = {
  id: 'london', seed: 2121,
  sky: { top: '#4a8fd4', horizon: '#e8e0cc', sunDir: [0.4, 0.42, 0.76], cover: 0.45 },
  light: { sun: '#ffedc4', sunIntensity: 2.0, sky: '#c4d4e8', ground: '#6a7a5a', hemiIntensity: 0.85, fog: ['#e0d8c4', 80, 320] },
  backdrop: { kind: 'city', colors: ['#7a8a94', '#9aa4a8', '#c8c4b4'], treeLine: false, houses: true },
  ground: { base: [0.44, 0.48, 0.32], vary: 0.1, arena: [0.66, 0.58, 0.44], path: [0.6, 0.54, 0.4] },
  terrain: { kind: 'flat', amp: 0.4 },
  water: { kind: 'lake', cx: 9.5, cz: -57.2, r: 17, rimFirst: true, sky: '#b0d4e0', deep: '#4f8fa8' },
  landmarkId: 'towerbridge', landmarkScale: 22,
  ownHero: true,
  hero(ctx: BuildCtx, x: number, z: number, y: number, face: number): void {
    frame(ctx, x, y, z, face, 11, towerBridge);
  },
  build(ctx: BuildCtx): void {
    const { H, scope } = ctx;
    // North: Victorian terrace row, slate roofs, chimney smoke.
    for (const [x, z, wall] of TERRACES) {
      P.house(ctx, x, H(x, z), z, { wall, roof: '#4a4a52', roofKind: 'gable', trim: '#f5f2e8', w: 5, d: 4, wallH: 2.6 });
    }
    lifeSmoke(scope, -8, H(-8, -31) + 4.4, -31, 'rgba(240,238,230,0.3)');
    lifeSmoke(scope, 13, H(13, -32) + 4.4, -32, 'rgba(240,238,230,0.3)');
    // Embankment road: double-decker + black cabs rolling east-west.
    bus(ctx, -12, H(-12, 18), 18, 0.06);
    cab(ctx, 8, H(8, 19), 19, -0.05);
    cab(ctx, 15, H(15, 18), 18, -0.05);
    // Embankment wall + lamp posts + benches facing the water.
    P.wallRun(ctx, -14, H(-14, 23), 23, { len: 12, h: 1.1, body: '#9a9486', cap: '#5a5a60' });
    P.wallRun(ctx, 12, H(12, 23), 23, { len: 12, h: 1.1, body: '#9a9486', cap: '#5a5a60' });
    P.lanternPost(ctx, -18, H(-18, 22), 22, { color: '#ffd88a' });
    P.lanternPost(ctx, 14, H(14, 22), 22, { color: '#ffd88a' });
    bench(ctx, -8, H(-8, 24), 24, Math.PI);
    bench(ctx, 6, H(6, 24), 24, Math.PI + 0.15);
    // Elizabeth Tower and the London Eye beyond the park trees.
    {
      const x = -46, z = -30, y = H(x, z);
      P.B(ctx, 4, 17, 4, '#d9c79c', x, y + 8.5, z);
      for (const yy of [4, 9, 14]) P.B(ctx, 4.4, 0.4, 4.4, '#b9a77c', x, y + yy, z);
      P.B(ctx, 4.7, 4.7, 4.7, '#e2d2a8', x, y + 19.3, z);
      P.B(ctx, 2.8, 2.8, 0.2, '#f5f0e0', x, y + 19.3, z + 2.4);
      P.CO(ctx, 3.0, 6, '#4f6a86', x, y + 24.5, z, 4, Math.PI / 4);
      P.wallRun(ctx, x, y, z + 9, { len: 8, h: 0.9, body: '#cbbf9c', cap: '#a89c7c' });
      ctx.block(x, z, 4);
      P.ferrisWheel(ctx, 40, H(40, -40), -40, { r: 9.5, colors: ['#f5f2ee', '#dfe6ee'] });
    }
    // Phone box + pigeons round the square.
    phoneBox(ctx, -4, H(-4, 26), 26, 0.3);
    for (const [x, z] of [[-2, 27], [-6, 28], [0, 25]] as const) {
      P.SP(ctx, 0.13, '#8a8a94', x, H(x, z) + 0.13, z, 1, 0.9, 1.2);
    }
    // Rowboats on the Thames reach under the bridge.
    P.boat(ctx, 3, -0.4, -52, { len: 3.2, body: '#5a3a22', kind: 'row', ry: 1.2 });
    P.boat(ctx, 16, -0.4, -62, { len: 3.6, body: '#c03028', kind: 'row', ry: 0.4 });
    // Plane trees east + west, park corner with stall.
    for (const [x, z] of [[-30, 3], [-28, -8], [26, 6], [28, -10], [-24, -20], [24, -20]] as const) {
      P.fig(ctx, x, H(x, z), z, { s: 1.15 });
    }
    P.stall(ctx, 30, H(30, 12), 12, { cloth: '#c03028', cloth2: '#f5f2e8' });
    P.cat(ctx, -24, H(-24, 2), 2, { hex: '#3a3a44' });
    lifeFlags(ctx.scope, H, [
      { x: -10, z: 24, hex: '#c03028' }, { x: 2, z: 25, hex: '#f5f2e8' }, { x: 12, z: 24, hex: '#2f4a8a' },
    ]);
    lifeBirds(scope, [{ x: -4, y: 8, z: 24, r: 8, sp: 0.5 }], '#8a8a94');
    lifeBirds(scope, [{ x: 0, y: 16, z: 28, r: 18, sp: 0.26 }], '#f5f2f2');
  },
  dress: {
    palette: { leaf: ['#3a7a3f', '#6cab55'], trunk: '#5a4a3a', bush: ['#3a7a3f', '#6cab55'], flowers: ['#c03028', '#f2f2f2', '#e8a13c'], grass: [['#3a7a3f', '#6cab55'], ['#4a8a4a', '#7cbf6a']], rock: '#8a8a86', critter: '#8a8a94' },
    recipe: { form: 'round', treeScale: [1.0, 1.5], props: ['hedge', 'woodpile', 'lobelia'], critters: 'birds', density: 1.0 },
  },
  grass: { colors: [['#3a7a3f', '#6cab55'], ['#4a8a4a', '#7cbf6a']], count: 2600 },
};
