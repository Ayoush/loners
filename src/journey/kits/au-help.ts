// AU kit shared bits: clay batching, villagers, props, shots.
// Animals live in au-animals.ts (imports the batch helpers here).
// Geometries in GEO and materials in MATS are module caches shared by every
// scene and never disposed; per-scene junk (merged meshes, rigs) is disposed
// by each scene's dispose().
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { SceneCtx, Shot, StagedScene } from '../kit-types.ts';
import type { CharacterRig } from '../../contract.ts';
import type { Look } from '../../shared/protocol.ts';

export const R = 15; // clearing radius used by every AU scene
export const ez = (k: number): number => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); };
export const P = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
export const lerpV = (a: THREE.Vector3, b: THREE.Vector3, k: number): THREE.Vector3 =>
  new THREE.Vector3().lerpVectors(a, b, ez(k));

const GEO = new Map<string, THREE.BufferGeometry>();
export function geo(key: string, build: () => THREE.BufferGeometry): THREE.BufferGeometry {
  let g = GEO.get(key);
  if (!g) { g = build(); GEO.set(key, g); }
  return g;
}
export const sphere = (key: string, w: number, h: number): THREE.BufferGeometry =>
  geo(key, () => new THREE.SphereGeometry(1, w, h));
export const box = (key: string): THREE.BufferGeometry => geo(key, () => new THREE.BoxGeometry(1, 1, 1));
export const cyl = (key: string, s: number): THREE.BufferGeometry =>
  geo(key, () => new THREE.CylinderGeometry(1, 1, 1, s));
export const cone = (key: string, s: number): THREE.BufferGeometry =>
  geo(key, () => new THREE.ConeGeometry(1, 1, s));

let sharedClay: THREE.MeshStandardMaterial | null = null;
/** One vertex-coloured clay material shared by every batched mesh. */
export function clayMat(): THREE.MeshStandardMaterial {
  if (!sharedClay) sharedClay = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0 });
  return sharedClay;
}

export interface Part { g: THREE.BufferGeometry; c: string; m: THREE.Matrix4 }
export const M4 = (x: number, y: number, z: number, o?: { ry?: number; rx?: number; rz?: number; s?: number | [number, number, number] }): THREE.Matrix4 => {
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(o?.rx ?? 0, o?.ry ?? 0, o?.rz ?? 0));
  const s = o?.s ?? 1;
  const sv = typeof s === 'number' ? new THREE.Vector3(s, s, s) : new THREE.Vector3(s[0], s[1], s[2]);
  return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q, sv);
};

function paint(g: THREE.BufferGeometry, hex: string): THREE.BufferGeometry {
  const src = g.index ? g.toNonIndexed() : g;
  const c = new THREE.Color(hex), n = src.attributes.position!.count, arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const j = 1 + 0.04 * Math.sin(i * 12.9898);
    arr[i * 3] = c.r * j; arr[i * 3 + 1] = c.g * j; arr[i * 3 + 2] = c.b * j;
  }
  src.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return src;
}

/** Merge coloured parts into one draw call. Source geos are shared, never freed. */
export function batch(parts: Part[]): THREE.Mesh | null {
  if (!parts.length) return null;
  const list = parts.map((p) => {
    const g = paint(p.g.clone(), p.c);
    g.applyMatrix4(p.m);
    return g;
  });
  const merged = mergeGeometries(list, false)!;
  list.forEach((g) => g.dispose());
  const mesh = new THREE.Mesh(merged, clayMat());
  mesh.castShadow = true; mesh.receiveShadow = true;
  return mesh;
}

// ---------- villagers ----------
const COATS = ['#c9442f', '#2a7fd8', '#3d7a57', '#e8a13a', '#7a4fa3', '#d85a8a', '#2f8a7a', '#e8742a'];
const HATS = ['#0b3d91', '#f2b134', '#3d7a57', '#c8443a', '#fbf4e4', '#23395d'];
const SKINS = ['#f3e6cf', '#e8b48a', '#c98a5e', '#8a5a3a', '#f0d0d0', '#bfe0d0'];
const BASES = ['fisher', 'kid', 'grandma', 'sailor'] as const;

