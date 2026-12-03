// Abu Dhabi cultural shore: white lattice dome by the sea, mangroves,
// flamingos on the sand, date palms, fishing canoe, circling falcons.
import * as THREE from 'three';
import type { Theme, BuildCtx } from '../kit/theme.ts';
import { lifeBirds, lifeFlags } from '../kit/theme.ts';
import * as P from './pieces.ts';
import * as S from './masada-shapes.ts';

/** Beach flamingo: stilt legs, rose body, folded neck. Faces +Z of ry. */
function flamingo(ctx: BuildCtx, x: number, y: number, z: number, ry: number): void {
  const fx = Math.sin(ry), fz = Math.cos(ry);
  P.CY(ctx, 0.04, 0.04, 0.9, '#c86a8a', x - 0.08, y + 0.45, z, 5);
  P.CY(ctx, 0.04, 0.04, 0.9, '#c86a8a', x + 0.08, y + 0.45, z, 5);
  P.SP(ctx, 0.3, '#f2a0b0', x, y + 1.05, z, 1, 0.9, 1.3);
  P.CY(ctx, 0.06, 0.08, 0.7, '#f2a0b0', x + fx * 0.32, y + 1.5, z + fz * 0.32, 5);
  P.SP(ctx, 0.1, '#f2f2f2', x + fx * 0.36, y + 1.9, z + fz * 0.36);
  ctx.block(x, z, 0.45);
}

