// Mont-Saint-Michel tidal island: sand flats, a tidal channel, a causeway,
// salt-meadow sheep, an apple orchard, half-timbered houses, gulls.
import type { Theme, BuildCtx } from '../kit/theme.ts';
import { lifeBirds, lifeFlags } from '../kit/theme.ts';
import * as P from './pieces.ts';
import { frame } from './london-frame.ts';
import { montSaintMichel } from './montsaintmichel-hero.ts';

/** Salt-meadow sheep: cream wool, grey face. */
function saltSheep(ctx: BuildCtx, x: number, z: number, ry = 0): void {
  const y = ctx.H(x, z);
  const fx = Math.sin(ry), fz = Math.cos(ry);
  for (const [e, f] of [[-1, -1], [-1, 1], [1, -1], [1, 1]] as const) {
    P.CY(ctx, 0.08, 0.09, 0.5, '#5a5a62', x + fx * e * 0.2 - fz * f * 0.15, y + 0.25, z + fz * e * 0.2 + fx * f * 0.15, 6);
  }
  P.SP(ctx, 0.5, '#efe8d8', x, y + 0.75, z, 1, 0.9, 1.3);
  P.SP(ctx, 0.2, '#5a5a62', x + fx * 0.6, y + 0.95, z + fz * 0.6);
  ctx.block(x, z, 0.8);
}

export const montsaintmichel: Theme = {
  id: 'montsaintmichel', seed: 2135,
  hour: 'morning', horizon: 'sea',
  sky: { top: '#4a90d4', horizon: '#e8e4d0', sunDir: [-0.4, 0.48, 0.78], cover: 0.4 },
  light: { sun: '#ffedc4', sunIntensity: 2.1, sky: '#c8d8ea', ground: '#8a7a5a', hemiIntensity: 0.9, fog: ['#dcd8c4', 90, 340] },
  backdrop: { kind: 'sea', colors: ['#5a7a8a', '#8aa0a8', '#c8d4d4'], treeLine: false },
  ground: { base: [0.68, 0.6, 0.46], vary: 0.08, arena: [0.7, 0.62, 0.46], path: [0.72, 0.64, 0.48] },
  terrain: { kind: 'flat', amp: 0.5 },
  water: { kind: 'river', dir: 'x', cz: 36, sky: '#9ac4d4', deep: '#3a5b6e', bridges: [12.8] },
  stories: [[10, 28], [-26, 10], [26, 14]],
  landmarkId: 'montsaintmichel', landmarkScale: 26,
  ownHero: true,
  hero(ctx: BuildCtx, x: number, z: number, y: number, face: number): void {
    frame(ctx, x, y, z, face, 14, montSaintMichel);
  },
  build(ctx: BuildCtx): void {
    const { H } = ctx;
    // Causeway across the tidal channel, running straight at the island (19.5, 54.7).
    P.bridge(ctx, 12.8, 0, ctx.riverZ(12.8), { len: 12, mat: '#a8a094', ry: 0.34 });
    for (const t of [27, 33, 40, 47] as const) {
      const x = 0.336 * t, z = 0.942 * t;
      if (Math.abs(z - ctx.riverZ(x)) < 6) continue;
      P.B(ctx, 3.0, 0.4, 7, '#b8ac98', x, H(x, z) + 0.2, z, 0.34);
    }
    // Half-timbered houses east and west.
    P.house(ctx, 28, H(28, 8), 8, { wall: '#e8d5ae', roof: '#7a4a3a', roofKind: 'gable', trim: '#4a2d15', w: 4.5 });
    P.house(ctx, -28, H(-28, 4), 4, { wall: '#e0cda6', roof: '#6a4432', roofKind: 'gable', trim: '#4a2d15', w: 4 });
    // Apple orchard beyond the channel.
    for (const [x, z] of [[-14, -26], [-6, -28], [2, -26], [-22, -20]] as const) {
      const y = H(x, z);
      P.blossom(ctx, x, y, z, { s: 0.95, petal: '#8ac86a' });
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2 + x;
        P.SP(ctx, 0.12, '#c8443a', x + Math.cos(a) * 0.8, y + 2.2 + (i % 2) * 0.4, z + Math.sin(a) * 0.8);
      }
    }
    ctx.block(-6, -27, 9);
    // Sheep grazing the salt meadows.
    saltSheep(ctx, 18, 24);
    saltSheep(ctx, -18, 18);
    saltSheep(ctx, 24, -6);
    lifeBirds(ctx.scope, [
      { x: 0, y: 15, z: 10, r: 16, sp: 0.3 }, { x: -16, y: 18, z: -10, r: 12, sp: 0.34 },
      { x: 18, y: 14, z: -4, r: 14, sp: 0.28 },
    ], '#f5f2e8');
    lifeFlags(ctx.scope, H, [{ x: -22, z: 14, hex: '#2f4a8a' }, { x: 22, z: 20, hex: '#f2f2f2' }]);
  },
  dress: {
    palette: { leaf: ['#3a7a3f', '#5d9a4e'], trunk: '#5c4530', bush: ['#3a7a3f', '#5d9a4e'], flowers: ['#f2f2f2', '#e8a13c', '#c86a8a'], grass: [['#5a8a45', '#9ac86a'], ['#4a7a35', '#8fce62']], rock: '#a8a094', critter: '#f5f2e8' },
    recipe: { form: 'round', treeScale: [1.0, 1.4], props: ['hedge', 'bloom', 'boulder'], critters: 'birds', density: 1.0 },
  },
  grass: { colors: [['#5a8a45', '#9ac86a'], ['#4a7a35', '#8fce62']], count: 2400 },
};