export function lookFor(i: number): Look {
  return {
    base: BASES[i % BASES.length]!,
    coat: COATS[i % COATS.length]!,
    hat: HATS[(i * 3 + 1) % HATS.length]!,
    skin: SKINS[(i * 2 + 1) % SKINS.length]!,
  };
}

export interface Villager { rig: CharacterRig; home: THREE.Vector3; ry: number; phase: number }
/** Place villagers in a ring/arc facing the centre; caller animates them. */
export function villagers(ctx: SceneCtx, junk: { dispose(): void }[], n: number, o?: { r?: number; arc?: number; faceOut?: boolean; a0?: number }): Villager[] {
  const out: Villager[] = [];
  const r = o?.r ?? 6, arc = o?.arc ?? Math.PI * 2, a0 = o?.a0 ?? 0.4;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * arc + a0;
    const x = Math.cos(a) * r, z = Math.sin(a) * r * 0.8;
    const rig = ctx.makeCharacter(lookFor(Math.floor(i + (o?.r ?? 0))));
    rig.root.position.set(x, ctx.heightAt(x, z), z);
    const ry = o?.faceOut ? Math.atan2(x, z) : Math.atan2(-x, -z);
    rig.root.rotation.y = ry;
    ctx.root.add(rig.root);
    junk.push(rig);
    out.push({ rig, home: rig.root.position.clone(), ry, phase: i * 1.7 });
  }
  return out;
}

export function idleCrowd(v: Villager[], t: number, dt: number, dance = false): void {
  for (const c of v) {
    c.rig.update(t + c.phase, dt, 0);
    c.rig.root.position.y = c.home.y + (dance ? Math.abs(Math.sin(t * 4 + c.phase)) * 0.12 : Math.sin(t * 1.6 + c.phase) * 0.02);
    if (dance) c.rig.root.rotation.y = c.ry + Math.sin(t * 2 + c.phase) * 0.4;
  }
}


// ---------- props (batched, 1 draw call per builder call) ----------
export function gumTree(parts: Part[], x: number, z: number, h: number, y = 0): void {
  const bark = '#e8d8c0', leaf = '#5a7a52', leafD = '#3f5a3a';
  parts.push({ g: cyl('cy8', 8), c: bark, m: M4(x, y + h / 2, z, { s: [0.35, h, 0.35] }) });
  parts.push({ g: cyl('cy8', 8), c: bark, m: M4(x + h * 0.12, y + h * 0.72, z, { rz: -0.5, s: [0.18, h * 0.4, 0.18] }) });
  const n = 5;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, rr = h * 0.22;
    parts.push({
      g: sphere('sp8', 8, 6), c: i % 2 ? leaf : leafD,
      m: M4(x + Math.cos(a) * rr, y + h * (0.95 + (i % 3) * 0.08), z + Math.sin(a) * rr, { s: h * 0.16 }),
    });
  }
}

export function grassTree(parts: Part[], x: number, z: number, s: number, y = 0): void {
  parts.push({ g: cyl('cy8', 8), c: '#4a3a28', m: M4(x, y + 0.4 * s, z, { s: [0.22 * s, 0.8 * s, 0.22 * s] }) });
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    parts.push({
      g: cone('cn6', 6), c: i % 2 ? '#5a7a3a' : '#7a9a4a',
      m: M4(x + Math.cos(a) * 0.5 * s, y + (1.4 + (i % 3) * 0.2) * s, z + Math.sin(a) * 0.5 * s, { rx: Math.cos(a) * 0.9, rz: -Math.sin(a) * 0.9, s: [0.09 * s, 1.3 * s, 0.09 * s] }),
    });
  }
  parts.push({ g: cyl('cy8', 8), c: '#8a6a3a', m: M4(x, y + 1.6 * s, z, { s: [0.03 * s, 1.6 * s, 0.03 * s] }) });
}

export function spinifex(parts: Part[], x: number, z: number, s: number, c: string, y = 0): void {
  parts.push({ g: sphere('sp8', 8, 6), c, m: M4(x, y + 0.18 * s, z, { s: [0.55 * s, 0.32 * s, 0.55 * s] }) });
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + x;
    parts.push({ g: cone('cn6', 6), c, m: M4(x + Math.cos(a) * 0.3 * s, y + 0.4 * s, z + Math.sin(a) * 0.3 * s, { s: [0.05 * s, 0.3 * s, 0.05 * s] }) });
  }
}