export const abudhabi: Theme = {
  id: 'abudhabi', seed: 2144,
  sky: { top: '#2f8fd4', horizon: '#e8f0e8', sunDir: [-0.35, 0.5, 0.75], sunColor: '#fff6e8', cover: 0.25 },
  light: { sun: '#fff4d8', sunIntensity: 2.4, sky: '#cfe4f5', ground: '#c8b088', hemiIntensity: 0.85, fog: ['#e8e4d0', 90, 340] },
  backdrop: { kind: 'sea', colors: ['#5f9a8a', '#8ab0a2', '#d0d8cc'], treeLine: false, houses: false },
  ground: { base: [0.8, 0.72, 0.56], vary: 0.08, arena: [0.82, 0.74, 0.58], path: [0.8, 0.7, 0.54] },
  terrain: { kind: 'flat', amp: 0.3 },
  water: { kind: 'sea', r: 40, sky: '#7ad0d8', deep: '#1e6b7a' },
  landmarkId: 'louvreabudhabi', ownHero: true, landmarkScale: 20,
  // Louvre Abu Dhabi: a wide lattice dome floating over a white museum village.
  hero(ctx: BuildCtx, x: number, z: number, y: number, face: number): void {
    const f = S.frame(x, z, y, face);
    const [dx, dz] = S.wxz(f, 0, 0);
    for (const [r, h, hex, yy] of [[17, 0.4, '#7e8a94', 8.6], [17.6, 0.42, '#dfe3e6', 9.2]] as const) {
      P.put(ctx, new THREE.SphereGeometry(r, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2), hex, dx, y + yy, dz, 1, h, 1);
    }
    for (let i = 0; i < 16; i++) { // lattice ribs radiating over the dome
      const a = (i / 16) * Math.PI;
      P.put(ctx, new THREE.TorusGeometry(17.7, 0.16, 5, 28, Math.PI), '#f4f6f8', dx, y + 9.2, dz, 1, 0.42, 1, a, 0, 0);
    }
    for (let i = 0; i < 8; i++) { // slender piers
      const a = (i / 8) * Math.PI * 2 + 0.2;
      S.cyl(ctx, f, Math.cos(a) * 12.5, Math.sin(a) * 12.5, -0.5, 0.45, 0.55, 9.3, '#f2ece0', 8);
    }
    for (const [lx, lz, w, h, d] of [[-7, 4, 9, 4, 7], [5, 6, 7, 5, 7], [-1, -5, 8, 3.2, 6], [10, -3, 5, 4.4, 5], [-13, -4, 5, 3.4, 5]] as const) {
      S.blk(ctx, f, lx, lz, -0.5, w, h + 0.5, d, '#f6f0e4');
      S.blk(ctx, f, lx, lz + d / 2 + 0.05, 1, w * 0.5, 1.6, 0.1, '#3a4a56');
    }
    ctx.block(x, z, 20);
  },
  build(ctx: BuildCtx): void {
    const { H } = ctx;
    // White gallery blocks north and east.
    P.house(ctx, -24, H(-24, 14), 14, { wall: '#f4ecdc', roof: '#c8ccd2', roofKind: 'flat', trim: '#8a9aa8', w: 4.5 });
    P.house(ctx, 24, H(24, 16), 16, { wall: '#f4ecdc', roof: '#c8ccd2', roofKind: 'flat', trim: '#8a9aa8', w: 4 });
    P.house(ctx, -10, H(-10, 32), 32, { wall: '#efe4d0', roof: '#c8ccd2', roofKind: 'dome', trim: '#8a9aa8', w: 3.6 });
    P.pavilion(ctx, 10, H(10, 30), 30, { r: 2.0, body: '#f4ecdc', roof: '#9fb8c8' });
    // Mangrove copses near the shore.
    P.mangrove(ctx, -30, H(-30, 20), 20, { s: 1.2 });
    P.mangrove(ctx, 30, H(30, 24), 24, { s: 1.0 });
    P.mangrove(ctx, -32, H(-32, -8), -8, { s: 1.1 });
    // Date palms inland.
    for (const [x, z] of [[-18, -18], [18, -20], [0, 34], [-16, 26], [20, 30], [34, 2]] as const) {
      P.palm(ctx, x, H(x, z), z, { s: 1.0 });
    }
    // White house and palms framing the dome from the spawn view.
    P.house(ctx, -1, H(-1, -33), -33, { wall: '#f4ecdc', roof: '#c8ccd2', roofKind: 'flat', trim: '#8a9aa8', w: 3.8 });
    P.palm(ctx, -6, H(-6, -29), -29, { s: 1.0 });
    P.palm(ctx, 12, H(12, -30), -30, { s: 1.05 });
    // Flamingos on the damp sand, pelicans by the water.
    flamingo(ctx, 24, H(24, -28), -28, 0.7);
    flamingo(ctx, 26, H(26, -26), -26, 2.4);
    flamingo(ctx, -24, H(-24, -28), -28, 1.4);
    flamingo(ctx, 0, H(0, -28), -28, 1.9);
    flamingo(ctx, 9, H(9, -33), -33, 0.4);
    P.pelican(ctx, -14, H(-14, 30), 30, { ry: 0.9 });
    P.pelican(ctx, 32, H(32, -6), -6, { ry: 2.0 });
    // Canoe and sail pulled up past the foam line, one canoe out at sea.
    P.boat(ctx, -28, H(-28, 28) + 0.35, 28, { len: 3.2, body: '#f5f2e8', kind: 'canoe', ry: 0.5 });
    P.boat(ctx, 10, -0.35, 44, { len: 3.4, body: '#5a3a22', kind: 'canoe', ry: 1.2 });
    P.cloth(ctx, -18, H(-18, 22), 22, { w: 2.2, h: 1.2, hex: '#f4ecdc', hex2: '#2e6b8a', ry: 0.6 });
    P.stall(ctx, 16, H(16, 24), 24, { cloth: '#f4ecdc', cloth2: '#e8a13c' });
    lifeBirds(ctx.scope, [{ x: 0, y: 20, z: 0, r: 22, sp: 0.3 }], '#2e3a48');
    lifeFlags(ctx.scope, H, [{ x: -24, z: 11, hex: '#f4ecdc' }, { x: 24, z: 13, hex: '#2e6b8a' }]);
  },
  dress: {
    palette: { leaf: ['#2f6e35', '#4a8a45'], trunk: '#6b4a30', bush: ['#2f6e35', '#4a8a45'], flowers: ['#e87a9a', '#f2f2f2', '#e8a13c'], grass: [['#6b9a4a', '#b8c86a'], ['#4a7a35', '#8fce62']], rock: '#d8ccb0', critter: '#ffffff' },
    recipe: { form: 'palm', treeScale: [1.0, 1.4], props: ['coconut', 'umbrella', 'sandcastle'], critters: 'birds', density: 1.0 },
  },
  grass: { colors: [['#6b9a4a', '#b8c86a'], ['#4a7a35', '#8fce62']], count: 2200 },
};
