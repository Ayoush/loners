// Mid-ring dressing (r 21.5..58): composed CLUSTERS, not scatter. Each cluster =
// 1-2 chunky clay trees + bushes + flower carpet + grass skirt + rocks + props,
// with open walking lanes left between clusters. Plus a low flower/grass fringe
// hugging the arena edge and cheap flapping butterflies/birds.
// Mostly one merged static clay mesh + wind-blown grass + flapping critters.
// Budget: 3 calls, ~70k tris.
import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { PlaceId } from '../../../shared/world.ts';
import { KitScope, KitHandle, mergeGeos } from './scope.ts';
import { mulberry32 } from '../../../noise.ts';

/** Soft radial lumps so merged spheres read as hand-made clay, not geometric. */
function lump(g: THREE.BufferGeometry, amp: number, f = 2.6): THREE.BufferGeometry {
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const k = 1 + amp * (Math.sin(x * f + 1.3) * Math.sin(y * f * 1.1 + 0.4) + Math.sin(z * f * 0.9 + 2.1) * 0.6);
    p.setXYZ(i, x * k, y * k, z * k);
  }
  return g;
}

/** Weld duplicated polyhedron verts so baked canopies shade smooth, not faceted. */
function smooth(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const w = mergeVertices(g, 1e-4);
  w.computeVertexNormals();
  return w;
}

export interface DressBlocker { x: number; z: number; r: number }
export interface DressStory { x: number; z: number; y: number; storyIndex: number }
export interface DressPalette {
  leaf: [string, string];      // canopy shade -> sunlit top
  trunk: string;
  bush: [string, string];
  flowers: string[];           // carpet + accents + blossom dots
  grass: [string, string][];   // blade tint pairs
  rock: string;
  critter: string;             // butterfly / bird tint
}
export type TreeForm =
  | 'round' | 'tall' | 'baobab' | 'palm' | 'banana' | 'pine' | 'birch'
  | 'poplar' | 'maple' | 'acacia' | 'willow' | 'mangrove' | 'bamboo'
  | 'blossom' | 'juniper' | 'araucaria' | 'coconut' | 'datepalm';
export interface TreeMix { form: TreeForm; weight: number }
import type { PropKind } from './dress-props.ts';
export interface DressRecipe {
  form: TreeForm;
  /** Weighted per-theme mix. When absent the engine expands the single `form`
   *  into a small mix of its botanical neighbours so one theme never repeats
   *  one silhouette. Flat tops are only ever built for 'acacia'. */
  forms?: TreeMix[];
  treeScale: [number, number];
  density?: number; // item-count multiplier for habitats that are already dense
  props: PropKind[];
  dots?: { color: string; n: number }; // fruit/berries/plumeria on canopies
  critters: 'butterflies' | 'birds';
}
export interface DressOpts {
  seed: number;
  heightAt: (x: number, z: number) => number;
  blockers: DressBlocker[];   // dress appends trunk/rock/wall circles here
  stories: DressStory[];
  avoid?: DressBlocker[];
  corridor?: { axis: number; half?: number }; // landmark view corridor kept free of clusters
  palette: DressPalette;
  recipe: DressRecipe;
}

/** Fallback variety: each legacy single form maps to a weighted neighbourhood. */
function expandForms(form: TreeForm): TreeMix[] {
  switch (form) {
    case 'palm': return [{ form: 'palm', weight: 2 }, { form: 'coconut', weight: 1 }, { form: 'datepalm', weight: 1 }];
    case 'tall': return [{ form: 'pine', weight: 2 }, { form: 'poplar', weight: 1 }, { form: 'birch', weight: 1 }];
    case 'baobab': return [{ form: 'baobab', weight: 2 }, { form: 'acacia', weight: 1 }];
    case 'round':
    default: return [{ form: 'round', weight: 3 }, { form: 'maple', weight: 1 }, { form: 'blossom', weight: 1 }];
  }
}

function pickForm(mix: TreeMix[], r: number): TreeForm {
  let total = 0;
  for (const m of mix) total += m.weight;
  let x = r * total;
  for (const m of mix) {
    x -= m.weight;
    if (x <= 0) return m.form;
  }
  return mix[0]!.form;
}

const G = (c: string): THREE.Color => new THREE.Color(c);

// Clay canopies: overlapping smooth icosphere blobs baked into domes whose
// height is >= 0.8 x width. Vertex-colour shade never drops below 0.65 toward
// the sunlit colour, so with the hemisphere fill no underside goes near-black.
const SHADE_MIN = 0.65;

function paintShade(g: THREE.BufferGeometry, leaf: THREE.Color, light: THREE.Color): void {
  const p = g.attributes.position as THREE.BufferAttribute;
  const n = g.attributes.normal as THREE.BufferAttribute;
  const col = new Float32Array(p.count * 3);
  const c = new THREE.Color();
  for (let v = 0; v < p.count; v++) {
    c.copy(leaf).lerp(light, SHADE_MIN + (1 - SHADE_MIN) * Math.max(0, n.getY(v)));
    col[v * 3] = c.r; col[v * 3 + 1] = c.g; col[v * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
}

/** Round tall dome: 8 overlapping lumpy icospheres, welded smooth, 2.4 wide x 2.0 tall. */
function domeGeo(leaf: THREE.Color, light: THREE.Color, petal?: THREE.Color): THREE.BufferGeometry {
  const rnd = mulberry32(petal ? 913 : 77);
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 8; i++) {
    const g = new THREE.IcosahedronGeometry(0.5 + rnd() * 0.3, 1);
    const a = (i / 7) * Math.PI * 2;
    const rr = i === 0 ? 0 : 0.6 + rnd() * 0.3;
    g.scale(1.15, 1.0, 1.15);
    g.translate(Math.cos(a) * rr, (i === 0 ? 0.55 : 0.05 + rnd() * 0.3), Math.sin(a) * rr);
    lump(g, 0.09);
    parts.push(g);
  }
  const out = smooth(mergeGeos(parts));
  const top = petal ?? light;
  paintShade(out, petal ?? leaf, top);
  return out;
}

/** One arched palm frond, base at the origin reaching +x with a drooping tip. */
function frondGeo(leaf: THREE.Color, light: THREE.Color): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(1, 10, 6);
  g.scale(1.5, 0.16, 0.45);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const f = Math.max(0, x / 1.5);
    p.setY(i, p.getY(i) - f * f * 0.6);
    p.setX(i, x + 1.4); // base at origin
  }
  g.computeVertexNormals();
  paintShade(g, leaf, light);
  return g;
}

