import * as THREE from 'three';
import { mulberry32 } from '../../../noise.ts';
import type { KitScope } from '../kit/scope.ts';
import { mergeGeos } from '../kit/scope.ts';
import { softShadows } from '../kit/shadows.ts';
import type { BlobShadows } from '../kit/shadows.ts';
import { promenadeTex, azulejoTex } from './tex.ts';

export type Height = (x: number, z: number) => number;
export type Block = (x: number, z: number, r: number) => void;

export function M(x: number, y: number, z: number, ry = 0, s = 1, sy?: number): THREE.Matrix4 {
  return new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)),
    new THREE.Vector3(s, sy ?? s, s),
  );
}

/** Tint a geometry with a flat vertex colour (clay-toy paint). */
export function C(geo: THREE.BufferGeometry, hex: string): THREE.BufferGeometry {
  const col = new THREE.Color(hex);
  const n = geo.attributes.position!.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) arr.set([col.r, col.g, col.b], i * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return geo;
}

function flatMesh(scope: KitScope, geos: THREE.BufferGeometry[], rough = 0.7): THREE.Mesh {
  const mesh = new THREE.Mesh(
    scope.track(mergeGeos(geos)),
    scope.track(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough, metalness: 0 })),
  );
  mesh.castShadow = true; mesh.receiveShadow = true;
  scope.add(mesh);
  return mesh;
}

export const PALMS: [number, number][] = [
  [26, 14], [29, 4], [27, -8], [31, -18], [24, 22], [33, 12],
  [-24, 30], [-30, 22], [-27, -24], [-32, -14], [14, 32], [-14, 33],
];

/** Coconut palms: leaning clay trunks, star fronds, green coconut clusters. One draw. */
export function buildPalms(scope: KitScope, height: Height, block: Block, blobs: BlobShadows): void {
  const parts: THREE.BufferGeometry[] = [];
  const rnd = mulberry32(77);
  for (const [x, z] of PALMS) {
    const gy = height(x, z);
    const lean = 0.25 + rnd() * 0.3, a = rnd() * Math.PI * 2;
    const h = 4.2 + rnd() * 1.4;
    const tx = x + Math.cos(a) * lean * h * 0.4, tz = z + Math.sin(a) * lean * h * 0.4;
    const trunk = new THREE.CylinderGeometry(0.14, 0.24, h, 8);
    trunk.translate(0, h / 2, 0);
    trunk.applyMatrix4(new THREE.Matrix4().makeRotationZ(lean * 0.35));
    trunk.rotateY(a);
    trunk.translate(x, gy, z);
    parts.push(C(trunk, '#8a6242'));
    for (let i = 0; i < 7; i++) {
      const fa = (i / 7) * Math.PI * 2 + rnd() * 0.4;
      const leaf = new THREE.SphereGeometry(0.5, 7, 5);
      leaf.scale(2.4, 0.28, 0.9);
      leaf.translate(1.9, 0, 0);
      leaf.rotateX(0.35 + rnd() * 0.25);
      leaf.rotateY(fa);
      leaf.translate(tx, gy + h * 0.98, tz);
      parts.push(C(leaf, i % 2 ? '#3f8a44' : '#55a84f'));
    }
    for (let i = 0; i < 3; i++) {
      const nut = new THREE.SphereGeometry(0.16, 8, 6);
      nut.translate(tx + (rnd() - 0.5) * 0.5, gy + h * 0.98 - 0.3, tz + (rnd() - 0.5) * 0.5);
      parts.push(C(nut, '#4a7a2e'));
    }
    block(x, z, 0.55);
    blobs.add(x, z, gy, 1.6, 0.4);
  }
  flatMesh(scope, parts, 0.75);
}

