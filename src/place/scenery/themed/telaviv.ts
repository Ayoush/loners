// The White City Beach: white Bauhaus blocks, beach promenade, matkot
// players, Jaffa port boats, bougainvillea, ficus trees, bicycles.
import * as THREE from 'three';
import type { Theme, BuildCtx } from '../kit/theme.ts';
import { lifeBirds, lifeFlags } from '../kit/theme.ts';
import * as P from './pieces.ts';
import * as S from './masada-shapes.ts';

/** Matkot rally: two players, two paddles, one ball in the air. */
function matkot(ctx: BuildCtx, x: number, y: number, z: number, ry = 0): void {
  const c = Math.cos(ry), s = Math.sin(ry);
  for (const e of [-1, 1]) {
    const px = x + c * e * 2.2, pz = z - s * e * 2.2;
    P.CY(ctx, 0.16, 0.2, 1.1, '#3d7a57', px, y + 0.55, pz, 6);
    P.SP(ctx, 0.2, '#c98a5a', px, y + 1.35, pz);
  }
  const mx = x + c * 2.2, mz = z - s * 2.2;
  P.put(ctx, new THREE.CylinderGeometry(0.22, 0.22, 0.06, 10), '#8a4a2a', mx, y + 1.5, mz);
  P.put(ctx, new THREE.CylinderGeometry(0.18, 0.18, 0.06, 10), '#c8443a', x - c * 2.2, y + 1.6, z + s * 2.2);
  P.SP(ctx, 0.09, '#f2d76a', x, y + 2.4, z);
  ctx.block(x, z, 2.6);
}

/** Simple parked bicycle: two wheels, frame, bars. */
function bicycle(ctx: BuildCtx, x: number, y: number, z: number, ry = 0): void {
  const c = Math.cos(ry), s = Math.sin(ry);
  for (const e of [-1, 1]) {
    P.put(ctx, new THREE.TorusGeometry(0.34, 0.045, 6, 12), '#2e2e34',
      x + c * e * 0.55, y + 0.34, z - s * e * 0.55);
  }
  P.B(ctx, 1.1, 0.08, 0.08, '#2f6b8a', x, y + 0.55, z, ry);
  P.B(ctx, 0.08, 0.5, 0.08, '#2f6b8a', x + c * 0.45, y + 0.7, z - s * 0.45, ry);
  ctx.block(x, z, 0.6);
}

/** Bauhaus block: white flat roof, ribbon windows, round porthole. */
function bauhaus(ctx: BuildCtx, x: number, y: number, z: number, w = 5): void {
  P.house(ctx, x, y, z, { wall: '#f2f0e8', roof: '#7ab8c8', roofKind: 'flat', w, d: 4, wallH: 3.2, trim: '#2f4a5a' });
  const face = Math.atan2(-x, -z);
  const fx = Math.sin(face), fz = Math.cos(face);
  P.put(ctx, new THREE.CylinderGeometry(0.35, 0.35, 0.14, 12), '#2f6b8a',
    x + fx * 2.06, y + 2.2, z + fz * 2.06, 1, 1, 1, face, Math.PI / 2, 0);
}

