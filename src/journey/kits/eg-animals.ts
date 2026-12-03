// Lovely rounded clay animals for Egypt: camel family, donkey, stork,
// falcon, wise owl, goat. Bodies are one baked mesh; legs are merged
// side-pairs (camels truly pace) or single stepping legs (stork).
import * as THREE from 'three';
import { Baker, G, solid } from './eg-clay.ts';

export interface Animal { group: THREE.Group; update(t: number, dt: number): void; dispose(): void }

function bakedBody(paint: (b: Baker) => void): { mesh: THREE.Mesh; geo: THREE.BufferGeometry } {
  const b = new Baker(solid());
  paint(b);
  const mesh = b.build();
  return { mesh, geo: mesh.geometry as THREE.BufferGeometry };
}

/** One side-pair of legs, origin at the hip line, hanging down -Y. */
function legPair(s: number, spread: number, legR: number, legH: number, footR: number,
  color: string, frontZ: number, backZ: number): THREE.Mesh {
  const b = new Baker(solid());
  for (const z of [frontZ, backZ]) {
    b.add(G.cyl, color, spread, -legH / 2, z, 0, 0, 0, legR, legH, legR);
    b.add(G.sphere, '#5e4637', spread, -legH, z + 0.05 * s, 0, 0, 0, footR);
  }
  return b.build();
}

function disposeAll(a: Animal): void {
  a.group.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) (m.geometry as THREE.BufferGeometry).dispose();
  });
}

/** Camel with an authentic pacing gait. 3 meshes. */
export function makeCamel(s: number, coat = '#c99a5e'): Animal {
  const group = new THREE.Group();
  const hipY = 1.35 * s;
  const { mesh: body } = bakedBody((b) => {
    b.add(G.sphere, coat, 0, hipY + 0.25 * s, 0, 0, 0, 0, 0.62 * s, 0.55 * s, 0.95 * s);
    b.add(G.sphere, coat, 0, hipY + 0.72 * s, -0.1 * s, 0, 0, 0, 0.34 * s, 0.3 * s, 0.4 * s); // hump
    b.add(G.cyl, coat, 0, hipY + 0.75 * s, 1.05 * s, 0.5, 0, 0, 0.17 * s, 1.1 * s, 0.17 * s); // neck
    b.add(G.sphere, coat, 0, hipY + 1.25 * s, 1.5 * s, 0, 0, 0, 0.24 * s, 0.26 * s, 0.42 * s); // head
    b.add(G.cone, coat, 0.13 * s, hipY + 1.5 * s, 1.42 * s, 0, 0, 0, 0.07 * s, 0.18 * s, 0.07 * s);
    b.add(G.cone, coat, -0.13 * s, hipY + 1.5 * s, 1.42 * s, 0, 0, 0, 0.07 * s, 0.18 * s, 0.07 * s);
    b.add(G.sphere, '#5e4637', 0, hipY + 1.28 * s, 1.9 * s, 0, 0, 0, 0.05 * s); // nose
    b.add(G.cyl, '#a87a45', 0, hipY + 0.1 * s, -1.0 * s, 1.1, 0, 0, 0.05 * s, 0.6 * s, 0.05 * s); // tail
  });
  group.add(body);
  const legL = legPair(s, 0.34 * s, 0.11 * s, hipY, 0.13 * s, coat, 0.55 * s, -0.55 * s);
  const legR = legPair(s, -0.34 * s, 0.11 * s, hipY, 0.13 * s, coat, 0.55 * s, -0.55 * s);
  legL.position.y = hipY; legR.position.y = hipY;
  group.add(legL, legR);
  let ph = Math.random() * 6;
  const baseY = 0;
  const animal: Animal = {
    group,
    update(_t: number, dt: number) {
      ph += dt * 3.4;
      legL.rotation.x = Math.sin(ph) * 0.5;
      legR.rotation.x = Math.sin(ph + Math.PI) * 0.5;
      body.position.y = baseY + Math.abs(Math.sin(ph)) * 0.06 * s;
    },
    dispose() { disposeAll(animal); },
  };
  return animal;
}