/** Big banana paddle leaf, base at the origin reaching +x, tilted at bake time. */
function paddleGeo(leaf: THREE.Color, light: THREE.Color): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(1, 9, 6);
  g.scale(1.15, 0.13, 0.6);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + 1.05);
  g.computeVertexNormals();
  paintShade(g, leaf, light);
  return g;
}

/** Rounded pine cone tier (clay-smooth, open base). */
function coneGeo(leaf: THREE.Color, light: THREE.Color): THREE.BufferGeometry {
  const g = new THREE.ConeGeometry(1, 1.7, 10, 3, true);
  const p = g.attributes.position as THREE.BufferAttribute;
  const rnd = mulberry32(41);
  for (let i = 0; i < p.count; i++) {
    const n = 1 + (rnd() - 0.5) * 0.1;
    p.setXYZ(i, p.getX(i) * n, p.getY(i), p.getZ(i) * n);
  }
  g.computeVertexNormals();
  paintShade(g, leaf, light);
  return g;
}

/** Tall poplar/cypress ellipsoid. */
function ellGeo(leaf: THREE.Color, light: THREE.Color): THREE.BufferGeometry {
  const g = smooth(lump(new THREE.IcosahedronGeometry(1, 1), 0.07));
  g.scale(0.72, 1.7, 0.72);
  paintShade(g, leaf, light);
  return g;
}

/** Acacia umbrella: the ONLY flat top in the kit. */
function discGeo(leaf: THREE.Color, light: THREE.Color): THREE.BufferGeometry {
  const g = smooth(lump(new THREE.IcosahedronGeometry(1, 1), 0.06));
  g.scale(2.2, 0.32, 2.2);
  paintShade(g, leaf, light);
  return g;
}

/** Araucaria branch tier: thin clay disc. */
function tierGeo(leaf: THREE.Color, light: THREE.Color): THREE.BufferGeometry {
  const g = smooth(lump(new THREE.IcosahedronGeometry(1, 1), 0.08));
  g.scale(1.25, 0.22, 1.25);
  paintShade(g, leaf, light);
  return g;
}

/** Hanging willow strand, origin at the top, 1.6 long. */
function strandGeo(leaf: THREE.Color): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(0.02, 0.045, 1.6, 5, 1, true);
  g.translate(0, -0.8, 0);
  const n = g.attributes.position.count;
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { col[i * 3] = leaf.r; col[i * 3 + 1] = leaf.g; col[i * 3 + 2] = leaf.b; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

/** Mangrove stilt root material: unit cylinder, origin at the centre. */
function stickGeo(): THREE.BufferGeometry {
  return new THREE.CylinderGeometry(0.06, 0.09, 1, 5);
}

// Push one coloured transformed primitive onto a merge list.
import { PROPS, part } from './dress-props.ts';
import type { Ctx } from './dress-props.ts';

// Per-place recipes: chunky tree form, three prop kinds, canopy dots, critter.
export const RECIPES: Partial<Record<PlaceId, { palette: DressPalette; recipe: DressRecipe }>> = {
  thar: {
    palette: { leaf: ['#6a7a3a', '#a8b060'], trunk: '#5a4230', bush: ['#5a6b35', '#8a9a4a'], flowers: ['#e8852a', '#f2e8d8', '#c8443a'], grass: [['#6b7a35', '#a8a055'], ['#5a6b30', '#989848']], rock: '#b08a5a', critter: '#e8852a' },
    recipe: { form: 'round', treeScale: [1.25, 1.8], props: ['matka', 'hay', 'mudwall'], critters: 'butterflies', density: 0.8 },
  },
  punjab: {
    palette: { leaf: ['#387a38', '#5da24e'], trunk: '#5c4530', bush: ['#3a7a40', '#5da24e'], flowers: ['#f2a33a', '#e86a2a', '#f5d76a'], grass: [['#4a7a35', '#8fce62'], ['#6b8a2f', '#c8b83a']], rock: '#8a8578', critter: '#f2a33a' },
    recipe: { form: 'round', treeScale: [1.2, 1.7], props: ['hay', 'cane', 'crop'], critters: 'butterflies' },
  },
  meghalaya: {
    palette: { leaf: ['#3a7a40', '#5da24e'], trunk: '#4e3a26', bush: ['#2f6e3a', '#5da24e'], flowers: ['#7a9ad8', '#c88ad8', '#f2f2f2'], grass: [['#2f6b2f', '#5da24e'], ['#3a7a3f', '#6cab55']], rock: '#6a6a60', critter: '#7a9ad8' },
    recipe: { form: 'round', treeScale: [1.3, 1.9], props: ['bamboo', 'fern', 'bloom'], critters: 'butterflies', density: 0.45 },
  },
  guilin: {
    palette: { leaf: ['#468a46', '#6aaa4f'], trunk: '#5f4632', bush: ['#468a46', '#6aaa4f'], flowers: ['#e87a9a', '#f2f2f2', '#e8a04a'], grass: [['#3a7a35', '#6aaa4f'], ['#2f6b2f', '#5da24e']], rock: '#9a9a90', critter: '#f5f2e8' },
    recipe: { form: 'round', treeScale: [1.1, 1.6], props: ['bamboo', 'limestone', 'bloom'], critters: 'birds', density: 0.8 },
  },
  redrock: {
    palette: { leaf: ['#4a7a3a', '#7aaa53'], trunk: '#6b4a30', bush: ['#7a8a72', '#9aa892'], flowers: ['#e8e8f2', '#f2a33a', '#c86a8a'], grass: [['#6b7a3a', '#a8a055'], ['#5a7030', '#989848']], rock: '#a34a30', critter: '#f2a33a' },
    recipe: { form: 'round', treeScale: [1.0, 1.5], props: ['boulder', 'yucca', 'erica'], critters: 'butterflies', density: 0.85 },
  },
  rio: {
    palette: { leaf: ['#3b8a44', '#5fc46a'], trunk: '#8a6a4a', bush: ['#2f7a3a', '#5fc46a'], flowers: ['#e84a5f', '#f2a33a', '#f5efe0'], grass: [['#6b9a4a', '#b8c86a'], ['#4a7a35', '#8fce62']], rock: '#b0a898', critter: '#ffffff' },
    recipe: { form: 'palm', treeScale: [1.1, 1.6], props: ['umbrella', 'surfboard', 'sandcastle'], critters: 'birds', density: 0.85 },
  },
  karelia: {
    palette: { leaf: ['#3a7a3f', '#6cab55'], trunk: '#e3ddd0', bush: ['#3a7a3f', '#6cab55'], flowers: ['#8a6ad8', '#f2f2f2', '#e87a9a'], grass: [['#3a7a3f', '#6cab55'], ['#4a8a4a', '#7cbf6a']], rock: '#8a8a86', critter: '#f2f2f2' },
    recipe: { form: 'tall', treeScale: [1.0, 1.5], props: ['mushroom', 'woodpile', 'lupin'], dots: { color: '#c8443a', n: 7 }, critters: 'butterflies', density: 1.1 },
  },
};

// Fine clay speckle shared by the whole static dressing mesh: per-pixel
// micro-contrast so smooth toy surfaces still read as textured, not plain.
let speckleTex: THREE.CanvasTexture | null = null;
function speckle(): THREE.CanvasTexture {
  if (speckleTex) return speckleTex;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, 256, 256);
  let seed = 1234567;
  const rnd = (): number => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 5200; i++) {
    const v = 200 + Math.floor(rnd() * 55);
    g.fillStyle = `rgba(${v},${v},${v},0.7)`;
    g.fillRect(rnd() * 256, rnd() * 256, 1.8, 1.8);
  }
  // Soft clay blotches: visible mottling at 10-30 px so smooth toy surfaces
  // still carry texture at mid distance.
  for (let i = 0; i < 100; i++) {
    const v = 195 + Math.floor(rnd() * 45);
    g.fillStyle = `rgba(${v},${v},${v},0.18)`;
    g.beginPath();
    g.arc(rnd() * 256, rnd() * 256, 4 + rnd() * 11, 0, Math.PI * 2);
    g.fill();
  }
  for (let i = 0; i < 200; i++) {
    const v = 165 + Math.floor(rnd() * 40);
    g.fillStyle = `rgba(${v},${v},${v},0.3)`;
    g.beginPath();
    g.arc(rnd() * 256, rnd() * 256, 0.8 + rnd() * 1.6, 0, Math.PI * 2);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  speckleTex = t;
  return t;
}

