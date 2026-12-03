// Shared builders for the Russia journey kit: clay caches, one-mesh static
// batches, shots, snow, fireworks, blob shadows, background crowds and
// everyday props (birch, izba, samovar, oven, bridge, bunting).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { SceneCtx, Shot, StagedScene } from '../kit-types.ts';
import type { CharacterRig } from '../../contract.ts';
import type { Look } from '../../shared/protocol.ts';

export const V3 = (x: number, y: number, z: number): THREE.Vector3 =>
  new THREE.Vector3(x, y, z);

export function shot(
  from: number, to: number,
  cam: (t: number) => { pos: THREE.Vector3; look: THREE.Vector3; fov?: number },
): Shot {
  return { from, to, cam };
}

/** Static camera look: position + target, shared by most shots. */
export function still(
  from: number, to: number,
  px: number, py: number, pz: number, lx: number, ly: number, lz: number, fov?: number,
): Shot {
  return shot(from, to, () => ({ pos: V3(px, py, pz), look: V3(lx, ly, lz), fov }));
}

/** Slow push-in toward the action. */
export function push(
  from: number, to: number,
  px: number, py: number, pz: number, qx: number, qy: number, qz: number,
  lx: number, ly: number, lz: number, fov?: number,
): Shot {
  return shot(from, to, (t) => {
    const k = (t - from) / Math.max(0.001, to - from);
    const e = k * k * (3 - 2 * k);
    return {
      pos: V3(px + (qx - px) * e, py + (qy - py) * e, pz + (qz - pz) * e),
      look: V3(lx, ly, lz), fov,
    };
  });
}

/** Gentle orbit around the clearing centre. */
export function orbit(
  from: number, to: number, r: number, h: number,
  a0: number, a1: number, ly = 1.4, fov?: number,
): Shot {
  return shot(from, to, (t) => {
    const k = (t - from) / Math.max(0.001, to - from);
    const a = a0 + (a1 - a0) * k;
    return { pos: V3(Math.sin(a) * r, h, Math.cos(a) * r), look: V3(0, ly, 0), fov };
  });
}

// ---- shared geometry + material caches (never disposed) ----

const GC = new Map<string, THREE.BufferGeometry>();
export function shared(key: string, make: () => THREE.BufferGeometry): THREE.BufferGeometry {
  let g = GC.get(key);
  if (!g) { g = make(); GC.set(key, g); }
  return g;
}
export const SPH = (): THREE.BufferGeometry => shared('sph', () => new THREE.SphereGeometry(1, 14, 10));
export const BALL = (): THREE.BufferGeometry => shared('bal', () => new THREE.SphereGeometry(1, 9, 7));
export const BOX = (): THREE.BufferGeometry => shared('box', () => new THREE.BoxGeometry(1, 1, 1));
export const CYL = (seg = 10): THREE.BufferGeometry =>
  shared('cyl' + seg, () => new THREE.CylinderGeometry(1, 1, 1, seg));
export const CONE = (seg = 10): THREE.BufferGeometry =>
  shared('cone' + seg, () => new THREE.ConeGeometry(1, 1, seg));
export const DISC = (): THREE.BufferGeometry => shared('disc', () => new THREE.CircleGeometry(1, 20));

const MC = new Map<string, THREE.MeshStandardMaterial>();
/** One clay material per colour: every helper shares them, nothing disposes them. */
export function clayC(color: string, rough = 0.85): THREE.MeshStandardMaterial {
  const k = color + '|' + rough;
  let m = MC.get(k);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0 });
    MC.set(k, m);
  }
  return m;
}

let batchMat: THREE.MeshStandardMaterial | null = null;
export function batchMaterial(): THREE.MeshStandardMaterial {
  if (!batchMat) {
    batchMat = new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: 0.85, metalness: 0,
    });
  }
  return batchMat;
}

let blobM: THREE.MeshBasicMaterial | null = null;
export function blobMaterial(): THREE.MeshBasicMaterial {
  if (!blobM) {
    blobM = new THREE.MeshBasicMaterial({
      color: '#1c2420', transparent: true, opacity: 0.22, depthWrite: false,
    });
  }
  return blobM;
}

export function M4(x: number, y: number, z: number, ry = 0, s = 1, sy?: number, sz?: number): THREE.Matrix4 {
  return new THREE.Matrix4().compose(
    V3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)),
    new THREE.Vector3(s, sy ?? s, sz ?? s),
  );
}

