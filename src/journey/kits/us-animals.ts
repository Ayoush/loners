// US kit animals: rounded clay creatures with true silhouettes and walk
// cycles. Bodies are baked to one mesh each; legs and wings articulate.
import * as THREE from 'three';
import { Kit, M, bake, bakedMat, clay, sph, type Part } from './us-helpers.ts';

export interface Critter {
  group: THREE.Group;
  update: (t: number, dt: number) => void;
}

const legGeo: THREE.CylinderGeometry = new THREE.CylinderGeometry(0.09, 0.07, 0.7, 7);
const bisonLegMat = new THREE.MeshStandardMaterial({ color: '#3a281c', roughness: 0.9 });

// A plains bison facing +X: hump, beard, horns, swaying tail, trotting legs.
export function makeBison(k: Kit, s: number, withHorns: boolean): Critter {
  const g = new THREE.Group();
  const parts = [
    { g: sph(), c: '#5a3a26', m: M(0, 1.0, 0, 1.15 * s, 0.62 * s, 0.55 * s) },
    { g: sph(), c: '#6b4a30', m: M(0.45 * s, 1.32 * s, 0, 0.5 * s, 0.48 * s, 0.46 * s) },
    { g: sph(), c: '#5a3a26', m: M(1.12 * s, 1.02 * s, 0, 0.34 * s, 0.34 * s, 0.32 * s) },
    { g: sph(), c: '#3a281c', m: M(1.36 * s, 0.86 * s, 0, 0.2 * s, 0.18 * s, 0.19 * s) },
    { g: sph(8, 6), c: '#2c1e14', m: M(1.5 * s, 0.9 * s, 0.1 * s, 0.035 * s, 0.045 * s, 0.03 * s) },
    { g: sph(8, 6), c: '#2c1e14', m: M(1.5 * s, 0.9 * s, -0.1 * s, 0.035 * s, 0.045 * s, 0.03 * s) },
    { g: new THREE.ConeGeometry(1, 1, 8), c: '#3a281c', m: M(1.3 * s, 0.62 * s, 0, 0.12 * s, 0.25 * s, 0.12 * s, 0, Math.PI) },
  ];
  if (withHorns) {
    for (const sz of [-1, 1]) {
      parts.push({
        g: new THREE.ConeGeometry(1, 1, 7), c: '#e8dcc0',
        m: M(1.05 * s, 1.22 * s, sz * 0.3 * s, 0.06 * s, 0.3 * s, 0.06 * s, 0, 0, sz * -0.9),
      });
    }
  }
  const body = new THREE.Mesh(k.geo(bake(parts)), bakedMat());
  body.castShadow = true;
  g.add(body);
  const tail = new THREE.Mesh(k.geo(new THREE.CylinderGeometry(0.035 * s, 0.02 * s, 0.6 * s, 6)), bisonLegMat);
  tail.position.set(-1.1 * s, 1.0 * s, 0);
  tail.rotation.z = 0.35;
  g.add(tail);
  const pairs: THREE.Group[] = [];
  for (const lx of [0.6, -0.6]) {
    const pair = new THREE.Group();
    pair.position.set(lx * s, 0.7 * s, 0);
    for (const lz of [0.25, -0.25]) {
      const leg = new THREE.Mesh(legGeo, bisonLegMat);
      leg.scale.setScalar(s);
      leg.position.set(0, -0.35 * s, lz * s);
      leg.castShadow = true;
      pair.add(leg);
    }
    g.add(pair);
    pairs.push(pair);
  }
  const ph = Math.random() * 6;
  const moving = true;
  g.traverse((o) => { if (o instanceof THREE.Mesh) o.castShadow = true; });
  k.add(g);
  return {
    group: g,
    update(t: number) {
      const w = moving ? Math.sin(t * 7 + ph) * 0.5 : 0;
      pairs[0]!.rotation.z = w;
      pairs[1]!.rotation.z = -w;
      tail.rotation.x = Math.sin(t * 2.2 + ph) * 0.4;
      body.position.y = moving ? Math.abs(Math.sin(t * 7 + ph)) * 0.05 * s : 0;
    },
  };
}

