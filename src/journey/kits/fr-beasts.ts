// FR clay animals: belled sheep, pond swans, hillside goats, lavender bees.
// Bodies are lathe-turned or smooth merged clay; legs swing in pairs; heads
// nod. Geometries/materials are module-cached (shared, never disposed).
import * as THREE from 'three';
import { G, M, clay, eyes, mat4, merged } from './fr-shared.ts';

export interface Beast {
  g: THREE.Group;
  update(t: number, dt: number, speed: number): void;
}

function lathe(pts: Array<[number, number]>, seg = 14): THREE.BufferGeometry {
  return new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg);
}

// ---------- sheep: woolly lathe body, dark head, leg pairs, brass bell ----------
let sheepBody: THREE.BufferGeometry | null = null;
let sheepHead: THREE.BufferGeometry | null = null;
function sheepGeos(): void {
  if (sheepBody) return;
  sheepBody = lathe([[0.01, 0], [0.3, 0.02], [0.44, 0.22], [0.46, 0.45], [0.34, 0.68], [0.14, 0.78], [0.01, 0.8]]);
  sheepBody.scale(1, 1, 1.3);
  sheepHead = new THREE.SphereGeometry(0.2, 12, 10);
  sheepHead.scale(0.85, 1.05, 1.1);
}

export function makeSheep(wool = 0xf3ead8): Beast {
  sheepGeos();
  const g = new THREE.Group();
  const mat = clay(wool);
  const dark = clay(0x4a3a30);
  const body = new THREE.Mesh(sheepBody!, mat);
  body.position.y = 0.62;
  body.castShadow = true;
  const bell = new THREE.Mesh(G.low(), clay(0xe8a83a, 0xe8a83a, 0.3));
  bell.scale.setScalar(0.09);
  bell.position.set(0, 0.95, 0.62);
  const headG = new THREE.Group();
  headG.position.set(0, 1.15, 0.55);
  const head = new THREE.Mesh(sheepHead!, dark);
  head.castShadow = true;
  const earL = M(G.low(), 0x4a3a30, 0.09, 0.06, 0.05, -0.2, 0.08, 0);
  const earR = M(G.low(), 0x4a3a30, 0.09, 0.06, 0.05, 0.2, 0.08, 0);
  const eyeM = eyes(0.09, 0.05, 0.16, 0.035);
  headG.add(head, earL, earR, eyeM);
  const mkPair = (z: number): THREE.Group => {
    const p = new THREE.Group();
    p.position.set(0, 0.62, z);
    for (const sx of [-0.2, 0.2]) {
      const leg = new THREE.Mesh(G.leg(), dark);
      leg.scale.set(0.22, 0.62, 0.22);
      leg.position.x = sx;
      leg.castShadow = true;
      p.add(leg);
    }
    return p;
  };
  const front = mkPair(0.34), back = mkPair(-0.34);
  g.add(body, bell, headG, front, back);
  let ph = Math.random() * 6;
  return {
    g,
    update(_t, dt, speed) {
      ph += dt * (2 + speed * 2.4);
      const s = Math.sin(ph) * Math.min(1, speed);
      front.rotation.x = s * 0.5;
      back.rotation.x = -s * 0.5;
      headG.rotation.x = 0.15 + Math.sin(ph * 0.5) * 0.12 - Math.min(1, speed) * 0.2;
      g.position.y = Math.abs(Math.sin(ph)) * 0.05 * Math.min(1, speed);
    },
  };
}

// ---------- swan: lathe hull, S-curved neck, orange beak; glides, never legs ----------
export function makeSwan(): Beast {
  const g = new THREE.Group();
  const hull = merged('fr-swan-hull', [
    { c: 0xf7f7f2, g: lathe([[0.01, 0], [0.3, 0.04], [0.4, 0.22], [0.3, 0.42], [0.1, 0.52]]), m: mat4(0, 0.12, -0.1, 1, 1, 1.45) },
    { c: 0xe8e4da, g: G.cone(), m: mat4(0, 0.42, -0.72, 0.16, 0.3, 0.16, -1.2, 0, 0) },
  ]);
  const neckG = new THREE.Group();
  neckG.position.set(0, 0.42, 0.3);
  const neck = new THREE.Mesh(G.neck(), clay(0xf7f7f2));
  neck.scale.setScalar(0.7);
  neck.rotation.y = -Math.PI / 2;
  neck.castShadow = true;
  neckG.add(neck);
  const head = M(G.sph(), 0xf7f7f2, 0.13, 0.12, 0.14, 0, 0.57, 0.6);
  head.castShadow = false;
  const beak = M(G.cone(), 0xe8742a, 0.055, 0.16, 0.055, 0, 0.55, 0.78);
  beak.rotation.x = Math.PI / 2 - 0.2;
  const eyeM = eyes(0.065, 0.61, 0.65, 0.024);
  neckG.add(head, beak, eyeM);
  g.add(hull, neckG);
  return {
    g,
    update(t) {
      g.position.y = Math.sin(t * 1.6) * 0.04;
      neckG.rotation.x = Math.sin(t * 0.9) * 0.08;
      neckG.rotation.y = Math.sin(t * 0.5) * 0.15;
    },
  };
}

