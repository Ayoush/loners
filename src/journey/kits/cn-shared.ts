// CN kit shared bits: cached clay materials, a single-mesh static prop
// collector (vertex colours, one draw call), movie-shot helpers, villager
// troupes. Cached geometries/materials are shared and never disposed;
// scenes dispose only rigs and their own scene-local junk.
import * as THREE from 'three';
import { discGeo, shadeDisc } from '../props.ts';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { SceneCtx, Shot, StagedScene } from '../kit-types.ts';
import type { CharacterRig } from '../../contract.ts';
import type { Look } from '../../shared/protocol.ts';

export type V3 = [number, number, number];
const v = (a: V3): THREE.Vector3 => new THREE.Vector3(a[0], a[1], a[2]);
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const clamp01 = (x: number): number => Math.max(0, Math.min(1, x));
export const smooth = (x: number): number => { const t = clamp01(x); return t * t * (3 - 2 * t); };

const matCache = new Map<string, THREE.MeshStandardMaterial>();
/** Shared clay material; never dispose (cached across scenes). */
export function clay(color: string, extra?: Partial<THREE.MeshStandardMaterialParameters>): THREE.MeshStandardMaterial {
  const key = color + '|' + JSON.stringify(extra ?? {});
  let m = matCache.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0, ...extra });
    matCache.set(key, m);
  }
  return m;
}
/** Soft radial dot texture for mist cards and puffs: no hard edges. Never dispose. */
let softTex: THREE.CanvasTexture | null = null;
export function softDot(): THREE.CanvasTexture {
  if (!softTex) {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d')!;
    const grad = g.createRadialGradient(64, 64, 4, 64, 64, 62);
    grad.addColorStop(0, 'rgba(255,255,255,0.85)');
    grad.addColorStop(0.6, 'rgba(255,255,255,0.32)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    softTex = new THREE.CanvasTexture(c);
    softTex.colorSpace = THREE.SRGBColorSpace;
  }
  return softTex;
}
/** Shared basic (unlit) material for glows, water sheen, mist. Never dispose. */
const basicCache = new Map<string, THREE.MeshBasicMaterial>();
export function glow(color: string, opacity: number, extra?: Partial<THREE.MeshBasicMaterialParameters>): THREE.MeshBasicMaterial {
  const key = color + '|' + opacity + '|' + JSON.stringify(extra ?? {});
  let m = basicCache.get(key);
  if (!m) {
    m = new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, ...extra });
    basicCache.set(key, m);
  }
  return m;
}

const geoCache = new Map<string, THREE.BufferGeometry>();
function cachedGeo(key: string, build: () => THREE.BufferGeometry): THREE.BufferGeometry {
  let g = geoCache.get(key);
  if (!g) { g = build(); geoCache.set(key, g); }
  return g;
}
export function ballGeo(detail = 1): THREE.BufferGeometry {
  return cachedGeo(`cn-ball${detail}`, () => new THREE.SphereGeometry(1, 12 + detail * 4, 8 + detail * 4));
}
export function boxGeo(): THREE.BufferGeometry {
  return cachedGeo('cn-box', () => new THREE.BoxGeometry(1, 1, 1));
}
export function lathe(pts: [number, number][], seg = 12): THREE.BufferGeometry {
  return new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg);
}