// A bald eagle: brown body, white head and fan tail, wide flapping wings.
export function makeEagle(k: Kit, s: number): Critter {
  const g = new THREE.Group();
  const body = new THREE.Mesh(k.geo(bake([
    { g: sph(), c: '#4a3220', m: M(0, 0, 0, 0.26 * s, 0.24 * s, 0.5 * s) },
    { g: sph(), c: '#f4efe2', m: M(0, 0.12 * s, 0.48 * s, 0.19 * s, 0.19 * s, 0.2 * s) },
    { g: sph(8, 6), c: '#1c140e', m: M(0.08 * s, 0.16 * s, 0.6 * s, 0.035 * s, 0.04 * s, 0.03 * s) },
    { g: sph(8, 6), c: '#1c140e', m: M(-0.08 * s, 0.16 * s, 0.6 * s, 0.035 * s, 0.04 * s, 0.03 * s) },
    { g: new THREE.ConeGeometry(1, 1, 8), c: '#e8a33d', m: M(0, 0.08 * s, 0.68 * s, 0.06 * s, 0.12 * s, 0.06 * s, Math.PI / 2) },
    { g: sph(), c: '#f4efe2', m: M(0, 0.02 * s, -0.55 * s, 0.22 * s, 0.05 * s, 0.3 * s) },
  ])), bakedMat());
  body.castShadow = true;
  g.add(body);
  const wingGeo = k.geo(new THREE.SphereGeometry(1, 10, 6));
  const wings: THREE.Mesh[] = [];
  for (const sz of [-1, 1]) {
    const w = new THREE.Mesh(wingGeo, clay('#4a3220'));
    w.scale.set(0.28 * s, 0.05 * s, 0.75 * s);
    w.position.set(0, 0.08 * s, sz * 0.8 * s);
    w.castShadow = true;
    g.add(w);
    wings.push(w);
  }
  k.add(g);
  const flap = true;
  return {
    group: g,
    update(t: number) {
      const a = flap ? Math.sin(t * 6) * 0.55 : 0.12;
      wings[0]!.rotation.x = a;
      wings[1]!.rotation.x = -a;
    },
  };
}

// A humpback whale: long smiling body, flippers, fluked tail. Built along +X.
export function makeWhale(k: Kit, s: number): Critter {
  const g = new THREE.Group();
  const body = new THREE.Mesh(k.geo(bake([
    { g: sph(20, 14), c: '#5a7fa5', m: M(0, 0, 0, 2.2 * s, 0.95 * s, 0.85 * s) },
    { g: sph(16, 12), c: '#eef2f0', m: M(0.1, -0.35 * s, 0, 1.7 * s, 0.6 * s, 0.68 * s) },
    { g: sph(8, 6), c: '#101820', m: M(1.55 * s, 0.15 * s, 0.42 * s, 0.1 * s, 0.11 * s, 0.06 * s) },
    { g: sph(8, 6), c: '#101820', m: M(1.55 * s, 0.15 * s, -0.42 * s, 0.1 * s, 0.11 * s, 0.06 * s) },
    { g: new THREE.TorusGeometry(1, 0.12, 6, 12, Math.PI), c: '#dfe8ee', m: M(2.0 * s, -0.28 * s, 0, 0.28 * s, 0.2 * s, 0.2 * s, Math.PI / 2, 0, Math.PI) },
    { g: sph(), c: '#3d5a78', m: M(-1.9 * s, 0.1 * s, 0, 0.9 * s, 0.28 * s, 0.24 * s) },
    { g: new THREE.ConeGeometry(1, 1, 6), c: '#3d5a78', m: M(-0.3 * s, 0.95 * s, 0, 0.16 * s, 0.4 * s, 0.1 * s, 0, 0, -0.3) },
  ])), bakedMat());
  body.castShadow = true;
  g.add(body);
  const flippers: THREE.Mesh[] = [];
  for (const sz of [-1, 1]) {
    const f = new THREE.Mesh(k.geo(new THREE.SphereGeometry(1, 8, 6)), clay('#eef2f0'));
    f.scale.set(0.5 * s, 0.08 * s, 0.22 * s);
    f.position.set(0.5 * s, -0.5 * s, sz * 0.7 * s);
    f.rotation.y = sz * 0.5;
    g.add(f);
    flippers.push(f);
  }
  const fluke = new THREE.Group();
  for (const sz of [-1, 1]) {
    const lobe = new THREE.Mesh(k.geo(new THREE.SphereGeometry(1, 8, 6)), clay('#3d5a78'));
    lobe.scale.set(0.45 * s, 0.07 * s, 0.4 * s);
    lobe.position.set(0, 0, sz * 0.35 * s);
    lobe.rotation.y = sz * 0.5;
    fluke.add(lobe);
  }
  fluke.position.set(-2.8 * s, 0.15 * s, 0);
  g.add(fluke);
  k.add(g);
  return {
    group: g,
    update(t: number) {
      fluke.rotation.y = Math.sin(t * 2.4) * 0.35;
      flippers[0]!.rotation.x = Math.sin(t * 2 + 1) * 0.25;
      flippers[1]!.rotation.x = Math.sin(t * 2 + 1) * 0.25;
      g.rotation.z = Math.sin(t * 2.4 + 0.6) * 0.06;
    },
  };
}

