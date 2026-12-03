import * as THREE from 'three';
import { KitScope } from '../kit/scope.ts';
import { water } from '../kit/water.ts';
import { Mats, Static, mat4, instanced, stepGeo, onionPts, pillarPts } from './masonry.ts';

// Chand Baori-like stepwell: square void, chevron (inverted-V) stair flights
// stacked two storeys high on the north/east/west faces, pillared pavilion
// on the south face, green-blue water below, low worn rim all round.
export const PIT = { x: 0, z: -31, half: 6, depth: 6 };

export function pitMask(x: number, z: number): number {
  const d = Math.max(Math.abs(x - PIT.x), Math.abs(z - PIT.z));
  if (d <= PIT.half - 0.05) return 1;
  if (d >= PIT.half + 0.25) return 0;
  const t = (d - (PIT.half - 0.05)) / 0.3;
  return 1 - t * t * (3 - 2 * t);
}

export interface WellCtx {
  scope: KitScope;
  S: Static;
  mats: Mats;
  block(x: number, z: number, r: number): void;
  groundY(x: number, z: number): number; // base height w/o pit
  heightAt(x: number, z: number): number; // final height incl. carve
}

export function buildStepwell(c: WellCtx): void {
  const { scope, S, mats, block, groundY, heightAt } = c;
  const { x: PX, z: PZ, half: H } = PIT;
  const floorY = -PIT.depth;

  // Water: green-blue, soft shore, well below the rim.
  const hw = 3.2;
  water(scope, {
    kind: 'poly',
    points: [[PX - hw, PZ - hw], [PX + hw, PZ - hw], [PX + hw, PZ + hw], [PX - hw, PZ + hw]],
    y: floorY + 1.8,
  }, { sky: '#c4e4d8', deep: '#3a9a80', flow: [0.4, 0.2], speed: 0.35 });

  // Low worn rim curb around the void (sandstone, sunk into the ground).
  const curb = H + 0.75, y0 = groundY(PX, PZ + curb);
  for (let i = -3; i <= 3; i++) {
    const t = (i / 3) * H;
    S.box(mats.sand, 1.9, 0.5, 0.7, PX + t, y0 + 0.1, PZ + curb, 0);
    S.box(mats.sand, 1.9, 0.5, 0.7, PX + t, y0 + 0.1, PZ - curb, 0);
    S.box(mats.sand, 0.7, 0.5, 1.9, PX + curb, y0 + 0.1, PZ + t, 0);
    S.box(mats.sand, 0.7, 0.5, 1.9, PX - curb, y0 + 0.1, PZ + t, 0);
  }
  for (const [ox, oz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
    S.cyl(mats.sand, 0.3, 0.36, 0.7, 8, PX + ox * curb, y0 + 0.2, PZ + oz * curb);
    S.cone(mats.sand, 0.32, 0.45, 8, PX + ox * curb, y0 + 0.75, PZ + oz * curb);
  }

  // Stepped funnel: the whole face is masonry. Deep level bands (they read as
  // ghat steps from every angle) sized to swallow the aliased carve slope,
  // plus chevron accent flights sunk into the bands for the zigzag look.
  interface Side { ax: number; az: number; bx: number; bz: number; nx: number; nz: number }
  const sides: Side[] = [
    { ax: PX - H, az: PZ + H, bx: PX + H, bz: PZ + H, nx: 0, nz: -1 }, // north (arena side)
    { ax: PX + H, az: PZ - H, bx: PX + H, bz: PZ + H, nx: -1, nz: 0 }, // east
    { ax: PX - H, az: PZ + H, bx: PX - H, bz: PZ - H, nx: 1, nz: 0 },   // west
  ];
  const rimY = groundY(PX, PZ + H + 1.2) + 0.1;
  const LEVELS = 11, DROP = 0.54;
  for (const s of sides) {
    const mx = (s.ax + s.bx) / 2, mz = (s.az + s.bz) / 2;
    const faceLen = Math.hypot(s.bx - s.ax, s.bz - s.az);
    const la = Math.atan2(s.bx - s.ax, s.bz - s.az);
    for (let k = 0; k < LEVELS; k++) {
      const yTop = rimY - 0.3 - k * DROP;
      // walk inward from the rim line until the terrain reaches this level
      let t = 0;
      for (; t < 9; t += 0.15) {
        const px = mx + s.nx * t, pz = mz + s.nz * t;
        if (heightAt(px, pz) <= yTop) break;
      }
      const cx = mx + s.nx * (t + 0.3), cz = mz + s.nz * (t + 0.3);
      S.box(mats.sand, faceLen + 0.5, 1.7, 1.15, cx, yTop - 0.75, cz, la);
    }
    // chevron accents: two stacked Vs per face with a landing break, sunk
    // into the funnel mass so they read as carved zigzag stairs
    const STEPS = 7;
    const geo = stepGeo(0.9, 0.45, 1.6);
    const acc: THREE.Matrix4[] = [];
    const yA = rimY - 0.2, yC = (yA + floorY + 1.4) / 2, yB = floorY + 1.4;
    for (let st = 0; st < 2; st++) {
      const yTop = st === 0 ? yA : yC, yBot = st === 0 ? yC : yB;
      for (const [cx0, cz0] of [[s.ax, s.az], [s.bx, s.bz]] as const) {
        const runAng = Math.atan2(mx - cx0, mz - cz0);
        for (let j = 0; j < STEPS; j++) {
          const f = (j + 0.5) / STEPS;
          const px = cx0 + (mx - cx0) * f + s.nx * 0.7;
          const pz = cz0 + (mz - cz0) * f + s.nz * 0.7;
          const py = yTop + (yBot - yTop) * f - 0.35;
          acc.push(new THREE.Matrix4().compose(
            new THREE.Vector3(px, py, pz),
            new THREE.Quaternion().setFromEuler(new THREE.Euler(0, runAng, 0)),
            new THREE.Vector3(1, 1, 1),
          ));
        }
      }
      if (st === 0) S.box(mats.sand, 2.4, 0.3, 1.6, mx + s.nx * 0.9, yC + 0.02, mz + s.nz * 0.9, la);
    }
    scope.track(geo);
    instanced(scope, geo, mats.sand, acc);
  }
  // south face below the pavilion: facing wall + lower funnel rings
  {
    const mx = PX, mz = PZ - H;
    for (let k = 4; k < LEVELS; k++) {
      const yTop = rimY - 0.3 - k * DROP;
      let t = 0;
      for (; t < 9; t += 0.15) {
        if (heightAt(mx, mz - t) <= yTop) break;
      }
      S.box(mats.sand, H * 2 + 0.5, 1.7, 1.15, mx, yTop - 0.75, mz - (t + 0.3), 0);
    }
  }

  // Pavilion on the south face: platform, pillar rows, arched back wall,
  // roof slab, central onion dome. Faces north over the water.
  const padY = groundY(PX, PZ - H - 3.2);
  const pz0 = PZ - H - 0.6; // platform front edge overlaps the rim
  S.box(mats.sand, 13.6, 0.7, 5.6, PX, padY + 0.05, pz0 - 2.8, 0);
  const wallZ = pz0 - 5.2;
  S.box(mats.sand, 13.6, 3.1, 0.8, PX, padY + 1.85, wallZ, 0);
  for (const nx of [-4.4, 0, 4.4]) {
    // arched niche: dark recess + half-torus trim + sill
    S.box(mats.dark, 2.0, 2.2, 0.2, PX + nx, padY + 1.4, wallZ + 0.42, 0);
    S.torus(mats.white, 1.05, 0.14, Math.PI, PX + nx, padY + 2.5, wallZ + 0.45, 0);
    S.box(mats.white, 2.4, 0.25, 0.5, PX + nx, padY + 0.42, wallZ + 0.5, 0);
  }
  S.box(mats.sand, 13.6, 0.45, 5.9, PX, padY + 3.6, pz0 - 2.8, 0); // roof
  for (let i = 0; i <= 12; i++) { // roof merlons
    S.box(mats.sand, 0.5, 0.45, 0.3, PX - 6.4 + i * 1.065, padY + 4.05, pz0 - 0.1, 0);
  }
  S.lathe(mats.rose, onionPts(1.7, 2.3), 18, PX, padY + 3.82, pz0 - 2.8);
  S.cyl(mats.sand, 0.12, 0.12, 0.9, 8, PX, padY + 6.4, pz0 - 2.8);
  S.sph(mats.sand, 0.2, PX, padY + 6.9, pz0 - 2.8);
  // side screen walls with whitewash rail
  for (const sx of [-6.6, 6.6]) {
    S.box(mats.honey, 0.6, 1.2, 5.4, PX + sx, padY + 1.2, pz0 - 2.8, 0);
    S.box(mats.white, 0.7, 0.18, 5.5, PX + sx, padY + 1.88, pz0 - 2.8, 0);
  }
  // Pillars: front row of four, instanced turned stone.
  const pilM: THREE.Matrix4[] = [];
  for (const px of [-5.4, -1.8, 1.8, 5.4]) {
    pilM.push(mat4(PX + px, padY + 0.4, pz0 - 0.4));
  }
  const pilGeo = new THREE.LatheGeometry(pillarPts(0.14, 3.0), 12);
  instanced(scope, pilGeo, mats.white, pilM);

  // Wooden well pulley on the east rim: legs, axle, jib arm, rope, bucket.
  {
    const px = 8.2, pz = PZ, py = groundY(px, pz);
    S.cyl(mats.wood, 0.09, 0.11, 2.2, 7, px, py + 1.1, pz + 0.8);
    S.cyl(mats.wood, 0.09, 0.11, 2.2, 7, px, py + 1.1, pz - 0.8);
    S.box(mats.wood, 0.12, 0.12, 1.9, px, py + 2.15, pz, 0);
    S.box(mats.wood, 1.6, 0.1, 0.1, px - 0.7, py + 2.15, pz, 0);
    S.cyl(mats.wood, 0.03, 0.03, 1.8, 5, px - 3, py + 1.2, pz); // rope
    S.cyl(mats.terra, 0.22, 0.16, 0.3, 8, px - 3, py + 0.1, pz); // bucket
    block(px, pz, 1);
  }

  // Block the void: ring of circles just outside the curb.
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + Math.PI / 16;
    const rr = H + 1.9;
    block(PX + Math.cos(a) * rr, PZ + Math.sin(a) * rr, 1.7);
  }
  block(PX - 5.5, pz0 - 2.8, 2.2);
  block(PX + 5.5, pz0 - 2.8, 2.2);
  block(PX, pz0 - 2.8, 2.6);
}
