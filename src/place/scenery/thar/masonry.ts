import * as THREE from 'three';
import { KitScope, mergeGeos } from '../kit/scope.ts';

// Shared material set for all thar static architecture (one instance each,
// merged world-wide so the whole village is a handful of draw calls).
export interface Mats {
  sand: THREE.MeshStandardMaterial;   // worn sandstone, coursed
  honey: THREE.MeshStandardMaterial;  // honey plaster wash
  rose: THREE.MeshStandardMaterial;   // rose plaster wash
  white: THREE.MeshStandardMaterial;  // whitewash trim
  wood: THREE.MeshStandardMaterial;   // carved dark wood
  dark: THREE.MeshStandardMaterial;   // door/window insets
  mud: THREE.MeshStandardMaterial;    // mud walls
  thatch: THREE.MeshStandardMaterial; // hut thatch
  weave: THREE.MeshStandardMaterial;  // charpai weave
  cloth: THREE.MeshStandardMaterial;  // saddle cloth / awnings
  terra: THREE.MeshStandardMaterial;  // smooth terracotta (matkas)
  dome: THREE.MeshStandardMaterial;   // smooth ribbed honey sandstone (domes)
  jali: THREE.MeshStandardMaterial;   // lattice window screens
  doorA: THREE.MeshStandardMaterial;  // painted teal wood
  doorB: THREE.MeshStandardMaterial;  // painted maroon wood
  lamp: THREE.MeshStandardMaterial;   // warm lit window
}

export const mat4 = (
  x: number, y: number, z: number, ry = 0, s?: number | THREE.Vector3,
): THREE.Matrix4 => {
  const sv = s === undefined ? new THREE.Vector3(1, 1, 1)
    : typeof s === 'number' ? new THREE.Vector3(s, s, s) : s;
  return new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)),
    sv,
  );
};

/** Scale box UVs per face so coursed/bump textures keep world scale. */
function scaleBoxUV(g: THREE.BoxGeometry, w: number, h: number, d: number, s: number): void {
  const uv = g.attributes.uv as THREE.BufferAttribute;
  const dims: [number, number][] = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) {
    const [du, dv] = dims[f]!;
    for (let v = 0; v < 4; v++) {
      const i = f * 4 + v;
      uv.setXY(i, (uv.getX(i) * du) / s, (uv.getY(i) * dv) / s);
    }
  }
}

/** World-space static geometry bucketed by material, merged on build(). */
export class Static {
  private buckets = new Map<THREE.Material, THREE.BufferGeometry[]>();

  constructor(private scope: KitScope) {}

  add(geo: THREE.BufferGeometry, mat: THREE.Material, m: THREE.Matrix4): void {
    const g = geo.clone().applyMatrix4(m);
    const arr = this.buckets.get(mat);
    if (arr) arr.push(g);
    else this.buckets.set(mat, [g]);
  }

  box(mat: THREE.Material, w: number, h: number, d: number,
    x: number, y: number, z: number, ry = 0, uvWorld = 4): void {
    const g = new THREE.BoxGeometry(w, h, d);
    scaleBoxUV(g, w, h, d, uvWorld);
    this.add(g, mat, mat4(x, y, z, ry));
    g.dispose();
  }

  cyl(mat: THREE.Material, rt: number, rb: number, h: number, seg: number,
    x: number, y: number, z: number, ry = 0): void {
    const g = new THREE.CylinderGeometry(rt, rb, h, seg);
    this.add(g, mat, mat4(x, y, z, ry));
    g.dispose();
  }

  cone(mat: THREE.Material, r: number, h: number, seg: number,
    x: number, y: number, z: number): void {
    const g = new THREE.ConeGeometry(r, h, seg);
    this.add(g, mat, mat4(x, y, z));
    g.dispose();
  }

