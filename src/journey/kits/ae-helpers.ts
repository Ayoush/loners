// Shared staging helpers for the UAE journey kit (ae-*). Small merged-clay
// builders, villager casting, camera-shot helpers and looped effects.
// Shared caches (materials, character geometry) are never disposed.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { CharacterRig } from '../../contract.ts';
import type { Look } from '../../shared/protocol.ts';
import type { SceneCtx, Shot, StagedScene } from '../kit-types.ts';
import { discGeo, shadeDisc } from '../props.ts';

const matCache = new Map<string, THREE.MeshStandardMaterial>();
/** Clay material, cached by colour: shared across scenes, never disposed. */
export function clayMat(color: string, rough = 0.88, shaded = false): THREE.MeshStandardMaterial {
  const key = `${color}|${rough}|${shaded ? 'vc' : ''}`;
  let m = matCache.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0, vertexColors: shaded });
    matCache.set(key, m);
  }
  return m;
}

/** Collect coloured parts, merge into one vertex-colour clay mesh (1 draw call). */
export class Batch {
  private parts: THREE.BufferGeometry[] = [];
  add(geo: THREE.BufferGeometry, color: string, m?: THREE.Matrix4): this {
    // Non-indexed throughout: indexed and non-indexed parts must never mix.
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    if (m) g.applyMatrix4(m);
    const c = new THREE.Color(color);
    const n = g.attributes.position!.count;
    const arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    geo.dispose();
    this.parts.push(g);
    return this;
  }
  build(bag?: Baggage, shadow = true): THREE.Mesh {
    const g = mergeGeometries(this.parts, false)!;
    for (const p of this.parts) p.dispose();
    this.parts = [];
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0 });
    if (bag) bag.disposables.push(g, mat);
    const mesh = new THREE.Mesh(g, mat);
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    return mesh;
  }
}

/** Compose a transform. Scale is uniform unless told otherwise. */
export function M4(x: number, y: number, z: number, ry = 0, s = 1, rx = 0, rz = 0): THREE.Matrix4 {
  return new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
    new THREE.Vector3(s, s, s),
  );
}

export interface Baggage { disposables: { dispose(): void }[] }
export function track<T extends { dispose(): void }>(bag: Baggage, d: T): T {
  bag.disposables.push(d);
  return d;
}
/** A mesh owns no GPU state itself; track its geometry + material(s). */
export function trackMesh<T extends THREE.Mesh>(bag: Baggage, mesh: T): T {
  bag.disposables.push(mesh.geometry);
  const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
  for (const m of mats) bag.disposables.push(m);
  return mesh;
}
export function disposeBag(bag: Baggage): void {
  for (const d of bag.disposables) {
    try { d.dispose(); } catch { /* already gone */ }
  }
  bag.disposables = [];
}

const discGeos = new Map<number, THREE.BufferGeometry>();
/** Sand clearing the scene stands on (geometry cached per radius, never freed). */
export function groundDisc(ctx: SceneCtx, color = '#e3b96f'): THREE.Mesh {
  const r = ctx.radius + 7;
  let g = discGeos.get(r);
  if (!g) {
    g = discGeo(r);
    shadeDisc(g);
    discGeos.set(r, g);
  }
  const m = new THREE.Mesh(g, clayMat(color, 0.95, true));
  m.receiveShadow = true;
  ctx.root.add(m);
  return m;
}

export interface CastSpec { look: Look; x: number; z: number; face?: number; emote?: 'wave' | 'dance' | 'cheer' | 'namaste' | 'sit' }
/** Place villagers Turned toward the road (+Z) by default. */
export function cast(ctx: SceneCtx, specs: CastSpec[]): CharacterRig[] {
  return specs.map((s) => {
    const rig = ctx.makeCharacter(s.look);
    rig.root.position.set(s.x, ctx.heightAt(s.x, s.z), s.z);
    rig.root.rotation.y = s.face ?? 0;
    if (s.emote) rig.playEmote(s.emote);
    ctx.root.add(rig.root);
    return rig;
  });
}

/** A villager strolling a loop: faces travel direction, wraps around. */
export class Walker {
  rig: CharacterRig;
  private pts: [number, number][];
  private s = 0;
  constructor(private ctx: SceneCtx, look: Look, pts: [number, number][], private speed = 1.2) {
    this.pts = pts;
    this.rig = ctx.makeCharacter(look);
    ctx.root.add(this.rig.root);
  }
  update(dt: number): void {
    if (dt <= 0 || this.pts.length < 2) return;
    this.s = (this.s + this.speed * dt) % this.pts.length;
    const i = Math.floor(this.s) % this.pts.length;
    const j = (i + 1) % this.pts.length;
    const k = this.s - Math.floor(this.s);
    const a = this.pts[i]!, b = this.pts[j]!;
    const x = a[0] + (b[0] - a[0]) * k, z = a[1] + (b[1] - a[1]) * k;
    this.rig.root.position.set(x, this.ctx.heightAt(x, z), z);
    this.rig.root.rotation.y = Math.atan2(b[0] - a[0], b[1] - a[1]);
    this.rig.update(performance.now() / 1000, dt, this.speed);
  }
}

