// Brazil shared builders: clay material cache, vertex-colour merge helpers,
// and the instanced flora that dresses the road. All geometries/materials
// here are module-level shared caches: scenes never dispose them.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const mats = new Map<string, THREE.MeshStandardMaterial>();
/** Shared clay material per colour; never disposed. */
export function clayMat(color: string): THREE.MeshStandardMaterial {
  let m = mats.get(color);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0 });
    mats.set(color, m);
  }
  return m;
}

const vcolMat = new Map<string, THREE.MeshStandardMaterial>();
/** Shared vertex-colour clay material (per-geometry paint); never disposed. */
export function paintMat(key: string, opts?: Partial<THREE.MeshStandardMaterialParameters>): THREE.MeshStandardMaterial {
  let m = vcolMat.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0, ...opts });
    vcolMat.set(key, m);
  }
  return m;
}

/** Paint every vertex of a geometry one colour (for merged multi-part props). */
export function paint(g: THREE.BufferGeometry, color: string): THREE.BufferGeometry {
  const c = new THREE.Color(color);
  const n = g.attributes.position!.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return g;
}

export interface PlaceOpts { rx?: number; ry?: number; rz?: number }
/** Bake scale + rotation (about the part's own centre) + translation. */
export function xform(
  g: THREE.BufferGeometry, x: number, y: number, z: number,
  sx = 1, sy?: number, sz?: number, ry = 0, o: PlaceOpts = {},
): THREE.BufferGeometry {
  const m = new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(o.rx ?? 0, o.ry ?? ry, o.rz ?? 0)),
    new THREE.Vector3(sx, sy ?? sx, sz ?? sx),
  );
  g.applyMatrix4(m);
  return g;
}

export function ball(r: number, w = 10, h = 8): THREE.SphereGeometry {
  return new THREE.SphereGeometry(r, w, h);
}

/** One merged mesh from painted parts; 1 draw call. Caller owns the merged geometry. */
export function mergedMesh(parts: THREE.BufferGeometry[], matKey = 'br-prop'): THREE.Mesh {
  const g = mergeGeometries(parts.map((p) => (p.index ? p.toNonIndexed() : p)), false)!;
  parts.forEach((p) => p.dispose());
  const mesh = new THREE.Mesh(g, paintMat(matKey));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

// ---------- instanced flora ----------

interface FloraItem { x: number; y: number; z: number; s: number; ry: number; c?: THREE.Color }

const geoCache = new Map<string, THREE.BufferGeometry>();
function trunkGeo(): THREE.BufferGeometry {
  let g = geoCache.get('trunk');
  if (!g) {
    g = new THREE.CylinderGeometry(0.14, 0.24, 2.6, 7);
    g.translate(0, 1.3, 0);
    geoCache.set('trunk', g);
  }
  return g;
}
function canopyGeo(): THREE.BufferGeometry {
  let g = geoCache.get('canopy');
  if (!g) {
    g = new THREE.IcosahedronGeometry(1.5, 1);
    g.scale(1, 0.75, 1);
    geoCache.set('canopy', g);
  }
  return g;
}
function palmTrunkGeo(): THREE.BufferGeometry {
  let g = geoCache.get('palmTrunk');
  if (!g) {
    g = new THREE.CylinderGeometry(0.11, 0.2, 6.4, 7);
    g.translate(0, 3.2, 0);
    const p = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      p.setX(i, p.getX(i) + Math.sin(y * 1.1) * 0.22);
    }
    g.computeVertexNormals();
    geoCache.set('palmTrunk', g);
  }
  return g;
}
function frondGeo(): THREE.BufferGeometry {
  let g = geoCache.get('frond');
  if (!g) {
    // a full crown: 7 drooping fronds around the trunk top
    const parts: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 7; i++) {
      const f = new THREE.SphereGeometry(1.7, 7, 4, 0, Math.PI * 2, 0, 1.0);
      f.scale(1, 0.30, 0.5);
      f.translate(0, -0.4, 1.6);
      f.rotateX(0.5);
      f.rotateY((i / 7) * Math.PI * 2);
      parts.push(f.toNonIndexed());
    }
    const top = new THREE.SphereGeometry(0.5, 7, 5);
    top.translate(0, 0.2, 0);
    parts.push(top.toNonIndexed());
    g = mergeGeometries(parts, false)!;
    parts.forEach((p) => p.dispose());
    g.translate(0, 6.3, 0);
    geoCache.set('frond', g);
  }
  return g;
}
function tuftGeo(): THREE.BufferGeometry {
  let g = geoCache.get('tuft');
  if (!g) {
    const a = new THREE.ConeGeometry(0.32, 0.9, 5);
    a.translate(0, 0.45, 0);
    g = a;
    geoCache.set('tuft', g);
  }
  return g;
}
function nutGeo(): THREE.BufferGeometry {
  let g = geoCache.get('nut');
  if (!g) {
    g = new THREE.SphereGeometry(0.22, 8, 6);
    geoCache.set('nut', g);
  }
  return g;
}

