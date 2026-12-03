// Clay toy travellers: fisher, kid, grandma, sailor, dog. Ported from
// globe-demo/src/inside/characters.ts (Ayoush's own code): the same builders,
// proportions and clay look, with PALETTE + clay() inlined (there is no
// src/art.ts here). Wrapped to our CharacterRig contract: root, headHeight,
// update, playEmote (+namaste), setFrozen, setHalo, emoteIcon, throwAnim and
// tripAnim. No fishing rod. Local frame: origin at the feet, faces local +Z.
// A uniform 0.7 scale puts the fisher at ~1.5 m tall.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { CharacterRig } from '../contract.ts';
import type { Base, Emote, Look } from '../shared/protocol.ts';

// ---------- palette + clay (from globe-demo/src/art.ts) ----------
const PALETTE = {
  deepSea: 0x0b3d91, sea: 0x1673c9, shallow: 0x2fc6d6, lagoon: 0x7fe3dc, foam: 0xf4fbff,
  sand: 0xf0d9a6, wetSand: 0xd8b97a,
  grass: 0x7cc243, grassLight: 0xa6d95a, meadow: 0xc4e36a,
  forest: 0x2f7d32, forestDark: 0x1e5a25, pine: 0x24603a,
  autumnOrange: 0xe8742a, autumnRed: 0xc8402e, autumnGold: 0xf2b134,
  rock: 0x8a6a55, rockDark: 0x5e4637, snow: 0xf7f7f2, lava: 0xff6a1f,
  roofRed: 0xc9442f, roofTerracotta: 0xd9663b, wall: 0xf3e6cf, wood: 0x8b5a34,
  skyTop: 0x6fb8ff, skyHorizon: 0xffe3b8, space: 0x05060d, sunWarm: 0xffd59a, rim: 0x9fd8ff,
} as const;

let clayTex: THREE.CanvasTexture | null = null;
// Soft hand-made noise as bump/roughness so surfaces read as clay. Shared, never disposed.
function clayNoise(): THREE.CanvasTexture {
  if (clayTex) return clayTex;
  const s = 256, c = document.createElement('canvas');
  c.width = c.height = s;
  const g = c.getContext('2d')!, img = g.createImageData(s, s);
  const grid = (n: number) => Array.from({ length: n * n }, () => Math.random());
  const octs = [grid(8), grid(16), grid(32)].map((v, i) => ({ v, n: 8 << i, w: 1 / (1 << i) }));
  const sm = (t: number) => t * t * (3 - 2 * t);
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
    let val = 0, tot = 0;
    for (const o of octs) {
      const fx = (x / s) * o.n, fy = (y / s) * o.n, x0 = Math.floor(fx), y0 = Math.floor(fy);
      const at = (a: number, b: number) => o.v[((b % o.n) * o.n) + (a % o.n)]!;
      const tx = sm(fx - x0), ty = sm(fy - y0);
      const top = at(x0, y0) * (1 - tx) + at(x0 + 1, y0) * tx, bot = at(x0, y0 + 1) * (1 - tx) + at(x0 + 1, y0 + 1) * tx;
      val += (top * (1 - ty) + bot * ty) * o.w; tot += o.w;
    }
    const v = Math.round((val / tot) * 255), i = (y * s + x) * 4;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  clayTex = new THREE.CanvasTexture(c);
  clayTex.wrapS = clayTex.wrapT = THREE.RepeatWrapping;
  return clayTex;
}

// The default material for every solid thing: matte, slightly bumpy clay.
function clay(color: THREE.ColorRepresentation, opts: Partial<THREE.MeshStandardMaterialParameters> = {}) {
  return new THREE.MeshStandardMaterial({
    color, roughness: 0.88, metalness: 0, bumpMap: clayNoise(), bumpScale: 0.6, ...opts,
  });
}

// ---------- geometry collecting ----------
// Merged limb geometries live in geoCache keyed by base+part+colours and are
// shared between rigs; they are intentionally never disposed (dispose() frees
// only per-rig materials, never clayNoise()).
type V3 = [number, number, number];
type ColFn = (p: THREE.Vector3) => THREE.Color;
const col = (hex: number, mix = 0, to = 0xffffff) => { const c = new THREE.Color(hex); if (mix) c.lerp(new THREE.Color(to), mix); return c; };
const v3 = (a: V3) => new THREE.Vector3(...a);
const hex = (c: THREE.Color) => '#' + c.getHexString();
const light = (c: THREE.Color, k: number) => c.clone().lerp(new THREE.Color(0xffffff), k);
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const smooth = (x: number) => { x = clamp01(x); return x * x * (3 - 2 * x); };

