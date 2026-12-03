// Shared clay kit for moments vignettes: cached materials + unit geometries so
// every moment stays within budget (shared = never disposed by a moment).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { CharacterRig } from '../../contract.ts';
import type { Look } from '../../shared/protocol.ts';

/** Builds one clay villager rig. Passed into every cue so moments stay decoupled. */
export type Maker = (look: Look) => CharacterRig;
/** Per-play context for cues: the journey passes the country's local phrase. */
export interface CueCtx { phrase?: string }
/** A cue builder: villagers via mk, local phrase via cx. */
export type CueFn<T> = (mk: Maker, cx: CueCtx) => T;

export const C = {
  ink: 0x17212b, paper: 0xfbf4e4, marigold: 0xf2a33a, indigo: 0x23395d,
  leaf: 0x3d7a57, kumkum: 0xc8443a, white: 0xf7f7f2, black: 0x2b2620,
  sand: 0xf0d9a6, rock: 0x8a6a55, wood: 0x8b5a34, gold: 0xf2b134,
  sky: 0x6fb8ff, sea: 0x1673c9, foam: 0xf4fbff, grass: 0x7cc243,
} as const;

// ---------- cached clay materials (bump only; big noise map lives in characters) ----------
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
// One shared vertex-coloured clay material for merged multi-colour parts.
let vmat: THREE.MeshStandardMaterial | null = null;
export function vclay(): THREE.MeshStandardMaterial {
  if (!vmat) vmat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0 });
  return vmat;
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
  torus: () => reg('torus', () => new THREE.TorusGeometry(1, 0.12, 8, 24)),
  ring: () => reg('ring', () => new THREE.RingGeometry(0.8, 1, 40)),
  disc: () => reg('disc', () => new THREE.CircleGeometry(1, 28)),
  plane: () => reg('plane', () => new THREE.PlaneGeometry(1, 1)),
  // limb hanging down from a top pivot: extends 1 unit in -Y, radius ~0.32
  limb: () => reg('limb', () => {
    const g = new THREE.CapsuleGeometry(0.32, 1, 3, 8);
    g.translate(0, -0.66, 0);
    return g;
  }),
  // bird wing extending +X from a root pivot
  wing: () => reg('wing', () => {
    const g = new THREE.SphereGeometry(1, 10, 6);
    g.scale(1, 0.16, 0.55);
    g.translate(1, 0, 0);
    return g;
  }),
};

/** Fresh emissive clay for flames, lamps, suns: per-moment, caller disposes it. */
export function glow(color: number, ei = 1.2): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0, emissive: color, emissiveIntensity: ei });
}

/** Mesh from cached geo + cached clay. Scale/position via args. 1 draw call. */
export function M(
  geo: THREE.BufferGeometry, color: number, sx = 1, sy = 1, sz = 1,
  x = 0, y = 0, z = 0, emissive = 0, ei = 0,
): THREE.Mesh {
  const m = new THREE.Mesh(geo, clay(color, emissive, ei));
  m.scale.set(sx, sy, sz);
  m.position.set(x, y, z);
  return m;
}

/** Single merged mesh from coloured parts (static relative to each other). 1 draw call. */
export function merged(key: string, parts: Array<{ c: number; g: THREE.BufferGeometry; m: THREE.Matrix4 }>): THREE.Mesh {
  let g = geos.get(key);
  if (!g) {
    const list = parts.map((p) => {
      const gg = p.g.clone().applyMatrix4(p.m);
      const n = gg.attributes.position.count;
      const arr = new Float32Array(n * 3);
      const col = new THREE.Color(p.c);
      for (let i = 0; i < n; i++) { arr[i * 3] = col.r; arr[i * 3 + 1] = col.g; arr[i * 3 + 2] = col.b; }
      gg.setAttribute('color', new THREE.BufferAttribute(arr, 3));
      const idx = gg.index;
      const out = idx ? gg.toNonIndexed() : gg;
      if (out !== gg) gg.dispose();
      return out;
    });
    g = mergeGeometries(list, false)!;
    list.forEach((x) => x.dispose());
    geos.set(key, g);
  }
  return new THREE.Mesh(g, vclay());
}

export const mat4 = (
  x: number, y: number, z: number, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0,
): THREE.Matrix4 =>
  new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
    new THREE.Vector3(sx, sy, sz),
  );

/** Two eyes as one mesh. Faces +Z. */
export function eyes(spread: number, y: number, z: number, r: number): THREE.Mesh {
  const s = new THREE.SphereGeometry(1, 8, 6);
  return merged(`eyes${spread}${y}${z}${r}`, [
    { c: 0x2b2620, g: s, m: mat4(-spread, y, z, r, r, r) },
    { c: 0x2b2620, g: s, m: mat4(spread, y, z, r, r, r) },
  ]);
}

/** Beak cone pointing +Z. */
export function beak(color: number, r: number, len: number, x = 0, y = 0, z = 0): THREE.Mesh {
  const m = new THREE.Mesh(G.cone(), clay(color));
  m.rotation.x = Math.PI / 2;
  m.scale.set(r, len, r);
  m.position.set(x, y, z);
  return m;
}

// ---------- particles (1 draw call; geometry + material owned by the moment) ----------
export interface Puff {
  pts: THREE.Points;
  pos: Float32Array;
  vel: Float32Array;
  n: number;
  dispose(): void;
}
export function puff(n: number, color: number, size: number, opacity = 0.9): Puff {
  const pos = new Float32Array(n * 3);
  const vel = new Float32Array(n * 3);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mt = new THREE.PointsMaterial({
    color, size, transparent: true, opacity, depthWrite: false, sizeAttenuation: true,
  });
  const pts = new THREE.Points(g, mt);
  (pts as THREE.Points & { frustumCulled: boolean }).frustumCulled = false;
  return { pts, pos, vel, n, dispose() { g.dispose(); mt.dispose(); } };
}

export const rnd = (a: number, b: number): number => a + Math.random() * (b - a);
export const TAU = Math.PI * 2;

/** Shallow clay pond: disc + foam rim. 2 draws. */
export function pond(r: number, x = 0, z = 0, color = 0x2fc6d6): THREE.Group {
  const g = new THREE.Group();
  const d = M(G.disc(), color, r, r, 1, x, 0.06, z);
  d.rotation.x = -Math.PI / 2;
  const rim = M(G.ring(), C.foam, r * 1.02, r * 1.02, 1, x, 0.07, z);
  rim.rotation.x = -Math.PI / 2;
  g.add(d, rim);
  return g;
}