/** Beach umbrellas + towels: chunky striped canopies. One draw. */
export function buildUmbrellas(scope: KitScope, height: Height, block: Block): void {
  const spots: [number, number, string, string][] = [
    [17, 13, '#e8452e', '#fbf4e4'], [21, 7, '#2b7fb6', '#ffd94a'],
    [20, -6, '#3d9a57', '#fbf4e4'], [18, -14, '#e87fb6', '#7fb2e5'],
    [-17, 15, '#ffd94a', '#e8452e'], [-20, -9, '#7fb2e5', '#fbf4e4'],
  ];
  const parts: THREE.BufferGeometry[] = [];
  for (const [x, z, cA, cB] of spots) {
    const gy = height(x, z);
    const pole = new THREE.CylinderGeometry(0.05, 0.05, 2.4, 7);
    pole.translate(x, gy + 1.2, z);
    parts.push(C(pole, '#8a6a4d'));
    for (let i = 0; i < 8; i++) {
      const a0 = (i / 8) * Math.PI * 2, len = Math.PI * 2 / 8;
      const seg = new THREE.CylinderGeometry(0.06, 1.5, 0.7, 4, 1, false, a0, len);
      seg.translate(x, gy + 2.5, z);
      parts.push(C(seg, i % 2 ? cA : cB));
    }
    const tip = new THREE.SphereGeometry(0.09, 7, 6);
    tip.translate(x, gy + 2.95, z);
    parts.push(C(tip, cA));
    const towel = new THREE.BoxGeometry(1.1, 0.06, 1.8);
    towel.rotateY(x * 0.7 + z);
    towel.translate(x + 1.2, gy + 0.05, z + 0.4);
    parts.push(C(towel, cB));
    block(x, z, 0.5);
  }
  flatMesh(scope, parts, 0.8);
}

/** Kiosk with striped awning + pile of green coconuts. One draw + blocker. */
export function buildKiosk(scope: KitScope, height: Height, block: Block, blobs: BlobShadows): { x: number; z: number } {
  const x = 22, z = 24, gy = height(x, z);
  const face = Math.atan2(-x, -z);
  const parts: THREE.BufferGeometry[] = [];
  const body = new THREE.BoxGeometry(3.2, 2.2, 2.2);
  body.translate(0, 1.1, 0); body.rotateY(face); body.translate(x, gy, z);
  parts.push(C(body, '#f5efe0'));
  const counter = new THREE.BoxGeometry(3.5, 0.14, 0.7);
  counter.translate(0, 1.25, 0); counter.rotateY(face);
  counter.translate(x + Math.sin(face) * 1.3, gy, z + Math.cos(face) * 1.3);
  parts.push(C(counter, '#6b4423'));
  for (let i = 0; i < 6; i++) {
    const stripe = new THREE.BoxGeometry(0.55, 0.1, 2.6);
    stripe.rotateX(-0.28); // awning tilts toward the front
    stripe.rotateY(face);
    stripe.translate(
      x - Math.cos(face) * (1.35 - i * 0.54) + Math.sin(face) * 1.5,
      gy + 2.5,
      z + Math.sin(face) * (1.35 - i * 0.54) + Math.cos(face) * 1.5,
    );
    parts.push(C(stripe, i % 2 ? '#2b9a6a' : '#fbf4e4'));
  }
  for (const side of [-1.35, 1.35]) { // awning poles at the front corners
    const pole = new THREE.CylinderGeometry(0.05, 0.05, 2.5, 7);
    pole.translate(
      x - Math.cos(face) * side + Math.sin(face) * 2.6,
      gy + 1.25,
      z + Math.sin(face) * side + Math.cos(face) * 2.6,
    );
    parts.push(C(pole, '#6b4423'));
  }
  const hatch = new THREE.BoxGeometry(1.8, 1.0, 0.1); // dark serving hatch
  hatch.rotateY(face);
  hatch.translate(x + Math.sin(face) * 1.12, gy + 1.3, z + Math.cos(face) * 1.12);
  parts.push(C(hatch, '#3d2b18'));
  const rnd = mulberry32(913);
  for (let i = 0; i < 9; i++) {
    const nut = new THREE.SphereGeometry(0.17, 8, 6);
    nut.translate(
      x + Math.sin(face) * 1.3 + (rnd() - 0.5) * 1.6,
      gy + 1.45 + (i > 5 ? 0.3 : 0),
      z + Math.cos(face) * 1.3 + (rnd() - 0.5) * 0.4,
    );
    parts.push(C(nut, '#4a7a2e'));
  }
  flatMesh(scope, parts, 0.75);
  block(x, z, 2.2);
  blobs.add(x, z, gy, 2.8, 0.4);
  return { x, z };
}

