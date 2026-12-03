// Luxor temple avenue: sphinx-lined approach to Karnak, Nile feluccas,
// sugar cane, mud-brick village, dawn balloons over the fields.
import * as THREE from 'three';
import type { Theme, BuildCtx } from '../kit/theme.ts';
import { lifeBirds, lifeFlags } from '../kit/theme.ts';
import * as P from './pieces.ts';
import * as S from './masada-shapes.ts';

export const luxor: Theme = {
  id: 'luxor', seed: 2141,
  hour: 'noon',
  sky: { top: '#3d84d4', horizon: '#f2cf9a', sunDir: [-0.5, 0.35, 0.75], sunColor: '#ffdf9e', cover: 0.2 },
  light: { sun: '#ffedc4', sunIntensity: 2.4, sky: '#c8d8ec', ground: '#a8804f', hemiIntensity: 0.7, fog: ['#ecd0a0', 90, 340] },
  backdrop: { kind: 'mesa', colors: ['#b08a5a', '#c9a06a', '#e8d0a0'], treeLine: false, houses: false },
  ground: { base: [0.68, 0.52, 0.3], vary: 0.12, arena: [0.76, 0.6, 0.38], path: [0.72, 0.56, 0.34], ripples: true },
  terrain: { kind: 'flat', amp: 0.4 },
  water: { kind: 'river', dir: 'z', cx: -34, sky: '#7ab8d0', deep: '#2e6b7a' },
  landmarkId: 'karnak', ownHero: true, landmarkScale: 22,
  // Karnak: two pylon towers with a gate, obelisk, colossi, ram-sphinx avenue.
  hero(ctx: BuildCtx, x: number, z: number, y: number, face: number): void {
    const f = S.frame(x, z, y, face);
    for (const e of [-1, 1]) {
      S.tp(ctx, f, e * 8.2, 0, -0.8, 11, 6, 20, 0.8, '#d2ab72');
      S.blk(ctx, f, e * 8.2, 0, 18.8, 10, 0.9, 5.6, '#e8cf9c'); // cornice
      S.blk(ctx, f, e * 8.2, 3.05, 5, 8, 11, 0.2, '#b98e58'); // carved relief wall
      for (const lx of [-3, 3]) S.blk(ctx, f, e * 8.2 + lx * 0.6, 3.2, 3, 0.5, 14, 0.4, '#8a5a3a'); // flag slots
      for (const lx of [-1.6, 1.6]) S.cyl(ctx, f, e * 8.2 + lx, 3.3, 5, 0.12, 0.12, 12, '#6a4a2a', 5);
      S.blk(ctx, f, e * 8.2 + 3.2, 3.8, 14, 1.1, 0.9, 0.1, '#c8443a');
    }
    S.blk(ctx, f, 0, 0, -0.5, 6, 13, 5, '#e8cf9c'); // lintel mass over the gate
    S.blk(ctx, f, 0, 2.6, 0, 3.6, 9, 0.5, '#3a2616'); // gate void
    S.blk(ctx, f, 0, 0, 12.5, 6.4, 0.9, 5.4, '#d2ab72');
    for (const e of [-1, 1]) { // seated colossi flanking the gate
      S.blk(ctx, f, e * 3.9, 4.5, -0.3, 1.9, 2.4, 2.2, '#c9a06a');
      S.blk(ctx, f, e * 3.9, 4.4, 2.1, 1.5, 3, 1.4, '#c9a06a');
      S.ball(ctx, f, e * 3.9, 4.4, 5.8, 0.7, '#c9a06a');
    }
    S.tp(ctx, f, 17, 7, -0.6, 2.2, 2.2, 20, 0.45, '#d9b27a'); // obelisk
    S.cone(ctx, f, 17, 7, 19.4, 0.7, 1.6, '#e8c860', 4);
    for (let i = 0; i < 7; i++) for (const e of [-1, 1]) { // sphinx avenue
      const lx = e * 4.2, lz = 9 + i * 3.4;
      S.blk(ctx, f, lx, lz, -0.3, 1.3, 1, 2.2, '#c9a06a');
      S.ball(ctx, f, lx, lz + 0.9, 1.4, 0.5, '#c9a06a', 1, 1.1, 1);
    }
    for (let i = 0; i < 4; i++) { // hypostyle columns peeking behind
      const lx = -9 + i * 6;
      S.cyl(ctx, f, lx, -9, -0.5, 1.2, 1.5, 14, '#d9b27a', 10);
      S.cyl(ctx, f, lx, -9, 13.5, 2, 1.2, 1.4, '#c89a62', 10);
    }
    ctx.block(x, z, 22);
  },
  build(ctx: BuildCtx): void {
    const { H } = ctx;
    // Sphinx avenue guiding the eye south to the temple.
    for (const z of [-26, -32, -38]) {
      for (const e of [-1, 1]) {
        const x = 9.5 + e * 4.5;
        P.statue(ctx, x, H(x, z), z, { h: 1.6, body: '#c9a06a' });
      }
    }
    // Mud-brick village to the north.
    P.house(ctx, -6, H(-6, 30), 30, { wall: '#a8763e', roof: '#7a5230', roofKind: 'flat', trim: '#5a3a22', w: 4 });
    P.house(ctx, 6, H(6, 32), 32, { wall: '#b08446', roof: '#7a5230', roofKind: 'flat', trim: '#5a3a22', w: 3.6 });
    P.house(ctx, -16, H(-16, 26), 26, { wall: '#a8763e', roof: '#8a6840', roofKind: 'flat', trim: '#5a3a22', w: 3.2 });
    P.fence(ctx, -12, H(-12, 33), 33, { len: 7, ry: 0.4 });
    P.hay(ctx, 14, H(14, 28), 28, { s: 1.1 });
    // Sugar cane fields east and west of the arena.
    P.crops(ctx, 28, H(28, 2), 2, { kind: 'sorghum', rows: 4, cols: 6, step: 1.0 });
    P.crops(ctx, -20, H(-20, -14), -14, { kind: 'corn', rows: 4, cols: 5, step: 1.0 });
    P.cart(ctx, 22, H(22, 12), 12, { load: '#7aa04e', ry: 1.2 });
    // Palms along the east bank, two on the far bank.
    for (const [x, z] of [[-24, -8], [-32, 4], [-23, 20], [-42, -6], [-42, 12], [18, 30]] as const) {
      P.palm(ctx, x, H(x, z), z, { s: 1.0 });
    }
    // Feluccas on the Nile.
    P.boat(ctx, -34, -0.35, -6, { len: 3.6, body: '#6b4423', kind: 'sail', ry: 0.4 });
    P.boat(ctx, -33, -0.35, 10, { len: 3.2, body: '#8a5f36', kind: 'sail', ry: 2.6 });
    // Camels resting by the avenue, craft stall, lanterns.
    P.camel(ctx, 20, H(20, -20), -20, { ry: 2.2 });
    P.stall(ctx, -10, H(-10, 22), 22, { cloth: '#c8443a', cloth2: '#f5efe0' });
    P.lanternPost(ctx, 14, H(14, 24), 24, { color: '#e8a13c' });
    P.lanternPost(ctx, -14, H(-14, 18), 18, { color: '#e86a3a' });
    // Dawn balloons drifting high, never blocking the ground.
    const cols = ['#c8443a', '#e8a13c', '#3f8ab8'];
    const spots: Array<[number, number, number]> = [[-14, 15, -30], [4, 19, -38], [24, 13, -8]];
    spots.forEach(([x, y, z], i) => {
      const g = new THREE.Group();
      const env = new THREE.Mesh(
        ctx.scope.track(new THREE.SphereGeometry(1.7, 10, 8)),
        ctx.scope.track(new THREE.MeshStandardMaterial({ color: cols[i % cols.length], roughness: 0.7 })),
      );
      env.scale.y = 1.2;
      env.castShadow = true;
      g.add(env);
      const basket = new THREE.Mesh(
        ctx.scope.track(new THREE.BoxGeometry(0.7, 0.6, 0.7)),
        ctx.scope.track(new THREE.MeshStandardMaterial({ color: '#5a3a22', roughness: 0.85 })),
      );
      basket.position.y = -2.7;
      g.add(basket);
      g.position.set(x, y, z);
      ctx.scope.add(g);
      const ph = i * 2.1;
      ctx.scope.onUpdate((t: number) => {
        g.position.set(x + Math.sin(t * 0.07 + ph) * 4, y + Math.sin(t * 0.12 + ph) * 1.2, z + Math.cos(t * 0.05 + ph) * 4);
      });
    });
    lifeBirds(ctx.scope, [{ x: -20, y: 16, z: -10, r: 16, sp: 0.24 }, { x: 10, y: 18, z: 20, r: 14, sp: 0.2 }], '#3a3230');
    lifeFlags(ctx.scope, H, [{ x: -6, z: 27, hex: '#c8443a' }, { x: 6, z: 29, hex: '#2e6b7a' }]);
  },
  dress: {
    palette: { leaf: ['#3a7a3a', '#6aaa4f'], trunk: '#7a6a52', bush: ['#3a7a3a', '#6aaa4f'], flowers: ['#e8a13c', '#f2f2f2', '#c86a8a'], grass: [['#6b8a3a', '#b8c86a'], ['#4a7a35', '#8fce62']], rock: '#b08a5a', critter: '#e8a13c' },
    recipe: { form: 'palm', treeScale: [1.0, 1.4], props: ['matka', 'hay', 'crop'], critters: 'birds', density: 0.9 },
  },
  grass: { colors: [['#6b8a3a', '#b8c86a'], ['#4a7a35', '#8fce62']], count: 2000 },
};
