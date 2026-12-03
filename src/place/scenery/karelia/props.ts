import * as THREE from 'three';
import type { KitScope } from '../kit/scope.ts';
import type { BlobShadows } from '../kit/shadows.ts';
import { water } from '../kit/water.ts';
import { mergeGeos } from '../kit/scope.ts';
import { kareliaHeight } from '../karelia.ts';

export type Height = (x: number, z: number) => number;

/** Paint a geometry one flat clay colour (vertex colours). */
export function C(geo: THREE.BufferGeometry, hex: string): THREE.BufferGeometry {
  const col = new THREE.Color(hex);
  const n = geo.attributes.position!.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { arr[i * 3] = col.r; arr[i * 3 + 1] = col.g; arr[i * 3 + 2] = col.b; }
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return geo;
}

export function flatMesh(scope: KitScope, geos: THREE.BufferGeometry[], rough = 0.75): THREE.Mesh {
  const mesh = new THREE.Mesh(
    scope.track(mergeGeos(geos)),
    scope.track(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough, metalness: 0 })),
  );
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  scope.add(mesh);
  return mesh;
}

/** Log izba: stacked round logs, gable roof, white carved window frames, blue trim. */
export function buildIzba(scope: KitScope, x: number, z: number, ry: number, w: number, dpt: number, wallH: number, logC: string): void {
  const gy = kareliaHeight(x, z);
  const parts: THREE.BufferGeometry[] = [];
  const add = (g: THREE.BufferGeometry, hex: string, px: number, py: number, pz: number, ry2 = 0): void => {
    g.rotateY(ry2); g.translate(px, py, pz); parts.push(C(g, hex));
  };
  const logs = Math.max(4, Math.round(wallH / 0.34));
  for (let i = 0; i < logs; i++) {
    const y = gy + 0.17 + i * 0.34;
    for (const s of [-1, 1]) { // front/back walls run along x
      const log = new THREE.CylinderGeometry(0.17, 0.17, w + 0.7, 8);
      log.rotateZ(Math.PI / 2);
      add(log, logC, 0, y, s * dpt / 2);
    }
    for (const s of [-1, 1]) { // side walls run along z
      const log = new THREE.CylinderGeometry(0.17, 0.17, dpt + 0.7, 8);
      log.rotateX(Math.PI / 2);
      add(log, logC, s * w / 2, y, 0);
    }
  }
  const top = gy + 0.17 + logs * 0.34;
  for (const s of [-1, 1]) { // gable triangles
    const tri = new THREE.CylinderGeometry(0.01, dpt / 2 + 0.3, wallH * 0.7, 4, 1);
    tri.rotateY(Math.PI / 4); tri.scale(1.35, 1, 1);
    add(tri, '#8a5a30', s * (w / 2 - 0.1), top + wallH * 0.35, 0);
  }
  for (const s of [-1, 1]) { // roof slabs with wide eaves
    const slab = new THREE.BoxGeometry(Math.hypot(w / 2 + 0.9, wallH * 0.42), 0.12, dpt + 1.6);
    const ang = Math.atan2(wallH * 0.7, w / 2 + 0.6);
    slab.rotateZ(s * -ang);
    add(slab, '#a34a33', s * (w / 4 + 0.25), top + wallH * 0.42, 0);
  }
  add(new THREE.BoxGeometry(0.5, 0.35, 0.3), '#7a4f28', w * 0.2, top + wallH * 0.85, 0); // ridge crest
  const face = dpt / 2 + 0.05;
  const wins: [number, number][] = [[-w / 4, 1.15], [w / 4, 1.15]];
  for (const [wx, wy] of wins) { // dark window + white carved frame + blue sill
    add(new THREE.BoxGeometry(0.7, 0.8, 0.1), '#2b3a4a', wx, gy + wy, face);
    add(new THREE.BoxGeometry(0.94, 0.12, 0.12), '#f5f0e1', wx, gy + wy + 0.46, face);
    add(new THREE.BoxGeometry(0.94, 0.12, 0.12), '#f5f0e1', wx, gy + wy - 0.46, face);
    for (const sx of [-1, 1]) add(new THREE.BoxGeometry(0.12, 1.0, 0.12), '#f5f0e1', wx + sx * 0.44, gy + wy, face);
    add(new THREE.BoxGeometry(1.1, 0.1, 0.22), '#2f6f8f', wx, gy + wy - 0.58, face + 0.05);
    add(new THREE.BoxGeometry(0.3, 0.18, 0.12), '#c8443a', wx, gy + wy + 0.6, face); // carved crest
  }
  add(new THREE.BoxGeometry(0.9, 1.7, 0.12), '#4a2d15', 0, gy + 0.95, face); // door
  add(new THREE.BoxGeometry(1.1, 0.14, 0.14), '#f5f0e1', 0, gy + 1.86, face);
  const m = flatMesh(scope, parts);
  m.position.set(x, 0, z);
  m.rotation.y = ry;
}

