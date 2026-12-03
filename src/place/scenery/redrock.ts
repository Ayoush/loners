import * as THREE from 'three';
import { ARENA_R, WORLD_R } from '../../shared/protocol.ts';
import type { Scenery } from '../../contract.ts';
import { KitScope, mergeGeos } from './kit/scope.ts';
import { lights } from './kit/lights.ts';
import { sky } from './kit/sky.ts';
import { ground } from './kit/ground.ts';
import { backdrop } from './kit/backdrop.ts';
import { water } from './kit/water.ts';
import { bush, flowers, rocks, reeds } from './kit/undergrowth.ts';
import { grass } from './kit/grass.ts';
import { tree } from './kit/trees.ts';
import { softShadows } from './kit/shadows.ts';
import { SUN, creekPts, creekDist, redHeight, paintGround, C } from './redrock/land.ts';
import { buildRocks, buildRanch, buildTown, buildLandmark } from './redrock/props.ts';

const H = redHeight;

/** Carved post + engraved board + floating paper lantern, facing the arena. */
function buildMarker(scope: KitScope, x: number, z: number, storyIndex: number, wood: THREE.BufferGeometry[]): void {
  const gy = H(x, z);
  const face = Math.atan2(-x, -z);
  const post = new THREE.CylinderGeometry(0.09, 0.13, 2.0, 8);
  post.translate(0, 1.0, 0); post.rotateY(face); post.translate(x, gy, z);
  wood.push(C(post, '#6b4423'));
  const board = new THREE.BoxGeometry(0.95, 0.5, 0.07);
  board.translate(0, 1.42, 0); board.rotateY(face); board.translate(x, gy, z);
  wood.push(C(board, '#7a4f28'));
  const lampMat = scope.track(new THREE.MeshStandardMaterial({
    color: '#ffd9a0', emissive: '#c46a28', emissiveIntensity: 0.9,
    transparent: true, opacity: 0.92, side: THREE.DoubleSide, roughness: 0.9,
  }));
  const paper = new THREE.Mesh(scope.track(new THREE.CylinderGeometry(0.17, 0.17, 0.3, 10, 1, true)), lampMat);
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
    paper.position.y = gy + 1.82 + Math.sin(t * 1.3 + storyIndex * 2) * 0.06;
    glow.position.copy(paper.position);
  });
}

