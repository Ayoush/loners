// Shared clay helpers for the Egypt journey kit. Everything static is baked
// into one vertex-coloured mesh per scene (1 draw call); only villagers,
// animal legs/heads and water stay separate so they can move.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { SceneCtx, Shot, StagedScene } from '../kit-types.ts';
import type { Look } from '../../shared/protocol.ts';
import type { CharacterRig } from '../../contract.ts';

export const V3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
export const smooth = (t: number): number => t * t * (3 - 2 * t);
export const clamp01 = (t: number): number => Math.min(1, Math.max(0, t));

// ---------- shared materials (never disposed) ----------
let solidMat: THREE.MeshStandardMaterial | null = null;
export function solid(): THREE.MeshStandardMaterial {
  if (!solidMat) solidMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0 });
  return solidMat;
}
let glowMat: THREE.MeshBasicMaterial | null = null;
export function glow(): THREE.MeshBasicMaterial {
  if (!glowMat) glowMat = new THREE.MeshBasicMaterial({ vertexColors: true });
  return glowMat;
}
let waterMat: THREE.MeshStandardMaterial | null = null;
export function water(): THREE.MeshStandardMaterial {
  if (!waterMat) {
    waterMat = new THREE.MeshStandardMaterial({
      color: '#2e8b9a', roughness: 0.35, metalness: 0.05,
      transparent: true, opacity: 0.92,
    });
  }
  return waterMat;
}

// ---------- Baker: merge many painted parts into ONE mesh ----------
export class Baker {
  private list: THREE.BufferGeometry[] = [];
  constructor(private mat: THREE.Material) {}
  add(geo: THREE.BufferGeometry, color: string, px = 0, py = 0, pz = 0,
    rx = 0, ry = 0, rz = 0, sx = 1, sy?: number, sz?: number): this {
    const g = (geo.index ? geo.toNonIndexed() : geo.clone()) as THREE.BufferGeometry;
    const m = new THREE.Matrix4().compose(
      V3(px, py, pz),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
      V3(sx, sy ?? sx, sz ?? sx),
    );
    g.applyMatrix4(m);
    const c = new THREE.Color(color);
    const n = g.attributes.position!.count;
    const arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    this.list.push(g);
    return this;
  }
  get count(): number { return this.list.length; }
  build(shadow = true): THREE.Mesh {
    const merged = mergeGeometries(this.list, false)!;
    this.list.forEach((g) => g.dispose());
    this.list = [];
    const mesh = new THREE.Mesh(merged, this.mat);
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    return mesh;
  }
}

// ---------- throwaway primitive geos (baker copies them) ----------
export const G = {
  sphere: new THREE.SphereGeometry(1, 10, 8),
  ball: new THREE.SphereGeometry(1, 7, 6),
  box: new THREE.BoxGeometry(1, 1, 1),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 9),
  cone: new THREE.ConeGeometry(1, 1, 7),
  pyr: new THREE.ConeGeometry(1, 1, 4),
  torus: new THREE.TorusGeometry(1, 0.32, 7, 12),
  disc: new THREE.CircleGeometry(1, 12),
  plane: new THREE.PlaneGeometry(1, 1),
  latheBarrel: new THREE.LatheGeometry(
    [[0.01, -1], [0.55, -0.8], [0.8, -0.3], [0.85, 0.2], [0.6, 0.7], [0.3, 0.95], [0.01, 1]]
      .map(([x, y]) => new THREE.Vector2(x, y)), 10),
};

// ---------- camera shots (scene-local; road along X at z ~ +radius) ----------
export function mv(from: number, to: number,
  p0: THREE.Vector3, p1: THREE.Vector3, l0: THREE.Vector3, l1: THREE.Vector3,
  fov0?: number, fov1?: number): Shot {
  return {
    from, to,
    cam(t: number) {
      const k = smooth(clamp01((t - from) / Math.max(0.001, to - from)));
      const pos = p0.clone().lerp(p1, k);
      const look = l0.clone().lerp(l1, k);
      const out: { pos: THREE.Vector3; look: THREE.Vector3; fov?: number } = { pos, look };
      if (fov0 !== undefined && fov1 !== undefined) out.fov = fov0 + (fov1 - fov0) * k;
      return out;
    },
  };
}
/** Orbit around a centre point at height h, angle a0->a1 (radians). */
export function orbit(from: number, to: number, cx: number, cy: number, cz: number,
  r: number, a0: number, a1: number, h: number): Shot {
  return {
    from, to,
    cam(t: number) {
      const k = smooth(clamp01((t - from) / Math.max(0.001, to - from)));
      const a = a0 + (a1 - a0) * k;
      return { pos: V3(cx + Math.cos(a) * r, h, cz + Math.sin(a) * r), look: V3(cx, cy, cz) };
    },
  };
}

