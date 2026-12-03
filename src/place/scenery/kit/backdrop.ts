import * as THREE from 'three';
import { KitScope, KitHandle, mergeGeos } from './scope.ts';
import { mulberry32, ridged3 } from '../../../noise.ts';

export type HorizonKind =
  | 'hills' | 'mountains' | 'mesa' | 'dunes' | 'sea' | 'city' | 'forest' | 'plain';

export interface BackdropOpts {
  kind: HorizonKind;
  seed?: number;
  colors: [string, string, string]; // near, mid, far silhouette colours
  treeLine?: boolean; // rounded clay canopy clusters sitting on the ridges
  houses?: boolean;   // tiny toy houses + fields on the nearest ring (default true)
}

interface Profile {
  dist: [number, number, number];
  heights: [number, number, number];
  octaves: number;
  quant?: number; // mesa/city: step the ridge heights into flat tops / blocks
  snow?: boolean; // mountains: pale crest tint
  trees: [number, number]; // clump counts on near/mid rings
  aerial: [number, number]; // haze lerp toward the next ring
}

function profile(kind: HorizonKind): Profile {
  switch (kind) {
    case 'mountains': return { dist: [80, 135, 220], heights: [26, 38, 48], octaves: 5, snow: true, trees: [70, 40], aerial: [0.12, 0.42] };
    case 'mesa': return { dist: [78, 130, 210], heights: [13, 19, 25], octaves: 2, quant: 3, trees: [60, 30], aerial: [0.1, 0.4] };
    case 'dunes': return { dist: [78, 130, 210], heights: [7, 10, 13], octaves: 2, trees: [0, 0], aerial: [0.1, 0.4] };
    case 'sea': return { dist: [85, 150, 240], heights: [2, 3, 5], octaves: 2, trees: [0, 0], aerial: [0.2, 0.5] };
    case 'city': return { dist: [76, 130, 210], heights: [7, 12, 16], octaves: 2, quant: 9, trees: [26, 0], aerial: [0.14, 0.45] };
    case 'forest': return { dist: [76, 125, 200], heights: [10, 16, 22], octaves: 4, trees: [200, 110], aerial: [0.1, 0.38] };
    case 'plain': return { dist: [80, 140, 220], heights: [4, 7, 11], octaves: 2, trees: [70, 36], aerial: [0.18, 0.48] };
    case 'hills':
    default: return { dist: [78, 130, 210], heights: [15, 22, 26], octaves: 4, trees: [120, 60], aerial: [0.08, 0.38] };
  }
}