/** Signpost + floating paper lantern facing the arena. */
export function buildMarker(scope: KitScope, parts: THREE.BufferGeometry[], x: number, z: number, i: number): { x: number; z: number } {
  const gy = kareliaHeight(x, z);
  const face = Math.atan2(-x, -z);
  const post = new THREE.CylinderGeometry(0.09, 0.13, 2.0, 8);
  post.translate(0, 1.0, 0); post.rotateY(face); post.translate(x, gy, z);
  parts.push(C(post, '#6b4423'));
  const board = new THREE.BoxGeometry(0.95, 0.5, 0.07);
  board.translate(0, 1.42, 0); board.rotateY(face); board.translate(x, gy, z);
  parts.push(C(board, '#7a4f28'));
  const lx = x + Math.sin(face) * 0.62, lz = z + Math.cos(face) * 0.62;
  const arm = new THREE.CylinderGeometry(0.035, 0.035, 0.66, 6);
  arm.rotateZ(Math.PI / 2); arm.rotateY(-face);
  arm.translate((x + lx) / 2, gy + 1.95, (z + lz) / 2);
  parts.push(C(arm, '#4a2d15'));
  const paper = new THREE.Mesh(
    scope.track(new THREE.CylinderGeometry(0.17, 0.17, 0.3, 10, 1, true)),
    scope.track(new THREE.MeshStandardMaterial({
      color: '#ffd9a0', emissive: '#c46a28', emissiveIntensity: 0.9,
      transparent: true, opacity: 0.92, side: THREE.DoubleSide, roughness: 0.9,
    })),
  );
  paper.position.set(lx, gy + 1.82, lz);
  scope.add(paper);
  const gc = document.createElement('canvas');
  gc.width = gc.height = 64;
  const gg = gc.getContext('2d')!;
  const grad = gg.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, 'rgba(255,190,120,0.4)');
  grad.addColorStop(1, 'rgba(255,190,120,0)');
  gg.fillStyle = grad; gg.fillRect(0, 0, 64, 64);
  const glow = new THREE.Sprite(scope.track(new THREE.SpriteMaterial({
    map: scope.track(new THREE.CanvasTexture(gc)), transparent: true, depthWrite: false, opacity: 0.55,
  })));
  glow.scale.set(0.9, 0.9, 1);
  glow.position.copy(paper.position);
  scope.add(glow);
  scope.onUpdate((t) => {
    const sway = Math.sin(t * 1.1 + i * 1.7) * 0.05;
    paper.position.x = lx + sway;
    glow.position.x = lx + sway;
  });
  return { x, z };
}
export function buildLake(scope: KitScope, block: (x: number, z: number, r: number) => void, blobs: BlobShadows): void {
water(scope, {
  kind: 'poly',
  points: [[23, -2], [27, -4], [33, -5], [40, -2], [44, 3], [42, 9], [35, 12], [27, 11], [23, 6]],
  y: -0.5,
}, { sky: '#bfe0ea', deep: '#2e6b7a', flow: [0.4, 0.15], speed: 0.35 });
{
  const parts: THREE.BufferGeometry[] = [];
  const gy0 = kareliaHeight(22.5, 4);
  for (let i = 0; i < 5; i++) { // posts marching into the lake
    const px = 23 + i * 1.7;
    const post = new THREE.CylinderGeometry(0.11, 0.13, 1.8, 7);
    post.translate(px, gy0 - 0.4, 3.2 + (i % 2) * 1.6);
    parts.push(C(post, '#5a3a20'));
    const post2 = new THREE.CylinderGeometry(0.11, 0.13, 1.8, 7);
    post2.translate(px, gy0 - 0.4, 4.8 - (i % 2) * 1.6);
    parts.push(C(post2, '#5a3a20'));
  }
  for (let i = 0; i < 9; i++) { // planks
    const plank = new THREE.BoxGeometry(0.62, 0.07, 3.4);
    plank.translate(22.6 + i * 0.85, gy0 + 0.35, 4);
    parts.push(C(plank, i % 2 ? '#8a6238' : '#7a5230'));
  }
  flatMesh(scope, parts);
  block(23, 4, 1.6);
  blobs.add(23, 4, gy0, 3, 0.2);
}
const boatGeo = (() => { // one toy rowboat, reused twice
  const parts: THREE.BufferGeometry[] = [];
  const hull = new THREE.BoxGeometry(2.4, 0.5, 1.0);
  parts.push(C(hull, '#7a4f28'));
  for (const s of [-1, 1]) {
    const bow = new THREE.BoxGeometry(0.7, 0.45, 0.9);
    bow.rotateY(s * 0.5); bow.translate(s * 1.35, 0.05, 0);
    parts.push(C(bow, '#7a4f28'));
  }
  for (const bx of [-0.5, 0.4]) {
    const bench = new THREE.BoxGeometry(0.3, 0.08, 0.9);
    bench.translate(bx, 0.2, 0);
    parts.push(C(bench, '#a3763f'));
  }
  const oar = new THREE.CylinderGeometry(0.03, 0.03, 1.8, 6);
  oar.rotateZ(Math.PI / 2 - 0.15); oar.translate(0.2, 0.45, 0);
  parts.push(C(oar, '#c8a05a'));
  return scope.track(mergeGeos(parts));
})();
const boatMat = scope.track(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }));
const bobbers: THREE.Mesh[] = [];
for (const [bx, bz, ry, by] of [[31, 8.5, 0.5, -0.55], [24.5, -3.5, -0.9, 0.35]] as const) {
  const boat = new THREE.Mesh(boatGeo, boatMat);
  boat.position.set(bx, by, bz);
  boat.rotation.y = ry;
  boat.castShadow = true; boat.receiveShadow = true;
  scope.add(boat);
  if (by < 0) bobbers.push(boat); // the moored one floats
}
scope.onUpdate((t) => {
  for (const b of bobbers) b.position.y = -0.55 + Math.sin(t * 1.2) * 0.06;
});

}