class Part {
  g: THREE.BufferGeometry[] = [];
  put(geo: THREE.BufferGeometry, color: THREE.Color, pos: V3, scl: V3 | number, rot?: V3 | THREE.Quaternion, fn?: ColFn) {
    const q = rot instanceof THREE.Quaternion ? rot : new THREE.Quaternion().setFromEuler(new THREE.Euler(...(rot ?? [0, 0, 0])));
    const s = typeof scl === 'number' ? new THREE.Vector3(scl, scl, scl) : v3(scl);
    geo.applyMatrix4(new THREE.Matrix4().compose(v3(pos), q, s));
    const g = geo.index ? geo.toNonIndexed() : geo;
    const P = g.attributes.position, arr = new Float32Array(P.count * 3), p = new THREE.Vector3();
    for (let i = 0; i < P.count; i++) {
      p.fromBufferAttribute(P, i);
      const c = fn ? fn(p) : color, j = 1 + 0.05 * Math.sin(p.x * 9.1 + p.y * 7.3 + p.z * 5.7); // hand-made colour wobble
      arr[i * 3] = c.r * j; arr[i * 3 + 1] = c.g * j; arr[i * 3 + 2] = c.b * j;
    }
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    this.g.push(g);
    return this;
  }
  // Sphere/ellipsoid; q = 0 small, 1 medium, 2 big (smoothness).
  s(c: THREE.Color, pos: V3, scl: V3 | number, q = 1, rot?: V3 | THREE.Quaternion, fn?: ColFn) {
    const [w, h] = [[10, 7], [18, 12], [30, 20]][q] as [number, number];
    return this.put(new THREE.SphereGeometry(1, w, h), c, pos, scl, rot, fn);
  }
  // Partial sphere shell with its pole on +Z (hoods, hair, caps use rot to aim the pole).
  shell(c: THREE.Color, pos: V3, r: number, t0: number, tl: number, rot?: V3) {
    return this.put(new THREE.SphereGeometry(1, 30, 16, 0, Math.PI * 2, t0, tl), c, pos, r, rot);
  }
  cap(c: THREE.Color, pos: V3, r: number, len: number, rot?: V3 | THREE.Quaternion, fn?: ColFn) {
    return this.put(new THREE.CapsuleGeometry(r, len, 5, 14), c, pos, 1, rot, fn);
  }
  cyl(c: THREE.Color, pos: V3, rt: number, rb: number, h: number, rot?: V3, fn?: ColFn) {
    return this.put(new THREE.CylinderGeometry(rt, rb, h, 20, 4), c, pos, 1, rot, fn);
  }
  tor(c: THREE.Color, pos: V3, R: number, t: number, rot?: V3, arc = Math.PI * 2) {
    return this.put(new THREE.TorusGeometry(R, t, 8, 28), c, pos, 1, rot);
  }
  // Merges everything collected into one geometry; frees the source primitives.
  done() {
    const g = mergeGeometries(this.g, false)!;
    this.g.forEach((x) => x.dispose());
    return g;
  }
}

const geoCache = new Map<string, THREE.BufferGeometry>();
function cachedGeo(key: string, build: () => THREE.BufferGeometry): THREE.BufferGeometry {
  let g = geoCache.get(key);
  if (!g) { g = build(); geoCache.set(key, g); }
  return g;
}
function partMesh(key: string, mat: THREE.Material, build: (p: Part) => void): THREE.Mesh {
  const m = new THREE.Mesh(cachedGeo(key, () => { const p = new Part(); build(p); return p.done(); }), mat);
  m.castShadow = m.receiveShadow = true;
  return m;
}

// ---------- palette (everything derived from PALETTE) ----------
const NAVY = col(PALETTE.deepSea, 0.4, 0x000000), NAVY_LT = col(PALETTE.deepSea, 0.15, 0x000000);
const GOLD = col(PALETTE.autumnGold), WHITE = col(PALETTE.foam, 0.05, PALETTE.wall), CREAM = col(PALETTE.wall);
const EYE = col(PALETTE.rockDark, 0.55, 0x000000), PINK = col(PALETTE.autumnRed, 0.55, 0xffffff);
const BROWN = col(PALETTE.rockDark), WOOD = col(PALETTE.wood), RED = col(PALETTE.roofRed);

// Fixed per-base costume colours; recolourable cloth/skin come from the player's Look.
const FISHER_PANTS = col(PALETTE.rockDark, 0.2, 0x000000), FISHER_BOOTS = col(PALETTE.rockDark, 0.3, 0x000000);
const KID_PANTS = col(PALETTE.deepSea, 0.2, 0x000000), KID_HAIR = col(PALETTE.wood, 0.1, 0x000000);
const GRAN_SKIRT = col(PALETTE.deepSea, 0.45, 0x000000), GRAN_HAIR = col(PALETTE.foam, 0.1, 0x8a8a8a);
const SAILOR_HAIR = col(PALETTE.rockDark, 0.2, 0x000000);

// ---------- shared face / arm helpers ----------
const HR: V3 = [0.45, 0.42, 0.43]; // head ellipsoid radii
// Point on the head surface in direction d (k > 1 sits outside, < 1 sinks in).
const sf = (x: number, y: number, z: number, k = 1): V3 => {
  const t = k / Math.sqrt((x / HR[0]) ** 2 + (y / HR[1]) ** 2 + (z / HR[2]) ** 2);
  return [x * t, y * t, z * t];
};
const torsoZ = (y: number) => 0.44 * Math.sqrt(Math.max(0, 1 - ((y - 0.92) / 0.52) ** 2));

function arm(b: Part, p: THREE.Vector3, t: THREE.Vector3, sleeve: THREE.Color, mitt: THREE.Color, fn?: ColFn) {
  const d = t.clone().sub(p), len = d.length(); d.normalize();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), d);
  b.cap(sleeve, p.clone().addScaledVector(d, len * 0.42).toArray() as V3, 0.125, len * 0.42, q, fn);
  b.s(mitt, t.toArray() as V3, [0.14, 0.13, 0.14], 1);
  b.s(mitt, t.clone().add(new THREE.Vector3(-0.09, 0.07, 0.05)).toArray() as V3, 0.06, 0); // thumb
}

const blinkK = (t: number, period: number) => { const u = t % period; return u < 0.14 ? 1 - 0.92 * Math.sin((u / 0.14) * Math.PI) : 1; };

// ---------- rig machinery ----------
interface Joints {
  bodyG: THREE.Group; headG: THREE.Group; eyes: THREE.Mesh;
  armL: THREE.Group; armR: THREE.Group; legs: THREE.Group[];
  tail: THREE.Group | null; dog: boolean;
}
interface EmoteState { name: Emote; t: number; dur: number; hold: boolean; released: boolean; }
interface Anim {
  time: number; walkPhase: number; blend: number; sitW: number;
  emote: EmoteState | null; phase: number; period: number;
  throwT: number; tripT: number; frozen: boolean;
}

const EMOTE_DUR: Record<Emote, number> = { wave: 1.5, cheer: 1.2, dance: 3.0, sit: Infinity, namaste: 2.4 };
// One game per place now; emote lengths are part of the rig's look. hud.ts and
// player.ts read these for button timing and the emote camera swing.
export const EMOTE_SECONDS: Record<Emote, number> = { wave: 1.8, cheer: 2.0, dance: 3.2, namaste: 2.4, sit: Number.POSITIVE_INFINITY };
// Fisher head height in metres (the default look); every rig reports its own.
export const HEAD_HEIGHT = 1.51;