/** Palette-tinted soft layered silhouettes with far tree clumps sitting on the ridge. */
export function backdrop(scope: KitScope, o: BackdropOpts): KitHandle {
  const group = new THREE.Group();
  const prof = profile(o.kind);
  const rndBase = (o.seed ?? 1) * 3.7;
  const cols = o.colors.map((c) => new THREE.Color(c));
  // Far crests dissolve into the scene fog so no hard white strip forms where
  // a pale ridge meets the sky. lights() runs before backdrop() everywhere.
  const fogC = scope.scene.fog instanceof THREE.Fog ? scope.scene.fog.color.clone() : null;
  const crest = (r: number): THREE.Color => {
    const c = cols[r]!.clone();
    if (fogC && r > 0) c.lerp(fogC, r === 1 ? prof.aerial[1]! : prof.aerial[0]! + 0.35);
    // Far crests melt into the haze: tinted, never glowing white.
    if (r === 2) { if (fogC) c.lerp(fogC, 0.25); c.multiplyScalar(0.92); }
    return c;
  };
  const segs = 180;
  const ridgeH: number[][] = [];
  const shellGeos: THREE.BufferGeometry[] = [];
  for (let r = 0; r < 3; r++) {
    const D = prof.dist[r]!, H = prof.heights[r]!;
    const pos: number[] = [], col: number[] = [], idx: number[] = [];
    const hs: number[] = [];
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      const x = Math.cos(a), z = Math.sin(a);
      // Ridged noise around the circle: seamless because sampled on (cos, sin).
      const n = ridged3(x * 1.4 + 7 + r * 13 + rndBase, r * 5.1, z * 1.4 + rndBase, prof.octaves);
      const n2 = ridged3(x * 3.1 + r * 3, 9.2, z * 3.1, 2);
      let f = 0.25 + 0.75 * n + 0.18 * n2;
      if (prof.quant) f = Math.round(f * prof.quant) / prof.quant; // mesa tops / city blocks
      let h = H * f - (o.kind === 'sea' ? 0.5 : 3);
      if (o.kind === 'city' && r === 0) h = 2.5 + Math.round(n * 4) / 4 * H; // skyline blocks
      if (o.kind === 'sea') h = Math.max(0.4, h);
      hs.push(h);
      const skirt = -6;
      const vi = pos.length / 3;
      // Skirt reaches past the next ring's foot so rings overlap with no
      // see-through gap to the bright below-horizon sky.
      const skirtD = r < 2 ? prof.dist[r + 1]! + 8 : D + 90;
      pos.push(x * skirtD, skirt, z * skirtD, x * (D - 4), h, z * (D - 4));
      const c = crest(r);
      if (prof.snow && h > H * 0.45) c.lerp(new THREE.Color('#eef2f6'), 0.55); // snowcaps
      // Outer foot is foothill shadow (dark, fog-tinted); inner crest dissolves
      // into the haze. Long skirts then read as foothills, not a white slope.
      const foot = c.clone().multiplyScalar(0.5);
      if (fogC) foot.lerp(fogC, 0.3);
      col.push(foot.r, foot.g, foot.b, c.r, c.g, c.b);
      if (i < segs) { const b = vi; idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); }
    }
    ridgeH.push(hs);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    shellGeos.push(g);
  }
  let calls = 0;
  let triTotal = 0;
  // Apron: ground-hugging ring closing the gap between the 60 m ground edge
  // and the near ridge foot, so no sky-coloured strip shows at ridge tops.
  {
    const inner = 52, outer = prof.dist[0]! - 2;
    const g = new THREE.RingGeometry(inner, outer, 96, 1);
    g.rotateX(-Math.PI / 2);
    g.translate(0, -0.55, 0);
    const near = cols[0]!.clone().multiplyScalar(0.8);
    const p = g.attributes.position as THREE.BufferAttribute;
    const col = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const r = Math.hypot(p.getX(i), p.getZ(i));
      const f = Math.min(1, Math.max(0, (r - inner) / (outer - inner)));
      const c = near.clone().lerp(cols[0]!, f);
      col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    shellGeos.push(g);
  }
  // One shell mesh for the 3 ridges + apron (same unlit material): 1 call.
  {
    const merged = scope.track(mergeGeos(shellGeos));
    const m = scope.track(new THREE.MeshBasicMaterial({ vertexColors: true, fog: true, side: THREE.DoubleSide }));
    const mesh = new THREE.Mesh(merged, m);
    mesh.frustumCulled = false;
    group.add(mesh);
    calls++;
    triTotal += Math.round(merged.attributes.position!.count / 3);
  }
  // Tree clumps: rounded light-to-mid green clay canopies sitting ON the near
  // and mid ridge silhouettes, sunk a third into the crest, aerial-tinted.
  const wantTrees = o.treeLine ?? true;
  if (wantTrees && (prof.trees[0] > 0 || prof.trees[1] > 0)) {
    const rnd = scope.rng((o.seed ?? 1) * 91 + 5);
    // Ridge trees lean on the palette so they sit IN the ridge, not as dark
    // cut-outs floating above it; the aerial lerp melts them into the haze.
    const leafBase = new THREE.Color('#4a7a3c').lerp(cols[0]!, 0.62).lerp(cols[1]!, 0.2);
    const blob = clayBlob();
    scope.track(blob);
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, fog: true });
    scope.track(mat);
    const mats: THREE.Matrix4[] = [], tint: THREE.Color[] = [];
    const put = (ring: number, count: number, aerial: number): void => {
      const D = prof.dist[ring]!, hs = ridgeH[ring]!;
      for (let i = 0; i < count; i++) {
        const f = rnd() * segs;
        const i0 = Math.floor(f), ft = f - i0;
        const h = hs[i0]! + (hs[Math.min(segs, i0 + 1)]! - hs[i0]!) * ft;
        const a = (f / segs) * Math.PI * 2 + (rnd() - 0.5) * 0.02;
        const rr = D - 4 + (rnd() - 0.5) * 3;
        const s = 2.2 + rnd() * (ring === 0 ? 2.2 : 3.2);
        mats.push(new THREE.Matrix4().compose(
          new THREE.Vector3(Math.cos(a) * rr, h - s * 0.48 + (rnd() - 0.5) * 0.8, Math.sin(a) * rr),
          new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rnd() * Math.PI, 0)),
          new THREE.Vector3(s, s * (0.55 + rnd() * 0.25), s)));
        tint.push(leafBase.clone()
          .offsetHSL((rnd() - 0.5) * 0.03, (rnd() - 0.5) * 0.08, (rnd() - 0.5) * 0.09)
          .lerp(cols[Math.min(2, ring + 1)]!, Math.min(0.75, aerial + 0.15)));
      }
    };
    put(0, prof.trees[0], prof.aerial[0]);
    put(1, prof.trees[1], prof.aerial[1]);
    const im = new THREE.InstancedMesh(blob, mat, mats.length);
    mats.forEach((mm, i) => { im.setMatrixAt(i, mm); im.setColorAt(i, tint[i]!); });
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    im.frustumCulled = false;
    group.add(im);
    calls++;
    triTotal += mats.length * 144;
  }
  // City windows: a few warm lit quads on the near skyline blocks.
  if (o.kind === 'city') {
    const rnd = mulberry32((o.seed ?? 1) * 331 + 7);
    const quads: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 46; i++) {
      const a = rnd() * Math.PI * 2;
      const rr = prof.dist[0]! - 4;
      const q = new THREE.PlaneGeometry(0.9 + rnd() * 1.4, 0.7 + rnd() * 1.0);
      const c = new THREE.Color(rnd() < 0.7 ? '#ffe9a8' : '#ffd080');
      const n = q.attributes.position.count;
      const col = new Float32Array(n * 3);
      for (let v = 0; v < n; v++) { col[v * 3] = c.r; col[v * 3 + 1] = c.g; col[v * 3 + 2] = c.b; }
      q.setAttribute('color', new THREE.BufferAttribute(col, 3));
      q.rotateY(-a + Math.PI / 2);
      q.translate(Math.cos(a) * rr, 3.5 + rnd() * 5, Math.sin(a) * rr);
      quads.push(q);
    }
    const merged = scope.track(mergeGeos(quads));
    const mesh = new THREE.Mesh(merged, scope.track(new THREE.MeshBasicMaterial({ vertexColors: true, fog: true })));
    mesh.frustumCulled = false;
    group.add(mesh);
    calls++;
    triTotal += 46 * 2;
  }
  // Tiny toy houses + field patches on the nearest ring where the palette allows.
  if ((o.houses ?? true) && o.kind !== 'sea' && o.kind !== 'city') {
    const rnd = scope.rng((o.seed ?? 1) * 57 + 11);
    const geos: THREE.BufferGeometry[] = [];
    const c = new THREE.Color();
    const paint = (g: THREE.BufferGeometry, hex: string, x: number, y: number, z: number): void => {
      c.set(hex);
      const n = g.attributes.position.count;
      const col = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      g.translate(x, y, z);
      geos.push(g);
    };
    const wallCols = ['#e8d5ae', '#dfc090', '#d8b078'];
    const roofCols = ['#a34a33', '#7a4a2a', '#5a7a5a'];
    for (let i = 0; i < 10; i++) {
      const a = rnd() * Math.PI * 2;
      const rr = prof.dist[0]! - 10 + rnd() * 6;
      const x = Math.cos(a) * rr, z = Math.sin(a) * rr;
      const s = 1.4 + rnd() * 1.2, w = wallCols[Math.floor(rnd() * wallCols.length)]!;
      const r = roofCols[Math.floor(rnd() * roofCols.length)]!;
      paint(new THREE.BoxGeometry(2.2 * s, 1.5 * s, 1.8 * s), w, x, -0.6 + 0.75 * s, z);
      const roof = new THREE.ConeGeometry(1.7 * s, 0.9 * s, 4);
      roof.rotateY(Math.PI / 4);
      paint(roof, r, x, -0.6 + 1.5 * s + 0.45 * s, z);
    }
    const fieldCols = ['#5da24e', '#c8b83a', '#7cc465', '#8fce62'];
    for (let i = 0; i < 8; i++) {
      const a = rnd() * Math.PI * 2;
      const rr = prof.dist[0]! - 12 + rnd() * 7;
      const sheet = new THREE.PlaneGeometry(6 + rnd() * 4, 4 + rnd() * 3);
      sheet.rotateX(-Math.PI / 2); // flat first, paint() only translates after
      paint(sheet, fieldCols[Math.floor(rnd() * fieldCols.length)]!, Math.cos(a) * rr, -0.5, Math.sin(a) * rr);
    }
    const merged = mergePainted(geos);
    scope.track(merged);
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, fog: true });
    scope.track(m);
    const mesh = new THREE.Mesh(merged, m);
    mesh.frustumCulled = false;
    group.add(mesh);
    calls++;
    triTotal += Math.round(merged.attributes.position!.count / 3);
  }
  scope.add(group);
  return {
    object: group, dispose: () => { scope.scene.remove(group); },
    stats: { calls, tris: Math.round(triTotal) },
  };
}

