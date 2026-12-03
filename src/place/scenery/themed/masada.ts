// The Dead Sea Shore: white salt crusts, turquoise water, tan desert
// cliffs, date palms, and Nubian ibex below the Masada plateau.
import * as THREE from 'three';
import type { Theme, BuildCtx } from '../kit/theme.ts';
import { lifeBirds, lifeSmoke } from '../kit/theme.ts';
import * as P from './pieces.ts';
import * as S from './masada-shapes.ts';

/** Salt cluster: white crusts and shards on the shore. */
function salt(ctx: BuildCtx, x: number, y: number, z: number): void {
  P.SP(ctx, 0.9, '#f2f0e4', x, y + 0.15, z, 1.4, 0.35, 1.2);
  P.SP(ctx, 0.5, '#ffffff', x + 0.8, y + 0.2, z + 0.4, 1.2, 0.5, 1);
  P.SP(ctx, 0.4, '#e4e0d0', x - 0.7, y + 0.18, z - 0.3);
  P.CO(ctx, 0.12, 0.7, '#ffffff', x + 0.2, y + 0.4, z - 0.6, 5);
  P.CO(ctx, 0.1, 0.55, '#f2f0e4', x - 0.4, y + 0.35, z + 0.6, 5);
}

/** Nubian ibex: tan body with long curved horns. */
function ibex(ctx: BuildCtx, x: number, y: number, z: number, ry = 0): void {
  const fx = Math.sin(ry), fz = Math.cos(ry), hex = '#b08a5a';
  P.SP(ctx, 0.4, hex, x, y + 0.8, z, 1, 0.95, 1.3);
  P.SP(ctx, 0.2, hex, x + fx * 0.6, y + 1.25, z + fz * 0.6, 0.9, 1, 1);
  for (const e of [-1, 1]) {
    P.put(ctx, new THREE.TorusGeometry(0.28, 0.045, 6, 10, Math.PI * 0.75), '#6b4a30',
      x + fx * 0.6 - fz * e * 0.12, y + 1.7, z + fz * 0.6 + fx * e * 0.12,
      1, 1, 1, ry + e * 0.3, 0, e * 0.5);
  }
  P.CY(ctx, 0.07, 0.09, 0.6, hex, x + 0.18, y + 0.3, z, 5);
  P.CY(ctx, 0.07, 0.09, 0.6, hex, x - 0.18, y + 0.3, z, 5);
  ctx.block(x, z, 0.7);
}