// ---------- goat: cream lathe kid-goat with horns, beard, bell-less ----------
export function makeGoat(coat = 0xe8dcc4): Beast {
  const g = new THREE.Group();
  const mat = clay(coat);
  const dark = clay(0x5e4637);
  const bodyG = new THREE.Group();
  const body = merged('fr-goat-body', [
    { c: coat, g: lathe([[0.01, 0], [0.24, 0.02], [0.32, 0.25], [0.28, 0.5], [0.12, 0.62]]), m: mat4(0, 0.55, 0, 1, 1, 1.35) },
    { c: coat, g: G.cone(), m: mat4(0, 0.95, -0.42, 0.1, 0.28, 0.1, -1.9, 0, 0) },
  ]);
  bodyG.add(body);
  const headG = new THREE.Group();
  headG.position.set(0, 1.28, 0.42);
  const head = new THREE.Mesh(G.low(), mat);
  head.scale.set(0.16, 0.19, 0.2);
  head.castShadow = true;
  const hornL = M(G.cone(), 0x8a7a68, 0.045, 0.28, 0.045, -0.1, 0.24, -0.02);
  hornL.rotation.z = 0.35;
  const hornR = M(G.cone(), 0x8a7a68, 0.045, 0.28, 0.045, 0.1, 0.24, -0.02);
  hornR.rotation.z = -0.35;
  const beard = M(G.cone(), 0xf3ead8, 0.05, 0.12, 0.05, 0, -0.2, 0.1);
  beard.rotation.x = Math.PI;
  headG.add(head, hornL, hornR, beard, eyes(0.07, 0.04, 0.15, 0.028));
  const mkPair = (z: number): THREE.Group => {
    const p = new THREE.Group();
    p.position.set(0, 0.55, z);
    for (const sx of [-0.14, 0.14]) {
      const leg = new THREE.Mesh(G.leg(), dark);
      leg.scale.set(0.16, 0.55, 0.16);
      leg.position.x = sx;
      leg.castShadow = true;
      p.add(leg);
    }
    return p;
  };
  const front = mkPair(0.26), back = mkPair(-0.26);
  g.add(bodyG, headG, front, back);
  let ph = Math.random() * 6;
  return {
    g,
    update(_t, dt, speed) {
      ph += dt * (2 + speed * 2.6);
      const s = Math.sin(ph) * Math.min(1, speed);
      front.rotation.x = s * 0.55;
      back.rotation.x = -s * 0.55;
      headG.rotation.x = Math.sin(ph * 0.4) * 0.15 - Math.min(1, speed) * 0.15;
      headG.rotation.y = Math.sin(ph * 0.23) * 0.3;
    },
  };
}

// ---------- bees: one instanced mesh looping over the lavender ----------
export interface BeeCloud { pts: THREE.Group; update(t: number): void }
export function makeBees(n = 12, r = 6): BeeCloud {
  const grp = new THREE.Group();
  const geo = new THREE.SphereGeometry(0.07, 8, 6);
  geo.scale(1.2, 0.9, 0.9);
  const mesh = new THREE.InstancedMesh(geo, clay(0xe8a83a, 0xe8a83a, 0.4), n);
  mesh.frustumCulled = false;
  const m = new THREE.Matrix4();
  const seeds = Array.from({ length: n }, (_, i) => ({
    a: (i / n) * Math.PI * 2, rad: r * (0.5 + ((i * 37) % 50) / 100), h: 1 + ((i * 53) % 40) / 40, sp: 0.5 + ((i * 29) % 40) / 80,
  }));
  grp.add(mesh);
  return {
    pts: grp,
    update(t) {
      seeds.forEach((s, i) => {
        const a = s.a + t * s.sp;
        m.makeTranslation(Math.cos(a) * s.rad, s.h + Math.sin(t * 3 + i) * 0.25, Math.sin(a) * s.rad * 0.7);
        mesh.setMatrixAt(i, m);
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