// World scale: demo units * K so the fisher stands ~1.5 m tall.
export const RIG_K = 0.7;

const sstep = (a: number, b: number, x: number): number => {
  const k = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
};

function stepRig(j: Joints, st: Anim, dt: number, speed: number): void {
  st.time += dt;
  const sp = st.frozen ? 0 : speed; // icy-green and still while frozen
  const target = sp > 0.05 ? 1 : 0;
  st.blend += (target - st.blend) * Math.min(1, dt * 8); // smooth ~8/s blend into the walk cycle
  if (Math.abs(st.blend - target) < 0.002) st.blend = target;
  if (st.blend > 0.003 || target > 0) st.walkPhase += dt * (2.5 + sp * 2.0); // stride scales with speed

  const e = st.emote;
  if (e && !st.frozen) {
    e.t += dt;
    if (e.hold) { if (sp > 0.5) e.released = true; } // sit holds until you move
    else if (e.t >= e.dur) st.emote = null;
    else if (sp >= 1.0) st.emote = null; // slow walks keep non-sit emotes playing
  } else if (st.frozen && (st.emote || st.throwT >= 0 || st.tripT >= 0)) {
    st.emote = null; st.throwT = -1; st.tripT = -1;
  }
  const sitTarget = st.emote && st.emote.name === 'sit' && !st.emote.released ? 1 : 0;
  st.sitW += (sitTarget - st.sitW) * Math.min(1, dt * 5);
  if (Math.abs(st.sitW - sitTarget) < 0.002) st.sitW = sitTarget;
  if (e && e.hold && e.released && st.sitW <= 0.002) st.emote = null;

  if (st.throwT >= 0) { st.throwT += dt; if (st.throwT > 0.55) st.throwT = -1; }
  if (st.tripT >= 0) { st.tripT += dt; if (st.tripT > 0.9) st.tripT = -1; }

  const cur = st.emote;
  let w = 0, et = 0;
  if (cur && !cur.hold) { et = cur.t; w = Math.min(smooth(cur.t / 0.25), smooth((cur.dur - cur.t) / 0.3)); }
  const b = st.blend, ph = st.walkPhase, sw = st.sitW, s = Math.sin(ph);
  const br = Math.sin(st.time * 1.7 + st.phase); // breathing

  let bodyY = Math.abs(s) * (j.dog ? 0.04 : 0.055) * b;
  let bodyRX = 0;
  let sway = s * (j.dog ? 0.03 : 0.035) * b;
  let headX = 0, headY = 0, headZ = j.dog ? Math.sin(st.time * 0.9 + st.phase) * 0.06 : 0;

  if (j.dog) {
    const a = s * 0.55 * b; // diagonal-pair trot
    j.legs[0].rotation.x = a; j.legs[3].rotation.x = a;
    j.legs[1].rotation.x = -a; j.legs[2].rotation.x = -a;
    if (j.tail) j.tail.rotation.y = Math.sin(st.time * (6 + b * 6)) * 0.5; // wags faster on the move
    if (cur && !cur.hold && w > 0) {
      if (cur.name === 'wave') { // front-right paw lifts and waves
        j.legs[1].rotation.x = j.legs[1].rotation.x * (1 - w) + -1.1 * w;
        j.legs[1].rotation.z = Math.sin(et * 10) * 0.35 * w;
      } else if (cur.name === 'cheer') { // rears up on the back legs + hop
        j.legs[0].rotation.x = j.legs[0].rotation.x * (1 - w) + -1.2 * w;
        j.legs[1].rotation.x = j.legs[1].rotation.x * (1 - w) + -1.2 * w;
        bodyY += Math.max(0, Math.sin((et / cur.dur) * Math.PI * 2)) * 0.18 * w;
        headX = -0.2 * w;
      } else if (cur.name === 'dance') {
        const q = et * 5.2;
        sway += Math.sin(q) * 0.1 * w;
        bodyY += Math.abs(Math.sin(q)) * 0.05 * w;
        headY += Math.sin(et * 2.6) * 0.3 * w;
      } else if (cur.name === 'namaste') { // head bow, front paws together, tail still
        const d = EMOTE_SECONDS.namaste;
        const k = sstep(0, 0.4, et) * (1 - sstep(d - 0.9, d - 0.1, et)) * w;
        headX = 0.45 * k;
        j.legs[0].rotation.x = j.legs[0].rotation.x * (1 - k) + -0.7 * k;
        j.legs[1].rotation.x = j.legs[1].rotation.x * (1 - k) + -0.7 * k;
        bodyY += -0.06 * k;
        if (j.tail) j.tail.rotation.y = Math.sin(st.time * 2) * 0.12 * k;
      }
    }
    if (sw > 0) { // sits on its haunches, front legs straight
      bodyY = bodyY * (1 - sw) + -0.18 * sw;
      bodyRX = -0.55 * sw;
      j.legs[0].rotation.x = j.legs[0].rotation.x * (1 - sw);
      j.legs[1].rotation.x = j.legs[1].rotation.x * (1 - sw);
      j.legs[2].rotation.x = j.legs[2].rotation.x * (1 - sw) + 1.1 * sw;
      j.legs[3].rotation.x = j.legs[3].rotation.x * (1 - sw) + 1.1 * sw;
    }
    if (st.throwT >= 0) headX += -0.3 * Math.sin(Math.PI * st.throwT / 0.55);
  } else {
    const legSwing = s * 0.61 * b; // legs swing +/-35 deg
    j.legs[0].rotation.x = legSwing; j.legs[1].rotation.x = -legSwing;
    j.armL.rotation.x = -legSwing * 0.8; j.armR.rotation.x = legSwing * 0.8; // arms counter-swing
    j.armL.rotation.z = -0.06; j.armR.rotation.z = 0.06;
    if (cur && !cur.hold && w > 0) {
      if (cur.name === 'wave') { // right arm up, waving
        j.armR.rotation.z = j.armR.rotation.z * (1 - w) + (2.45 + Math.sin(et * 9) * 0.3) * w;
        j.armR.rotation.x = j.armR.rotation.x * (1 - w);
        headZ = 0.12 * w;
      } else if (cur.name === 'cheer') { // both arms up + hop
        j.armL.rotation.z = j.armL.rotation.z * (1 - w) + -2.55 * w;
        j.armR.rotation.z = j.armR.rotation.z * (1 - w) + 2.55 * w;
        j.armL.rotation.x = j.armL.rotation.x * (1 - w);
        j.armR.rotation.x = j.armR.rotation.x * (1 - w);
        bodyY += Math.max(0, Math.sin((et / cur.dur) * Math.PI * 2)) * 0.22 * w;
        headX = -0.18 * w;
      } else if (cur.name === 'dance') { // sway + arm pumps
        const q = et * 5.2;
        sway += Math.sin(q) * 0.12 * w;
        bodyY += Math.abs(Math.sin(q)) * 0.05 * w;
        j.armL.rotation.z = j.armL.rotation.z * (1 - w) + (-(0.6 + (0.5 + 0.5 * Math.sin(q)) * 1.5)) * w;
        j.armR.rotation.z = j.armR.rotation.z * (1 - w) + (0.6 + (0.5 + 0.5 * Math.sin(q + Math.PI)) * 1.5) * w;
        j.armL.rotation.x = j.armL.rotation.x * (1 - w) + -0.4 * w;
        j.armR.rotation.x = j.armR.rotation.x * (1 - w) + -0.4 * w;
        headY += Math.sin(et * 2.6) * 0.3 * w;
        headX += Math.abs(Math.sin(q)) * 0.08 * w;
      } else if (cur.name === 'namaste') { // hands together, pushed up to face level, small bow
        const d = EMOTE_SECONDS.namaste;
        const k = sstep(0, 0.4, et) * (1 - sstep(d - 0.9, d - 0.1, et)) * w;
        j.armL.rotation.x = j.armL.rotation.x * (1 - k) + -1.25 * k;
        j.armR.rotation.x = j.armR.rotation.x * (1 - k) + -1.25 * k;
        j.armL.rotation.z = j.armL.rotation.z * (1 - k) + -0.28 * k;
        j.armR.rotation.z = j.armR.rotation.z * (1 - k) + 0.28 * k;
        headX += 0.38 * sstep(0, 0.5, et) * (1 - sstep(1.2, d - 0.2, et)) * w;
        bodyY += -0.03 * k;
      }
    }
    if (sw > 0) { // sits: body lowers, legs point forward
      bodyY = bodyY * (1 - sw) + -0.42 * sw;
      sway = sway * (1 - sw);
      j.legs[0].rotation.x = j.legs[0].rotation.x * (1 - sw) + -1.45 * sw;
      j.legs[1].rotation.x = j.legs[1].rotation.x * (1 - sw) + -1.45 * sw;
      j.armL.rotation.x = j.armL.rotation.x * (1 - sw) + -0.5 * sw;
      j.armR.rotation.x = j.armR.rotation.x * (1 - sw) + -0.5 * sw;
      j.armL.rotation.z = j.armL.rotation.z * (1 - sw) + -0.15 * sw;
      j.armR.rotation.z = j.armR.rotation.z * (1 - sw) + 0.15 * sw;
    }
    if (st.throwT >= 0) { // wind up, then fling the right arm forward
      const k = st.throwT / 0.55;
      const swing = k < 0.4 ? -0.6 - k * 2.2 : -1.5 + (k - 0.4) * 9.5;
      j.armR.rotation.x = Math.max(-2.8, Math.min(1.2, swing));
      j.armR.rotation.z = -0.15;
      j.armL.rotation.x = -0.7;
      bodyRX = -0.08;
    }
  }
  if (st.tripT >= 0) { // stumble: pitch forward and catch yourself
    const k = Math.min(st.tripT / 0.9, 1);
    bodyRX += Math.sin(Math.PI * Math.min(k * 1.15, 1)) * (j.dog ? 0.5 : 0.7);
    bodyY += Math.sin(Math.PI * k) * 0.05;
  }

  j.bodyG.position.y = bodyY + br * 0.01;
  j.bodyG.rotation.z = sway;
  j.bodyG.rotation.x = bodyRX;
  j.bodyG.scale.set(1 + br * 0.008, 1 + br * 0.016, 1 + br * 0.008);
  j.headG.rotation.y = Math.sin(st.time * 0.45 + st.phase) * 0.3 + headY;
  j.headG.rotation.x = Math.sin(st.time * 0.7 + st.phase + 1) * 0.04 + headX;
  j.headG.rotation.z = headZ;
  j.eyes.scale.y = blinkK(st.time + st.phase, st.period);
}

