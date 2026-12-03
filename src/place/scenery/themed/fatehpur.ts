// Fatehpur Sikri: red sandstone courtyards, chhatris, carved pillars,
// neem trees, parakeets, pachisi court paving.
import type { Theme, BuildCtx } from '../kit/theme.ts';
import { lifeBirds, lifeFlags } from '../kit/theme.ts';
import * as P from './pieces.ts';

export const fatehpur: Theme = {
  id: 'fatehpur', seed: 2101,
  hour: 'noon',
  sky: { top: '#3f8fd4', horizon: '#f2d8a8', sunDir: [-0.4, 0.5, 0.75], cover: 0.5 },
  light: { sun: '#fff0c8', sunIntensity: 2.3, sky: '#cfe0f5', ground: '#a08050', hemiIntensity: 0.8, fog: ['#e8d8b0', 85, 330] },
  backdrop: { kind: 'plain', colors: ['#a06848', '#b89878', '#d8c8a8'], treeLine: false },
  ground: { base: [0.66, 0.5, 0.3], vary: 0.12, arena: [0.72, 0.5, 0.34], path: [0.66, 0.46, 0.3] },
  terrain: { kind: 'flat', amp: 0.5 },
  landmarkId: 'bulanddarwaza', landmarkScale: 26, heroR: 54, skirt: false,
  hero(ctx: BuildCtx, x: number, z: number, y: number, face: number): void {
    P.gate(ctx, x, y, z, { w: 15, h: 20, body: '#a8442e', trim: '#e8d5ae', ry: face });
    P.wallRun(ctx, x + 9, y, z + 2, { len: 10, h: 4, body: '#b05038', ry: face + 0.5 });
    P.wallRun(ctx, x - 9, y, z + 2, { len: 10, h: 4, body: '#b05038', ry: face - 0.5 });
  },
  build(ctx: BuildCtx): void {
    const { H, block } = ctx;
    void block;
    // Chhatri pavilions with carved colonnade; houses sit outward so every
    // wall stays clear of the play disc.
    for (const [x, z, hx, hz] of [[-26, -6, -32, -3], [22, -14, 28, -17], [-12, 30, -16, 35]] as const) {
      P.pavilion(ctx, x, H(x, z), z, { r: 2.6, body: '#b05038', roof: '#d9c9a8' });
      P.house(ctx, hx, H(hx, hz), hz, { wall: '#b05038', roof: '#8a3a28', roofKind: 'flat', trim: '#e8d5ae' });
    }
    for (let i = 0; i < 6; i++) {
      const x = -20 + i * 2.2, z = -22, y = H(x, z);
      P.CY(ctx, 0.22, 0.26, 3.0, '#c06848', x, y + 1.5, z, 8);
      P.B(ctx, 0.8, 0.35, 0.8, '#e8d5ae', x, y + 3.1, z);
    }
    // Pachisi court: red and cream paving cross.
    {
      const x = 24, z = -6, y = H(x, z);
      for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) {
        if (Math.abs(i) > 1 && Math.abs(j) > 1) continue;
        P.B(ctx, 0.95, 0.1, 0.95, (i + j) % 2 ? '#e8d5ae' : '#a8442e', x + i, y + 0.05, z + j);
      }
    }
    // Low fences and marigold beds dress the spawn walk; fences never block.
    P.fence(ctx, -6, H(-6, -25), -25, { len: 7, ry: 0.9 });
    P.fence(ctx, 9, H(9, -24), -24, { len: 7, ry: -0.7 });
    P.fence(ctx, 1, H(1, -27), -27, { len: 9, ry: 0.15 });
    P.crops(ctx, -14, H(-14, 26), 26, { kind: 'sorghum', rows: 3, cols: 5 });
    P.crops(ctx, 16, H(16, -20), -20, { kind: 'sorghum', rows: 3, cols: 5 });
    P.crops(ctx, -4, H(-4, -29), -29, { kind: 'sorghum', rows: 2, cols: 4 });
    // Neem trees, parakeets, marigold flags, stalls.
    P.fig(ctx, -30, H(-30, 6), 6, { s: 1.3 });
    P.fig(ctx, 28, H(28, 10), 10, { s: 1.1 });
    P.fig(ctx, -8, H(-8, -32), -32, { s: 1.2 });
    P.fig(ctx, 14, H(14, 32), 32, { s: 1.0 });
    P.stall(ctx, -18, H(-18, 18), 18, { cloth: '#e8a13c', cloth2: '#f5efe0' });
    P.stall(ctx, 18, H(18, 24), 24, { cloth: '#c8443a', cloth2: '#f2a33c' });
    P.macaw(ctx, -28, H(-28, 2), 2, { hex: '#4a8a3f' });
    P.macaw(ctx, 26, H(26, 6), 6, { hex: '#4a8a3f' });
    lifeBirds(ctx.scope, [{ x: 0, y: 16, z: -10, r: 16, sp: 0.3 }], '#4a8a3f');
    lifeFlags(ctx.scope, H, [
      { x: -24, z: -8, hex: '#e8a13c' }, { x: 20, z: -12, hex: '#c8443a' }, { x: -10, z: 28, hex: '#f2d76a' },
    ]);
  },
  custom(ctx: BuildCtx): void {
    const { H } = ctx;
    const ok = (x: number, z: number): boolean => ctx.clear(x, z, 2);
    // Market lane: lantern posts, pots, carts and a drum circle.
    for (const [x, z] of [[-6, 26], [4, 28], [14, 27], [-16, 25]] as const) if (ok(x, z)) P.lanternPost(ctx, x, H(x, z), z, { color: '#e8a13c' });
    for (const [x, z] of [[22, 30], [-24, 28], [34, -4]] as const) if (ok(x, z)) P.cart(ctx, x, H(x, z), z, { load: '#e8a13c', ry: x * 0.1 });
    for (const [x, z] of [[-34, 12], [30, 24]] as const) if (ok(x, z)) P.well(ctx, x, H(x, z), z, { stone: '#b08a5a', roof: '#a8442e' });
    if (ok(-22, -24)) P.drums(ctx, -22, H(-22, -24), -24, { n: 4 });
    for (const [x, z] of [[34, 6], [-36, -14], [8, 36], [-30, 28], [36, -14]] as const) if (ok(x, z)) { P.fig(ctx, x, H(x, z), z, { s: 1.4 }); ctx.block(x, z, 1.5); }
    for (const [x, z] of [[-38, 0], [38, 14]] as const) if (ok(x, z)) P.palm(ctx, x, H(x, z), z, { s: 1.1 });
    for (const [x, z] of [[-20, 32], [26, -26], [-8, -36]] as const) if (ok(x, z)) P.hay(ctx, x, H(x, z), z, { s: 1.0 });
  },
  dress: {
    palette: { leaf: ['#4a6b35', '#7a9a4a'], trunk: '#5a4230', bush: ['#4a6b35', '#7a9a4a'], flowers: ['#e8a13c', '#c8443a', '#f2f2f2'], grass: [['#6b7a35', '#a8a055'], ['#5a6b30', '#989848']], rock: '#b08a5a', critter: '#e8a13c' },
    recipe: { form: 'round', forms: [{ form: 'round', weight: 3 }, { form: 'datepalm', weight: 1 }, { form: 'acacia', weight: 1 }], treeScale: [1.1, 1.6], props: ['matka', 'hay', 'mudwall', 'bloom'], critters: 'butterflies', density: 1.1 },
  },
  grass: { colors: [['#6b7a35', '#a8a055'], ['#5a6b30', '#989848']], count: 1800 },
};
