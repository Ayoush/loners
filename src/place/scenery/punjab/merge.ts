import * as THREE from 'three';
import type { Kit } from '../common.ts';

// Minimal static-geometry merger: one mesh per material keeps draw calls low.
// All primitive geos carry position/normal/uv so they merge cleanly.

export function mergeGeos(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const parts = geos.map((g) => (g.index ? g.toNonIndexed() : g));
  let total = 0;
  for (const g of parts) total += g.attributes.position!.count;
  const pos = new Float32Array(total * 3);
  const nor = new Float32Array(total * 3);
  const uv = new Float32Array(total * 2);
  const hasCol = parts.every((g) => g.attributes.color);
  const col = hasCol ? new Float32Array(total * 3) : null;
  let o = 0;
  for (const g of parts) {
    const n = g.attributes.position!.count;
    pos.set(g.attributes.position!.array as Float32Array, o * 3);
    nor.set(g.attributes.normal!.array as Float32Array, o * 3);
    if (g.attributes.uv) uv.set(g.attributes.uv.array as Float32Array, o * 2);
    if (col) col.set(g.attributes.color!.array as Float32Array, o * 3);
    o += n;
  }
  for (const g of parts) if (g.index) g.dispose();
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  if (col) out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return out;
}

/** Collect transformed primitives, build one mesh. */
export class Batch {
  private geos: THREE.BufferGeometry[] = [];
  add(geo: THREE.BufferGeometry, m?: THREE.Matrix4): this {
    if (m) geo.applyMatrix4(m);
    this.geos.push(geo);
    return this;
  }
  box(w: number, h: number, d: number, m: THREE.Matrix4): this {
    return this.add(new THREE.BoxGeometry(w, h, d), m);
  }
  cyl(rt: number, rb: number, h: number, seg: number, m: THREE.Matrix4): this {
    return this.add(new THREE.CylinderGeometry(rt, rb, h, seg), m);
  }
  sph(r: number, w: number, h: number, m: THREE.Matrix4): this {
    return this.add(new THREE.SphereGeometry(r, w, h), m);
  }
  count(): number {
    return this.geos.length;
  }
  build(): THREE.BufferGeometry {
    const out = mergeGeos(this.geos);
    for (const g of this.geos) g.dispose();
    this.geos = [];
    return out;
  }
}

const SIG = (m: THREE.Mesh): string | null => {
  if (m.geometry.attributes.color) return null;
  const t = m.material as THREE.MeshStandardMaterial;
  const g = m.geometry;
  if (Array.isArray(t) || t.type !== 'MeshStandardMaterial' || t.vertexColors || t.transparent || t.alphaTest) return null;
  if (t.onBeforeCompile !== THREE.Material.prototype.onBeforeCompile || t.bumpMap || t.emissiveMap || t.normalMap) return null;
  if (!g.attributes.position || !g.attributes.normal || g.attributes.color) return null;
  // Plain-colour meshes share one vertex-coloured material per roughness/side/shadow combo.
  const tint = t.map || t.emissive.getHex() ? [t.color.getHex(), t.map?.uuid, t.emissive.getHex(), t.emissiveIntensity].join(',') : 'vc';
  return [tint, t.roughness, t.metalness, t.side, m.castShadow, m.receiveShadow].join('|');
};

/** Merge static plain meshes that share a material look (static meshes anywhere under the Kit group). Anything that moves or changes under tick() is left alone. */
export function mergeStatic(kit: Kit): void {
  const f = new THREE.Vector3();
  const sample = (): Map<THREE.Object3D, string> => {
    const out = new Map<THREE.Object3D, string>();
    kit.group.traverse((c) => {
      c.updateMatrix();
      const m = (c as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
      out.set(c, c.matrix.elements.join() + c.visible + (m && !Array.isArray(m) ? [m.emissiveIntensity, m.opacity, m.color?.getHex(), m.map?.offset.x, m.map?.offset.y].join() : ''));
    });
    return out;
  };
  kit.tick(0, 0.016, f);
  const a = sample();
  kit.tick(1.37, 0.016, f); kit.tick(2.9, 0.016, f);
  const b = sample();
  kit.group.updateMatrixWorld(true);
  const still = (o: THREE.Object3D): boolean => {
    for (let c: THREE.Object3D | null = o; c && c !== kit.group; c = c.parent) {
      if (a.get(c) !== b.get(c) || !c.matrixAutoUpdate || !c.visible) return false;
    }
    return true;
  };
  {
    const buckets = new Map<string, THREE.Mesh[]>();
    kit.group.traverse((c) => {
      const m = c as THREE.Mesh;
      if (!m.isMesh || (m as THREE.InstancedMesh).isInstancedMesh || m.children.length || !still(m)) return;
      const s = SIG(m);
      if (s) (buckets.get(s) ?? buckets.set(s, []).get(s)!).push(m);
    });
    for (const list of buckets.values()) {
      if (list.length < 2) continue;
      const vc = SIG(list[0]!)!.startsWith('vc');
      const geos = list.map((m) => {
        const g = m.geometry.clone();
        g.applyMatrix4(m.matrixWorld);
        if (vc) {
          const c = (m.material as THREE.MeshStandardMaterial).color, n = g.attributes.position!.count;
          const col = new Float32Array(n * 3);
          for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
          g.setAttribute('color', new THREE.BufferAttribute(col, 3));
        }
        return g;
      });
      let mat = list[0]!.material as THREE.Material;
      if (vc) {
        const o = mat as THREE.MeshStandardMaterial;
        mat = kit.track(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: o.roughness, metalness: o.metalness, side: o.side }));
      }
      const merged = new THREE.Mesh(mergeGeos(geos), mat);
      merged.castShadow = list[0]!.castShadow; merged.receiveShadow = list[0]!.receiveShadow;
      for (const g of geos) g.dispose();
      for (const m of list) m.parent!.remove(m);
      kit.group.add(merged);
      kit.track(merged.geometry);
    }
  }
}
