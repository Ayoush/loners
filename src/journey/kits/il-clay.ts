// Shared clay helpers for the Israel journey kit (src/journey/kits/il-*.ts).
// One vertex-coloured clay material for all merged statics, module-level
// geometry caches for repeated parts, tiny movie-shot builders.
import * as THREE from 'three';
import { discGeo, shadeDisc } from '../props.ts';
import type { CharacterRig } from '../../contract.ts';
import type { Look } from '../../shared/protocol.ts';
import type { SceneCtx, Shot } from '../kit-types.ts';

const _a = new THREE.Vector3();
const _b = new THREE.Vector3();

// ---- materials (module caches: never disposed by scenes) ----

const matCache = new Map<string, THREE.MeshStandardMaterial>();
export function clayMat(color: string, rough = 0.85, shaded = false): THREE.MeshStandardMaterial {
  const key = `${color}|${rough}|${shaded ? 'vc' : ''}`;
  let m = matCache.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0, vertexColors: shaded });
    matCache.set(key, m);
  }
  return m;
}

/** Single shared material for every merged vertex-coloured static. */
let vclay: THREE.MeshStandardMaterial | null = null;
export function vclayMat(): THREE.MeshStandardMaterial {
  if (!vclay) vclay = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0 });
  return vclay;
}

/** Warm glow material for flames, sunrise discs, lamp light (shared). */
let glow: THREE.MeshBasicMaterial | null = null;
export function glowMat(color = '#ffb347'): THREE.MeshBasicMaterial {
  if (!glow) glow = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95, fog: false });
  return glow;
}

// ---- merged coloured parts -> one draw call ----

export interface Part {
  g: THREE.BufferGeometry;
  c: THREE.ColorRepresentation;
  m?: THREE.Matrix4;
}

/** Compose a transform. s = uniform scale, sy/sz override per axis. */
export function M4(
  x: number, y: number, z: number,
  o: { ry?: number; rx?: number; rz?: number; s?: number; sy?: number; sz?: number } = {},
): THREE.Matrix4 {
  const e = new THREE.Euler(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0);
  const q = new THREE.Quaternion().setFromEuler(e);
  const s = o.s ?? 1;
  return new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z), q,
    new THREE.Vector3(s, o.sy ?? s, o.sz ?? s),
  );
}