/** Sugarloaf + Corcovado + jungle ridge: smooth clay domes. One draw. */
export function buildHills(scope: KitScope): void {
  const rnd = mulberry32(31);
  const parts: THREE.BufferGeometry[] = [];
  const dome = (x: number, z: number, sx: number, sy: number, sz: number, col: string, seed: number): void => {
    const g = new THREE.SphereGeometry(1, 24, 14);
    const p = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const n = 1 + (Math.sin(p.getX(i) * 2.1 + seed) * Math.sin(p.getZ(i) * 1.7 + seed * 2) * 0.12);
      p.setXYZ(i, p.getX(i) * n, p.getY(i) * (p.getY(i) < 0 ? 0.15 : n), p.getZ(i) * n);
    }
    g.computeVertexNormals();
    g.scale(sx, sy, sz);
    g.translate(x, -sy * 0.15, z);
    parts.push(C(g, col));
    void rnd;
  };
  dome(-34, -52, 13, 17, 11, '#9a8a7a', 1.7); // sugarloaf rock
  dome(-33, -50, 14.5, 7, 12.5, '#3f7a3a', 4.2); // jungle skirt
  dome(16, -58, 15, 21, 13, '#4a7a3f', 8.9); // corcovado (cristo stands here)
  dome(44, -40, 12, 12, 10, '#55a84f', 3.1);
  dome(-58, -18, 11, 10, 10, '#3f7a3a', 5.6);
  dome(58, 6, 12, 9, 11, '#4a8a45', 7.3);
  const m = flatMesh(scope, parts, 0.95);
  m.castShadow = false;
}

/** Colourful hillside houses far away (outside play), sitting on the terrain. One instanced draw. */
export function buildHouses(scope: KitScope, height: Height): void {
  const rnd = mulberry32(4242);
  const cols = ['#e8452e', '#ffd94a', '#2b7fb6', '#3d9a57', '#e87fb6', '#f5822e', '#fbf4e4', '#7fb2e5'];
  const geo = new THREE.BoxGeometry(1, 1, 1);
  geo.translate(0, 0.5, 0);
  scope.track(geo);
  const mat = scope.track(new THREE.MeshStandardMaterial({ roughness: 0.85 }));
  const spots: THREE.Matrix4[] = [];
  const tints: THREE.Color[] = [];
  const clusters: [number, number, number][] = [[-52, -34, 26], [52, -24, 22], [38, -52, 18]];
  for (const [cx, cz, n] of clusters) {
    for (let i = 0; i < n; i++) {
      const x = cx + (rnd() - 0.5) * 22, z = cz + (rnd() - 0.5) * 14;
      const w = 2 + rnd() * 2.2, hgt = 1.6 + rnd() * 2.4, d = 2 + rnd() * 2;
      spots.push(M(x, Math.max(height(x, z), -0.5) - 0.3, z, rnd() * 0.6, 1).multiply(
        new THREE.Matrix4().makeScale(w, hgt, d)));
      tints.push(new THREE.Color(cols[Math.floor(rnd() * cols.length)]!));
    }
  }
  const inst = new THREE.InstancedMesh(geo, mat, spots.length);
  spots.forEach((m, i) => { inst.setMatrixAt(i, m); inst.setColorAt(i, tints[i]!); });
  inst.instanceMatrix.needsUpdate = true;
  if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  inst.frustumCulled = false;
  scope.add(inst);
  scope.track(inst);
}

/** Cable car: two towers (merged) + line + 2 moving cabins. */
export function buildCableCar(scope: KitScope, height: Height, block: Block): THREE.Group[] {
  const tA = new THREE.Vector3(-44, 13, -44), tB = new THREE.Vector3(-20, 4.5, -20);
  void height;
  const parts: THREE.BufferGeometry[] = [];
  for (const t of [tA, tB]) {
    const leg = new THREE.CylinderGeometry(0.25, 0.4, 12, 8);
    leg.translate(t.x, t.y - 1, t.z);
    parts.push(C(leg, '#c8443a'));
    const arm = new THREE.BoxGeometry(4.4, 0.5, 0.5);
    arm.translate(t.x, t.y + 5, t.z);
    parts.push(C(arm, '#8a3b2e'));
  }
  flatMesh(scope, parts, 0.7);
  block(tB.x, tB.z, 1.2);
  const lineMat = scope.track(new THREE.LineBasicMaterial({ color: '#3a3230' }));
  const lineGeo = scope.track(new THREE.BufferGeometry().setFromPoints([tA.clone().add(new THREE.Vector3(0, 5, 0)), tB.clone().add(new THREE.Vector3(0, 5, 0))]));
  scope.add(new THREE.Line(lineGeo, lineMat));
  const cabins: THREE.Group[] = [];
  for (let i = 0; i < 2; i++) {
    const cab = new THREE.Group();
    const boxG = new THREE.BoxGeometry(1.6, 1.6, 1.6);
    const box = new THREE.Mesh(scope.track(boxG), scope.track(new THREE.MeshStandardMaterial({ color: i ? '#ffd94a' : '#e8452e', roughness: 0.6 })));
    box.castShadow = true;
    const roofG = new THREE.SphereGeometry(0.9, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2);
    const roof = new THREE.Mesh(scope.track(roofG), scope.track(new THREE.MeshStandardMaterial({ color: '#fbf4e4', roughness: 0.7 })));
    roof.position.y = 0.8; roof.scale.set(0.95, 0.6, 0.95);
    const hanger = new THREE.Mesh(scope.track(new THREE.CylinderGeometry(0.06, 0.06, 1.6, 6)), scope.track(new THREE.MeshStandardMaterial({ color: '#3a3230', roughness: 0.7 })));
    hanger.position.y = 2.2;
    cab.add(box, roof, hanger);
    cab.userData.f = i * 0.5;
    scope.add(cab);
    cabins.push(cab);
  }
  scope.onUpdate((t) => {
    for (const cab of cabins) {
      const f = (t * 0.03 + cab.userData.f as number) % 2;
      const g = f < 1 ? f : 2 - f;
      cab.position.lerpVectors(tA, tB, g).add(new THREE.Vector3(0, 4.1, 0));
    }
  });
  return cabins;
}

