// Shared helpers for the US journey kit: clay cache, merged-geometry animal
// baking, villager crowds, movie shots and one-draw-call sky confetti.
import * as THREE from 'three';
import { discGeo, shadeDisc } from '../props.ts';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { SceneCtx, Shot, StagedScene } from '../kit-types.ts';
import type { CharacterRig } from '../../contract.ts';
import type { Look } from '../../shared/protocol.ts';

const matCache = new Map<string, THREE.MeshStandardMaterial>();
// Shared clay for every static prop. Cached forever, never disposed.
export function clay(color: string): THREE.MeshStandardMaterial {
  let m = matCache.get(color);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0 });
    matCache.set(color, m);
  }
  return m;
}

let animalMat: THREE.MeshStandardMaterial | null = null;
// One vertex-coloured clay material for every baked animal body.
export function bakedMat(): THREE.MeshStandardMaterial {
  if (!animalMat) {
    animalMat = new THREE.MeshStandardMaterial({
      color: '#ffffff', roughness: 0.85, metalness: 0, vertexColors: true,
    });
  }
  return animalMat;
}

export interface Part {
  g: THREE.BufferGeometry;
  c: string;
  m?: THREE.Matrix4;
}

// Bake rounded primitives into one vertex-coloured mesh (one draw call).
export function bake(parts: Part[]): THREE.BufferGeometry {
  const geos = parts.map((p) => {
    const g = p.g.index ? p.g.toNonIndexed() : p.g;
    if (p.m) g.applyMatrix4(p.m);
    const col = new THREE.Color(p.c);
    const n = g.attributes.position.count;
    const arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const j = 1 + 0.04 * Math.sin(i * 12.9898);
      arr[i * 3] = col.r * j; arr[i * 3 + 1] = col.g * j; arr[i * 3 + 2] = col.b * j;
    }
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    return g;
  });
  const out = mergeGeometries(geos, false)!;
  geos.forEach((g) => g.dispose());
  return out;
}

export function M(
  x: number, y: number, z: number,
  sx = 1, sy = 1, sz = 1, ry = 0, rx = 0, rz = 0,
): THREE.Matrix4 {
  return new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
    new THREE.Vector3(sx, sy, sz),
  );
}

export const sph = (w = 14, h = 10): THREE.SphereGeometry => new THREE.SphereGeometry(1, w, h);

const smooth = (x: number): number => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

// A scene builder: owns geometries, rigs and per-frame actors.
export class Kit {
  geos: THREE.BufferGeometry[] = [];
  mats: THREE.Material[] = [];
  rigs: CharacterRig[] = [];
  actors: Array<(t: number, dt: number) => void> = [];
  onStart: Array<() => void> = [];
  points: THREE.Points[] = [];
  constructor(public ctx: SceneCtx) {}

  geo<T extends THREE.BufferGeometry>(g: T): T {
    this.geos.push(g);
    return g;
  }

  mat<T extends THREE.Material>(m: T): T {
    this.mats.push(m);
    return m;
  }

  add(o: THREE.Object3D): void {
    this.ctx.root.add(o);
  }

  mesh(g: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number): THREE.Mesh {
    const m = new THREE.Mesh(g, mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    this.add(m);
    return m;
  }

  // Soft ground disc so the clearing reads as a cared-for place.
  ground(r: number, c1: string, c2?: string): void {
    const g = this.geo(discGeo(r));
    shadeDisc(g);
    const m = new THREE.Mesh(g, this.mat(new THREE.MeshStandardMaterial({ color: c1, roughness: 0.95, metalness: 0, vertexColors: true })));
    m.position.y = 0.02;
    m.receiveShadow = true;
    this.add(m);
    if (c2) {
      const g2 = this.geo(discGeo(r * 0.55));
      shadeDisc(g2);
      const m2 = new THREE.Mesh(g2, this.mat(new THREE.MeshStandardMaterial({ color: c2, roughness: 0.95, metalness: 0, vertexColors: true })));
      m2.position.y = 0.04;
      m2.receiveShadow = true;
      this.add(m2);
    }
  }

  onUpdate(fn: (t: number, dt: number) => void): void {
    this.actors.push(fn);
  }

  atStart(fn: () => void): void {
    this.onStart.push(fn);
  }

  rig(x: number, z: number, ry: number, look: Look, manual = false): CharacterRig {
    const r = this.ctx.makeCharacter(look);
    const y = this.ctx.heightAt(x, z);
    r.root.position.set(x, y, z);
    r.root.rotation.y = ry;
    this.ctx.root.add(r.root);
    this.rigs.push(r);
    if (!manual) {
      this.onUpdate((t, dt) => {
        try { r.update(t, dt, 0); } catch { /* decorative */ }
      });
    }
    return r;
  }

  // Walk a rig toward a target; idle-dances on arrival. Call each frame.
  walk(r: CharacterRig, t: number, dt: number, x: number, z: number, speed = 1.6): boolean {
    const p = r.root.position;
    const dx = x - p.x, dz = z - p.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.15) {
      try { r.update(t, dt, 0); } catch { /* decorative */ }
      return true;
    }
    const step = Math.min(d, speed * dt);
    p.x += (dx / d) * step;
    p.z += (dz / d) * step;
    p.y = this.ctx.heightAt(p.x, p.z);
    r.root.rotation.y = Math.atan2(dx, dz);
    try { r.update(t, dt, speed); } catch { /* decorative */ }
    return false;
  }