const _col = new THREE.Color();
/** Merge parts (each painted one flat colour) into a single geometry. */
export function bake(parts: Part[], key?: string, cache?: Map<string, THREE.BufferGeometry>): THREE.BufferGeometry {
  if (key && cache) {
    const hit = cache.get(key);
    if (hit) return hit;
  }
  const geos: THREE.BufferGeometry[] = [];
  let total = 0;
  for (const p of parts) {
    const g = p.g.index ? p.g.toNonIndexed() : p.g;
    if (p.m) g.applyMatrix4(p.m);
    const n = g.attributes.position!.count;
    const carr = new Float32Array(n * 3);
    _col.set(p.c);
    for (let i = 0; i < n; i++) { carr[i * 3] = _col.r; carr[i * 3 + 1] = _col.g; carr[i * 3 + 2] = _col.b; }
    g.setAttribute('color', new THREE.BufferAttribute(carr, 3));
    g.deleteAttribute('uv1');
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    geos.push(g);
    total += n;
  }
  const pos = new Float32Array(total * 3);
  const nor = new Float32Array(total * 3);
  const col = new Float32Array(total * 3);
  const uv = new Float32Array(total * 2);
  let o = 0;
  for (const g of geos) {
    const n = g.attributes.position!.count;
    (pos as Float32Array).set(g.attributes.position!.array as Float32Array, o * 3);
    (nor as Float32Array).set(g.attributes.normal!.array as Float32Array, o * 3);
    (col as Float32Array).set(g.attributes.color!.array as Float32Array, o * 3);
    (uv as Float32Array).set(g.attributes.uv!.array as Float32Array, o * 2);
    o += n;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  for (const p of parts) p.g.dispose();
  for (const g of geos) g.dispose();
  if (key && cache) cache.set(key, out);
  return out;
}

/** One static merged mesh from parts. Cached keys are shared (never disposed). */
export function bakeStatic(
  root: THREE.Group, parts: Part[], per: THREE.BufferGeometry[],
  o: { key?: string; cache?: Map<string, THREE.BufferGeometry>; shadow?: boolean } = {},
): THREE.Mesh {
  const geo = bake(parts, o.key, o.cache);
  if (!o.cache) per.push(geo);
  const mesh = new THREE.Mesh(geo, vclayMat());
  mesh.castShadow = o.shadow ?? true;
  mesh.receiveShadow = true;
  root.add(mesh);
  return mesh;
}

// ---- ground, scatter, text ----

/** Flat clay clearing floor. 1 draw call. */
export function groundDisc(root: THREE.Group, r: number, color: string, per: THREE.BufferGeometry[]): THREE.Mesh {
  const geo = discGeo(r + 8);
  shadeDisc(geo);
  per.push(geo);
  const mesh = new THREE.Mesh(geo, clayMat(color, 0.95, true));
  mesh.receiveShadow = true;
  root.add(mesh);
  return mesh;
}

export function scatter(rng: () => number, n: number, rMin: number, rMax: number): Array<{ x: number; z: number; s: number; ry: number }> {
  const out: Array<{ x: number; z: number; s: number; ry: number }> = [];
  for (let i = 0; i < n; i++) {
    const a = rng() * Math.PI * 2;
    const r = rMin + rng() * (rMax - rMin);
    out.push({ x: Math.cos(a) * r, z: Math.sin(a) * r * 0.8, s: 0.7 + rng() * 0.7, ry: rng() * Math.PI * 2 });
  }
  return out;
}

/** Painted sign face with up to 3 script lines (Hebrew/Arabic/Latin safe). */
export function boardTexture(lines: Array<{ t: string; size: number; color: string }>): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = '#fbf4e4';
  g.fillRect(0, 0, 512, 256);
  g.strokeStyle = 'rgba(23,33,43,0.85)';
  g.lineWidth = 10;
  g.strokeRect(10, 10, 492, 236);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const ys = lines.length === 1 ? [128] : lines.length === 2 ? [86, 172] : [60, 128, 196];
  lines.forEach((l, i) => {
    g.font = `700 ${l.size}px "Baloo 2", "Mukta", sans-serif`;
    g.fillStyle = l.color;
    g.fillText(l.t, 256, ys[i]!);
  });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// ---- villagers ----

export interface CastDef { look: Look; x: number; z: number; ry?: number }

/** Create villagers via the engine, placed on the clearing floor. */
export function cast(ctx: SceneCtx, defs: CastDef[]): CharacterRig[] {
  return defs.map((d) => {
    const rig = ctx.makeCharacter(d.look);
    rig.root.position.set(d.x, ctx.heightAt(d.x, d.z), d.z);
    rig.root.rotation.y = d.ry ?? 0;
    ctx.root.add(rig.root);
    return rig;
  });
}

/** Idle life: gentle bob and facing drift so the crowd never looks frozen. */
export function idleCrowd(rigs: CharacterRig[], t: number, dt: number, seed = 0): void {
  rigs.forEach((r, i) => {
    r.update(t + i * 1.7 + seed, dt, 0);
    r.root.rotation.y += Math.sin(t * 0.4 + i * 2.1 + seed) * dt * 0.08;
  });
}

export const COATS = {
  marigold: '#f2a33a', indigo: '#23395d', leaf: '#3d7a57', kumkum: '#c8443a',
  teal: '#1f7a8c', plum: '#7a3b5a', olive: '#6b7a2e', cream: '#f3e6cf',
};
export const SKIN = { a: '#caa06a', b: '#8a5a34', c: '#e8b84a', d: '#5a7a5a' };

// ---- movie shots (scene-local coords; road runs along X at z ~= +radius) ----

function ease(k: number): number {
  const c = Math.min(1, Math.max(0, k));
  return c * c * (3 - 2 * c);
}

function mkShot(
  from: number, to: number,
  p0: THREE.Vector3, l0: THREE.Vector3, p1: THREE.Vector3, l1: THREE.Vector3, fov?: number,
): Shot {
  return {
    from, to,
    cam(t: number) {
      const k = ease((t - from) / Math.max(0.001, to - from));
      return {
        pos: new THREE.Vector3().lerpVectors(p0, p1, k),
        look: new THREE.Vector3().lerpVectors(l0, l1, k),
        fov,
      };
    },
  };
}

const V = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** Slow dolly toward the subject. */
export function pushShot(from: number, to: number, tx: number, tz: number, lookH: number, d0: number, d1: number, az = 0.5, h = 2.2): Shot {
  const dx = Math.sin(az), dz = Math.cos(az);
  return mkShot(from, to,
    V(tx + dx * d0, h + 0.6, tz + dz * d0), V(tx, lookH + 0.5, tz),
    V(tx + dx * d1, h, tz + dz * d1), V(tx, lookH, tz));
}

/** Start high and wide, swoop down to the action. */
export function craneShot(from: number, to: number, tx: number, tz: number, h0 = 9, h1 = 2.4, r0 = 16, r1 = 7, a = 0.6): Shot {
  return mkShot(from, to,
    V(tx + Math.sin(a) * r0, h0, tz + Math.cos(a) * r0), V(tx, 3, tz),
    V(tx + Math.sin(a) * r1, h1, tz + Math.cos(a) * r1), V(tx, 1.4, tz));
}

/** Arc around the subject. */
export function orbitShot(from: number, to: number, tx: number, tz: number, r: number, a0: number, a1: number, h = 2, lookH = 1.4): Shot {
  return mkShot(from, to,
    V(tx + Math.sin(a0) * r, h, tz + Math.cos(a0) * r), V(tx, lookH, tz),
    V(tx + Math.sin(a1) * r, h, tz + Math.cos(a1) * r), V(tx, lookH, tz));
}

/** Slide sideways along the road, subject crossing the frame. */
export function trackShot(from: number, to: number, x0: number, x1: number, z: number, h: number, lx: number, lz: number, lh = 1.4): Shot {
  return mkShot(from, to, V(x0, h, z), V(lx, lh + 0.4, lz), V(x1, h, z), V(lx, lh, lz));
}

/** Ground-level heroic angle with a slow creep. */
export function lowShot(from: number, to: number, px: number, pz: number, lx: number, lz: number, lh = 2.2): Shot {
  _a.set(px, 0.7, pz);
  _b.set(px + 1.2, 0.9, pz - 0.6);
  return mkShot(from, to, _a.clone(), V(lx, lh - 0.6, lz), _b.clone(), V(lx, lh, lz));
}