/** Donkey: smaller, long ears, brisk pace. 3 meshes. */
export function makeDonkey(s: number, coat = '#9a8a7a'): Animal {
  const group = new THREE.Group();
  const hipY = 0.78 * s;
  const { mesh: body } = bakedBody((b) => {
    b.add(G.sphere, coat, 0, hipY + 0.15 * s, 0, 0, 0, 0, 0.4 * s, 0.36 * s, 0.62 * s);
    b.add(G.cyl, coat, 0, hipY + 0.45 * s, 0.62 * s, 0.6, 0, 0, 0.12 * s, 0.6 * s, 0.12 * s);
    b.add(G.sphere, coat, 0, hipY + 0.72 * s, 0.86 * s, 0, 0, 0, 0.16 * s, 0.17 * s, 0.28 * s);
    b.add(G.cone, coat, 0.09 * s, hipY + 1.0 * s, 0.8 * s, 0, 0, -0.12, 0.055 * s, 0.3 * s, 0.055 * s);
    b.add(G.cone, coat, -0.09 * s, hipY + 1.0 * s, 0.8 * s, 0, 0, 0.12, 0.055 * s, 0.3 * s, 0.055 * s);
    b.add(G.cyl, '#e8dcc8', 0, hipY + 0.6 * s, 1.1 * s, 1.2, 0, 0, 0.1 * s, 0.22 * s, 0.1 * s); // muzzle
  });
  group.add(body);
  const legL = legPair(s, 0.2 * s, 0.075 * s, hipY, 0.09 * s, coat, 0.36 * s, -0.36 * s);
  const legR = legPair(s, -0.2 * s, 0.075 * s, hipY, 0.09 * s, coat, 0.36 * s, -0.36 * s);
  legL.position.y = hipY; legR.position.y = hipY;
  group.add(legL, legR);
  let ph = Math.random() * 6;
  const animal: Animal = {
    group,
    update(_t: number, dt: number) {
      ph += dt * 5.2;
      legL.rotation.x = Math.sin(ph) * 0.55;
      legR.rotation.x = Math.sin(ph + Math.PI) * 0.55;
    },
    dispose() { disposeAll(animal); },
  };
  return animal;
}

/** Goat: bearded, frisky. 3 meshes. */
export function makeGoat(s: number, coat = '#e8e0cc'): Animal {
  const group = new THREE.Group();
  const hipY = 0.55 * s;
  const { mesh: body } = bakedBody((b) => {
    b.add(G.sphere, coat, 0, hipY + 0.1 * s, 0, 0, 0, 0, 0.3 * s, 0.28 * s, 0.45 * s);
    b.add(G.sphere, coat, 0, hipY + 0.42 * s, 0.42 * s, 0, 0, 0, 0.15 * s, 0.16 * s, 0.2 * s);
    b.add(G.cone, '#8a7a5a', 0.12 * s, hipY + 0.56 * s, 0.4 * s, 0, 0, -0.5, 0.04 * s, 0.16 * s, 0.04 * s);
    b.add(G.cone, '#8a7a5a', -0.12 * s, hipY + 0.56 * s, 0.4 * s, 0, 0, 0.5, 0.04 * s, 0.16 * s, 0.04 * s);
    b.add(G.cone, '#b8a888', 0, hipY + 0.28 * s, 0.6 * s, 2.6, 0, 0, 0.05 * s, 0.14 * s, 0.05 * s); // beard
  });
  group.add(body);
  const legL = legPair(s, 0.15 * s, 0.06 * s, hipY, 0.07 * s, coat, 0.26 * s, -0.26 * s);
  const legR = legPair(s, -0.15 * s, 0.06 * s, hipY, 0.07 * s, coat, 0.26 * s, -0.26 * s);
  legL.position.y = hipY; legR.position.y = hipY;
  group.add(legL, legR);
  let ph = Math.random() * 6;
  const animal: Animal = {
    group,
    update(_t: number, dt: number) {
      ph += dt * 6;
      legL.rotation.x = Math.sin(ph) * 0.6;
      legR.rotation.x = Math.sin(ph + Math.PI) * 0.6;
      body.rotation.y = Math.sin(ph * 0.23) * 0.1;
    },
    dispose() { disposeAll(animal); },
  };
  return animal;
}

