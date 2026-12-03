// Land-mammal vignettes: one chunky quadruped builder (diagonal leg pairs trot,
// merged head/ears/horns, wagging tail) plus per-cue configs. Full rig = 6 draws,
// herd rig (legless bobber) = 3 draws, so pairs and herds stay within budget.
import * as THREE from 'three';
import { C, G, M, merged, mat4, eyes, rnd } from './clay.ts';
const LGEO = () => G.low();
import type { AudioKit } from '../../contract.ts';

export type Sfx = Parameters<AudioKit['play']>[0];
export type PathKind = 'walk' | 'fly' | 'swim' | 'still';
export interface Built {
  g: THREE.Group; tick(t: number, dt: number): void;
  path: PathKind; dur: number; sfx?: Sfx; dispose?: () => void;
}

type Ear = 'round' | 'point' | 'flop' | 'horn' | 'hornLong' | 'fan' | 'none';
type Tail = 'rope' | 'tuft' | 'none';
type Gait = 'walk' | 'trot' | 'gallop' | 'hop' | 'amble' | 'waddle';

interface QOpts {
  coat: number; patch?: number; belly?: number;
  len?: number; bulk?: number; legH?: number; legR?: number;
  headR?: number; headLift?: number; neck?: number;
  ear?: Ear; tail?: Tail; trunk?: boolean; hump?: boolean;
  dotEyes?: boolean; // bake eye dots into the head (saves the eye mesh for tight budgets)
  gait?: Gait; legs?: boolean; // legs:false = distant bobber (herds)
  stripes?: number; // dark back stripes baked into body + brow (tiger)
  muzzle?: number; // pale muzzle sphere on the face (tiger, bison, bear)
  earFlap?: boolean; // separate animated ears (elephant)
}

const GAIT: Record<Gait, { f: number; a: number; bob: number; hop: number }> = {
  walk: { f: 5.2, a: 0.5, bob: 0.05, hop: 0 },
  trot: { f: 7.5, a: 0.62, bob: 0.07, hop: 0 },
  gallop: { f: 10, a: 0.8, bob: 0.12, hop: 0.12 },
  hop: { f: 6.5, a: 0.55, bob: 0.05, hop: 0.45 },
  amble: { f: 3.6, a: 0.42, bob: 0.06, hop: 0 },
  waddle: { f: 6, a: 0.5, bob: 0.06, hop: 0 },
};

interface Quad { g: THREE.Group; inner: THREE.Group; tick(t: number, dt: number): void; len: number }