export const masada: Theme = {
  id: 'masada', seed: 2123,
  stories: [[12, -22], [-28, 10], [26, 12]],
  hour: 'noon',
  sky: { top: '#2f7fd4', horizon: '#f2d8a8', sunDir: [-0.55, 0.35, 0.65], sunColor: '#ffdf9e', cover: 0.3 },
  light: { sun: '#ffedc4', sunIntensity: 2.4, sky: '#c8d8ec', ground: '#a08055', hemiIntensity: 0.7, fog: ['#ecd0a0', 90, 340] },
  backdrop: { kind: 'mesa', colors: ['#a8784a', '#c89868', '#ecd0a0'], treeLine: false, houses: false },
  ground: { base: [0.78, 0.62, 0.4], vary: 0.1, arena: [0.8, 0.64, 0.42], path: [0.78, 0.62, 0.4], ripples: true },
  accents: { bloom: ['#ffffff', '#c86a8a', '#e8a13c'], cloth: ['#2f6b8a', '#f5efe0'] },
  terrain: { kind: 'hills', amp: 0.5 },
  water: { kind: 'lake', cx: -26, cz: -28, r: 7, sky: '#7adcd8', deep: '#1e8a9a' },
  landmarkId: 'masada', ownHero: true, landmarkScale: 18, heroR: 60,
  // The long flat-topped rock fortress: sloped talus, banded cliff, ruins on top.
  hero(ctx: BuildCtx, x: number, z: number, y: number, face: number): void {
    const f = S.frame(x, z, y, face);
    S.tp(ctx, f, 0, 0, -0.8, 46, 24, 7, 0.78, '#a8784a');
    S.tp(ctx, f, 0, 0, 5.5, 34, 14.5, 4.5, 0.97, '#c29a6c');
    S.tp(ctx, f, 0, 0, 9.5, 33.4, 14.2, 1.1, 1, '#9a6e46');
    S.tp(ctx, f, 0, 0, 10.4, 33, 14, 4.8, 0.99, '#cfa877');
    S.tp(ctx, f, 0, 0, 14.8, 32.6, 13.6, 1.0, 1, '#a07048');
    S.blk(ctx, f, 0, 0, 15.6, 31, 0.6, 12, '#dcc08e');
    // Ruins: long casemate wall, bath house, watchtower, western palace.
    S.blk(ctx, f, 0, 5.2, 16.2, 28, 1.2, 0.9, '#e8d4a8');
    S.blk(ctx, f, -9, 0, 16.2, 7, 1.5, 5, '#e2cc9e');
    S.blk(ctx, f, 7, -1, 16.2, 9, 1.9, 6, '#d8c090');
    S.blk(ctx, f, 12.5, 3, 16.2, 2.6, 3.4, 2.6, '#cdb286');
    for (let i = -5; i <= 5; i++) S.blk(ctx, f, i * 2.6, 5.2, 17.4, 1.1, 0.7, 0.9, '#e8d4a8');
    // North palace: a stepped terrace block at the plateau's end.
    S.blk(ctx, f, -13, 1, 16.2, 5, 1.6, 4, '#ecdbb4');
    S.blk(ctx, f, -13.5, 1.4, 17.8, 3, 1.2, 2.8, '#e8d4a8');
    // Roman siege ramp on the west flank.
    S.tp(ctx, f, 21, 4, -0.8, 9, 15, 13, 0.2, '#b99a6c');
    S.talus(ctx, x, y - 0.6, z, 25, 13, '#9a7048', 18, 1.9);
    ctx.block(x, z, 24);
  },
  build(ctx: BuildCtx): void {
    const { H } = ctx;
    // Tan cliffs north, east and west — never in the southern view corridor.
    P.mountain(ctx, -2, H(-2, 40), 40, { r: 10, h: 12, rock: '#b08a5e' });
    P.mountain(ctx, -36, H(-36, -2), -2, { r: 8, h: 9, rock: '#a8784a' });
    P.mountain(ctx, 36, H(36, 0), 0, { r: 8, h: 10, rock: '#c09868' });
    // Salt crusts along the shore.
    for (const [x, z] of [[-17, -24], [-35, -20], [-20, -37], [18, -20], [-6, 32], [20, 24]] as const) {
      salt(ctx, x, H(x, z), z);
    }
    // Date palms with crates of harvested dates.
    for (const [x, z] of [[-24, 14], [26, 18], [18, -18], [-18, -20]] as const) {
      P.palm(ctx, x, H(x, z), z, { s: 1.1 });
    }
    // Ein Gedi-style palm grove and tamarisk scrub on the western shore.
    for (const [x, z] of [[-30, 20], [-27, 26], [-22, 24], [-33, 14], [-12, 30], [-8, 27], [30, 24], [24, 28], [34, 18]] as const) {
      P.palm(ctx, x, H(x, z), z, { s: 0.95 + ctx.rnd() * 0.5 });
    }
    for (const [x, z] of [[-26, 18], [-18, 28], [28, 22], [-34, 22]] as const) P.acacia(ctx, x, H(x, z), z, { s: 0.8 });
    P.crates(ctx, -20, H(-20, 12), 12, { n: 4 });
    P.crates(ctx, 22, H(22, 16), 16, { n: 3 });
    // Ibex on the rocks.
    ibex(ctx, -30, H(-30, -8), -8, 0.7);
    ibex(ctx, 32, H(32, -10), -10, 2.4);
    P.deer(ctx, -8, H(-8, 38), 38, { hex: '#b08a5a', ry: 2.9 });
    lifeBirds(ctx.scope, [{ x: 0, y: 20, z: -20, r: 22, sp: 0.2 }], '#3a3230');
    lifeSmoke(ctx.scope, -20, H(-20, 12) + 0.6, 12);
  },
  dress: {
    palette: { leaf: ['#4a7a3a', '#6a9a4a'], trunk: '#7a6a52', bush: ['#8a8a4a', '#b0a055'], flowers: ['#ffffff', '#c86a8a', '#e8a13c'], grass: [['#a88a4a', '#d8b855'], ['#8a7a3a', '#c8a24a']], rock: '#e8e4d4', critter: '#ffffff' },
    recipe: { form: 'palm', treeScale: [1.0, 1.4], props: ['boulder', 'limestone', 'yucca'], critters: 'birds', density: 0.5 },
  },
  grass: { colors: [['#a88a4a', '#d8b855'], ['#8a7a3a', '#c8a24a']], count: 1500 },
};
