// CN clay animals: giant panda family, red-crowned crane, bactrian camel,
// festival dragon puppet. Lovely rounded clay, lathe/merged smooth bodies,
// tapered legs (never sausages), walk cycles where they walk. Geometries and
// materials are module-cached; per-animal only small pivots move.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ballGeo, boxGeo, clay, lathe } from './cn-shared.ts';

export interface Animal {
  group: THREE.Group;
  update(t: number, dt: number, moving: boolean): void;
}

type V3 = [number, number, number];
const M4 = (
  x: number, y: number, z: number,
  o?: { ry?: number; rx?: number; rz?: number; s?: V3 | number },
): THREE.Matrix4 => {
  const s = o?.s;
  const sv = typeof s === 'number' ? new THREE.Vector3(s, s, s)
    : new THREE.Vector3(s?.[0] ?? 1, s?.[1] ?? 1, s?.[2] ?? 1);
  return new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(o?.rx ?? 0, o?.ry ?? 0, o?.rz ?? 0)),
    sv);
};

interface VPart { g: THREE.BufferGeometry; c: string; m: THREE.Matrix4 }
function painted(parts: VPart[]): THREE.BufferGeometry {
  const list = parts.map(({ g, c, m }) => {
    const n = g.index ? g.toNonIndexed() : g.clone();
    n.applyMatrix4(m);
    const count = n.attributes.position!.count;
    const arr = new Float32Array(count * 3);
    const col = new THREE.Color(c);
    for (let i = 0; i < count; i++) { arr[i * 3] = col.r; arr[i * 3 + 1] = col.g; arr[i * 3 + 2] = col.b; }
    n.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    n.deleteAttribute('uv');
    return n;
  });
  const out = mergeGeometries(list, false)!;
  list.forEach((g) => g.dispose());
  return out;
}

const vcGeoCache = new Map<string, THREE.BufferGeometry>();
function vcGeo(key: string, build: () => VPart[]): THREE.BufferGeometry {
  let g = vcGeoCache.get(key);
  if (!g) { g = painted(build()); vcGeoCache.set(key, g); }
  return g;
}
const vcMat = (): THREE.Material => clay('#ffffff', { vertexColors: true });

let phaseSeed = 0.7;
const nextPhase = (): number => { phaseSeed = (phaseSeed + 1.618) % 6.283; return phaseSeed; };

// ---------- giant panda ----------
const PANDA_WHITE = '#f6f3ea', PANDA_BLACK = '#2e2a28', PANDA_NOSE = '#4a3a34';

function pandaBodyGeo(): THREE.BufferGeometry {
  return vcGeo('panda-body', () => [
    { g: lathe([[0.02, -0.4], [0.34, -0.34], [0.44, -0.05], [0.4, 0.28], [0.24, 0.46], [0.02, 0.5]], 14), c: PANDA_WHITE, m: M4(0, 0.52, 0) },
    // stubby arms hugging bamboo, stubby haunches: tapered capsules, never sausages
    { g: new THREE.CapsuleGeometry(0.11, 0.22, 4, 10), c: PANDA_BLACK, m: M4(0.3, 0.5, 0.28, { rz: -0.5 }) },
    { g: new THREE.CapsuleGeometry(0.11, 0.22, 4, 10), c: PANDA_BLACK, m: M4(-0.3, 0.5, 0.28, { rz: 0.5 }) },
    { g: new THREE.CapsuleGeometry(0.13, 0.2, 4, 10), c: PANDA_BLACK, m: M4(0.32, 0.24, -0.05, { rx: 1.35 }) },
    { g: new THREE.CapsuleGeometry(0.13, 0.2, 4, 10), c: PANDA_BLACK, m: M4(-0.32, 0.24, -0.05, { rx: 1.35 }) },
    { g: ballGeo(1), c: PANDA_WHITE, m: M4(0, 0.3, -0.42, { s: [0.16, 0.14, 0.12] }) },
  ]);
}
function pandaHeadGeo(): THREE.BufferGeometry {
  return vcGeo('panda-head', () => [
    { g: ballGeo(2), c: PANDA_WHITE, m: M4(0, 0, 0, { s: [0.3, 0.28, 0.27] }) },
    { g: ballGeo(1), c: PANDA_BLACK, m: M4(0.17, 0.2, 0.02, { s: [0.11, 0.13, 0.08] }) },
    { g: ballGeo(1), c: PANDA_BLACK, m: M4(-0.17, 0.2, 0.02, { s: [0.11, 0.13, 0.08] }) },
    // eye patches tilted toward the muzzle, with bead eyes proud of them
    { g: ballGeo(1), c: PANDA_BLACK, m: M4(0.12, 0.02, 0.24, { ry: 0.4, s: [0.09, 0.12, 0.05] }) },
    { g: ballGeo(1), c: PANDA_BLACK, m: M4(-0.12, 0.02, 0.24, { ry: -0.4, s: [0.09, 0.12, 0.05] }) },
    { g: ballGeo(1), c: '#141210', m: M4(0.11, 0.05, 0.28, { s: 0.032 }) },
    { g: ballGeo(1), c: '#141210', m: M4(-0.11, 0.05, 0.28, { s: 0.032 }) },
    { g: ballGeo(1), c: PANDA_NOSE, m: M4(0, -0.06, 0.27, { s: [0.055, 0.045, 0.04] }) },
  ]);
}