/** Merges every static prop into ONE mesh (one draw call for the whole set). */
export class Batch {
  private parts: THREE.BufferGeometry[] = [];
  add(geo: THREE.BufferGeometry, color: string, m?: THREE.Matrix4): this {
    const g = geo.index ? geo.toNonIndexed() : (geo.clone() as THREE.BufferGeometry);
    const n = g.attributes.position!.count;
    const c = new THREE.Color(color);
    const arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    if (m) g.applyMatrix4(m);
    this.parts.push(g);
    return this;
  }
  build(): THREE.BufferGeometry {
    const g = mergeGeometries(this.parts, false)!;
    this.parts.forEach((p) => p.dispose());
    this.parts = [];
    return g;
  }
}

// ---- per-scene builder: owns rigs, particles and unique materials ----

const COATS = ['#c9442f', '#0b3d91', '#f2a33a', '#3d7a57', '#7a4a8a', '#b8642e'];
const HATS = ['#fbf4e4', '#c8443a', '#23395d', '#3d7a57', '#e8b93a', 'none'];
const SKINS = ['#f3e6cf', '#eecfa8', '#e0b183'];

export class B {
  dis: { dispose(): void }[] = [];
  ticks: ((t: number, dt: number) => void)[] = [];
  rigs: CharacterRig[] = [];
  /** Rigs driven by custom tickers (walkers): finish() leaves them alone. */
  manual = new Set<CharacterRig>();
  private ki = 0;
  constructor(readonly ctx: SceneCtx) {}

  mat(color: string, rough = 0.85, extra?: Partial<THREE.MeshStandardMaterialParameters>): THREE.MeshStandardMaterial {
    const m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0, ...extra });
    this.dis.push(m);
    return m;
  }
  /** A villager with a varied toy look. No hats: each hat is a draw call. */
  rig(x: number, z: number, ry = 0, base?: Look['base']): CharacterRig {
    const i = this.ki++;
    const r = this.ctx.makeCharacter({
      base: base ?? (['fisher', 'kid', 'grandma', 'sailor'] as const)[i % 4]!,
      coat: COATS[i % COATS.length]!,
      hat: 'none',
      skin: SKINS[i % SKINS.length]!,
    });
    r.root.position.set(x, this.ctx.heightAt(x, z), z);
    r.root.rotation.y = ry;
    this.ctx.root.add(r.root);
    this.rigs.push(r);
    this.dis.push(r);
    const blob = new THREE.Mesh(DISC(), blobMaterial());
    blob.rotation.x = -Math.PI / 2;
    blob.position.y = 0.03;
    blob.scale.setScalar(0.55);
    r.root.add(blob);
    return r;
  }
  mesh(geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0, own = false): THREE.Mesh {
    const me = new THREE.Mesh(geo, m);
    me.position.set(x, y, z);
    this.ctx.root.add(me);
    if (own) this.dis.push(geo);
    return me;
  }
  batch(b: Batch, shadows = true): THREE.Mesh {
    const me = new THREE.Mesh(b.build(), batchMaterial());
    me.castShadow = shadows;
    me.receiveShadow = true;
    this.ctx.root.add(me);
    this.dis.push(me.geometry);
    return me;
  }
  finish(
    duration: number, shots: Shot[],
    start?: () => void, extra?: (t: number, dt: number) => void,
  ): StagedScene {
    const ticks = this.ticks;
    const rigs = this.rigs;
    return {
      duration,
      shots,
      start: () => { start?.(); },
      update: (t: number, dt: number) => {
        const d = Math.min(dt, 0.1);
        for (const r of rigs) if (!this.manual.has(r)) r.update(t, d, 0);
        for (const f of ticks) f(t, d);
        extra?.(t, d);
      },
      dispose: () => { this.dis.forEach((d) => { try { d.dispose(); } catch { /* noop */ } }); },
    };
  }
}

// ---- weather + sparks ----

let snowDot: THREE.CanvasTexture | null = null;
/** Round snow sprite: flakes read as dots, never confetti squares. */
function snowTexture(): THREE.CanvasTexture {
  if (!snowDot) {
    const c = document.createElement('canvas');
    c.width = c.height = 32;
    const g = c.getContext('2d')!;
    const grad = g.createRadialGradient(16, 16, 2, 16, 16, 15);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.7, 'rgba(255,255,255,1)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 32, 32);
    snowDot = new THREE.CanvasTexture(c);
  }
  return snowDot;
}