/** Wading stork: white body, black-tipped folded wings, red stilts. 3 meshes. */
export function makeStork(s: number): Animal {
  const group = new THREE.Group();
  const hipY = 0.85 * s;
  const { mesh: body } = bakedBody((b) => {
    b.add(G.sphere, '#f7f5ee', 0, hipY + 0.16 * s, 0, 0, 0, 0, 0.3 * s, 0.28 * s, 0.46 * s);
    // Folded wings: swept dark tips lying along the back, never ear-like.
    b.add(G.box, '#3a3a3a', 0.2 * s, hipY + 0.24 * s, -0.22 * s, 0, 0.5, 0.1, 0.09 * s, 0.08 * s, 0.44 * s);
    b.add(G.box, '#3a3a3a', -0.2 * s, hipY + 0.24 * s, -0.22 * s, 0, -0.5, -0.1, 0.09 * s, 0.08 * s, 0.44 * s);
    b.add(G.sphere, '#f7f5ee', 0.2 * s, hipY + 0.22 * s, 0.05 * s, 0, 0, 0, 0.2 * s, 0.16 * s, 0.3 * s);
    b.add(G.sphere, '#f7f5ee', -0.2 * s, hipY + 0.22 * s, 0.05 * s, 0, 0, 0, 0.2 * s, 0.16 * s, 0.3 * s);
    b.add(G.cyl, '#f7f5ee', 0, hipY + 0.48 * s, 0.34 * s, 0.3, 0, 0, 0.06 * s, 0.55 * s, 0.06 * s);
    b.add(G.sphere, '#f7f5ee', 0, hipY + 0.76 * s, 0.44 * s, 0, 0, 0, 0.095 * s, 0.1 * s, 0.11 * s);
    b.add(G.cone, '#c9442e', 0, hipY + 0.74 * s, 0.68 * s, 1.45, 0, 0, 0.04 * s, 0.4 * s, 0.04 * s); // long beak
    b.add(G.sphere, '#222222', 0.045 * s, hipY + 0.79 * s, 0.51 * s, 0, 0, 0, 0.02 * s);
    b.add(G.sphere, '#222222', -0.045 * s, hipY + 0.79 * s, 0.51 * s, 0, 0, 0, 0.02 * s);
  });
  group.add(body);
  const mkLeg = (x: number): THREE.Mesh => {
    const b = new Baker(solid());
    b.add(G.cyl, '#c9442e', x, -hipY / 2, 0, 0, 0, 0, 0.035 * s, hipY, 0.035 * s);
    b.add(G.box, '#c9442e', x, -hipY, 0.06 * s, 0, 0, 0, 0.16 * s, 0.04 * s, 0.24 * s);
    const m = b.build();
    m.position.y = hipY;
    return m;
  };
  const legL = mkLeg(0.12 * s), legR = mkLeg(-0.12 * s);
  group.add(legL, legR);
  let ph = Math.random() * 6;
  const animal: Animal = {
    group,
    update(_t: number, dt: number) {
      ph += dt * 2.1; // slow stately steps
      const l = Math.sin(ph), r = Math.sin(ph + Math.PI);
      legL.position.y = hipY + Math.max(0, l) * 0.22 * s;
      legL.rotation.x = l * 0.35;
      legR.position.y = hipY + Math.max(0, r) * 0.22 * s;
      legR.rotation.x = r * 0.35;
      body.position.y = Math.abs(Math.sin(ph)) * 0.03 * s;
      body.rotation.y = Math.sin(ph * 0.4) * 0.14;
    },
    dispose() { disposeAll(animal); },
  };
  return animal;
}

