import * as THREE from 'three';
import { ARENA_R, WORLD_R } from '../../shared/protocol.ts';
import { fbm3 } from '../../noise.ts';
import { sstep } from './common.ts';
import type { Scenery } from '../../contract.ts';
import { KitScope, mergeGeos } from './kit/scope.ts';
import { lights } from './kit/lights.ts';
import { sky } from './kit/sky.ts';
import { ground } from './kit/ground.ts';
import { backdrop } from './kit/backdrop.ts';
import { water } from './kit/water.ts';
import { bush } from './kit/undergrowth.ts';
import { tree } from './kit/trees.ts';
import { softShadows } from './kit/shadows.ts';
import {
  C, buildPalms, buildUmbrellas, buildKiosk, buildHills, buildHouses,
  buildCableCar, buildBoats, buildNet, buildSteps, buildCritters,
  buildPromenade,
} from './rio/props.ts';
import { makeLandmark } from '../../landmarks/index.ts';

const SUN = new THREE.Vector3(-0.45, 0.34, 0.62).normalize();

const gauss = (x: number, z: number, cx: number, cz: number, s: number): number => {
  const dx = (x - cx) / s, dz = (z - cz) / s;
  return Math.exp(-(dx * dx + dz * dz));
};

/** Beach flat, hills behind, bay dipped east. Exactly 0 inside the arena. */
function rioHeight(x: number, z: number): number {
  const r = Math.hypot(x, z);
  if (r <= ARENA_R + 1) return 0; // exactly flat in and around the arena
  let h = sstep(ARENA_R + 1, 33, r) * 0.5 * (fbm3(x * 0.08 + 3.1, 0.7, z * 0.08, 3) * 2 - 1);
  h -= 1.2 * sstep(24, 34, x); // the bay dips below the water plane
  h += 16 * gauss(x, z, -34, -52, 13); // sugarloaf
  h += 20 * gauss(x, z, 16, -58, 14); // corcovado, carries the Cristo
  h += 9 * gauss(x, z, -58, -18, 12);
  h += 8 * gauss(x, z, 58, 6, 12);
  h += 11 * gauss(x, z, 44, -40, 12);
  return h;
}

function paintSand(x: number, z: number): [number, number, number] {
  const n = 0.5 + 0.5 * Math.sin(x * 0.33 + z * 0.41) * Math.sin(x * 0.13 - z * 0.29 + 2);
  const d = 0.92 + n * 0.16;
  let R = 0.87 * d, G = 0.72 * d, B = 0.5 * d;
  const h = rioHeight(x, z);
  const jungle = sstep(2.2, 6, h); // forested slopes above the beach
  R += (0.35 - R) * jungle * 0.85; G += (0.5 - G) * jungle * 0.85; B += (0.26 - B) * jungle * 0.85;
  const rock = sstep(9, 13, h); // bare granite up high (sugarloaf)
  R += (0.62 - R) * rock * 0.8; G += (0.56 - G) * rock * 0.8; B += (0.5 - B) * rock * 0.8;
  if (x > 22) { // damp packed sand at the waterline
    const wet = sstep(28, 24, x);
    R += (0.62 - R) * wet * 0.6; G += (0.52 - G) * wet * 0.6; B += (0.38 - B) * wet * 0.6;
  }
  return [R, G, B];
}