  build(duration: number, shots: Shot[]): StagedScene {
    const ctx = this.ctx;
    return {
      duration,
      shots,
      start: () => {
        for (const f of this.onStart) {
          try { f(); } catch { /* decorative */ }
        }
      },
      update: (t: number, dt: number) => {
        for (const f of this.actors) f(t, dt);
        void ctx;
      },
      dispose: () => {
        for (const r of this.rigs) {
          try {
            ctx.root.remove(r.root);
            r.dispose();
          } catch { /* ignore */ }
        }
        this.rigs = [];
        for (const p of this.points) {
          ctx.root.remove(p);
          p.geometry.dispose();
          (p.material as THREE.Material).dispose();
        }
        this.points = [];
        for (const c of [...ctx.root.children]) ctx.root.remove(c);
        for (const g of this.geos) g.dispose();
        this.geos = [];
        for (const m of this.mats) m.dispose();
        this.mats = [];
      },
    };
  }
}

const COATS = ['#c9442f', '#23395d', '#3d7a57', '#e8a33d', '#7a4a8a', '#2f7d8a', '#b3402e', '#4a5a6a'];
const SKINS = ['#f3e6cf', '#e8b98a', '#c98a5a', '#8a5a3a'];
const HATS = ['#0b3d91', '#c8443a', '#3d7a57', '#f2a33a', '#fbf4e4', '#23395d'];
const BASES = ['fisher', 'kid', 'grandma', 'sailor'] as const;

// A varied villager look from the seeded rng (wooden-toy travellers).
export function look(i: number, rng: () => number): Look {
  const base = BASES[Math.floor(rng() * BASES.length)] ?? 'fisher';
  return {
    base,
    coat: COATS[(i * 3 + Math.floor(rng() * COATS.length)) % COATS.length]!,
    hat: HATS[(i * 5 + Math.floor(rng() * HATS.length)) % HATS.length]!,
    skin: SKINS[Math.floor(rng() * SKINS.length)]!,
  };
}

// One movie shot: ease from pose A to pose B between from/to seconds.
export function shot(
  from: number, to: number,
  p: [number, number, number], l: [number, number, number],
  p2?: [number, number, number], l2?: [number, number, number], fov?: number,
): Shot {
  const a = new THREE.Vector3(...p), b = new THREE.Vector3(...(p2 ?? p));
  const c = new THREE.Vector3(...l), d = new THREE.Vector3(...(l2 ?? l));
  return {
    from, to,
    cam(t: number) {
      const k = smooth((t - from) / Math.max(0.001, to - from));
      return {
        pos: new THREE.Vector3(lerp(a.x, b.x, k), lerp(a.y, b.y, k), lerp(a.z, b.z, k)),
        look: new THREE.Vector3(lerp(c.x, d.x, k), lerp(c.y, d.y, k), lerp(c.z, d.z, k)),
        ...(fov !== undefined ? { fov } : {}),
      };
    },
  };
}