function inst(
  root: THREE.Group, geo: THREE.BufferGeometry, color: string | [string, string],
  items: FloraItem[], shadow: boolean,
): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(geo, clayMat(typeof color === 'string' ? color : color[0]), items.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const c0 = new THREE.Color(typeof color === 'string' ? color : color[0]);
  const c1 = new THREE.Color(typeof color === 'string' ? color : color[1]);
  const c = new THREE.Color();
  items.forEach((it, i) => {
    e.set(0, it.ry, 0);
    q.setFromEuler(e);
    m.compose(new THREE.Vector3(it.x, it.y, it.z), q, new THREE.Vector3(it.s, it.s, it.s));
    mesh.setMatrixAt(i, m);
    mesh.setColorAt(i, it.c ?? c.copy(c0).lerp(c1, (i * 0.61803) % 1));
  });
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.castShadow = shadow;
  mesh.receiveShadow = true;
  root.add(mesh);
  return mesh;
}

/** Dress a 200 m road stretch (|z| 4..60) with Atlantic forest: coconut palms
 *  near the road, kapok/rubber giants behind, red pau-brasil trunks dotted in,
 *  bushes, grass and fallen coconuts. ~8 draw calls. */
export function flora(
  root: THREE.Group, x0: number, x1: number, rng: () => number,
  heightAt: (x: number, z: number) => number,
): void {
  const palmT: FloraItem[] = [], fronds: FloraItem[] = [], nuts: FloraItem[] = [];
  const trunks: FloraItem[] = [], canopies: FloraItem[] = [];
  const redTrunks: FloraItem[] = [], redCan: FloraItem[] = [];
  const bush: FloraItem[] = [], tuft: FloraItem[] = [];
  const greens = ['#2f7d32', '#3f9142', '#57a83e', '#2c6b30'];
  for (let x = x0; x <= x1; x += 2.5) {
    const side = rng() < 0.5 ? -1 : 1;
    const lane = rng();
    if (lane < 0.42) {
      // coconut palm close to the road
      const z = side * (5 + rng() * 12);
      const s = 0.8 + rng() * 0.7;
      palmT.push({ x, y: heightAt(x, z), z, s, ry: rng() * 6.28 });
      fronds.push({ x, y: heightAt(x, z), z, s, ry: rng() * 6.28 });
      if (rng() < 0.5) {
        nuts.push({
          x: x + (rng() - 0.5) * 2, y: heightAt(x, z) + 0.22, z: z + (rng() - 0.5) * 2,
          s: 0.8 + rng() * 0.5, ry: rng() * 6.28,
        });
      }
    } else if (lane < 0.72) {
      // forest giant further back
      const z = side * (17 + rng() * 30);
      const s = 1 + rng() * 1.3;
      const red = rng() < 0.18; // pau-brasil: red trunk, gold-green crown
      (red ? redTrunks : trunks).push({ x, y: heightAt(x, z), z, s, ry: rng() * 6.28 });
      const n = 2 + Math.floor(rng() * 2);
      for (let k = 0; k < n; k++) {
        (red ? redCan : canopies).push({
          x: x + (rng() - 0.5) * 4 * s, y: heightAt(x, z) + (2.6 + rng() * 1.6) * s,
          z: z + (rng() - 0.5) * 4 * s, s: s * (0.9 + rng() * 0.7), ry: rng() * 6.28,
          c: new THREE.Color(greens[Math.floor(rng() * greens.length)]!),
        });
      }
    } else {
      // undergrowth both sides
      const z = side * (4.5 + rng() * 20);
      if (rng() < 0.5) bush.push({ x, y: heightAt(x, z), z, s: 0.7 + rng() * 1.1, ry: rng() * 6.28 });
      else tuft.push({ x, y: heightAt(x, z), z, s: 0.8 + rng() * 1.2, ry: rng() * 6.28 });
    }
  }
  const all: THREE.InstancedMesh[] = [];
  if (palmT.length) all.push(inst(root, palmTrunkGeo(), '#7a6a52', palmT, true));
  if (fronds.length) all.push(inst(root, frondGeo(), ['#2f7d32', '#57a83e'], fronds, true));
  if (nuts.length) all.push(inst(root, nutGeo(), ['#7a5a2e', '#a8832e'], nuts, false));
  if (trunks.length) all.push(inst(root, trunkGeo(), '#6b4a30', trunks, true));
  if (canopies.length) all.push(inst(root, canopyGeo(), '#3f9142', canopies, true));
  if (redTrunks.length) all.push(inst(root, trunkGeo(), '#a83a2e', redTrunks, true));
  if (redCan.length) all.push(inst(root, canopyGeo(), '#6aaa4f', redCan, true));
  if (bush.length) all.push(inst(root, canopyGeo(), ['#2c6b30', '#66b352'], bush.map((b) => ({ ...b, s: b.s * 0.45 })), false));
  if (tuft.length) all.push(inst(root, tuftGeo(), ['#2f6b33', '#7cc243'], tuft, false));
  void all;
}

