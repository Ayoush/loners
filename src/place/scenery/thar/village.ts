import * as THREE from 'three';
import { KitScope } from '../kit/scope.ts';
import { mandanaTex } from '../common.ts';
import { Mats, Static, mat4, instanced } from './masonry.ts';

export interface VillageCtx {
  scope: KitScope;
  S: Static;
  mats: Mats;
  block(x: number, z: number, r: number): void;
  place(x: number, z: number): void;
  groundY(x: number, z: number): number;
  mandana?: THREE.MeshStandardMaterial;
  pilM: THREE.Matrix4[];
  domeM: THREE.Matrix4[];
  domeC: THREE.Color[];
}

// Flat overlay plane on a rotated wall face: local (lx,lz) like put(), world ry.
function facePlane(c: VillageCtx, mat: THREE.Material, w: number, h: number,
  cx: number, cz: number, y: number, lx: number, lz: number, ry: number, ryOff = 0): void {
  const cs = Math.cos(ry), sn = Math.sin(ry);
  const m = new THREE.Matrix4().compose(
    new THREE.Vector3(cx + lx * cs + lz * sn, y, cz - lx * sn + lz * cs),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry + ryOff, 0)),
    new THREE.Vector3(1, 1, 1));
  const g = new THREE.PlaneGeometry(w, h);
  c.S.add(g, mat, m);
  g.dispose();
}