/** Carved post + engraved board + floating paper lantern, facing the arena. */
function buildMarker(scope: KitScope, x: number, z: number, storyIndex: number, wood: THREE.BufferGeometry[]): void {
  const gy = rioHeight(x, z);
  const face = Math.atan2(-x, -z);
  const post = new THREE.CylinderGeometry(0.09, 0.13, 2.0, 8);
  post.translate(0, 1.0, 0); post.rotateY(face); post.translate(x, gy, z);
  wood.push(C(post, '#6b4423'));
  const board = new THREE.BoxGeometry(0.95, 0.5, 0.07);
  board.translate(0, 1.42, 0); board.rotateY(face); board.translate(x, gy, z);
  wood.push(C(board, '#7a4f28'));
  const paper = new THREE.Mesh(
    scope.track(new THREE.CylinderGeometry(0.17, 0.17, 0.3, 10, 1, true)),
    scope.track(new THREE.MeshStandardMaterial({
      color: '#ffd9a0', emissive: '#c46a28', emissiveIntensity: 0.9,
      transparent: true, opacity: 0.92, side: THREE.DoubleSide, roughness: 0.9,
    })),
  );
  const lx = x + Math.sin(face) * 0.62, lz = z + Math.cos(face) * 0.62;
  paper.position.set(lx, gy + 1.82, lz);
  scope.add(paper);
  const glowC = document.createElement('canvas');
  glowC.width = glowC.height = 64;
  const gg = glowC.getContext('2d')!;
  const grad = gg.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, 'rgba(255,190,120,0.4)');
  grad.addColorStop(1, 'rgba(255,190,120,0)');
  gg.fillStyle = grad; gg.fillRect(0, 0, 64, 64);
  const glow = new THREE.Sprite(scope.track(new THREE.SpriteMaterial({
    map: scope.track(new THREE.CanvasTexture(glowC)), transparent: true, depthWrite: false, opacity: 0.55,
  })));
  glow.scale.set(0.9, 0.9, 1);
  glow.position.copy(paper.position);
  scope.add(glow);
  scope.onUpdate((t) => {
    const sway = Math.sin(t * 1.1 + storyIndex * 1.7) * 0.05;
    paper.position.x = lx + sway;
    glow.position.x = lx + sway;
  });
}