/** Red-and-yellow surf lifesaver flag pair. Returns the waving flag meshes. */
export function flagPair(parts: Part[], flags: THREE.Mesh[], junk: { dispose(): void }[], x: number, z: number, y = 0): void {
  parts.push({ g: cyl('cy8', 8), c: '#e8e0cc', m: M4(x - 1.2, y + 1.5, z, { s: [0.07, 3, 0.07] }) });
  parts.push({ g: cyl('cy8', 8), c: '#e8e0cc', m: M4(x + 1.2, y + 1.5, z, { s: [0.07, 3, 0.07] }) });
  const mk = (fx: number, color: string): void => {
    const g = new THREE.PlaneGeometry(0.9, 0.55, 4, 1);
    const mat = new THREE.MeshStandardMaterial({ color, side: THREE.DoubleSide, roughness: 0.85 });
    junk.push(mat);
    const mesh = new THREE.Mesh(g, mat);
    junk.push(g);
    mesh.position.set(fx, y + 2.65, z);
    mesh.castShadow = true;
    flags.push(mesh);
  };
  mk(x - 0.7, '#cc142b'); mk(x + 0.7, '#f2c230');
}

/** Backyard barbecue kettle with snags. */
export function bbq(parts: Part[], x: number, z: number, ry: number, y = 0): void {
  const m = M4(x, y, z, { ry });
  const put = (g: THREE.BufferGeometry, c: string, local: THREE.Matrix4): void => {
    parts.push({ g, c, m: m.clone().multiply(local) });
  };
  put(sphere('sp12', 14, 10), '#3a3a3f', M4(0, 0.85, 0, { s: [0.55, 0.4, 0.55] }));
  put(cyl('cy8', 8), '#2c2c30', M4(0, 0.35, 0, { s: [0.08, 0.7, 0.08] }));
  put(cyl('cy8', 8), '#55555a', M4(0, 1.06, 0, { s: [0.5, 0.04, 0.5] }));
  for (let i = 0; i < 5; i++) put(cyl('cy8', 8), '#a8512f', M4(-0.3 + i * 0.15, 1.1, (i % 2) * 0.14 - 0.07, { rx: Math.PI / 2, s: [0.05, 0.28, 0.05] }));
  put(sphere('sp8', 8, 6), '#e8e0cc', M4(0.3, 0.5, 0.2, { s: 0.3 }));
}

/** Cricket set: three stumps, bat leaning, ball. Ball position animated by caller. */
export function cricket(parts: Part[], balls: THREE.Mesh[], junk: { dispose(): void }[], x: number, z: number, ry: number, y = 0): void {
  const m = M4(x, y, z, { ry });
  for (const dx of [-0.18, 0, 0.18]) {
    parts.push({ g: cyl('cy8', 8), c: '#e8d8b0', m: m.clone().multiply(M4(dx, 0.45, 0, { s: [0.035, 0.9, 0.035] })) });
  }
  parts.push({ g: box('bx'), c: '#8b5a34', m: m.clone().multiply(M4(1.2, 0.45, 0.4, { ry: 0.4, rz: 0.25, s: [0.14, 0.9, 0.08] })) });
  const bg = sphere('ball', 10, 8);
  const bm = new THREE.MeshStandardMaterial({ color: '#c8443a', roughness: 0.7 });
  junk.push(bm);
  const ball = new THREE.Mesh(bg, bm);
  ball.scale.setScalar(0.09);
  ball.castShadow = true;
  balls.push(ball);
}

