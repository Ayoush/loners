// FR props 1: balloons, market stalls, bread oven, instruments, bikes, TGV.
// Cached merged parts keep each prop at 1-3 draw calls.
import * as THREE from 'three';
import { G, M, clay, glow, mat4, merged, track, type Trash } from './fr-shared.ts';

// ---------- hot-air balloon: striped envelope, ropes, basket, burner glow ----------
export interface Balloon { g: THREE.Group; burner: THREE.Mesh; update(t: number): void }
export function stripeTexture(trash: Trash, colors: string[]): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 128;
  const g2 = c.getContext('2d')!;
  // horizontal bands: reads as one flag from every side, top band at the crown
  const h = c.height / colors.length;
  colors.forEach((col, i) => {
    g2.fillStyle = col;
    g2.fillRect(0, i * h, c.width, h + 1);
  });
  g2.fillStyle = 'rgba(255,255,255,0.12)';
  g2.fillRect(0, 0, 30, c.height);
  const tex = track(trash, new THREE.CanvasTexture(c));
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
export function makeBalloon(trash: Trash, colors = ['#0055a4', '#fbf4e4', '#ef4135']): Balloon {
  const g = new THREE.Group();
  const envMat = track(trash, new THREE.MeshStandardMaterial({
    map: stripeTexture(trash, colors), roughness: 0.8, metalness: 0,
  }));
  const env = new THREE.Mesh(track(trash, new THREE.SphereGeometry(1.7, 20, 14)), envMat);
  env.scale.set(1, 1.15, 1);
  env.position.y = 4.6;
  env.castShadow = true;
  const ropes = merged('fr-ropes', [-0.8, 0.8].flatMap((sx) => [-0.8, 0.8].map((sz) => ({
    c: 0x6b4a30, g: G.cyl(), m: mat4(sx * 0.9, 2.6, sz * 0.9, 0.03, 3.4, 0.03, sx * 0.12, 0, -sz * 0.12),
  }))));
  const basket = M(G.box(), 0x8b5a34, 1.1, 0.8, 1.1, 0, 0.6, 0);
  const burner = new THREE.Mesh(G.low(), track(trash, glow(0xff9a3a, 1.6)));
  burner.scale.setScalar(0.16);
  burner.position.y = 1.5;
  g.add(env, ropes, basket, burner);
  return {
    g, burner,
    update(t) {
      const s = 1 + Math.sin(t * 7) * 0.15 + Math.sin(t * 13) * 0.06;
      burner.scale.setScalar(0.16 * s);
    },
  };
}

// ---------- market stall: posts, canopy, counter, produce (2 draws) ----------
export function makeStall(canopy: number): THREE.Group {
  const g = new THREE.Group();
  const frame = merged(`fr-stall-${canopy}`, [
    { c: 0x6b4a30, g: G.cyl(), m: mat4(-1, 1, -0.6, 0.07, 2, 0.07) },
    { c: 0x6b4a30, g: G.cyl(), m: mat4(1, 1, -0.6, 0.07, 2, 0.07) },
    { c: 0x6b4a30, g: G.cyl(), m: mat4(-1, 1, 0.6, 0.07, 2, 0.07) },
    { c: 0x6b4a30, g: G.cyl(), m: mat4(1, 1, 0.6, 0.07, 2, 0.07) },
    { c: 0x8a6a45, g: G.box(), m: mat4(0, 0.55, 0, 2.3, 0.7, 1.4) },
    { c: canopy, g: G.box(), m: mat4(0, 2.15, 0, 2.7, 0.1, 1.9, 0, 0, 0.06) },
    // produce: melon pile, cheese wheels, baguettes
    { c: 0x3f8a3f, g: G.sph(), m: mat4(-0.6, 1.05, 0.2, 0.22, 0.2, 0.22) },
    { c: 0x3f8a3f, g: G.sph(), m: mat4(-0.25, 1.02, -0.1, 0.22, 0.2, 0.22) },
    { c: 0x3f8a3f, g: G.sph(), m: mat4(-0.42, 1.28, 0.05, 0.2, 0.18, 0.2) },
    { c: 0xf2c94c, g: G.cyl(), m: mat4(0.5, 1.05, 0.1, 0.24, 0.18, 0.24) },
    { c: 0xf2c94c, g: G.cyl(), m: mat4(0.5, 1.24, 0.1, 0.24, 0.18, 0.24) },
    { c: 0xd99a4a, g: G.cyl(), m: mat4(-0.1, 1.15, 0.3, 0.07, 0.7, 0.07, 0, 0, 1.35) },
    { c: 0xd99a4a, g: G.cyl(), m: mat4(0.05, 1.05, 0.42, 0.07, 0.7, 0.07, 0, 0, 1.35) },
  ]);
  g.add(frame);
  return g;
}

