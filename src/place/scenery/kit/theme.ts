// Round-3 themed-scenery engine: data-driven habitat builder shared by all
// 26 themed places. A Theme is sky/light/fog, kit ground + backdrop, a small
// terrain function, optional water, a landmark (or a pieces-built hero until
// the landmark worker lands it), composed clusters, life and story markers.
import * as THREE from 'three';
import { ARENA_R, WORLD_R } from '../../../shared/protocol.ts';
import type { LandmarkId } from '../../../landmark-types.ts';
import { fbm3, mulberry32 } from '../../../noise.ts';
import { sstep } from '../common.ts';
import type { Scenery } from '../../../contract.ts';
import { KitScope, mergeGeos } from './scope.ts';
import { lights } from './lights.ts';
import { sky } from './sky.ts';
import type { SkyHour } from './sky.ts';
import { ground } from './ground.ts';
import { backdrop } from './backdrop.ts';
import type { HorizonKind } from './backdrop.ts';
import { water } from './water.ts';
import { grass } from './grass.ts';
import { bush, flowers } from './undergrowth.ts';
import { dress } from './dress.ts';
import type { DressPalette, DressRecipe } from './dress.ts';
import { softShadows } from './shadows.ts';
import { makeLandmark } from '../../../landmarks/index.ts';
import { buildMarker } from './marker.ts';

export interface BuildCtx {
  scope: KitScope;
  clay: THREE.BufferGeometry[];
  rnd: () => number;
  H: (x: number, z: number) => number;
  block: (x: number, z: number, r: number) => void;
  /** True when a spot is walkable, outside the arena and clear of blockers. */
  clear: (x: number, z: number, need?: number) => boolean;
  riverZ: (x: number) => number;
}

export type ThemeHour = SkyHour;

export interface Theme {
  id: string;
  seed: number;
  /** Time of day: drives the sky/hero palette; explicit sky values win when unset. */
  hour?: ThemeHour;
  sky: { top: string; horizon: string; sunDir: [number, number, number]; sunColor?: string; cover?: number };
  light: { sun?: string; sunIntensity?: number; sky?: string; ground?: string; hemiIntensity?: number; fog: [string, number, number] };
  backdrop: { kind: HorizonKind; colors: [string, string, string]; treeLine?: boolean; houses?: boolean; seed?: number };
  /** Explicit horizon wins over backdrop.kind when set. */
  horizon?: HorizonKind;
  ground: { base: [number, number, number]; tones?: [string, string]; vary?: number; arena: [number, number, number]; path: [number, number, number]; ripples?: boolean; puddles?: boolean };
  /** Small per-theme accents the engine may use for dots, cloth and glows. */
  accents?: { bloom?: string[]; cloth?: string[] };
  terrain: { kind: 'flat' | 'dunes' | 'hills' | 'terraces' | 'valley'; amp?: number };
  water?: {
    kind: 'river' | 'lake' | 'sea' | 'pond' | 'falls';
    cx?: number; cz?: number; r?: number; dir?: 'x' | 'z';
    sky?: string; deep?: string; bridges?: number[];
    /** Carve the water after the rim rises, so a lake/sea at r > 48 stays wet. */
    rimFirst?: boolean;
  };
  landmarkId: string;
  /** Build the landmark with hero() only: the shared landmark mesh carries its own base slab. */
  ownHero?: boolean;
  landmarkScale: number; // 18..26 m tall
  /** false: no stone terrace under the landmark (the flattened pad grounds it). */
  skirt?: boolean;
  /** metres to sink the landmark into the ground (hides a built-in plinth). */
  sink?: number;
  heroR?: number; // ring radius for the landmark, clamped to 54..60
  stories?: [number, number][];
  hero: (ctx: BuildCtx, x: number, z: number, y: number, face: number) => void;
  build: (ctx: BuildCtx) => void;
  /** Optional final pass for per-theme extras. Runs after build(). */
  custom?: (ctx: BuildCtx) => void;
  dress?: { palette: DressPalette; recipe: DressRecipe };
  grass?: { colors: [string, string][]; count?: number };
}

/** Landmark shrink so it reads about a third of the frame from the arena edge. */
const HERO_FIT = 0.72;

const DEF_STORIES: [number, number][] = [[5, -30], [-27, 13], [25, 18]];

