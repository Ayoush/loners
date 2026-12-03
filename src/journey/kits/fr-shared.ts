// FR kit shared bits: cached clay materials, unit geometries, one-call merged
// props, particles, shot helpers. Caches live for the session (never disposed);
// per-scene disposables (textures, rigs, points) go in the trash list.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Shot } from '../kit-types.ts';

export const TAU = Math.PI * 2;
export const V3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

// ---------- cached clay materials ----------
const mats = new Map<string, THREE.MeshStandardMaterial>();
export function clay(color: number, emissive = 0, ei = 0): THREE.MeshStandardMaterial {
  const k = `${color}|${emissive}|${ei}`;
  let m = mats.get(k);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0 });
    if (emissive) { m.emissive = new THREE.Color(emissive); m.emissiveIntensity = ei || 1; }
    mats.set(k, m);
  }
  return m;
}
let vmat: THREE.MeshStandardMaterial | null = null;
export function vclay(): THREE.MeshStandardMaterial {
  if (!vmat) vmat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0 });
  return vmat;
}
/** Fresh emissive clay (flames, lamps, suns). Caller owns it: push to trash. */
export function glow(color: number, ei = 1.4): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0, emissive: color, emissiveIntensity: ei });
}

// ---------- cached unit geometries ----------
const geos = new Map<string, THREE.BufferGeometry>();
function reg(key: string, build: () => THREE.BufferGeometry): THREE.BufferGeometry {
  let g = geos.get(key);
  if (!g) { g = build(); geos.set(key, g); }
  return g;
}
export const G = {
  sph: () => reg('sph', () => new THREE.SphereGeometry(1, 18, 12)),
  low: () => reg('low', () => new THREE.SphereGeometry(1, 10, 8)),
  cone: () => reg('cone', () => new THREE.ConeGeometry(1, 1, 12)),
  box: () => reg('box', () => new THREE.BoxGeometry(1, 1, 1)),
  cyl: () => reg('cyl', () => new THREE.CylinderGeometry(1, 1, 1, 12)),
  torus: () => reg('torus', () => new THREE.TorusGeometry(1, 0.1, 8, 24)),
  disc: () => reg('disc', () => new THREE.CircleGeometry(1, 28)),
  ring: () => reg('ring', () => new THREE.RingGeometry(0.85, 1, 40)),
  // leg hanging from a hip pivot: extends 1 in -Y
  leg: () => reg('leg', () => {
    const g = new THREE.CapsuleGeometry(0.3, 1, 3, 8);
    g.translate(0, -0.65, 0);
    return g;
  }),
  // swan neck: arc in the XY plane, base at origin curling up to +Y
  neck: () => reg('neck', () => {
    const g = new THREE.TorusGeometry(0.5, 0.16, 8, 14, Math.PI * 0.75);
    g.rotateZ(Math.PI * 0.1);
    return g;
  }),
};

export const mat4 = (
  x: number, y: number, z: number, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0,
): THREE.Matrix4 =>
  new THREE.Matrix4().compose(
    V3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
    V3(sx, sy, sz),
  );

export interface Part { c: number; g: THREE.BufferGeometry; m: THREE.Matrix4 }

/** One merged vertex-coloured mesh from parts (cached by key). 1 draw call. */
export function merged(key: string, parts: Part[]): THREE.Mesh {
  let g = geos.get(key);
  if (!g) {
    const list = parts.map((p) => {
      const gg = p.g.clone().applyMatrix4(p.m);
      const n = gg.attributes.position.count;
      const arr = new Float32Array(n * 3);
      const col = new THREE.Color(p.c);
      for (let i = 0; i < n; i++) { arr[i * 3] = col.r; arr[i * 3 + 1] = col.g; arr[i * 3 + 2] = col.b; }
      gg.setAttribute('color', new THREE.BufferAttribute(arr, 3));
      const out = gg.index ? gg.toNonIndexed() : gg;
      if (out !== gg) gg.dispose();
      return out;
    });
    g = mergeGeometries(list, false)!;
    list.forEach((x) => x.dispose());
    geos.set(key, g);
  }
  const m = new THREE.Mesh(g, vclay());
  m.castShadow = true; m.receiveShadow = true;
  return m;
}

/** Mesh from cached geo + cached clay. 1 draw call. */
export function M(
  geo: THREE.BufferGeometry, color: number, sx = 1, sy = 1, sz = 1,
  x = 0, y = 0, z = 0, emissive = 0, ei = 0,
): THREE.Mesh {
  const m = new THREE.Mesh(geo, clay(color, emissive, ei));
  m.scale.set(sx, sy, sz);
  m.position.set(x, y, z);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}

/** Two dark eyes as one mesh, facing +Z. */
export function eyes(spread: number, y: number, z: number, r: number): THREE.Mesh {
  const s = G.low();
  return merged(`freyes${spread}|${y}|${z}|${r}`, [
    { c: 0x2b2620, g: s, m: mat4(-spread, y, z, r, r, r) },
    { c: 0x2b2620, g: s, m: mat4(spread, y, z, r, r, r) },
  ]);
}

/** Track per-scene disposables (textures, rigs, points, fresh materials). */
export type Trash = Array<{ dispose(): void }>;
export function track<T extends { dispose(): void }>(trash: Trash, o: T): T {
  trash.push(o);
  return o;
}