// ---------- humanoid builders ----------
interface HumanLook { skin: THREE.Color; coat: THREE.Color; coatFn?: ColFn; hat: THREE.Color | null; }
interface HumanSpec {
  scale: number; phase: number; headHeight: number; smile: boolean; noseR: number;
  pants: THREE.Color; boots: THREE.Color; buttons?: THREE.Color;
  torso: (b: Part, L: HumanLook) => void;
  face: (h: Part, L: HumanLook) => void;
  hat: (h: Part, L: HumanLook) => void;
}

function faceBase(h: Part, L: HumanLook, smile: boolean, noseR: number) {
  h.s(L.skin, [0, 0, 0], HR, 2);
  for (const sx of [-1, 1]) {
    h.s(L.skin, [sx * 0.44, -0.02, -0.02], [0.06, 0.09, 0.06], 0); // ears
    h.s(PINK, sf(sx * 0.62, -0.2, 0.75, 0.98), [0.1, 0.065, 0.045], 0); // rosy cheeks
  }
  h.s(L.skin.clone().lerp(PINK, 0.3), sf(0, -0.1, 1, 1.02), noseR, 1); // nose
  if (smile) h.tor(col(PALETTE.roofRed, 0.4, PALETTE.rockDark), sf(0, -0.3, 1, 1.0), 0.07, 0.014, [0, 0, Math.PI], Math.PI);
}

