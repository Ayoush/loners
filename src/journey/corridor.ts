// Shared corridor builder: one winding road per country, ~60 m of terrain
// either side, streamed in 150 m chunks around the player and disposed behind.
// Chapters own proportional path segments; gates sit on the boundaries.
import * as THREE from 'three';
import { KitScope } from '../place/scenery/kit/scope.ts';
import { fbm3 } from '../noise.ts';
import type { ChunkCtx, FilmChapter, LandDef } from './types.ts';
import { milestones, signpost, stones } from './props.ts';

export const CHUNK_LEN = 150;
export const CORRIDOR_HALF = 60;
export const ROAD_HALF = 7; // soft clamp: theWalk stays within +-7 m of centre
export const FENCE_LINE = 9; // dense planting line so the fence reads as nature

const _a = new THREE.Vector3();
const _b = new THREE.Vector3();

/** Words per chapter, for segment lengths (JOURNEY.md: words/2.4s * 1.25m/s, min 60m). */
export function chapterWords(c: FilmChapter): number {
  let n = 0;
  for (const l of c.lines) n += l.text.split(/\s+/).filter(Boolean).length;
  return n;
}

export function segmentLengths(chapters: FilmChapter[], total: number): number[] {
  const want = chapters.map((c) => Math.max(60, (chapterWords(c) / 2.4) * 1.25));
  const sum = want.reduce((a, b) => a + b, 0) || 1;
  const k = total / sum;
  return want.map((w) => Math.max(30, w * k));
}

export interface Path {
  total: number;
  posAt(s: number, out: THREE.Vector3): THREE.Vector3;
  dirAt(s: number, out: THREE.Vector3): THREE.Vector3;
}

export function buildPath(points: [number, number][]): Path {
  const v = points.map(([x, z]) => new THREE.Vector3(x, 0, z));
  const curve = new THREE.CatmullRomCurve3(v, false, 'centripetal', 0.6);
  const total = curve.getLength();
  // The border grounds run past the road end: extrapolate straight along
  // the end tangent (clamping would pile every row onto one point and leave
  // zero-area triangles, i.e. a hole under the border post).
  const endP = curve.getPointAt(1, new THREE.Vector3());
  const endD = curve.getTangentAt(1, new THREE.Vector3());
  endD.y = 0;
  endD.normalize();
  return {
    total,
    posAt(s, out) {
      if (s >= total) return out.copy(endP).addScaledVector(endD, s - total);
      const u = THREE.MathUtils.clamp(s / total, 0, 1);
      return curve.getPointAt(u, out);
    },
    dirAt(s, out) {
      if (s >= total) return out.copy(endD);
      const u = THREE.MathUtils.clamp(s / total, 0, 1);
      const t = curve.getTangentAt(u, out);
      t.y = 0;
      return t.normalize();
    },
  };
}

/** Gentle walking grade along the road (metres). */
export function gradeAt(s: number): number {
  return Math.sin(s * 0.011) * 1.1 + Math.sin(s * 0.0043 + 1.7) * 1.6;
}

function smooth01(x: number): number {
  const t = THREE.MathUtils.clamp(x, 0, 1);
  return t * t * (3 - 2 * t);
}

export interface Corridor {
  path: Path;
  signs: Array<{ node: THREE.Group; s: number }>; // chapter markers for near-only display
  bounds: number[]; // segment boundaries in metres, length = chapters+1
  heightAt(x: number, z: number): number;
  groundY(s: number, lat: number): number;
  /** nearest path position; hintS speeds the windowed search */
  project(x: number, z: number, hintS: number): { s: number; lat: number };
  update(focusS: number): void;
  /** flatten a disc for a staged scene, rebuilding overlapping chunks */
  setFlat(s: number, lat: number, r: number): void;
  gateMeshes(): THREE.Group[];
  stats(): { calls: number; tris: number };
  dispose(): void;
}

