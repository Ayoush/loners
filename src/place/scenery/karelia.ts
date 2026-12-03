import * as THREE from 'three';
import { ARENA_R, WORLD_R } from '../../shared/protocol.ts';
import { fbm3 } from '../../noise.ts';
import { sstep } from './common.ts';
import type { Scenery } from '../../contract.ts';
import { KitScope } from './kit/scope.ts';
import { C, flatMesh, buildMarker, buildLake, buildHomes, buildBirches, buildPines, buildYard } from './karelia/props.ts';
import { makeLandmark } from '../../landmarks/index.ts';
import { lights } from './kit/lights.ts';
import { sky } from './kit/sky.ts';
import { ground } from './kit/ground.ts';
import { backdrop } from './kit/backdrop.ts';
import { grass } from './kit/grass.ts';
import { bush, flowers, rocks, reeds } from './kit/undergrowth.ts';
import { softShadows } from './kit/shadows.ts';

// Long soft northern summer evening: low warm sun in the west.
const SUN = new THREE.Vector3(-0.78, 0.24, 0.35).normalize();

// Clear lake east of the arena: swim, pier and boats live here.
const LAKE = { x: 33, z: 4, rx: 12, rz: 9 };
const lakeD = (x: number, z: number): number => {
  const dx = (x - LAKE.x) / LAKE.rx, dz = (z - LAKE.z) / LAKE.rz;
  return dx * dx + dz * dz;
};

/** Flat in the arena, gentle bumps out, carved lake bowl east, rim lift to the backdrop. */
export function kareliaHeight(x: number, z: number): number {
  const r = Math.hypot(x, z);
  if (r <= ARENA_R + 1) return 0;
  const m = sstep(ARENA_R + 1, 32, r);
  let h = m * 0.8 * (fbm3(x * 0.06 + 3.1, 0.7, z * 0.06, 3) * 2 - 1);
  h -= 1.9 * (1 - sstep(0.55, 1.0, lakeD(x, z))); // lake bowl
  h += sstep(48, 70, r) * 5; // rim meets the backdrop
  return h;
}

function paintKarelia(x: number, z: number): [number, number, number] {
  const n = 0.5 + 0.5 * Math.sin(x * 0.29 + z * 0.43) * Math.sin(x * 0.11 - z * 0.26 + 2);
  const d = 0.88 + n * 0.24;
  let R = 0.36 * d, G = 0.52 * d, B = 0.26 * d;
  const gold = Math.max(0, Math.sin(x * 0.09 + 1.2) * Math.sin(z * 0.1 - 0.5) - 0.45); // dry sunny patches
  R += (0.62 - R) * gold * 0.7; G += (0.55 - G) * gold * 0.7; B += (0.28 - B) * gold * 0.7;
  const shore = 1 - sstep(0.75, 1.35, lakeD(x, z)); // pale sand ring around the lake
  if (shore > 0) { R += (0.82 - R) * shore * 0.85; G += (0.72 - G) * shore * 0.85; B += (0.52 - B) * shore * 0.85; }
  return [R, G, B];
}