/** A ring of palms + undergrowth around a scene clearing (radius r..r+12). ~4 calls. */
export function grove(
  root: THREE.Group, rng: () => number, heightAt: (x: number, z: number) => number,
  r: number, n = 14,
): THREE.InstancedMesh[] {
  const palmT: FloraItem[] = [], fronds: FloraItem[] = [];
  const trunks: FloraItem[] = [], canopies: FloraItem[] = [];
  const bush: FloraItem[] = [];
  const greens = ['#2f7d32', '#3f9142', '#57a83e'];
  for (let i = 0; i < n; i++) {
    const a = rng() * Math.PI * 2;
    const d = r + 3 + rng() * 11;
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (z > 4) continue; // the road side stays open for cameras and the walk-in
    const y = heightAt(x, z);
    if (rng() < 0.55) {
      const s = 0.8 + rng() * 0.7;
      palmT.push({ x, y, z, s, ry: rng() * 6.28 });
      fronds.push({ x, y, z, s, ry: rng() * 6.28 });
    } else {
      const s = 1 + rng() * 0.9;
      trunks.push({ x, y, z, s, ry: rng() * 6.28 });
      for (let k = 0; k < 2; k++) {
        canopies.push({
          x: x + (rng() - 0.5) * 3, y: y + (2.6 + rng() * 1.4) * s, z: z + (rng() - 0.5) * 3,
          s: s * (0.9 + rng() * 0.6), ry: rng() * 6.28,
          c: new THREE.Color(greens[Math.floor(rng() * greens.length)]!),
        });
      }
      if (rng() < 0.6) bush.push({ x: x + 2, y: heightAt(x + 2, z + 1), z: z + 1, s: 0.5 + rng() * 0.6, ry: rng() * 6.28 });
    }
  }
  // scene dressing never casts (the clearing casters ground it); saves shadow calls
  const out: THREE.InstancedMesh[] = [];
  if (palmT.length) out.push(inst(root, palmTrunkGeo(), '#7a6a52', palmT, false));
  if (fronds.length) out.push(inst(root, frondGeo(), ['#2f7d32', '#57a83e'], fronds, false));
  if (trunks.length) out.push(inst(root, trunkGeo(), '#6b4a30', trunks, false));
  if (canopies.length) out.push(inst(root, canopyGeo(), '#3f9142', canopies, false));
  if (bush.length) out.push(inst(root, canopyGeo(), ['#2c6b30', '#66b352'], bush.map((b) => ({ ...b, s: b.s * 0.45 })), false));
  return out;
}

/** A still water disc (pond, river inlet, sea edge). 1 call. */
export function pond(root: THREE.Group, x: number, y: number, z: number, r: number, color = '#2f8aa0'): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.CircleGeometry(r, 28), clayMat(color));
  m.rotation.x = -Math.PI / 2;
  m.position.set(x, y, z);
  m.receiveShadow = true;
  root.add(m);
  return m;
}

/** Far silhouettes: a Sugarloaf-style dome, hazy forest ridge and sea glint. 3 calls. */
export function horizon(root: THREE.Group): void {
  const ridge = new THREE.Mesh(
    paint(new THREE.CylinderGeometry(60, 90, 14, 24, 1), '#5a8a7a'),
    paintMat('br-horizon'),
  );
  ridge.position.set(-40, -4, -150);
  ridge.scale.set(1.6, 1, 0.5);
  const dome = new THREE.Mesh(
    paint(new THREE.SphereGeometry(22, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2), '#4a7a68'),
    paintMat('br-horizon'),
  );
  dome.position.set(70, -2, -140);
  dome.scale.set(1, 1.5, 1);
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(500, 120), clayMat('#7fc3d8'));
  sea.rotation.x = -Math.PI / 2;
  sea.position.set(0, -1.5, -220);
  root.add(ridge, dome, sea);
}