// A bottlenose dolphin arcing out of the water, built along +X.
export function makeDolphin(k: Kit, s: number): Critter {
  const g = new THREE.Group();
  const body = new THREE.Mesh(k.geo(bake([
    { g: sph(14, 10), c: '#6a8aa8', m: M(0, 0, 0, 0.7 * s, 0.26 * s, 0.24 * s) },
    { g: sph(10, 8), c: '#e8eef0', m: M(0.05, -0.12 * s, 0, 0.5 * s, 0.16 * s, 0.18 * s) },
    { g: sph(), c: '#5a7a98', m: M(-0.05 * s, 0.28 * s, 0, 0.16 * s, 0.22 * s, 0.06 * s) },
    { g: sph(8, 6), c: '#1c2836', m: M(0.45 * s, 0.05 * s, 0.12 * s, 0.035 * s, 0.04 * s, 0.03 * s) },
    { g: sph(8, 6), c: '#1c2836', m: M(0.45 * s, 0.05 * s, -0.12 * s, 0.035 * s, 0.04 * s, 0.03 * s) },
    { g: sph(), c: '#5a7a98', m: M(-0.7 * s, 0.02 * s, 0, 0.3 * s, 0.1 * s, 0.08 * s) },
  ])), bakedMat());
  body.castShadow = true;
  g.add(body);
  const fluke = new THREE.Mesh(k.geo(new THREE.SphereGeometry(1, 8, 6)), clay('#5a7a98'));
  fluke.scale.set(0.12 * s, 0.05 * s, 0.3 * s);
  fluke.position.set(-0.95 * s, 0.05 * s, 0);
  g.add(fluke);
  k.add(g);
  return {
    group: g,
    update(t: number) {
      fluke.rotation.x = Math.sin(t * 6) * 0.5;
      g.rotation.z = Math.sin(t * 6 + 1) * 0.08;
    },
  };
}

// A wild turkey strutting: round body, fan tail, red wattle.
export function makeTurkey(k: Kit, s: number): Critter {
  const g = new THREE.Group();
  const parts = [
    { g: sph(), c: '#6b4a30', m: M(0, 0.55 * s, 0, 0.42 * s, 0.45 * s, 0.4 * s) },
    { g: sph(), c: '#3d7a57', m: M(0.1 * s, 0.8 * s, 0, 0.3 * s, 0.28 * s, 0.28 * s) },
    { g: sph(), c: '#4a5a7a', m: M(0.32 * s, 0.95 * s, 0, 0.14 * s, 0.16 * s, 0.14 * s) },
    { g: new THREE.ConeGeometry(1, 1, 7), c: '#e8a33d', m: M(0.46 * s, 0.95 * s, 0, 0.05 * s, 0.12 * s, 0.05 * s, Math.PI / 2) },
    { g: sph(8, 6), c: '#c8443a', m: M(0.4 * s, 0.8 * s, 0, 0.05 * s, 0.1 * s, 0.05 * s) },
  ];
  for (let i = -2; i <= 2; i++) {
    parts.push({
      g: sph(8, 6), c: i % 2 ? '#8a5a3a' : '#5a3a26',
      m: M(-0.4 * s, 0.75 * s + Math.abs(i) * -0.06 * s, i * 0.14 * s, 0.16 * s, 0.3 * s, 0.1 * s, 0, 0, 0.5),
    });
  }
  const body = new THREE.Mesh(k.geo(bake(parts)), bakedMat());
  body.castShadow = true;
  g.add(body);
  k.add(g);
  const ph = Math.random() * 6;
  return {
    group: g,
    update(t: number) {
      g.position.y = Math.abs(Math.sin(t * 5 + ph)) * 0.08 * s;
      g.rotation.y = Math.sin(t * 0.9 + ph) * 0.4;
    },
  };
}