/** Soft falling snow, one draw call, a pure function of t (scrub-safe). */
export function makeSnow(b: B, n = 220, area = 17, h = 9, speed = 0.9): void {
  const pos = new Float32Array(n * 3);
  const seed: number[] = [];
  for (let i = 0; i < n; i++) {
    seed.push(b.ctx.rng() * 100);
    pos[i * 3] = (b.ctx.rng() - 0.5) * area * 2;
    pos[i * 3 + 1] = b.ctx.rng() * h;
    pos[i * 3 + 2] = (b.ctx.rng() - 0.5) * area * 2;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  b.dis.push(g);
  const m = new THREE.PointsMaterial({
    color: '#ffffff', size: 0.16, map: snowTexture(),
    transparent: true, opacity: 0.9, depthWrite: false,
  });
  b.dis.push(m);
  const p = new THREE.Points(g, m);
  p.frustumCulled = false;
  b.ctx.root.add(p);
  b.ticks.push((t) => {
    const a = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < n; i++) {
      const s = seed[i]!;
      let y = (s * 0.7 + t * speed) % h;
      a.setY(i, h - y);
      a.setX(i, pos[i * 3]! + Math.sin(t * 0.8 + s) * 0.7);
    }
    a.needsUpdate = true;
  });
}

export interface Burst { x: number; y: number; z: number; color: string; t0: number }

