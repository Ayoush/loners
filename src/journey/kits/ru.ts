// Russia country kit: birch-and-taiga road, lake-village scenes, and the
// red-white-blue border post with its passport stamp moment.
import * as THREE from 'three';
import type { CountryKit } from '../kit-types.ts';
import {
  welcomeBears, welcomeSeals, languagesSchool, diversitySabantuy,
  traditionsKupala, traditionsMaslenitsa,
} from './ru-scenes1.ts';
import {
  foodPelmeni, historyBallet, historyRailway, geniusStars, todayTigers,
} from './ru-scenes2.ts';
import {
  worldOrbit, beliefsSept, hospitalityBread, borderPost,
} from './ru-scenes3.ts';

// ---- shared flora caches (never disposed; the stage reuses them) ----

let trunkGeo: THREE.CylinderGeometry | null = null;
let canopyGeo: THREE.IcosahedronGeometry | null = null;
let spruceGeo: THREE.BufferGeometry | null = null;
let bushGeo: THREE.IcosahedronGeometry | null = null;
let snowGeo: THREE.SphereGeometry | null = null;
let tuftGeo: THREE.PlaneGeometry | null = null;
let berryGeo: THREE.SphereGeometry | null = null;
let postGeo: THREE.CylinderGeometry | null = null;
let trunkMat: THREE.MeshStandardMaterial | null = null;
let canopyMat: THREE.MeshStandardMaterial | null = null;
let spruceMat: THREE.MeshStandardMaterial | null = null;
let bushMat: THREE.MeshStandardMaterial | null = null;
let snowMat: THREE.MeshStandardMaterial | null = null;
let tuftMat: THREE.MeshStandardMaterial | null = null;
let berryMat: THREE.MeshStandardMaterial | null = null;
let postMat: THREE.MeshStandardMaterial | null = null;