  torus(mat: THREE.Material, r: number, t: number, arc: number,
    x: number, y: number, z: number, ry = 0, rx = 0): void {
    const g = new THREE.TorusGeometry(r, t, 7, 14, arc);
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(x, y, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, 0)),
      new THREE.Vector3(1, 1, 1),
    );
    this.add(g, mat, m);
    g.dispose();
  }

  sph(mat: THREE.Material, r: number, x: number, y: number, z: number, sy = 1): void {
    const g = new THREE.SphereGeometry(r, 10, 8);
    this.add(g, mat, mat4(x, y, z, 0, new THREE.Vector3(1, sy, 1)));
    g.dispose();
  }

  lathe(mat: THREE.Material, pts: THREE.Vector2[], seg: number,
    x: number, y: number, z: number, s = 1): void {
    const g = new THREE.LatheGeometry(pts, seg);
    this.add(g, mat, mat4(x, y, z, 0, s));
    g.dispose();
  }

  /** Merge every bucket into one mesh per material. Returns draw count. */
  build(): number {
    let n = 0;
    for (const [mat, geos] of this.buckets) {
      if (!geos.length) continue;
      const merged = mergeGeos(geos);
      this.scope.track(merged);
      const mesh = new THREE.Mesh(merged, mat);
      mesh.castShadow = true; mesh.receiveShadow = true;
      this.scope.add(mesh);
      n++;
    }
    this.buckets.clear();
    return n;
  }
}

/** Onion dome profile: bulged ogee, not a cone on a cylinder. */
export function onionPts(r: number, h: number): THREE.Vector2[] {
  const pts: THREE.Vector2[] = [];
  const N = 12;
  for (let i = 0; i <= N; i++) {
    const a = i / N;
    const rr = r * Math.pow(Math.cos((a * Math.PI) / 2), 0.62) * (1 + 0.22 * Math.sin(a * Math.PI));
    const yy = h * Math.pow(Math.sin((a * Math.PI) / 2), 0.85);
    pts.push(new THREE.Vector2(Math.max(rr, 0.001), yy));
  }
  pts.push(new THREE.Vector2(0.001, h * 1.02));
  return pts;
}

/** Turned pillar profile with base rings and capital. */
export function pillarPts(r: number, h: number): THREE.Vector2[] {
  return [
    new THREE.Vector2(r * 1.6, 0), new THREE.Vector2(r * 1.6, h * 0.07),
    new THREE.Vector2(r * 0.95, h * 0.13), new THREE.Vector2(r * 0.9, h * 0.3),
    new THREE.Vector2(r * 1.0, h * 0.55), new THREE.Vector2(r * 0.9, h * 0.72),
    new THREE.Vector2(r * 1.05, h * 0.82), new THREE.Vector2(r * 1.5, h * 0.9),
    new THREE.Vector2(r * 1.5, h * 0.97), new THREE.Vector2(r * 1.7, h),
    new THREE.Vector2(0.001, h),
  ];
}

/** Stair prism with two sub-treads: tread along +x, rise +y, width along z. */
export function stepGeo(tread: number, rise: number, width: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(0, 0); s.lineTo(tread, 0); s.lineTo(tread, rise / 2);
  s.lineTo(tread / 2, rise / 2); s.lineTo(tread / 2, rise); s.lineTo(0, rise);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: width, bevelEnabled: false });
  g.translate(-tread / 2, 0, -width / 2);
  return g;
}

export function instanced(
  scope: KitScope, geo: THREE.BufferGeometry, mat: THREE.Material,
  mats: THREE.Matrix4[], colors?: THREE.Color[], shadows = true,
): THREE.InstancedMesh {
  scope.track(geo); scope.track(mat);
  const im = new THREE.InstancedMesh(geo, mat, Math.max(1, mats.length));
  im.count = mats.length;
  mats.forEach((m, i) => {
    im.setMatrixAt(i, m);
    if (colors) im.setColorAt(i, colors[i % colors.length]!);
  });
  im.instanceMatrix.needsUpdate = true;
  if (im.instanceColor) im.instanceColor.needsUpdate = true;
  im.castShadow = shadows; im.receiveShadow = true;
  im.frustumCulled = false;
  scope.add(im);
  return im;
}

/** Distance from (x,z) to segment (ax,az)-(bx,bz). */
export function distSeg(
  x: number, z: number, ax: number, az: number, bx: number, bz: number,
): number {
  const dx = bx - ax, dz = bz - az;
  const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x - (ax + dx * t), z - (az + dz * t));
}
