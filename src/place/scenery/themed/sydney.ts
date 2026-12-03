// Sydney harbour park: harbour water, ferries, Moreton Bay figs,
// jacaranda, sandstone, kookaburras, beach umbrellas.
import type { Theme, BuildCtx } from '../kit/theme.ts';
import { lifeBirds, lifeFlags } from '../kit/theme.ts';
import * as P from './pieces.ts';
import { frame } from './london-frame.ts';
import { operaHouse } from './sydney-hero.ts';

/** Kookaburra perched on a stump: white body, brown wings, long beak. */
function kookaburra(ctx: BuildCtx, x: number, z: number, ry = 0): void {
  const y = ctx.H(x, z);
  const fx = Math.sin(ry), fz = Math.cos(ry);
  P.CY(ctx, 0.22, 0.28, 0.9, '#6b4a30', x, y + 0.45, z, 7);
  P.SP(ctx, 0.28, '#f2f0e6', x, y + 1.25, z, 1, 1.15, 1);
  P.SP(ctx, 0.17, '#f2f0e6', x + fx * 0.1, y + 1.6, z + fz * 0.1);
  P.B(ctx, 0.1, 0.08, 0.4, '#4a2d15', x + fx * 0.32, y + 1.58, z + fz * 0.32, ry);
  P.B(ctx, 0.3, 0.35, 0.1, '#8a6a4a', x - fz * 0.2, y + 1.25, z + fx * 0.2, ry);
  ctx.block(x, z, 0.5);
}

export const sydney: Theme = {
  id: 'sydney', seed: 2136,
  hour: 'noon', horizon: 'sea',
  sky: { top: '#2f8fd4', horizon: '#e8f0e0', sunDir: [0.35, 0.6, 0.72], cover: 0.28 },
  light: { sun: '#fff4d8', sunIntensity: 2.4, sky: '#cfe4f5', ground: '#8a7a55', hemiIntensity: 0.9, fog: ['#e0e4d0', 90, 340] },
  backdrop: { kind: 'sea', colors: ['#4a7a8a', '#7aa0a8', '#c4d4d4'], treeLine: false },
  ground: { base: [0.5, 0.56, 0.32], vary: 0.09, arena: [0.72, 0.64, 0.46], path: [0.7, 0.62, 0.44] },
  terrain: { kind: 'flat', amp: 0.2 },
  water: { kind: 'sea', r: 38, sky: '#7ad0d8', deep: '#1e6b7a' },
  landmarkId: 'operahouse', landmarkScale: 26, heroR: 60,
  ownHero: true,
  hero(ctx: BuildCtx, x: number, z: number, y: number, face: number): void {
    frame(ctx, x, y, z, face, 18, operaHouse);
  },
  build(ctx: BuildCtx): void {
    const { H } = ctx;
    // Ferries crossing the harbour.
    P.boat(ctx, 20, -0.35, 44, { len: 5.0, body: '#3d7a57', kind: 'ferry', ry: 0.4 });
    P.boat(ctx, -24, -0.35, 42, { len: 5.0, body: '#f5f2e8', kind: 'ferry', ry: 2.8 });
    // Moreton Bay figs shading the lawn.
    P.fig(ctx, -16, H(-16, 26), 26, { s: 1.5 });
    P.fig(ctx, 16, H(16, 28), 28, { s: 1.3 });
    P.fig(ctx, 30, H(30, 4), 4, { s: 1.2 });
    // Jacaranda row in purple bloom.
    for (const [x, z] of [[-28, -8], [-24, -16], [24, -14], [28, -6]] as const) {
      P.blossom(ctx, x, H(x, z), z, { s: 1.15, petal: '#8a6ad8' });
    }
    // Sandstone lookout walls.
    P.wallRun(ctx, -10, H(-10, 32), 32, { len: 10, h: 1.2, body: '#c8a878', cap: '#a88858', ry: 0.2 });
    P.wallRun(ctx, 24, H(24, -20), -20, { len: 10, h: 1.2, body: '#c8a878', cap: '#a88858', ry: 1.1 });
    // Beach umbrellas with towels.
    const umb: Array<[number, number, string]> = [[-8, 30, '#c8443a'], [8, 32, '#e8a13c'], [24, 24, '#2f6b8a']];
    for (const [x, z, hex] of umb) {
      const y = H(x, z);
      P.CY(ctx, 0.06, 0.06, 2.2, '#f5f2e8', x, y + 1.1, z, 6);
      P.CO(ctx, 1.3, 0.7, hex, x, y + 2.3, z, 8);
      P.B(ctx, 0.8, 0.08, 1.4, '#f2f2f2', x + 1.4, y + 0.06, z + 0.5, 0.5);
      ctx.block(x, z, 0.8);
    }
    kookaburra(ctx, -20, 20, 0.6);
    kookaburra(ctx, 20, 12, 2.4);
    lifeBirds(ctx.scope, [
      { x: 0, y: 15, z: 24, r: 15, sp: 0.3 }, { x: -12, y: 17, z: -6, r: 13, sp: 0.26 },
    ], '#f5f2e8');
    lifeFlags(ctx.scope, H, [{ x: -26, z: 12, hex: '#c8443a' }, { x: 26, z: 16, hex: '#e8d23c' }]);
  },
  dress: {
    palette: { leaf: ['#3a7a3f', '#5d9a4e'], trunk: '#6b4a30', bush: ['#2f7a3a', '#5fc46a'], flowers: ['#8a6ad8', '#e8a13c', '#f2f2f2'], grass: [['#4a7a35', '#8fce62'], ['#6b9a4a', '#b8c86a']], rock: '#c8a878', critter: '#f5f2e8' },
    recipe: { form: 'round', treeScale: [1.0, 1.5], props: ['umbrella', 'sandcastle', 'bloom'], critters: 'birds', density: 1.0 },
  },
  grass: { colors: [['#4a7a35', '#8fce62'], ['#6b9a4a', '#b8c86a']], count: 2400 },
};