/** Sailboats on the bay: hull + mast + white sail. One merged draw, gentle bob. */
export function buildBoats(scope: KitScope): void {
  const spots: [number, number, number, string][] = [
    [40, -6, 0.5, '#e8452e'], [46, 8, -0.4, '#2b7fb6'], [38, 18, 0.9, '#3d9a57'],
  ];
  const parts: THREE.BufferGeometry[] = [];
  for (const [x, z, ry, col] of spots) {
    const hull = new THREE.SphereGeometry(1, 12, 8);
    hull.scale(2.2, 0.7, 0.8);
    hull.rotateY(ry); hull.translate(x, -0.1, z);
    parts.push(C(hull, col));
    const mast = new THREE.CylinderGeometry(0.07, 0.07, 4.4, 6);
    mast.translate(x, 2.2, z);
    parts.push(C(mast, '#6b4423'));
    const sail = new THREE.BufferGeometry();
    sail.setAttribute('position', new THREE.Float32BufferAttribute([
      0, 0, 0, 0, 3.4, 0, 1.9, 0.4, 0,
    ], 3));
    sail.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 0, 1, 1, 0], 2));
    sail.computeVertexNormals();
    sail.rotateY(ry); sail.translate(x, 0.9, z);
    parts.push(C(sail, '#fbf4e4'));
  }
  const mesh = flatMesh(scope, parts, 0.7);
  mesh.castShadow = false;
  scope.onUpdate((t) => {
    mesh.position.y = Math.sin(t * 0.9) * 0.12;
    mesh.rotation.z = Math.sin(t * 0.6) * 0.008;
  });
}

/** Footvolley net just off the arena. Posts + grid net. */
export function buildNet(scope: KitScope, height: Height, block: Block): void {
  const x = 0, z = 27, gy = height(x, z);
  const parts: THREE.BufferGeometry[] = [];
  for (const dx of [-3.4, 3.4]) {
    const post = new THREE.CylinderGeometry(0.09, 0.11, 2.2, 8);
    post.translate(x + dx, gy + 1.1, z);
    parts.push(C(post, '#2b7fb6'));
    block(x + dx, z, 0.5);
  }
  flatMesh(scope, parts, 0.7);
  const netGeo = new THREE.PlaneGeometry(6.8, 1.1, 14, 3);
  netGeo.translate(x, gy + 1.55, z);
  scope.track(netGeo);
  const net = new THREE.Mesh(netGeo, scope.track(new THREE.MeshStandardMaterial({
    color: '#fbf4e4', wireframe: true, transparent: true, opacity: 0.85, roughness: 0.9,
  })));
  scope.add(net);
  const ball = new THREE.Mesh(scope.track(new THREE.SphereGeometry(0.28, 12, 10)),
    scope.track(new THREE.MeshStandardMaterial({ color: '#ffd94a', roughness: 0.6 })));
  ball.position.set(x + 1.4, gy + 0.28, z + 1.8);
  ball.castShadow = true;
  scope.add(ball);
  block(x + 1.4, z + 1.8, 0.4);
}