// ---------- bread oven: stone dome, glowing mouth, peel, rack (3 draws) ----------
export interface Oven { g: THREE.Group; mouth: THREE.Mesh; update(t: number): void }
export function makeOven(trash: Trash): Oven {
  const g = new THREE.Group();
  const dome = merged('fr-oven', [
    { c: 0x9a8570, g: G.sph(), m: mat4(0, 0, 0, 1.4, 1.1, 1.2) },
    { c: 0x7a6a58, g: G.box(), m: mat4(0, -0.35, 0, 3, 0.4, 2.6) },
    { c: 0x8a5a3a, g: G.cyl(), m: mat4(0.9, 1.3, -0.4, 0.16, 0.9, 0.16) },
    // baguette rack beside the oven
    { c: 0x6b4a30, g: G.box(), m: mat4(2.2, 0.5, 0.4, 0.9, 0.08, 0.5) },
    { c: 0x6b4a30, g: G.cyl(), m: mat4(1.85, 0.25, 0.25, 0.05, 0.5, 0.05) },
    { c: 0x6b4a30, g: G.cyl(), m: mat4(2.55, 0.25, 0.55, 0.05, 0.5, 0.05) },
    { c: 0xd99a4a, g: G.cyl(), m: mat4(2.05, 0.72, 0.4, 0.07, 0.75, 0.07, 0, 0, 1.4) },
    { c: 0xd99a4a, g: G.cyl(), m: mat4(2.2, 0.72, 0.32, 0.07, 0.75, 0.07, 0, 0, 1.4) },
    { c: 0xd99a4a, g: G.cyl(), m: mat4(2.35, 0.72, 0.45, 0.07, 0.75, 0.07, 0, 0, 1.4) },
  ]);
  const mouth = new THREE.Mesh(G.disc(), track(trash, glow(0xff7a2a, 1.8)));
  mouth.scale.setScalar(0.55);
  mouth.position.set(0, 0.45, 1.2);
  const peel = merged('fr-peel', [
    { c: 0xc9a06a, g: G.cyl(), m: mat4(0, 0, 0, 0.04, 1.8, 0.04, 1.2, 0, 0) },
    { c: 0xd9b382, g: G.box(), m: mat4(0, -0.35, 0.75, 0.4, 0.05, 0.5) },
    { c: 0xd99a4a, g: G.cyl(), m: mat4(0, -0.32, 0.75, 0.06, 0.5, 0.06, 1.57, 0, 0) },
  ]);
  peel.position.set(-2, 0.15, 0.4);
  peel.rotation.y = 0.9;
  g.add(dome, mouth, peel);
  return {
    g, mouth,
    update(t) {
      const mt = mouth.material as THREE.MeshStandardMaterial;
      mt.emissiveIntensity = 1.5 + Math.sin(t * 6) * 0.5;
    },
  };
}

