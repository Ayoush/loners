// Manaus river forest: pink opera house with teal dome, giant kapok
// trees, stilt houses, giant water lilies, canoes, macaws.
// Landmark: teatroamazonas.
import type { Theme, BuildCtx } from '../kit/theme.ts';
import { lifeBirds, lifeSmoke } from '../kit/theme.ts';
import * as P from './pieces.ts';
import { frame } from './london-frame.ts';
import { teatro } from './manaus-hero.ts';

export const manaus: Theme = {
  id: 'manaus', seed: 2120,
  sky: { top: '#2f8ad4', horizon: '#f2e4bc', sunDir: [0.4, 0.5, 0.74], cover: 0.4 },
  light: { sun: '#fff0c8', sunIntensity: 2.1, sky: '#cfe0f5', ground: '#3f6b35', hemiIntensity: 0.95, fog: ['#d8e0c8', 65, 290] },
  backdrop: { kind: 'forest', colors: ['#2f6b3a', '#4a8a52', '#a8c4a0'], treeLine: false },
  ground: { base: [0.32, 0.44, 0.22], vary: 0.14, arena: [0.68, 0.55, 0.38], path: [0.58, 0.48, 0.3], puddles: true },
  terrain: { kind: 'flat', amp: 0.5 },
  water: { kind: 'river', cz: 28, sky: '#9ac4b8', deep: '#2a4a4a' },
  landmarkId: 'teatroamazonas', landmarkScale: 20,
  ownHero: true,
  hero(ctx: BuildCtx, x: number, z: number, y: number, face: number): void {
    frame(ctx, x, y, z, face, 14, teatro);
  },
  build(ctx: BuildCtx): void {
    const { H, scope, riverZ } = ctx;
    // North: pink opera house + ticket stall + drums.
    P.house(ctx, -28, H(-28, -8), -8, { wall: '#e86a8a', roof: '#2f8a7a', roofKind: 'dome', w: 7, d: 6, wallH: 3.4 });
    P.stall(ctx, -20, H(-20, -12), -12, { cloth: '#e86a8a', cloth2: '#f5efe0' });
    P.drums(ctx, -24, H(-24, 2), 2, { n: 3 });
    // East + west: giant kapok figs + banana grove.
    for (const [x, z, s] of [[-18, 12, 1.8], [18, 14, 2.0], [-8, -22, 1.7], [26, -10, 1.6], [-32, -2, 1.5]] as const) {
      P.fig(ctx, x, H(x, z), z, { s });
    }
    for (const [x, z] of [[-12, -18], [22, -20], [30, -18]] as const) P.banana(ctx, x, H(x, z), z, { s: 1.1 });
    // South riverbank: stilt houses + canoes + giant water lilies.
    P.stiltHouse(ctx, -32, H(-32, 20), 20, { s: 1.0, wall: '#c9a06a', roof: '#5a7a3a' });
    P.stiltHouse(ctx, 30, H(30, 18), 18, { s: 0.9, wall: '#d9b45a', roof: '#8a5f36' });
    P.lotus(ctx, -8, -0.35, riverZ(-8), { n: 6, bloom: '#f2f2f2' });
    P.lotus(ctx, 10, -0.35, riverZ(10), { n: 5, bloom: '#e87a9a' });
    P.boat(ctx, -16, -0.35, riverZ(-16), { len: 3.6, body: '#5a3a22', kind: 'canoe', ry: 0.3 });
    P.boat(ctx, 2, -0.35, riverZ(2), { len: 4.0, body: '#6b4423', kind: 'row', ry: 1.4 });
    P.boat(ctx, 20, -0.35, riverZ(20), { len: 3.2, body: '#7a4a2a', kind: 'canoe', ry: 0.8 });
    P.crates(ctx, 24, H(24, 22), 22, { n: 3 });
    // Morning mist over the water; macaws crossing the canopy.
    lifeSmoke(scope, 0, 0.2, riverZ(0) + 1, 'rgba(240,246,240,0.35)');
    P.macaw(ctx, -20, H(-20, 8) + 1.2, 8, { hex: '#c8443a' });
    P.macaw(ctx, 16, H(16, 10) + 1.4, 10, { hex: '#2f6b8a' });
    P.macaw(ctx, 4, H(4, 24) + 1.1, 24, { hex: '#e8a13c' });
    P.cloth(ctx, 12, H(12, 20), 20, { w: 2.6, h: 1.5, hex: '#e8a13c', hex2: '#c8443a', ry: 0.8 });
    lifeBirds(ctx.scope, [{ x: 0, y: 16, z: 10, r: 18, sp: 0.3 }], '#c8443a');
  },
  dress: {
    palette: { leaf: ['#2f7a35', '#5fb455'], trunk: '#5f4632', bush: ['#2f7a35', '#5fb455'], flowers: ['#e84a5f', '#f5efe0', '#f2a33a'], grass: [['#2f7a35', '#6ab855'], ['#3a8a3a', '#7cc465']], rock: '#7a7a6a', critter: '#e84a5f' },
    recipe: { form: 'baobab', treeScale: [1.2, 1.7], props: ['banana', 'coconut', 'bloom'], critters: 'butterflies', density: 1.0 },
  },
  grass: { colors: [['#2f7a35', '#6ab855'], ['#3a8a3a', '#7cc465']], count: 2400 },
};