// ---------- particles: 1 draw call ----------
export interface Puff {
  pts: THREE.Points;
  pos: Float32Array;
  vel: Float32Array;
  n: number;
}
export function puff(trash: Trash, n: number, color: number, size: number, opacity = 0.9): Puff {
  const pos = new Float32Array(n * 3);
  const vel = new Float32Array(n * 3);
  const g = track(trash, new THREE.BufferGeometry());
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mt = track(trash, new THREE.PointsMaterial({
    color, size, transparent: true, opacity, depthWrite: false, sizeAttenuation: true,
  }));
  const pts = new THREE.Points(g, mt);
  pts.frustumCulled = false;
  return { pts, pos, vel, n };
}

// ---------- shots ----------
type P = [number, number, number];
/** Fixed camera for [from,to). */
export function still(from: number, to: number, p: P, l: P, fov?: number): Shot {
  return {
    from, to,
    cam: () => ({ pos: V3(...p), look: V3(...l), fov }),
  };
}
/** Smooth glide from p0/l0 to p1/l1 over [from,to). */
export function glide(from: number, to: number, p0: P, p1: P, l0: P, l1: P, fov?: number): Shot {
  const a = V3(...p0), b = V3(...p1), c = V3(...l0), d = V3(...l1);
  return {
    from, to,
    cam: (t) => {
      const k = THREE.MathUtils.smoothstep((t - from) / Math.max(0.001, to - from), 0, 1);
      return { pos: a.clone().lerp(b, k), look: c.clone().lerp(d, k), fov };
    },
  };
}

export const rnd = (r: () => number, a: number, b: number): number => a + (b - a) * r();
export const clamp01 = (x: number): number => Math.max(0, Math.min(1, x));
export const smooth = (x: number): number => { const t = clamp01(x); return t * t * (3 - 2 * t); };

// ---------- villagers ----------
import type { SceneCtx, StagedScene } from '../kit-types.ts';
import type { CharacterRig } from '../../contract.ts';
import type { Look } from '../../shared/protocol.ts';

export interface Walker { rig: CharacterRig; speed: number }

/** Walk a rig toward a point; returns true on arrival. Updates the rig. */
export function walkTo(w: Walker, dt: number, x: number, z: number, faceYaw?: number): boolean {
  const p = w.rig.root.position;
  const dx = x - p.x, dz = z - p.z;
  const d = Math.hypot(dx, dz);
  const step = w.speed * dt;
  if (d <= Math.max(0.05, step)) {
    p.x = x; p.z = z;
    if (faceYaw !== undefined) w.rig.root.rotation.y = faceYaw;
    w.rig.update(0, dt, 0);
    return true;
  }
  p.x += (dx / d) * step;
  p.z += (dz / d) * step;
  w.rig.root.rotation.y = Math.atan2(dx, dz);
  w.rig.update(0, dt, w.speed);
  return false;
}

const COATS = ['#c9442f', '#2f6b4f', '#3a6ea5', '#e8a13c', '#7a4a8a', '#4a8a8a', '#d96a8a', '#8a5a3a'];
const HATS = ['#0b3d91', '#c8102e', '#f2a33a', '#2f6b4f', 'none', '#7a4a3a', 'none', '#23395d'];
const SKINS = ['#f3e6cf', '#e8c39a', '#c98d5e', '#8a5a3a', '#f7ead6', '#dba87e'];
const BASES = ['fisher', 'kid', 'grandma', 'sailor'] as const;

/** Varied plain-clothes looks (no country costumes): deterministic per index. */
export function villagerLook(i: number): Look {
  return {
    base: BASES[i % BASES.length]!,
    coat: COATS[i % COATS.length]!,
    hat: HATS[(i * 3 + 1) % HATS.length]!,
    skin: SKINS[i % SKINS.length]!,
  };
}

/** Place n villagers in an arc facing the road (+Z). */
export function lineUp(ctx: SceneCtx, n: number, opts?: { z?: number; spread?: number; y?: number }): Walker[] {
  const out: Walker[] = [];
  const spread = opts?.spread ?? Math.min(ctx.radius * 1.2, 12);
  for (let i = 0; i < n; i++) {
    const rig = ctx.makeCharacter(villagerLook(i + 3));
    const x = n === 1 ? 0 : -spread / 2 + (spread * i) / (n - 1);
    const z = (opts?.z ?? 0) + Math.sin((i / Math.max(1, n - 1)) * Math.PI) * -1.5;
    rig.root.position.set(x, opts?.y ?? ctx.heightAt(x, z), z);
    rig.root.rotation.y = (ctx.rng() - 0.5) * 0.5;
    ctx.root.add(rig.root);
    out.push({ rig, speed: 1.6 });
  }
  return out;
}

/** Face every walker toward a point. */
export function faceAll(ws: Walker[], x: number, z: number): void {
  for (const w of ws) {
    const p = w.rig.root.position;
    w.rig.root.rotation.y = Math.atan2(x - p.x, z - p.z);
  }
}

export interface Cue { at: number; run(): void; done?: boolean }
export function runCues(cues: Cue[], t: number): void {
  for (const c of cues) {
    if (!c.done && t >= c.at) { c.done = true; c.run(); }
  }
}

/** Wrap a setup closure into a StagedScene. */
export function makeScene(
  duration: number,
  shots: Shot[],
  setup: () => { start(): void; update(t: number, dt: number): void; dispose(): void },
): StagedScene {
  const inner = setup();
  return {
    duration,
    shots,
    start: () => inner.start(),
    update: (t: number, dt: number) => inner.update(t, dt),
    dispose: () => inner.dispose(),
  };
}