// 3 merged squashed spheres, vertex colours light on top: one clay canopy puff.
function clayBlob(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const top = new THREE.Color('#8fce62'), base = new THREE.Color('#3d7a57');
  for (let i = 0; i < 3; i++) {
    const g = new THREE.SphereGeometry(1, 6, 4);
    const a = (i / 3) * Math.PI * 2;
    g.scale(1.3, 0.62, 1.3);
    g.translate(Math.cos(a) * 0.7, 0.2 + (i === 0 ? 0.25 : -0.1), Math.sin(a) * 0.7);
    const p = g.attributes.position as THREE.BufferAttribute;
    const n = g.attributes.normal as THREE.BufferAttribute;
    const col = new Float32Array(p.count * 3);
    const cc = new THREE.Color();
    for (let v = 0; v < p.count; v++) {
      cc.copy(base).lerp(top, Math.max(0, n.getY(v)) * 0.8 + 0.15);
      col[v * 3] = cc.r; col[v * 3 + 1] = cc.g; col[v * 3 + 2] = cc.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    parts.push(g);
  }
  return mergeGeos(parts);
}

// Merge painted (colour-attributed, unindexed-mixed) geometries into one.
function mergePainted(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const parts = geos.map((g) => g.toNonIndexed());
  let total = 0;
  for (const g of parts) total += g.attributes.position!.count;
  const pos = new Float32Array(total * 3);
  const nor = new Float32Array(total * 3);
  const col = new Float32Array(total * 3);
  const uv = new Float32Array(total * 2);
  let o = 0;
  for (const g of parts) {
    const n = g.attributes.position!.count;
    pos.set(g.attributes.position!.array as Float32Array, o * 3);
    nor.set(g.attributes.normal!.array as Float32Array, o * 3);
    col.set(g.attributes.color!.array as Float32Array, o * 3);
    if (g.attributes.uv) uv.set(g.attributes.uv.array as Float32Array, o * 2);
    o += n;
    g.dispose();
  }
  for (const g of geos) g.dispose();
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return out;
}