// ---- Haveli: honey/rose washed courtyard house with jharokhas ----
function haveli(c: VillageCtx, cx: number, cz: number, wash: 'honey' | 'rose'): void {
  const { S, mats, block, place, groundY } = c;
  const ry = Math.atan2(-cx, -cz);
  const y0 = groundY(cx, cz) - 0.12;
  const W = wash === 'honey' ? mats.honey : mats.rose;
  const cs = Math.cos(ry), sn = Math.sin(ry);
  const put = (mat: THREE.Material, w: number, h: number, d: number,
    lx: number, ly: number, lz: number, lry = 0): void => {
    S.box(mat, w, h, d, cx + lx * cs + lz * sn, y0 + ly, cz - lx * sn + lz * cs, ry + lry);
  };
  const putC = (mat: THREE.Material, rt: number, rb: number, h: number, seg: number,
    lx: number, ly: number, lz: number): void => {
    S.cyl(mat, rt, rb, h, seg, cx + lx * cs + lz * sn, y0 + ly, cz - lx * sn + lz * cs);
  };
  const FW = 4.45; // front face offset
  put(mats.sand, 9.2, 0.55, 7.2, 0, 0.28, 0);            // plinth
  put(W, 8.6, 2.9, 6.6, 0, 2.0, 0);                      // ground floor
  put(mats.white, 8.9, 0.32, 6.9, 0, 3.6, 0);            // string course
  for (let i = 0; i < 13; i++)                          // dentil carving
    put(mats.sand, 0.24, 0.3, 0.24, -4.1 + i * 0.68, 3.32, FW + 0.05);
  put(W, 7.6, 2.5, 5.6, 0, 5.0, -0.3);                   // upper floor
  put(W, 8.0, 0.7, 6.0, 0, 6.55, -0.15);                 // parapet
  for (let i = 0; i < 11; i++) {                         // kangura merlons
    put(mats.white, 0.42, 0.45, 0.3, -3.7 + i * 0.74, 7.1, FW - 0.25);
  }
  // painted door + scalloped arch
  put(wash === 'honey' ? mats.doorA : mats.doorB, 1.5, 2.3, 0.18, 0, 1.7, FW - 0.25);
  for (const px of [-0.4, 0.4]) put(mats.dark, 0.5, 1.6, 0.06, px, 1.55, FW - 0.14);
  put(mats.white, 1.9, 0.25, 0.35, 0, 2.95, FW - 0.2);
  S.torus(mats.white, 0.85, 0.15, Math.PI,
    cx + 0 * cs + (FW - 0.15) * sn, y0 + 2.95, cz - 0 * sn + (FW - 0.15) * cs, ry);
  for (let k = 0; k <= 4; k++) {                         // arch cusps
    const a = (k / 4) * Math.PI;
    putC(mats.white, 0.16, 0.16, 0.2, 6,
      Math.cos(a) * 0.85, 2.95 + Math.sin(a) * 0.85, FW - 0.15);
  }
  // ground windows: dark recess, jali screen, white jambs, scallop cap
  for (const wx of [-2.9, 2.9]) {
    put(mats.dark, 0.95, 1.15, 0.16, wx, 1.9, FW - 0.28);
    facePlane(c, mats.jali, 0.95, 1.15, cx, cz, y0 + 1.9, wx, FW - 0.16, ry);
    put(mats.white, 0.14, 1.35, 0.18, wx - 0.55, 1.9, FW - 0.22);
    put(mats.white, 0.14, 1.35, 0.18, wx + 0.55, 1.9, FW - 0.22);
    put(mats.white, 1.25, 0.2, 0.3, wx, 2.6, FW - 0.24);
    S.torus(mats.white, 0.55, 0.11, Math.PI,
      cx + wx * cs + (FW - 0.2) * sn, y0 + 2.6, cz - wx * sn + (FW - 0.2) * cs, ry);
  }
  // side windows so the flanks are never blank
  for (const sx of [-1, 1]) {
    for (const wz of [-1.4, 1.4]) {
      put(mats.dark, 0.16, 1.1, 0.9, sx * 4.32, 1.9, wz);
      facePlane(c, mats.jali, 0.9, 1.1, cx, cz, y0 + 1.9, sx * 4.2, wz, ry, sx * Math.PI / 2);
      put(mats.white, 0.3, 0.2, 1.2, sx * 4.3, 2.58, wz);
    }
    for (const wz of [-1.2, 0.8]) {
      put(mats.dark, 0.16, 1.0, 0.85, sx * 3.82, 5.0, wz);
      facePlane(c, mats.jali, 0.85, 1.0, cx, cz, y0 + 5.0, sx * 3.7, wz, ry, sx * Math.PI / 2);
      put(mats.white, 0.3, 0.2, 1.1, sx * 3.8, 5.62, wz);
    }
  }
  // three jharokha bays on the upper front: lamplight glows in the middle one
  for (const jx of [-2.4, 0, 2.4]) {
    put(W, 1.35, 0.2, 0.7, jx, 4.35, FW - 0.35 + 0.3);   // sill
    put(jx === 0 ? mats.lamp : mats.dark, 1.0, 1.15, 0.14, jx, 5.0, FW - 0.28); // inset
    if (jx !== 0) facePlane(c, mats.jali, 1.0, 1.15, cx, cz, y0 + 5.0, jx, FW - 0.16, ry);
    putC(mats.sand, 0.08, 0.09, 1.15, 8, jx - 0.55, 5.0, FW + 0.15);
    putC(mats.sand, 0.08, 0.09, 1.15, 8, jx + 0.55, 5.0, FW + 0.15);
    put(mats.sand, 1.45, 0.16, 0.75, jx, 5.62, FW - 0.2); // cap slab
    put(mats.white, 0.5, 0.35, 0.5, jx - 0.45, 4.15, FW + 0.1); // brackets
    put(mats.white, 0.5, 0.35, 0.5, jx + 0.45, 4.15, FW + 0.1);
  }
  c.domeM.push(
    mat4(cx + -2.4 * cs + (FW + 0.1) * sn, y0 + 5.7, cz + 2.4 * sn + (FW + 0.1) * cs, ry, new THREE.Vector3(0.42, 0.42, 0.42)),
    mat4(cx + 0 * cs + (FW + 0.1) * sn, y0 + 5.7, cz - 0 * sn + (FW + 0.1) * cs, ry, new THREE.Vector3(0.42, 0.42, 0.42)),
    mat4(cx + 2.4 * cs + (FW + 0.1) * sn, y0 + 5.7, cz - 2.4 * sn + (FW + 0.1) * cs, ry, new THREE.Vector3(0.42, 0.42, 0.42)),
  );
  for (let k = 0; k < 3; k++) c.domeC.push(new THREE.Color('#e8d5ae'));
  for (const jx of [-2.4, 0, 2.4]) // finial spikes on the bay domes
    putC(mats.sand, 0.02, 0.09, 0.4, 8, jx, 6.65, FW + 0.1);
  // corner domlets on the parapet
  for (const sx of [-3.6, 3.6]) {
    put(mats.sand, 1.0, 0.25, 1.0, sx, 6.95, FW - 0.4);
    c.domeM.push(mat4(cx + sx * cs + (FW - 0.4) * sn, y0 + 7.07, cz - sx * sn + (FW - 0.4) * cs,
      0, new THREE.Vector3(0.36, 0.36, 0.36)));
    c.domeC.push(new THREE.Color('#b28a58'));
    putC(mats.sand, 0.02, 0.08, 0.32, 8, sx, 7.85, FW - 0.4);
  }
  block(cx, cz, 5.2);
  place(cx + Math.sin(ry) * 7.5, cz + Math.cos(ry) * 7.5);
}