/** Giant panda: sits and munches; waddles when moving. Faces +Z. ~1 m tall. */
export function makePanda(scale = 1): Animal {
  const group = new THREE.Group();
  const mat = vcMat();
  const body = new THREE.Mesh(pandaBodyGeo(), mat);
  body.castShadow = true;
  group.add(body);
  const headG = new THREE.Group();
  headG.position.set(0, 1.02, 0.12);
  const head = new THREE.Mesh(pandaHeadGeo(), mat);
  head.castShadow = true;
  headG.add(head);
  group.add(headG);
  group.scale.setScalar(scale);
  const phase = nextPhase();
  let roll = 0;
  return {
    group,
    update(t: number, _dt: number, moving: boolean) {
      void _dt;
      if (moving) {
        // waddle: roll and bob read as a walk with no leg articulation
        group.rotation.z = Math.sin(t * 5 + phase) * 0.12;
        group.position.y = Math.abs(Math.sin(t * 5 + phase)) * 0.06;
        headG.rotation.x = Math.sin(t * 5 + phase + 1) * 0.1;
      } else {
        // munching: rhythmic head dip and cheek squash
        const chew = Math.sin(t * 6 + phase);
        headG.rotation.x = 0.25 + chew * 0.14;
        headG.position.y = 1.02 + Math.abs(chew) * -0.02;
        group.rotation.z *= 0.9;
        group.position.y *= 0.9;
      }
      void roll;
    },
  };
}
/** A cub rolling right over in delight (highlight gag): drives group rotation. */
export function pandaRoll(a: Animal, k: number): void {
  a.group.rotation.y = k * Math.PI * 2;
  a.group.rotation.z = Math.sin(k * Math.PI) * 0.9;
}

// ---------- red-crowned crane ----------
function craneGeo(): THREE.BufferGeometry {
  return vcGeo('crane', () => [
    // gliding body: torpedo breast, folded tail plume, trailing legs
    { g: lathe([[0.02, -0.3], [0.14, -0.22], [0.16, 0.02], [0.11, 0.2], [0.03, 0.28]], 10), c: '#f4f1e8', m: M4(0, 0, 0, { rx: Math.PI / 2 }) },
    { g: ballGeo(1), c: '#f4f1e8', m: M4(0, 0.1, 0.26, { s: [0.09, 0.09, 0.1] }) },
    // S neck rising from the breast, black with a white cheek flash
    { g: new THREE.CapsuleGeometry(0.045, 0.3, 4, 8), c: '#23211f', m: M4(0, 0.28, 0.3, { rx: 0.25 }) },
    { g: ballGeo(1), c: '#f4f1e8', m: M4(0, 0.32, 0.36, { s: [0.05, 0.04, 0.04] }) },
    { g: ballGeo(1), c: '#d8352a', m: M4(0, 0.5, 0.33, { s: [0.045, 0.03, 0.045] }) }, // bare red crown
    { g: lathe([[0.01, 0], [0.035, 0.05], [0.012, 0.14]], 8), c: '#c9963c', m: M4(0, 0.48, 0.44, { rx: 1.2 }) }, // beak
    { g: new THREE.CapsuleGeometry(0.03, 0.3, 3, 6), c: '#23211f', m: M4(0.06, -0.08, -0.3, { rx: 1.5 }) },
    { g: new THREE.CapsuleGeometry(0.03, 0.3, 3, 6), c: '#23211f', m: M4(-0.06, -0.08, -0.3, { rx: 1.5 }) },
    // broad wings locked in a gentle V glide
    { g: boxGeo(), c: '#f4f1e8', m: M4(0.55, 0.12, -0.02, { rz: 0.22, s: [0.85, 0.035, 0.34] }) },
    { g: boxGeo(), c: '#f4f1e8', m: M4(-0.55, 0.12, -0.02, { rz: -0.22, s: [0.85, 0.035, 0.34] }) },
    { g: boxGeo(), c: '#23211f', m: M4(0.95, 0.2, -0.04, { rz: 0.22, s: [0.22, 0.03, 0.3] }) },
    { g: boxGeo(), c: '#23211f', m: M4(-0.95, 0.2, -0.04, { rz: -0.22, s: [0.22, 0.03, 0.3] }) },
  ]);
}