/** Collects painted static parts and merges them into ONE vertex-coloured mesh. */
export class Static {
  private geos: THREE.BufferGeometry[] = [];
  put(geo: THREE.BufferGeometry, color: string, m: THREE.Matrix4): void {
    // Never dispose the input: it may be a module-cached geometry.
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    g.applyMatrix4(m);
    const n = g.attributes.position!.count;
    const arr = new Float32Array(n * 3);
    const c = new THREE.Color(color);
    for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    g.deleteAttribute('uv');
    this.geos.push(g);
  }
  private mat(pos: V3, ry: number, sx: number, sy: number, sz: number, rx = 0, rz = 0): THREE.Matrix4 {
    return new THREE.Matrix4().compose(
      v(pos),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
      new THREE.Vector3(sx, sy, sz));
  }
  ball(color: string, pos: V3, scl: V3 | number, detail = 1): void {
    const s = typeof scl === 'number' ? [scl, scl, scl] as V3 : scl;
    this.put(ballGeo(detail), color, this.mat(pos, 0, s[0], s[1], s[2]));
  }
  box(color: string, pos: V3, size: V3, ry = 0, rx = 0, rz = 0): void {
    this.put(boxGeo(), color, this.mat(pos, ry, size[0], size[1], size[2], rx, rz));
  }
  cyl(color: string, pos: V3, r: number, h: number, seg = 10, ry = 0, rx = 0, rz = 0): void {
    this.put(
      cachedGeo(`cn-cyl${seg}`, () => new THREE.CylinderGeometry(1, 1, 1, seg)),
      color, this.mat(pos, ry, r, h, r, rx, rz));
  }
  cone(color: string, pos: V3, r: number, h: number, seg = 10, ry = 0, rx = 0, rz = 0): void {
    this.put(
      cachedGeo(`cn-cone${seg}`, () => new THREE.ConeGeometry(1, 1, seg)),
      color, this.mat(pos, ry, r, h, r, rx, rz));
  }
  /** One mesh; the merged geometry is scene-local (pushed to junk when given). */
  build(group: THREE.Group, shadow = true, junk?: { dispose(): void }[]): THREE.Mesh | null {
    if (this.geos.length === 0) return null;
    const merged = mergeGeometries(this.geos, false)!;
    this.geos.forEach((g) => g.dispose());
    this.geos = [];
    if (junk) junk.push(merged);
    const mesh = new THREE.Mesh(merged, clay('#ffffff', { vertexColors: true }));
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  }
}

/** A movie shot that glides from one framing to another. */
export function glide(from: number, to: number, p0: V3, l0: V3, p1: V3, l1: V3, fov = 55): Shot {
  const a = v(p0), b = v(p1), c = v(l0), d = v(l1);
  return {
    from, to,
    cam(t: number) {
      const k = smooth((t - from) / Math.max(0.001, to - from));
      return { pos: a.clone().lerp(b, k), look: c.clone().lerp(d, k), fov };
    },
  };
}
/** Slow push-in toward the action. */
export function pushIn(from: number, to: number, target: V3, dist0: number, dist1: number, h: number, side = 0.5): Shot {
  const dir = new THREE.Vector3(Math.sin(side), 0, Math.cos(side));
  const t = v(target);
  const p0 = t.clone().addScaledVector(dir, dist0).add(new THREE.Vector3(0, h + 1.4, 0));
  const p1 = t.clone().addScaledVector(dir, dist1).add(new THREE.Vector3(0, h, 0));
  return glide(from, to, p0.toArray() as V3, target, p1.toArray() as V3, target);
}
/** Low camera that tracks sideways past the action. */
export function tracking(from: number, to: number, target: V3, dist: number, sweep: number, h = 1.1): Shot {
  const t = v(target);
  const p0 = t.clone().add(new THREE.Vector3(-sweep, h, dist));
  const p1 = t.clone().add(new THREE.Vector3(sweep, h + 0.3, dist));
  return glide(from, to, p0.toArray() as V3, target, p1.toArray() as V3, target);
}
/** Crane: starts high and wide, settles to eye level. */
export function crane(from: number, to: number, target: V3, h0 = 9, dist = 14): Shot {
  const t = v(target);
  const p0 = t.clone().add(new THREE.Vector3(-dist * 0.9, h0, dist * 0.9));
  const p1 = t.clone().add(new THREE.Vector3(-dist * 0.35, 2.0, dist * 0.55));
  return glide(from, to, p0.toArray() as V3, [t.x, t.y + 2, t.z], p1.toArray() as V3, target);
}
/** Slow orbit around the action. */
export function orbit(from: number, to: number, target: V3, dist: number, a0: number, a1: number, h = 2.2): Shot {
  const t = v(target);
  const p = (a: number): V3 => [t.x + Math.sin(a) * dist, t.y + h, t.z + Math.cos(a) * dist];
  return glide(from, to, p(a0), target, p(a1), target);
}
/** Low angle looking slightly up: heroes and towers loom. */
export function lowAngle(from: number, to: number, pos: V3, target: V3, hike = 0): Shot {
  const t = v(target);
  return glide(from, to, pos, [t.x, t.y + hike, t.z], pos, [t.x, t.y + hike + 0.6, t.z]);
}
/** Static frame whose lens tightens mid-shot (rack focus feel). */
export function rack(from: number, to: number, pos: V3, look: V3): Shot {
  const mid = (from + to) / 2;
  return {
    from, to,
    cam(t: number) {
      return { pos: v(pos), look: v(look), fov: t < mid ? 38 : 62 };
    },
  };
}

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

