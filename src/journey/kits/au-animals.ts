// AU clay animals: rounded, correct silhouettes, whole-body walk cycles.
// Geometries in au-help GEO cache are shared; per-scene meshes dispose via junk.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { batch, M4, ez, geo, sphere, box, cyl, cone, type Part } from './au-help.ts';

// ---------- clay animals (1-3 draw calls each, whole-body motion) ----------
export interface Beast { g: THREE.Group; update(t: number): void }

function beastRoot(x: number, z: number, ry: number, y = 0): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z); g.rotation.y = ry;
  return g;
}

/** Red kangaroo family member: lathe-free but smooth merged rounds, big hind feet, long tail. */
export function kangaroo(junk: { dispose(): void }[], x: number, z: number, ry: number, s: number, hop = 1): Beast {
  const rust = '#a85a32', cream = '#e8c898';
  const body = batch([
    { g: sphere('sp12', 14, 10), c: rust, m: M4(0, 0.95, 0, { s: [0.5, 0.68, 0.46] }) },
    { g: sphere('sp12', 14, 10), c: rust, m: M4(0, 1.5, 0.18, { s: [0.32, 0.42, 0.3] }) },
    { g: sphere('sp12', 14, 10), c: cream, m: M4(0, 1.35, 0.36, { s: [0.2, 0.28, 0.16] }) },
    { g: sphere('sp12', 14, 10), c: rust, m: M4(0, 1.92, 0.3, { s: 0.21 }) },
    { g: sphere('sp12', 14, 10), c: cream, m: M4(0, 1.86, 0.47, { s: [0.1, 0.09, 0.1] }) },
    { g: cone('cn8', 8), c: rust, m: M4(-0.11, 2.14, 0.28, { s: [0.07, 0.3, 0.07] }) },
    { g: cone('cn8', 8), c: rust, m: M4(0.11, 2.14, 0.28, { s: [0.07, 0.3, 0.07] }) },
    { g: sphere('sp12', 14, 10), c: '#2c1c12', m: M4(-0.08, 1.95, 0.48, { s: 0.028 }) },
    { g: sphere('sp12', 14, 10), c: '#2c1c12', m: M4(0.08, 1.95, 0.48, { s: 0.028 }) },
    { g: sphere('sp12', 14, 10), c: rust, m: M4(-0.3, 0.5, -0.1, { s: [0.3, 0.42, 0.4] }) },
    { g: sphere('sp12', 14, 10), c: rust, m: M4(0.3, 0.5, -0.1, { s: [0.3, 0.42, 0.4] }) },
    { g: cyl('cy10', 10), c: rust, m: M4(-0.2, 0.32, 0.42, { rx: Math.PI / 2 - 0.12, s: [0.09, 0.55, 0.09] }) },
    { g: cyl('cy10', 10), c: rust, m: M4(0.2, 0.32, 0.42, { rx: Math.PI / 2 - 0.12, s: [0.09, 0.55, 0.09] }) },
    { g: cyl('cy10', 10), c: rust, m: M4(-0.12, 1.2, 0.42, { rx: 0.5, s: [0.05, 0.3, 0.05] }) },
    { g: cyl('cy10', 10), c: rust, m: M4(0.12, 1.2, 0.42, { rx: 0.5, s: [0.05, 0.3, 0.05] }) },
    { g: cyl('cy10', 10), c: rust, m: M4(0, 0.5, -0.95, { rx: Math.PI / 2 + 0.35, s: [0.13, 1.2, 0.13] }) },
    { g: sphere('sp12', 14, 10), c: cream, m: M4(0, 0.28, -1.5, { s: [0.09, 0.07, 0.12] }) },
  ])!;
  const g = beastRoot(x, z, ry);
  body.scale.setScalar(s);
  g.add(body);
  junk.push(body.geometry);
  const off = Math.random() * 6;
  return { g, update(t: number) { const k = Math.sin(t * 3.2 * hop + off); g.position.y = Math.max(0, k) * 0.45 * s; g.rotation.x = -Math.max(0, k) * 0.12; } };
}