// One Points cloud of glowing bits (embers, sparks, stars, spray): 1 call.
export function motes(
  k: Kit, count: number, color: string, size: number, area: number, height: number,
  swirl = 1,
): { pts: THREE.Points; seed: number[] } {
  const g = k.geo(new THREE.BufferGeometry());
  const pos = new Float32Array(count * 3);
  const seed: number[] = [];
  const r = k.ctx.rng;
  for (let i = 0; i < count; i++) {
    pos[i * 3] = (r() - 0.5) * area;
    pos[i * 3 + 1] = r() * height;
    pos[i * 3 + 2] = (r() - 0.5) * area;
    seed.push(r() * 10);
  }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const m = new THREE.PointsMaterial({
    color, size, transparent: true, opacity: 0.9,
    depthWrite: false, sizeAttenuation: true,
  });
  const pts = new THREE.Points(g, m);
  pts.frustumCulled = false;
  k.add(pts);
  k.points.push(pts);
  k.onUpdate((t) => {
    const p = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < count; i++) {
      const s = seed[i]!;
      p.setY(i, ((s + t * swirl * (0.4 + (i % 5) * 0.15)) % Math.max(0.5, height)));
      p.setX(i, p.getX(i) + Math.sin(t * 1.3 + s) * 0.004);
    }
    p.needsUpdate = true;
  });
  return { pts, seed };
}

// Long table with benches, baked to one mesh: the potluck workhorse (1 call).
export function table(k: Kit, x: number, z: number, ry: number, len = 6, cloth = '#fbf4e4'): THREE.Group {
  const g = new THREE.Group();
  const y = k.ctx.heightAt(x, z);
  const mesh = new THREE.Mesh(k.geo(bake([
    { g: new THREE.BoxGeometry(1, 1, 1), c: '#8b5a34', m: M(0, 0.95, 0, len, 0.14, 1.4) },
    { g: new THREE.BoxGeometry(1, 1, 1), c: cloth, m: M(0, 0.72, 0, len * 0.96, 0.5, 1.44) },
    { g: new THREE.BoxGeometry(1, 1, 1), c: '#6b4a30', m: M(0, 0.5, 1.15, len * 0.9, 0.12, 0.4) },
    { g: new THREE.BoxGeometry(1, 1, 1), c: '#6b4a30', m: M(0, 0.5, -1.15, len * 0.9, 0.12, 0.4) },
  ])), bakedMat());
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  g.add(mesh);
  g.position.set(x, y, z);
  g.rotation.y = ry;
  k.add(g);
  return g;
}

// Triangle bunting between two poles, baked to one mesh (1 call).
export function bunting(k: Kit, x0: number, z0: number, x1: number, z1: number, h = 3): void {
  const y0 = k.ctx.heightAt(x0, z0), y1 = k.ctx.heightAt(x1, z1);
  const parts: Part[] = [
    { g: new THREE.CylinderGeometry(1, 1, 1, 7), c: '#6b4a30', m: M(x0, y0 + h / 2, z0, 0.07, h, 0.09) },
    { g: new THREE.CylinderGeometry(1, 1, 1, 7), c: '#6b4a30', m: M(x1, y1 + h / 2, z1, 0.07, h, 0.09) },
  ];
  const cols = ['#c8443a', '#f2a33a', '#23395d', '#3d7a57', '#fbf4e4'];
  const n = 9;
  for (let i = 1; i < n; i++) {
    const f = i / n;
    const px = lerp(x0, x1, f), pz = lerp(z0, z1, f);
    const py = lerp(y0 + h, y1 + h, f) - Math.sin(f * Math.PI) * 0.5;
    parts.push({
      g: new THREE.ConeGeometry(1, 1, 4), c: cols[i % cols.length]!,
      m: M(px, py - 0.15, pz, 0.16, 0.34, 0.16, Math.PI, Math.PI / 4),
    });
  }
  const mesh = new THREE.Mesh(k.geo(bake(parts)), bakedMat());
  mesh.castShadow = true;
  k.add(mesh);
}

// Small food bowls and dishes scattered on a table top (1 call, baked).
export function dishes(k: Kit, parent: THREE.Group, len: number, rng: () => number): void {
  const parts: Part[] = [];
  const cols = ['#e8a33d', '#c8443a', '#f2e3b3', '#3d7a57', '#d9663b'];
  const n = Math.floor(len * 1.6);
  for (let i = 0; i < n; i++) {
    const px = (rng() - 0.5) * (len - 0.8), pz = (rng() - 0.5) * 0.9;
    parts.push({ g: sph(8, 6), c: cols[i % cols.length]!, m: M(px, 1.12, pz, 0.16, 0.1, 0.16) });
    if (i % 3 === 0) {
      parts.push({ g: sph(6, 5), c: '#fbf4e4', m: M(px, 1.2, pz, 0.09, 0.07, 0.09) });
    }
  }
  const mesh = new THREE.Mesh(k.geo(bake(parts)), bakedMat());
  mesh.castShadow = true;
  parent.add(mesh);
}