/** Red-crowned crane in a glide: caller flies the path, we bank and breathe. */
export function makeCrane(scale = 1): Animal {
  const group = new THREE.Group();
  const body = new THREE.Mesh(craneGeo(), vcMat());
  body.castShadow = true;
  group.add(body);
  group.scale.setScalar(scale);
  const phase = nextPhase();
  return {
    group,
    update(t: number, _dt: number, _moving: boolean) {
      void _dt; void _moving;
      body.position.y = Math.sin(t * 2.2 + phase) * 0.05;
      group.rotation.z = Math.sin(t * 0.7 + phase) * 0.18; // banking
    },
  };
}

// ---------- bactrian camel ----------
const CAMEL_TAN = '#c8955c', CAMEL_DARK = '#8a5f36';
function camelBodyGeo(): THREE.BufferGeometry {
  return vcGeo('camel-body', () => [
    { g: lathe([[0.02, -0.5], [0.42, -0.42], [0.55, -0.1], [0.5, 0.25], [0.3, 0.45], [0.02, 0.5]], 12), c: CAMEL_TAN, m: M4(0, 1.15, 0, { rx: Math.PI / 2, s: [1, 1, 1.35] }) },
    { g: ballGeo(1), c: CAMEL_DARK, m: M4(0, 1.72, 0.25, { s: [0.24, 0.3, 0.24] }) }, // twin humps
    { g: ballGeo(1), c: CAMEL_DARK, m: M4(0, 1.72, -0.3, { s: [0.24, 0.3, 0.24] }) },
    // four sturdy tapered legs, slightly bent, hooves dark
    { g: new THREE.CapsuleGeometry(0.09, 0.75, 4, 8), c: CAMEL_TAN, m: M4(0.24, 0.5, 0.5) },
    { g: new THREE.CapsuleGeometry(0.09, 0.75, 4, 8), c: CAMEL_TAN, m: M4(-0.24, 0.5, 0.5) },
    { g: new THREE.CapsuleGeometry(0.09, 0.75, 4, 8), c: CAMEL_TAN, m: M4(0.24, 0.5, -0.5) },
    { g: new THREE.CapsuleGeometry(0.09, 0.75, 4, 8), c: CAMEL_TAN, m: M4(-0.24, 0.5, -0.5) },
    { g: boxGeo(), c: CAMEL_DARK, m: M4(0.24, 0.08, 0.5, { s: [0.16, 0.1, 0.2] }) },
    { g: boxGeo(), c: CAMEL_DARK, m: M4(-0.24, 0.08, 0.5, { s: [0.16, 0.1, 0.2] }) },
    { g: boxGeo(), c: CAMEL_DARK, m: M4(0.24, 0.08, -0.5, { s: [0.16, 0.1, 0.2] }) },
    { g: boxGeo(), c: CAMEL_DARK, m: M4(-0.24, 0.08, -0.5, { s: [0.16, 0.1, 0.2] }) },
    { g: new THREE.CapsuleGeometry(0.035, 0.5, 3, 6), c: CAMEL_DARK, m: M4(0, 1.1, -1.05, { rx: 0.5 }) }, // tassel tail
  ]);
}
function camelHeadGeo(): THREE.BufferGeometry {
  return vcGeo('camel-head', () => [
    { g: new THREE.CapsuleGeometry(0.11, 0.55, 4, 8), c: CAMEL_TAN, m: M4(0, 0.35, 0, { rx: -0.35 }) }, // long curved neck
    { g: ballGeo(1), c: CAMEL_TAN, m: M4(0, 0.72, 0.14, { s: [0.16, 0.15, 0.24] }) },
    { g: ballGeo(1), c: CAMEL_TAN, m: M4(0.09, 0.85, 0.05, { s: [0.05, 0.09, 0.05] }) }, // ears
    { g: ballGeo(1), c: CAMEL_TAN, m: M4(-0.09, 0.85, 0.05, { s: [0.05, 0.09, 0.05] }) },
    { g: ballGeo(1), c: '#3a2a1c', m: M4(0.07, 0.74, 0.3, { s: 0.028 }) }, // gentle eyes
    { g: ballGeo(1), c: '#3a2a1c', m: M4(-0.07, 0.74, 0.3, { s: 0.028 }) },
    { g: ballGeo(2), c: '#e8c895', m: M4(0, 0.64, 0.32, { s: [0.1, 0.08, 0.08] }) }, // muzzle
  ]);
}