export function quad(o: QOpts): Quad {
  const len = o.len ?? 1.8, bulk = o.bulk ?? 0.55, legH = o.legH ?? 0.75;
  const legR = o.legR ?? 0.16, headR = o.headR ?? 0.42;
  const ear = o.ear ?? 'round', tail = o.tail ?? 'rope';
  const patch = o.patch ?? o.coat;
  const g = new THREE.Group(), inner = new THREE.Group();
  g.add(inner);
  const bodyY = legH + bulk * 0.85;
  const S = G.sph(), L = G.low();

  // body (hump + belly baked as extra blobs in the same mesh)
  const bodyParts = [{ c: o.coat, g: S, m: mat4(0, 0, 0, len / 2, bulk, bulk * 0.92) }];
  if (o.hump) bodyParts.push({ c: o.coat, g: S, m: mat4(-len * 0.1, bulk * 0.75, 0, len * 0.22, bulk * 0.55, bulk * 0.6) });
  if (o.belly !== undefined) bodyParts.push({ c: o.belly, g: S, m: mat4(0, -bulk * 0.55, 0, len * 0.4, bulk * 0.5, bulk * 0.62) });
  if (o.stripes !== undefined) { // thin dark bands sunk into the back so they read as stripes, not lumps
    for (let i = 0; i < 5; i++) {
      bodyParts.push({ c: o.stripes, g: S, m: mat4(-len * 0.3 + i * len * 0.15, bulk * 0.6, 0, len * 0.055, bulk * 0.45, bulk * 0.95) });
    }
  }
  const bodyM = bodyParts.length > 1 ? merged(`qb${o.coat}${o.hump ? 1 : 0}${o.belly ?? -1}${len}${bulk}s${o.stripes ?? -1}`, bodyParts) : M(S, o.coat, len / 2, bulk, bulk * 0.92);
  bodyM.position.y = bodyY;
  inner.add(bodyM);

  // head group at neck base so the whole head (neck+ears+horns) can nod
  const neckL = o.neck ?? 0;
  const hx = len * 0.52 + neckL * 0.55, hy = bodyY + bulk * 0.55 + neckL * 0.5 + headR * 0.4;
  const headG = new THREE.Group();
  headG.position.set(len * 0.42, bodyY + bulk * 0.35, 0);
  const lx = hx - headG.position.x, ly = hy - headG.position.y; // head centre in group space
  const hp: Array<{ c: number; g: THREE.BufferGeometry; m: THREE.Matrix4 }> = [
    { c: o.coat, g: S, m: mat4(lx, ly, 0, headR, headR * 1.05, headR) },
  ];
  if (neckL > 0) {
    hp.push({ c: o.coat, g: G.limb(), m: mat4(0, 0, 0, 0, 0, 0) }); // placeholder replaced below
    hp.pop();
    const nm = new THREE.Matrix4().compose(
      new THREE.Vector3(lx / 2, ly / 2 - headR * 0.3),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, -1.1)),
      new THREE.Vector3(headR * 0.62, neckL + headR * 0.5, headR * 0.62),
    );
    hp.push({ c: o.coat, g: G.limb(), m: nm });
  }
  const ex = lx, ey = ly + headR * 0.95;
  if (ear === 'round') {
    hp.push({ c: patch, g: L, m: mat4(ex - headR * 0.55, ey, 0, headR * 0.42, headR * 0.42, headR * 0.3) });
    hp.push({ c: patch, g: L, m: mat4(ex + headR * 0.55, ey, 0, headR * 0.42, headR * 0.42, headR * 0.3) });
  } else if (ear === 'point') {
    hp.push({ c: patch, g: G.cone(), m: mat4(ex - headR * 0.5, ey + headR * 0.25, 0, headR * 0.34, headR * 0.8, headR * 0.3) });
    hp.push({ c: patch, g: G.cone(), m: mat4(ex + headR * 0.5, ey + headR * 0.25, 0, headR * 0.34, headR * 0.8, headR * 0.3) });
  } else if (ear === 'flop') {
    hp.push({ c: patch, g: S, m: mat4(ex - headR * 0.85, ey - headR * 0.35, 0, headR * 0.3, headR * 0.55, headR * 0.24) });
    hp.push({ c: patch, g: S, m: mat4(ex + headR * 0.85, ey - headR * 0.35, 0, headR * 0.3, headR * 0.55, headR * 0.24) });
  } else if (ear === 'horn' || ear === 'hornLong') {
    const hl = ear === 'hornLong' ? headR * 1.3 : headR * 0.6;
    hp.push({ c: C.paper, g: G.cone(), m: mat4(ex - headR * 0.4, ey + hl * 0.4, 0, headR * 0.2, hl, headR * 0.2, 0, 0, 0.25) });
    hp.push({ c: C.paper, g: G.cone(), m: mat4(ex + headR * 0.4, ey + hl * 0.4, 0, headR * 0.2, hl, headR * 0.2, 0, 0, -0.25) });
    hp.push({ c: patch, g: L, m: mat4(ex - headR * 0.7, ey - headR * 0.1, 0, headR * 0.34, headR * 0.34, headR * 0.26) });
    hp.push({ c: patch, g: L, m: mat4(ex + headR * 0.7, ey - headR * 0.1, 0, headR * 0.34, headR * 0.34, headR * 0.26) });
  } else if (ear === 'fan' && !o.earFlap) {
    hp.push({ c: patch, g: L, m: mat4(ex - headR * 0.95, ey - headR * 0.2, 0, headR * 0.5, headR * 0.85, headR * 0.16) });
    hp.push({ c: patch, g: L, m: mat4(ex + headR * 0.95, ey - headR * 0.2, 0, headR * 0.5, headR * 0.85, headR * 0.16) });
    hp.push({ c: C.paper, g: G.cone(), m: mat4(ex - headR * 0.25, ey - headR * 0.75, 0, headR * 0.12, headR * 0.5, headR * 0.12, 0.3, 0, 0.15) });
    hp.push({ c: C.paper, g: G.cone(), m: mat4(ex + headR * 0.25, ey - headR * 0.75, 0, headR * 0.12, headR * 0.5, headR * 0.12, -0.3, 0, -0.15) });
  }
  if (o.muzzle !== undefined) { // pale muzzle so the face reads at distance (tiger white, bison tan)
    hp.push({ c: o.muzzle, g: S, m: mat4(lx, ly - headR * 0.42, headR * 0.62, headR * 0.5, headR * 0.38, headR * 0.42) });
  }
  if (o.stripes !== undefined) { // brow bands above the eyes
    hp.push({ c: o.stripes, g: S, m: mat4(lx - headR * 0.3, ly + headR * 0.62, headR * 0.55, headR * 0.1, headR * 0.28, headR * 0.1) });
    hp.push({ c: o.stripes, g: S, m: mat4(lx + headR * 0.3, ly + headR * 0.62, headR * 0.55, headR * 0.1, headR * 0.28, headR * 0.1) });
  }
  if (o.dotEyes) {
    hp.push({ c: 0x2b2620, g: LGEO(), m: mat4(lx - headR * 0.38, ly + headR * 0.15, headR * 0.82, headR * 0.13, headR * 0.13, headR * 0.13) });
    hp.push({ c: 0x2b2620, g: LGEO(), m: mat4(lx + headR * 0.38, ly + headR * 0.15, headR * 0.82, headR * 0.13, headR * 0.13, headR * 0.13) });
  }
  const headM = merged(`qh${o.coat}${patch}${headR}${ear}${neckL}${o.dotEyes ? 'e' : ''}m${o.muzzle ?? -1}s${o.stripes ?? -1}f${o.earFlap ? 1 : 0}`, hp);
  headG.add(headM);
  // separate flapping ears (elephant): head-local, swinging outward from the cheeks
  const flaps: THREE.Mesh[] = [];
  if (o.earFlap) {
    for (const s of [-1, 1] as const) {
      const e = M(L, patch, headR * 0.62, headR * 1.05, headR * 0.2, lx + s * headR * 0.95, ly, 0);
      headG.add(e);
      flaps.push(e);
    }
  }
  if (!o.dotEyes) {
    const eyeM = eyes(headR * 0.38, ly + headR * 0.15, headR * 0.82, headR * 0.13);
    headG.add(eyeM);
  }
  inner.add(headG);

  // diagonal leg pairs (genuine trot look), or none for distant herd bobbers
  const legs: THREE.Mesh[] = [];
  if (o.legs !== false) {
    const fx = len * 0.32, bx = -len * 0.32, w = bulk * 0.55;
    const mk = (key: string, a: [number, number], b: [number, number]): THREE.Mesh => {
      const m = merged(key, [
        { c: patch, g: G.limb(), m: mat4(a[0], 0, a[1], legR / 0.32, legH / 1.32, legR / 0.32) },
        { c: patch, g: G.limb(), m: mat4(b[0], 0, b[1], legR / 0.32, legH / 1.32, legR / 0.32) },
      ]);
      m.position.y = legH + legR * 0.4;
      inner.add(m);
      legs.push(m);
      return m;
    };
    mk(`qlA${legH}${legR}${patch}${len}${bulk}`, [fx, w], [bx, -w]);
    mk(`qlB${legH}${legR}${patch}${len}${bulk}`, [fx, -w], [bx, w]);
  }

  // tail
  let tailM: THREE.Mesh | null = null;
  if (tail === 'rope' || tail === 'tuft') {
    tailM = M(G.limb(), patch, legR * 2.4, len * 0.22, legR * 2.4, -len * 0.55, bodyY + bulk * 0.4, 0);
    tailM.rotation.x = 0.5;
    if (tail === 'tuft') {
      const tuft = M(LGEO(), patch, legR * 3.4, legR * 3.4, legR * 3.4, -len * 0.55, bodyY + bulk * 0.4 - len * 0.24, 0);
      tailM.add(tuft);
      tuft.position.set(0, -1.15, 0.28);
    }
    inner.add(tailM);
  }

  // elephant trunk
  let trunkM: THREE.Mesh | null = null;
  if (o.trunk) {
    trunkM = M(G.limb(), o.coat, headR * 0.55, (neckL + headR) * 1.1, headR * 0.55, 0, 0, 0);
    trunkM.position.set(lx, ly - headR * 0.2, headR * 0.75);
    trunkM.rotation.x = -0.35;
    headG.add(trunkM);
    trunkM.position.sub(headG.position);
  }

  const gp = GAIT[o.gait ?? 'walk'];
  let ph = rnd(0, 6);
  const spd = 1;
  void spd;
  return {
    g, inner, len,
    tick(_t: number, dt: number) {
      ph += dt * gp.f;
      const s = Math.sin(ph), c = Math.sin(ph + Math.PI);
      if (legs[0]) legs[0].rotation.x = s * gp.a;
      if (legs[1]) legs[1].rotation.x = c * gp.a;
      const hopY = gp.hop > 0 ? Math.max(0, Math.sin(ph)) * gp.hop : 0;
      inner.position.y = Math.abs(s) * gp.bob + hopY;
      inner.rotation.x = o.legs === false ? s * 0.06 : 0;
      headG.rotation.x = Math.sin(ph * 0.5) * 0.08;
    if (flaps[0]) flaps[0].rotation.y = -0.25 - Math.max(0, Math.sin(ph * 0.5)) * 0.45;
    if (flaps[1]) flaps[1].rotation.y = 0.25 + Math.max(0, Math.sin(ph * 0.5)) * 0.45;
      if (tailM) tailM.rotation.z = Math.sin(ph * 0.7) * 0.5;
      if (trunkM) trunkM.rotation.x = -0.35 + Math.sin(ph * 0.5) * 0.18;
    },
  };
}