const COATS = ['#c9442f', '#2f6b4f', '#3a6ea5', '#e8a13c', '#7a4a8a', '#4a8a8a', '#d96a8a', '#5a6a7a'];
const HATS = ['#0b3d91', '#c8102e', '#f2a33a', '#2f6b4f', 'none', '#7a4a3a', 'none', '#23395d'];
const SKINS = ['#f3e6cf', '#e8c39a', '#c98d5e', '#8a5a3a', '#f7ead6', '#dba87e'];
const BASES = ['fisher', 'kid', 'grandma', 'sailor'] as const;

/** Varied plain-clothes toy looks, no country costumes: deterministic per index. */
export function lookFor(i: number): Look {
  return {
    base: BASES[i % BASES.length]!,
    coat: COATS[i % COATS.length]!,
    hat: HATS[(i * 3 + 1) % HATS.length]!,
    skin: SKINS[i % SKINS.length]!,
  };
}

/** Arc of villagers facing the road (+Z); roots are added to ctx.root. */
export function troupe(ctx: SceneCtx, n: number, r: number, salt = 0, y0 = 0): Walker[] {
  const out: Walker[] = [];
  for (let i = 0; i < n; i++) {
    const rig = ctx.makeCharacter(lookFor(i + salt));
    const a = n === 1 ? 0 : Math.PI * (0.15 + (0.7 * i) / Math.max(1, n - 1));
    const x = Math.cos(a) * r, z = Math.sin(a) * r * 0.55 - 1;
    rig.root.position.set(x, y0 + ctx.heightAt(x, z), z);
    rig.root.rotation.y = Math.atan2(-x * 0.3, 4 - z);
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

/** Idle-update all rigs (breathing, blinking). */
export function idleAll(ws: Walker[], dt: number): void {
  for (const w of ws) w.rig.update(0, dt, 0);
}

export interface Cue { at: number; run(): void; done?: boolean }
export function runCues(cues: Cue[], t: number): void {
  for (const c of cues) {
    if (!c.done && t >= c.at) { c.done = true; c.run(); }
  }
}

/** Flat ground disc tinted per scene plus a soft rim ring. Caller pushes junk. */
export function groundDisc(ctx: SceneCtx, junk: { dispose(): void }[], c0: string, c1 = '', ring = true): void {
  const r = ctx.radius + 5;
  const g = discGeo(r);
  shadeDisc(g);
  junk.push(g);
  const m = new THREE.Mesh(g, clay(c0, { roughness: 1, vertexColors: true }));
  m.position.y = -0.02;
  m.receiveShadow = true;
  ctx.root.add(m);
  if (!ring) return;
  const rg = new THREE.RingGeometry(r - 0.7, r, 36);
  rg.rotateX(-Math.PI / 2);
  shadeDisc(rg);
  junk.push(rg);
  const rm = new THREE.Mesh(rg, clay(c1 || c0, { roughness: 1, vertexColors: true }));
  rm.position.y = -0.005;
  rm.receiveShadow = true;
  ctx.root.add(rm);
}

/** Wrap built actors into a StagedScene; disposes rigs and scene-local junk. */
export function staged(
  ctx: SceneCtx,
  duration: number,
  shots: Shot[],
  setup: (junk: { dispose(): void }[]) => {
    rigs: Walker[]; start(): void; update(t: number, dt: number): void;
  },
): StagedScene {
  const junk: { dispose(): void }[] = [];
  const inner = setup(junk);
  return {
    duration, shots,
    start: () => inner.start(),
    update: (t: number, dt: number) => inner.update(t, dt),
    dispose: () => {
      for (const w of inner.rigs) w.rig.dispose();
      for (const j of junk) j.dispose();
      ctx.root.clear();
    },
  };
}
