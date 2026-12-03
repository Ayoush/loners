import * as THREE from 'three';
import { mulberry32 } from '../../noise.ts';
import { placeById } from '../../shared/world.ts';
import { WORLD_R, ARENA_R } from '../../shared/protocol.ts';
import { Kit, shadowed } from './common.ts';
import { KitScope } from './kit/scope.ts';
import { lights } from './kit/lights.ts';
import { sky } from './kit/sky.ts';
import { ground } from './kit/ground.ts';
import { buildFields, paintGround, flowerCount } from './punjab/fields.ts';
import type { Height } from './punjab/fields.ts';
import { punjabHeight, mat4 } from './punjab/layout.ts';
import { buildGrove } from './punjab/grove.ts';
import { buildFarm } from './punjab/farm.ts';
import { buildCreatures } from './punjab/creatures.ts';
import { buildWater } from './punjab/water.ts';
import { buildLantern } from './punjab/lantern.ts';
import { Batch, mergeStatic } from './punjab/merge.ts';

// Sun sits behind-left of the spawn view (spawn looks toward -z), so faces
// read front-lit and warm: no more near-black backlit subjects.
const SUN = new THREE.Vector3(-0.42, 0.38, 0.82).normalize();

export function buildPunjab(kit: Kit): (x: number, z: number) => number {
  const rnd = mulberry32(2002);
  const height: Height = punjabHeight;

  // Kit subsystems own lights/sky/ground/backdrop/trees/grass; the legacy Kit
  // keeps blockers, stories, rings and the hand-built meshes. Scope updates
  // and disposal ride on the Kit's own tick/dispose.
  const scope = new KitScope(kit.scene, 2002);
  scope.renderer = kit.renderer;
  kit.track({ dispose: () => scope.dispose() });
  kit.onUpdate((t, dt, focus) => scope.update(t, dt, focus));

  // Fresh winter morning: warm key from behind-left, strong cool fill, env
  // bounce so shaded sides never go near black, light haze far out.
  lights(scope, {
    sunDir: SUN, sun: '#ffe2ae', sunIntensity: 2.2,
    sky: '#cfd8f5', ground: '#8a7a55', hemiIntensity: 0.9,
    fog: ['#e8e6cf', 70, 320],
  });
  sky(scope, {
    top: '#5f9fd4', horizon: '#e9f1e2', sunDir: SUN, sunColor: '#ffe9bd',
    clouds: { cover: 0.3, color: '#fff4e2', speed: 0.008 },
  });
  ground(scope, {
    heightAt: height,
    groundColor: (x, z) => paintGround(x, z, height(x, z)),
    seed: 9, radius: 60, arenaR: ARENA_R,
    arenaColor: [0.78, 0.64, 0.46], pathColor: [0.74, 0.58, 0.4],
  });

  buildFields(kit, scope, height);
  buildGrove(kit, scope, height);
  buildFarm(kit, height);
  buildWater(kit, height);
  buildCreatures(kit, height);

  // ---- Seven pittu stones + ball (story 1).
  {
    const x = 23, z = 4, gy = height(x, z);
    const b = new Batch();
    let y = gy + 0.08;
    [0.55, 0.5, 0.45, 0.4, 0.35, 0.3, 0.25].forEach((r, i) => {
      const s = new THREE.CylinderGeometry(r, r * 1.05, 0.16, 10);
      s.rotateY(i * 0.7);
      s.translate(x + Math.sin(i * 2) * 0.05, y, z + Math.cos(i * 1.6) * 0.05);
      b.add(s);
      y += 0.17;
    });
    kit.add(shadowed(new THREE.Mesh(kit.track(b.build()), kit.std('#8a8578', 0.95))));
    const ball = new THREE.Mesh(kit.track(new THREE.SphereGeometry(0.22, 12, 10)), kit.std('#c8443a', 0.6));
    ball.position.set(x + 0.8, gy + 0.22, z + 0.4);
    ball.castShadow = true; kit.add(ball);
    kit.block(x, z, 0.7);
  }

  // ---- Lohri bonfire pit (story 3): stone ring, log teepee, ash bed.
  {
    const x = -26, z = 27, gy = height(x, z);
    const b = new Batch();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      b.add(new THREE.SphereGeometry(0.16, 8, 6),
        mat4(x + Math.cos(a) * 1.1, gy + 0.1, z + Math.sin(a) * 1.1, 0, 1));
    }
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const log = new THREE.CylinderGeometry(0.07, 0.09, 1.5, 7);
      log.translate(0, 0.75, 0);
      log.applyMatrix4(new THREE.Matrix4().makeRotationX(0.62));
      log.applyMatrix4(new THREE.Matrix4().makeRotationY(a));
      log.translate(x, gy + 0.05, z);
      b.add(log);
    }
    kit.add(shadowed(new THREE.Mesh(kit.track(b.build()), kit.std('#5a4028', 0.95))));
    const ash = new THREE.Mesh(kit.track(new THREE.CircleGeometry(0.95, 16)), kit.std('#9a958c', 1));
    ash.rotation.x = -Math.PI / 2; ash.position.set(x, gy + 0.03, z);
    ash.receiveShadow = true; kit.add(ash);
    kit.block(x, z, 1.4);
  }

  // ---- Soft morning clouds + low mist over the fields only (never the arena).
  {
    const cc = document.createElement('canvas');
    cc.width = 128; cc.height = 64;
    const g = cc.getContext('2d')!;
    const cr = mulberry32(55);
    for (let i = 0; i < 22; i++) {
      const x = 20 + cr() * 88, y = 22 + cr() * 22, r = 8 + cr() * 14;
      const gr = g.createRadialGradient(x, y, 1, x, y, r);
      gr.addColorStop(0, 'rgba(255,255,255,0.75)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr;
      g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    }
    const ctex = kit.track(new THREE.CanvasTexture(cc));
    ctex.colorSpace = THREE.SRGBColorSpace;
    for (let i = 0; i < 6; i++) {
      const s = new THREE.Sprite(kit.track(new THREE.SpriteMaterial({
        map: ctex, transparent: true, depthWrite: false, opacity: 0.55 + rnd() * 0.2,
      })));
      const a = rnd() * Math.PI * 2, d = 120 + rnd() * 140;
      s.position.set(Math.cos(a) * d, 42 + rnd() * 30, Math.sin(a) * d);
      s.scale.set(50 + rnd() * 40, 14 + rnd() * 8, 1);
      kit.add(s);
    }
    const mc = document.createElement('canvas');
    mc.width = mc.height = 128;
    const mg = mc.getContext('2d')!;
    const mgr = mg.createRadialGradient(64, 64, 4, 64, 64, 62);
    mgr.addColorStop(0, 'rgba(240,244,230,0.4)');
    mgr.addColorStop(1, 'rgba(240,244,230,0)');
    mg.fillStyle = mgr; mg.fillRect(0, 0, 128, 128);
    const mtex = kit.track(new THREE.CanvasTexture(mc));
    for (let i = 0; i < 6; i++) {
      const s = new THREE.Sprite(kit.track(new THREE.SpriteMaterial({
        map: mtex, transparent: true, depthWrite: false, opacity: 0.18,
      })));
      const a = (i / 6) * Math.PI * 2 + rnd() * 0.4;
      const d = 30 + rnd() * 30;
      const mx = Math.cos(a) * d, mz = Math.sin(a) * d;
      s.position.set(mx, height(mx, mz) + 0.6 + rnd() * 0.5, mz);
      s.scale.set(13 + rnd() * 8, 2.6 + rnd() * 1.4, 1);
      kit.add(s);
    }
  }

  // ---- Story lanterns beside what each story is about.
  const stories = placeById('punjab')!.stories;
  buildLantern(kit, 31, 9, 0, stories[0]!.title, height); // langar kitchen
  buildLantern(kit, 24.6, 5.6, 1, stories[1]!.title, height); // pittu stones
  buildLantern(kit, 25.8, -11.5, 2, stories[2]!.title, height); // slate
  buildLantern(kit, -24.2, 25.3, 3, stories[3]!.title, height); // bonfire

  mergeStatic(kit);

  // ---- DEV asserts: flat arena, clear arena, reachable stories, 40k blooms.
  {
    const errs: string[] = [];
    for (let x = -19; x <= 19; x += 2) {
      for (let z = -19; z <= 19; z += 2) {
        if (Math.hypot(x, z) >= ARENA_R) continue;
        if (height(x, z) !== 0) errs.push(`heightAt(${x},${z})=${height(x, z)} inside arena`);
      }
    }
    for (const bl of kit.blockers) {
      if (Math.hypot(bl.x, bl.z) < ARENA_R) errs.push(`blocker (${bl.x},${bl.z}) inside arena`);
    }
    const seen = new Set<number>();
    kit.stories.forEach((s, i) => {
      const r = Math.hypot(s.x, s.z);
      if (r < ARENA_R + 1.5 || r > WORLD_R - 2) errs.push(`story ${i} at r=${r.toFixed(1)} unreachable`);
      // Markers hover at lantern-board height (~1.4 m) by design, not on the soil.
      if (Math.abs(s.y - height(s.x, s.z)) > 1.6) errs.push(`story ${i} floats`);
      if (seen.has(s.storyIndex)) errs.push(`story ${i} duplicate index`);
      seen.add(s.storyIndex);
    });
    if (kit.stories.length !== 4) errs.push(`stories=${kit.stories.length}, want 4`);
    if (flowerCount() < 15000) errs.push(`flowers=${flowerCount()}, want 15000+`);
    if (errs.length) console.error('[punjab] ASSERTS FAILED\n' + errs.slice(0, 12).join('\n'));
    else console.info(`[punjab] asserts ok: flowers=${flowerCount()} blockers=${kit.blockers.length}`);
  }

  return height;
}