/** A camera move that drifts from A to B while looking from C to D. */
export function shot(
  from: number, to: number,
  p0: [number, number, number], p1: [number, number, number],
  l0: [number, number, number], l1: [number, number, number], fov?: number,
): Shot {
  const P0 = new THREE.Vector3(...p0), P1 = new THREE.Vector3(...p1);
  const L0 = new THREE.Vector3(...l0), L1 = new THREE.Vector3(...l1);
  return {
    from, to,
    cam(t: number) {
      const k = THREE.MathUtils.smoothstep(THREE.MathUtils.clamp((t - from) / Math.max(0.01, to - from), 0, 1), 0, 1);
      return { pos: P0.clone().lerp(P1, k), look: L0.clone().lerp(L1, k), fov };
    },
  };
}

/** Static frame (the engine still eases in and out of it). */
export function still(
  from: number, to: number,
  p: [number, number, number], l: [number, number, number], fov?: number,
): Shot {
  return shot(from, to, p, p, l, l, fov);
}

export interface SceneParts {
  duration: number;
  shots: Shot[];
  begin: () => void;
  tick: (t: number, dt: number) => void;
  bag: Baggage;
  rigs?: CharacterRig[];
}
/** Assemble a StagedScene: idles every rig, frees bag + rigs on dispose. */
export function mkScene(ctx: SceneCtx, p: SceneParts): StagedScene {
  return {
    duration: p.duration,
    shots: p.shots,
    start() { p.begin(); },
    update(t: number, dt: number) {
      for (const r of p.rigs ?? []) r.update(t, dt, 0);
      p.tick(t, dt);
    },
    dispose() {
      for (const r of p.rigs ?? []) r.dispose();
      ctx.root.clear();
      disposeBag(p.bag);
    },
  };
}

/** Looping fireworks: 3 bursts cycling, one THREE.Points (1 draw call). */
export class Fireworks {
  readonly points: THREE.Points;
  private pos: Float32Array;
  private vel: Float32Array;
  private col: Float32Array;
  private n: number;
  private clock = 0;
  constructor(count = 150) {
    this.n = count;
    this.pos = new Float32Array(count * 3);
    this.vel = new Float32Array(count * 3);
    this.col = new Float32Array(count * 3);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    const m = new THREE.PointsMaterial({
      size: 0.42, vertexColors: true, transparent: true, opacity: 0.95,
      depthWrite: false, blending: THREE.AdditiveBlending,
    });
    this.points = new THREE.Points(g, m);
    this.points.frustumCulled = false;
    this.burst(0);
  }
  private burst(seed: number): void {
    const palette = [[1, 0.75, 0.25], [0.4, 0.85, 1], [1, 0.45, 0.55], [0.6, 1, 0.5]];
    const c = palette[seed % palette.length]!;
    for (let i = 0; i < this.n; i++) {
      const a = Math.random() * Math.PI * 2, e = Math.random() * Math.PI - Math.PI / 2;
      const sp = 4 + Math.random() * 5;
      this.pos[i * 3] = (seed % 3 - 1) * 6;
      this.pos[i * 3 + 1] = 9 + Math.random();
      this.pos[i * 3 + 2] = -4 - (seed % 2) * 3;
      this.vel[i * 3] = Math.cos(a) * Math.cos(e) * sp;
      this.vel[i * 3 + 1] = Math.abs(Math.sin(e)) * sp + 2;
      this.vel[i * 3 + 2] = Math.sin(a) * Math.cos(e) * sp;
      const warm = 0.7 + Math.random() * 0.3;
      this.col[i * 3] = c[0]! * warm; this.col[i * 3 + 1] = c[1]! * warm; this.col[i * 3 + 2] = c[2]! * warm;
    }
    this.points.geometry.attributes.position!.needsUpdate = true;
    this.points.geometry.attributes.color!.needsUpdate = true;
    this.clock = 0;
  }
  update(dt: number, seed: number): void {
    this.clock += dt;
    if (this.clock > 2.6) this.burst(seed + Math.floor(this.clock));
    for (let i = 0; i < this.n; i++) {
      this.vel[i * 3 + 1] -= 3.2 * dt;
      this.pos[i * 3] += this.vel[i * 3] * dt;
      this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt;
      this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
    }
    this.points.geometry.attributes.position!.needsUpdate = true;
  }
  dispose(): void {
    this.points.geometry.dispose();
    (this.points.material as THREE.Material).dispose();
  }
}