export function createCorridor(
  scene: THREE.Scene,
  renderer: THREE.WebGLRenderer | null,
  land: LandDef,
  chapters: FilmChapter[],
  seed: number,
): Corridor {
  const path = buildPath(land.points);
  const total = path.total;
  const segs = segmentLengths(chapters.length ? chapters : [{ id: 'walk', title: '', lines: [] }], total);
  const bounds = [0];
  for (const l of segs) bounds.push(Math.min(total, bounds[bounds.length - 1]! + l));
  bounds[bounds.length - 1] = total;

  // Kit scenes assume flat ground (kit-types: "flat unless the land says
  // so"), but the corridor rolls. Each staged clearing registers a flat
  // disc; the ground blends to the disc height so shots read.
  const flats: Array<{ s: number; lat: number; r: number; y: number }> = [];
  function groundY(s: number, lat: number): number {
    const a = Math.abs(lat);
    const mask = smooth01((a - 3) / 27);
    const rough = (fbm3(s * 0.02, 0.5, lat * 0.025, 3) - 0.5) * 2;
    let g = gradeAt(s) + rough * 7 * mask + land.relief(s, lat) * mask;
    for (const f of flats) {
      const d = Math.hypot(s - f.s, lat - f.lat);
      if (d < f.r) {
        const k = 1 - smooth01((d - f.r * 0.5) / (f.r * 0.5));
        g = g + (f.y - g) * k;
      }
    }
    return g;
  }

  function project(x: number, z: number, hintS: number): { s: number; lat: number } {
    let best = hintS, bd = Infinity;
    const lo = Math.max(0, hintS - 30), hi = Math.min(total, hintS + 70);
    for (let s = lo; s <= hi; s += 2) {
      path.posAt(s, _a);
      const dx = x - _a.x, dz = z - _a.z;
      const d = dx * dx + dz * dz;
      if (d < bd) { bd = d; best = s; }
    }
    path.posAt(best, _a);
    path.dirAt(best, _b);
    const dx = x - _a.x, dz = z - _a.z;
    const lat = dx * -_b.z + dz * _b.x;
    return { s: best, lat };
  }

  // Coarse full-path search in 10 m steps (moments call this rarely).
  function heightAt(x: number, z: number): number {
    let best = 0, bd = Infinity;
    for (let s = 0; s <= total; s += 10) {
      path.posAt(s, _a);
      const dx = x - _a.x, dz = z - _a.z;
      const d = dx * dx + dz * dz;
      if (d < bd) { bd = d; best = s; }
    }
    path.posAt(best, _a);
    path.dirAt(best, _b);
    const lat = (x - _a.x) * -_b.z + (z - _a.z) * _b.x;
    return groundY(best, THREE.MathUtils.clamp(lat, -CORRIDOR_HALF - 20, CORRIDOR_HALF + 20));
  }

  // ---- streamed chunks ----
  const chunks = new Map<number, { scope: KitScope; s0: number; s1: number }>();
  const ribbonMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 });

  // Plain sRGB parse (no ColorManagement conversion): the ribbon shader
  // path below applies its own pow-2.2, like the old literal road colours.
  const roadHex = parseInt(land.road.replace('#', ''), 16);
  const roadRGB: [number, number, number] = [
    ((roadHex >> 16) & 255) / 255, ((roadHex >> 8) & 255) / 255, (roadHex & 255) / 255,
  ];

  function buildChunk(k: number): void {
    // The ground runs well past the road end so the fork plaza never shows
    // an edge: the border grounds need ~60 m, plus haze room past that.
    const s0 = Math.max(0, k * CHUNK_LEN - 20);
    const s1 = Math.min(total + 120, (k + 1) * CHUNK_LEN + 20);
    const scope = new KitScope(scene, seed + k * 131);
    if (renderer) scope.renderer = renderer;
    // Ribbon ground: samples every ~2.5 m along, every ~4 m across (-68..68).
    // A fine tessellation so tonal mottling reads painterly, not polygonal.
    const stepS = 2.5, stepL = 4.2, half = CORRIDOR_HALF + 8;
    const rows: number[] = [];
    for (let s = s0; s <= s1 + 0.01; s += stepS) rows.push(Math.min(s, s1));
    const cols: number[] = [];
    for (let l = -half; l <= half + 0.01; l += stepL) cols.push(Math.min(l, half));
    const pos: number[] = [], col: number[] = [], idx: number[] = [];
    const p = new THREE.Vector3(), d = new THREE.Vector3();
    const srgb = (c: number): number => Math.pow(Math.max(0, c), 2.2);
    for (const s of rows) {
      path.posAt(s, p);
      path.dirAt(s, d);
      const nx = -d.z, nz = d.x;
      for (const l of cols) {
        const x = p.x + nx * l, z = p.z + nz * l;
        pos.push(x, groundY(s, l), z);
        let c = land.groundColor(x, z, l);
        // Worn road: packed lighter strip with a bright core, strong enough
        // to read at a glance against dark jungle floors.
        const road = 1 - Math.min(1, Math.max(0, (Math.abs(l) - 2.4) / 2.6));
        const core = 1 - Math.min(1, Math.abs(l) / 1.4);
        c = [
          c[0] + (roadRGB[0] - c[0]) * road * 0.8 + (roadRGB[0] - c[0]) * core * 0.25,
          c[1] + (roadRGB[1] - c[1]) * road * 0.8 + (roadRGB[1] - c[1]) * core * 0.25,
          c[2] + (roadRGB[2] - c[2]) * road * 0.8 + (roadRGB[2] - c[2]) * core * 0.25,
        ];
        col.push(srgb(c[0]), srgb(c[1]), srgb(c[2]));
      }
    }
    const W = cols.length;
    for (let r = 0; r < rows.length - 1; r++) {
      for (let cI = 0; cI < W - 1; cI++) {
        const a = r * W + cI, b = a + 1, c2 = a + W, d2 = a + W + 1;
        idx.push(a, b, c2, b, d2, c2); // wound to face up
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    scope.track(geo);
    const mesh = new THREE.Mesh(geo, ribbonMat);
    mesh.receiveShadow = true;
    scope.add(mesh);
    buildRoad(scope, path, land, s0, s1);
    const rand = scope.rng(k * 17 + 5);
    const ctx: ChunkCtx = {
      scope, s0, s1, chunk: k, rand, total,
      posAt: (s, out) => path.posAt(s, out),
      dirAt: (s, out) => path.dirAt(s, out),
      groundY,
    };
    try {
      land.buildChunk(ctx);
    } catch (err) {
      if (import.meta.env.DEV) console.warn('[journey] chunk failed', k, err);
    }
    chunks.set(k, { scope, s0, s1 });
  }

  /** Warm-earth road ribbon: 3 m wide, soft blended edges, wheel ruts, verge stones, milestones. */
  function buildRoad(scope: KitScope, path: Path, land: LandDef, s0: number, s1: number): void {
    const p = new THREE.Vector3(), d = new THREE.Vector3();
    const lats = [-1.7, -1.2, -0.7, -0.35, 0, 0.35, 0.7, 1.2, 1.7];
    const pos: number[] = [], col: number[] = [], idx: number[] = [];
    const srgb = (c: number): number => Math.pow(Math.max(0, c), 2.2);
    const rows: number[] = [];
    for (let s = s0; s <= s1 + 0.01; s += 2) rows.push(Math.min(s, s1));
    for (const s of rows) {
      path.posAt(s, p);
      path.dirAt(s, d);
      const nx = -d.z, nz = d.x;
      for (const l of lats) {
        const x = p.x + nx * l, z = p.z + nz * l;
        pos.push(x, groundY(s, l) + 0.07, z);
        // packed warm earth in the middle, wheel ruts darker, edges blend out
        const a = Math.abs(l);
        const rut = (a > 0.45 && a < 1.05) ? 0.86 : 1.0;
        const edge = 1 - THREE.MathUtils.smoothstep(a, 1.15, 1.7);
        const g = land.groundColor(x, z, l);
        const road: [number, number, number] = [roadRGB[0] * rut, roadRGB[1] * rut, roadRGB[2] * rut];
        const c = [
          g[0] + (road[0] - g[0]) * edge,
          g[1] + (road[1] - g[1]) * edge,
          g[2] + (road[2] - g[2]) * edge,
        ];
        col.push(srgb(c[0]), srgb(c[1]), srgb(c[2]));
      }
    }
    const W = lats.length;
    for (let r = 0; r < rows.length - 1; r++) {
      for (let cI = 0; cI < W - 1; cI++) {
        const a = r * W + cI, b = a + 1, c2 = a + W, d2 = a + W + 1;
        idx.push(a, b, c2, b, d2, c2);
      }
    }
    const rg = new THREE.BufferGeometry();
    rg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    rg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    rg.setIndex(idx);
    rg.computeVertexNormals();
    scope.track(rg);
    const rm = new THREE.Mesh(rg, ribbonMat);
    rm.receiveShadow = true;
    scope.add(rm);
    // Verge stones + milestones along this slice.
    const p2 = new THREE.Vector3(), d2v = new THREE.Vector3();
    const edge: { x: number; y: number; z: number; s: number; ry: number }[] = [];
    for (let s = s0 + 4; s < s1; s += 4) {
      path.posAt(s, p2);
      path.dirAt(s, d2v);
      const side = (Math.round(s / 4) % 2 === 0) ? 1 : -1;
      const l = side * (2.0 + (s % 7) * 0.08);
      edge.push({ x: p2.x + -d2v.z * l, y: groundY(s, l) - 0.18, z: p2.z + d2v.x * l, s: 0.5 + (s % 5) * 0.06, ry: s });
    }
    stones(scope, edge);
    const posts: { x: number; y: number; z: number; s: number; ry: number }[] = [];
    for (let s = Math.ceil(s0 / 50) * 50; s < s1; s += 50) {
      path.posAt(s, p2);
      path.dirAt(s, d2v);
      const l = (Math.round(s / 50) % 2 === 0) ? 2.4 : -2.4;
      posts.push({ x: p2.x + -d2v.z * l, y: groundY(s, l), z: p2.z + d2v.x * l, s: 1, ry: 0 });
    }
    milestones(scope, posts);
  }

  function update(focusS: number): void {
    // Two chunks cover the view (fog hides the seams): what is behind the
    // walker is never seen, what is ahead only matters to ~180 m.
    const want = new Set<number>();
    for (let s = focusS - 40; s <= focusS + 180; s += CHUNK_LEN) {
      want.add(Math.max(0, Math.floor(s / CHUNK_LEN)));
    }
    for (const k of [...chunks.keys()]) {
      if (!want.has(k)) {
        chunks.get(k)!.scope.dispose();
        chunks.delete(k);
      }
    }
    for (const k of want) {
      if (!chunks.has(k)) buildChunk(k);
    }
  }

  update(0);

  // ---- chapter gates: slim marigold archways, never walls ----
  const gates = new THREE.Group();
  const archMat = new THREE.MeshStandardMaterial({
    color: '#f2a33a', roughness: 0.6, metalness: 0,
    emissive: '#f2a33a', emissiveIntensity: 0.6, transparent: true, opacity: 0.38,
  });
  for (let i = 1; i < bounds.length - 1; i++) {
    const s = bounds[i]!;
    path.posAt(s, _a);
    path.dirAt(s, _b);
    const yaw = Math.atan2(_b.x, _b.z);
    const arch = new THREE.Group();
    const post = new THREE.CylinderGeometry(0.11, 0.14, 4.2, 8);
    const beam = new THREE.TorusGeometry(2.8, 0.12, 8, 24, Math.PI);
    const m1 = new THREE.Mesh(post, archMat);
    m1.position.set(-2.8, 2.1, 0);
    const m2 = new THREE.Mesh(post, archMat);
    m2.position.set(2.8, 2.1, 0);
    const m3 = new THREE.Mesh(beam, archMat);
    m3.position.y = 4.4;
    arch.add(m1, m2, m3);
    arch.position.set(_a.x, gradeAt(s), _a.z);
    arch.rotation.y = yaw;
    arch.userData.bound = s;
    arch.visible = false; // shown only while it is the active gate
    gates.add(arch);
  }
  scene.add(gates);

  // ---- chapter signposts: the chapter name lives in the world, never as UI ----
  // A persistent scope (never streamed out) so every chapter owns its marker.
  // Only near signs stay visible; far ones cost nothing.
  const signScope = new KitScope(scene, seed + 7);
  if (renderer) signScope.renderer = renderer;
  const signNodes: Array<{ node: THREE.Group; s: number }> = [];
  {
    const titles = chapters.length ? chapters : [{ id: 'walk', title: land.iso, lines: [] }];
    titles.forEach((c, i) => {
      const s = THREE.MathUtils.clamp(bounds[i]! + 10, 4, total - 6);
      path.posAt(s, _a);
      path.dirAt(s, _b);
      const lat = i % 2 === 0 ? 3.0 : -3.0;
      const node = signpost(
        signScope, _a.x + -_b.z * lat, groundY(s, lat), _a.z + _b.x * lat,
        Math.atan2(_b.x, _b.z) + Math.PI,
        { title: c.title || land.iso, sub: `chapter ${i + 1} of ${titles.length}`, w: 3.0 },
      );
      signNodes.push({ node, s });
    });
  }

  return {
    path,
    signs: signNodes,
    bounds,
    heightAt,
    groundY,
    project,
    update,
    setFlat(s, lat, r) {
      const y = groundY(s, lat);
      flats.push({ s, lat, r, y });
      if (import.meta.env.DEV) console.log(`[journey] flat s=${s.toFixed(0)} lat=${lat.toFixed(0)} r=${r} y=${y.toFixed(2)} n=${flats.length}`);
      // Drop chunks touching the disc; the per-frame update rebuilds them
      // so ribbons and flora sit on the flattened ground. The window covers
      // the full flat blend (r) plus one ribbon step, so verge stones never
      // float on stale vertices at the clearing's edge. (No update() here:
      // the focus belongs to the player, not the clearing ahead.)
      for (const k of [...chunks.keys()]) {
        const c = chunks.get(k)!;
        if (c.s1 > s - r - 44 && c.s0 < s + r + 44) {
          c.scope.dispose();
          chunks.delete(k);
        }
      }
    },
    gateMeshes() { return gates.children as THREE.Group[]; },
    stats() {
      let calls = 0, tris = 0;
      for (const c of chunks.values()) {
        c.scope.group.traverse((o) => {
          const m = o as THREE.Mesh;
          if (m.isMesh) {
            calls++;
            const g = m.geometry as THREE.BufferGeometry;
            const n = g.index ? g.index.count : (g.attributes.position?.count ?? 0);
            tris += n / 3;
          } else if ((o as THREE.InstancedMesh).isInstancedMesh) {
            const im = o as unknown as THREE.InstancedMesh;
            calls++;
            const g = im.geometry as THREE.BufferGeometry;
            const n = g.index ? g.index.count : (g.attributes.position?.count ?? 0);
            tris += (n / 3) * im.count;
          }
        });
      }
      return { calls: Math.round(calls), tris: Math.round(tris) };
    },
    dispose() {
      scene.remove(gates);
      try { signScope.dispose(); } catch { /* ignore */ }
      archMat.dispose();
      gates.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) m.geometry.dispose();
      });
      for (const c of chunks.values()) c.scope.dispose();
      chunks.clear();
      ribbonMat.dispose();
    },
  };
}