// ---------- hand props for villagers ----------
export function makeViolin(): THREE.Group {
  const g = new THREE.Group();
  g.add(merged('fr-violin', [
    { c: 0x8a4a2a, g: G.sph(), m: mat4(0, 0, 0, 0.22, 0.14, 0.3) },
    { c: 0x4a3421, g: G.box(), m: mat4(0, 0.02, 0.4, 0.05, 0.05, 0.4) },
    { c: 0xd9b382, g: G.cyl(), m: mat4(0.25, 0.15, 0.1, 0.02, 0.7, 0.02, 0, 0, 0.5) },
  ]));
  return g;
}
export function makeDrum(): THREE.Group {
  const g = new THREE.Group();
  g.add(merged('fr-drum', [
    { c: 0xc8443a, g: G.cyl(), m: mat4(0, 0.35, 0, 0.32, 0.4, 0.32) },
    { c: 0xfbf4e4, g: G.cyl(), m: mat4(0, 0.56, 0, 0.32, 0.03, 0.32) },
    { c: 0xd9b382, g: G.cyl(), m: mat4(-0.15, 0.8, 0.15, 0.025, 0.5, 0.025, 0, 0, 0.4) },
    { c: 0xd9b382, g: G.cyl(), m: mat4(0.15, 0.8, 0.15, 0.025, 0.5, 0.025, 0, 0, -0.4) },
  ]));
  return g;
}
export function makeBike(): THREE.Group {
  const g = new THREE.Group();
  const wheels = merged('fr-bike', [
    { c: 0x2b2620, g: G.torus(), m: mat4(-0.55, 0.34, 0, 0.34, 0.34, 0.34) },
    { c: 0x2b2620, g: G.torus(), m: mat4(0.55, 0.34, 0, 0.34, 0.34, 0.34) },
    { c: 0xc8102e, g: G.cyl(), m: mat4(0, 0.5, 0, 0.05, 1.1, 0.05, 0, 0, 1.2) },
    { c: 0xc8102e, g: G.cyl(), m: mat4(0.3, 0.7, 0, 0.05, 0.7, 0.05, 0, 0, -0.5) },
    { c: 0x3a6ea5, g: G.box(), m: mat4(0, 0.62, 0, 0.3, 0.06, 0.12) },
  ]);
  g.add(wheels);
  return g;
}

// ---------- TGV: silver nose + cars, streaks across a viaduct (1 draw) ----------
export function makeTGV(): THREE.Group {
  const g = new THREE.Group();
  const train = merged('fr-tgv', [
    { c: 0xc8d0d8, g: G.sph(), m: mat4(-3.4, 0.8, 0, 1.6, 0.8, 0.75) },
    { c: 0xc8d0d8, g: G.box(), m: mat4(-1.2, 0.8, 0, 3, 1.1, 1.3) },
    { c: 0xc8d0d8, g: G.box(), m: mat4(1.8, 0.8, 0, 3, 1.1, 1.3) },
    { c: 0x23395d, g: G.box(), m: mat4(-0.4, 0.95, 0, 6.6, 0.3, 1.34) },
    { c: 0x9fd8ff, g: G.box(), m: mat4(-0.4, 1.0, 0, 6.0, 0.14, 1.36) },
    { c: 0x3a3f45, g: G.box(), m: mat4(-0.4, 0.15, 0, 7, 0.3, 1.1) },
  ]);
  g.add(train);
  return g;
}
export function makeViaduct(): THREE.Group {
  const g = new THREE.Group();
  const parts: Array<{ c: number; g: THREE.BufferGeometry; m: THREE.Matrix4 }> = [];
  for (let i = 0; i < 4; i++) {
    parts.push({ c: 0xd8c9a3, g: G.box(), m: mat4(i * 6 - 9, 1.5, 0, 1.6, 3, 2) });
  }
  parts.push({ c: 0xd8c9a3, g: G.box(), m: mat4(0, 3.2, 0, 24, 0.6, 2.2) });
  g.add(merged('fr-viaduct', parts));
  return g;
}