export const telaviv: Theme = {
  id: 'telaviv', seed: 2124,
  hour: 'morning',
  sky: { top: '#2f8fd4', horizon: '#eef0dc', sunDir: [0.35, 0.6, 0.7], cover: 0.18 },
  light: { sun: '#fff4d8', sunIntensity: 2.5, sky: '#cfe4f5', ground: '#b09a78', hemiIntensity: 0.9, fog: ['#e4e0cc', 90, 340] },
  backdrop: { kind: 'city', colors: ['#b8c4c0', '#9ab0b4', '#dce0d0'], treeLine: false, houses: false },
  ground: { base: [0.82, 0.74, 0.58], vary: 0.06, arena: [0.84, 0.76, 0.6], path: [0.8, 0.72, 0.56] },
  accents: { bloom: ['#c8448a', '#e86a3a', '#f5efe0'], cloth: ['#2f6b8a', '#f2d76a'] },
  terrain: { kind: 'flat', amp: 0.3 },
  water: { kind: 'sea', r: 40, sky: '#7ad0d8', deep: '#2e6b8a' },
  landmarkId: 'whitecity', ownHero: true, landmarkScale: 19, heroR: 60,
  // Bauhaus terraces with ribbon windows and the sandstone Jaffa clock tower.
  hero(ctx: BuildCtx, x: number, z: number, y: number, face: number): void {
    const f = S.frame(x, z, y, face);
    const block = (lx: number, lz: number, w: number, h: number, d: number, hex: string): void => {
      S.blk(ctx, f, lx, lz, -0.5, w, h + 0.5, d, hex);
      S.blk(ctx, f, lx, lz, h, w + 0.8, 0.5, d + 0.8, '#fbf8ee'); // overhanging roof slab
      for (let k = 1; k * 3.2 < h - 1; k++) S.blk(ctx, f, lx, lz + d / 2 + 0.05, k * 3.2, w * 0.9, 0.9, 0.14, '#2f5566');
      for (let k = 1; k * 3.2 < h - 1; k++) S.blk(ctx, f, lx, lz + d / 2 + 0.7, k * 3.2 - 0.3, w * 0.96, 0.18, 1.5, '#fbf8ee'); // balconies
    };
    block(-9, 0, 14, 17, 9, '#f6f1e2');
    S.cyl(ctx, f, -16.6, 3.4, -0.5, 3.2, 3.2, 17.5, '#f6f1e2', 16); // round stair corner
    block(6, -2, 11, 12.5, 8, '#efe7d2');
    block(17, 2, 8, 9, 7, '#f8f3e6');
    for (let i = 0; i < 5; i++) S.blk(ctx, f, -14 + i * 2.4, 0, 17.5, 0.4, 0.8, 8, '#e8dcc0'); // roof pergola
    // Jaffa clock tower.
    S.blk(ctx, f, -26, 5, -0.5, 5, 10.5, 5, '#dcc592');
    S.blk(ctx, f, -26, 5, 9.8, 5.6, 0.5, 5.6, '#c8a870');
    S.blk(ctx, f, -26, 5, 10.2, 4, 5, 4, '#e4cf9e');
    S.blk(ctx, f, -26, 5, 12, 2.4, 2.4, 4.3, '#f8f4e6'); // clock face block
    S.blk(ctx, f, -26, 7.2, 12.4, 1.8, 1.8, 0.2, '#34495a');
    S.blk(ctx, f, -26, 5, 15.2, 4.6, 0.5, 4.6, '#c8a870');
    S.cone(ctx, f, -26, 5, 15.7, 2.5, 3.4, '#7ab0a8', 4);
    for (const lx of [-3, 0.5, 4]) S.ball(ctx, f, lx - 15, 6, 1.6, 1.8, '#c8448a', 1.3, 0.9, 1); // bougainvillea hedge
    for (const [lx, lz] of [[-22, 8], [12, 7], [24, 6]] as const) { const [px, pz] = S.wxz(f, lx, lz); P.palm(ctx, px, y, pz, { s: 1.5 }); }
    ctx.block(x, z, 20);
  },
  build(ctx: BuildCtx): void {
    const { H } = ctx;
    // White Bauhaus row along the promenade (north side).
    bauhaus(ctx, -20, H(-20, 30), 30, 5);
    bauhaus(ctx, -8, H(-8, 33), 33, 6);
    bauhaus(ctx, 6, H(6, 33), 33, 5);
    bauhaus(ctx, 30, H(30, 8), 8, 5);
    bauhaus(ctx, -32, H(-32, 6), 6, 5);
    // Matkot rally on the sand, bicycles parked by the path.
    matkot(ctx, 16, H(16, 22), 22, 0.6);
    bicycle(ctx, -14, H(-14, 24), 24, 0.4);
    bicycle(ctx, -12, H(-12, 25), 25, 0.9);
    bicycle(ctx, 24, H(24, -8), -8, 2.2);
    // Bougainvillea magenta + shady ficus.
    for (const [x, z] of [[-26, -8], [26, -14], [12, -24]] as const) {
      P.blossom(ctx, x, H(x, z), z, { s: 1.2, petal: '#c8448a' });
    }
    for (const [x, z] of [[-16, -26], [22, 26], [-28, 20]] as const) {
      P.fig(ctx, x, H(x, z), z, { s: 1.3 });
    }
    // Jaffa fishing boats off the sand.
    P.boat(ctx, -12, -0.35, 42, { len: 3.8, body: '#2f6b8a', kind: 'sail', ry: 0.7 });
    P.boat(ctx, 8, -0.35, 44, { len: 3.2, body: '#8a5f36', kind: 'row', ry: 2.5 });
    P.stall(ctx, -24, H(-24, 26), 26, { cloth: '#2f6b8a', cloth2: '#f5efe0' });
    lifeFlags(ctx.scope, H, [
      { x: 34, z: 18, hex: '#2f6b8a' }, { x: -34, z: 14, hex: '#f2d76a' },
    ]);
    lifeBirds(ctx.scope, [{ x: 10, y: 16, z: 24, r: 16, sp: 0.3 }], '#f5f2e8');
  },
  dress: {
    palette: { leaf: ['#2f7a3a', '#5fc46a'], trunk: '#8a6a4a', bush: ['#2f7a3a', '#c8448a'], flowers: ['#c8448a', '#e86a3a', '#f5efe0'], grass: [['#4a7a35', '#8fce62'], ['#6b9a4a', '#b8c86a']], rock: '#d8ccb0', critter: '#ffffff' },
    recipe: { form: 'round', treeScale: [1.0, 1.4], props: ['umbrella', 'hedge', 'cypress'], critters: 'birds', density: 0.7 },
  },
  grass: { colors: [['#4a7a35', '#8fce62'], ['#6b9a4a', '#b8c86a']], count: 2200 },
};