function floraCaches(): void {
  if (trunkGeo) return;
  trunkGeo = new THREE.CylinderGeometry(0.14, 0.2, 4.6, 7);
  trunkGeo.translate(0, 2.3, 0);
  canopyGeo = new THREE.IcosahedronGeometry(1.5, 1);
  spruceGeo = new THREE.ConeGeometry(1.4, 3.4, 8);
  spruceGeo.translate(0, 2.6, 0);
  bushGeo = new THREE.IcosahedronGeometry(0.55, 1);
  bushGeo.scale(1, 0.72, 1);
  snowGeo = new THREE.SphereGeometry(0.9, 8, 6);
  snowGeo.scale(1, 0.22, 1);
  const blade = new THREE.PlaneGeometry(0.5, 0.55);
  blade.translate(0, 0.27, 0);
  const blade2 = blade.clone().rotateY(Math.PI / 2);
  const merged = new THREE.BufferGeometry();
  const join = (a: THREE.BufferGeometry, b2: THREE.BufferGeometry): THREE.BufferGeometry => {
    const na = a.toNonIndexed(), nb = b2.toNonIndexed();
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(
      new Float32Array([...(na.attributes.position!.array as Float32Array),
        ...(nb.attributes.position!.array as Float32Array)]), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(
      new Float32Array([...(na.attributes.normal!.array as Float32Array),
        ...(nb.attributes.normal!.array as Float32Array)]), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(
      new Float32Array([...(na.attributes.uv!.array as Float32Array),
        ...(nb.attributes.uv!.array as Float32Array)]), 2));
    return g;
  };
  tuftGeo = new THREE.PlaneGeometry(0.01, 0.01);
  tuftGeo.dispose();
  tuftGeo = join(blade, blade2) as THREE.PlaneGeometry;
  blade.dispose(); blade2.dispose();
  berryGeo = new THREE.SphereGeometry(0.07, 6, 5);
  postGeo = new THREE.CylinderGeometry(0.07, 0.09, 1.1, 6);
  postGeo.translate(0, 0.55, 0);
  trunkMat = new THREE.MeshStandardMaterial({ color: '#eef0e8', roughness: 0.7 });
  canopyMat = new THREE.MeshStandardMaterial({ color: '#5da24e', roughness: 0.9 });
  spruceMat = new THREE.MeshStandardMaterial({ color: '#2f6b3a', roughness: 0.9 });
  bushMat = new THREE.MeshStandardMaterial({ color: '#3f7a3a', roughness: 0.9 });
  snowMat = new THREE.MeshStandardMaterial({ color: '#eef2f0', roughness: 0.6 });
  tuftMat = new THREE.MeshStandardMaterial({
    color: '#5a9a4a', roughness: 0.9, side: THREE.DoubleSide,
  });
  berryMat = new THREE.MeshStandardMaterial({ color: '#c22f3a', roughness: 0.6 });
  postMat = new THREE.MeshStandardMaterial({ color: '#6b4a30', roughness: 0.85 });
}

const dummy = new THREE.Object3D();
const tint = new THREE.Color();

/** Dresses a 200 m road stretch (road along X at z=0) thickly: birch alleys,
 * taiga spruce behind, berry bushes, snow drifts, tufts, fence posts. */
function flora(
  root: THREE.Group, x0: number, x1: number, rng: () => number,
  heightAt: (x: number, z: number) => number,
): void {
  floraCaches();
  const put = (
    geo: THREE.BufferGeometry, mat: THREE.Material, n: number,
    place: (i: number) => void, shade?: (i: number) => void,
  ): void => {
    const im = new THREE.InstancedMesh(geo, mat, n);
    for (let i = 0; i < n; i++) {
      place(i);
      im.setMatrixAt(i, dummy.matrix);
      if (shade) { shade(i); im.setColorAt(i, tint); }
    }
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    im.castShadow = n < 60;
    root.add(im);
  };
  const side = (): number => (rng() < 0.5 ? -1 : 1) * (4 + rng() * 52);
  const along = (): number => x0 + rng() * (x1 - x0);
  const greens = ['#5da24e', '#7cc243', '#3f7a3a', '#8ac455'];
  put(trunkGeo!, trunkMat!, 46, () => {
    const x = along(), z = side();
    dummy.position.set(x, heightAt(x, z), z);
    dummy.rotation.set(0, rng() * 6.28, (rng() - 0.5) * 0.08);
    const s = 0.8 + rng() * 0.6;
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
  });
  put(canopyGeo!, canopyMat!, 92, () => {
    const x = along(), z = side();
    dummy.position.set(x, heightAt(x, z) + 4.2 + rng() * 1.2, z);
    dummy.rotation.set(rng() * 3, rng() * 3, 0);
    const s = 0.7 + rng() * 0.9;
    dummy.scale.set(s, s * 0.8, s);
    dummy.updateMatrix();
  }, (i) => { tint.set(greens[i % greens.length]!); });
  put(spruceGeo!, spruceMat!, 38, () => {
    const x = along(), z = (rng() < 0.5 ? -1 : 1) * (14 + rng() * 44);
    dummy.position.set(x, heightAt(x, z), z);
    dummy.rotation.set(0, rng() * 6.28, 0);
    const s = 0.9 + rng() * 1.2;
    dummy.scale.set(s, s * (0.9 + rng() * 0.4), s);
    dummy.updateMatrix();
  });
  put(bushGeo!, bushMat!, 60, () => {
    const x = along(), z = side();
    dummy.position.set(x, heightAt(x, z) + 0.2, z);
    dummy.rotation.set(0, rng() * 6.28, 0);
    const s = 0.7 + rng() * 1.1;
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
  }, (i) => { tint.set(greens[(i + 1) % greens.length]!).multiplyScalar(0.9); });
  const snows = ['#f4f7f5', '#e8eef4', '#dfe8f0'];
  put(snowGeo!, snowMat!, 42, () => {
    const x = along(), z = side();
    dummy.position.set(x, heightAt(x, z) - 0.12, z);
    dummy.rotation.set(0, rng() * 6.28, 0);
    const s = 0.6 + rng() * 1.4;
    dummy.scale.set(s, 1, s * (0.7 + rng() * 0.6));
    dummy.updateMatrix();
  }, (i) => { tint.set(snows[i % snows.length]!); });
  put(tuftGeo!, tuftMat!, 130, () => {
    const x = along(), z = side();
    dummy.position.set(x, heightAt(x, z), z);
    dummy.rotation.set(0, rng() * 6.28, 0);
    const s = 0.5 + rng() * 0.7;
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
  });
  put(berryGeo!, berryMat!, 80, () => {
    const x = along(), z = (rng() < 0.5 ? -1 : 1) * (4 + rng() * 14);
    dummy.position.set(x, heightAt(x, z) + 0.45 + rng() * 0.35, z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(0.8 + rng() * 0.8);
    dummy.updateMatrix();
  });
  const posts = Math.floor((x1 - x0) / 8) * 2;
  put(postGeo!, postMat!, posts, (i) => {
    const x = x0 + Math.floor(i / 2) * 8;
    const z = (i % 2 === 0 ? 4.6 : -4.6);
    dummy.position.set(x, heightAt(x, z), z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 0.9 + rng() * 0.3, 1);
    dummy.updateMatrix();
  });
}

let horizonBuilt = false;
let horizonGroup: THREE.Group | null = null;

/** Far silhouettes: smoking volcano, snow ridge, dark pine wall. */
function horizon(root: THREE.Group): void {
  if (!horizonBuilt) {
    horizonGroup = new THREE.Group();
    const rock = new THREE.MeshStandardMaterial({ color: '#5e5a66', roughness: 1 });
    const snow = new THREE.MeshStandardMaterial({ color: '#eef2f4', roughness: 0.9 });
    const pine = new THREE.MeshStandardMaterial({ color: '#2c4a34', roughness: 1 });
    const cone = new THREE.ConeGeometry(1, 1, 7);
    const add = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number,
      sx: number, sy: number, sz: number): void => {
      const me = new THREE.Mesh(geo, m);
      me.position.set(x, y, z);
      me.scale.set(sx, sy, sz);
      horizonGroup!.add(me);
    };
    add(cone, rock, -60, 8, -120, 36, 26, 36);
    add(cone, snow, -60, 19, -120, 15, 9, 15);
    add(cone, rock, 55, 6, -130, 44, 22, 44);
    add(cone, snow, 55, 14.5, -130, 20, 7, 20);
    for (let i = 0; i < 9; i++) {
      add(cone, pine, -90 + i * 22, 5, -110 - (i % 3) * 8, 14, 10 + (i % 4) * 2, 14);
    }
    horizonBuilt = true;
  }
  if (horizonGroup) root.add(horizonGroup.clone());
}

export const kit: CountryKit = {
  iso: 'RU',
  land: {
    sky: { top: '#3d5a9e', horizon: '#f2c9a0', sun: '#ffdf9a', hour: 'golden' },
    ground: ['#4a6b3c', '#9aa88f'],
    road: '#b98a5a',
    flora,
    horizon,
  },
  scenes: {
    welcome: [welcomeSeals, welcomeBears],
    languages: [languagesSchool],
    diversity: [diversitySabantuy],
    traditions: [traditionsMaslenitsa, traditionsKupala],
    food: [foodPelmeni],
    history: [historyBallet, historyRailway],
    genius: [geniusStars],
    today: [todayTigers],
    world: [worldOrbit],
    beliefs: [beliefsSept],
    hospitality: [hospitalityBread],
  },
  border: borderPost,
};