export function dress(scope: KitScope, o: DressOpts): KitHandle {
  const rnd = scope.rng(o.seed * 131 + 17);
  const pal = o.palette, rec = o.recipe;
  const leafC = G(pal.leaf[0]), leafL = G(pal.leaf[1]);

  const slopeAt = (x: number, z: number): number => {
    const h = o.heightAt(x, z);
    if (!Number.isFinite(h)) return Infinity;
    const dx = o.heightAt(x + 0.9, z), dz = o.heightAt(x, z + 0.9);
    if (!Number.isFinite(dx) || !Number.isFinite(dz)) return Infinity;
    return Math.abs(dx - h) + Math.abs(dz - h);
  };
  const lanes = o.stories.map((s) => Math.atan2(s.z, s.x));
  for (let i = 0; i < 2; i++) lanes.push(rnd() * Math.PI * 2);
  const corrHalf = o.corridor?.half ?? 0.26;
  const inCorridor = (x: number, z: number): boolean => {
    if (!o.corridor) return false;
    const r = Math.hypot(x, z);
    if (r < 19 || r > 66) return false;
    const a = Math.atan2(z, x);
    const d = Math.atan2(Math.sin(a - o.corridor.axis), Math.cos(a - o.corridor.axis));
    return Math.min(Math.abs(d), Math.PI - Math.abs(d)) < corrHalf;
  };
  const inLane = (x: number, z: number): boolean => {
    const r = Math.hypot(x, z);
    if (r < 1) return false;
    if (inCorridor(x, z)) return true;
    const a = Math.atan2(z, x);
    for (const l of lanes) {
      let d = Math.abs(a - l);
      if (d > Math.PI) d = Math.PI * 2 - d;
      if (d * r < 1.6) return true;
    }
    return false;
  };
  const okSpot = (x: number, z: number): boolean => {
    const r = Math.hypot(x, z);
    if (r < 21.5 || r > 58.5) return false;
    const h = o.heightAt(x, z);
    if (!Number.isFinite(h) || h < -0.15) return false;
    if (slopeAt(x, z) > 0.6) return false;
    for (const s of o.stories) if (Math.hypot(x - s.x, z - s.z) < 2.2) return false;
    for (const b of o.blockers) if (Math.hypot(x - b.x, z - b.z) < b.r + 1.5) return false;
    if (o.avoid) for (const a of o.avoid) if (Math.hypot(x - a.x, z - a.z) < a.r) return false;
    return true;
  };

  const trunk: (Ctx['trunk'][number] & { gy: number; c?: string })[] = [];
  const canopy: (Ctx['canopy'][number] & { v?: TreeForm; ry?: number; rx?: number; rz?: number })[] = [];
  const bushes: Ctx['bush'] = [], flowers: Ctx['flower'] = [], blades: Ctx['grass'] = [];
  const strands: { x: number; y: number; z: number; s: number; h: number }[] = []; // willow droops
  const roots: { x: number; y: number; z: number; h: number; r: number; rx: number; rz: number; c: THREE.Color }[] = []; // mangrove stilts
  const rocks: { x: number; z: number; s: number }[] = [];
  const propGeos: THREE.BufferGeometry[] = [];
  const placed: { x: number; z: number }[] = [];
  const mix = rec.forms ?? expandForms(rec.form);

  // Camera-height clear: within r < 30 no canopy may hang below 2.4 m, so the
  // eye-level view stays open. Returns the (possibly raised) canopy centre.
  const raiseClear = (x: number, z: number, cy: number, half: number): number => {
    if (Math.hypot(x, z) < 30) {
      const need = 2.4 + half - cy;
      if (need > 0) return cy + need;
    }
    return cy;
  };

  const treeAt = (x: number, z: number, form: TreeForm): void => {
    const gy = o.heightAt(x, z);
    if (!Number.isFinite(gy)) return;
    const s = rec.treeScale[0] + rnd() * (rec.treeScale[1] - rec.treeScale[0]);
    const putLeaf = (cx: number, cy: number, cz: number, sx: number, sy: number, sz: number,
      v: TreeForm, half: number): void => {
      canopy.push({ x: cx, y: raiseClear(x, z, cy, half * sy), z: cz, sx, sy, sz, v, ry: rnd() * Math.PI * 2, rx: 0, rz: 0 });
    };
    const putTrunk = (tx: number, tz: number, h: number, r: number, c?: string): void => {
      trunk.push({ x: tx, z: tz, h, r, gy, c });
    };
    const dotTop = (cx: number, cy: number, cz: number, spread: number, n: number, color: string): void => {
      for (let i = 0; i < n; i++) {
        const a = rnd() * Math.PI * 2;
        flowers.push({
          x: cx + Math.cos(a) * spread, z: cz + Math.sin(a) * spread,
          y: cy + (rnd() - 0.3) * 0.4, c: G(color),
        });
      }
    };
    const palmCrown = (tx: number, ty: number, tz: number, fronds: number, len: number, nuts?: string): void => {
      for (let i = 0; i < fronds; i++) {
        const a = (i / fronds) * Math.PI * 2 + rnd() * 0.4;
        canopy.push({
          x: tx, y: raiseClear(x, z, ty, 0.5), z: tz,
          sx: (len / 2.9) * s, sy: (len / 2.9) * s, sz: (len / 2.9) * s,
          v: 'palm', ry: -a, rx: 0, rz: -(0.12 + rnd() * 0.2),
        });
      }
      if (nuts) dotTop(tx, ty - 0.35 * s, tz, 0.3 * s, 4, nuts);
    };
    switch (form) {
      case 'baobab': {
        const h = 2.4 * s;
        putTrunk(x, z, h, 0.62 * s);
        const cy = gy + h + 0.5 * s;
        putLeaf(x, cy, z, 1.25 * s, 0.62 * s, 1.25 * s, 'round', 1.0);
        if (rec.dots) dotTop(x, cy, z, 1.2 * s, rec.dots.n, rec.dots.color);
        o.blockers.push({ x, z, r: 1.0 * s });
        break;
      }
      case 'palm': case 'coconut': case 'datepalm': {
        // Curved trunk: three stacked, slightly offset segments.
        const h = (form === 'datepalm' ? 2.8 : 3.4 + rnd() * 1.2) * s;
        const lean = (rnd() - 0.5) * 1.0 * s;
        putTrunk(x, z, h * 0.5, 0.16 * s);
        trunk.push({ x: x + lean * 0.3, z, h: h * 0.62, r: 0.15 * s, gy: gy + h * 0.38 });
        trunk.push({ x: x + lean * 0.7, z, h: h * 0.55, r: 0.14 * s, gy: gy + h * 0.55 });
        palmCrown(x + lean, gy + h + 0.1, z, 9, (2.4 + rnd() * 0.5) * s,
          form === 'coconut' ? '#6b4a22' : form === 'datepalm' ? '#c8762a' : undefined);
        o.blockers.push({ x, z, r: 0.45 });
        break;
      }
      case 'pine': {
        const h = 1.3 * s;
        putTrunk(x, z, h, 0.17 * s);
        const widths = [2.5, 1.85, 1.2];
        widths.forEach((w, i) => {
          putLeaf(x, gy + h + (0.7 + i * 0.95) * s, z, (w / 2) * s, (w / 2) * s, (w / 2) * s, 'pine', 0.85);
        });
        o.blockers.push({ x, z, r: 0.5 * s });
        break;
      }
      case 'birch': {
        const h = 2.8 * s;
        putTrunk(x, z, h, 0.14 * s, '#e8e2d4');
        putLeaf(x, gy + h + 0.4 * s, z, 1.0 * s, 0.7 * s, 1.0 * s, 'round', 1.0);
        o.blockers.push({ x, z, r: 0.45 });
        break;
      }
      case 'tall': case 'poplar': {
        const h = 1.1 * s;
        putTrunk(x, z, h, 0.2 * s);
        putLeaf(x, gy + h + 1.5 * s, z, 1.05 * s, 1.05 * s, 1.05 * s, 'poplar', 1.7);
        o.blockers.push({ x, z, r: 0.45 });
        break;
      }
      case 'maple': {
        const h = (1.9 + rnd() * 0.8) * s;
        putTrunk(x, z, h, 0.24 * s);
        putLeaf(x, gy + h + 0.75 * s, z, 1.5 * s, 0.95 * s, 1.5 * s, 'round', 1.0);
        o.blockers.push({ x, z, r: 0.5 * s });
        break;
      }
      case 'acacia': {
        const h = 2.6 * s;
        putTrunk(x, z, h, 0.17 * s);
        putLeaf(x, gy + h + 0.2 * s, z, 1.55 * s, 1.55 * s, 1.55 * s, 'acacia', 0.35);
        o.blockers.push({ x, z, r: 0.5 });
        break;
      }
      case 'willow': {
        const h = 2.1 * s;
        putTrunk(x, z, h, 0.22 * s);
        const cy = gy + h + 0.8 * s;
        putLeaf(x, cy, z, 1.5 * s, 0.95 * s, 1.5 * s, 'round', 1.0);
        for (let i = 0; i < 7; i++) {
          const a = (i / 7) * Math.PI * 2 + rnd() * 0.5;
          strands.push({
            x: x + Math.cos(a) * 1.5 * s, y: cy + 0.3 * s, z: z + Math.sin(a) * 1.5 * s,
            s, h: 1.5 + rnd() * 0.7,
          });
        }
        o.blockers.push({ x, z, r: 0.6 });
        break;
      }
      case 'mangrove': {
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * Math.PI * 2 + rnd();
          roots.push({
            x: x + Math.cos(a) * 0.5 * s, y: gy + 0.6 * s, z: z + Math.sin(a) * 0.5 * s,
            h: 1.5 * s, r: 0.07 * s, rx: Math.cos(a) * 0.5, rz: -Math.sin(a) * 0.5,
            c: G(pal.trunk),
          });
        }
        putLeaf(x, gy + 2.3 * s, z, 1.3 * s, 0.85 * s, 1.3 * s, 'round', 1.0);
        o.blockers.push({ x, z, r: 0.9 * s });
        break;
      }
      case 'bamboo': {
        for (let i = 0; i < 6; i++) {
          const bx = x + (rnd() - 0.5) * 1.2 * s, bz = z + (rnd() - 0.5) * 1.2 * s;
          putTrunk(bx, bz, (4.2 + rnd() * 1.4) * s, 0.07 * s, '#7aa04e');
          if (i % 2 === 0) putLeaf(bx, gy + (4.4 + rnd()) * s, bz, 0.55 * s, 0.4 * s, 0.55 * s, 'round', 1.0);
        }
        o.blockers.push({ x, z, r: 0.7 });
        break;
      }
      case 'blossom': {
        const h = 2.0 * s;
        putTrunk(x, z, h, 0.19 * s);
        putLeaf(x, gy + h + 0.75 * s, z, 1.35 * s, 0.95 * s, 1.35 * s, 'blossom', 1.0);
        o.blockers.push({ x, z, r: 0.5 * s });
        break;
      }
      case 'juniper': {
        putTrunk(x, z, 0.7 * s, 0.3 * s, '#4a3524');
        putLeaf(x, gy + 1.9 * s, z, 0.85 * s, 0.85 * s, 0.85 * s, 'pine', 0.85);
        putLeaf(x, gy + 3.0 * s, z, 0.55 * s, 0.55 * s, 0.55 * s, 'pine', 0.85);
        o.blockers.push({ x, z, r: 0.7 * s });
        break;
      }
      case 'araucaria': {
        const h = 3.6 * s;
        putTrunk(x, z, h, 0.18 * s);
        [2.6, 2.0, 1.4, 0.85].forEach((w, i) => {
          putLeaf(x, gy + h * (0.55 + i * 0.16), z, w * 0.62 * s, w * 0.62 * s, w * 0.62 * s, 'araucaria', 0.25);
        });
        o.blockers.push({ x, z, r: 0.6 * s });
        break;
      }
      case 'banana': {
        putTrunk(x, z, 1.6 * s, 0.2 * s, '#6aaa4f');
        const ty = gy + 1.9 * s;
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * Math.PI * 2 + rnd() * 0.4;
          canopy.push({
            x, y: raiseClear(x, z, ty, 0.3), z, sx: 1.15 * s, sy: 1.15 * s, sz: 1.15 * s,
            v: 'banana', ry: -a, rx: (rnd() - 0.5) * 0.2, rz: 0.45 + rnd() * 0.25,
          });
        }
        o.blockers.push({ x, z, r: 0.5 });
        break;
      }
      case 'round':
      default: {
        const h = (1.9 + rnd() * 0.9) * s;
        const W = 2.2 + rnd() * 1.4; // 2.2..3.6 m wide, trunk visible below
        putTrunk(x, z, h, 0.24 * s);
        const cy = gy + h + (W / 2.4) * 0.75;
        putLeaf(x, cy, z, W / 2.4, W / 2.4, W / 2.4, 'round', 1.0);
        if (rec.dots) dotTop(x, cy + 0.5, z, W * 0.36, rec.dots.n, rec.dots.color);
        o.blockers.push({ x, z, r: 0.5 * s });
        break;
      }
    }
  };

  // Cluster centres: rejection-sampled with lane + spacing + clearance rules.
  let guard = 0;
  while (placed.length < 56 && guard++ < 1800) {
    const a = rnd() * Math.PI * 2;
    const r = 22 + Math.pow(rnd(), 1.5) * 33.5;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (inLane(x, z)) continue;
    if (!okSpot(x, z)) continue;
    let far = true;
    for (const p of placed) if (Math.hypot(x - p.x, z - p.z) < 4.4) { far = false; break; }
    if (!far) continue;
    let clear = true;
    for (const s of o.stories) if (Math.hypot(x - s.x, z - s.z) < 5) { clear = false; break; }
    if (!clear) continue;
    placed.push({ x, z });
  }

  const ctx: Ctx = {
    rnd, gy: 0, prop: propGeos, blockers: o.blockers,
    bush: bushes, flower: flowers, grass: blades, canopy, trunk, pal, dots: rec.dots,
  };
  for (const p of placed) {
    const gy = o.heightAt(p.x, p.z);
    // 1-2 trees near the heart, form drawn from the theme's weighted mix.
    const nt = 1 + (rnd() < 0.45 ? 1 : 0);
    for (let i = 0; i < nt; i++) {
      const tx = p.x + (rnd() - 0.5) * 4, tz = p.z + (rnd() - 0.5) * 4;
      if (okSpot(tx, tz) && !inLane(tx, tz) && Math.hypot(tx, tz) > 24) {
        treeAt(tx, tz, pickForm(mix, rnd()));
      }
    }
    // 3-6 bushes around.
    const den = rec.density ?? 1;
    const nb = Math.round((7 + Math.floor(rnd() * 5)) * den);
    for (let i = 0; i < nb; i++) {
      const bx = p.x + (rnd() - 0.5) * 8, bz = p.z + (rnd() - 0.5) * 8;
      if (okSpot(bx, bz)) bushes.push({ x: bx, z: bz, s: 1.0 + rnd() * 1.0 });
    }
    // Flower carpet + grass skirt.
    const nf = Math.round((26 + Math.floor(rnd() * 12)) * den);
    const drift = (cx: number, cz: number, n: number): void => {
      const cols = pal.flowers;
      for (let k = 0; k < n; k++) {
        const fx = cx + (rnd() - 0.5) * 1.2, fz = cz + (rnd() - 0.5) * 1.2;
        if (!okSpot(fx, fz)) continue;
        flowers.push({ x: fx, z: fz, c: G(cols[Math.floor(rnd() * cols.length)]!) });
      }
    };
    for (let i = 0; i < Math.round(nf / 2); i++) {
      const a = rnd() * Math.PI * 2, rr = 1 + rnd() * 3.2;
      const fx = p.x + Math.cos(a) * rr, fz = p.z + Math.sin(a) * rr;
      if (!okSpot(fx, fz)) continue;
      const cols = pal.flowers;
      flowers.push({ x: fx, z: fz, c: G(cols[Math.floor(rnd() * cols.length)]!) });
    }
    for (let i = 0; i < 6; i++) {
      const a = rnd() * Math.PI * 2, rr = 1 + rnd() * 3.2;
      drift(p.x + Math.cos(a) * rr, p.z + Math.sin(a) * rr, Math.round(nf / 12));
    }
    const ng = Math.round((200 + Math.floor(rnd() * 60)) * den);
    // Thin curved blades, capped at 0.22 m near the arena.
    const tuftBlade = (gx: number, gz: number): void => {
      blades.push({ x: gx, z: gz, s: Math.hypot(gx, gz) < 27 ? 0.1 + rnd() * 0.12 : 0.3 + rnd() * 0.25 });
    };
    const tuft = (cx: number, cz: number, n: number): void => {
      for (let k = 0; k < n; k++) {
        const gx = cx + (rnd() - 0.5) * 0.9, gz = cz + (rnd() - 0.5) * 0.9;
        if (Math.hypot(gx, gz) < 21 || Math.hypot(gx, gz) > 59) continue;
        if (!Number.isFinite(o.heightAt(gx, gz)) || o.heightAt(gx, gz) < -0.15) continue;
        tuftBlade(gx, gz);
      }
    };
    for (let i = 0; i < Math.round(ng * 0.4); i++) {
      const a = rnd() * Math.PI * 2, rr = 0.5 + rnd() * 4.5;
      const gx = p.x + Math.cos(a) * rr, gz = p.z + Math.sin(a) * rr;
      if (Math.hypot(gx, gz) < 21 || Math.hypot(gx, gz) > 59) continue;
      if (!Number.isFinite(o.heightAt(gx, gz)) || o.heightAt(gx, gz) < -0.15) continue;
      tuftBlade(gx, gz);
    }
    for (let i = 0; i < 8; i++) {
      const a = rnd() * Math.PI * 2, rr = 1 + rnd() * 3.5;
      tuft(p.x + Math.cos(a) * rr, p.z + Math.sin(a) * rr, Math.round(ng * 0.075));
    }
    // Rocks.
    if (rnd() < 0.85) {
      const rx = p.x + (rnd() - 0.5) * 6, rz = p.z + (rnd() - 0.5) * 6;
      if (okSpot(rx, rz)) {
        const s = 0.5 + rnd() * (rec.props.includes('boulder') ? 2.2 : 0.8);
        rocks.push({ x: rx, z: rz, s });
        if (s > 1.1) o.blockers.push({ x: rx, z: rz, r: 0.8 * s });
      }
    }
    // One prop from the recipe, at the cluster edge.
    const kind = rec.props[Math.floor(rnd() * rec.props.length)]!;
    const a = rnd() * Math.PI * 2;
    const px = p.x + Math.cos(a) * 3.4, pz = p.z + Math.sin(a) * 3.4;
    if (okSpot(px, pz) && !inLane(px, pz)) {
      ctx.gy = o.heightAt(px, pz);
      PROPS[kind](ctx, px, pz, 0.85 + rnd() * 0.5);
    }
  }

  // NOTE: no ground sheets under flower clusters. Flower carpets are instanced
  // small flowers only (see the theme engine's flowers() call); flat coloured
  // triangles on the ground read as rendering artefacts, not plants.
  //
  // Blade heights: near the arena (r < 27) blades stay at or below 0.22 m and
  // thin, so the fringe never reads as broad slabs taller than the player.
  const bladeS = (x: number, z: number): number =>
    Math.hypot(x, z) < 27 ? 0.1 + rnd() * 0.12 : 0.3 + rnd() * 0.25;
  // Rim fill: walkable groundcover drifts hugging r 21-26 (tufts + petals).
  {
    const rimN = Math.round(110 * (rec.density ?? 1));
    const cols = pal.flowers;
    for (let i = 0; i < rimN; i++) {
      const a = rnd() * Math.PI * 2, rr = 21 + rnd() * 5;
      const cx = Math.cos(a) * rr, cz = Math.sin(a) * rr;
      let bad = false;
      for (const st of o.stories) if (Math.hypot(cx - st.x, cz - st.z) < 2.6) { bad = true; break; }
      if (bad) continue;
      const ch = o.heightAt(cx, cz);
      if (!Number.isFinite(ch) || ch < -0.15) continue;
      bushes.push({ x: cx, z: cz, s: 0.7 + rnd() * 0.3 });
      for (let k = 0; k < 8; k++) {
        const x = cx + (rnd() - 0.5) * 1.4, z = cz + (rnd() - 0.5) * 1.4;
        if (Math.hypot(x, z) < 21 || Math.hypot(x, z) > 27) continue;
        const h = o.heightAt(x, z);
        if (!Number.isFinite(h) || h < -0.15) continue;
        if (rnd() < 0.7) blades.push({ x, z, s: bladeS(x, z) });
        else flowers.push({ x, z, c: G(cols[Math.floor(rnd() * cols.length)]!) });
      }
    }
  }
  // Arena-edge fringe: low grass + 12 colour accents all round, never blocking.
  for (let i = 0; i < Math.round(1200 * (rec.density ?? 1)); i++) {
    const a = rnd() * Math.PI * 2, r = 20.4 + rnd() * 4.5;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    const fh = o.heightAt(x, z);
    if (!Number.isFinite(fh) || fh < -0.15) continue;
    blades.push({ x, z, s: bladeS(x, z) });
  }
  for (let i = 0; i < Math.round(12 * (rec.density ?? 1)); i++) {
    const a = (i / 12) * Math.PI * 2 + rnd() * 0.4, r = 20.8 + rnd() * 3.5;
    const cx = Math.cos(a) * r, cz = Math.sin(a) * r;
    for (let k = 0; k < 8; k++) {
      const x = cx + (rnd() - 0.5) * 1.6, z = cz + (rnd() - 0.5) * 1.6;
      if (Math.hypot(x, z) < 20.3) continue;
      const ah = o.heightAt(x, z);
      if (!Number.isFinite(ah) || ah < -0.15) continue;
      let nearStory = false;
      for (const s of o.stories) if (Math.hypot(x - s.x, z - s.z) < 2.2) { nearStory = true; break; }
      if (nearStory) continue;
      const cols = pal.flowers;
      flowers.push({ x, z, c: G(cols[Math.floor(rnd() * cols.length)]!) });
    }
  }

  const group = new THREE.Group();
  let calls = 0, tris = 0;
  const add = (m: THREE.Object3D, t: number): void => {
    group.add(m); calls++; tris += t;
  };
  // Static merge: trees, bushes, flowers, rocks and props all bake into ONE
  // vertex-coloured clay mesh (1 draw call). Only grass (wind sway) and
  // critters (CPU flap) stay separate.
  const BM = new THREE.Matrix4(), BQ = new THREE.Quaternion(), BV = new THREE.Vector3(), BS = new THREE.Vector3(), BE = new THREE.Euler();
  const bake = (
    src: THREE.BufferGeometry, color: THREE.Color, mul: boolean,
    px: number, py: number, pz: number, sx: number, sy: number, sz: number, ry = 0, rx = 0, rz = 0,
  ): void => {
    if (!Number.isFinite(px + py + pz) || !Number.isFinite(sx + sy + sz)) return;
    const g = src.clone();
    BE.set(rx, ry, rz); BQ.setFromEuler(BE); BV.set(px, py, pz); BS.set(sx, sy, sz);
    BM.compose(BV, BQ, BS);
    g.applyMatrix4(BM);
    const n = g.attributes.position.count;
    const col = new Float32Array(n * 3);
    const pp = g.attributes.position as THREE.BufferAttribute;
    const srcAttr = g.attributes.color as THREE.BufferAttribute | undefined;
    for (let i = 0; i < n; i++) {
      // Per-vertex clay mottle so smooth toy surfaces still carry texture.
      // Hashed on position (not index) so welded verts shade identically.
      const hx = pp.getX(i) * 12.9898 + pp.getY(i) * 78.233 + pp.getZ(i) * 37.719;
      const fr = Math.abs(Math.sin(hx) * 43758.5453) % 1;
      const j = 0.9 + fr * 0.2;
      if (srcAttr && mul) {
        col[i * 3] = srcAttr.getX(i) * color.r * j;
        col[i * 3 + 1] = srcAttr.getY(i) * color.g * j;
        col[i * 3 + 2] = srcAttr.getZ(i) * color.b * j;
      } else {
        col[i * 3] = color.r * j; col[i * 3 + 1] = color.g * j; col[i * 3 + 2] = color.b * j;
      }
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    propGeos.push(g);
  };
  const tintTmp = new THREE.Color();

  // Canopies: one baked clay geometry per tree form — domes, fronds, paddles,
  // cones, ellipsoids — never flat octagonal plates.
  const geoCache = new Map<TreeForm, THREE.BufferGeometry>();
  const geoFor = (v: TreeForm): THREE.BufferGeometry => {
    let g = geoCache.get(v);
    if (!g) {
      if (v === 'palm' || v === 'coconut' || v === 'datepalm') g = frondGeo(leafC, leafL);
      else if (v === 'banana') g = paddleGeo(leafC, leafL);
      else if (v === 'pine' || v === 'juniper') g = coneGeo(leafC, leafL);
      else if (v === 'poplar') g = ellGeo(leafC, leafL);
      else if (v === 'acacia') g = discGeo(leafC, leafL);
      else if (v === 'araucaria') g = tierGeo(leafC, leafL);
      else if (v === 'blossom') g = domeGeo(leafC, leafL, G(pal.flowers[0] ?? '#f2f2f2'));
      else g = domeGeo(leafC, leafL);
      scope.track(g);
      geoCache.set(v, g);
    }
    return g;
  };
  for (const cp of canopy) {
    bake(geoFor(cp.v ?? 'round'), tintTmp.setScalar(0.9 + rnd() * 0.2), true,
      cp.x, cp.y, cp.z, cp.sx, cp.sy, cp.sz, cp.ry ?? rnd() * Math.PI * 2, cp.rx ?? 0, cp.rz ?? 0);
  }
  // Trunks: tapered cylinders baked into the static mesh.
  const trunkGeo = scope.track(new THREE.CylinderGeometry(0.16, 0.26, 1, 7, 1, true));
  trunkGeo.translate(0, 0.5, 0);
  for (const t of trunk) {
    bake(trunkGeo, tintTmp.set(t.c ?? pal.trunk).offsetHSL(0, 0, (rnd() - 0.5) * 0.08), false,
      t.x, t.gy - 0.05, t.z, t.r / 0.2, t.h, t.r / 0.2, rnd() * Math.PI);
  }
  // Willow droops + mangrove stilt roots baked into the static mesh.
  const strandG = scope.track(strandGeo(leafL));
  for (const st of strands) bake(strandG, leafL, false, st.x, st.y, st.z, st.s, st.h / 1.6, st.s);
  const stickG = scope.track(stickGeo());
  for (const rt of roots) {
    bake(stickG, rt.c, false, rt.x, rt.y, rt.z, rt.r / 0.075, rt.h, rt.r / 0.075, 0, rt.rx, rt.rz);
  }
  // Bushes: squashed clay icosahedra baked into the static mesh.
  const bushGeo = scope.track(new THREE.IcosahedronGeometry(0.6, 1));
  bushGeo.scale(1, 0.72, 1);
  const bushA = G(pal.bush[0]), bushB = G(pal.bush[1]);
  for (const b of bushes) {
    bake(bushGeo, tintTmp.copy(bushA).lerp(bushB, rnd()), false,
      b.x, o.heightAt(b.x, b.z) + 0.28 * b.s, b.z, b.s, b.s, b.s, rnd() * Math.PI * 2);
  }
  // Meadow flowers on stems (head + stalk + leaf), like the demo: canopy
  // dots keep their baked head only.
  const flowerGeo = scope.track(new THREE.IcosahedronGeometry(0.13, 0));
  const stemGeo = scope.track(new THREE.CylinderGeometry(0.022, 0.032, 1, 4, 1, true));
  stemGeo.translate(0, 0.5, 0);
  { // stalks catch the sky fill: tilt the sideways cylinder normals upward
    const sn = stemGeo.attributes.normal as THREE.BufferAttribute;
    const v = new THREE.Vector3();
    for (let i = 0; i < sn.count; i++) {
      v.set(sn.getX(i) * 0.35, 0.9, sn.getZ(i) * 0.35).normalize();
      sn.setXYZ(i, v.x, v.y, v.z);
    }
  }
  const leafGeo = scope.track(new THREE.PlaneGeometry(0.16, 0.1));
  leafGeo.translate(0.08, 0, 0);
  const stemC = G(pal.bush[0]).offsetHSL(0, 0.04, 0.06);
  let leafN = 0;
  for (const f of flowers) {
    const fy = f.y ?? o.heightAt(f.x, f.z);
    if (!Number.isFinite(fy)) continue;
    if (f.y === undefined && fy < -0.15) continue; // prop petals never float on water
    const fs = 0.7 + rnd() * 0.5;
    if (f.y === undefined) {
      const stemH = 0.3 + rnd() * 0.18;
      bake(stemGeo, stemC, false, f.x, fy - 0.02, f.z, 1, stemH, 1);
      leafN++;
      if (leafN % 2 === 0) { // one small leaf halfway up, alternating sides
        bake(leafGeo, stemC, false, f.x, fy + stemH * 0.45, f.z,
          1, 1, 1, rnd() * Math.PI * 2, 0, leafN % 4 === 0 ? 0.5 : -0.5);
      }
      bake(flowerGeo, f.c, false, f.x, fy + stemH, f.z, fs, fs * 0.85, fs, rnd() * Math.PI);
    } else {
      bake(flowerGeo, f.c, false, f.x, f.y, f.z, fs, fs, fs, rnd() * Math.PI);
    }
  }
  // Rocks: displaced clay icosahedra baked into the static mesh.
  const rockGeo = scope.track(new THREE.IcosahedronGeometry(0.5, 1));
  {
    const pp = rockGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pp.count; i++) {
      const n = 1 + Math.sin(pp.getX(i) * 3.1) * Math.sin(pp.getY(i) * 2.7) * 0.28;
      pp.setXYZ(i, pp.getX(i) * n, pp.getY(i) * n * 0.62, pp.getZ(i) * n);
    }
    rockGeo.computeVertexNormals();
  }
  const rockC = G(pal.rock);
  for (const r of rocks) {
    bake(rockGeo, tintTmp.copy(rockC).offsetHSL(0, 0, (rnd() - 0.5) * 0.1), false,
      r.x, o.heightAt(r.x, r.z) - 0.08 * r.s, r.z,
      r.s * (0.8 + rnd() * 0.4), r.s * (0.6 + rnd() * 0.5), r.s * (0.8 + rnd() * 0.4), rnd() * Math.PI * 2);
  }
  // Grass + critters: one instanced blade mesh with a light wind sway. The last
  // 12 slots are butterflies/birds: same blade geometry stretched into wings,
  // re-posed every frame on circular paths.
  {
    const NN = 12;
    const total = blades.length + NN;
    // Thin curved blade, 7 cm wide: no broad flat slabs. Normals tilt up
    // (not sideways) so blades catch the sky fill instead of going black.
    const geo = scope.track(new THREE.PlaneGeometry(0.07, 1.0, 1, 3));
    {
      const pp = geo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < pp.count; i++) {
        const y = pp.getY(i) + 0.5; // 0 at root, 1 at tip
        pp.setX(i, pp.getX(i) * (1 - y * 0.8)); // taper to a tip
        pp.setZ(i, y * y * 0.14); // gentle arch
      }
      const nn = geo.attributes.normal as THREE.BufferAttribute;
      for (let i = 0; i < nn.count; i++) {
        const side = pp.getX(i) >= 0 ? 1 : -1;
        const inv = new THREE.Vector3(side * 0.28, 1, 0.3).normalize();
        nn.setXYZ(i, inv.x, inv.y, inv.z);
      }
      geo.translate(0, 0.5, 0);
    }
    // Thin blades need an emissive floor like the kit grass has, or their
    // dark sides render near-black against the sunlit ground.
    const mat = scope.track(new THREE.MeshStandardMaterial({
      side: THREE.DoubleSide, roughness: 0.85,
      emissive: new THREE.Color('#2c3816'), emissiveIntensity: 0.9,
    }));
    const uT = { value: 0 };
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uT = uT as unknown as { value: number };
      sh.vertexShader = `uniform float uT;\n` + sh.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        { vec4 wp0 = instanceMatrix * vec4(0.0,0.0,0.0,1.0);
          float bw = uv.y * uv.y;
          transformed.x += sin(uT * 2.0 + wp0.x * 1.7 + wp0.z * 2.3) * 0.05 * bw; }`,
      );
    };
    mat.customProgramCacheKey = () => 'dress-grass';
    const im = new THREE.InstancedMesh(geo, mat, total);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), vv = new THREE.Vector3(), ss = new THREE.Vector3();
    const e = new THREE.Euler();
    blades.forEach((b, i) => {
      vv.set(b.x, o.heightAt(b.x, b.z) - 0.02, b.z); ss.set(1, b.s, 1);
      q.setFromEuler(new THREE.Euler((rnd() - 0.5) * 0.2, rnd() * Math.PI * 2, (rnd() - 0.5) * 0.2));
      m4.compose(vv, q, ss);
      im.setMatrixAt(i, m4);
      const pair = pal.grass[Math.floor(rnd() * pal.grass.length)]!;
      im.setColorAt(i, G(pair[0]).lerp(G(pair[1]), rnd() * 0.5));
    });
    const bird = rec.critters === 'birds';
    const cc = G(pal.critter);
    const home = placed.length ? placed : [{ x: 30, z: 0 }];
    const seeds = Array.from({ length: NN }, () => ({
      c: home[Math.floor(rnd() * home.length)]!,
      r: 2 + rnd() * 3.5, h: (bird ? 4.5 : 1.8) + rnd() * (bird ? 2.5 : 1.6),
      sp: (0.25 + rnd() * 0.4) * (rnd() < 0.5 ? 1 : -1), ph: rnd() * Math.PI * 2,
    }));
    seeds.forEach((sd, k) => {
      im.setColorAt(blades.length + k, cc.clone().offsetHSL(0, 0, (rnd() - 0.5) * 0.15));
    });
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    im.frustumCulled = false;
    const tickCritters = (t: number): void => {
      seeds.forEach((sd, k) => {
        const a = sd.ph + t * sd.sp;
        vv.set(sd.c.x + Math.cos(a) * sd.r, o.heightAt(sd.c.x, sd.c.z) + sd.h + Math.sin(t * 1.3 + sd.ph) * 0.4, sd.c.z + Math.sin(a) * sd.r);
        e.set(0.3, -a + (sd.sp > 0 ? 0 : Math.PI), Math.sin(t * (bird ? 6 : 14) + sd.ph) * (bird ? 0.35 : 0.7));
        q.setFromEuler(e);
        const ws = bird ? 7 : 3.2;
        ss.set(ws, 0.32, 1);
        m4.compose(vv, q, ss);
        im.setMatrixAt(blades.length + k, m4);
      });
      im.instanceMatrix.needsUpdate = true;
    };
    tickCritters(0);
    scope.onUpdate((t) => { uT.value = t; tickCritters(t); });
    add(im, total * 2);
  }
  // Everything static (trees, bushes, flowers, rocks, props): one merged clay mesh.
  if (propGeos.length) {
    const geo = scope.track(mergeGeos(propGeos));
    const sp = scope.track(speckle());
    const mat = scope.track(new THREE.MeshStandardMaterial({ vertexColors: true, map: sp, roughness: 0.8, side: THREE.DoubleSide }));
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true; mesh.receiveShadow = true;
    add(mesh, Math.round(geo.attributes.position!.count / 3));
  }
  scope.add(group);
  return {
    object: group, dispose: () => { scope.scene.remove(group); },
    stats: { calls, tris, clusters: placed.length },
  };
}