/** Azulejo-tiled steps climbing the west slope. One textured draw. */
export function buildSteps(scope: KitScope, height: Height, block: Block): void {
  const x = -26, z = -2;
  const tex = scope.track(azulejoTex());
  tex.repeat.set(6, 1);
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 5; i++) {
    const s = new THREE.BoxGeometry(7 - i * 0.9, 0.5, 1.4);
    s.translate(x, height(x, z) + 0.25 + i * 0.5, z - i * 1.3);
    parts.push(s);
  }
  const mesh = new THREE.Mesh(
    scope.track(mergeGeos(parts)),
    scope.track(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.65 })),
  );
  mesh.castShadow = true; mesh.receiveShadow = true;
  scope.add(mesh);
  block(x, z - 2.6, 3.2);
}

/** Toucans perched by the jungle slope + orchid clusters. One draw each. */
export function buildCritters(scope: KitScope, height: Height): void {
  const perches: [number, number][] = [[-22, -18], [-19, -22], [-25, -14]];
  const parts: THREE.BufferGeometry[] = [];
  for (const [x, z] of perches) {
    const gy = height(x, z);
    const branch = new THREE.CylinderGeometry(0.09, 0.12, 2.6, 7);
    branch.rotateZ(1.2); branch.rotateY(x);
    branch.translate(x, gy + 1.6, z);
    parts.push(C(branch, '#5a4028'));
    const body = new THREE.SphereGeometry(0.32, 10, 8);
    body.scale(0.9, 1.25, 0.9);
    body.translate(x, gy + 2.4, z);
    parts.push(C(body, '#26262e'));
    const throat = new THREE.SphereGeometry(0.18, 8, 6);
    throat.translate(x, gy + 2.5, z + 0.22);
    parts.push(C(throat, '#ffd94a'));
    const beak = new THREE.ConeGeometry(0.11, 0.5, 8);
    beak.rotateX(Math.PI / 2 - 0.15);
    beak.translate(x, gy + 2.62, z + 0.5);
    parts.push(C(beak, '#f5822e'));
    const tail = new THREE.BoxGeometry(0.18, 0.7, 0.08);
    tail.rotateX(0.5);
    tail.translate(x, gy + 2.0, z - 0.35);
    parts.push(C(tail, '#26262e'));
  }
  flatMesh(scope, parts, 0.7);
  const fl: THREE.BufferGeometry[] = [];
  const rnd = mulberry32(5150);
  for (let i = 0; i < 14; i++) {
    const x = -20 - rnd() * 12, z = -12 - rnd() * 12;
    const gy = height(x, z);
    for (let p = 0; p < 5; p++) {
      const a = (p / 5) * Math.PI * 2;
      const petal = new THREE.SphereGeometry(0.09, 6, 5);
      petal.scale(1, 0.4, 1.6);
      petal.translate(Math.cos(a) * 0.14, 0, Math.sin(a) * 0.14);
      petal.translate(x, gy + 0.35 + rnd() * 0.2, z);
      fl.push(C(petal, i % 3 ? '#e87fb6' : '#fbf4e4'));
    }
    const dot = new THREE.SphereGeometry(0.07, 6, 5);
    dot.translate(x, gy + 0.42, z);
    fl.push(C(dot, '#ffd94a'));
  }
  flatMesh(scope, fl, 0.7);
}

/** Wavy Copacabana promenade ribbon along the beach edge. One textured draw. */
export function buildPromenade(scope: KitScope, height: Height): void {
  const pts: [number, number][] = [];
  for (let i = 0; i <= 24; i++) {
    const z = -30 + (i / 24) * 58;
    pts.push([23.5 + Math.sin(z * 0.12) * 1.2, z]);
  }
  const pos: number[] = [], uvA: number[] = [], idx: number[] = [];
  pts.forEach(([x, z], i) => {
    const w = 1.7;
    pos.push(x - w, height(x - w, z) + 0.06, z, x + w, height(x + w, z) + 0.06, z);
    uvA.push(0, i / 4, 1, i / 4);
    if (i < pts.length - 1) { const b = i * 2; idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvA, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  scope.track(geo);
  const tex = scope.track(promenadeTex());
  tex.repeat.set(1, 1);
  const mesh = new THREE.Mesh(geo, scope.track(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9, side: THREE.DoubleSide })));
  mesh.receiveShadow = true;
  scope.add(mesh);
}