// ---------- villagers ----------
export interface VillagerDef { x: number; z: number; ry?: number; base?: Look['base']; coat?: string; hat?: string; skin?: string }
const COATS = ['#c9442f', '#2f6b9a', '#3d7a57', '#e8a13a', '#7a4a8a', '#d9d0b8', '#8a5a34', '#4a9a8a'];
const SKINS = ['#f3e6cf', '#e8cfa8', '#caa06a'];
export function addCrowd(ctx: SceneCtx, defs: VillagerDef[]): CharacterRig[] {
  const rigs: CharacterRig[] = [];
  defs.forEach((d, i) => {
    const look: Look = {
      base: d.base ?? (['fisher', 'kid', 'grandma', 'sailor'] as const)[i % 4]!,
      coat: d.coat ?? COATS[Math.floor(ctx.rng() * COATS.length)]!,
      hat: d.hat ?? 'none',
      skin: d.skin ?? SKINS[Math.floor(ctx.rng() * SKINS.length)]!,
    };
    const rig = ctx.makeCharacter(look);
    rig.root.position.set(d.x, ctx.heightAt(d.x, d.z), d.z);
    rig.root.rotation.y = d.ry ?? Math.PI;
    ctx.root.add(rig.root);
    rigs.push(rig);
  });
  return rigs;
}

// ---------- staged scene runner ----------
export function stageScene(duration: number, shots: Shot[],
  start: () => void, update: (t: number, dt: number) => void,
  dispose: () => void): StagedScene {
  return { duration, shots, start, update, dispose };
}