export function buildHomes(scope: KitScope, block: (x: number, z: number, r: number) => void, blobs: BlobShadows): void {
buildIzba(scope, -26, 10, 0.9, 5.2, 4.2, 1.4, '#8a5f33');
block(-26, 10, 3.8);
blobs.add(-26, 10, kareliaHeight(-26, 10), 4.5, 0.22);
buildIzba(scope, -30, -13, -0.5, 4.2, 3.6, 1.1, '#7a5230');
block(-30, -13, 3.4);
blobs.add(-30, -13, kareliaHeight(-30, -13), 4, 0.22);
{ // banya: tiny hut + stone hearth + chimney smoke
  const parts: THREE.BufferGeometry[] = [];
  const bx = -19, bz = 21, gy = kareliaHeight(bx, bz);
  const hut = new THREE.BoxGeometry(2.6, 1.7, 2.2);
  hut.translate(bx, gy + 0.85, bz);
  parts.push(C(hut, '#6e4a28'));
  const roof = new THREE.CylinderGeometry(0.01, 2.1, 1.1, 4, 1);
  roof.rotateY(Math.PI / 4); roof.scale(1.15, 1, 1);
  roof.translate(bx, gy + 2.25, bz);
  parts.push(C(roof, '#8a8a7a'));
  const chim = new THREE.CylinderGeometry(0.12, 0.14, 1.2, 7);
  chim.translate(bx + 0.6, gy + 2.9, bz);
  parts.push(C(chim, '#5a5a52'));
  const door = new THREE.BoxGeometry(0.7, 1.2, 0.1);
  door.translate(bx - 0.5, gy + 0.6, bz + 1.12);
  parts.push(C(door, '#3a2412'));
  flatMesh(scope, parts);
  block(bx, bz, 2.2);
  blobs.add(bx, bz, gy, 2.6, 0.22);
  const sc = document.createElement('canvas');
  sc.width = sc.height = 64;
  const sg = sc.getContext('2d')!;
  const grad = sg.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, 'rgba(240,240,240,0.55)');
  grad.addColorStop(1, 'rgba(240,240,240,0)');
  sg.fillStyle = grad; sg.fillRect(0, 0, 64, 64);
  const stex = scope.track(new THREE.CanvasTexture(sc));
  const puffs: THREE.Sprite[] = [];
  for (let i = 0; i < 3; i++) {
    const s = new THREE.Sprite(scope.track(new THREE.SpriteMaterial({ map: stex, transparent: true, depthWrite: false, opacity: 0.5 })));
    s.scale.set(1.1, 1.1, 1);
    scope.add(s);
    puffs.push(s);
  }
  scope.onUpdate((t) => {
    puffs.forEach((s, i) => {
      const f = ((t * 0.25 + i / 3) % 1);
      s.position.set(bx + 0.6 + f * 1.2, gy + 3.4 + f * 2.4, bz - f * 0.8);
      const sc2 = 0.8 + f * 1.2;
      s.scale.set(sc2, sc2, 1);
    });
  });
}
{ // log picket fence around the first izba yard, with a gap facing the arena
  const parts: THREE.BufferGeometry[] = [];
  const cx = -26, cz = 10;
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2;
    if (Math.abs(a - 0.9) < 0.28) continue; // gate gap toward the arena
    const px = cx + Math.cos(a) * 6.4, pz = cz + Math.sin(a) * 5.4;
    const gy = kareliaHeight(px, pz);
    const pick = new THREE.BoxGeometry(0.14, 1.1, 0.14);
    pick.rotateY(a);
    pick.translate(px, gy + 0.55, pz);
    parts.push(C(pick, i % 3 ? '#7a5230' : '#8a6238'));
    if (i % 2 === 0) {
      const rail = new THREE.BoxGeometry(1.7, 0.09, 0.09);
      rail.rotateY(a + Math.PI / 2);
      rail.translate(px, gy + 0.75, pz);
      parts.push(C(rail, '#5a3a20'));
    }
  }
  flatMesh(scope, parts);
}

}

