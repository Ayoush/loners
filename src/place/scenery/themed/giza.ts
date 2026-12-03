// The Pyramid Plateau: pyramids and sphinx on the horizon, golden desert,
// camels, palms, a green Nile strip, and glowing lantern posts.
import * as THREE from 'three';
import type { Theme, BuildCtx } from '../kit/theme.ts';
import { lifeBirds, lifeSmoke } from '../kit/theme.ts';
import * as P from './pieces.ts';
import * as S from './masada-shapes.ts';

/** Felucca: Nile sailboat with a tall leaning lateen yard. */
function felucca(ctx: BuildCtx, x: number, y: number, z: number, ry = 0): void {
  P.boat(ctx, x, y, z, { len: 4.2, body: '#6b4423', kind: 'row', ry });
  const c = Math.cos(ry), s = Math.sin(ry);
  P.put(ctx, new THREE.CylinderGeometry(0.06, 0.08, 4.6, 6), '#4a2d15',
    x, y + 2.4, z, 1, 1, 1, 0, 0, 0.28);
  P.put(ctx, new THREE.CylinderGeometry(0.18, 0.05, 3.4, 6), '#f5efe0',
    x + c * 0.4, y + 3.4, z - s * 0.4, 1, 1, 1, ry, 0, 1.15);
  void c; void s;
}