/** Falcon: baked body, two flapping wings. 3 meshes. */
export function makeFalcon(s: number, flap = true): Animal {
  const group = new THREE.Group();
  const { mesh: body } = bakedBody((b) => {
    b.add(G.sphere, '#6a4a34', 0, 0, 0, 0, 0, 0, 0.22 * s, 0.2 * s, 0.42 * s);
    b.add(G.sphere, '#3a2a1e', 0, 0.1 * s, 0.4 * s, 0, 0, 0, 0.14 * s, 0.13 * s, 0.15 * s);
    b.add(G.cone, '#e8c43a', 0, 0.06 * s, 0.56 * s, 1.5, 0, 0, 0.045 * s, 0.14 * s, 0.045 * s);
    b.add(G.box, '#4a3424', 0, 0.02 * s, -0.5 * s, 0, 0, 0, 0.2 * s, 0.05 * s, 0.3 * s); // tail
  });
  group.add(body);
  const mkWing = (side: number): THREE.Mesh => {
    const b = new Baker(solid());
    b.add(G.box, '#6a4a34', side * 0.55 * s, 0, -0.05 * s, 0, 0, side * -0.08, 1.0 * s, 0.06 * s, 0.42 * s);
    b.add(G.box, '#3a2a1e', side * 1.1 * s, 0, -0.1 * s, 0, 0, side * -0.08, 0.5 * s, 0.05 * s, 0.3 * s);
    const m = b.build();
    m.position.set(side * 0.15 * s, 0.08 * s, 0);
    return m;
  };
  const wingL = mkWing(1), wingR = mkWing(-1);
  group.add(wingL, wingR);
  let ph = Math.random() * 6;
  const animal: Animal = {
    group,
    update(_t: number, dt: number) {
      ph += dt * (flap ? 7 : 1.2);
      const a = flap ? Math.sin(ph) * 0.7 : Math.sin(ph) * 0.08 + 0.12;
      wingL.rotation.z = a;
      wingR.rotation.z = -a;
      group.position.y += Math.sin(ph * 0.5) * dt * 0.15;
    },
    dispose() { disposeAll(animal); },
  };
  return animal;
}

/** Wise owl on a perch: round body, turning head. 2 meshes. */
export function makeOwl(s: number): Animal {
  const group = new THREE.Group();
  const { mesh: body } = bakedBody((b) => {
    b.add(G.sphere, '#8a6a42', 0, 0.42 * s, 0, 0, 0, 0, 0.34 * s, 0.42 * s, 0.32 * s);
    b.add(G.sphere, '#e8dcc0', 0, 0.36 * s, 0.2 * s, 0, 0, 0, 0.2 * s, 0.26 * s, 0.16 * s);
    b.add(G.box, '#6a4f30', 0, 0.28 * s, -0.28 * s, 0.5, 0, 0, 0.2 * s, 0.3 * s, 0.08 * s); // tail
    b.add(G.cyl, '#c9442e', 0, -0.02 * s, 0, 0, 0, 0, 0.05 * s, 0.08 * s, 0.05 * s);
  });
  group.add(body);
  const hb = new Baker(solid());
  hb.add(G.sphere, '#8a6a42', 0, 0, 0, 0, 0, 0, 0.24 * s, 0.22 * s, 0.22 * s);
  hb.add(G.sphere, '#f7f2e4', 0.1 * s, 0.04 * s, 0.17 * s, 0, 0, 0, 0.085 * s);
  hb.add(G.sphere, '#f7f2e4', -0.1 * s, 0.04 * s, 0.17 * s, 0, 0, 0, 0.085 * s);
  hb.add(G.sphere, '#241a10', 0.1 * s, 0.04 * s, 0.245 * s, 0, 0, 0, 0.032 * s);
  hb.add(G.sphere, '#241a10', -0.1 * s, 0.04 * s, 0.245 * s, 0, 0, 0, 0.032 * s);
  hb.add(G.cone, '#e8a13a', 0, -0.03 * s, 0.24 * s, 1.6, 0, 0, 0.035 * s, 0.09 * s, 0.035 * s);
  const head = hb.build();
  head.position.y = 0.82 * s;
  group.add(head);
  let ph = Math.random() * 6;
  const animal: Animal = {
    group,
    update(_t: number, dt: number) {
      ph += dt;
      head.rotation.y = Math.sin(ph * 0.5) * 0.7; // slow wise turns
      const blink = (ph % 3.7) > 3.55 ? 0.15 : 1; // occasional blink
      head.scale.y = blink;
    },
    dispose() { disposeAll(animal); },
  };
  return animal;
}
