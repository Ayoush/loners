// The Red Centre: red sand, spinifex rings, desert oaks, ghost gums,
// kangaroos and emus. Uluru itself sits on the horizon only, viewed
// respectfully from afar — never climbed, never built on.
import * as THREE from 'three';
import type { Theme, BuildCtx } from '../kit/theme.ts';
import { lifeBirds } from '../kit/theme.ts';
import * as P from './pieces.ts';
import { frame } from './london-frame.ts';
import { uluruRock } from './uluru-hero.ts';

/** Red kangaroo from clay blobs, facing ry. */
function roo(ctx: BuildCtx, x: number, y: number, z: number, ry = 0): void {
  const fx = Math.sin(ry), fz = Math.cos(ry);
  P.SP(ctx, 0.42, '#a85a32', x, y + 0.85, z, 1, 1, 1.25);
  P.SP(ctx, 0.3, '#b86a3a', x - fx * 0.55, y + 0.55, z - fz * 0.55, 1, 0.9, 1);
  P.SP(ctx, 0.2, '#b86a3a', x + fx * 0.55, y + 1.35, z + fz * 0.55, 0.9, 1, 0.9);
  P.CO(ctx, 0.05, 0.28, '#b86a3a', x + fx * 0.5 - 0.08, y + 1.62, z + fz * 0.5, 5);
  P.CO(ctx, 0.05, 0.28, '#b86a3a', x + fx * 0.5 + 0.08, y + 1.62, z + fz * 0.5, 5);
  P.B(ctx, 0.14, 0.7, 0.14, '#8a4a28', x + 0.25, y + 0.45, z, ry);
  P.B(ctx, 0.14, 0.7, 0.14, '#8a4a28', x - 0.25, y + 0.45, z, ry);
  P.put(ctx, new THREE.CylinderGeometry(0.05, 0.13, 1.5, 6), '#8a4a28',
    x - fx * 1.1, y + 0.3, z - fz * 1.1, 1, 1, 1, ry, Math.PI / 2.3, 0);
  ctx.block(x, z, 0.8);
}

/** Emu: dark shaggy body, long neck, striped legs. */
function emu(ctx: BuildCtx, x: number, y: number, z: number, ry = 0): void {
  const fx = Math.sin(ry), fz = Math.cos(ry);
  P.SP(ctx, 0.38, '#4a3a30', x, y + 0.85, z, 1, 1.1, 1.3);
  P.CY(ctx, 0.09, 0.11, 0.8, '#4a3a30', x + fx * 0.35, y + 1.5, z + fz * 0.35, 6);
  P.SP(ctx, 0.14, '#4a3a30', x + fx * 0.4, y + 1.95, z + fz * 0.4);
  P.B(ctx, 0.1, 0.08, 0.22, '#c8b088', x + fx * 0.55, y + 1.92, z + fz * 0.55, ry);
  P.CY(ctx, 0.05, 0.05, 0.7, '#8a7a62', x + 0.12, y + 0.35, z, 5);
  P.CY(ctx, 0.05, 0.05, 0.7, '#8a7a62', x - 0.12, y + 0.35, z, 5);
  ctx.block(x, z, 0.6);
}

/** Spinifex ring: blonde spikes around a dry heart. */
function spinifex(ctx: BuildCtx, x: number, y: number, z: number): void {
  P.SP(ctx, 0.5, '#9a8a4a', x, y + 0.15, z, 1.3, 0.45, 1.3);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + x;
    P.CO(ctx, 0.1, 0.55, i % 2 ? '#b8a455' : '#8a7a3a',
      x + Math.cos(a) * 0.55, y + 0.4, z + Math.sin(a) * 0.55, 5);
  }
}

export const uluru: Theme = {
  id: 'uluru', seed: 2121,
  sky: { top: '#2f7fd4', horizon: '#f2c890', sunDir: [-0.6, 0.32, 0.6], sunColor: '#ffb060', cover: 0.2 },
  light: { sun: '#ffdf9e', sunIntensity: 2.3, sky: '#c8d8ec', ground: '#a05838', hemiIntensity: 0.7, fog: ['#e8b880', 90, 340] },
  backdrop: { kind: 'dunes', colors: ['#a85838', '#c87848', '#e8b880'], treeLine: false, houses: false },
  ground: { base: [0.68, 0.3, 0.14], vary: 0.12, arena: [0.72, 0.36, 0.2], path: [0.7, 0.33, 0.17], ripples: true },
  accents: { bloom: ['#e8e0cc', '#c86a8a', '#e8a13c'], cloth: ['#c8443a', '#f2d76a'] },
  terrain: { kind: 'dunes', amp: 0.7 },
  landmarkId: 'uluru', landmarkScale: 18, heroR: 60,
  ownHero: true,
  hero(ctx: BuildCtx, x: number, z: number, y: number, face: number): void {
    frame(ctx, x, y, z, face, 24, uluruRock);
  },
  build(ctx: BuildCtx): void {
    const { H } = ctx;
    // Ranger shade shelter north, well clear of the southern view corridor.
    P.pavilion(ctx, -4, H(-4, 34), 34, { r: 2.6, body: '#7a4a2a', roof: '#3f6b5a' });
    P.crates(ctx, 2, H(2, 32), 32, { n: 3 });
    // Ghost gums (pale trunks) west, desert oaks east.
    for (const [x, z] of [[-30, 6], [-34, -6], [-26, -14]] as const) {
      P.birch(ctx, x, H(x, z), z, { s: 1.4 });
    }
    for (const [x, z] of [[30, 2], [27, -10]] as const) {
      P.pine(ctx, x, H(x, z), z, { s: 1.2, leaf: '#4a6b3a' });
    }
    // Spinifex rings scattered on the sand.
    for (const [x, z] of [[-16, 24], [14, 26], [-22, -22], [22, -24], [36, -16], [-38, 14]] as const) {
      spinifex(ctx, x, H(x, z), z);
    }
    // Mobs: kangaroos east, emus west.
    roo(ctx, 24, H(24, 8), 8, 2.2);
    roo(ctx, 27, H(27, 5), 5, 2.6);
    roo(ctx, -26, H(-26, 20), 20, 1.1);
    emu(ctx, -24, H(-24, 2), 2, 0.6);
    emu(ctx, -21, H(-21, -2), -2, 1.4);
    emu(ctx, 16, H(16, -28), -28, 2.8);
    lifeBirds(ctx.scope, [{ x: 0, y: 22, z: -20, r: 24, sp: 0.18 }], '#3a2a22');
  },
  dress: {
    palette: { leaf: ['#4a6b3a', '#6a8a42'], trunk: '#d8ccb8', bush: ['#7a7a3a', '#a8a055'], flowers: ['#e8e0cc', '#c86a8a', '#e8a13c'], grass: [['#a88a3a', '#d8b855'], ['#8a7a35', '#c8a24a']], rock: '#a8542f', critter: '#e8a13c' },
    recipe: { form: 'tall', treeScale: [1.0, 1.4], props: ['boulder', 'yucca', 'erica'], critters: 'birds', density: 0.35 },
  },
  grass: { colors: [['#a88a3a', '#d8b855'], ['#8a7a35', '#c8a24a']], count: 1600 },
};