// Three gulls baked to one mesh, circling as a group (1 call).
export function gullTrio(k: Kit, cx: number, cy: number, cz: number, r: number): Critter {
  const g = new THREE.Group();
  const parts = [];
  const spots: Array<[number, number, number]> = [[0, 0, 0], [2.2, 0.8, 1.4], [-1.8, -0.6, 1.8]];
  for (const [dx, dy, dz] of spots) {
    parts.push({ g: sph(8, 6), c: '#f4f0e8', m: M(dx, dy, dz, 0.22, 0.14, 0.16) });
    for (const sz of [-1, 1]) {
      parts.push({
        g: sph(6, 5), c: '#d8d4cc',
        m: M(dx, dy + 0.08, dz + sz * 0.35, 0.3, 0.05, 0.28, 0, 0, sz * -0.5),
      });
    }
  }
  const mesh = new THREE.Mesh(k.geo(bake(parts)), bakedMat());
  g.add(mesh);
  g.position.set(cx, cy, cz);
  k.add(g);
  return {
    group: g,
    update(t: number) {
      const a = t * 0.5;
      g.position.set(cx + Math.cos(a) * r, cy + Math.sin(t * 0.9) * 0.5, cz + Math.sin(a) * r);
      g.rotation.y = -a;
    },
  };
}

// A strutting pair baked to one mesh that bobs together (1 call).
export function turkeyPair(k: Kit, x: number, z: number, s: number): Critter {
  const g = new THREE.Group();
  const y = k.ctx.heightAt(x, z);
  const one = (dx: number): Part[] => {
    const parts: Part[] = [
      { g: sph(), c: '#6b4a30', m: M(dx, 0.55 * s, 0, 0.42 * s, 0.45 * s, 0.4 * s) },
      { g: sph(), c: '#4a3220', m: M(dx + 0.32 * s, 0.95 * s, 0, 0.14 * s, 0.16 * s, 0.14 * s) },
      { g: sph(8, 6), c: '#c8443a', m: M(dx + 0.4 * s, 0.8 * s, 0, 0.05 * s, 0.1 * s, 0.05 * s) },
    ];
    for (let i = -2; i <= 2; i++) {
      parts.push({
        g: sph(8, 6), c: i % 2 ? '#8a5a3a' : '#5a3a26',
        m: M(dx - 0.4 * s, 0.75 * s - Math.abs(i) * 0.06 * s, i * 0.14 * s, 0.16 * s, 0.3 * s, 0.1 * s, 0, 0, 0.5),
      });
    }
    return parts;
  };
  const mesh = new THREE.Mesh(k.geo(bake([...one(0), ...one(1.4 * s)])), bakedMat());
  mesh.castShadow = true;
  g.add(mesh);
  g.position.set(x, y, z);
  k.add(g);
  const ph = Math.random() * 6;
  return {
    group: g,
    update(t: number) {
      g.position.y = y + Math.abs(Math.sin(t * 5 + ph)) * 0.06 * s;
      g.rotation.y = Math.sin(t * 0.7 + ph) * 0.3;
    },
  };
}

// A prairie dog that pops out of its mound to chirp.
export function makePrairieDog(k: Kit, x: number, z: number, s: number, delay: number): Critter {
  const g = new THREE.Group();
  const y = k.ctx.heightAt(x, z);
  const mound = new THREE.Mesh(k.geo(new THREE.ConeGeometry(0.5 * s, 0.35 * s, 10)), clay('#a8845a'));
  mound.position.set(x, y + 0.1, z);
  mound.receiveShadow = true;
  k.add(mound);
  const body = new THREE.Mesh(k.geo(bake([
    { g: sph(), c: '#c49a62', m: M(0, 0.3 * s, 0, 0.2 * s, 0.32 * s, 0.2 * s) },
    { g: sph(), c: '#d8b078', m: M(0, 0.28 * s, 0.12 * s, 0.13 * s, 0.2 * s, 0.1 * s) },
    { g: sph(), c: '#c49a62', m: M(0, 0.58 * s, 0, 0.17 * s, 0.17 * s, 0.16 * s) },
    { g: sph(8, 6), c: '#1c140e', m: M(0.06 * s, 0.6 * s, 0.14 * s, 0.03 * s, 0.035 * s, 0.02 * s) },
    { g: sph(8, 6), c: '#1c140e', m: M(-0.06 * s, 0.6 * s, 0.14 * s, 0.03 * s, 0.035 * s, 0.02 * s) },
  ])), bakedMat());
  body.castShadow = true;
  g.add(body);
  g.position.set(x, y, z);
  k.add(g);
  return {
    group: g,
    update(t: number) {
      const cyc = (t + delay) % 6;
      const up = cyc < 3.4 ? 1 : 0;
      const k2 = up ? Math.min(1, (cyc < 0.5 ? cyc / 0.5 : 1)) : Math.max(0, 1 - (cyc - 3.4) / 0.5);
      g.position.y = y - 0.45 * s * (1 - k2);
      g.rotation.y = Math.sin(t * 1.4 + delay) * 0.5;
    },
  };
}