export const giza: Theme = {
  id: 'giza', seed: 2126,
  stories: [[14, -20], [-27, 12], [25, 16]],
  hour: 'noon',
  sky: { top: '#3484d0', horizon: '#f2cf9a', sunDir: [-0.62, 0.3, 0.55], sunColor: '#ffcf7e', cover: 0.15 },
  light: { sun: '#ffedc4', sunIntensity: 2.4, sky: '#c8d8ec', ground: '#a08055', hemiIntensity: 0.7, fog: ['#ecd0a0', 90, 340] },
  backdrop: { kind: 'dunes', colors: ['#c09a5e', '#d0aa6a', '#f0d8a8'], treeLine: false, houses: false },
  ground: { base: [0.74, 0.56, 0.32], vary: 0.12, arena: [0.78, 0.6, 0.38], path: [0.75, 0.58, 0.35], ripples: true },
  accents: { bloom: ['#e8a13c', '#c86a8a', '#f5efe0'], cloth: ['#c8443a', '#2f6b8a'] },
  terrain: { kind: 'dunes', amp: 0.7 },
  water: { kind: 'river', cz: -34, sky: '#7ac4c8', deep: '#2e6b62' },
  landmarkId: 'pyramids', ownHero: true, landmarkScale: 26,
  // Three tiered pyramids and the Sphinx, sunk into the dunes.
  hero(ctx: BuildCtx, x: number, z: number, y: number, face: number): void {
    const f = S.frame(x, z, y, face);
    const pyramid = (lx: number, lz: number, w: number, h: number): void => {
      const cuts = [0, 0.4, 0.75, 1];
      for (let i = 0; i < 3; i++) {
        const t = cuts[i]!, n = cuts[i + 1]!;
        S.tp(ctx, f, lx, lz, -1.2 + t * h, w * (1 - t), w * (1 - t), (n - t) * h + (i ? 0.1 : 1.2), i === 2 ? 0.02 : (1 - n) / (1 - t), ['#d2a96c', '#dcb67a', '#e8cd98'][i]!);
      }
    };
    pyramid(-4, -4, 36, 28);
    pyramid(-30, 0, 28, 21);
    pyramid(24, 2, 14, 11);
    for (const lx of [32, 38]) pyramid(lx, 10, 6, 4.5);
    // Sphinx in profile (nose pointing along +x): lion body, paws, haunch, tail, head with nemes.
    const sz = 24;
    S.blk(ctx, f, 7, sz, -0.5, 9, 3.6, 3.8, '#d6ad72');
    S.ball(ctx, f, 3, sz, 3, 2.3, '#d6ad72', 1.4, 0.8, 1.1);
    for (const e of [-1, 1]) S.blk(ctx, f, 14.2, sz + e * 1.3, -0.5, 6, 1.4, 1.2, '#d6ad72');
    S.blk(ctx, f, 10.4, sz, 3.8, 3.4, 3.4, 3.4, '#d6ad72');
    S.blk(ctx, f, 11.4, sz, 6.2, 3.4, 4, 3.8, '#c89a60');
    S.ball(ctx, f, 11.8, sz, 7.4, 1.5, '#d9b078');
    S.blk(ctx, f, 11.2, sz, 9.6, 3, 1.1, 4.4, '#c89a60');
    S.talus(ctx, x - 4 * f.c - 4 * f.s, y - 0.8, z + 4 * f.s - 4 * f.c, 24, 24, '#c9a06a', 12, 1.8);
    ctx.block(x, z, 30);
  },
  build(ctx: BuildCtx): void {
    const { H, riverZ } = ctx;
    // Green Nile strip: paddy + palms along the water.
    P.crops(ctx, -14, H(-14, -30), -30, { kind: 'paddy', rows: 3, cols: 7, step: 1.0 });
    P.crops(ctx, 24, H(24, -30), -30, { kind: 'paddy', rows: 3, cols: 6, step: 1.0 });
    for (const [x, z] of [[-24, -28], [-4, -30], [18, -31], [34, -32]] as const) {
      P.palm(ctx, x, H(x, z), z, { s: 1.2 });
    }
    // Feluccas on the river + footbridge across it.
    P.boat(ctx, -8, -0.35, riverZ(-8), { len: 4.0, body: '#6b4423', kind: 'sail', ry: 1.4 });
    felucca(ctx, 14, -0.35, riverZ(14), 2.0);
    P.bridge(ctx, 0, H(0, -34) + 0.4, -34, { len: 12, mat: '#8a5f36', ry: Math.PI / 2 });
    // Mud-brick village north + west.
    P.house(ctx, -33, H(-33, 18), 18, { wall: '#c09a6a', roof: '#8a5f36', roofKind: 'flat', w: 4, trim: '#6b4423' });
    P.house(ctx, -32, H(-32, 6), 6, { wall: '#b08a5e', roof: '#7a5a3a', roofKind: 'flat', w: 3.4, trim: '#6b4423' });
    P.house(ctx, 28, H(28, 20), 20, { wall: '#c09a6a', roof: '#8a5f36', roofKind: 'flat', w: 4.2, trim: '#6b4423' });
    // Camel caravan east, lanterns lighting the paths.
    P.camel(ctx, 30, H(30, -6), -6, { ry: 2.2 });
    P.camel(ctx, 33, H(33, -2), -2, { ry: 2.5 });
    P.camel(ctx, -20, H(-20, 28), 28, { ry: 0.9 });
    P.lanternPost(ctx, -12, H(-12, 18), 18, { color: '#e8a13c' });
    P.lanternPost(ctx, 12, H(12, 20), 20, { color: '#e86a3a' });
    P.lanternPost(ctx, 24, H(24, -16), -16, { color: '#e8a13c' });
    P.lanternPost(ctx, -26, H(-26, -20), -20, { color: '#e86a3a' });
    lifeBirds(ctx.scope, [{ x: 0, y: 20, z: -10, r: 22, sp: 0.2 }], '#3a3230');
    lifeSmoke(ctx.scope, -33, H(-33, 18) + 3.4, 18);
  },
  dress: {
    palette: { leaf: ['#3b8a44', '#5fc46a'], trunk: '#7a6a52', bush: ['#7a8a4a', '#a8a055'], flowers: ['#e8a13c', '#c86a8a', '#f5efe0'], grass: [['#6b9a4a', '#b8c86a'], ['#8a7a3a', '#c8a855']], rock: '#c09a5e', critter: '#e8a13c' },
    recipe: { form: 'palm', treeScale: [1.0, 1.5], props: ['matka', 'hay', 'crop'], critters: 'birds', density: 0.9 },
  },
  grass: { colors: [['#6b9a4a', '#b8c86a'], ['#8a7a3a', '#c8a855']], count: 2000 },
};