// ---- Jhonpa hut: round mud walls, conical thatch, mandana band ----
function hut(c: VillageCtx, x: number, z: number, awning: boolean): void {
  const { scope, S, mats, block, place, groundY } = c;
  const y0 = groundY(x, z) - 0.1;
  if (!c.mandana) {
    c.mandana = new THREE.MeshStandardMaterial({ map: mandanaTex(), roughness: 0.95 });
    scope.track(c.mandana.map!); scope.track(c.mandana);
  }
  const wall = new THREE.CylinderGeometry(2.15, 2.25, 1.9, 16);
  S.add(wall, c.mandana, mat4(x, y0 + 0.95, z));
  wall.dispose();
  const cone = new THREE.ConeGeometry(2.95, 2.1, 16);
  S.add(cone, mats.thatch, mat4(x, y0 + 2.9, z));
  cone.dispose();
  S.sph(mats.wood, 0.2, x, y0 + 4.05, z);
  S.box(x > 0 ? mats.doorA : mats.doorB, 0.95, 1.35, 0.14, x, y0 + 0.75, z + 2.2);
  S.box(mats.white, 1.15, 0.14, 0.2, x, y0 + 1.5, z + 2.2); // lintel
  S.cyl(mats.wood, 0.3, 0.36, 0.35, 8, x, y0 + 0.18, z + 2.35); // threshold
  if (awning) { // lean-to awning on posts, charpai beneath
    for (const px of [-1.4, 1.4]) S.cyl(mats.wood, 0.09, 0.11, 2.2, 7, x + px, y0 + 1.1, z + 3.6);
    S.box(mats.thatch, 3.6, 0.16, 2.2, x, y0 + 2.25, z + 3.0, 0, 1);
    charpai(c, x, z + 3.1, 0.2);
  }
  block(x, z, 2.8);
  place(x + 3.4, z + 1.2);
}

// ---- Rope charpai daybed ----
export function charpai(c: VillageCtx, x: number, z: number, ry: number): void {
  const { S, mats, block, groundY } = c;
  const y0 = groundY(x, z);
  const cs = Math.cos(ry), sn = Math.sin(ry);
  const put = (mat: THREE.Material, w: number, h: number, d: number, lx: number, ly: number, lz: number): void =>
    S.box(mat, w, h, d, x + lx * cs + lz * sn, y0 + ly, z - lx * sn + lz * cs, ry);
  put(mats.wood, 1.9, 0.12, 0.12, 0, 0.45, 0.45);
  put(mats.wood, 1.9, 0.12, 0.12, 0, 0.45, -0.45);
  put(mats.wood, 0.12, 0.12, 1.0, 0.9, 0.45, 0);
  put(mats.wood, 0.12, 0.12, 1.0, -0.9, 0.45, 0);
  for (const [lx, lz] of [[-0.85, -0.4], [0.85, -0.4], [-0.85, 0.4], [0.85, 0.4]] as const)
    put(mats.wood, 0.12, 0.45, 0.12, lx, 0.22, lz);
  put(mats.weave, 1.7, 0.07, 0.8, 0, 0.53, 0);
  put(mats.cloth, 0.5, 0.16, 0.7, -0.55, 0.64, 0); // bolster
  block(x, z, 1.3);
}

