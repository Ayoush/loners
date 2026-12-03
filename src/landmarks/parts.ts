import * as THREE from 'three';

// Coloured-primitive batcher: every landmark is merged into ONE geometry with
// a per-vertex colour attribute, so it draws in a single call with the shared
// clay material. Builders place chunky primitives; finish() normalises the
// result to unit height (base y=0, top y=1, footprint <= 1.1).

export type Hex = string; // '#rrggbb'

export function hex(h: Hex): [number, number, number] {
  const n = parseInt(h.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

/** Paints read pale under the bright sun, so every batch colour is pushed
    ~20% more saturated here; near-whites clamp to #efe6d6, never brighter. */
function vivid(r: number, g: number, b: number): [number, number, number] {
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
  const l = (mx + mn) / 2, d = mx - mn;
  if (d > 1e-6) {
    let s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
    let h = 0;
    if (mx === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
    else if (mx === g) h = ((b - r) / d + 2) / 6;
    else h = ((r - g) / d + 4) / 6;
    s = Math.min(1, s * 1.22 + 0.03);
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    const f = (t: number): number => {
      let tt = t;
      if (tt < 0) tt += 1;
      if (tt > 1) tt -= 1;
      if (tt < 1 / 6) return p + (q - p) * 6 * tt;
      if (tt < 1 / 2) return q;
      if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
      return p;
    };
    r = f(h + 1 / 3); g = f(h); b = f(h - 1 / 3);
  }
  return [Math.min(r, 0xef / 255), Math.min(g, 0xe6 / 255), Math.min(b, 0xd6 / 255)];
}

export interface At {
  x?: number; y?: number; z?: number;
  rx?: number; ry?: number; rz?: number;
  sx?: number; sy?: number; sz?: number;
}

export function mat4(o: At = {}): THREE.Matrix4 {
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0));
  return new THREE.Matrix4().compose(
    new THREE.Vector3(o.x ?? 0, o.y ?? 0, o.z ?? 0),
    q,
    new THREE.Vector3(o.sx ?? 1, o.sy ?? 1, o.sz ?? 1),
  );
}

export class Batch {
  parts: { geo: THREE.BufferGeometry; open: boolean }[] = [];
  tris = 0;
  /** Pre-painted geometry (vertex colours already set): merged as-is. */
  raw(geo: THREE.BufferGeometry, m?: THREE.Matrix4): this {
    if (m) geo.applyMatrix4(m);
    const n = geo.attributes.position!.count;
    if (!geo.attributes.color) {
      const col = new Float32Array(n * 3).fill(1);
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    }
    this.tris += (geo.index ? geo.index.count : n) / 3;
    this.parts.push({ geo, open: false });
    return this;
  }
  /** Smooth root-rope: a tube along control points, for woven bridges. */
  tube(pts: [number, number, number][], radius: number, color: Hex, segs = 12, o: At = {}): this {
    const curve = new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
    return this.add(new THREE.TubeGeometry(curve, segs, radius, 5), color, mat4(o));
  }
  add(geo: THREE.BufferGeometry, color: Hex, m?: THREE.Matrix4, open = false): this {
    if (m) geo.applyMatrix4(m);
    const [r, g, b] = vivid(...hex(color));
    const n = geo.attributes.position!.count;
    const col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { col[i * 3] = r; col[i * 3 + 1] = g; col[i * 3 + 2] = b; }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.tris += (geo.index ? geo.index.count : n) / 3;
    this.parts.push({ geo, open });
    return this;
  }
  box(w: number, h: number, d: number, color: Hex, o: At = {}): this {
    return this.add(new THREE.BoxGeometry(w, h, d), color, mat4(o));
  }
  cyl(rt: number, rb: number, h: number, seg: number, color: Hex, o: At = {}): this {
    return this.add(new THREE.CylinderGeometry(rt, rb, h, seg), color, mat4(o));
  }
  sph(r: number, color: Hex, ws: number, hs: number, o: At = {}): this {
    return this.add(new THREE.SphereGeometry(r, ws, hs), color, mat4(o));
  }
  cone(r: number, h: number, seg: number, color: Hex, o: At = {}): this {
    return this.add(new THREE.ConeGeometry(r, h, seg), color, mat4(o));
  }
  lathe(pts: THREE.Vector2[], seg: number, color: Hex, o: At = {}, open = false): this {
    return this.add(new THREE.LatheGeometry(pts, seg), color, mat4(o), open);
  }
  /** Onion dome profile: base radius r at y=0, closed tip at y=h. */
  dome(r: number, h: number, color: Hex, seg: number, o: At = {}, bulge = 0.32): this {
    const pts: THREE.Vector2[] = [];
    const N = 7;
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      const rad = Math.max(0.001, r * (1 - Math.pow(t, 2.4)) * (1 + bulge * Math.sin(Math.PI * Math.min(1, t * 1.35))));
      pts.push(new THREE.Vector2(rad, t * h));
    }
    return this.lathe(pts, seg, color, o);
  }
  /** Bell stupa profile: base radius r at y=0, tip at y=h. */
  bell(r: number, h: number, color: Hex, seg: number, o: At = {}): this {
    return this.lathe([
      new THREE.Vector2(r, 0), new THREE.Vector2(r * 1.02, h * 0.25),
      new THREE.Vector2(r * 0.8, h * 0.55), new THREE.Vector2(r * 0.45, h * 0.8),
      new THREE.Vector2(r * 0.18, h * 0.92), new THREE.Vector2(0.001, h),
    ], seg, color, o);
  }
}

