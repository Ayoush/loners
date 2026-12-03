// Egypt country kit: the Nile road. Green riverbank palms and fields,
// felucca sails, golden desert, pyramids on the horizon, Nubian colour.
import * as THREE from 'three';
import type { CountryKit } from '../kit-types.ts';
import { egScenesA } from './eg-scenes-a.ts';
import { egScenesB } from './eg-scenes-b.ts';
import { egScenesC } from './eg-scenes-c.ts';
import { egScenesD } from './eg-scenes-d.ts';
import { egScenesE } from './eg-scenes-e.ts';
import { egBorder } from './eg-border.ts';

// ---------- shared flora caches (built once, never disposed) ----------
let trunkGeo: THREE.CylinderGeometry | null = null;
let crownGeo: THREE.IcosahedronGeometry | null = null;
let reedGeo: THREE.ConeGeometry | null = null;
let scrubGeo: THREE.IcosahedronGeometry | null = null;
let floraMats: Record<string, THREE.MeshStandardMaterial> | null = null;

function floraCache(): void {
  if (floraMats) return;
  trunkGeo = new THREE.CylinderGeometry(0.13, 0.22, 3.6, 6);
  trunkGeo.translate(0, 1.8, 0);
  crownGeo = new THREE.IcosahedronGeometry(1.25, 1);
  crownGeo.scale(1, 0.48, 1);
  reedGeo = new THREE.ConeGeometry(0.16, 1.3, 5);
  reedGeo.translate(0, 0.65, 0);
  scrubGeo = new THREE.IcosahedronGeometry(0.7, 1);
  scrubGeo.scale(1, 0.6, 1);
  floraMats = {
    trunk: new THREE.MeshStandardMaterial({ color: '#8a5a34', roughness: 0.9 }),
    crown: new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9 }),
    reed: new THREE.MeshStandardMaterial({ color: '#2f7a3a', roughness: 0.9 }),
    grass: new THREE.MeshStandardMaterial({ color: '#7cc243', roughness: 0.95 }),
    scrub: new THREE.MeshStandardMaterial({ color: '#8a7a3a', roughness: 1 }),
    flower: new THREE.MeshStandardMaterial({ color: '#e8a13a', roughness: 0.9 }),
  };
}

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _v = new THREE.Vector3();
const _sv = new THREE.Vector3();

function scatter(mesh: THREE.InstancedMesh, i: number, x: number, y: number, z: number,
  s: number, ry: number, sy?: number): void {
  _e.set(0, ry, 0);
  _q.setFromEuler(_e);
  _m.compose(_v.set(x, y, z), _q, _sv.set(s, sy ?? s, s));
  mesh.setMatrixAt(i, _m);
}