/** Meat pie stand: counter, awning, pie stack. */
export function pieStand(parts: Part[], x: number, z: number, ry: number, y = 0): void {
  const m = M4(x, y, z, { ry });
  const put = (g: THREE.BufferGeometry, c: string, local: THREE.Matrix4): void => {
    parts.push({ g, c, m: m.clone().multiply(local) });
  };
  put(box('bx'), '#8b5a34', M4(0, 0.55, 0, { s: [2.4, 1.1, 1.1] }));
  put(box('bx'), '#fbf4e4', M4(0, 1.12, 0, { s: [2.5, 0.08, 1.2] }));
  for (const dx of [-1.1, 1.1]) for (const dz of [-0.5, 0.5]) put(cyl('cy8', 8), '#6b4a30', M4(dx, 1.9, dz, { s: [0.05, 1.6, 0.05] }));
  put(box('bx'), '#cc142b', M4(0, 2.75, 0, { rx: 0.12, s: [2.7, 0.08, 1.5] }));
  put(box('bx'), '#fbf4e4', M4(0, 2.68, 0.1, { rx: 0.12, s: [2.7, 0.02, 0.3] }));
  for (let i = 0; i < 4; i++) put(cyl('cy8', 8), '#c99a5e', M4(-0.6 + (i % 2) * 0.35, 1.25 + Math.floor(i / 2) * 0.12, 0.1, { s: [0.16, 0.12, 0.16] }));
}

/** Market stall with striped awning and produce piles. */
export function marketStall(parts: Part[], x: number, z: number, ry: number, awning: string, y = 0): void {
  const m = M4(x, y, z, { ry });
  const put = (g: THREE.BufferGeometry, c: string, local: THREE.Matrix4): void => {
    parts.push({ g, c, m: m.clone().multiply(local) });
  };
  put(box('bx'), '#7a5a3a', M4(0, 0.5, 0, { s: [2.6, 1.0, 1.2] }));
  for (const dx of [-1.2, 1.2]) for (const dz of [-0.5, 0.5]) put(cyl('cy8', 8), '#5a3a24', M4(dx, 1.6, dz, { s: [0.06, 1.4, 0.06] }));
  for (let i = 0; i < 5; i++) put(box('bx'), i % 2 ? awning : '#fbf4e4', M4(-1.08 + i * 0.54, 2.35, 0, { rx: 0.15, s: [0.56, 0.06, 1.5] }));
  const fruit = ['#e8742a', '#c8443a', '#f2b134', '#7cc243'];
  for (let i = 0; i < 8; i++) {
    put(sphere('sp8', 8, 6), fruit[i % fruit.length]!, M4(-0.9 + (i % 4) * 0.6, 1.12 + Math.floor(i / 4) * 0.2, (i % 2) * 0.3 - 0.15, { s: 0.14 }));
  }
}

/** Paper lantern string between two poles. Returns lantern meshes for glow pulse. */
export function lanterns(parts: Part[], glow: THREE.Mesh[], junk: { dispose(): void }[], x0: number, z0: number, x1: number, z1: number, y = 0, n = 5): void {
  parts.push({ g: cyl('cy8', 8), c: '#5a3a24', m: M4(x0, y + 1.6, z0, { s: [0.08, 3.2, 0.08] }) });
  parts.push({ g: cyl('cy8', 8), c: '#5a3a24', m: M4(x1, y + 1.6, z1, { s: [0.08, 3.2, 0.08] }) });
  const cols = ['#f2b134', '#c8443a', '#f2e394', '#e8742a'];
  for (let i = 0; i < n; i++) {
    const k = (i + 1) / (n + 1);
    const lx = x0 + (x1 - x0) * k, lz = z0 + (z1 - z0) * k;
    const ly = y + 3.1 - Math.sin(k * Math.PI) * 0.4;
    const g = sphere('lant', 10, 8);
    const mat = new THREE.MeshStandardMaterial({ color: cols[i % cols.length]!, roughness: 0.6, emissive: cols[i % cols.length]!, emissiveIntensity: 0.35 });
    junk.push(mat);
    const mesh = new THREE.Mesh(g, mat);
    mesh.scale.set(0.28, 0.34, 0.28);
    mesh.position.set(lx, ly, lz);
    glow.push(mesh);
  }
}