export function buildBirches(scope: KitScope, block: (x: number, z: number, r: number) => void, blobs: BlobShadows): void {
const birchAt: [number, number, number][] = [
  [-14, -24, 1.1], [-18, -21, 0.9], [-10, -26, 1.0], [17, -16, 1.2],
  [21, -13, 0.85], [-9, 29, 1.0], [-13, 31, 0.9], [30, -14, 1.05],
  [-34, 2, 1.1], [12, 30, 0.95], [34, 18, 0.9], [-36, -4, 1.0],
];
{
  const bc = document.createElement('canvas');
  bc.width = 64; bc.height = 128;
  const bg = bc.getContext('2d')!;
  bg.fillStyle = '#f2ede2'; bg.fillRect(0, 0, 64, 128);
  bg.fillStyle = '#2b2b2b';
  const brnd = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
  for (let i = 0; i < 26; i++) {
    const y = brnd() * 128, w = 6 + brnd() * 18, x = brnd() * 64;
    bg.fillRect(x, y, w, 2.5);
  }
  const btex = scope.track(new THREE.CanvasTexture(bc));
  btex.colorSpace = THREE.SRGBColorSpace;
  const trunkGeo = scope.track(new THREE.CylinderGeometry(0.11, 0.17, 3.6, 7));
  trunkGeo.translate(0, 1.8, 0);
  const trunkMat = scope.track(new THREE.MeshStandardMaterial({ map: btex, roughness: 0.8 }));
  const trunkM: THREE.Matrix4[] = [];
  const cano: THREE.BufferGeometry[] = [];
  birchAt.forEach(([x, z, s], i) => {
    const gy = kareliaHeight(x, z);
    trunkM.push(new THREE.Matrix4().compose(
      new THREE.Vector3(x, gy - 0.1, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0, i * 1.3, 0)),
      new THREE.Vector3(s, s * (0.9 + (i % 3) * 0.15), s)));
    block(x, z, 0.55);
    for (let k = 0; k < 3; k++) { // candy canopy blobs, clay-smooth icosahedra
      const blob = new THREE.IcosahedronGeometry((0.95 - k * 0.18) * s, 1);
      blob.translate(x + (k - 1) * 0.5 * s, gy + (3.4 + k * 0.75) * s, z + ((i + k) % 3 - 1) * 0.45 * s);
      cano.push(C(blob, k === 1 ? '#69a84f' : '#4a8a3f'));
    }
    blobs.add(x, z, gy, 1.4 * s, 0.2);
  });
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, trunkM.length);
  trunkM.forEach((m, i) => trunks.setMatrixAt(i, m));
  trunks.instanceMatrix.needsUpdate = true;
  trunks.castShadow = true; trunks.receiveShadow = true;
  scope.add(trunks);
  flatMesh(scope, cano);
}

}