/** Emu: tall dusty body, long neck, two striding legs (2 meshes). */
export function emu(junk: { dispose(): void }[], x: number, z: number, ry: number, s: number): Beast {
  const brown = '#7a6548', dark = '#4a3d2c';
  const top = batch([
    { g: sphere('sp12', 14, 10), c: brown, m: M4(0, 1.25, 0, { s: [0.42, 0.5, 0.6] }) },
    { g: cyl('cy10', 10), c: brown, m: M4(0, 1.85, 0.42, { rx: -0.25, s: [0.1, 0.85, 0.1] }) },
    { g: sphere('sp12', 14, 10), c: brown, m: M4(0, 2.28, 0.52, { s: 0.15 }) },
    { g: cone('cn8', 8), c: dark, m: M4(0, 2.26, 0.72, { rx: Math.PI / 2, s: [0.05, 0.18, 0.05] }) },
    { g: sphere('sp12', 14, 10), c: '#1c1410', m: M4(-0.06, 2.32, 0.62, { s: 0.025 }) },
    { g: sphere('sp12', 14, 10), c: '#1c1410', m: M4(0.06, 2.32, 0.62, { s: 0.025 }) },
    { g: sphere('sp12', 14, 10), c: dark, m: M4(0, 1.35, -0.5, { s: [0.3, 0.35, 0.2] }) },
  ])!;
  top.scale.setScalar(s);
  const legG = geo('emulegs', () => {
    const a = new THREE.CylinderGeometry(0.06, 0.05, 1, 7); a.translate(-0.15, 0, 0);
    const b2 = new THREE.CylinderGeometry(0.06, 0.05, 1, 7); b2.translate(0.15, 0, 0);
    const m = mergeGeometries([a, b2], false)!;
    a.dispose(); b2.dispose();
    return m;
  });
  const legMat = new THREE.MeshStandardMaterial({ color: dark, roughness: 0.9 });
  junk.push(legMat);
  const legs = new THREE.Mesh(legG, legMat);
  legs.scale.set(s, s, s); legs.position.set(0, 0.5 * s, 0); legs.castShadow = true;
  const g = beastRoot(x, z, ry);
  g.add(top, legs);
  junk.push(top.geometry);
  const off = Math.random() * 6;
  return {
    g, update(t: number) {
      legs.rotation.x = Math.sin(t * 4 + off) * 0.4; // paired waddle, cheap and cheerful
      legs.position.z = Math.sin(t * 4 + off) * 0.1 * s;
      top.position.y = Math.abs(Math.sin(t * 4 + off)) * 0.06; top.rotation.x = Math.sin(t * 4 + off) * 0.03;
    },
  };
}

/** Koala: grey pom with big fluffy ears, sits in a fork. */
export function koala(junk: { dispose(): void }[], x: number, y: number, z: number, s: number): Beast {
  const grey = '#8f959c', cream = '#e8e4da';
  const m = batch([
    { g: sphere('sp12', 14, 10), c: grey, m: M4(0, 0.32, 0, { s: [0.3, 0.36, 0.28] }) },
    { g: sphere('sp12', 14, 10), c: grey, m: M4(0, 0.68, 0.02, { s: 0.24 }) },
    { g: sphere('sp12', 14, 10), c: grey, m: M4(-0.22, 0.82, 0, { s: 0.12 }) },
    { g: sphere('sp12', 14, 10), c: grey, m: M4(0.22, 0.82, 0, { s: 0.12 }) },
    { g: sphere('sp12', 14, 10), c: cream, m: M4(-0.22, 0.82, 0.05, { s: 0.06 }) },
    { g: sphere('sp12', 14, 10), c: cream, m: M4(0.22, 0.82, 0.05, { s: 0.06 }) },
    { g: sphere('sp12', 14, 10), c: '#3a3230', m: M4(0, 0.66, 0.24, { s: [0.055, 0.07, 0.05] }) },
    { g: sphere('sp12', 14, 10), c: '#3a3230', m: M4(-0.09, 0.74, 0.2, { s: 0.028 }) },
    { g: sphere('sp12', 14, 10), c: '#3a3230', m: M4(0.09, 0.74, 0.2, { s: 0.028 }) },
    { g: sphere('sp12', 14, 10), c: grey, m: M4(-0.2, 0.2, 0.15, { s: [0.1, 0.16, 0.1] }) },
    { g: sphere('sp12', 14, 10), c: grey, m: M4(0.2, 0.2, 0.15, { s: [0.1, 0.16, 0.1] }) },
  ])!;
  m.scale.setScalar(s);
  const g = beastRoot(x, z, 0.4, y);
  g.add(m);
  junk.push(m.geometry);
  return { g, update(t: number) { m.rotation.z = Math.sin(t * 0.8) * 0.04; m.position.y = Math.sin(t * 1.1) * 0.02; } };
}