/** File of animals walking one behind the other. scales[i] shrinks the young.
 *  Echelon: trailers step sideways so nobody hides behind the leader. */
function fileFn(mk: (i: number) => Quad, n: number, gap: number, dur = 11, sfx?: Sfx, scales?: number[]): Built {
  const g = new THREE.Group();
  const qs = Array.from({ length: n }, (_, i) => mk(i));
  qs.forEach((q, i) => {
    q.g.position.z = -i * gap;
    q.g.position.x = i === 0 ? 0 : (i % 2 === 1 ? 1 : -1) * gap * 0.45;
    if (scales?.[i] !== undefined) q.g.scale.setScalar(scales[i]!);
    g.add(q.g);
  });
  return {
    g, path: 'walk', dur, sfx,
    tick(t: number, dt: number) { qs.forEach((q, i) => q.tick(t - i * 0.35, dt)); },
  };
}

const D = (d: number): number => d; // duration shorthand
export const QUAD: Record<string, () => Built> = {
  tiger: () => fileFn(
    () => quad({ coat: 0xdd7f2a, belly: 0xf3e6cf, len: 3.1, bulk: 0.85, legH: 1.1, legR: 0.21, headR: 0.62, ear: 'round', tail: 'rope', stripes: 0x4a2c14, muzzle: 0xfbf4e4, gait: 'walk' }),
    2, 3.6, D(11), 'whoosh', [1, 0.55],
  ),
  elephant: () => fileFn(
    () => quad({ coat: 0x9aa0a8, patch: 0x8a9098, len: 4.4, bulk: 1.35, legH: 1.65, legR: 0.33, headR: 0.92, neck: 0.6, ear: 'fan', earFlap: true, tail: 'rope', trunk: true, gait: 'amble' }),
    2, 5.2, D(14), 'whoosh', [1, 0.5],
  ),
  camel_caravan: () => fileFn(
    (i) => quad({ coat: i === 1 ? 0xc99a52 : 0xd8a75a, len: 3.4, bulk: 0.95, legH: 1.6, legR: 0.19, headR: 0.52, neck: 1.4, ear: 'flop', tail: 'rope', hump: true, muzzle: 0xe8c98a, gait: 'walk' }),
    3, 4.2, 14, 'whoosh',
  ),
  monkeys: () => fileFn(
    () => quad({ coat: 0x9a7048, patch: 0x6e4c2a, belly: 0xe8c98a, len: 1.2, bulk: 0.42, legH: 0.55, legR: 0.13, headR: 0.4, ear: 'round', tail: 'rope', muzzle: 0xe8c98a, gait: 'trot' }),
    3, 2, 10, 'join', [1, 1, 0.6],
  ),
  cows_stroll: () => fileFn(
    (i) => quad({ coat: i === 2 ? 0xd8c8a8 : i ? 0xe8dcc4 : 0xf3e6cf, patch: 0xc8a882, len: 2.9, bulk: 0.88, legH: 1.1, legR: 0.2, headR: 0.58, ear: 'horn', tail: 'tuft', muzzle: 0xe8b8a8, gait: 'walk' }),
    3, 3.8, 13, undefined, [1, 1, 0.55],
  ),
  bison: () => fileFn(
    () => quad({ coat: 0x6b4a33, patch: 0x4a3325, len: 3.4, bulk: 1.1, legH: 1.2, legR: 0.24, headR: 0.64, neck: 0.4, ear: 'horn', tail: 'tuft', hump: true, muzzle: 0xc9a06a, gait: 'amble' }),
    2, 4.4, D(13), 'whoosh', [1, 0.55],
  ),
  brown_bear: () => fileFn(
    () => quad({ coat: 0x7d5a33, patch: 0x5e4225, len: 3.1, bulk: 1.05, legH: 1.05, legR: 0.24, headR: 0.62, ear: 'round', tail: 'none', muzzle: 0xc9a06a, gait: 'amble' }),
    2, 4, D(12), 'whoosh', [1, 0.55],
  ),
  wild_horses: () => fileFn(
    (i) => quad({ coat: [0x9a6538, 0x6e4c2a, 0x8b5a34][i % 3]!, len: 3.1, bulk: 0.82, legH: 1.3, legR: 0.18, headR: 0.52, neck: 1, ear: 'point', tail: 'rope', muzzle: 0x3e2f26, gait: 'gallop' }),
    3, 3.8, 9, 'whoosh',
  ),
  deer: () => fileFn(
    () => quad({ coat: 0xc08a52, patch: 0xa0714a, belly: 0xf3e6cf, len: 2.4, bulk: 0.68, legH: 1.1, legR: 0.15, headR: 0.44, neck: 0.6, ear: 'hornLong', tail: 'none', gait: 'trot' }),
    3, 3, 10, undefined, [1, 1, 0.55],
  ),
  oryx: () => fileFn(
    () => quad({ coat: 0xe0d0b0, patch: 0xb8a888, len: 2.6, bulk: 0.72, legH: 1.2, legR: 0.15, headR: 0.46, neck: 0.6, ear: 'hornLong', tail: 'tuft', gait: 'trot' }),
    3, 3.2, 11, undefined, [1, 1, 0.6],
  ),
  ibex: () => {
    const q = quad({ coat: 0x93805e, patch: 0x6e604a, belly: 0xd8c8a8, len: 2.2, bulk: 0.64, legH: 0.9, legR: 0.16, headR: 0.44, ear: 'horn', tail: 'tuft', muzzle: 0xd8c8a8, gait: 'walk' });
    const rock = M(G.low(), C.rock, 2.2, 0.9, 1.6, 0.6, 0.15, -0.4);
    const g = new THREE.Group();
    g.add(rock, q.g);
    q.g.position.set(-1.4, 0.55, 0.4);
    return {
      g, path: 'still', dur: D(10),
      tick(t: number, dt: number) {
        q.tick(t, dt);
        q.g.position.x = -1.4 + Math.min(2.8, t * 0.45);
        q.g.position.y = 0.55 + Math.sin(Math.min(1, (t * 0.45) / 2.8) * Math.PI) * 0.5;
      },
    };
  },
  kangaroos: () => fileFn(
    () => quad({ coat: 0xb0723e, patch: 0x8a5a30, belly: 0xe8c98a, len: 2.1, bulk: 0.66, legH: 0.9, legR: 0.19, headR: 0.44, neck: 0.5, ear: 'point', tail: 'rope', gait: 'hop' }),
    3, 3.2, 10, 'whoosh', [1, 1, 0.55],
  ),
  sheep_flock: () => fileFn(
    (i) => quad({ coat: 0xf3ead8, patch: 0x3a3430, len: 1.6, bulk: 0.56, legH: 0.6, legR: 0.15, headR: 0.34, ear: 'flop', tail: 'none', legs: false, gait: 'walk' }),
    5, 2.2, 13, undefined, [1, 1, 1, 0.6, 1],
  ),
  rabbits: () => fileFn(
    (i) => quad({ coat: [0xb8a898, 0xd8c8b8, 0xa89888][i % 3]!, len: 0.95, bulk: 0.38, legH: 0.4, legR: 0.12, headR: 0.32, ear: 'point', tail: 'none', gait: 'hop' }),
    3, 1.8, 10, undefined, [1, 1, 0.6],
  ),
  seals: () => fileFn(
    () => quad({ coat: 0x7a8a90, patch: 0x5a666c, belly: 0xd8e2e2, len: 2.5, bulk: 0.56, legH: 0.28, headR: 0.42, ear: 'none', tail: 'none', legs: false, gait: 'waddle' }),
    3, 2.8, 13, 'whoosh', [1, 1, 0.6],
  ),
  panda: () => {
    const q = quad({ coat: 0xf3ead8, patch: 0x2b2620, len: 1.9, bulk: 0.68, legH: 0.6, legR: 0.18, headR: 0.54, ear: 'round', tail: 'none', gait: 'walk' });
    const shoots = merged('bamboo', [
      { c: 0x3d7a57, g: G.cyl(), m: mat4(0.9, 0.5, 0.5, 0.05, 1, 0.05) },
      { c: 0x3d7a57, g: G.cyl(), m: mat4(1.1, 0.4, 0.3, 0.05, 0.8, 0.05, 0, 0, 0.2) },
      { c: 0x7cc243, g: G.low(), m: mat4(0.9, 1.05, 0.5, 0.3, 0.14, 0.2) },
    ]);
    const cub = quad({ coat: 0xf3ead8, patch: 0x2b2620, len: 1, bulk: 0.4, legH: 0.35, legR: 0.12, headR: 0.36, ear: 'round', tail: 'none', legs: false, gait: 'walk' });
    cub.g.position.set(-1.5, 0, 0.8);
    cub.g.scale.setScalar(0.8);
    const g = new THREE.Group();
    g.add(shoots, q.g, cub.g);
    let ph = 0;
    return {
      g, path: 'still', dur: D(12), sfx: 'join',
      tick(_t: number, dt: number) {
        ph += dt * 2.2;
        q.inner.rotation.y = Math.sin(ph * 0.3) * 0.4;
        q.inner.position.y = Math.abs(Math.sin(ph)) * 0.04;
        cub.tick(_t, dt);
      },
    };
  },
  koala: () => {
    const tree = merged('gumtree2', [
      { c: 0x6e4c34, g: G.cyl(), m: mat4(0, 1.4, 0, 0.28, 2.8, 0.28) },
      { c: 0x2f7d32, g: G.low(), m: mat4(0, 3.8, 0, 1.3, 0.9, 1.1) },
      { c: 0x3d7a57, g: G.low(), m: mat4(1, 3.1, 0.4, 0.65, 0.45, 0.55) },
    ]);
    const q = quad({ coat: 0x9aa0a8, patch: 0x7a8088, len: 1, bulk: 0.44, legH: 0.3, headR: 0.4, ear: 'round', tail: 'none', legs: false, gait: 'walk' });
    const joey = quad({ coat: 0xaab0b8, patch: 0x7a8088, len: 0.6, bulk: 0.28, legH: 0.18, headR: 0.28, ear: 'round', tail: 'none', legs: false, gait: 'walk' });
    const g = new THREE.Group();
    g.add(tree, q.g, joey.g);
    q.g.position.set(0, 1.05, 0.7);
    q.g.rotation.y = 0.4;
    joey.g.position.set(0.75, 2.2, 0.35);
    joey.g.rotation.y = -0.5;
    let ph = rnd(0, 6);
    return {
      g, path: 'still', dur: D(13), sfx: 'join',
      tick(_t: number, dt: number) {
        ph += dt * 1.4;
        q.inner.rotation.z = Math.sin(ph) * 0.08;
        q.inner.position.y = Math.sin(ph * 0.6) * 0.05;
        joey.inner.rotation.z = Math.sin(ph * 1.3 + 1) * 0.12;
      },
    };
  },
};