export function makeRio(scene: THREE.Scene, renderer: THREE.WebGLRenderer): Scenery {
  const t0 = performance.now();
  const scope = new KitScope(scene, 7701);
  scope.renderer = renderer;
  const blockers: { x: number; z: number; r: number }[] = [];
  const stories: { x: number; z: number; y: number; storyIndex: number }[] = [];
  const block = (x: number, z: number, r: number): void => { blockers.push({ x, z, r }); };

  lights(scope, {
    sunDir: SUN, sun: '#ffe3ae', sunIntensity: 2.2,
    sky: '#cfe0f5', ground: '#9a8256', hemiIntensity: 0.9,
    fog: ['#e8dfc2', 80, 330],
  });
  sky(scope, {
    top: '#3f8fd4', horizon: '#f6e3bd', sunDir: SUN, sunColor: '#ffdf9e',
    clouds: { cover: 0.3, color: '#fff6e8', speed: 0.008 },
  });
  backdrop(scope, {
    kind: 'hills', seed: 77,
    colors: ['#4a7a45', '#7a9a72', '#c9d2c2'],
    treeLine: true,
  });
  ground(scope, {
    heightAt: rioHeight,
    groundColor: paintSand,
    seed: 9, radius: 60, arenaR: ARENA_R,
    arenaColor: [0.86, 0.7, 0.48], pathColor: [0.8, 0.64, 0.42],
  });
  water(scope, {
    kind: 'poly', points: [[26, -42], [58, -42], [58, 32], [26, 32]], y: -0.15,
  }, { sky: '#9fdcef', deep: '#2a86a3', flow: [0.3, 1], speed: 0.5 });

  const blobs = softShadows(scope);
  buildHills(scope);
  buildHouses(scope, rioHeight);
  buildPromenade(scope, rioHeight);
  buildPalms(scope, rioHeight, block, blobs);
  buildUmbrellas(scope, rioHeight, block);
  buildKiosk(scope, rioHeight, block, blobs);
  buildCableCar(scope, rioHeight, block);
  buildBoats(scope);
  buildNet(scope, rioHeight, block);
  buildSteps(scope, rioHeight, block);
  buildCritters(scope, rioHeight);
  tree(scope, 'figRubber', [
    { x: -18, z: -26, s: 1.1 }, { x: -24, z: -30, s: 0.9 },
  ].map((p) => ({ ...p, y: rioHeight(p.x, p.z) })));
  block(-18, -26, 1.0); block(-24, -30, 0.9);
  bush(scope, { // hibiscus shrubs; no grass blades on the sand (they read as litter)
    count: 44, seed: 21, heightAt: rioHeight, spread: 44,
    area: (x, z) => {
      const r = Math.hypot(x, z);
      if (r < ARENA_R + 2 || x > 20) return 0;
      return r > 30 ? 0.9 : 0.35;
    },
    tint: ['#3f8a44', '#e87fb6'], size: 0.9,
  });

  // Cristo: 20 m hero on a terrace near stories[0].
  const cx = 47.5, cz = 33.3;
  {
    const S = 20;
    let minH = Infinity;
    for (let ix = -1; ix <= 1; ix++) for (let iz = -1; iz <= 1; iz++) {
      minH = Math.min(minH, rioHeight(cx + ix * 0.5 * S, cz + iz * 0.5 * S));
    }
    const baseY = minH - 0.3;
    const g = makeLandmark('cristo');
    g.scale.setScalar(S);
    const bb = new THREE.Box3().setFromObject(g);
    const fx = bb.max.x - bb.min.x, fz = bb.max.z - bb.min.z; // Box3 is post-scale: metres
    const skirt = new THREE.Mesh(
      scope.track(new THREE.BoxGeometry(fx + 3, 2.2, fz + 3)),
      scope.track(new THREE.MeshStandardMaterial({ color: '#8a8578', roughness: 0.95 })));
    skirt.position.set(cx, baseY - 0.8, cz);
    skirt.castShadow = true; skirt.receiveShadow = true;
    scope.add(skirt);
    g.position.set(cx, baseY, cz);
    g.rotation.y = Math.atan2(-cx, -cz);
    scope.add(g);
    block(cx, cz, Math.max(fx, fz) / 2 + 1.5);
  }

  // 3 story markers: kiosk + promenade, azulejo steps, footvolley net.
  const wood: THREE.BufferGeometry[] = [];
  const markerAt: [number, number][] = [[19.7, 13.8], [-20.5, -7.5], [-6, 31]];
  markerAt.forEach(([x, z], i) => {
    buildMarker(scope, x, z, i, wood);
    stories.push({ x, z, y: rioHeight(x, z) + 1.4, storyIndex: i });
  });
  const markerMesh = new THREE.Mesh(
    scope.track(mergeGeos(wood)),
    scope.track(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 })),
  );
  markerMesh.castShadow = true; markerMesh.receiveShadow = true;
  scope.add(markerMesh);

  let logged = false;
  const buildMs = performance.now() - t0;

  if (import.meta.env.DEV) {
    for (let x = -19; x <= 19; x += 2) {
      for (let z = -19; z <= 19; z += 2) {
        if (Math.hypot(x, z) >= ARENA_R) continue;
        if (rioHeight(x, z) !== 0) throw new Error(`[rio] heightAt(${x},${z}) = ${rioHeight(x, z)}, want 0`);
      }
    }
    for (const b of blockers) {
      if (Math.hypot(b.x, b.z) < ARENA_R) throw new Error(`[rio] blocker inside arena at ${b.x},${b.z}`);
    }
    if (stories.length !== 3) throw new Error(`[rio] want 3 stories, have ${stories.length}`);
    const seen = new Set<number>();
    for (const s of stories) {
      const r = Math.hypot(s.x, s.z);
      if (r < ARENA_R + 1 || r > WORLD_R) throw new Error(`[rio] story ${s.storyIndex} out of reach at ${s.x},${s.z}`);
      if (seen.has(s.storyIndex)) throw new Error(`[rio] duplicate story ${s.storyIndex}`);
      seen.add(s.storyIndex);
      for (const b of blockers) {
        if (Math.hypot(b.x - s.x, b.z - s.z) < b.r + 0.4) throw new Error(`[rio] story ${s.storyIndex} inside blocker`);
      }
    }
  }

  return {
    heightAt: rioHeight,
    blockers,
    stories,
    update(t: number, dt: number, focus: THREE.Vector3): void {
      scope.update(t, dt, focus);
      if (!logged) {
        logged = true;
        const info = renderer.info.render;
        console.info(`[scenery:rio] buildMs=${buildMs.toFixed(0)} drawCalls=${info.calls} triangles=${info.triangles}`);
      }
    },
    dispose(): void {
      scope.dispose();
      scene.fog = null;
    },
  };
}