/** Quokka: small round smiling wallaby. */
export function quokka(junk: { dispose(): void }[], x: number, z: number, ry: number, s: number): Beast {
  const brown = '#8a6a48';
  const m = batch([
    { g: sphere('sp12', 14, 10), c: brown, m: M4(0, 0.28, 0, { s: [0.26, 0.26, 0.3] }) },
    { g: sphere('sp12', 14, 10), c: brown, m: M4(0, 0.52, 0.12, { s: 0.17 }) },
    { g: cone('cn8', 8), c: brown, m: M4(-0.1, 0.68, 0.08, { s: [0.05, 0.14, 0.05] }) },
    { g: cone('cn8', 8), c: brown, m: M4(0.1, 0.68, 0.08, { s: [0.05, 0.14, 0.05] }) },
    { g: sphere('sp12', 14, 10), c: '#241812', m: M4(-0.06, 0.54, 0.27, { s: 0.022 }) },
    { g: sphere('sp12', 14, 10), c: '#241812', m: M4(0.06, 0.54, 0.27, { s: 0.022 }) },
    { g: cyl('cy10', 10), c: brown, m: M4(0, 0.2, -0.35, { rx: Math.PI / 2 + 0.3, s: [0.07, 0.4, 0.07] }) },
  ])!;
  m.scale.setScalar(s);
  const g = beastRoot(x, z, ry);
  g.add(m);
  junk.push(m.geometry);
  const off = Math.random() * 6;
  return { g, update(t: number) { const k = Math.sin(t * 4 + off); m.position.y = Math.max(0, k) * 0.1; m.rotation.y = Math.sin(t * 0.9 + off) * 0.3; } };
}

/** Kookaburra: cream chest, brown wings, big laughing beak; perches and bobs. */
export function kookaburra(junk: { dispose(): void }[], x: number, y: number, z: number, ry: number, s: number): Beast {
  const cream = '#f0e4cc', brown = '#7a5a3a';
  const m = batch([
    { g: sphere('sp12', 14, 10), c: cream, m: M4(0, 0.3, 0, { s: [0.2, 0.28, 0.2] }) },
    { g: sphere('sp12', 14, 10), c: '#ffffff', m: M4(0, 0.55, 0.02, { s: 0.16 }) },
    { g: sphere('sp12', 14, 10), c: brown, m: M4(-0.17, 0.32, -0.02, { s: [0.08, 0.2, 0.14] }) },
    { g: sphere('sp12', 14, 10), c: brown, m: M4(0.17, 0.32, -0.02, { s: [0.08, 0.2, 0.14] }) },
    { g: cone('cn8', 8), c: '#4a3a28', m: M4(0, 0.55, 0.22, { rx: Math.PI / 2, s: [0.06, 0.24, 0.05] }) },
    { g: sphere('sp12', 14, 10), c: '#241812', m: M4(-0.07, 0.6, 0.14, { s: 0.022 }) },
    { g: sphere('sp12', 14, 10), c: '#241812', m: M4(0.07, 0.6, 0.14, { s: 0.022 }) },
    { g: box('bx'), c: brown, m: M4(0, 0.06, -0.22, { rx: -0.3, s: [0.16, 0.04, 0.3] }) },
  ])!;
  m.scale.setScalar(s);
  const g = beastRoot(x, z, ry, y);
  g.add(m);
  junk.push(m.geometry);
  const off = Math.random() * 6;
  return {
    g, update(t: number) {
      const burst = Math.max(0, Math.sin(t * 0.7 + off)); // laughing fit comes in waves
      m.rotation.x = -burst * (0.25 + 0.12 * Math.sin(t * 14));
      m.position.y = burst * 0.05 * Math.sin(t * 14);
    },
  };
}

