// Paris park by the tower: Champ-de-Mars lawn, Haussmann rows, carousel,
// bakery cart, chestnut trees, Seine boats, tricolour flags.
import type { Theme, BuildCtx } from '../kit/theme.ts';
import { lifeBirds, lifeFlags } from '../kit/theme.ts';
import * as P from './pieces.ts';
import { frame } from './london-frame.ts';
import { eiffel } from './paris-hero.ts';

export const paris: Theme = {
  id: 'paris', seed: 2133,
  hour: 'golden', horizon: 'city',
  sky: { top: '#4a8fd4', horizon: '#f2d8b0', sunDir: [0.5, 0.4, 0.75], cover: 0.35 },
  light: { sun: '#ffe9c4', sunIntensity: 2.1, sky: '#c8d4e8', ground: '#6a7a52', hemiIntensity: 0.85, fog: ['#e2d4b8', 85, 330] },
  backdrop: { kind: 'city', colors: ['#8a8a96', '#a8a8b0', '#d0c8bc'], treeLine: false, houses: true },
  ground: { base: [0.44, 0.52, 0.3], vary: 0.09, arena: [0.66, 0.6, 0.44], path: [0.62, 0.56, 0.4] },
  terrain: { kind: 'flat', amp: 0.35 },
  water: { kind: 'river', dir: 'x', cz: -27, sky: '#a8c8d8', deep: '#3a5b6e', bridges: [-8, 12] },
  stories: [[8, 26], [-26, 12], [24, 16]],
  landmarkId: 'eiffel', landmarkScale: 24,
  ownHero: true,
  hero(ctx: BuildCtx, x: number, z: number, y: number, face: number): void {
    frame(ctx, x, y, z, face, 9, eiffel);
  },
  build(ctx: BuildCtx): void {
    const { H } = ctx;
    // Haussmann rows beyond the Seine.
    for (const x of [-16, 0, 16] as const) {
      P.house(ctx, x, H(x, -38), -38, { wall: '#e8dcc0', roof: '#5a5a66', roofKind: 'hip', trim: '#6b5a48', w: 7, floors: 2 });
    }
    // Bridges over the Seine and boats on it.
    P.bridge(ctx, -8, 0, -27, { len: 12, mat: '#c9b896' });
    P.bridge(ctx, 12, 0, -27, { len: 12, mat: '#c9b896' });
    P.boat(ctx, -2, -0.35, -27, { len: 4.2, body: '#3f6b8a', kind: 'house', ry: Math.PI / 2 });
    P.boat(ctx, 22, -0.35, -28, { len: 3.6, body: '#f5f2e8', kind: 'ferry', ry: Math.PI / 2 + 0.2 });
    // South: carousel with clay horses.
    {
      const x = -10, z = 28, y = H(x, z);
      P.CY(ctx, 2.2, 2.4, 0.4, '#7a3a4a', x, y + 0.2, z, 12);
      P.CY(ctx, 0.3, 0.3, 2.6, '#e8a13c', x, y + 1.5, z, 8);
      P.CO(ctx, 2.8, 1.4, '#2f4a8a', x, y + 3.5, z, 12);
      const cols = ['#c8443a', '#f2f2f2', '#e8a13c', '#3d7a57'];
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + 0.4;
        const px = x + Math.cos(a) * 1.5, pz = z + Math.sin(a) * 1.5;
        P.CY(ctx, 0.06, 0.06, 2.0, '#e8a13c', px, y + 1.3, pz, 6);
        P.SP(ctx, 0.32, cols[i]!, px, y + 0.9, pz, 1, 0.9, 1.4);
      }
      ctx.block(x, z, 2.8);
    }
    // Bakery cart and cafe tables.
    P.cart(ctx, 12, H(12, 24), 24, { body: '#5a7a4a', load: '#e8a13c' });
    for (const [x, z] of [[24, 6], [-24, 2]] as const) {
      const y = H(x, z);
      P.CY(ctx, 0.5, 0.5, 0.08, '#f5f2e8', x, y + 0.75, z, 8);
      P.CY(ctx, 0.06, 0.08, 0.75, '#4a2d15', x, y + 0.38, z, 6);
      P.SP(ctx, 0.3, '#7a3a4a', x + 0.9, y + 0.3, z + 0.3, 1, 0.7, 1);
      P.SP(ctx, 0.3, '#7a3a4a', x - 0.9, y + 0.3, z - 0.3, 1, 0.7, 1);
      ctx.block(x, z, 1.2);
    }
    // Chestnut trees around the lawn.
    for (const [x, z] of [[-18, -14], [18, -12], [30, 24], [-30, -6]] as const) {
      P.maple(ctx, x, H(x, z), z, { s: 1.15, leaf: '#4a8a3f' });
    }
    for (const [x, z] of [[10, -20], [-14, -22]] as const) {
      P.lanternPost(ctx, x, H(x, z), z, { color: '#e8a13c' });
    }
    // Morris advert column, riverside bouquiniste stalls and park benches.
    {
      const x = 20, z = 14, y = H(x, z);
      P.CY(ctx, 0.8, 0.85, 2.6, '#2f6b4a', x, y + 1.3, z, 12);
      P.CY(ctx, 0.95, 0.95, 0.35, '#e8d8b0', x, y + 2.7, z, 12);
      P.CO(ctx, 0.9, 0.7, '#2f6b4a', x, y + 3.2, z, 12);
      ctx.block(x, z, 1.1);
    }
    for (const [x, z] of [[-6, -22], [4, -23]] as const) P.stall(ctx, x, H(x, z), z, { cloth: '#2f6b4a', cloth2: '#e8d8b0' });
    for (const [x, z, r] of [[-26, 18, 0.4], [26, 20, -0.5]] as const) {
      const y = H(x, z);
      P.B(ctx, 1.8, 0.1, 0.5, '#3f6b4a', x, y + 0.55, z, r);
      P.B(ctx, 1.8, 0.5, 0.1, '#3f6b4a', x - Math.sin(r) * 0.25, y + 0.85, z - Math.cos(r) * 0.25, r);
      ctx.block(x, z, 1.1);
    }
    lifeFlags(ctx.scope, H, [
      { x: -20, z: 16, hex: '#2f4a8a' }, { x: -18, z: 18, hex: '#f2f2f2' }, { x: -16, z: 20, hex: '#c8443a' },
    ]);
    lifeBirds(ctx.scope, [{ x: 6, y: 16, z: 8, r: 16, sp: 0.26 }], '#3a3a44');
  },
  dress: {
    palette: { leaf: ['#3a7a3f', '#5d9a4e'], trunk: '#5c4530', bush: ['#3a7a3f', '#5d9a4e'], flowers: ['#c8443a', '#f2f2f2', '#e8a13c'], grass: [['#4a7a35', '#8fce62'], ['#3a6b30', '#7cc45e']], rock: '#a8a49a', critter: '#2f4a8a' },
    recipe: { form: 'round', treeScale: [1.0, 1.4], props: ['hedge', 'cypress', 'bloom'], critters: 'birds', density: 1.0 },
  },
  grass: { colors: [['#4a7a35', '#8fce62'], ['#3a6b30', '#7cc45e']], count: 2400 },
};
