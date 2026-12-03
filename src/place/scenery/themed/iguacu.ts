// Iguacu: hundreds of falls at once, rainbow in the spray, jungle,
// coatis at the picnic, toucans like flying jewels. Landmark: falls.
import * as THREE from 'three';
import type { Theme, BuildCtx } from '../kit/theme.ts';
import { lifeBirds, lifeSmoke } from '../kit/theme.ts';
import * as P from './pieces.ts';

export const iguacu: Theme = {
  id: 'iguacu', seed: 2118,
  hour: 'noon',
  sky: { top: '#2f8fd4', horizon: '#f2ecd8', sunDir: [0.45, 0.5, 0.72], cover: 0.5 },
  light: { sun: '#fff4d8', sunIntensity: 2.2, sky: '#cfe4f5', ground: '#3f6b3a', hemiIntensity: 0.95, fog: ['#dce4d2', 70, 300] },
  backdrop: { kind: 'hills', colors: ['#2f6b40', '#4a8a58', '#a8c4a0'], treeLine: false },
  ground: { base: [0.3, 0.44, 0.22], vary: 0.14, arena: [0.68, 0.56, 0.38], path: [0.58, 0.48, 0.3], puddles: true },
  terrain: { kind: 'flat', amp: 0.5 },
  water: { kind: 'falls', cz: 30, sky: '#a8d8d8', deep: '#2a5b6b' },
  landmarkId: 'iguacufalls', landmarkScale: 26, heroR: 54, skirt: false, sink: 1.2,
  hero(ctx: BuildCtx, x: number, z: number, y: number, face: number): void {
    P.waterfall(ctx, x, y, z, { w: 30, h: 19, ry: face });
    P.mountain(ctx, x - 18, y, z, { r: 8, h: 14, rock: '#5a6b52' });
    P.mountain(ctx, x + 18, y, z, { r: 8, h: 14, rock: '#5a6b52' });
  },
  build(ctx: BuildCtx): void {
    const { H, scope, riverZ } = ctx;
    // North river: second curtain of falls + plunge mist.
    P.waterfall(ctx, -14, -3.4, riverZ(-14), { w: 12, h: 7, ry: 0 });
    P.waterfall(ctx, 12, -3.4, riverZ(12), { w: 16, h: 8, ry: 0 });
    lifeSmoke(scope, 12, -2.5, riverZ(12) + 2, 'rgba(240,248,250,0.5)');
    lifeSmoke(scope, -14, -2.5, riverZ(-14) + 2, 'rgba(240,248,250,0.4)');
    lifeSmoke(scope, 20, -2.5, riverZ(20) + 2, 'rgba(240,248,250,0.4)');
    // Rainbow arc standing in the spray.
    {
      const g = new THREE.Group();
      const cols = ['#e86a5a', '#e8a13c', '#f2d76a', '#4a8a4f', '#2f6b8a'];
      cols.forEach((cc, i) => {
        const arc = new THREE.Mesh(
          scope.track(new THREE.TorusGeometry(9 - i * 0.7, 0.32, 6, 24, Math.PI)),
          scope.track(new THREE.MeshBasicMaterial({ color: cc, transparent: true, opacity: 0.55 })),
        );
        g.add(arc);
      });
      g.position.set(12, -1.5, riverZ(12) + 6);
      scope.add(g);
    }
    // Walkway deck out toward the falls (east side).
    {
      const z0 = 16;
      for (let i = 0; i < 6; i++) {
        const z = z0 + i * 2.2;
        P.B(ctx, 2.0, 0.25, 2.2, '#7a5a3a', 12, 0.5, z);
        for (const e of [-0.9, 0.9]) P.CY(ctx, 0.1, 0.1, 1.8, '#5a3a22', 12 + e, -0.3, z, 6);
      }
      P.B(ctx, 3.2, 0.25, 3.0, '#7a5a3a', 12, 0.5, z0 + 13.5);
    }
    // Jungle walls east + west: figs, banana, araucaria pines.
    for (const [x, z] of [[-24, -12], [-14, 10], [24, 8], [-28, 18], [-26, -20]] as const) {
      P.fig(ctx, x, H(x, z), z, { s: 1.25 });
    }
    for (const [x, z] of [[-18, -20], [28, -8], [30, 2]] as const) P.banana(ctx, x, H(x, z), z, { s: 1.1 });
    for (const [x, z] of [[-32, -2], [32, 18], [8, 30], [-8, 32]] as const) {
      P.pine(ctx, x, H(x, z), z, { s: 1.3, leaf: '#2f5b3a' });
    }
    // Coatis sniffing round the picnic crates; toucans overhead.
    P.crates(ctx, -8, H(-8, -14), -14, { n: 3 });
    for (const [x, z] of [[-10, -14], [-6, -12], [-4, -16]] as const) {
      const y = H(x, z);
      P.SP(ctx, 0.28, '#8a6a4a', x, y + 0.4, z, 1, 0.8, 1.3);
      P.CY(ctx, 0.05, 0.02, 0.9, '#6b4a30', x - 0.35, y + 0.6, z - 0.3, 5);
      P.SP(ctx, 0.14, '#8a6a4a', x + 0.3, y + 0.62, z + 0.2);
      ctx.block(x, z, 0.5);
    }
    for (const [x, z] of [[-22, 4], [26, 2], [2, -24]] as const) P.macaw(ctx, x, H(x, z) + 2.2, z, { hex: '#2e2a26' });
    lifeBirds(scope, [{ x: 0, y: 14, z: 24, r: 14, sp: 0.3 }], '#2e2a26');
  },
  custom(ctx: BuildCtx): void {
    const { H } = ctx;
    const ok = (x: number, z: number): boolean => ctx.clear(x, z, 2);
    // Atlantic-forest wall: more araucaria and figs, banana, macaws; a viewing hut and rope fence.
    for (const [x, z] of [[-36, -26], [34, -28], [-38, 30], [38, 34], [-6, -38], [22, -38]] as const) if (ok(x, z)) { P.pine(ctx, x, H(x, z), z, { s: 1.5, leaf: '#2f5b3a' }); ctx.block(x, z, 1.2); }
    for (const [x, z] of [[-36, 10], [36, -10], [-30, 38], [28, 36]] as const) if (ok(x, z)) { P.fig(ctx, x, H(x, z), z, { s: 1.4 }); ctx.block(x, z, 1.5); }
    for (const [x, z] of [[-26, 28], [-34, -12], [34, 24], [-10, -34]] as const) if (ok(x, z)) P.banana(ctx, x, H(x, z), z, { s: 1.2 });
    for (const [x, z] of [[-30, 6], [18, 30]] as const) if (ok(x, z)) P.house(ctx, x, H(x, z), z, { wall: '#c8a878', roof: '#6b4423', roofKind: 'thatch', w: 4 });
    for (const [x, z] of [[-24, 22], [30, -4], [-14, 36], [8, 38]] as const) if (ok(x, z)) P.lanternPost(ctx, x, H(x, z), z, { color: '#e8a13c' });
    if (ok(-30, 18)) P.fence(ctx, -30, H(-30, 18), 18, { len: 8, ry: 0.3 });
    if (ok(30, 14)) P.fence(ctx, 30, H(30, 14), 14, { len: 8, ry: -0.4 });
    if (ok(24, 24)) P.stall(ctx, 24, H(24, 24), 24, { cloth: '#2f8a5f', cloth2: '#f2d76a' });
  },
  dress: {
    palette: { leaf: ['#2f6e35', '#4a9440'], trunk: '#4e3a26', bush: ['#2f6e35', '#5da24e'], flowers: ['#e86a5a', '#f2d76a', '#f2f2f2'], grass: [['#2f6b2f', '#5da24e'], ['#3a7a3f', '#6cab55']], rock: '#6a6a60', critter: '#f2d76a' },
    recipe: { form: 'baobab', forms: [{ form: 'araucaria', weight: 2 }, { form: 'round', weight: 3 }, { form: 'banana', weight: 2 }, { form: 'palm', weight: 1 }], treeScale: [1.1, 1.6], props: ['banana', 'bamboo', 'bloom'], critters: 'birds', density: 1.0 },
  },
  grass: { colors: [['#2f6b2f', '#5da24e'], ['#3a7a3f', '#6cab55']], count: 2400 },
};