/** Merge a batch into one vertex-coloured geometry, normalised to unit height. */
export function finish(b: Batch): THREE.BufferGeometry {
  const list = b.parts.map((p) => (p.geo.index ? p.geo.toNonIndexed() : p.geo));
  let total = 0;
  for (const g of list) total += g.attributes.position!.count;
  const pos = new Float32Array(total * 3);
  const nor = new Float32Array(total * 3);
  const uv = new Float32Array(total * 2);
  const col = new Float32Array(total * 3);
  let o = 0;
  for (const g of list) {
    const n = g.attributes.position!.count;
    pos.set(g.attributes.position!.array as Float32Array, o * 3);
    nor.set(g.attributes.normal!.array as Float32Array, o * 3);
    if (g.attributes.uv) uv.set(g.attributes.uv!.array as Float32Array, o * 2);
    col.set(g.attributes.color!.array as Float32Array, o * 3);
    o += n;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  out.computeBoundingBox();
  const bb = out.boundingBox!;
  const size = new THREE.Vector3();
  bb.getSize(size);
  const s = 1 / Math.max(1e-6, size.y);
  out.translate(-(bb.min.x + bb.max.x) / 2, -bb.min.y, -(bb.min.z + bb.max.z) / 2);
  out.scale(s, s, s);
  // Footprint guard: squeeze x/z only (y already unit) so wide designs still fit.
  out.computeBoundingBox();
  const b2 = out.boundingBox!;
  const f = Math.max(b2.max.x - b2.min.x, b2.max.z - b2.min.z);
  if (f > 1.1) {
    const k = 1.1 / f;
    out.scale(k, 1, k);
    out.computeBoundingBox();
    const b3 = out.boundingBox!;
    out.translate(-(b3.min.x + b3.max.x) / 2, 0, -(b3.min.z + b3.max.z) / 2);
  }
  out.computeBoundingBox();
  out.computeBoundingSphere();
  return out;
}

/** Signed volume of a closed part; negative means inside-out winding. */
export function signedVolume(geo: THREE.BufferGeometry): number {
  const p = geo.attributes.position!.array as Float32Array;
  const idx = geo.index;
  const ax = (i: number): number => p[i * 3]!;
  const ay = (i: number): number => p[i * 3 + 1]!;
  const az = (i: number): number => p[i * 3 + 2]!;
  let v = 0;
  if (idx) {
    for (let i = 0; i < idx.count; i += 3) {
      const a = idx.getX(i), b2 = idx.getX(i + 1), c = idx.getX(i + 2);
      v += ax(a) * (ay(b2) * az(c) - az(b2) * ay(c))
        - ay(a) * (ax(b2) * az(c) - az(b2) * ax(c))
        + az(a) * (ax(b2) * ay(c) - ay(b2) * ax(c));
    }
  } else {
    const n = p.length / 3;
    for (let i = 0; i < n; i += 3) {
      const a = i, b2 = i + 1, c = i + 2;
      v += ax(a) * (ay(b2) * az(c) - az(b2) * ay(c))
        - ay(a) * (ax(b2) * az(c) - az(b2) * ax(c))
        + az(a) * (ax(b2) * ay(c) - ay(b2) * ax(c));
    }
  }
  return v / 6;
}

/** DEV-only sanity: winding, unit height, footprint, triangle budget. */
export function devCheck(id: string, b: Batch, merged: THREE.BufferGeometry): void {
  for (const p of b.parts) {
    if (!p.open && signedVolume(p.geo) <= 0) console.assert(false, `[landmarks] ${id}: inside-out part`);
  }
  const bb = merged.boundingBox!;
  const sx = bb.max.x - bb.min.x, sy = bb.max.y - bb.min.y, sz = bb.max.z - bb.min.z;
  console.assert(Math.abs(bb.min.y) < 0.01, `[landmarks] ${id}: base ${bb.min.y}`);
  console.assert(Math.abs(sy - 1) < 0.02, `[landmarks] ${id}: height ${sy}`);
  console.assert(Math.max(sx, sz) <= 1.12, `[landmarks] ${id}: footprint ${sx} x ${sz}`);
  const cap = id === 'rootbridge' || id === 'kizhi' ? 6000 : 4000;
  console.assert(b.tris <= cap, `[landmarks] ${id}: tris ${b.tris}`);
}
