// GB kit shared bits: clay materials with a shared cache, a merged-static
// prop collector (few draw calls), camera-shot helpers and villager/look
// helpers. Cached geometries and materials are shared and never disposed.
import * as THREE from 'three';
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
  const key = color + JSON.stringify(extra ?? {});
  let m = matCache.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0, ...extra });
    matCache.set(key, m);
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
  return cachedGeo(`ball${detail}`, () => new THREE.SphereGeometry(1, 12 + detail * 4, 8 + detail * 4));
}
export function boxGeo(): THREE.BufferGeometry {
  return cachedGeo('box', () => new THREE.BoxGeometry(1, 1, 1));
}

/** Collects painted static parts and merges them into one mesh per colour. */
export class Static {
  private perColor = new Map<string, THREE.BufferGeometry[]>();
  put(geo: THREE.BufferGeometry, color: string, m: THREE.Matrix4): void {
    const g = geo.index ? geo.toNonIndexed() : geo;
    g.applyMatrix4(m);
    const list = this.perColor.get(color);
    if (list) list.push(g);
    else this.perColor.set(color, [g]);
  }
  ball(color: string, pos: V3, scl: V3 | number, detail = 1): void {
    const s = typeof scl === 'number' ? [scl, scl, scl] as V3 : scl;
    this.put(ballGeo(detail), color, new THREE.Matrix4().compose(
      v(pos), new THREE.Quaternion(), new THREE.Vector3(s[0], s[1], s[2])));
  }
  box(color: string, pos: V3, size: V3, ry = 0): void {
    this.put(boxGeo(), color, new THREE.Matrix4().compose(
      v(pos),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)),
      new THREE.Vector3(size[0], size[1], size[2])));
  }
  cyl(color: string, pos: V3, rt: number, rb: number, h: number, seg = 10): void {
    this.put(cachedGeo(`cyl${seg}`, () => new THREE.CylinderGeometry(1, 1, 1, seg)),
      color, new THREE.Matrix4().compose(
        v(pos), new THREE.Quaternion(),
        new THREE.Vector3(rb, h, rb)));
    void rt;
  }
  /** One mesh per colour; caller owns the group, geometries are scene-local. */
  build(group: THREE.Group, shadow = true): THREE.Mesh[] {
    const out: THREE.Mesh[] = [];
    for (const [color, geos] of this.perColor) {
      const merged = mergeGeometries(geos, false)!;
      geos.forEach((g) => g.dispose());
      const mesh = new THREE.Mesh(merged, clay(color));
      mesh.castShadow = shadow;
      mesh.receiveShadow = true;
      group.add(mesh);
      out.push(mesh);
    }
    this.perColor.clear();
    return out;
  }
}

/** A movie shot that glides from one frame to another. */
export function glide(from: number, to: number, p0: V3, l0: V3, p1: V3, l1: V3, fov?: number): Shot {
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
  const az = side;
  const dir = new THREE.Vector3(Math.sin(az), 0, Math.cos(az));
  const t = v(target);
  const p0 = t.clone().addScaledVector(dir, dist0).add(new THREE.Vector3(0, h + 1.2, 0));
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
/** Static frame whose lens tightens (rack): background melts away. */
export function rack(from: number, to: number, pos: V3, look: V3): Shot {
  const mid = (from + to) / 2;
  return {
    from, to,
    cam(t: number) {
      return { pos: v(pos), look: v(look), fov: t < mid ? 38 : 62 };
    },
  };
}

export interface Walker {
  rig: CharacterRig;
  speed: number;
}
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

/** Varied plain-clothes looks (no country costumes): deterministic per index. */
export function villagerLook(i: number): Look {
  return {
    base: BASES[i % BASES.length]!,
    coat: COATS[i % COATS.length]!,
    hat: HATS[(i * 3 + 1) % HATS.length]!,
    skin: SKINS[i % SKINS.length]!,
  };
}

/** Place n villagers in an arc facing the road (+Z), spread across the clearing. */
export function lineUp(ctx: SceneCtx, n: number, opts?: { z?: number; spread?: number; y?: number }): Walker[] {
  const out: Walker[] = [];
  const spread = opts?.spread ?? Math.min(ctx.radius * 1.2, 12);
  for (let i = 0; i < n; i++) {
    const rig = ctx.makeCharacter(villagerLook(i));
    const x = n === 1 ? 0 : -spread / 2 + (spread * i) / (n - 1);
    const z = (opts?.z ?? 0) + Math.sin((i / Math.max(1, n - 1)) * Math.PI) * -1.5;
    rig.root.position.set(x, opts?.y ?? ctx.heightAt(x, z), z);
    rig.root.rotation.y = (ctx.rng() - 0.5) * 0.5;
    ctx.root.add(rig.root);
    out.push({ rig, speed: 1.6 });
  }
  return out;
}

/** Face every walker toward a point (or the road default). */
export function faceAll(ws: Walker[], x: number, z: number): void {
  for (const w of ws) {
    const p = w.rig.root.position;
    w.rig.root.rotation.y = Math.atan2(x - p.x, z - p.z);
  }
}

/** Base class behaviour: update all rigs idle + run timed cues once. */
export function idleAll(ws: Walker[], dt: number): void {
  for (const w of ws) w.rig.update(0, dt, 0);
}

export interface Cue { at: number; run(): void; done?: boolean }
export function runCues(cues: Cue[], t: number): void {
  for (const c of cues) {
    if (!c.done && t >= c.at) { c.done = true; c.run(); }
  }
}

export function disposeRig(w: Walker): void {
  w.rig.dispose();
}

/** Wrap builders into a StagedScene with shared start/update/dispose plumbing. */
export function makeScene(
  ctx: SceneCtx,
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