function eyesPart(base: string, mat: THREE.Material, kind: 'person' | 'dog'): THREE.Mesh {
  return partMesh(`eyes:${base}`, mat, (e) => {
    if (kind === 'dog') {
      for (const sx of [-1, 1]) {
        e.s(EYE, [sx * 0.11, 0, 0.255], [0.05, 0.055, 0.03], 1);
        e.s(WHITE, [sx * 0.11 - 0.014, 0.02, 0.28], 0.016, 0);
      }
    } else {
      for (const sx of [-1, 1]) {
        const p = sf(sx * 0.36, 0.13, 1, 0.995); p[1]! -= 0.05;
        e.s(EYE, p, [0.055, 0.062, 0.035], 1);
        e.s(WHITE, [p[0]! - 0.016, p[1]! + 0.022, p[2]! + 0.026], [0.02, 0.02, 0.014], 0);
      }
    }
  });
}

const SPECS: Record<'fisher' | 'kid' | 'grandma' | 'sailor', HumanSpec> = {
  fisher: {
    scale: 1, phase: 0, headHeight: 2.15, smile: false, noseR: 0.085,
    pants: FISHER_PANTS, boots: FISHER_BOOTS, buttons: GOLD,
    torso: (_b, _L) => {},
    face: (h, L) => {
      for (const sx of [-1, 1]) {
        h.s(WHITE, [sx * 0.31, -0.2, 0.2], 0.15, 1);
        h.s(WHITE, [sx * 0.1, -0.19, 0.43], [0.13, 0.065, 0.075], 0, [0, 0, -sx * 0.25]); // moustache
        h.s(WHITE, [sx * 0.42, 0.0, 0.02], 0.1, 0); // sideburn tuft
        h.s(WHITE, [sx * 0.16, 0.2, 0.4], [0.09, 0.03, 0.03], 0, [0, 0, sx * 0.2]); // brows
      }
      h.s(WHITE, [0, -0.32, 0.27], [0.27, 0.2, 0.21], 1); // beard
      h.s(WHITE, [0, -0.42, 0.18], [0.2, 0.14, 0.18], 1);
      h.s(WHITE, [0, -0.06, -0.36], [0.33, 0.2, 0.1], 1); // hair at the back
      void L;
    },
    hat: (h, L) => {
      const c = L.hat!;
      h.shell(c, [0, 0.07, -0.01], 0.475, 0, 1.35, [0, 0, 0]); // cap dome
      h.tor(GOLD, [0, 0.17, -0.005], 0.455, 0.04, [Math.PI / 2, 0, 0]); // cap band
      h.s(c, [0, 0.17, 0.4], [0.37, 0.045, 0.27], 1, [0.22, 0, 0]); // brim
      h.s(GOLD, [0, 0.27, 0.43], [0.06, 0.055, 0.03], 0); // badge
    },
  },
  kid: {
    scale: 0.78, phase: 1.3, headHeight: 1.62, smile: true, noseR: 0.055,
    pants: KID_PANTS, boots: RED, buttons: col(PALETTE.rockDark),
    torso: (b, L) => { b.tor(light(L.coat, 0.25), [0, 1.38, 0.0], 0.3, 0.07, [Math.PI / 2, 0, 0]); },
    face: (h, _L) => {
      for (const sx of [-1, 1]) h.s(KID_HAIR, [sx * 0.1, 0.25, 0.32], [0.1, 0.07, 0.06], 0); // fringe
      h.s(KID_HAIR, [0, 0.28, 0.3], [0.09, 0.07, 0.06], 0);
    },
    hat: (h, L) => {
      const c = L.hat!;
      h.shell(c, [0, 0, -0.02], 0.5, 0.75, Math.PI - 0.75, [Math.PI / 2, 0, 0]); // hood, open window at the front
      h.tor(light(c, 0.25), [0, 0, 0.346], 0.34, 0.055); // hood rim
    },
  },
  grandma: {
    scale: 0.95, phase: 2.6, headHeight: 2.1, smile: true, noseR: 0.07,
    pants: CREAM, boots: BROWN, buttons: col(PALETTE.wall),
    torso: (b, _L) => {
      b.cyl(GRAN_SKIRT, [0, 0.37, 0], 0.44, 0.62, 0.56);
      b.s(CREAM, [0, 1.36, 0.22], [0.2, 0.08, 0.14], 1); // blouse collar
    },
    face: (h, _L) => {
      h.shell(GRAN_HAIR, [0, 0.03, -0.06], 0.47, 0.8, Math.PI - 0.8, [Math.PI / 2, 0, 0]); // hair, face window
      for (const sx of [-1, 1]) h.s(GRAN_HAIR, [sx * 0.12, 0.31, 0.27], [0.14, 0.08, 0.08], 0, [0, 0, sx * 0.4]); // fringe
      h.s(GRAN_HAIR, [0, 0.47, -0.3], 0.17, 1); // bun
      h.tor(RED, [0, 0.4, -0.27], 0.1, 0.02, [0.5, 0, 0]);
      for (const sx of [-1, 1]) {
        h.tor(BROWN, [sx * 0.17, 0.075, 0.425], 0.1, 0.014); // glasses
        h.s(GRAN_HAIR, [sx * 0.16, 0.2, 0.42], [0.09, 0.025, 0.03], 0, [0, 0, sx * 0.15]);
      }
      h.cyl(BROWN, [0, 0.085, 0.435], 0.01, 0.01, 0.08, [0, 0, Math.PI / 2]);
    },
    hat: (h, L) => { // headscarf, only when the player picks a hat colour
      const c = L.hat!;
      h.shell(c, [0, 0.06, -0.03], 0.51, 0, 1.5, [0, 0, 0]);
      h.tor(c.clone().multiplyScalar(0.85), [0, 0.16, -0.02], 0.47, 0.05, [Math.PI / 2, 0, 0]);
    },
  },
  sailor: {
    scale: 1.02, phase: 4.1, headHeight: 2.3, smile: true, noseR: 0.095,
    pants: CREAM, boots: col(PALETTE.rockDark, 0.3, 0x000000),
    torso: (b, _L) => {
      b.tor(RED, [0, 1.36, 0.03], 0.3, 0.065, [Math.PI / 2, 0, 0]); // neckerchief
      b.s(RED, [0, 1.3, 0.32], [0.09, 0.1, 0.06], 0);
    },
    face: (h, _L) => {
      for (const sx of [-1, 1]) {
        h.s(SAILOR_HAIR, [sx * 0.1, -0.17, 0.42], [0.13, 0.06, 0.07], 0, [0, 0, -sx * 0.3]); // moustache
        h.s(SAILOR_HAIR, [sx * 0.16, 0.19, 0.4], [0.1, 0.035, 0.035], 0, [0, 0, sx * 0.15]);
        h.s(SAILOR_HAIR, [sx * 0.4, 0.0, 0.0], [0.07, 0.12, 0.09], 0);
      }
      h.s(GOLD, [0.46, -0.1, -0.02], 0.035, 0); // earring
      h.s(SAILOR_HAIR, [0, -0.02, -0.4], [0.34, 0.22, 0.14], 1);
    },
    hat: (h, L) => {
      const c = L.hat!;
      h.shell(c, [0, 0.05, -0.02], 0.475, 0, 1.3, [0, 0, 0]); // beanie
      h.tor(WHITE, [0, 0.17, -0.02], 0.45, 0.06, [Math.PI / 2, 0, 0]); // cuff
      h.s(WHITE, [0, 0.55, -0.02], 0.095, 1); // pom-pom
    },
  },
};