/** Dolphin: smooth lathe body arcing out of the surf (1 mesh). */
export function dolphin(junk: { dispose(): void }[], cx: number, cz: number, r: number, h: number, speed: number, ph: number): Beast {
  const pts: THREE.Vector2[] = [];
  const prof: [number, number][] = [[0.01, 0], [0.14, 0.1], [0.2, 0.35], [0.22, 0.7], [0.16, 1.05], [0.09, 1.3], [0.03, 1.5]];
  for (const [rr, yy] of prof) pts.push(new THREE.Vector2(rr, yy));
  const bodyGeo = geo('dolphin', () => new THREE.LatheGeometry(pts, 12));
  const blue = '#5a8ac0';
  const m = batch([
    { g: bodyGeo, c: blue, m: M4(0, 0, 0, { rx: 0, s: 1.6 }) },
    { g: cone('cn8', 8), c: '#3a5a80', m: M4(0, 1.15, -0.35, { rx: -0.7, s: [0.18, 0.5, 0.08] }) },
    { g: cone('cn8', 8), c: '#3a5a80', m: M4(-0.3, 2.15, 0, { rz: 1.1, s: [0.16, 0.5, 0.07] }) },
    { g: cone('cn8', 8), c: '#3a5a80', m: M4(0.3, 2.15, 0, { rz: -1.1, s: [0.16, 0.5, 0.07] }) },
    { g: cone('cn8', 8), c: '#3a5a80', m: M4(-0.22, 0.5, 0.25, { rx: 2.6, rz: 0.5, s: [0.1, 0.35, 0.05] }) },
    { g: cone('cn8', 8), c: '#3a5a80', m: M4(0.22, 0.5, 0.25, { rx: 2.6, rz: -0.5, s: [0.1, 0.35, 0.05] }) },
  ])!;
  const g = new THREE.Group();
  g.add(m);
  junk.push(m.geometry);
  return {
    g, update(t: number) {
      const a = t * speed + ph;
      const x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r * 0.6;
      const leap = Math.max(0, Math.sin(a * 2));
      g.position.set(x, leap * h, z);
      g.rotation.y = Math.atan2(-Math.sin(a) * r, Math.cos(a) * r * 0.6);
      m.rotation.x = -leap * 0.9 + 0.2;
    },
  };
}

/** Turtle hatchling: one merged mesh, crawls and wiggles toward the sea. */
export function hatchling(junk: { dispose(): void }[], x0: number, z0: number, x1: number, z1: number, delay: number, dur: number): Beast {
  const olive = '#5a7a4a', sand = '#c8b078';
  const m = batch([
    { g: sphere('sp8', 10, 8), c: olive, m: M4(0, 0.12, 0, { s: [0.16, 0.1, 0.2] }) },
    { g: sphere('sp8', 10, 8), c: sand, m: M4(0, 0.16, 0.1, { s: 0.07 }) },
    { g: sphere('sp8', 10, 8), c: olive, m: M4(-0.16, 0.06, 0.05, { s: [0.12, 0.03, 0.07] }) },
    { g: sphere('sp8', 10, 8), c: olive, m: M4(0.16, 0.06, 0.05, { s: [0.12, 0.03, 0.07] }) },
    { g: sphere('sp8', 10, 8), c: olive, m: M4(-0.1, 0.05, -0.16, { s: [0.08, 0.03, 0.06] }) },
    { g: sphere('sp8', 10, 8), c: olive, m: M4(0.1, 0.05, -0.16, { s: [0.08, 0.03, 0.06] }) },
  ])!;
  const g = new THREE.Group();
  g.add(m);
  junk.push(m.geometry);
  return {
    g, update(t: number) {
      const k = ez((t - delay) / dur);
      g.position.set(x0 + (x1 - x0) * k, 0.02, z0 + (z1 - z0) * k);
      g.rotation.y = Math.atan2(x1 - x0, z1 - z0) + Math.sin(t * 10 + x0) * 0.2 * (k < 1 ? 1 : 0);
      m.rotation.z = Math.sin(t * 14 + x0 * 3) * 0.15 * (k < 1 ? 1 : 0);
    },
  };
}

/** Green turtle gliding in a circle offshore (1 mesh). */
export function turtle(junk: { dispose(): void }[], cx: number, cz: number, r: number, speed: number, ph: number): Beast {
  const olive = '#4a7a5a', sand = '#d8c090';
  const m = batch([
    { g: sphere('sp12', 14, 10), c: olive, m: M4(0, 0, 0, { s: [0.55, 0.22, 0.7] }) },
    { g: sphere('sp12', 14, 10), c: sand, m: M4(0, -0.1, 0.1, { s: [0.4, 0.1, 0.5] }) },
    { g: sphere('sp12', 14, 10), c: olive, m: M4(0, 0.05, 0.75, { s: 0.16 }) },
    { g: sphere('sp12', 14, 10), c: olive, m: M4(-0.6, -0.05, 0.2, { s: [0.35, 0.06, 0.18] }) },
    { g: sphere('sp12', 14, 10), c: olive, m: M4(0.6, -0.05, 0.2, { s: [0.35, 0.06, 0.18] }) },
  ])!;
  const g = new THREE.Group();
  g.add(m);
  junk.push(m.geometry);
  return {
    g, update(t: number) {
      const a = t * speed + ph;
      g.position.set(cx + Math.cos(a) * r, 0.5 + Math.sin(t * 0.8 + ph) * 0.15, cz + Math.sin(a) * r);
      g.rotation.y = -a;
      m.rotation.z = Math.sin(t * 2 + ph) * 0.12;
    },
  };
}
