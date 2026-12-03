// Thanjavur: granite vimana tower, coconut and banana groves, green paddy,
// kolam patterns, temple tank, bullock cart.
import * as THREE from 'three';
import type { Theme, BuildCtx } from '../kit/theme.ts';
import { lifeBirds, lifeFlags } from '../kit/theme.ts';
import * as P from './pieces.ts';

export const thanjavur: Theme = {
  id: 'thanjavur', seed: 2102,
  hour: 'noon',
  sky: { top: '#2f7fd0', horizon: '#f2e4bc', sunDir: [-0.35, 0.55, 0.75], cover: 0.5 },
  light: { sun: '#fff2cc', sunIntensity: 2.2, sky: '#cfe0f5', ground: '#5f7a45', hemiIntensity: 0.85, fog: ['#e4e4c4', 80, 320] },
  backdrop: { kind: 'plain', colors: ['#5a7a4a', '#7a9a68', '#c8d0b4'], treeLine: false },
  ground: { base: [0.36, 0.5, 0.24], vary: 0.12, arena: [0.7, 0.55, 0.36], path: [0.6, 0.5, 0.3], puddles: true },
  terrain: { kind: 'flat', amp: 0.45 },
  water: { kind: 'pond', cx: -26, cz: 18, r: 8, sky: '#b8d8d0', deep: '#2e6b62' },
  landmarkId: 'brihadisvara', landmarkScale: 26, heroR: 54, skirt: false,
  hero(ctx: BuildCtx, x: number, z: number, y: number): void {
    P.tower(ctx, x, y, z, { r: 3.2, h: 19, body: '#8a8078', top: '#e8a13c', topKind: 'dome' });
    P.house(ctx, x + 7, y, z + 3, { wall: '#9a8a72', roof: '#6a5a48', roofKind: 'flat', w: 5, d: 4 });
    P.house(ctx, x - 7, y, z + 3, { wall: '#9a8a72', roof: '#6a5a48', roofKind: 'flat', w: 5, d: 4 });
  },
  build(ctx: BuildCtx): void {
    const { H } = ctx;
    // Temple tank with lotus.
    P.lotus(ctx, -26, -0.25, 18, { n: 7, bloom: '#f2f2f2' });
    P.wallRun(ctx, -26, H(-26, 26.5), 26.5, { len: 12, h: 0.8, body: '#8a8078', cap: '#6a625a' });
    // Coconut and banana groves.
    for (const [x, z] of [[24, -10], [30, -2], [18, -18], [-32, -8], [-20, -20], [32, 12]] as const) {
      P.palm(ctx, x, H(x, z), z, { s: 0.9 + (x % 3) * 0.15 });
    }
    for (const [x, z] of [[-14, 28], [12, 30], [26, 24]] as const) P.banana(ctx, x, H(x, z), z, { s: 1.1 });
    // Paddy plots.
    P.crops(ctx, 26, H(26, -22), -22, { kind: 'paddy', rows: 5, cols: 7 });
    P.crops(ctx, -8, H(-8, 32), 32, { kind: 'paddy', rows: 4, cols: 6 });
    // Bullock cart, houses, kolam rings, drums.
    P.cart(ctx, 25, H(25, 14), 14, { load: '#d9b45a', ry: 1.2 });
    P.house(ctx, -34, H(-34, -16), -16, { wall: '#e8d5ae', roof: '#a8443a', roofKind: 'gable' });
    P.house(ctx, 20, H(20, -32), -32, { wall: '#d9c39a', roof: '#8a5f36', roofKind: 'hip' });
    {
      const x = 10, z = -22, y = H(x, z);
      for (const r of [1.2, 2.0, 2.8]) {
        P.put(ctx, new THREE.TorusGeometry(r, 0.06, 5, 28), '#f5f2e8', x, y + 0.06, z, 1, 1, 1, 0, Math.PI / 2);
      }
    }
    P.drums(ctx, 20, H(20, 18), 18, { n: 3 });
    P.ducks(ctx, -24, -0.2, 16, { n: 3 });
    lifeBirds(ctx.scope, [{ x: -10, y: 15, z: 0, r: 18, sp: 0.28 }], '#4a4a52');
    lifeFlags(ctx.scope, H, [{ x: -22, z: 12, hex: '#e8a13c' }, { x: 18, z: -14, hex: '#f2d76a' }]);
  },
  custom(ctx: BuildCtx): void {
    const { H } = ctx;
    const ok = (x: number, z: number): boolean => ctx.clear(x, z, 2);
    // Coconut and banana groves thicken, temple-festival lamps, kolam and cows.
    for (const [x, z] of [[36, -20], [-36, -2], [-30, 30], [4, 36], [38, 4], [-16, -34], [14, -36]] as const) if (ok(x, z)) { P.palm(ctx, x, H(x, z), z, { s: 1.1 + (x % 2) * 0.2 }); ctx.block(x, z, 1.2); }
    for (const [x, z] of [[-6, 36], [30, 32], [-22, 34], [34, -12]] as const) if (ok(x, z)) P.banana(ctx, x, H(x, z), z, { s: 1.2 });
    for (const [x, z] of [[-4, 24], [8, 26], [30, -26]] as const) if (ok(x, z)) P.buffalo(ctx, x, H(x, z), z, { ry: x * 0.2 });
    for (const [x, z] of [[16, 26], [-12, 22], [28, -16], [-30, -26]] as const) if (ok(x, z)) P.lanternPost(ctx, x, H(x, z), z, { color: '#e8a13c' });
    if (ok(-34, 4)) P.house(ctx, -34, H(-34, 4), 4, { wall: '#f2e4c4', roof: '#b8603a', roofKind: 'thatch', w: 4 });
    if (ok(34, 20)) P.house(ctx, 34, H(34, 20), 20, { wall: '#e8c8a0', roof: '#8a5f36', roofKind: 'thatch', w: 4 });
    if (ok(30, -34)) P.stall(ctx, 30, H(30, -34), -34, { cloth: '#e84a5f', cloth2: '#f2d76a' });
    if (ok(-18, 30)) P.stall(ctx, -18, H(-18, 30), 30, { cloth: '#2f8a5f', cloth2: '#f5efe0' });
  },
  dress: {
    palette: { leaf: ['#2f7a35', '#5fb455'], trunk: '#6b5a42', bush: ['#2f7a35', '#5fb455'], flowers: ['#f2f2f2', '#e87a9a', '#f2d76a'], grass: [['#3a8a3a', '#7cc465'], ['#2f7a35', '#5fb455']], rock: '#8a8078', critter: '#ffffff' },
    recipe: { form: 'palm', forms: [{ form: 'coconut', weight: 3 }, { form: 'palm', weight: 1 }, { form: 'banana', weight: 2 }, { form: 'round', weight: 1 }], treeScale: [1.0, 1.5], props: ['lilytub', 'kash', 'jute'], critters: 'birds', density: 1.0 },
  },
  grass: { colors: [['#3a8a3a', '#7cc465'], ['#2f7a35', '#5fb455']], count: 2000 },
};