function heroSpot(t: Theme): { hx: number; hz: number; S: number; hr: number } {
  const spots = t.stories ?? DEF_STORIES;
  const s0 = spots[0]!;
  const heroR = Math.min(60, Math.max(58, t.heroR ?? 60)); // far enough that the whole landmark frames with sky around it
  const dl = Math.hypot(s0[0], s0[1]) || 1;
  const S = Math.min(26, Math.max(18, t.landmarkScale)) * HERO_FIT;
  return { hx: (s0[0] / dl) * heroR, hz: (s0[1] / dl) * heroR, S, hr: heroR };
}

function makeHeight(t: Theme): { H: (x: number, z: number) => number; riverZ: (x: number) => number } {
  const seed = (t.seed % 100) + 3.3;
  const w = t.water;
  const wcz = w?.cz ?? -27;
  const riverZ = (x: number): number => wcz + 3.0 * Math.sin(x * 0.07 + seed) + 1.2 * Math.sin(x * 0.21 + seed * 2);
  const riverX = (z: number): number => (w?.cx ?? 40) + 3.0 * Math.sin(z * 0.07 + seed) + 1.2 * Math.sin(z * 0.21);
  const spots = t.stories ?? DEF_STORIES;
  const s0 = spots[0]!;
  const axis = Math.atan2(s0[1], s0[0]); // story-0 axis; corridor runs both ways
  const rawH = (x: number, z: number): number => {
    const r = Math.hypot(x, z);
    if (r < ARENA_R) return 0;
    const m = sstep(ARENA_R, ARENA_R + 10, r);
    const k = t.terrain.kind;
    const amp = t.terrain.amp ?? 0.6;
    let h = m * amp * (fbm3(x * 0.05 + seed, 0.7, z * 0.05, 3) * 2 - 1);
    // Hill-type relief is damped to ~nothing inside the 30-degree landmark
    // corridor so no hill stands in front of the landmark or the spawn view.
    let extra = 0;
    if (k === 'dunes') {
      extra += m * 2.1 * (fbm3(x * 0.028 + seed * 2, 0.7, z * 0.028, 3) - 0.35);
      extra += m * 0.5 * Math.sin(x * 0.35 + fbm3(x * 0.05, 1.1, z * 0.05, 2) * 6);
    } else if (k === 'hills') {
      extra += sstep(28, 58, r) * (5 + 3 * fbm3(x * 0.04 + seed, 2.2, z * 0.04, 3));
    } else if (k === 'terraces') {
      const e = sstep(24, 54, r);
      if (e > 0) {
        const raw = e * 4, fl = Math.floor(raw), fr = raw - fl;
        extra += ((fl + sstep(0.55, 1, fr)) / 4) * 5.5;
      }
    } else if (k === 'valley') {
      const d = w?.dir === 'z' ? Math.abs(x - riverX(z)) : Math.abs(z - riverZ(x));
      extra += sstep(28, 58, r) * 7 * sstep(7, 16, d);
    }
    if (extra !== 0) {
      const a = Math.atan2(z, x);
      const dd = Math.atan2(Math.sin(a - axis), Math.cos(a - axis));
      const fold = Math.min(Math.abs(dd), Math.PI - Math.abs(dd));
      const corr = (1 - sstep(0.26, 0.42, fold)) * sstep(19, 24, r) * (1 - sstep(60, 68, r));
      h += extra * (1 - 0.92 * corr);
    }
    const rim = sstep(48, 70, r) * 4;
    if (w?.rimFirst) h += rim;
    if (w?.kind === 'river' || w?.kind === 'falls') {
      const d = w.dir === 'z' ? Math.abs(x - riverX(z)) : Math.abs(z - riverZ(x));
      h += (-0.5 - h) * (1 - sstep(2.5, 8, d));
      h -= 0.8 * (1 - sstep(1.2, 3.0, d));
      if (w.kind === 'falls') {
        const along = w.dir === 'z' ? z : x;
        h -= 3.6 * sstep(8, 14, along) * (1 - sstep(4, 10, d));
      }
      for (const bx of w.bridges ?? []) {
        const c = w.dir === 'z' ? riverX(bx) : riverZ(bx);
        const px = w.dir === 'z' ? z : x, pz = w.dir === 'z' ? x : z;
        const b = (1 - sstep(1.6, 2.6, Math.abs(px - bx))) * (1 - sstep(3.2, 5.2, Math.abs(pz - c)));
        if (b > 0) h = h + (0.95 - h) * (b * b * (3 - b * 2));
      }
    } else if (w?.kind === 'lake' || w?.kind === 'pond') {
      const cx = w.cx ?? 0, cz2 = w.cz ?? -30, rr = w.r ?? 10;
      const d = Math.hypot(x - cx, z - cz2);
      h += (-1.3 - h) * (1 - sstep(rr * 0.55, rr + 2.5, d));
    } else if (w?.kind === 'sea') {
      const coast = w.r ?? 40;
      h += (-1.8 - h) * sstep(coast, coast + 9, r);
    }
    if (!w?.rimFirst) h += rim; // rim meets the backdrop
    return h;
  };
  // Flattened pad under the landmark so nothing floats or sinks.
  const { hx, hz, S } = heroSpot(t);
  const heroY = rawH(hx, hz);
  const pad = Math.max(10, S * 0.55);
  const H = (x: number, z: number): number => {
    const h = rawH(x, z);
    const d = Math.hypot(x - hx, z - hz);
    if (d >= pad + 12 || Math.hypot(x, z) < ARENA_R) return h;
    return heroY + (h - heroY) * sstep(pad, pad + 12, d);
  };
  return { H, riverZ };
}