function dress(root: THREE.Group, x0: number, x1: number, rng: () => number,
  heightAt: (x: number, z: number) => number): void {
  floraCache();
  const len = x1 - x0;
  const R = (a: number, b: number): number => a + rng() * (b - a);
  // Date palms: the signature walls on both sides (|z| 6..22). 44 each part.
  const NP = 44;
  const trunks = new THREE.InstancedMesh(trunkGeo!, floraMats!.trunk, NP);
  const crowns = new THREE.InstancedMesh(crownGeo!, floraMats!.crown, NP);
  const crownPos: Array<[number, number, number, number]> = [];
  for (let i = 0; i < NP; i++) {
    const side = i % 2 ? 1 : -1;
    const x = x0 + (i / NP) * len + (rng() - 0.5) * 5;
    const z = side * R(7, 21);
    const y = heightAt(x, z);
    const s = R(0.8, 1.5), lean = (rng() - 0.5) * 0.16, ry = rng() * Math.PI * 2;
    _e.set(0, ry, lean);
    _q.setFromEuler(_e);
    _m.compose(_v.set(x, y - 0.1, z), _q, _sv.set(s, s, s));
    trunks.setMatrixAt(i, _m);
    const cx = x - lean * 2.2 * s, cy = y + 3.55 * s;
    scatter(crowns, i, cx, cy, z, s * R(0.9, 1.2), ry, s * 0.9);
    crownPos.push([cx, cy, z, s]);
  }
  // Green reeds near the water edge (|z| 4..9).
  const NR = 60;
  const reeds = new THREE.InstancedMesh(reedGeo!, floraMats!.reed, NR);
  for (let i = 0; i < NR; i++) {
    const side = i % 2 ? 1 : -1;
    const x = x0 + rng() * len, z = side * R(4, 9);
    scatter(reeds, i, x, heightAt(x, z), z, R(0.7, 1.4), rng() * 3);
  }
  // Field grass tufts (|z| 4..26) + desert scrub (|z| 22..60) + blossom dots.
  const NG = 120;
  const grass = new THREE.InstancedMesh(reedGeo!, floraMats!.grass, NG);
  for (let i = 0; i < NG; i++) {
    const side = i % 2 ? 1 : -1;
    const x = x0 + rng() * len, z = side * R(4, 26);
    scatter(grass, i, x, heightAt(x, z), z, R(0.5, 1.0), rng() * 3, R(0.4, 0.7));
  }
  const NS = 36;
  const scrub = new THREE.InstancedMesh(scrubGeo!, floraMats!.scrub, NS);
  for (let i = 0; i < NS; i++) {
    const side = i % 2 ? 1 : -1;
    const x = x0 + rng() * len, z = side * R(22, 60);
    scatter(scrub, i, x, heightAt(x, z), z, R(0.8, 2.2), rng() * 3);
  }
  const NF = 40;
  const flowers = new THREE.InstancedMesh(scrubGeo!, floraMats!.flower, NF);
  for (let i = 0; i < NF; i++) {
    const side = i % 2 ? 1 : -1;
    const x = x0 + rng() * len, z = side * R(5, 24);
    scatter(flowers, i, x, heightAt(x, z) + 0.15, z, R(0.15, 0.35), rng() * 3);
  }
  // Date clusters hanging under the crowns (one per palm).
  const dates = new THREE.InstancedMesh(scrubGeo!, floraMats!.flower, NP);
  for (let i = 0; i < NP; i++) {
    const [cx, cy, cz, s] = crownPos[i]!;
    scatter(dates, i, cx + s * 0.5, cy - s * 0.9, cz + s * 0.2, s * 0.45, rng() * 3);
  }
  const tint = new THREE.Color();
  for (let i = 0; i < NP; i++) {
    tint.set(i % 3 === 0 ? '#5da24e' : '#3d7a3a');
    crowns.setColorAt(i, tint);
  }
  if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
  for (const m of [trunks, crowns, reeds, grass, scrub, flowers, dates]) {
    m.instanceMatrix.needsUpdate = true;
    m.castShadow = true;
    root.add(m);
  }
}

// ---------- horizon: pyramid silhouettes over a dune ridge ----------
let duneGeo: THREE.SphereGeometry | null = null;
let pyrGeo: THREE.ConeGeometry | null = null;
let horMats: Record<string, THREE.MeshStandardMaterial> | null = null;

function horizon(root: THREE.Group): void {
  if (!duneGeo) {
    duneGeo = new THREE.SphereGeometry(1, 12, 8);
    pyrGeo = new THREE.ConeGeometry(1, 1, 4);
    horMats = {
      sand: new THREE.MeshStandardMaterial({ color: '#d9b77c', roughness: 1 }),
      stone: new THREE.MeshStandardMaterial({ color: '#c9a05e', roughness: 1 }),
    };
  }
  const put = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number,
    sx: number, sy: number, sz: number, ry = 0): void => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.scale.set(sx, sy, sz);
    mesh.rotation.y = ry;
    root.add(mesh);
  };
  put(duneGeo, horMats!.sand, -60, -6, -190, 150, 14, 40);
  put(duneGeo, horMats!.sand, 90, -8, -210, 170, 18, 46);
  put(pyrGeo!, horMats!.stone, -45, 8, -185, 26, 22, 26, Math.PI / 4);
  put(pyrGeo!, horMats!.sand, -5, 11, -195, 34, 30, 34, Math.PI / 4);
  put(pyrGeo!, horMats!.stone, 38, 6, -188, 20, 17, 20, Math.PI / 4);
}

export const kit: CountryKit = {
  iso: 'EG',
  land: {
    sky: { top: '#2f7fd4', horizon: '#ffe3b0', sun: '#fff2dc', hour: 'morning' },
    ground: ['#e6c68e', '#c49a62'],
    road: '#d9b77c',
    flora: dress,
    horizon,
  },
  scenes: {
    ...egScenesA, ...egScenesB, ...egScenesC, ...egScenesE,
    traditions: [...egScenesB.traditions!, ...egScenesD.traditions!],
    beliefs: egScenesD.beliefs!, hospitality: egScenesD.hospitality!,
  },
  border: egBorder,
};