export function makeRedrock(scene: THREE.Scene, renderer: THREE.WebGLRenderer): Scenery {
  const t0 = performance.now();
  const scope = new KitScope(scene, 4201);
  scope.renderer = renderer;
  const blockers: { x: number; z: number; r: number }[] = [];
  const stories: { x: number; z: number; y: number; storyIndex: number }[] = [];
  const block = (x: number, z: number, r: number): void => { blockers.push({ x, z, r }); };
  const clay: THREE.BufferGeometry[] = [];
  const ctx = { scope, block, blobs: softShadows(scope), clay };

  lights(scope, {
    sunDir: SUN, sun: '#ffe3ae', sunIntensity: 2.2,
    sky: '#cfe0f5', ground: '#9a6a4a', hemiIntensity: 0.9,
    fog: ['#ecd9bd', 80, 330],
  });
  sky(scope, {
    top: '#3a8ad4', horizon: '#f6e3bd', sunDir: SUN, sunColor: '#ffdf9e',
    clouds: { cover: 0.34, color: '#fff8ec', speed: 0.008 },
  });
  backdrop(scope, {
    kind: 'hills', seed: 42,
    colors: ['#a34f30', '#c97a4a', '#e8bd8a'],
  });
  ground(scope, {
    heightAt: H,
    groundColor: paintGround,
    seed: 9, radius: 60, arenaR: ARENA_R,
    arenaColor: [0.8, 0.58, 0.38], pathColor: [0.76, 0.52, 0.33],
  });
  water(scope, {
    kind: 'ribbon', points: creekPts.map(([x, z]) => [x, z] as [number, number]), width: 2.2, y: -0.18,
  }, { sky: '#9fdcef', deep: '#2a86a3', flow: [0.2, 1], speed: 0.5 });

  buildRocks(ctx);
  buildRanch(ctx);
  buildTown(ctx);
  buildLandmark(ctx);

  // ---- All clay props merge into one draw.
  {
    const mesh = new THREE.Mesh(
      scope.track(mergeGeos(clay)),
      scope.track(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0 })),
    );
    mesh.castShadow = true; mesh.receiveShadow = true;
    scope.add(mesh);
  }

  // ---- Cottonwoods along the creek, junipers, sagebrush, dry grass, flowers.
  tree(scope, 'eucalyptus', [
    { x: -28, z: -30, s: 1.3 }, { x: -33, z: -14, s: 1.1 }, { x: -36, z: 2, s: 1.4 },
    { x: -32, z: 16, s: 1.2 }, { x: -28, z: 30, s: 1.0 }, { x: -35, z: -34, s: 0.9 },
  ].map((p) => ({ ...p, y: H(p.x, p.z) })));
  block(-28, -30, 1.0); block(-33, -14, 0.9); block(-36, 2, 1.0);
  block(-32, 16, 0.9); block(-28, 30, 0.8); block(-35, -34, 0.8);
  tree(scope, 'khejri', [
    { x: 16, z: -30, s: 1.2 }, { x: -8, z: -24, s: 1.0 }, { x: 38, z: 2, s: 1.3 },
    { x: -14, z: 18, s: 1.1 }, { x: 6, z: 40, s: 0.9 },
  ].map((p) => ({ ...p, y: H(p.x, p.z) })));
  block(16, -30, 0.9); block(-8, -24, 0.8); block(38, 2, 1.0);
  block(-14, 18, 0.8); block(6, 40, 0.7);
  bush(scope, {
    count: 80, seed: 5, heightAt: H, spread: 44,
    area: (x, z) => {
      const r = Math.hypot(x, z);
      if (r < ARENA_R + 2 || creekDist(x, z) < 3) return 0;
      return r > 30 ? 0.9 : 0.4;
    },
    tint: ['#6a7a5a', '#9aa27a'], size: 0.8,
  });
  rocks(scope, {
    count: 60, seed: 6, heightAt: H, spread: 44,
    area: (x, z) => (Math.hypot(x, z) > ARENA_R + 1.5 ? 0.7 : 0),
    tint: '#a34a2c',
  });
  grass(scope, {
    count: 1200, seed: 8, kind: 'dry', heightAt: H, spread: 46,
    area: (x, z) => {
      const r = Math.hypot(x, z);
      if (r < ARENA_R + 1 || creekDist(x, z) < 1.6) return 0;
      return 0.55;
    },
    colors: [['#b0925a', '#e8d29a']],
  });
  flowers(scope, {
    count: 130, seed: 9, heightAt: H, spread: 44,
    area: (x, z) => {
      if (Math.hypot(x, z) < ARENA_R + 2) return 0;
      if (creekDist(x, z) < 7) return 0.9;
      if (Math.hypot(x - 20, z - 7) < 7) return 0.8;
      return 0.12;
    },
    colors: ['#e8b53a', '#f2f2e8', '#c85f1e'],
  });
  reeds(scope, {
    count: 8, seed: 10, heightAt: H, spread: 46,
    area: (x, z) => (creekDist(x, z) < 2.4 && Math.hypot(x, z) > ARENA_R + 1 ? 0.9 : 0),
    tint: ['#3a7a3a', '#7cbf5a'],
  });

  // ---- Puffy billboard clouds in the big blue sky.
  {
    const cc = document.createElement('canvas');
    cc.width = 128; cc.height = 64;
    const g2 = cc.getContext('2d')!;
    const cr = scope.rng(55);
    for (let i = 0; i < 22; i++) {
      const x = 20 + cr() * 88, y = 22 + cr() * 22, r = 8 + cr() * 14;
      const gr = g2.createRadialGradient(x, y, 1, x, y, r);
      gr.addColorStop(0, 'rgba(255,255,255,0.8)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      g2.fillStyle = gr;
      g2.beginPath(); g2.arc(x, y, r, 0, Math.PI * 2); g2.fill();
    }
    const ctex = scope.track(new THREE.CanvasTexture(cc));
    ctex.colorSpace = THREE.SRGBColorSpace;
    const rnd = scope.rng(56);
    for (let i = 0; i < 5; i++) {
      const s = new THREE.Sprite(scope.track(new THREE.SpriteMaterial({
        map: ctex, transparent: true, depthWrite: false, opacity: 0.6 + rnd() * 0.2,
      })));
      const a = rnd() * Math.PI * 2, d = 120 + rnd() * 140;
      s.position.set(Math.cos(a) * d, 46 + rnd() * 30, Math.sin(a) * d);
      s.scale.set(52 + rnd() * 40, 15 + rnd() * 8, 1);
      scope.add(s);
    }
  }

  // ---- Arena edge: a clear ring of red pebbles (outside the play area).
  {
    const rnd = scope.rng(515);
    const pm: THREE.Matrix4[] = [];
    const pc: THREE.Color[] = [];
    const cA = new THREE.Color('#8a4a30'), cB = new THREE.Color('#c97a4a');
    for (let i = 0; i < 96; i++) {
      const a = (i / 96) * Math.PI * 2 + rnd() * 0.05;
      const r = ARENA_R + 0.6 + (rnd() - 0.5) * 0.7;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      pm.push(new THREE.Matrix4().compose(
        new THREE.Vector3(x, 0.02, z),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd() * 3, rnd() * 6, rnd() * 3)),
        new THREE.Vector3(0.7 + rnd() * 0.8, 0.5 + rnd() * 0.5, 0.7 + rnd() * 0.8)));
      pc.push(cA.clone().lerp(cB, rnd()));
    }
    const stoneGeo = new THREE.DodecahedronGeometry(0.14, 0);
    scope.track(stoneGeo);
    const stoneMat = scope.track(new THREE.MeshStandardMaterial({ color: '#9a5a3a', roughness: 0.95 }));
    const inst = new THREE.InstancedMesh(stoneGeo, stoneMat, pm.length);
    pm.forEach((m, i) => { inst.setMatrixAt(i, m); inst.setColorAt(i, pc[i]!); });
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    inst.receiveShadow = true;
    scope.add(inst);
  }

  // ---- 3 story markers: barn, arch, campfire.
  const wood: THREE.BufferGeometry[] = [];
  const markerAt: [number, number][] = [[26, 18.5], [-16.5, -34.5], [-6.5, 29]];
  markerAt.forEach(([x, z], i) => {
    buildMarker(scope, x, z, i, wood);
    stories.push({ x, z, y: H(x, z) + 1.4, storyIndex: i });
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
        if (redHeight(x, z) !== 0) throw new Error(`[redrock] heightAt(${x},${z}) = ${redHeight(x, z)}, want 0`);
      }
    }
    for (const b of blockers) {
      if (Math.hypot(b.x, b.z) < ARENA_R) throw new Error(`[redrock] blocker inside arena at ${b.x},${b.z}`);
    }
    if (stories.length !== 3) throw new Error(`[redrock] want 3 stories, have ${stories.length}`);
    const seen = new Set<number>();
    for (const s of stories) {
      const r = Math.hypot(s.x, s.z);
      if (r < ARENA_R + 1 || r > WORLD_R) throw new Error(`[redrock] story ${s.storyIndex} out of reach at ${s.x},${s.z}`);
      if (seen.has(s.storyIndex)) throw new Error(`[redrock] duplicate story ${s.storyIndex}`);
      seen.add(s.storyIndex);
      for (const b of blockers) {
        if (Math.hypot(b.x - s.x, b.z - s.z) < b.r + 0.4) throw new Error(`[redrock] story ${s.storyIndex} inside blocker`);
      }
    }
  }

  return {
    heightAt: redHeight,
    blockers,
    stories,
    update(t: number, dt: number, focus: THREE.Vector3): void {
      scope.update(t, dt, focus);
      if (!logged) {
        logged = true;
        const info = renderer.info.render;
        console.info(`[scenery:redrock] buildMs=${buildMs.toFixed(0)} drawCalls=${info.calls} triangles=${info.triangles}`);
      }
    },
    dispose(): void {
      scope.dispose();
    },
  };
}