// ---- Animated life (1 draw per bird/flag/kite, shared sprite smoke). ----
export function lifeBirds(scope: KitScope, list: { x: number; y: number; z: number; r?: number; sp?: number }[], color = '#3a3a44'): void {
  for (const [i, s] of list.map((v, k) => [k, v] as const)) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.28, -0.55, 0.08, -0.2, 0, 0, -0.1, 0, 0, 0.28, 0, 0, -0.1, 0.55, 0.08, -0.2], 3));
    geo.computeVertexNormals();
    scope.track(geo);
    const bird = new THREE.Mesh(geo, scope.track(new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide })));
    scope.add(bird);
    const ph = i * 2.1, rr = s.r ?? 12, sp = s.sp ?? 0.25;
    scope.onUpdate((t) => {
      const a = t * sp + ph;
      bird.position.set(s.x + Math.cos(a) * rr, s.y + Math.sin(t * 0.9 + ph) * 0.8, s.z + Math.sin(a) * rr);
      bird.rotation.y = -a;
      bird.rotation.z = Math.sin(t * 6 + ph) * 0.25;
    });
  }
}

export function lifeFlags(scope: KitScope, H: (x: number, z: number) => number, list: { x: number; z: number; hex: string }[]): void {
  const poles: THREE.BufferGeometry[] = [];
  const cloths: THREE.Mesh[] = [];
  for (const [i, f] of list.map((v, k) => [k, v] as const)) {
    const gy = H(f.x, f.z);
    const pole = new THREE.CylinderGeometry(0.05, 0.07, 2.6, 6);
    pole.translate(f.x, gy + 1.3, f.z);
    poles.push(pole);
    const cm = new THREE.Mesh(
      scope.track(new THREE.PlaneGeometry(0.85, 0.5, 4, 1)),
      scope.track(new THREE.MeshStandardMaterial({ color: f.hex, side: THREE.DoubleSide, roughness: 0.8 })),
    );
    cm.position.set(f.x + 0.45, gy + 2.25, f.z);
    scope.add(cm);
    cloths.push(cm);
    void i;
  }
  if (poles.length) {
    const pm = new THREE.Mesh(scope.track(mergeGeos(poles)), scope.track(new THREE.MeshStandardMaterial({ color: '#4a2d15', roughness: 0.8 })));
    pm.castShadow = true;
    scope.add(pm);
  }
  scope.onUpdate((t) => {
    cloths.forEach((c, i) => {
      c.rotation.y = Math.sin(t * 2.4 + i * 1.9) * 0.45;
      c.scale.x = 1 + Math.sin(t * 3.1 + i) * 0.08;
    });
  });
}