function buildHuman(base: 'fisher' | 'kid' | 'grandma' | 'sailor', mat: THREE.Material, L: HumanLook) {
  const spec = SPECS[base];
  const coatHex = '#' + L.coat.getHexString(), skinHex = '#' + L.skin.getHexString();
  const hatHex = L.hat ? '#' + L.hat.getHexString() : 'none';
  const coatFn = base === 'sailor'
    ? (p: THREE.Vector3) => (Math.floor(p.y / 0.1) % 2 === 0 ? L.coat : WHITE)
    : undefined;
  const LL: HumanLook = { ...L, coatFn };

  const root = new THREE.Group(); root.scale.setScalar(spec.scale * RIG_K);
  const bodyG = new THREE.Group(); root.add(bodyG);

  bodyG.add(partMesh(`torso:${base}:${coatHex}`, mat, (b) => {
    b.s(L.coat, [0, 0.92, 0], [0.5, 0.52, 0.44], 2, undefined, coatFn);
    if (base !== 'grandma') b.s(light(L.coat, base === 'kid' ? 0.25 : 0), [0, 0.66, 0], [0.53, 0.3, 0.47], 2, undefined, coatFn);
    if (spec.buttons) for (const y of [1.12, 0.92, 0.72]) b.s(spec.buttons, [0, y, torsoZ(y) * 1.03], 0.045, 0);
    spec.torso(b, LL);
  }));

  const armGeoKey = `arm:${base}:${coatHex}:${skinHex}`;
  const mkArm = () => partMesh(armGeoKey, mat, (a) => {
    arm(a, new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.19, -0.53, 0.06), L.coat, L.skin, coatFn);
  });
  const armL = new THREE.Group(); armL.position.set(-0.47, 1.15, 0); armL.add(mkArm()); bodyG.add(armL);
  const armR = new THREE.Group(); armR.position.set(0.47, 1.15, 0); armR.add(mkArm()); bodyG.add(armR);

  const headG = new THREE.Group(); headG.position.y = 1.58; bodyG.add(headG);
  headG.add(partMesh(`head:${base}:${skinHex}`, mat, (h) => { faceBase(h, LL, spec.smile, spec.noseR); spec.face(h, LL); }));
  const eyes = eyesPart(base, mat, 'person'); eyes.position.y = 0.05; headG.add(eyes);
  if (L.hat) { const hatMesh = partMesh(`hat:${base}:${hatHex}`, mat, (h) => spec.hat(h, LL)); headG.add(hatMesh); }

  const legGeoKey = `leg:${base}`;
  const mkLeg = () => partMesh(legGeoKey, mat, (b) => {
    b.cap(spec.pants, [0, -0.28, 0], 0.14, 0.28);
    b.s(spec.boots, [0, -0.49, 0.07], [0.19, 0.13, 0.27], 1);
  });
  const legL = new THREE.Group(); legL.position.set(-0.18, 0.62, 0); legL.add(mkLeg()); root.add(legL);
  const legR = new THREE.Group(); legR.position.set(0.18, 0.62, 0); legR.add(mkLeg()); root.add(legR);

  const joints: Joints = { bodyG, headG, eyes, armL, armR, legs: [legL, legR], tail: null, dog: false };
  return { root, joints, headHeight: spec.headHeight * RIG_K, phase: spec.phase };
}