export function buildPines(scope: KitScope, block: (x: number, z: number, r: number) => void, blobs: BlobShadows): void {
{
  const parts: THREE.BufferGeometry[] = [];
  const trunk = new THREE.CylinderGeometry(0.14, 0.2, 1.2, 7);
  trunk.translate(0, 0.6, 0);
  parts.push(C(trunk, '#5a3a22'));
  const tiers: [number, number, number][] = [[1.5, 1.5, 1.4], [1.15, 2.4, 1.1], [0.75, 3.2, 0.9]];
  for (const [r, y, h] of tiers) {
    const cone = new THREE.ConeGeometry(r, h + 0.7, 9);
    cone.translate(0, y, 0);
    parts.push(C(cone, '#2f6b35'));
  }
  const pineGeo = scope.track(mergeGeos(parts));
  const pineMat = scope.track(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }));
  const spots: [number, number, number][] = [
    [-38, 14, 1.2], [-40, -22, 1.4], [-24, -34, 1.1], [-8, -38, 1.3],
    [24, -30, 1.2], [38, -22, 1.0], [24, 32, 1.3], [28, 28, 1.1],
    [8, 36, 1.2], [-20, 38, 1.0], [16, -44, 1.5], [-16, -46, 1.4],
    [36, -38, 1.3], [-44, -6, 1.2],
  ];
  const mats = spots.map(([x, z, s], i) => {
    const gy = kareliaHeight(x, z);
    block(x, z, 0.9 * s);
    blobs.add(x, z, gy, 1.6 * s, 0.2);
    return new THREE.Matrix4().compose(
      new THREE.Vector3(x, gy - 0.1, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0, i * 2.1, 0)),
      new THREE.Vector3(s, s * (0.95 + (i % 3) * 0.1), s));
  });
  const pines = new THREE.InstancedMesh(pineGeo, pineMat, mats.length);
  mats.forEach((m, i) => pines.setMatrixAt(i, m));
  pines.instanceMatrix.needsUpdate = true;
  pines.castShadow = true; pines.receiveShadow = true;
  scope.add(pines);
}

}