export function makeKarelia(scene: THREE.Scene, renderer: THREE.WebGLRenderer): Scenery {
  const t0 = performance.now();
  const scope = new KitScope(scene, 6304);
  scope.renderer = renderer;
  const blockers: { x: number; z: number; r: number }[] = [];
  const stories: { x: number; z: number; y: number; storyIndex: number }[] = [];
  const block = (x: number, z: number, r: number): void => { blockers.push({ x, z, r }); };

  lights(scope, {
    sunDir: SUN, sun: '#ffd9a8', sunIntensity: 2.1,
    sky: '#c8d8f0', ground: '#6a7a4a', hemiIntensity: 0.95,
    fog: ['#f2dfc0', 75, 330],
  });
  sky(scope, {
    top: '#6fa8dc', horizon: '#ffd9ae', sunDir: SUN, sunColor: '#ffe0b0',
    clouds: { cover: 0.3, color: '#fff3e2', speed: 0.006 },
  });
  backdrop(scope, { kind: 'hills', seed: 21, colors: ['#5a7a5a', '#7a9a8a', '#c8d4c2'], treeLine: true });
  ground(scope, {
    heightAt: kareliaHeight,
    groundColor: paintKarelia,
    seed: 9, radius: 60, arenaR: ARENA_R,
    arenaColor: [0.62, 0.55, 0.36], pathColor: [0.6, 0.54, 0.34],
  });
  const blobs = softShadows(scope);
  buildLake(scope, block, blobs);
  buildHomes(scope, block, blobs);
  buildBirches(scope, block, blobs);
  buildPines(scope, block, blobs);
  buildYard(scope, block, blobs);

  // ---- Meadow dressing: grass, wildflowers, scrub, mossy rocks, shore reeds.
  grass(scope, {
    count: 2600, seed: 31, kind: 'lawn', heightAt: kareliaHeight, spread: 46,
    colors: [['#3f7a30', '#7cc45e'], ['#4a8a35', '#8fd46a']],
    area: (x, z) => {
      const r = Math.hypot(x, z);
      if (r < ARENA_R + 1.5) return 0;
      if (lakeD(x, z) < 1.3) return 0;
      return r > 30 ? 0.9 : 0.55;
    },
  });
  flowers(scope, {
    count: 220, seed: 55, heightAt: kareliaHeight, spread: 44,
    colors: ['#f2f0e1', '#e84a5f', '#f2b83a', '#7ab5e0', '#c86ab0'],
    area: (x, z) => {
      const r = Math.hypot(x, z);
      if (r < ARENA_R + 2 || r > WORLD_R) return 0;
      if (lakeD(x, z) < 1.35) return 0;
      return 0.8;
    },
  });
  bush(scope, {
    count: 36, seed: 21, heightAt: kareliaHeight, spread: 44,
    tint: ['#3a6b35', '#5a9a4a'], size: 0.9,
    area: (x, z) => {
      const r = Math.hypot(x, z);
      if (r < ARENA_R + 2 || r > WORLD_R) return 0;
      if (lakeD(x, z) < 1.5) return 0;
      return r > 30 ? 0.85 : 0.3;
    },
  });
  rocks(scope, {
    count: 30, seed: 33, heightAt: kareliaHeight, spread: 46,
    tint: '#8a8a86', moss: true,
    area: (x, z) => {
      const r = Math.hypot(x, z);
      if (r < ARENA_R + 2) return 0;
      if (lakeD(x, z) < 1.2) return 0.9; // shore stones
      return 0.3;
    },
  });
  reeds(scope, {
    count: 12, seed: 41, heightAt: kareliaHeight, spread: 46,
    area: (x, z) => {
      const d = lakeD(x, z);
      if (Math.hypot(x, z) < ARENA_R + 1) return 0;
      return d > 0.8 && d < 1.45 ? 0.95 : 0;
    },
  });

  // ---- Kizhi: 20 m hero on a terrace near stories[0].
  const kx = 56, kz = 15;
  {
    const S = 20;
    let minH = Infinity;
    for (let ix = -1; ix <= 1; ix++) for (let iz = -1; iz <= 1; iz++) {
      minH = Math.min(minH, kareliaHeight(kx + ix * 0.5 * S, kz + iz * 0.5 * S));
    }
    const baseY = minH - 0.3;
    const g = makeLandmark('kizhi');
    g.scale.setScalar(S);
    const bb = new THREE.Box3().setFromObject(g);
    const fx = bb.max.x - bb.min.x, fz = bb.max.z - bb.min.z; // Box3 is post-scale: metres
    const skirt = flatMesh(scope, [C(new THREE.BoxGeometry(fx + 3, 2.2, fz + 3), '#8a8578')], 0.95);
    skirt.position.set(kx, baseY - 0.8, kz);
    g.position.set(kx, baseY, kz);
    g.rotation.y = Math.atan2(-kx, -kz);
    scope.add(g);
    block(kx, kz, Math.max(fx, fz) / 2 + 1.5);
  }

  // ---- 3 story markers: lake/pier, izba/samovar, swings/meadow.
  const wood: THREE.BufferGeometry[] = [];
  const markerAt: [number, number][] = [[19.5, 9], [-18.5, 17.5], [10, 26.5]];
  markerAt.forEach(([x, z], i) => {
    const m = buildMarker(scope, wood, x, z, i);
    stories.push({ x: m.x, z: m.z, y: kareliaHeight(m.x, m.z) + 1.4, storyIndex: i });
  });
  flatMesh(scope, wood);

  for (const [x, z, r] of [[-26, 10, 4.5], [-30, -13, 4], [-19, 21, 2.6], [23, 4, 3], [11, 24, 2.4]] as const) {
    blobs.add(x, z, kareliaHeight(x, z), r, 0.22);
  }

  let logged = false;
  const buildMs = performance.now() - t0;

  if (import.meta.env.DEV) {
    for (let x = -19; x <= 19; x += 2) {
      for (let z = -19; z <= 19; z += 2) {
        if (Math.hypot(x, z) >= ARENA_R) continue;
        if (kareliaHeight(x, z) !== 0) throw new Error(`[karelia] heightAt(${x},${z}) = ${kareliaHeight(x, z)}, want 0`);
      }
    }
    for (const b of blockers) {
      if (Math.hypot(b.x, b.z) < ARENA_R) throw new Error(`[karelia] blocker inside arena at ${b.x},${b.z}`);
    }
    if (stories.length !== 3) throw new Error(`[karelia] want 3 stories, have ${stories.length}`);
    const seen = new Set<number>();
    for (const s of stories) {
      const r = Math.hypot(s.x, s.z);
      if (r < ARENA_R + 1 || r > WORLD_R) throw new Error(`[karelia] story ${s.storyIndex} out of reach at ${s.x},${s.z}`);
      if (seen.has(s.storyIndex)) throw new Error(`[karelia] duplicate story ${s.storyIndex}`);
      seen.add(s.storyIndex);
      for (const b of blockers) {
        if (Math.hypot(b.x - s.x, b.z - s.z) < b.r + 0.4) throw new Error(`[karelia] story ${s.storyIndex} inside blocker`);
      }
    }
    const kr = Math.hypot(kx, kz);
    if (!(kr >= 48 && kr <= 75)) throw new Error(`[karelia] kizhi at r=${kr}, want 48..75`);
  }

  return {
    heightAt: kareliaHeight,
    blockers,
    stories,
    update(t: number, dt: number, focus: THREE.Vector3): void {
      scope.update(t, dt, focus);
      if (!logged) {
        logged = true;
        const info = renderer.info.render;
        console.info(`[scenery:karelia] buildMs=${buildMs.toFixed(0)} drawCalls=${info.calls} triangles=${info.triangles}`);
      }
    },
    dispose(): void {
      scope.dispose();
      scene.fog = null;
    },
  };
}