// ---- Chhatri pillars/domes are collected for single instanced draws ----
function chhatri(c: VillageCtx, x: number, z: number, s: number): void {
  const { S, mats, block, place, groundY } = c;
  const y0 = groundY(x, z) - 0.08;
  S.box(mats.sand, 3.6 * s, 0.5 * s, 3.6 * s, x, y0 + 0.25 * s, z, 0.4);
  S.box(mats.sand, 3.2 * s, 0.35 * s, 3.2 * s, x, y0 + 2.95 * s, z, 0.4);
  const cs = Math.cos(0.4), sn = Math.sin(0.4);
  for (const [ox, oz] of [[-1.25, -1.25], [1.25, -1.25], [-1.25, 1.25], [1.25, 1.25]] as const) {
    c.pilM.push(mat4(
      x + (ox * s) * cs + (oz * s) * sn, y0 + 0.5 * s, z - (ox * s) * sn + (oz * s) * cs,
      0, new THREE.Vector3(s, s, s)));
    S.box(mats.sand, 0.5 * s, 0.25 * s, 0.5 * s,
      x + (ox * s) * cs + (oz * s) * sn, y0 + 2.75 * s, z - (ox * s) * sn + (oz * s) * cs, 0.4);
  }
  c.domeM.push(mat4(x, y0 + 3.12 * s, z, 0, new THREE.Vector3(1.05 * s, 1.05 * s, 1.05 * s)));
  c.domeC.push(new THREE.Color('#c9a06a'));
  S.cone(mats.sand, 0.1 * s, 0.5 * s, 8, x, y0 + 5.2 * s, z); // finial spike
  S.sph(mats.sand, 0.09 * s, x, y0 + 5.0 * s, z);
  block(x, z, 2.3 * s);
  place(x + 3.1 * s, z + 1.2);
}

// mud wall run with a gate gap
function wallRun(c: VillageCtx, x1: number, z1: number, x2: number, z2: number,
  gapAt = -1, gapW = 0): void {
  const { S, mats, block, groundY } = c;
  const len = Math.hypot(x2 - x1, z2 - z1);
  const n = Math.max(1, Math.round(len / 2.3));
  const ry = Math.atan2(x2 - x1, z2 - z1);
  for (let i = 0; i < n; i++) {
    const f = (i + 0.5) / n;
    if (gapAt >= 0 && Math.abs(f - gapAt) * len < gapW) continue;
    const x = x1 + (x2 - x1) * f, z = z1 + (z2 - z1) * f;
    const y = groundY(x, z);
    S.box(mats.mud, 2.4, 0.78, 0.5, x, y + 0.22, z, ry);
    S.box(mats.white, 2.45, 0.12, 0.55, x, y + 0.66, z, ry);
    block(x, z, 1.1);
  }
}