// ---------- small prop painters (all write into bakers) ----------
/** Date palm: trunk + clay crown + date clusters. */
export function palm(b: Baker, x: number, y: number, z: number, s: number, lean = 0): void {
  b.add(G.cyl, '#8a5a34', x, y + 1.5 * s, z, 0, 0, lean, 0.16 * s, 3.2 * s, 0.16 * s);
  b.add(G.sphere, '#3d7a3a', x + lean * -2 * s, y + 3.2 * s, z, 0, 0, 0, 1.15 * s, 0.5 * s, 1.15 * s);
  b.add(G.sphere, '#5da24e', x + lean * -2 * s, y + 3.45 * s, z, 0, 0, 0, 0.8 * s, 0.4 * s, 0.8 * s);
  b.add(G.ball, '#b45a2a', x + 0.4 * s, y + 2.9 * s, z + 0.2, 0, 0, 0, 0.14 * s);
  b.add(G.ball, '#b45a2a', x - 0.35 * s, y + 2.85 * s, z - 0.15, 0, 0, 0, 0.14 * s);
}
/** Nubian-style painted house: coloured walls, white trim, domed roof. */
export function nubianHouse(b: Baker, x: number, y: number, z: number, ry: number,
  wall: string, trim = '#fbf4e4'): void {
  const c = Math.cos(ry), s = Math.sin(ry);
  const L = (lx: number, lz: number): [number, number] => [x + lx * c + lz * s, z - lx * s + lz * c];
  const [wx, wz] = L(0, 0);
  b.add(G.box, wall, wx, y + 1.1, wz, 0, ry, 0, 3.4, 2.2, 2.6);
  const [dx, dz] = L(0, 1.32);
  b.add(G.box, '#5a3a22', dx, y + 0.8, dz, 0, ry, 0, 0.9, 1.6, 0.1);
  b.add(G.box, trim, dx, y + 1.75, dz, 0, ry, 0, 1.2, 0.18, 0.14);
  const [wx2, wz2] = L(0, 0);
  b.add(G.sphere, trim, wx2, y + 2.2, wz2, 0, 0, 0, 1.5, 0.9, 1.2);
  for (const lx of [-1.1, 1.1]) {
    const [qx, qz] = L(lx, 1.31);
    b.add(G.box, '#7fb8c9', qx, y + 1.4, qz, 0, ry, 0, 0.55, 0.55, 0.1);
  }
}
/** Felucca hull + mast (sail separate so it can glow/flutter). */
export function feluccaHull(b: Baker, x: number, y: number, z: number, ry: number, s: number): void {
  const c = Math.cos(ry), sn = Math.sin(ry);
  const L = (lx: number, lz: number): [number, number] => [x + lx * c + lz * sn, z - lx * sn + lz * c];
  const [hx, hz] = L(0, 0);
  b.add(G.box, '#7a4a2a', hx, y + 0.2 * s, hz, 0, ry, 0, 1.4 * s, 0.55 * s, 3.4 * s);
  b.add(G.box, '#f3e6cf', hx, y + 0.48 * s, hz, 0, ry, 0, 1.46 * s, 0.1 * s, 3.45 * s); // pale rim
  const [bx, bz] = L(0, 1.55 * s);
  b.add(G.box, '#7a4a2a', bx, y + 0.4 * s, bz, -0.3, ry, 0, 1.1 * s, 0.5 * s, 0.8 * s);
  const [tx, tz] = L(0, -1.55 * s);
  b.add(G.box, '#7a4a2a', tx, y + 0.4 * s, tz, 0.3, ry, 0, 1.1 * s, 0.5 * s, 0.8 * s);
  b.add(G.cyl, '#5a3a22', x, y + 2.1 * s, z, 0.32, 0, 0.22, 0.08 * s, 4.2 * s, 0.08 * s);
}
/** Lateen sail, hung on the mast; returns mesh for flutter. */
export function feluccaSail(s: number): THREE.Mesh {
  const shape = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(3.4 * s, 0.6 * s), new THREE.Vector2(0.4 * s, 3.8 * s)]);
  const geo = new THREE.ShapeGeometry(shape);
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
    color: '#fdf6e8', roughness: 0.9, metalness: 0, side: THREE.DoubleSide,
  }));
  mesh.castShadow = true;
  return mesh;
}
/** Fanous lantern hanging from a post arm. Glass goes in the glow baker. */
export function lanternPost(b: Baker, g: Baker, x: number, y: number, z: number, glass: string): void {
  b.add(G.cyl, '#4a3a28', x, y + 1.6, z, 0, 0, 0, 0.09, 3.2, 0.09);
  b.add(G.box, '#4a3a28', x + 0.55, y + 3.0, z, 0, 0, 0, 1.2, 0.12, 0.12);
  b.add(G.cone, '#c9a13a', x + 1.0, y + 2.75, z, 0, 0, 0, 0.28, 0.3, 0.28);
  g.add(G.sphere, glass, x + 1.0, y + 2.35, z, 0, 0, 0, 0.26, 0.34, 0.26);
  b.add(G.box, '#c9a13a', x + 1.0, y + 2.0, z, 0, 0, 0, 0.2, 0.1, 0.2);
}
/** Long shared table + benches. */
export function longTable(b: Baker, x: number, y: number, z: number, ry: number, len: number): void {
  const place = (lx: number, lz: number): [number, number] => {
    const c = Math.cos(ry), s = Math.sin(ry);
    return [x + lx * c + lz * s, z - lx * s + lz * c];
  };
  const [tx, tz] = place(0, 0);
  b.add(G.box, '#fbf4e4', tx, y + 0.78, tz, 0, ry, 0, len, 0.12, 1.1);
  for (const e of [-1, 1]) for (const q of [-0.4, 0.4]) {
    const [lx, lz] = place(e * (len / 2 - 0.3), q);
    b.add(G.box, '#8a5a34', lx, y + 0.39, lz, 0, ry, 0, 0.12, 0.78, 0.12);
  }
  for (const s of [-1, 1]) {
    const [bx2, bz2] = place(0, s * 1.0);
    b.add(G.box, '#8a5a34', bx2, y + 0.45, bz2, 0, ry, 0, len * 0.9, 0.1, 0.3);
  }
}
/** Dishes on a table: bowls + bread + jugs. */
export function dishes(b: Baker, g: Baker, x: number, y: number, z: number, ry: number, n: number): void {
  for (let i = 0; i < n; i++) {
    const lx = (i - (n - 1) / 2) * 1.1;
    const c = Math.cos(ry), s = Math.sin(ry);
    const px = x + lx * c, pz = z - lx * s;
    b.add(G.cyl, '#f2e4c8', px, y + 0.9, pz, 0, 0, 0, 0.22, 0.14, 0.22);
    const foods = ['#c96a2a', '#e8c43a', '#a83a2a', '#7a9a3a'];
    g.add(G.sphere, foods[i % foods.length]!, px, y + 0.97, pz, 0, 0, 0, 0.17, 0.08, 0.17);
  }
}
