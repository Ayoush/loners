import * as THREE from 'three';
import { mulberry32 } from '../../../noise.ts';

export interface KitHandle {
  object: THREE.Object3D;
  dispose(): void;
  stats?: Record<string, number>;
}

export type UpdateFn = (t: number, dt: number, focus: THREE.Vector3) => void;

/** Owns everything one builder creates. Dispose frees GPU, listeners and updates. */
export class KitScope {
  readonly group = new THREE.Group();
  private owned: { dispose(): void }[] = [];
  private updates: UpdateFn[] = [];

  /** Set by the host so lights() can bake a PMREM env map (needs a renderer). */
  renderer: THREE.WebGLRenderer | null = null;

  constructor(readonly scene: THREE.Scene, readonly seed = 1) {
    scene.add(this.group);
  }

  rng(salt: number): () => number {
    return mulberry32((this.seed * 2654435761 + salt * 40503) >>> 0);
  }

  track<T extends { dispose(): void }>(d: T): T {
    this.owned.push(d);
    return d;
  }

  add(o: THREE.Object3D): void {
    this.group.add(o);
  }

  onUpdate(fn: UpdateFn): void {
    this.updates.push(fn);
  }

  update(t: number, dt: number, focus: THREE.Vector3): void {
    for (const u of this.updates) u(t, dt, focus);
  }

  dispose(): void {
    this.scene.remove(this.group);
    this.group.traverse((o) => {
      const m = o as unknown as THREE.InstancedMesh;
      if (m.isInstancedMesh) m.dispose();
      else {
        const mesh = o as unknown as THREE.Mesh;
        if (mesh.isMesh) mesh.geometry.dispose();
      }
    });
    for (const d of this.owned) d.dispose();
    this.owned = [];
    this.updates = [];
  }
}

/** Merge simple non-indexed geometries with position/normal/uv(/color). */
export function mergeGeos(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const parts = geos.map((g) => g.toNonIndexed());
  let total = 0;
  for (const g of parts) total += g.attributes.position!.count;
  const pos = new Float32Array(total * 3);
  const nor = new Float32Array(total * 3);
  const uv = new Float32Array(total * 2);
  const hasColor = parts.every((g) => g.attributes.color);
  const col = hasColor ? new Float32Array(total * 3) : null;
  let o = 0;
  for (const g of parts) {
    const n = g.attributes.position!.count;
    pos.set(g.attributes.position!.array as Float32Array, o * 3);
    nor.set(g.attributes.normal!.array as Float32Array, o * 3);
    if (g.attributes.uv) uv.set(g.attributes.uv.array as Float32Array, o * 2);
    if (col) col.set(g.attributes.color!.array as Float32Array, o * 3);
    o += n;
    if (!geos.includes(g)) g.dispose();
  }
  for (const g of parts) g.dispose();
  for (const g of geos) g.dispose(); // inputs are consumed (callers pass clones)
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  if (col) out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return out;
}

export function shadowed<T extends THREE.Object3D>(o: T): T {
  o.traverse((c) => {
    const m = c as THREE.Mesh;
    if (m.isMesh && !(m.material as THREE.Material).transparent) {
      m.castShadow = true;
      m.receiveShadow = true;
    }
  });
  return o;
}