export function buildVillage(c: VillageCtx): void {
  const { scope, S, mats, block, place, groundY } = c;

  haveli(c, -30, -14, 'honey');
  haveli(c, -34, 1, 'rose');
  haveli(c, 30, -12, 'rose');
  haveli(c, 33, 3, 'honey');
  haveli(c, -19, 27, 'rose');

  hut(c, 22, 22, false);
  hut(c, 28.5, 27.5, false);
  hut(c, -26, 20, true);
  hut(c, -20.5, 32, false);
  hut(c, 13, 26, true);
  hut(c, -13, 25.5, false);

  chhatri(c, -12.5, -27.5, 1);
  chhatri(c, 19.5, -31, 0.9);
  chhatri(c, 27, -33, 1.1);
  chhatri(c, -27, -35, 1);

  // low mud courtyard walls with gate gaps
  wallRun(c, -24.5, -20, -24.5, -8, 0.55, 1.6);
  wallRun(c, 24.5, -18, 24.5, -6, 0.5, 1.6);
  wallRun(c, -3.2, -24.2, -3.2, -21);
  wallRun(c, 3.2, -24.2, 3.2, -21);
  wallRun(c, -28.5, 23.5, -23.5, 23.5, 0.5, 1.4);
  wallRun(c, 8, 29.5, 19, 29.5, 0.5, 1.2);
  wallRun(c, -19, 28.5, -8, 28.5, 0.5, 1.2);
  wallRun(c, 6, -21, 18, -21, 0.13, 1.6); // gap where the path crosses to story 0
  wallRun(c, -18, -21, -6, -21, 0.55, 1.4);

  charpai(c, -24.5, -11.5, 0.35);
  place(-24.5, -10);
  charpai(c, -15.5, 23.5, 0.5);
  charpai(c, 17, -20, -0.3);

  // wooden cart with big spoked wheels
  {
    const x = 26, z = -1, ry = 0.5, y0 = groundY(x, z);
    const cs = Math.cos(ry), sn = Math.sin(ry);
    const put = (mat: THREE.Material, w: number, h: number, d: number, lx: number, ly: number, lz: number): void =>
      S.box(mat, w, h, d, x + lx * cs + lz * sn, y0 + ly, z - lx * sn + lz * cs, ry);
    put(mats.wood, 2.4, 0.18, 1.3, 0, 0.95, 0);
    put(mats.wood, 2.4, 0.4, 0.12, 0, 1.2, 0.6);
    put(mats.wood, 2.4, 0.4, 0.12, 0, 1.2, -0.6);
    for (const s of [-0.78, 0.78]) { // big spoked wheels on the flanks
      S.torus(mats.wood, 0.72, 0.11, Math.PI * 2,
        x + 0.2 * cs + s * sn, y0 + 0.72, z - 0.2 * sn + s * cs, ry);
    }
    put(mats.wood, 2.2, 0.1, 0.1, 0, 1.0, 1.6);
    put(mats.wood, 2.2, 0.1, 0.1, 0, 1.0, -1.6);
    block(x, z, 1.9);
    place(x + 2.2, z + 1.4);
  }

  // matka water-pot stacks
  {
    const pts: THREE.Vector2[] = [
      new THREE.Vector2(0.02, 0), new THREE.Vector2(0.3, 0.03), new THREE.Vector2(0.42, 0.3),
      new THREE.Vector2(0.38, 0.58), new THREE.Vector2(0.26, 0.72), new THREE.Vector2(0.3, 0.8),
    ];
    const pot = new THREE.LatheGeometry(pts, 12);
    const spots: [number, number, number][] = [
      [10, -23, 0], [10.9, -22.7, 0], [10.4, -23.2, 0.82],
      [-24, 21.5, 0], [-23.2, 22.1, 0],
      [26.5, -10, 0], [27.3, -9.5, 0],
      [14.6, 24.2, 0], [-11.5, 24, 0], [-14.5, 24.2, 0], [12, -23.2, 0],
    ];
    const pm: THREE.Matrix4[] = spots.map(([x, z, dy]) => mat4(x, groundY(x, z) + dy, z, (x * 3.1 + z) % 3));
    instanced(scope, pot, mats.terra, pm);
    // thin white painted band around each pot's shoulder
    const bandGeo = new THREE.TorusGeometry(0.39, 0.035, 6, 16);
    bandGeo.rotateX(Math.PI / 2);
    instanced(scope, bandGeo, mats.white,
      spots.map(([x, z, dy]) => mat4(x, groundY(x, z) + dy + 0.5, z)));
    block(10.4, -23, 1.1); block(-23.6, 21.8, 1.0); block(26.9, -9.8, 1.0);
    block(14.6, 24.2, 0.8); block(-13, 24.1, 1.0); block(12, -23.2, 0.8);
  }

  // marigold pennant strings: poles + sagging ropes + instanced flags
  {
    const poleTops: [number, number][][] = [
      [[-27.5, -20], [-27.5, 8]],
      [[27.5, -18], [27, 8]],
      [[-16, -22.5], [-8, -22.5]],
      [[-28, -6], [-22, 4]],
      [[28, -6], [22, 4]],
    ];
    const ropePts: number[] = [];
    const flagM: THREE.Matrix4[] = [];
    const flagC: THREE.Color[] = [];
    const pal = ['#c8443a', '#f2a33a', '#e07b1f', '#f5d76e', '#c8443a', '#f2a33a'].map((s) => new THREE.Color(s));
    for (let si = 0; si < poleTops.length; si++) {
      const [[ax, az], [bx, bz]] = poleTops[si]!;
      const ya = groundY(ax, az) + 4.5, yb = groundY(bx, bz) + 4.5;
      S.cyl(mats.wood, 0.08, 0.11, 4.7, 7, ax, groundY(ax, az) + 2.3, az);
      S.cyl(mats.wood, 0.08, 0.11, 4.7, 7, bx, groundY(bx, bz) + 2.3, bz);
      block(ax, az, 0.4); block(bx, bz, 0.4);
      let prev: THREE.Vector3 | null = null;
      const N = 14;
      for (let i = 0; i <= N; i++) {
        const f = i / N;
        const sag = Math.sin(f * Math.PI) * 0.9;
        const p = new THREE.Vector3(ax + (bx - ax) * f, ya + (yb - ya) * f - sag, az + (bz - az) * f);
        if (prev) ropePts.push(prev.x, prev.y, prev.z, p.x, p.y, p.z);
        prev = p;
        if (i > 0 && i < N) {
          flagM.push(mat4(p.x, p.y - 0.35, p.z, Math.atan2(bx - ax, bz - az)));
          flagC.push(pal[(flagM.length + si * 5) % pal.length]!);
        }
      }
    }
    const rg = new THREE.BufferGeometry();
    rg.setAttribute('position', new THREE.Float32BufferAttribute(ropePts, 3));
    scope.track(rg);
    const rope = new THREE.LineSegments(rg, scope.track(new THREE.LineBasicMaterial({ color: '#6b4a2a' })));
    scope.add(rope);
    const tri = new THREE.BufferGeometry();
    tri.setAttribute('position', new THREE.Float32BufferAttribute([-0.21, 0, 0, 0.21, 0, 0, 0, -0.55, 0], 3));
    tri.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 1, 1, 0.5, 0], 2));
    tri.computeVertexNormals();
    const flags = instanced(scope, tri, scope.track(new THREE.MeshStandardMaterial({
      side: THREE.DoubleSide, roughness: 0.9, vertexColors: false,
    })), flagM, flagC, false);
    const e = new THREE.Euler(), q = new THREE.Quaternion(), sc = new THREE.Vector3(1, 1, 1);
    const base = flagM.map((m) => m.clone());
    scope.onUpdate((t) => {
      for (let i = 0; i < base.length; i++) {
        const b = base[i]!;
        const p = new THREE.Vector3().setFromMatrixPosition(b);
        e.set(Math.sin(t * 2.4 + i * 1.7) * 0.4, 0, Math.sin(t * 3.1 + i) * 0.25);
        q.setFromEuler(e);
        flags.setMatrixAt(i, new THREE.Matrix4().compose(p, q, sc));
      }
      flags.instanceMatrix.needsUpdate = true;
    });
  }

  // fort on a ridge in the backdrop (west-north-west, near the sunset)
  {
    const fx = -88, fz = -52;
    const ridgeMat = scope.track(new THREE.MeshStandardMaterial({ color: '#a5713f', roughness: 1 }));
    const r1 = new THREE.SphereGeometry(1, 20, 12);
    S.add(r1, ridgeMat, mat4(fx, -3, fz, 0.5, new THREE.Vector3(44, 14, 24)));
    r1.dispose();
    const r2 = new THREE.SphereGeometry(1, 16, 10);
    S.add(r2, ridgeMat, mat4(fx + 30, -4, fz + 28, 0.2, new THREE.Vector3(30, 9, 18)));
    r2.dispose();
    const fy = 8.2; // fort platform height on the ridge crest
    S.box(mats.sand, 32, 6, 3, fx, fy - 1, fz - 9, 0.35);
    S.box(mats.sand, 32, 6, 3, fx, fy - 1, fz + 9, 0.35);
    S.box(mats.sand, 3, 6, 21, fx - 16, fy - 1, fz, 0.35);
    S.box(mats.sand, 3, 6, 21, fx + 16, fy - 1, fz, 0.35);
    for (const [ox, oz] of [[-16, -9], [0, -9], [16, -9], [-16, 9], [0, 9], [16, 9]] as const) {
      const cs = Math.cos(0.35), sn = Math.sin(0.35);
      const wx = fx + ox * cs + oz * sn, wz = fz - ox * sn + oz * cs;
      S.cyl(mats.sand, 2.3, 2.7, 8.5, 10, wx, fy, wz);
      S.cyl(mats.sand, 2.8, 2.8, 0.8, 10, wx, fy + 4.6, wz);
    }
    S.box(mats.dark, 4, 4.5, 1, fx, fy - 0.5, fz - 9, 0.35); // gate shadow
    S.cyl(mats.wood, 0.08, 0.08, 5, 6, fx, fy + 8, fz);      // flag pole
    S.box(mats.cloth, 1.6, 0.9, 0.06, fx + 0.85, fy + 9.6, fz, 0);
    for (const [ox, oz, s] of [[-8, 0, 1], [8, 0, 1], [0, 0, 1.3]] as const) {
      const cs = Math.cos(0.35), sn = Math.sin(0.35);
      c.domeM.push(mat4(fx + ox * cs + oz * sn, fy + 2.2, fz - ox * sn + oz * cs,
        0, new THREE.Vector3(s, s, s)));
      c.domeC.push(new THREE.Color('#d98a63'));
    }
  }
}