/** Bactrian camel: sways and nods; legs stay planted, body roll sells the gait. */
export function makeCamel(scale = 1): Animal {
  const group = new THREE.Group();
  const mat = vcMat();
  const body = new THREE.Mesh(camelBodyGeo(), mat);
  body.castShadow = true;
  group.add(body);
  const neckG = new THREE.Group();
  neckG.position.set(0, 1.62, 0.62);
  const head = new THREE.Mesh(camelHeadGeo(), mat);
  head.castShadow = true;
  neckG.add(head);
  group.add(neckG);
  group.scale.setScalar(scale);
  const phase = nextPhase();
  return {
    group,
    update(t: number, _dt: number, moving: boolean) {
      void _dt;
      const w = moving ? 1 : 0.25;
      group.rotation.z = Math.sin(t * 2.4 + phase) * 0.05 * w; // ship-of-the-desert sway
      const bob = moving ? Math.abs(Math.sin(t * 2.4 + phase)) * 0.07 : Math.sin(t * 1.1 + phase) * 0.015;
      body.position.y = bob;
      neckG.rotation.x = Math.sin(t * (moving ? 2.4 : 0.9) + phase) * (moving ? 0.12 : 0.06);
    },
  };
}

// ---------- jade rabbit ----------
const RABBIT_GREY = '#e8e2d4', RABBIT_PINK = '#e8a0a8';

function rabbitBodyGeo(): THREE.BufferGeometry {
  return vcGeo('rabbit-body', () => [
    // crouched loaf: heavy haunches, tucked front paws, powder-puff tail
    { g: lathe([[0.02, -0.2], [0.22, -0.16], [0.28, 0.02], [0.2, 0.18], [0.02, 0.24]], 12), c: RABBIT_GREY, m: M4(0, 0.26, -0.05, { rx: Math.PI / 2, s: [1, 1, 1.25] }) },
    { g: ballGeo(1), c: RABBIT_GREY, m: M4(0.16, 0.22, -0.18, { s: [0.14, 0.16, 0.2] }) }, // haunches
    { g: ballGeo(1), c: RABBIT_GREY, m: M4(-0.16, 0.22, -0.18, { s: [0.14, 0.16, 0.2] }) },
    { g: new THREE.CapsuleGeometry(0.045, 0.14, 3, 8), c: RABBIT_GREY, m: M4(0.08, 0.12, 0.22) }, // front paws
    { g: new THREE.CapsuleGeometry(0.045, 0.14, 3, 8), c: RABBIT_GREY, m: M4(-0.08, 0.12, 0.22) },
    { g: ballGeo(1), c: '#f7f3ea', m: M4(0, 0.3, -0.38, { s: 0.11 }) }, // tail puff
  ]);
}
function rabbitHeadGeo(): THREE.BufferGeometry {
  return vcGeo('rabbit-head', () => [
    { g: ballGeo(1), c: RABBIT_GREY, m: M4(0, 0, 0, { s: [0.15, 0.14, 0.15] }) },
    { g: new THREE.CapsuleGeometry(0.045, 0.22, 4, 8), c: RABBIT_GREY, m: M4(0.07, 0.3, -0.02, { rz: -0.12 }) }, // long ears
    { g: new THREE.CapsuleGeometry(0.045, 0.22, 4, 8), c: RABBIT_GREY, m: M4(-0.07, 0.3, -0.02, { rz: 0.12 }) },
    { g: ballGeo(1), c: RABBIT_PINK, m: M4(0.07, 0.26, 0.0, { s: [0.02, 0.05, 0.02] }) }, // inner ear
    { g: ballGeo(1), c: RABBIT_PINK, m: M4(-0.07, 0.26, 0.0, { s: [0.02, 0.05, 0.02] }) },
    { g: ballGeo(1), c: '#2b2320', m: M4(0.06, 0.03, 0.13, { s: 0.028 }) }, // bead eyes
    { g: ballGeo(1), c: '#2b2320', m: M4(-0.06, 0.03, 0.13, { s: 0.028 }) },
    { g: ballGeo(1), c: RABBIT_PINK, m: M4(0, -0.03, 0.15, { s: [0.03, 0.022, 0.02] }) }, // nose
  ]);
}