/** Fairy-light bulbs as ONE InstancedMesh; the sagging wire goes into parts (same batch). */
export function bulbString(junk: { dispose(): void }[], parts: Part[], x0: number, z0: number, x1: number, z1: number, y = 3, n = 11): THREE.InstancedMesh {
  const g = new THREE.SphereGeometry(0.07, 8, 6);
  junk.push(g);
  const mat = new THREE.MeshBasicMaterial({ toneMapped: false });
  junk.push(mat);
  const mesh = new THREE.InstancedMesh(g, mat, n);
  const m = new THREE.Matrix4();
  const c = new THREE.Color();
  const cols = ['#ffe9a8', '#ffd0d0', '#d0e8ff'];
  const px = [], py = [], pz = [];
  for (let i = 0; i < n; i++) {
    const k = i / (n - 1);
    px.push(x0 + (x1 - x0) * k); py.push(y - Math.sin(k * Math.PI) * 0.5); pz.push(z0 + (z1 - z0) * k);
    m.makeTranslation(px[i]!, py[i]!, pz[i]!);
    mesh.setMatrixAt(i, m);
    mesh.setColorAt(i, c.set(cols[i % cols.length]!));
  }
  for (let i = 0; i + 1 < n; i++) {
    const dx = px[i + 1]! - px[i]!, dy = py[i + 1]! - py[i]!, dz = pz[i + 1]! - pz[i]!;
    const len = Math.sqrt(dx * dx + dy * dy + dz * dz);
    const yaw = Math.atan2(dx, dz), pitch = Math.asin(dy / len);
    parts.push({
      g: box('bx'), c: '#4a3a28',
      m: M4((px[i]! + px[i + 1]!) / 2, (py[i]! + py[i + 1]!) / 2, (pz[i]! + pz[i + 1]!) / 2,
        { ry: yaw, rx: -pitch, s: [0.035, 0.035, len + 0.04] }),
    });
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.frustumCulled = false;
  return mesh;
}

/** Butterfly cloud as ONE InstancedMesh; flutters along lissajous paths. */
export function butterflyCloud(junk: { dispose(): void }[], n: number, cx: number, cy: number, cz: number, spread: number): { update(t: number): void } {
  const g = new THREE.PlaneGeometry(0.24, 0.18);
  junk.push(g);
  const mat = new THREE.MeshBasicMaterial({ color: '#f2b134', side: THREE.DoubleSide, transparent: true, opacity: 0.95 });
  junk.push(mat);
  const mesh = new THREE.InstancedMesh(g, mat, n);
  mesh.frustumCulled = false;
  junk.push(mesh);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), s = new THREE.Vector3();
  return {
    update(t: number) {
      for (let i = 0; i < n; i++) {
        v.set(
          cx + Math.sin(t * 0.7 + i * 2.1) * spread,
          cy + Math.sin(t * 1.3 + i * 1.7) * 0.9,
          cz + Math.cos(t * 0.5 + i) * spread * 0.6,
        );
        e.set(0, Math.sin(t * 9 + i * 2) * 0.9, 0);
        q.setFromEuler(e);
        const w = 0.6 + Math.abs(Math.sin(t * 9 + i)) * 0.6; // wingbeat as width pulse
        s.set(w, 1, 1);
        m.compose(v, q, s);
        mesh.setMatrixAt(i, m);
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

/** Perch post for a kookaburra: pole plus a crossbar to sit on. */
export function perch(parts: Part[], x: number, z: number, h: number, y = 0): void {
  parts.push({ g: cyl('cy8', 8), c: '#6b4a30', m: M4(x, y + h / 2, z, { s: [0.09, h, 0.09] }) });
  parts.push({ g: cyl('cy8', 8), c: '#6b4a30', m: M4(x, y + h, z, { rx: Math.PI / 2, s: [0.06, 1.0, 0.06] }) });
}

/** Foam lip where the sea meets the sand. */
export function foam(junk: { dispose(): void }[], w: number, x: number, z: number, y = 0.06): THREE.Mesh {
  const g = new THREE.PlaneGeometry(w, 0.7);
  g.rotateX(-Math.PI / 2);
  junk.push(g);
  const mat = new THREE.MeshStandardMaterial({ color: '#f4fbff', roughness: 0.6, transparent: true, opacity: 0.85 });
  junk.push(mat);
  const m = new THREE.Mesh(g, mat);
  m.position.set(x, y, z);
  m.receiveShadow = true;
  return m;
}

/** Surfboard stuck upright in the sand. */
export function surfboard(parts: Part[], x: number, z: number, ry: number, color: string, y = 0): void {
  parts.push({ g: sphere('sp12', 14, 10), c: color, m: M4(x, y + 0.9, z, { ry, s: [0.28, 1.0, 0.09] }) });
  parts.push({ g: box('bx'), c: '#fbf4e4', m: M4(x, y + 0.9, z + 0.02, { ry, s: [0.08, 1.6, 0.02] }) });
}

/** Esky cooler box. */
export function esky(parts: Part[], x: number, z: number, ry: number, y = 0): void {
  parts.push({ g: box('bx'), c: '#2a7fd8', m: M4(x, y + 0.3, z, { ry, s: [0.9, 0.6, 0.55] }) });
  parts.push({ g: box('bx'), c: '#fbf4e4', m: M4(x, y + 0.62, z, { ry, s: [0.94, 0.1, 0.59] }) });
}

/** Sandstone block: harbour wall, cliff shelf, gallery wall. */
export function sandstone(parts: Part[], x: number, y: number, z: number, sx: number, sy: number, sz: number, c = '#d8c090'): void {
  parts.push({ g: box('bx'), c, m: M4(x, y, z, { s: [sx, sy, sz] }) });
}

/** Dot-painted gallery panel: respectful generic dot rings on dark rock. */
export function galleryPanel(junk: { dispose(): void }[], x: number, y: number, z: number, ry: number, w: number, h: number): THREE.Mesh {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 160;
  const g2 = c.getContext('2d')!;
  g2.fillStyle = '#5a3a26';
  g2.fillRect(0, 0, 256, 160);
  const cols = ['#f2e394', '#e8742a', '#fbf4e4', '#c8443a'];
  for (let r = 0; r < 4; r++) {
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + r * 0.4;
      const rr = 14 + r * 13;
      g2.fillStyle = cols[(i + r) % cols.length]!;
      g2.beginPath();
      g2.arc(64 + Math.cos(a) * rr, 80 + Math.sin(a) * rr * 0.7, 4, 0, Math.PI * 2);
      g2.fill();
      g2.fillStyle = cols[(i + r + 2) % cols.length]!;
      g2.beginPath();
      g2.arc(192 + Math.cos(a) * rr * 0.7, 80 + Math.sin(a) * rr * 0.7, 4, 0, Math.PI * 2);
      g2.fill();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  junk.push(tex);
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95 });
  junk.push(mat);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  junk.push(mesh.geometry);
  mesh.position.set(x, y, z);
  mesh.rotation.y = ry;
  return mesh;
}

// ---------- shots ----------
export function crane(p0: THREE.Vector3, p1: THREE.Vector3, l0: THREE.Vector3, l1: THREE.Vector3, from: number, to: number, fov = 42): Shot {
  return { from, to, cam: (t: number) => ({ pos: lerpV(p0, p1, (t - from) / (to - from)), look: lerpV(l0, l1, (t - from) / (to - from)), fov }) };
}
export function pushIn(p0: THREE.Vector3, p1: THREE.Vector3, look: THREE.Vector3, from: number, to: number, fov = 40): Shot {
  return { from, to, cam: (t: number) => ({ pos: lerpV(p0, p1, (t - from) / (to - from)), look, fov }) };
}
export function orbit(cx: number, cy: number, cz: number, r: number, a0: number, a1: number, h: number, from: number, to: number): Shot {
  return {
    from, to, cam: (t: number) => {
      const a = a0 + (a1 - a0) * ez((t - from) / (to - from));
      return { pos: P(cx + Math.cos(a) * r, h, cz + Math.sin(a) * r), look: P(cx, cy, cz), fov: 42 };
    },
  };
}
export function lowAngle(pos: THREE.Vector3, l0: THREE.Vector3, l1: THREE.Vector3, from: number, to: number): Shot {
  return { from, to, cam: (t: number) => ({ pos, look: lerpV(l0, l1, (t - from) / (to - from)), fov: 50 }) };
}

// ---------- scene shell ----------
export interface Built { update(t: number, dt: number): void; say?: () => void }
export function scene(ctx: SceneCtx, duration: number, shots: Shot[], setup: (junk: { dispose(): void }[]) => Built): StagedScene {
  const junk: { dispose(): void }[] = [];
  const b = setup(junk);
  let said = false;
  return {
    duration, shots,
    start() { if (!said) { said = true; b.say?.(); } },
    update(t: number, dt: number) { b.update(t, dt); },
    dispose() { for (const j of junk) { try { j.dispose(); } catch { /* gone */ } } },
  };
}
