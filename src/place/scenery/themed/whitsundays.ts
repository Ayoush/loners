// The Reef Beach: white silica sand, turquoise sea, coral reef, sea
// turtles, palms, and the red-and-yellow surf lifesaving flags + tower.
import type { Theme, BuildCtx } from '../kit/theme.ts';
import { lifeBirds, lifeFlags } from '../kit/theme.ts';
import * as P from './pieces.ts';
import { frame } from './london-frame.ts';
import { whitsundayIsland } from './whitsundays-hero.ts';

/** Green sea turtle: shell, head, four flippers. */
function turtle(ctx: BuildCtx, x: number, y: number, z: number, ry = 0): void {
  const fx = Math.sin(ry), fz = Math.cos(ry);
  P.SP(ctx, 0.42, '#4a7a44', x, y + 0.3, z, 1, 0.55, 1.25);
  P.SP(ctx, 0.34, '#6aaa5a', x, y + 0.42, z, 0.85, 0.4, 1.05);
  P.SP(ctx, 0.14, '#4a7a44', x + fx * 0.55, y + 0.3, z + fz * 0.55);
  for (const [e, f] of [[-1, 0.3], [1, 0.3], [-1, -0.4], [1, -0.4]] as const) {
    P.SP(ctx, 0.13, '#4a7a44', x + e * 0.45, y + 0.18, z + f * 0.5, 1.4, 0.35, 0.8);
  }
  ctx.block(x, z, 0.7);
}

/** Lifeguard tower: posts, hut, little roof, flag mast. */
function surfTower(ctx: BuildCtx, x: number, y: number, z: number, ry = 0): void {
  for (const [e, f] of [[-1, -1], [-1, 1], [1, -1], [1, 1]] as const) {
    P.CY(ctx, 0.09, 0.11, 2.0, '#5a3a22', x + e * 0.9, y + 1.0, z + f * 0.7, 6);
  }
  P.B(ctx, 2.4, 0.2, 1.8, '#7a5a3a', x, y + 2.0, z, ry);
  P.B(ctx, 2.0, 1.4, 1.5, '#2f6b8a', x, y + 2.8, z, ry);
  P.B(ctx, 2.1, 0.12, 1.6, '#f5f2e8', x, y + 3.55, z, ry);
  P.CY(ctx, 0.05, 0.05, 1.6, '#4a2d15', x + 0.8, y + 4.3, z, 5);
  P.B(ctx, 0.7, 0.4, 0.06, '#e84a5f', x + 1.15, y + 4.8, z, ry);
  ctx.block(x, z, 1.5);
}

export const whitsundays: Theme = {
  id: 'whitsundays', seed: 2122,
  sky: { top: '#2f8fd4', horizon: '#eaf4e0', sunDir: [0.3, 0.6, 0.72], cover: 0.2 },
  light: { sun: '#fff4d8', sunIntensity: 2.5, sky: '#cfe4f5', ground: '#c8b088', hemiIntensity: 0.9, fog: ['#dce8d4', 90, 340] },
  backdrop: { kind: 'sea', colors: ['#3f8a9a', '#6ab0b8', '#dce8d4'], treeLine: false, houses: false },
  ground: { base: [0.9, 0.84, 0.68], vary: 0.05, arena: [0.9, 0.84, 0.68], path: [0.88, 0.82, 0.66] },
  accents: { bloom: ['#e84a5f', '#f2d76a', '#f5efe0'], cloth: ['#e84a5f', '#f2d76a'] },
  terrain: { kind: 'flat', amp: 0.3 },
  water: { kind: 'sea', r: 36, sky: '#7adcd8', deep: '#1e7a8a' },
  landmarkId: 'reef', landmarkScale: 26, heroR: 60,
  ownHero: true,
  hero(ctx: BuildCtx, x: number, z: number, y: number, face: number): void {
    frame(ctx, x, y, z, face, 22, whitsundayIsland);
  },
  build(ctx: BuildCtx): void {
    const { H } = ctx;
    // Palms leaning over the silica.
    for (const [x, z] of [[-26, 8], [-20, 18], [24, 10], [28, -2], [12, 28], [-10, 30], [34, 14]] as const) {
      P.palm(ctx, x, H(x, z), z, { s: 1.0 + ((x * 7 + z * 3) % 5) * 0.07 });
    }
    // Turtles hauled out near the waterline.
    turtle(ctx, -14, H(-14, 30), 30, 0.5);
    turtle(ctx, 18, H(18, 28), 28, 2.4);
    turtle(ctx, 30, H(30, 20), 20, 1.8);
    // Lifeguard tower + red/yellow patrol flags + beach stall.
    surfTower(ctx, 8, H(8, 32), 32, 2.7);
    P.stall(ctx, -24, H(-24, -2), -2, { cloth: '#e84a5f', cloth2: '#f2d76a' });
    P.cloth(ctx, 20, H(20, -6), -6, { w: 2.4, h: 1.2, hex: '#2f6b8a', hex2: '#f5efe0', ry: 0.7 });
    P.boat(ctx, -26, -0.35, -47, { len: 5.2, body: '#f5f2e8', kind: 'sail', ry: 0.6 });
    P.boat(ctx, 30, -0.35, -44, { len: 4.4, body: '#2f6b8a', kind: 'sail', ry: 2.1 });
    P.boat(ctx, -10, -0.35, 38, { len: 3.6, body: '#e84a5f', kind: 'row', ry: 0.3 });
    P.boat(ctx, 12, -0.35, 40, { len: 3.0, body: '#f2d76a', kind: 'canoe', ry: 2.8 });
    lifeFlags(ctx.scope, H, [
      { x: -34, z: 22, hex: '#e84a5f' }, { x: -30, z: 24, hex: '#f2d76a' },
      { x: 34, z: 24, hex: '#e84a5f' }, { x: 30, z: 26, hex: '#f2d76a' },
    ]);
    lifeBirds(ctx.scope, [{ x: 0, y: 15, z: 28, r: 18, sp: 0.3 }], '#f5f2e8');
  },
  dress: {
    palette: { leaf: ['#3b8a44', '#5fc46a'], trunk: '#8a6a4a', bush: ['#2f7a3a', '#5fc46a'], flowers: ['#e84a5f', '#f2d76a', '#f5efe0'], grass: [['#6b9a4a', '#b8c86a'], ['#4a7a35', '#8fce62']], rock: '#d8ccb0', critter: '#ffffff' },
    recipe: { form: 'palm', treeScale: [1.0, 1.5], props: ['umbrella', 'surfboard', 'sandcastle'], critters: 'birds', density: 1.0 },
  },
  grass: { colors: [['#7aaa55', '#c8d88a'], ['#6b9a4a', '#b8c86a']], count: 2000 },
};