/** Jade rabbit: sits loaf-like, hops in a happy parabola when moving. */
export function makeRabbit(scale = 1): Animal {
  const group = new THREE.Group();
  const mat = vcMat();
  const body = new THREE.Mesh(rabbitBodyGeo(), mat);
  body.castShadow = true;
  group.add(body);
  const headG = new THREE.Group();
  headG.position.set(0, 0.52, 0.22);
  const head = new THREE.Mesh(rabbitHeadGeo(), mat);
  head.castShadow = true;
  headG.add(head);
  group.add(headG);
  group.scale.setScalar(scale);
  const phase = nextPhase();
  return {
    group,
    update(t: number, _dt: number, moving: boolean) {
      void _dt;
      if (moving) {
        const hop = Math.abs(Math.sin(t * 6 + phase));
        group.position.y = hop * 0.35;
        group.rotation.x = -hop * 0.25;
        headG.rotation.x = hop * 0.3;
      } else {
        // loaf: slow ear sway and nose wiggle breathing
        group.rotation.x = 0;
        headG.rotation.y = Math.sin(t * 0.9 + phase) * 0.35;
        headG.rotation.x = Math.sin(t * 2.2 + phase) * 0.06;
      }
    },
  };
}

// ---------- festival dragon puppet ----------
const DRAGON_RED = '#c8352a', DRAGON_GOLD = '#e8a13c', DRAGON_GREEN = '#3d7a57';

/** Festival dragon: pearl-chasing head + N segments on poles. Carriers are rigs. */
export function makeDragon(segments = 5): { group: THREE.Group; parts: THREE.Group[]; update(t: number): void } {
  const group = new THREE.Group();
  const mat = vcMat();
  const headGeo = vcGeo('dragon-head', () => [
    { g: ballGeo(2), c: DRAGON_RED, m: M4(0, 0, 0, { s: [0.3, 0.28, 0.4] }) },
    { g: ballGeo(1), c: DRAGON_GOLD, m: M4(0, 0.18, 0.1, { s: [0.12, 0.1, 0.14] }) }, // brow
    { g: ballGeo(1), c: '#fff6e0', m: M4(0.14, 0.08, 0.3, { s: 0.07 }) }, // pearl-eyes
    { g: ballGeo(1), c: '#fff6e0', m: M4(-0.14, 0.08, 0.3, { s: 0.07 }) },
    { g: ballGeo(1), c: '#141210', m: M4(0.14, 0.08, 0.36, { s: 0.03 }) },
    { g: ballGeo(1), c: '#141210', m: M4(-0.14, 0.08, 0.36, { s: 0.03 }) },
    { g: new THREE.CapsuleGeometry(0.035, 0.3, 3, 6), c: DRAGON_GOLD, m: M4(0.2, 0.3, -0.05, { rz: 0.7 }) }, // antlers
    { g: new THREE.CapsuleGeometry(0.035, 0.3, 3, 6), c: DRAGON_GOLD, m: M4(-0.2, 0.3, -0.05, { rz: -0.7 }) },
    { g: boxGeo(), c: '#fff6e0', m: M4(0, -0.14, 0.32, { s: [0.2, 0.06, 0.1] }) }, // grin
    { g: ballGeo(1), c: DRAGON_GOLD, m: M4(0, 0.3, 0.25, { s: [0.05, 0.05, 0.05] }) },
  ]);
  const segGeo = vcGeo('dragon-seg', () => [
    { g: ballGeo(2), c: DRAGON_RED, m: M4(0, 0, 0, { s: [0.26, 0.26, 0.3] }) },
    { g: ballGeo(1), c: DRAGON_GOLD, m: M4(0, 0.24, 0, { s: [0.1, 0.08, 0.12] }) }, // back scale tuft
    { g: ballGeo(1), c: DRAGON_GREEN, m: M4(0, -0.2, 0, { s: [0.12, 0.06, 0.14] }) },
  ]);
  const parts: THREE.Group[] = [];
  const headG = new THREE.Group();
  const head = new THREE.Mesh(headGeo, mat);
  head.castShadow = true;
  headG.add(head);
  group.add(headG);
  parts.push(headG);
  for (let i = 0; i < segments; i++) {
    const g = new THREE.Group();
    const s = new THREE.Mesh(segGeo, mat);
    s.castShadow = true;
    g.add(s);
    group.add(g);
    parts.push(g);
  }
  const phase = nextPhase();
  return {
    group, parts,
    update(t: number) {
      void phase;
      void t;
    },
  };
}
