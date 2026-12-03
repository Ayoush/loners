// Beijing hutong: grey brick walls, red doors, courtyard, locust trees,
// bicycles, lanterns, kites.
import * as THREE from 'three';
import type { Theme, BuildCtx } from '../kit/theme.ts';
import { lifeKites, lifeBirds } from '../kit/theme.ts';
import * as P from './pieces.ts';

export const beijing: Theme = {
  id: 'beijing', seed: 2103,
  hour: 'noon',
  sky: { top: '#5f9fd0', horizon: '#f2d8b0', sunDir: [0.5, 0.42, 0.75], sunColor: '#ffdf9e', cover: 0.5 },
  light: { sun: '#ffe9c4', sunIntensity: 2.1, sky: '#c8d4e8', ground: '#7a6a55', hemiIntensity: 0.85, fog: ['#e2d4b8', 80, 320] },
  backdrop: { kind: 'plain', colors: ['#7a8a72', '#9aa092', '#cfc8b4'], treeLine: false },
  ground: { base: [0.5, 0.52, 0.32], vary: 0.08, arena: [0.68, 0.55, 0.4], path: [0.6, 0.52, 0.38] },
  terrain: { kind: 'flat', amp: 0.4 },
  landmarkId: 'templeofheaven', landmarkScale: 26, heroR: 54, skirt: false,
  hero(ctx: BuildCtx, x: number, z: number, y: number, face: number): void {
    P.gate(ctx, x, y, z, { w: 14, h: 18, body: '#a8342e', trim: '#2f4a5a', ry: face });
    P.wallRun(ctx, x + 10, y, z, { len: 12, h: 3.4, body: '#8a8a86', cap: '#5a5a58', ry: face + Math.PI / 2 });
    P.wallRun(ctx, x - 10, y, z, { len: 12, h: 3.4, body: '#8a8a86', cap: '#5a5a58', ry: face + Math.PI / 2 });
  },
  build(ctx: BuildCtx): void {
    const { H } = ctx;
    // Grey hutong wall run with red-door houses behind.
    P.wallRun(ctx, -26, H(-26, 4), 4, { len: 18, h: 2.6, body: '#8a8a86', cap: '#5a5a58', ry: Math.PI / 2 });
    P.house(ctx, -31, H(-31, -6), -6, { wall: '#9a9a96', roof: '#5a5a58', roofKind: 'hip', trim: '#a8342e', w: 5 });
    P.house(ctx, -31, H(-31, 12), 12, { wall: '#9a9a96', roof: '#5a5a58', roofKind: 'hip', trim: '#a8342e', w: 5 });
    P.house(ctx, 24, H(24, 22), 22, { wall: '#a8a8a4', roof: '#4a4a48', roofKind: 'flat', trim: '#a8342e', w: 6 });
    P.house(ctx, -14, H(-14, -30), -30, { wall: '#9a9a96', roof: '#5a5a58', roofKind: 'gable', trim: '#a8342e' });
    // Locust trees and courtyard well.
    P.fig(ctx, 20, H(20, -16), -16, { s: 1.1 });
    P.fig(ctx, -8, H(-8, 22), 22, { s: 1.0 });
    P.fig(ctx, 30, H(30, 2), 2, { s: 0.9 });
    P.well(ctx, 12, H(12, 22), 22, { stone: '#8a8a86', roof: '#3f6b5a' });
    // Bicycles leaning by the wall.
    for (const [x, z, ry] of [[-24, 8, 0.4], [-23, 10.5, 0.5]] as const) {
      const y = H(x, z);
      for (const e of [-0.55, 0.55]) {
        P.put(ctx, new THREE.TorusGeometry(0.42, 0.05, 6, 14), '#2e3a44', x + Math.cos(ry) * e, y + 0.45, z - Math.sin(ry) * e, 1, 1, 1, ry);
      }
      P.B(ctx, 0.08, 0.08, 1.1, '#2e3a44', x, y + 0.7, z, ry + 0.3);
      P.B(ctx, 0.3, 0.06, 0.25, '#6b4423', x - Math.cos(ry) * 0.5, y + 1.0, z + Math.sin(ry) * 0.5, ry);
    }
    for (const [x, z] of [[10, -24], [14, -18], [-10, -24], [18, 16], [-20, 26]] as const) {
      P.lanternPost(ctx, x, H(x, z), z, { color: '#d8443a' });
    }
    P.pavilion(ctx, 28, H(28, -20), -20, { r: 2.0, body: '#a8342e', roof: '#2f4a5a' });
    lifeKites(ctx.scope, [{ x: -12, y: 17, z: -20 }, { x: 8, y: 19, z: -26 }, { x: 22, y: 16, z: 6 }], ['#e86a5a', '#2f6b8a', '#e8a13c']);
    lifeBirds(ctx.scope, [{ x: 0, y: 18, z: 20, r: 14, sp: 0.22 }], '#3a3a44');
  },
  custom(ctx: BuildCtx): void {
    const { H } = ctx;
    const ok = (x: number, z: number): boolean => ctx.clear(x, z, 2);
    // Hutong lane: lanterns, red-door courtyards, ginkgo and cypress, kites above.
    for (const [x, z] of [[-30, -22], [32, -8], [34, 14], [-34, 24], [6, 34]] as const) if (ok(x, z)) P.house(ctx, x, H(x, z), z, { wall: '#9a9a96', roof: '#5a5a58', roofKind: 'hip', trim: '#a8342e', w: 5 });
    for (const [x, z] of [[-34, -8], [26, 28], [-6, -38], [36, -22], [-22, 36]] as const) if (ok(x, z)) { P.maple(ctx, x, H(x, z), z, { s: 1.2, leaf: '#e8c04a' }); ctx.block(x, z, 1.4); }
    for (const [x, z] of [[36, 2], [-36, 14], [12, 36]] as const) if (ok(x, z)) P.juniper(ctx, x, H(x, z), z, { s: 1.3 });
    for (const [x, z] of [[-16, 34], [18, 32], [26, -30], [-28, -16], [30, 20]] as const) if (ok(x, z)) P.lanternPost(ctx, x, H(x, z), z, { color: '#d8443a' });
    if (ok(22, 30)) P.stall(ctx, 22, H(22, 30), 30, { cloth: '#d8443a', cloth2: '#f2d76a' });
    if (ok(-18, 30)) P.stall(ctx, -18, H(-18, 30), 30, { cloth: '#2f6b8a', cloth2: '#f5efe0' });
    if (ok(-12, 26)) P.cart(ctx, -12, H(-12, 26), 26, { body: '#c8c8cc', ry: 1.2 });
    for (const [x, z] of [[8, -34], [-24, -30]] as const) if (ok(x, z)) P.statue(ctx, x, H(x, z), z, { h: 1.6, body: '#9a9a96' });
  },
  dress: {
    palette: { leaf: ['#3a6b3a', '#5d9a4e'], trunk: '#5c4530', bush: ['#3a6b3a', '#5d9a4e'], flowers: ['#c8443a', '#f2f2f2', '#e8a13c'], grass: [['#4a7a35', '#8fce62'], ['#3a6b30', '#7cc45e']], rock: '#8a8a86', critter: '#d8443a' },
    recipe: { form: 'round', forms: [{ form: 'round', weight: 3 }, { form: 'juniper', weight: 2 }, { form: 'poplar', weight: 1 }], treeScale: [1.1, 1.6], props: ['hedge', 'cypress', 'bloom'], critters: 'birds', density: 1.2 },
  },
  grass: { colors: [['#4a7a35', '#8fce62'], ['#3a6b30', '#7cc45e']], count: 2400 },
};