/** Fireworks: one Points cloud, every spark a pure function of t. */
export function makeFireworks(b: B, bursts: Burst[], per = 70): void {
  const n = bursts.length * per;
  const pos = new Float32Array(n * 3);
  const col = new Float32Array(n * 3);
  const vel: number[][] = [];
  const c = new THREE.Color();
  bursts.forEach((bu, bi) => {
    c.set(bu.color);
    for (let i = 0; i < per; i++) {
      const k = bi * per + i;
      col[k * 3] = c.r; col[k * 3 + 1] = c.g; col[k * 3 + 2] = c.b;
      const th = b.ctx.rng() * Math.PI * 2;
      const ph = Math.acos(2 * b.ctx.rng() - 1);
      const sp = 3.5 + b.ctx.rng() * 4;
      vel.push([Math.sin(ph) * Math.cos(th) * sp, Math.cos(ph) * sp, Math.sin(ph) * Math.sin(th) * sp]);
      pos[k * 3] = bu.x; pos[k * 3 + 1] = bu.y; pos[k * 3 + 2] = bu.z;
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  b.dis.push(g);
  const m = new THREE.PointsMaterial({
    size: 0.22, vertexColors: true, transparent: true, opacity: 0.95,
    blending: THREE.AdditiveBlending, depthWrite: false,
  });
  b.dis.push(m);
  const p = new THREE.Points(g, m);
  p.frustumCulled = false;
  b.ctx.root.add(p);
  b.ticks.push((t) => {
    const a = g.attributes.position as THREE.BufferAttribute;
    bursts.forEach((bu, bi) => {
      const age = (t - bu.t0) % 6;
      for (let i = 0; i < per; i++) {
        const k = bi * per + i;
        const v = vel[k]!;
        if (age < 0 || age > 2.2) {
          a.setXYZ(k, bu.x, bu.y - 50, bu.z);
        } else {
          a.setXYZ(
            k,
            bu.x + v[0]! * age,
            bu.y + v[1]! * age - age * age * 2.2,
            bu.z + v[2]! * age,
          );
        }
      }
    });
    a.needsUpdate = true;
  });
}

// ---- background crowd: many still clay onlookers in ONE mesh ----

/** 8-14 background villagers as one static mesh; two of them bob as a pair. */
export function crowdStill(b: B, spots: { x: number; z: number; ry?: number }[]): void {
  const bat = new Batch();
  spots.forEach((s, i) => {
    const y = b.ctx.heightAt(s.x, s.z);
    const coat = COATS[i % COATS.length]!;
    const skin = SKINS[i % SKINS.length]!;
    const hat = HATS[i % HATS.length]!;
    const m = M4(s.x, y, s.z, s.ry ?? b.ctx.rng() * 6.28, 0.9 + (i % 3) * 0.08);
    bat.add(SPH(), coat, m.clone().multiply(M4(0, 0.85, 0, 0, 0.42)));
    bat.add(BALL(), skin, m.clone().multiply(M4(0, 1.5, 0.05, 0, 0.3)));
    if (hat !== 'none') bat.add(BALL(), hat, m.clone().multiply(M4(0, 1.72, -0.02, 0, 0.24)));
  });
  b.batch(bat, false);
}

// ---- everyday props (all merged into the scene batch by the caller) ----

export function birchInto(bat: Batch, x: number, y: number, z: number, s: number, lean = 0): void {
  bat.add(CYL(7), '#f2efe6', M4(x, y + 2.2 * s, z, 0, 0.14 * s).multiply(
    new THREE.Matrix4().makeRotationZ(lean)));
  for (let i = 0; i < 3; i++) {
    bat.add(CYL(6), '#3a3a32', M4(x, y + (1 + i * 1.1) * s, z, i * 2, 0.145 * s, 0.1 * s));
  }
  bat.add(BALL(), '#5da24e', M4(x + 0.5 * s, y + 4.6 * s, z, 0, 1.5 * s, 1.1 * s));
  bat.add(BALL(), '#7cc243', M4(x - 0.6 * s, y + 4.0 * s, z + 0.3, 0, 1.1 * s));
  bat.add(BALL(), '#3f7a3a', M4(x, y + 5.3 * s, z - 0.3, 0, 1.0 * s));
}

export function spruceInto(bat: Batch, x: number, y: number, z: number, s: number): void {
  bat.add(CYL(7), '#5a4230', M4(x, y + 0.5 * s, z, 0, 0.16 * s, 1.0 * s));
  bat.add(CONE(8), '#2c5b34', M4(x, y + 2.2 * s, z, 0, 1.5 * s, 2.2 * s));
  bat.add(CONE(8), '#35703e', M4(x, y + 3.4 * s, z, 0, 1.1 * s, 1.8 * s));
  bat.add(CONE(8), '#3f7a3a', M4(x, y + 4.4 * s, z, 0, 0.75 * s, 1.4 * s));
  bat.add(CONE(8), '#eef2ee', M4(x, y + 5.15 * s, z, 0, 0.4 * s, 0.5 * s));
}

/** Log izba: amber log walls, snow roof, glowing windows. */
export function izbaInto(bat: Batch, x: number, y: number, z: number, ry: number, s = 1): void {
  const base = M4(x, y, z, ry, s);
  const put = (geo: THREE.BufferGeometry, color: string, lx: number, ly: number, lz: number,
    r2 = 0, sx = 1, sy?: number, sz?: number): void => {
    const m = base.clone().multiply(M4(lx, ly, lz, r2, 1));
    m.scale(V3(sx, sy ?? sx, sz ?? sx));
    bat.add(geo, color, m);
  };
  for (let i = 0; i < 5; i++) {
    put(CYL(8), i % 2 ? '#7a5a38' : '#8a6a44', 0, 0.25 + i * 0.42, -1.3, Math.PI / 2, 0.2, 0.2, 3.4);
    put(CYL(8), i % 2 ? '#7a5a38' : '#8a6a44', 0, 0.25 + i * 0.42, 1.3, Math.PI / 2, 0.2, 0.2, 3.4);
  }
  put(BOX(), '#6b4a30', -1.6, 1.1, 0, 0, 0.25, 2.2, 3.0);
  put(BOX(), '#6b4a30', 1.6, 1.1, 0, 0, 0.25, 2.2, 3.0);
  put(BOX(), '#eef2ee', 0, 2.9, 0, 0, 4.0, 0.35, 3.6);
  put(BOX(), '#8a5a3a', 0, 2.45, 0, 0, 3.4, 0.9, 3.0);
  put(BOX(), '#ffd98a', -0.8, 1.2, -1.44, 0, 0.7, 0.7, 0.06);
  put(BOX(), '#ffd98a', 0.8, 1.2, -1.44, 0, 0.7, 0.7, 0.06);
  put(BOX(), '#4a3421', 0, 0.9, -1.45, 0, 0.8, 1.6, 0.08);
  put(CYL(8), '#7a6a58', 1.0, 3.6, 0.6, 0, 0.22, 1.6, 0.22);
}

/** Round family table with a white cloth. Plates added by the caller. */
export function tableInto(bat: Batch, x: number, y: number, z: number, r = 1.6): void {
  bat.add(CYL(12), '#8b5a34', M4(x, y + 0.38, z, 0, r * 0.12, 0.75));
  bat.add(CYL(12), '#fbf4e4', M4(x, y + 0.82, z, 0, r, 0.14));
  bat.add(CYL(12), '#e8d9b8', M4(x, y + 0.74, z, 0, r * 0.96, 0.1));
}

/** Brass samovar: belly, chimney, taps, glow. */
export function samovarInto(bat: Batch, x: number, y: number, z: number, s = 1): void {
  bat.add(SPH(), '#c9962e', M4(x, y + 0.55 * s, z, 0, 0.42 * s, 0.55 * s));
  bat.add(CYL(8), '#a87a24', M4(x, y + 1.15 * s, z, 0, 0.12 * s, 0.3 * s));
  bat.add(CYL(8), '#8a5a1a', M4(x, y + 0.08 * s, z, 0, 0.3 * s, 0.12 * s));
  bat.add(SPH(), '#ff9a3a', M4(x, y + 0.55 * s, z + 0.4 * s, 0, 0.07 * s));
  bat.add(BOX(), '#7a4a1a', M4(x - 0.3 * s, y + 0.4 * s, z + 0.32 * s, 0, 0.1 * s));
}

/** Wood-fired oven: clay dome, dark mouth, fire glow inside. */
export function ovenInto(bat: Batch, x: number, y: number, z: number, ry: number): void {
  const base = M4(x, y, z, ry, 1);
  const put = (geo: THREE.BufferGeometry, color: string, m: THREE.Matrix4): void => {
    bat.add(geo, color, base.clone().multiply(m));
  };
  put(BOX(), '#a8845c', M4(0, 0.5, 0, 0, 1).multiply(new THREE.Matrix4().makeScale(2.6, 1.0, 2.2)));
  put(SPH(), '#c49a68', M4(0, 1.3, 0, 0, 1).multiply(new THREE.Matrix4().makeScale(1.25, 0.85, 1.05)));
  put(SPH(), '#2c1c10', M4(0, 0.9, 1.0, 0, 1).multiply(new THREE.Matrix4().makeScale(0.55, 0.45, 0.3)));
  put(SPH(), '#ff8a2a', M4(0, 0.75, 1.05, 0, 1).multiply(new THREE.Matrix4().makeScale(0.34, 0.22, 0.15)));
  put(CYL(8), '#8a6a4a', M4(0.7, 2.2, -0.4, 0, 0.16, 1.6));
}

/** Long railway trestle bridge with rails. */
export function bridgeInto(bat: Batch, x: number, y: number, z: number, ry: number, len = 20): void {
  const base = M4(x, y, z, ry, 1);
  const put = (geo: THREE.BufferGeometry, color: string, m: THREE.Matrix4): void => {
    bat.add(geo, color, base.clone().multiply(m));
  };
  for (let i = -len / 2; i <= len / 2; i += 2.5) {
    put(BOX(), '#6b4a30', M4(i, -1.5, 0, 0, 0.3, 3.0, 0.3));
    put(BOX(), '#6b4a30', M4(i, -0.5, 0, 0, 2.6, 0.25, 0.25));
  }
  put(BOX(), '#7a5a38', M4(0, 0.6, 0, 0, len + 1, 0.3, 2.4));
  put(BOX(), '#8a8a8a', M4(0, 0.85, -0.7, 0, len + 1, 0.08, 0.08));
  put(BOX(), '#8a8a8a', M4(0, 0.85, 0.7, 0, len + 1, 0.08, 0.08));
}

/** Festival bunting: two poles, a sagging rope, triangle flags. */
export function buntingInto(bat: Batch, x0: number, z0: number, x1: number, z1: number, y: number, hangs: number): void {
  const cols = ['#c8443a', '#f2a33a', '#fbf4e4', '#0b3d91', '#3d7a57'];
  const put = (x: number, z: number): void => {
    bat.add(CYL(7), '#6b4a30', M4(x, y - 1.6, z, 0, 0.09, 3.2));
    bat.add(BALL(), '#e08a2e', M4(x, y + 0.05, z, 0, 0.14));
  };
  put(x0, z0); put(x1, z1);
  let px = x0, pz = z0, py = y;
  for (let i = 1; i <= hangs; i++) {
    const f = i / hangs;
    const x = x0 + (x1 - x0) * f;
    const z = z0 + (z1 - z0) * f;
    const yy = y - Math.sin(f * Math.PI) * 0.9;
    const dx = x - px, dz = z - pz, dy = yy - py;
    const len = Math.sqrt(dx * dx + dz * dz + dy * dy);
    const m = M4((px + x) / 2, (py + yy) / 2, (pz + z) / 2, Math.atan2(dx, dz), 1)
      .multiply(new THREE.Matrix4().makeScale(0.035, 0.035, len));
    bat.add(BOX(), '#8a7a5c', m);
    if (i < hangs) bat.add(CONE(4), cols[i % cols.length]!, M4(x, yy - 0.25, z, Math.PI, 0.22, 0.45));
    px = x; pz = z; py = yy;
  }
}