export function buildYard(scope: KitScope, block: (x: number, z: number, r: number) => void, blobs: BlobShadows): void {
{
  const parts: THREE.BufferGeometry[] = [];
  const tx = -20.5, tz = 15.5, gy = kareliaHeight(tx, tz);
  const top = new THREE.CylinderGeometry(0.85, 0.85, 0.09, 14);
  top.translate(tx, gy + 0.72, tz);
  parts.push(C(top, '#f5f0e1'));
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.4;
    const leg = new THREE.CylinderGeometry(0.05, 0.06, 0.72, 6);
    leg.translate(tx + Math.cos(a) * 0.6, gy + 0.36, tz + Math.sin(a) * 0.6);
    parts.push(C(leg, '#6b4423'));
  }
  const belly = new THREE.SphereGeometry(0.28, 12, 10);
  belly.translate(tx, gy + 1.05, tz);
  parts.push(C(belly, '#d8a83a')); // brass samovar belly
  const neck = new THREE.CylinderGeometry(0.1, 0.16, 0.18, 8);
  neck.translate(tx, gy + 1.32, tz);
  parts.push(C(neck, '#b8862e'));
  const spout = new THREE.CylinderGeometry(0.04, 0.04, 0.3, 6);
  spout.rotateZ(Math.PI / 2); spout.translate(tx + 0.32, gy + 1.0, tz);
  parts.push(C(spout, '#b8862e'));
  for (let i = 0; i < 3; i++) {
    const cup = new THREE.CylinderGeometry(0.07, 0.05, 0.1, 8);
    const a = 1.2 + i * 1.1;
    cup.translate(tx + Math.cos(a) * 0.55, gy + 0.82, tz + Math.sin(a) * 0.55);
    parts.push(C(cup, '#c8443a'));
  }
  flatMesh(scope, parts);
  block(tx, tz, 1.2);
}
{ // swings: log A-frame + two rope seats, gently swaying
  const parts: THREE.BufferGeometry[] = [];
  const sx = 11, sz = 24, gy = kareliaHeight(sx, sz);
  for (const dx of [-1.4, 1.4]) {
    for (const dz of [-0.5, 0.5]) {
      const leg = new THREE.CylinderGeometry(0.09, 0.11, 2.6, 7);
      leg.rotateX(dz > 0 ? 0.28 : -0.28);
      leg.translate(sx + dx, gy + 1.2, sz + dz * 0.4);
      parts.push(C(leg, '#6b4423'));
    }
  }
  const bar = new THREE.CylinderGeometry(0.08, 0.08, 3.2, 7);
  bar.rotateZ(Math.PI / 2); bar.translate(sx, gy + 2.35, sz);
  parts.push(C(bar, '#4a2d15'));
  flatMesh(scope, parts);
  const seats: THREE.Group[] = [];
  for (const dx of [-0.7, 0.7]) {
    const seat = new THREE.Group();
    const ropeG = scope.track(new THREE.CylinderGeometry(0.025, 0.025, 1.5, 5));
    const ropeM = scope.track(new THREE.MeshStandardMaterial({ color: '#c8a05a', roughness: 0.9 }));
    for (const e of [-0.25, 0.25]) {
      const rope = new THREE.Mesh(ropeG, ropeM);
      rope.position.set(e, -0.75, 0);
      seat.add(rope);
    }
    const plank = new THREE.Mesh(
      scope.track(new THREE.BoxGeometry(0.6, 0.07, 0.3)),
      scope.track(new THREE.MeshStandardMaterial({ color: '#8a6238', roughness: 0.8 })));
    plank.position.y = -1.5;
    plank.castShadow = true;
    seat.add(plank);
    seat.position.set(sx + dx, gy + 2.35, sz);
    scope.add(seat);
    seats.push(seat);
  }
  scope.onUpdate((t) => {
    seats.forEach((s, i) => { s.rotation.x = Math.sin(t * 0.9 + i * 2.2) * 0.16; });
  });
  block(sx, sz, 1.8);
  blobs.add(sx, sz, gy, 2.2, 0.2);
}
{ // sunflowers along the fence + meadow, berries and mushrooms tucked in
  const parts: THREE.BufferGeometry[] = [];
  const suns: [number, number][] = [
    [-19, 12], [-21, 9], [-32, 6], [-33, 13], [-18, 27], [6, 22],
    [16, 28], [-6, 34], [26, 20], [-28, 24], [20, -22], [-22, -20],
  ];
  for (const [x, z] of suns) {
    const gy = kareliaHeight(x, z);
    const stem = new THREE.CylinderGeometry(0.035, 0.05, 1.3, 6);
    stem.translate(x, gy + 0.65, z);
    parts.push(C(stem, '#3e6b2f'));
    const leaf = new THREE.SphereGeometry(0.14, 6, 5);
    leaf.scale(1.4, 0.4, 0.7); leaf.translate(x + 0.14, gy + 0.7, z);
    parts.push(C(leaf, '#4a8a3f'));
    const face = Math.atan2(-x, -z);
    const disk = new THREE.CylinderGeometry(0.2, 0.2, 0.06, 10);
    disk.rotateX(Math.PI / 2 - 0.25); disk.rotateY(face);
    disk.translate(x, gy + 1.36, z);
    parts.push(C(disk, '#5a3a1e'));
    for (let p = 0; p < 8; p++) {
      const a = (p / 8) * Math.PI * 2;
      const petal = new THREE.PlaneGeometry(0.13, 0.22);
      petal.translate(0, 0.28, 0);
      petal.rotateX(-0.25); petal.rotateZ(a); petal.rotateY(face);
      petal.translate(x, gy + 1.36, z);
      parts.push(C(petal, '#f2b83a'));
    }
  }
  const berrySpots: [number, number][] = [[-16, 13], [-24, 5], [8, 26], [-12, -18]];
  for (const [x, z] of berrySpots) {
    const gy = kareliaHeight(x, z);
    const bushBall = new THREE.IcosahedronGeometry(0.5, 1);
    bushBall.translate(x, gy + 0.35, z);
    parts.push(C(bushBall, '#3a6b35'));
    for (let b = 0; b < 6; b++) {
      const a = (b / 6) * Math.PI * 2 + x;
      const berry = new THREE.SphereGeometry(0.06, 6, 5);
      berry.translate(x + Math.cos(a) * 0.45, gy + 0.45 + (b % 3) * 0.12, z + Math.sin(a) * 0.45);
      parts.push(C(berry, '#c8352e'));
    }
  }
  const shroomSpots: [number, number][] = [[-15, -22], [19, -14], [-11, 30], [26, -18]];
  for (const [x, z] of shroomSpots) {
    const gy = kareliaHeight(x, z);
    const stem = new THREE.CylinderGeometry(0.05, 0.07, 0.22, 6);
    stem.translate(x, gy + 0.11, z);
    parts.push(C(stem, '#f0e8d5'));
    const cap = new THREE.SphereGeometry(0.14, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2);
    cap.translate(x, gy + 0.2, z);
    parts.push(C(cap, '#c8443a'));
  }
  flatMesh(scope, parts);
}


}