// ---------- dog ----------
function buildDog(mat: THREE.Material, fur: THREE.Color, patch: THREE.Color) {
  const furHex = '#' + fur.getHexString(), patchHex = '#' + patch.getHexString();
  const belly = light(fur, 0.35);
  const root = new THREE.Group(); root.scale.setScalar(RIG_K);
  const bodyG = new THREE.Group(); root.add(bodyG);
  const DOG_DARK = col(PALETTE.rockDark, 0.4, 0x000000);
  bodyG.add(partMesh(`body:dog:${furHex}:${patchHex}`, mat, (b) => {
    b.s(fur, [0, 0.34, -0.02], [0.33, 0.3, 0.42], 2);
    b.s(belly, [0, 0.22, 0.08], [0.24, 0.2, 0.3], 1);
    b.s(patch, [0.21, 0.5, -0.1], [0.1, 0.14, 0.17], 1, [0, 0, -0.5]); // back patch
  }));

  const headG = new THREE.Group(); headG.position.set(0, 0.55, 0.28); bodyG.add(headG);
  headG.add(partMesh(`head:dog:${furHex}`, mat, (h) => {
    h.s(fur, [0, 0, 0], 0.28, 2);
    h.s(belly, [0, -0.08, 0.22], [0.15, 0.12, 0.14], 1); // snout
    h.s(DOG_DARK, [0, -0.03, 0.34], [0.055, 0.045, 0.04], 0); // nose
    h.s(PINK, [0, -0.17, 0.3], [0.045, 0.025, 0.06], 0); // tongue
    for (const sx of [-1, 1]) {
      h.s(patch, [sx * 0.25, 0.08, -0.02], [0.08, 0.17, 0.1], 1, [0, 0, sx * 0.35]); // floppy ears
      h.s(PINK, [sx * 0.16, -0.05, 0.2], [0.07, 0.05, 0.03], 0);
    }
  }));
  const eyes = eyesPart('dog', mat, 'dog'); eyes.position.y = 0.08; headG.add(eyes);

  const mkLeg = () => partMesh(`leg:dog:${furHex}`, mat, (b) => {
    b.cap(fur, [0, -0.18, 0], 0.09, 0.08);
    b.s(belly, [0, -0.25, 0.03], [0.1, 0.06, 0.12], 0);
  });
  // order: front-left, front-right, back-left, back-right (diagonal pairs trot together)
  const legPos: V3[] = [[-0.17, 0.3, 0.2], [0.17, 0.3, 0.2], [-0.17, 0.3, -0.2], [0.17, 0.3, -0.2]];
  const legs = legPos.map((p) => { const g = new THREE.Group(); g.position.set(...p); g.add(mkLeg()); root.add(g); return g; });

  const tail = new THREE.Group(); tail.position.set(0, 0.45, -0.4); bodyG.add(tail);
  tail.add(partMesh(`tail:dog:${furHex}`, mat, (t) => {
    t.cap(fur, [0, 0.1, -0.05], 0.05, 0.14, [-0.6, 0, 0]);
    t.s(belly, [0, 0.2, -0.1], 0.06, 0);
  }));

  // dog arms do not exist; wave/cheer/dance reuse the front legs, so expose dummies that stay untouched
  const dummyL = new THREE.Group(), dummyR = new THREE.Group();
  const joints: Joints = { bodyG, headG, eyes, armL: dummyL, armR: dummyR, legs, tail, dog: true };
  return { root, joints, headHeight: 0.95 * RIG_K, phase: 5.2 };
}

// ---------- emote icons: one 128px canvas badge per emote, clay palette ----------
const iconCache = new Map<Emote, THREE.CanvasTexture>();

