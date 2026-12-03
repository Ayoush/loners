// AU country kit: red outback road to gum bush and surf coast.
import * as THREE from 'three';
import type { CountryKit } from '../kit-types.ts';
import { Part, M4, batch, gumTree, grassTree, spinifex } from './au-help.ts';
import { welcomeOutback, welcomeHarbour, languagesMarket, diversityParade } from './au-a.ts';
import { traditionsCricket, foodBarbie, historyCliffs, geniusDoctors } from './au-b.ts';
import { todayReef, worldRescue, beliefsMateship, hospitalityBarbie, auBorder } from './au-c.ts';

// Shared flora caches: geometries and materials live for the session.
let spinGeo: THREE.SphereGeometry | null = null;
let spinMat: THREE.MeshStandardMaterial | null = null;
let rockGeo: THREE.DodecahedronGeometry | null = null;
let rockMat: THREE.MeshStandardMaterial | null = null;
function floraCaches(): void {
  if (!spinGeo) {
    spinGeo = new THREE.SphereGeometry(0.55, 8, 6);
    spinGeo.scale(1, 0.55, 1);
    spinMat = new THREE.MeshStandardMaterial({ roughness: 0.95, metalness: 0 });
    rockGeo = new THREE.DodecahedronGeometry(0.5, 0);
    rockMat = new THREE.MeshStandardMaterial({ color: '#8a4a30', roughness: 0.95 });
  }
}

function dressing(
  root: THREE.Group, x0: number, x1: number, rng: () => number,
  heightAt: (x: number, z: number) => number,
  geo: THREE.BufferGeometry, mat: THREE.Material, count: number,
  place: (rng: () => number, i: number) => { x: number; y: number; z: number; s: number; ry: number; c?: string },
): void {
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sv = new THREE.Vector3();
  const col = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const p = place(rng, i);
    e.set(0, p.ry, 0); q.setFromEuler(e);
    v.set(p.x, p.y, p.z); sv.setScalar(p.s);
    m.compose(v, q, sv);
    mesh.setMatrixAt(i, m);
    if (p.c) mesh.setColorAt(i, col.set(p.c));
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.castShadow = true; mesh.receiveShadow = true;
  root.add(mesh);
}

function lat(rng: () => number): number {
  const side = rng() < 0.5 ? -1 : 1;
  return side * (4 + rng() * 54);
}

export const kit: CountryKit = {
  iso: 'AU',
  land: {
    sky: { top: '#2f7fd0', horizon: '#ffe3b0', sun: '#fff2cf', hour: 'morning' },
    ground: ['#b4502a', '#8a3a20'],
    road: '#d8b078',
    flora(root, x0, x1, rng, heightAt) {
      floraCaches();
      // red spinifex sea (two tones via instance colour)
      dressing(root, x0, x1, rng, heightAt, spinGeo!, spinMat!, 260, (_r, i) => {
        const x = x0 + _r() * (x1 - x0), z = lat(_r);
        return { x, y: heightAt(x, z) + 0.1, z, s: 0.7 + _r() * 1.1, ry: _r() * 6.28, c: i % 2 ? '#8a9a5a' : '#c8b878' };
      });
      // red stones
      dressing(root, x0, x1, rng, heightAt, rockGeo!, rockMat!, 46, (_r) => {
        const x = x0 + _r() * (x1 - x0), z = lat(_r);
        return { x, y: heightAt(x, z), z, s: 0.5 + _r() * 1.4, ry: _r() * 6.28 };
      });
      // gums + grass trees + desert oaks batched into one mesh
      const parts: Part[] = [];
      const n = Math.max(1, Math.floor((x1 - x0) / 28));
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n, x = x0 + t * (x1 - x0);
        const side = i % 2 ? -1 : 1;
        const gx = x + (rng() - 0.5) * 14, gz = side * (14 + rng() * 30);
        gumTree(parts, gx, gz, 5 + rng() * 3, heightAt(gx, gz) - 0.1);
        const ox = x + (rng() - 0.5) * 20, oz = -side * (10 + rng() * 26);
        grassTree(parts, ox, oz, 0.9 + rng() * 0.5, heightAt(ox, oz));
        for (let k = 0; k < 6; k++) {
          const sx = x + (rng() - 0.5) * 24, sz = (rng() < 0.5 ? -1 : 1) * (5 + rng() * 20);
          spinifex(parts, sx, sz, 0.8 + rng() * 0.8, rng() < 0.5 ? '#8a9a5a' : '#a8a078', heightAt(sx, sz));
        }
      }
      const trees = batch(parts);
      if (trees) root.add(trees);
    },
    horizon(root) {
      const parts: Part[] = [];
      // far mesa range, hazy red, and a dark gum treeline below
      const mesa: [number, number, number, number][] = [[-90, -120, 46, 14], [-30, -135, 60, 18], [45, -125, 50, 12], [110, -115, 40, 10]];
      for (const [x, z, w, h] of mesa) {
        parts.push({ g: new THREE.CylinderGeometry(w * 0.42, w * 0.5, h, 9), c: '#7a3a24', m: M4(x, h / 2 - 2, z, {}) });
        parts.push({ g: new THREE.CylinderGeometry(w * 0.38, w * 0.42, h * 0.18, 9), c: '#96502e', m: M4(x, h - 2 + h * 0.05, z, {}) });
      }
      for (let i = 0; i < 26; i++) {
        const x = -140 + i * 11;
        parts.push({ g: new THREE.SphereGeometry(5 + (i % 3) * 2, 7, 5), c: '#5a6a4a', m: M4(x, -1, -95 - (i % 4) * 6, { s: [1.4, 0.7, 1] }) });
      }
      const far = batch(parts);
      if (far) { far.castShadow = false; far.receiveShadow = false; root.add(far); }
    },
  },
  scenes: {
    welcome: [welcomeOutback, welcomeHarbour],
    languages: [languagesMarket],
    diversity: [diversityParade],
    traditions: [traditionsCricket],
    food: [foodBarbie],
    history: [historyCliffs],
    genius: [geniusDoctors],
    today: [todayReef],
    world: [worldRescue],
    beliefs: [beliefsMateship],
    hospitality: [hospitalityBarbie],
  },
  border: auBorder,
};