export function lifeKites(scope: KitScope, list: { x: number; y: number; z: number }[], colors: string[]): void {
  list.forEach((s, i) => {
    const geo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0.7, 0), new THREE.Vector3(0.55, 0, 0),
      new THREE.Vector3(0, -0.7, 0), new THREE.Vector3(-0.55, 0, 0),
    ]);
    geo.setIndex([0, 1, 2, 0, 2, 3]);
    geo.computeVertexNormals();
    scope.track(geo);
    const g = new THREE.Group();
    g.add(new THREE.Mesh(geo, scope.track(new THREE.MeshBasicMaterial({ color: colors[i % colors.length]!, side: THREE.DoubleSide }))));
    g.position.set(s.x, s.y, s.z);
    scope.add(g);
    scope.onUpdate((t) => {
      g.position.y = s.y + Math.sin(t * 0.9 + i * 2.1) * 1.2;
      g.rotation.y = Math.sin(t * 0.4 + i * 1.3) * 0.6;
      g.rotation.z = Math.cos(t * 0.5 + i) * 0.3;
    });
  });
}

export function lifeSmoke(scope: KitScope, x: number, y: number, z: number, tint = 'rgba(240,238,230,0.35)'): void {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g2 = c.getContext('2d')!;
  const gr = g2.createRadialGradient(32, 32, 2, 32, 32, 30);
  gr.addColorStop(0, tint);
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g2.fillStyle = gr;
  g2.fillRect(0, 0, 64, 64);
  const tex = scope.track(new THREE.CanvasTexture(c));
  const puffs: THREE.Sprite[] = [];
  for (let i = 0; i < 4; i++) {
    const sp = new THREE.Sprite(scope.track(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0.7 })));
    sp.position.set(x, y + i * 0.9, z);
    sp.scale.set(1 + i * 0.4, 1 + i * 0.4, 1);
    scope.add(sp);
    puffs.push(sp);
  }
  scope.onUpdate((t, dt) => {
    puffs.forEach((p, i) => {
      const f = ((t * 0.25 + i / 4) % 1 + 1) % 1;
      p.position.set(x + Math.sin(t * 0.8 + i * 2) * 0.4 * f, y + f * 3.6, z + f * 0.5);
      const s = 0.9 + f * 2.0;
      p.scale.set(s, s, 1);
      (p.material as THREE.SpriteMaterial).opacity = 0.65 * (1 - f);
      void dt;
    });
  });
}

/** Gentle bob for a boat group sitting on water. */
export function bob(scope: KitScope, o: THREE.Object3D, amp = 0.12, sp = 1): void {
  const y0 = o.position.y;
  const ph = Math.random() * 6.28;
  scope.onUpdate((t) => {
    o.position.y = y0 + Math.sin(t * sp + ph) * amp;
    o.rotation.z = Math.sin(t * sp * 0.8 + ph) * 0.03;
    o.rotation.x = Math.cos(t * sp * 0.6 + ph) * 0.02;
  });
}

/** Tone-mapped exposure calibration: a #c8603a clay surface under this rig
 *  reads back within 20% of its albedo instead of clipping toward white. */
const SUN_CAL = 0.62, HEMI_CAL = 0.8;