function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function paintIcon(e: Emote): THREE.CanvasTexture {
  const hit = iconCache.get(e);
  if (hit) return hit;
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.beginPath(); ctx.arc(64, 64, 58, 0, Math.PI * 2);
  ctx.fillStyle = '#fbf4e4'; ctx.fill();
  ctx.lineWidth = 6; ctx.strokeStyle = '#17212b'; ctx.stroke();
  ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  if (e === 'wave') {
    // Palm with four fingers and motion arcs, marigold on kumkum.
    ctx.fillStyle = '#f2a33a'; ctx.strokeStyle = '#c8443a';
    for (let i = 0; i < 4; i++) { rr(ctx, 47 + i * 9, 40, 7, 30, 3.5); ctx.fill(); ctx.stroke(); }
    rr(ctx, 44, 64, 34, 32, 12); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(44, 72); ctx.lineTo(30, 58); ctx.stroke();
    ctx.beginPath(); ctx.arc(98, 58, 13, -1.1, 1.1); ctx.stroke();
    ctx.beginPath(); ctx.arc(98, 58, 24, -1.1, 1.1); ctx.stroke();
  } else if (e === 'sit') {
    // Seated figure: head, torso, legs stretched forward.
    ctx.fillStyle = '#e8a13c'; ctx.strokeStyle = '#17212b';
    ctx.beginPath(); ctx.arc(58, 40, 14, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    rr(ctx, 50, 54, 17, 30, 8); ctx.fill(); ctx.stroke();
    rr(ctx, 50, 76, 42, 13, 6.5); ctx.fill(); ctx.stroke();
  } else if (e === 'dance') {
    // Quaver: head, stem and flag, kumkum with marigold sparks.
    ctx.fillStyle = '#c8443a'; ctx.strokeStyle = '#c8443a';
    ctx.beginPath(); ctx.ellipse(50, 94, 15, 11, -0.35, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(60, 34, 8, 60);
    ctx.beginPath(); ctx.moveTo(68, 34); ctx.quadraticCurveTo(96, 42, 88, 68);
    ctx.quadraticCurveTo(86, 56, 68, 52); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f2a33a';
    ctx.beginPath(); ctx.arc(92, 88, 6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(30, 44, 5, 0, Math.PI * 2); ctx.fill();
  } else if (e === 'cheer') {
    // Eight-point star burst, marigold edged in kumkum.
    ctx.fillStyle = '#f2a33a'; ctx.strokeStyle = '#c8443a';
    ctx.beginPath();
    for (let i = 0; i < 16; i++) {
      const r = i % 2 === 0 ? 36 : 16, a = (i / 16) * Math.PI * 2 - Math.PI / 2;
      const x = 64 + Math.cos(a) * r, y = 64 + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(64, 64, 10, 0, Math.PI * 2);
    ctx.fillStyle = '#fbf4e4'; ctx.fill();
  } else {
    // Joined palms: two mirrored leaves meeting at the centre seam.
    ctx.fillStyle = '#3d7a57'; ctx.strokeStyle = '#17212b';
    ctx.beginPath();
    ctx.moveTo(62, 32); ctx.quadraticCurveTo(42, 60, 46, 92);
    ctx.lineTo(62, 92); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(66, 32); ctx.quadraticCurveTo(86, 60, 82, 92);
    ctx.lineTo(66, 92); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(64, 38); ctx.lineTo(64, 88); ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  iconCache.set(e, tex);
  return tex;
}

// Overshoot pop-in for the emote icon.
const backOut = (k: number): number => {
  const c = 1.70158, u = k - 1;
  return 1 + (c + 1) * u * u * u + c * u * u;
};

let haloGeo: THREE.BufferGeometry | null = null;
let frostGeo: THREE.BufferGeometry | null = null;

// Faces local +Z at rotation.y = 0 (same frame as the original cast, for every base).
export function makeCharacter(look: Look): CharacterRig & { throwAnim(): void; tripAnim(): void; emoteIcon: THREE.Sprite } {
  const mat = clay(0xffffff, { vertexColors: true, bumpScale: 0.4 });
  const frostMat = clay(0x9fd4c0, { vertexColors: true, roughness: 0.35, emissive: 0x2a6a55, emissiveIntensity: 0.35, bumpScale: 0.6 });
  const skin = new THREE.Color(look.skin);
  const coat = new THREE.Color(look.coat);
  const hat = look.hat === 'none' ? null : new THREE.Color(look.hat);
  const base: Base = look.base;
  const built = base === 'dog'
    ? buildDog(mat, skin, coat)
    : buildHuman(base, mat, { skin, coat, hat });
  const st: Anim = { time: built.phase, walkPhase: 0, blend: 0, sitW: 0, emote: null, phase: built.phase, period: 3.4 + built.phase * 0.17, throwT: -1, tripT: -1, frozen: false };
  const joints = built.joints;

  if (!haloGeo) haloGeo = new THREE.RingGeometry(0.30, 0.365, 40).rotateX(-Math.PI / 2);
  const haloMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, depthWrite: false });
  const halo = new THREE.Mesh(haloGeo, haloMat);
  halo.position.y = 0.02;
  halo.visible = false;
  built.root.add(halo);

  if (!frostGeo) {
    // Half-size shards ringing the feet, each planted in the ground.
    const gold = new THREE.OctahedronGeometry(0.032);
    const spots: Array<[number, number, number]> = [[0.3, 0.30, 0.9], [1.5, 0.36, 1.1], [2.6, 0.28, 0.8], [3.8, 0.34, 1.0], [4.9, 0.30, 0.9], [5.7, 0.26, 0.7]];
    frostGeo = mergeGeometries(spots.map(([a, r, s]) => {
      const g = gold.clone();
      g.applyMatrix4(new THREE.Matrix4().compose(
        new THREE.Vector3(Math.cos(a) * r, 0.028, Math.sin(a) * r),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(0, a, 0)),
        new THREE.Vector3(s, s * 1.4, s),
      ));
      return g;
    }), false)!;
    gold.dispose();
  }
  const frost = new THREE.Mesh(frostGeo, clay(0xcfe8f2, { roughness: 0.2, flatShading: true }));
  frost.visible = false;
  built.root.add(frost);

  // Billboard sprite above the head: the emote readable from every side.
  const iconMat = new THREE.SpriteMaterial({ transparent: true, opacity: 0, depthWrite: false });
  const emoteIcon = new THREE.Sprite(iconMat);
  emoteIcon.scale.set(0.0001, 0.0001, 1);
  emoteIcon.position.set(0, built.headHeight + 0.33, 0);
  emoteIcon.visible = false;
  built.root.add(emoteIcon);

  let iconT = 0;
  let iconA = 0;
  let clayMeshes: THREE.Mesh[] | null = null;
  const meshes = (): THREE.Mesh[] => {
    if (!clayMeshes) {
      clayMeshes = [];
      built.root.traverse((o) => {
        if (o instanceof THREE.Mesh && o !== halo && o !== frost && !(o instanceof THREE.Sprite)) clayMeshes!.push(o);
      });
    }
    return clayMeshes;
  };

  return {
    root: built.root,
    headHeight: built.headHeight,
    update(t, dt, speed) {
      stepRig(joints, st, Math.min(dt, 0.05), speed);
      void t;
      // Emote icon: pop-in with overshoot, gentle float, fade at the end (sit holds).
      const emote = st.emote;
      let iconTarget = 0;
      if (emote) {
        iconT += Math.min(dt, 0.05);
        iconTarget = 1;
        const d = EMOTE_SECONDS[emote.name];
        if (Number.isFinite(d)) iconTarget = 1 - sstep(d - 0.45, d - 0.05, emote.t);
        const pop = backOut(Math.min(iconT / 0.28, 1));
        const s = Math.max(0.0001, 0.24 * pop);
        emoteIcon.scale.set(s, s, 1);
        emoteIcon.position.y = built.headHeight + 0.33 + 0.02 * Math.sin(iconT * 3.2);
      }
      iconA += Math.max(-Math.min(dt, 0.05) * 5, Math.min(Math.min(dt, 0.05) * 8, iconTarget - iconA));
      iconMat.opacity = iconA;
      emoteIcon.visible = iconA > 0.02;
    },
    playEmote(e: Emote) {
      st.emote = { name: e, t: 0, dur: EMOTE_DUR[e], hold: e === 'sit', released: false };
      iconT = 0; iconA = 0; // restart cleanly even mid-emote
      iconMat.map = paintIcon(e);
      iconMat.needsUpdate = true;
      emoteIcon.visible = true;
    },
    throwAnim() { if (!st.frozen) st.throwT = 0; },
    tripAnim() { if (!st.frozen) st.tripT = 0; },
    emoteIcon,
    setFrozen(on: boolean) {
      st.frozen = on;
      for (const m of meshes()) m.material = on ? frostMat : mat;
      frost.visible = on;
    },
    setHalo(color: string | null) {
      halo.visible = color !== null;
      if (color) haloMat.color.set(color);
    },
    dispose() {
      haloMat.dispose();
      (frost.material as THREE.Material).dispose();
      iconMat.dispose();
      mat.dispose();
      frostMat.dispose();
    },
  };
}