/** Build one themed habitat. Contract: flat arena, clear reachables, stories. */
export function makeThemed(scene: THREE.Scene, renderer: THREE.WebGLRenderer, t: Theme): Scenery {
  const t0 = performance.now();
  const scope = new KitScope(scene, t.seed);
  scope.renderer = renderer;
  const { H, riverZ } = makeHeight(t);
  const blockers: { x: number; z: number; r: number }[] = [];
  const stories: { x: number; z: number; y: number; storyIndex: number }[] = [];
  const dropped: { x: number; z: number; r: number }[] = [];
  const block = (x: number, z: number, r: number): void => {
    // Arena pieces: the engine drops anything inside r < 22 (logged in DEV)
    // so the play disc and story lanes stay physically and visually clear.
    if (Math.hypot(x, z) < ARENA_R + 2) {
      dropped.push({ x, z, r });
      return;
    }
    blockers.push({ x, z, r });
  };
  const prefSpots = (t.stories ?? DEF_STORIES).slice(0, 3);
  const ax = Math.atan2(prefSpots[0]![1], prefSpots[0]![0]);
  let placingStories = false;
  const clear = (x: number, z: number, need = 1): boolean => {
    if (Math.hypot(x, z) < ARENA_R + need) return false;
    if (!placingStories) {
      // 40-degree sightline arena -> hero stays open; houses/trees keep 8 m off story markers.
      const dd = Math.atan2(Math.sin(Math.atan2(z, x) - ax), Math.cos(Math.atan2(z, x) - ax));
      if (Math.abs(dd) < 0.35) return false;
      for (const [sx, sz] of prefSpots) if (Math.hypot(x - sx, z - sz) < 8) return false;
    }
    if (H(x, z) < -0.15) return false;
    return blockers.every((b) => Math.hypot(b.x - x, b.z - z) > b.r + need);
  };
  const rnd = mulberry32(t.seed);
  const SUN = new THREE.Vector3(...t.sky.sunDir).normalize();

  lights(scope, {
    sunDir: SUN, sun: t.light.sun ?? '#ffdf9e', sunIntensity: (t.light.sunIntensity ?? 2.0) * SUN_CAL,
    sky: t.light.sky ?? '#bcd6f5', ground: t.light.ground ?? '#8a6f4d',
    hemiIntensity: (t.light.hemiIntensity ?? 0.75) * HEMI_CAL, fog: t.light.fog,
    envIntensity: 0.35,
  });
  sky(scope, {
    top: t.sky.top, horizon: t.sky.horizon, sunDir: SUN, hour: t.hour,
    sunColor: t.sky.sunColor, clouds: { cover: t.hour ? hourCover(t.hour, t.sky.cover) : (t.sky.cover ?? 0.4), color: '#fff8ea', speed: 0.007 },
  });
  backdrop(scope, {
    kind: t.horizon ?? t.backdrop.kind, seed: t.backdrop.seed ?? (t.seed % 97),
    colors: t.backdrop.colors, treeLine: t.backdrop.treeLine ?? true, houses: t.backdrop.houses ?? true,
  });
  const vary = t.ground.vary ?? 0.08;
  const toneA = t.ground.tones ? new THREE.Color(t.ground.tones[0]) : null;
  const toneB = t.ground.tones ? new THREE.Color(t.ground.tones[1]) : null;
  ground(scope, {
    heightAt: H,
    groundColor: (x, z) => {
      // Large soft rolling patches (two tones by low-freq fbm) plus a fine
      // jitter, so the ground reads as painted clay, not a flat fill.
      const patch = fbm3(x * 0.06 + t.seed, 0.7, z * 0.06, 3);
      const fine = fbm3(x * 0.55, 4.2, z * 0.55, 2);
      let R: number, G: number, B2: number;
      if (toneA && toneB) {
        const m = Math.min(1, Math.max(0, (patch - 0.32) / 0.36));
        R = toneA.r + (toneB.r - toneA.r) * m;
        G = toneA.g + (toneB.g - toneA.g) * m;
        B2 = toneA.b + (toneB.b - toneA.b) * m;
        const j = 1 - vary / 2 + fine * vary;
        R *= j; G *= j; B2 *= j;
      } else {
        R = t.ground.base[0] * (1 - vary / 2 + fine * vary);
        G = t.ground.base[1] * (1 - vary / 2 + fine * vary);
        B2 = t.ground.base[2] * (1 - vary / 2 + fine * vary);
      }
      if (H(x, z) < -0.1) { R *= 0.72; G *= 0.72; B2 *= 0.7; } // wet banks
      return [R, G, B2];
    },
    seed: t.seed % 61, radius: 60, arenaR: ARENA_R,
    arenaColor: t.ground.arena, pathColor: t.ground.path,
    ripples: t.ground.ripples, puddles: t.ground.puddles,
  });

  if (t.water && t.water.kind !== 'sea') {
    const w = t.water;
    if (w.kind === 'river' || w.kind === 'falls') {
      const pts: [number, number][] = [];
      for (let x = -58; x <= 58; x += 8) pts.push([x, w.dir === 'z' ? 0 : riverZ(x)]);
      const pts2: [number, number][] = w.dir === 'z'
        ? pts.map(([x]) => [w.cx ?? 40, x] as [number, number])
        : pts;
      water(scope, { kind: 'ribbon', points: pts2, width: w.kind === 'falls' ? 9 : 6.8, y: -0.35 },
        { sky: w.sky ?? '#c4e6da', deep: w.deep ?? '#2e6b62', flow: [0.7, 0.1], speed: 0.28 });
    } else {
      const cx = w.cx ?? 0, cz = w.cz ?? -30, rr = w.r ?? 10;
      const pts: [number, number][] = [];
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        pts.push([cx + Math.cos(a) * rr, cz + Math.sin(a) * rr]);
      }
      // Soft colour gradient from the sky tint to the deep tone; the shore
      // alpha mask in the water kit gives the foam-soft edge.
      water(scope, { kind: 'poly', points: pts, y: -0.25 },
        { sky: w.sky ?? '#c4e6da', deep: w.deep ?? '#2e6b62', flow: [0.3, 0.15], speed: 0.2 });
    }
  } else if (t.water?.kind === 'sea') {
    const S = 300;
    water(scope, { kind: 'poly', points: [[-S, -S], [S, -S], [S, S], [-S, S]], y: -0.35 },
      { sky: t.water.sky ?? '#9fd4e8', deep: t.water.deep ?? '#2e6b7a', flow: [0.7, 0.2], speed: 0.32 });
  }

  const blobs = softShadows(scope);
  const clay: THREE.BufferGeometry[] = [];
  const spots = t.stories ?? DEF_STORIES;
  const axis = Math.atan2(spots[0]![1], spots[0]![0]);
  const ctx: BuildCtx = { scope, clay, rnd, H, block, clear, riverZ };

  // Landmark on the story-0 axis; pieces hero until the landmark worker lands it.
  const { hx, hz, S } = heroSpot(t);
  let placed = false;
  try {
    if (t.ownHero) throw new Error('own hero');
    const g = makeLandmark(t.landmarkId as LandmarkId);
    g.scale.setScalar(S);
    g.updateMatrixWorld(true);
    const bb = new THREE.Box3().setFromObject(g);
    const fx = bb.max.x - bb.min.x, fz = bb.max.z - bb.min.z;
    if (!Number.isFinite(fx + fz) || fx * fz <= 0.01) throw new Error('empty landmark');
    // Base on the ground: sample the minimum over the real footprint.
    let minH = Infinity;
    for (let ix = -2; ix <= 2; ix++) for (let iz = -2; iz <= 2; iz++) {
      minH = Math.min(minH, H(hx + (ix / 2) * fx * 0.28, hz + (iz / 2) * fz * 0.28));
    }
    if (!Number.isFinite(minH)) minH = H(hx, hz);
    const baseY = minH - 0.15 - (t.sink ?? 0);
    // Low stone terrace, mostly sunk: grounds the landmark without reading
    // as a concrete slab. Tinted from the theme's own ground base.
    const skirt = new THREE.Mesh(
      scope.track(new THREE.BoxGeometry(fx + 1.6, 1.1, fz + 1.6)),
      scope.track(new THREE.MeshStandardMaterial({
        color: new THREE.Color()
          .setRGB(t.ground.base[0], t.ground.base[1], t.ground.base[2], THREE.SRGBColorSpace)
          .multiplyScalar(0.72),
        roughness: 0.95,
      })),
    );
    skirt.position.set(hx, baseY - 0.35, hz);
    skirt.castShadow = true; skirt.receiveShadow = true;
    if (t.skirt !== false) scope.add(skirt);
    g.position.set(hx, baseY, hz);
    g.rotation.y = Math.atan2(-hx, -hz); // +Z of the model faces the arena
    g.traverse((o) => {
      const mm = o as THREE.Mesh;
      if (mm.isMesh) { mm.castShadow = true; mm.receiveShadow = true; }
    });
    scope.add(g);
    block(hx, hz, Math.max(fx, fz) / 2 + 1.5);
    placed = true;
  } catch { placed = false; }
  if (!placed) {
    const gy = H(hx, hz);
    const n0 = clay.length, py = Number.isFinite(gy) ? gy : 0;
    t.hero(ctx, hx, hz, py, Math.atan2(-hx, -hz));
    // Own-built heroes are authored at full size: shrink their clay about the base so the whole landmark frames.
    for (const g of clay.slice(n0)) { g.translate(-hx, -py, -hz); g.scale(HERO_FIT, HERO_FIT, HERO_FIT); g.translate(hx, py, hz); }
  }

  t.build(ctx);
  t.custom?.(ctx);

  // Tall clay pieces (not the far hero): story markers keep their distance from these.
  const tall: THREE.Box3[] = [];
  for (const g of clay) {
    g.computeBoundingBox();
    const b = g.boundingBox!;
    if (b.max.y - b.min.y > 2 && Math.hypot(b.min.x + b.max.x, b.min.z + b.max.z) / 2 < 50) tall.push(b);
  }
  const tallGap = (x: number, z: number): number => {
    let m = Infinity;
    for (const b of tall) m = Math.min(m, Math.hypot(Math.max(b.min.x - x, 0, x - b.max.x), Math.max(b.min.z - z, 0, z - b.max.z)));
    return m;
  };

  // Merge all clay set-pieces into one static mesh.
  if (clay.length) {
    const mesh = new THREE.Mesh(
      scope.track(mergeGeos(clay)),
      scope.track(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0 })),
    );
    mesh.castShadow = true; mesh.receiveShadow = true;
    scope.add(mesh);
  }

  // Ground cover shared by every theme; per-theme tints. Low short lawn so
  // the fringe stays well under the 0.22 m near-arena cap.
  const gc: [string, string][] = t.grass?.colors ?? [['#4a7a35', '#8fce62'], ['#3a6b30', '#7cc45e']];
  grass(scope, {
    count: t.grass?.count ?? 2600, seed: (t.seed % 89) + 3, kind: 'lawn', heightAt: H, spread: 46,
    height: 0.18, colors: gc,
    area: (x, z) => {
      const r = Math.hypot(x, z);
      if (r < ARENA_R - 1 || H(x, z) < -0.1) return 0;
      return r > 32 ? 0.85 : 0.5;
    },
  });
  bush(scope, {
    count: 30, seed: (t.seed % 57) + 5, heightAt: H, spread: 44,
    tint: [gc[0]![0], gc[0]![1]], size: 1.0,
    area: (x, z) => (clear(x, z, 1.5) ? 0.7 : 0),
  });
  flowers(scope, {
    count: 650, seed: (t.seed % 43) + 9, heightAt: H, spread: 44,
    colors: t.accents?.bloom ?? ['#f2f2f2', '#e8a13c', '#c86a8a'],
    area: (x, z) => {
      const r = Math.hypot(x, z);
      return r > ARENA_R + 1 && r < WORLD_R && H(x, z) > -0.1 ? 0.6 : 0;
    },
  });

  if (t.dress) {
    dress(scope, {
      seed: t.seed, heightAt: H, blockers,
      // dress keeps 2-5 m off each point: a ring of them holds clusters about 8 m from the markers.
      stories: prefSpots.flatMap(([sx, sz], i) => [0, 1, 2, 3, 4, 5].map((k) => k === 0
        ? { x: sx, z: sz, y: 0, storyIndex: i }
        : { x: sx + Math.cos(k * 1.2566) * 4.5, z: sz + Math.sin(k * 1.2566) * 4.5, y: 0, storyIndex: i })),
      corridor: { axis, half: 0.35 },
      palette: t.dress.palette, recipe: t.dress.recipe,
    });
  }
  // Dress clusters push trunk/rock/wall circles straight into the array, so
  // sweep once here: anything centred inside r < 22 is dropped (logged in DEV).
  for (let i = blockers.length - 1; i >= 0; i--) {
    const b = blockers[i]!;
    if (Math.hypot(b.x, b.z) < ARENA_R + 2) {
      dropped.push({ x: b.x, z: b.z, r: b.r });
      blockers.splice(i, 1);
    }
  }

  // Story markers: validated search around the theme's preferred spot — dry
  // ground, r 22.5..32, gentle slope, clear of blockers/canopies/hills — and
  // each faces the arena.
  const wood: THREE.BufferGeometry[] = [];
  const slopeAt = (x: number, z: number): number => {
    const h = H(x, z);
    if (!Number.isFinite(h)) return Infinity;
    const dx = H(x + 0.9, z), dz = H(x, z + 0.9);
    if (!Number.isFinite(dx) || !Number.isFinite(dz)) return Infinity;
    return Math.abs(dx - h) + Math.abs(dz - h);
  };
  const hillClear = (x: number, z: number, h: number): boolean => {
    const r = Math.hypot(x, z) || 1;
    for (const f of [0.3, 0.55, 0.8]) {
      const mx = x * f, mz = z * f;
      if (Math.hypot(mx, mz) < ARENA_R + 1) continue;
      const mh = H(mx, mz);
      if (Number.isFinite(mh) && mh > h + 2.0) return false; // hill hides it
    }
    void r;
    return true;
  };
  const storySpot = (px: number, pz: number): [number, number] => {
    placingStories = true;
    const cands: [number, number][] = [[px, pz]];
    for (let ring = 1; ring <= 10; ring++) {
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * Math.PI * 2 + ring * 0.35;
        cands.push([px + Math.cos(a) * ring * 1.5, pz + Math.sin(a) * ring * 1.5]);
      }
    }
    let gap = 8; // metres kept off tall pieces; relaxed if nothing qualifies
    const ok = (x: number, z: number, relaxSlope: number): boolean => {
      const r = Math.hypot(x, z);
      if (tallGap(x, z) < gap) return false;
      if (r < 22.5 || r > 32) return false;
      const h = H(x, z);
      if (!Number.isFinite(h) || h < -0.05) return false; // dry ground only
      if (slopeAt(x, z) > relaxSlope) return false;
      if (!clear(x, z, 1.6)) return false; // blockers, water, arena
      return hillClear(x, z, h);
    };
    for (gap of [8, 5, 3, 0]) {
      for (const [x, z] of cands) if (ok(x, z, 0.25)) return [x, z];
      for (const [x, z] of cands) if (ok(x, z, 0.5)) return [x, z];
    }
    // Last resort: any dry, clear ring spot at r 23..31 (slope ignored).
    const rr = mulberry32(t.seed * 7 + 1);
    for (let i = 0; i < 120; i++) {
      const a = rr() * Math.PI * 2, rad = 23 + rr() * 8;
      const x = Math.cos(a) * rad, z = Math.sin(a) * rad;
      const h = H(x, z);
      if (Number.isFinite(h) && h > -0.05 && clear(x, z, 1.6) && hillClear(x, z, h)) return [x, z];
    }
    return [px, pz];
  };
  spots.slice(0, 3).forEach(([px, pz], i) => {
    const [x, z] = storySpot(px, pz);
    buildMarker(scope, x, z, i, H, wood);
    stories.push({ x, z, y: H(x, z) + 1.4, storyIndex: i });
  });
  if (wood.length) {
    const mm = new THREE.Mesh(
      scope.track(mergeGeos(wood)),
      scope.track(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 })),
    );
    mm.castShadow = true; mm.receiveShadow = true;
    scope.add(mm);
  }
  for (const b of blockers.slice(0, 40)) blobs.add(b.x, b.z, H(b.x, b.z), Math.min(3, b.r), 0.22);

  const buildMs = performance.now() - t0;
  let logged = false;
  if (import.meta.env.DEV) {
    if (dropped.length) console.info(`[themed:${t.id}] dropped ${dropped.length} arena blockers (r<22)`);
    const errs: string[] = [];
    for (let x = -19; x <= 19; x += 2) {
      for (let z = -19; z <= 19; z += 2) {
        if (Math.hypot(x, z) >= ARENA_R) continue;
        if (H(x, z) !== 0) errs.push(`heightAt(${x},${z})=${H(x, z)} inside arena`);
      }
    }
    for (const b of blockers) {
      if (Math.hypot(b.x, b.z) < ARENA_R + 2) errs.push(`blocker (${b.x},${b.z}) inside arena`);
    }
    const seen = new Set<number>();
    stories.forEach((s) => {
      const r = Math.hypot(s.x, s.z);
      if (r < 22 || r > 33) errs.push(`story ${s.storyIndex} at r=${r.toFixed(1)} unreachable`);
      if (seen.has(s.storyIndex)) errs.push(`story ${s.storyIndex} duplicate index`);
      seen.add(s.storyIndex);
      for (const b of blockers) {
        if (Math.hypot(b.x - s.x, b.z - s.z) < b.r + 0.4) errs.push(`story ${s.storyIndex} inside blocker`);
      }
    });
    if (stories.length !== spots.slice(0, 3).length) errs.push(`stories=${stories.length}, want ${spots.slice(0, 3).length}`);
    if (errs.length) console.error(`[themed:${t.id}] ASSERTS FAILED\n` + errs.slice(0, 12).join('\n'));
  }

  return {
    heightAt: H,
    blockers,
    stories,
    update(t2: number, dt: number, focus: THREE.Vector3): void {
      scope.update(t2, dt, focus);
      if (!logged) {
        logged = true;
        const info = renderer.info.render;
        console.info(`[scenery:${t.id}] buildMs=${buildMs.toFixed(0)} drawCalls=${info.calls} triangles=${info.triangles}`);
      }
    },
    dispose(): void {
      scope.dispose();
      scene.fog = null;
    },
  };
}

/** Overcast skies carry more cloud; keep the theme's explicit cover otherwise. */
function hourCover(h: ThemeHour, cover?: number): number {
  if (cover !== undefined) return cover;
  return h === 'overcast' ? 0.62 : h === 'mist' ? 0.5 : 0.35;
}
