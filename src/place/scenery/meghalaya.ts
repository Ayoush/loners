import * as THREE from 'three';
import { mulberry32, fbm3 } from '../../noise.ts';
import { ARENA_R, WORLD_R } from '../../shared/protocol.ts';
import { Kit, sstep, baseHeight, mistSprite } from './common.ts';
import { mergeGeos } from './kit/scope.ts';
import { KitScope } from './kit/scope.ts';
import { lights } from './kit/lights.ts';
import { sky } from './kit/sky.ts';
import { ground } from './kit/ground.ts';
import { backdrop } from './kit/backdrop.ts';
import { buildBridge } from './meghalaya/bridge.ts';
import { buildGrove } from './meghalaya/grove.ts';
import { buildWater } from './meghalaya/water.ts';
import { buildHomes } from './meghalaya/homes.ts';

export interface MegaCtx {
  scope: KitScope;
  height: (x: number, z: number) => number;
  streamZ: (x: number) => number;
  clear: (x: number, z: number) => boolean;
  block: (x: number, z: number, r: number) => void;
}

export function buildMeghalaya(kit: Kit): (x: number, z: number) => number {
  const scope = new KitScope(kit.scene, 3003);
  scope.renderer = kit.renderer;
  const rnd = mulberry32(3003);

  // Stream runs east-west across the south, in front of the spawn view (-z).
  // The root bridge crosses it at x = 0.
  const streamZ = (x: number): number => -30 + 2.2 * Math.sin(x * 0.09 + 0.6);
  const height = (x: number, z: number): number => {
    let h = baseHeight(x, z, 0.5, 13.7);
    const r = Math.hypot(x, z);
    const d = Math.abs(z - streamZ(x));
    h *= 1 - 0.75 * (1 - sstep(2, 6, d)) * sstep(20, 21, r);
    // Broad swale so the stream reads from the arena, then the channel.
    h += (-0.45 - h) * (1 - sstep(2.5, 7, d)) * sstep(20, 23, r);
    h -= 0.7 * (1 - sstep(1.1, 2.6, d));
    if (x > 9) h -= 0.4 * (1 - sstep(9.0, 11.0, x)); // cascade step downstream
    return h;
  };

  // Luminous monsoon overcast: soft key through cloud-break, strong green bounce.
  const sunDir = new THREE.Vector3(24, 38, -14);
  lights(scope, {
    sunDir, sun: '#fff3e0', sunIntensity: 1.7,
    sky: '#e4ebee', ground: '#5a7048', hemiIntensity: 1.15,
    fog: ['#dde4da', 40, 220],
  });
  sky(scope, {
    top: '#a9bdc8', horizon: '#edf0e8', sunDir, sunColor: '#fff6e6',
    clouds: { cover: 0.72, color: '#f7f9f7', speed: 0.006 },
  });
  // Layered forested ridges with mist-friendly pale far silhouettes.
  backdrop(scope, {
    kind: 'hills', seed: 31,
    colors: ['#5a7050', '#8a9a80', '#c3cfc4'],
    treeLine: true,
  });

  ground(scope, {
    heightAt: height,
    groundColor: (x, z) => {
      const n = 0.5 + 0.5 * Math.sin(x * 0.5 + z * 0.4) * Math.sin(x * 0.21 - z * 0.47 + 2);
      let R = 0.3 + n * 0.07, G = 0.4 + n * 0.09, B = 0.2 + n * 0.05;
      if (Math.abs(z - streamZ(x)) < 2.8) { R = 0.32; G = 0.28; B = 0.2; } // wet banks
      if (height(x, z) < -0.3) { R *= 0.8; G *= 0.8; B *= 0.75; } // damp channel
      return [R, G, B];
    },
    seed: 9, radius: 60, arenaR: ARENA_R,
    arenaColor: [0.4, 0.42, 0.25], pathColor: [0.44, 0.42, 0.28],
    puddles: true,
  });
  kit.ring('#5a6a3a', '#cfd4b0');

  const blockers: { x: number; z: number; r: number }[] = [];
  const stories: { x: number; z: number; y: number; storyIndex: number }[] = [];
  const block = (x: number, z: number, r: number): void => { blockers.push({ x, z, r }); };

  // Clearings the forest must leave open: houses, monoliths, shrine, game
  // stones, bridge works, story markers and the stone path.
  const pathSegs: [number, number, number, number][] = [
    [10, 10, 22.5, 18.6], [22.5, 18.6, 24, 19.6],
    [-10, -10, -19, -14.5], [-13, 3, -23.5, 5.5],
    [0, -14, 0, -23], [-3, 20, -5.5, 27.5],
  ];
  const segD = (x: number, z: number, s: [number, number, number, number]): number => {
    const dx = s[2] - s[0], dz = s[3] - s[1];
    const t = Math.min(1, Math.max(0, ((x - s[0]) * dx + (z - s[1]) * dz) / (dx * dx + dz * dz)));
    return Math.hypot(x - (s[0] + dx * t), z - (s[1] + dz * t));
  };
  const openings: [number, number, number][] = [
    [-28, 6, 5.5], [14, -33, 5.5], [30, -10, 5.5], // stilt houses
    [-24, -16, 5.5], [-6, 30, 3.5], [-13, -19.5, 3.5], // monoliths, shrine, game
    [24, 24.8, 7], [17.5, 15.5, 3.5], [-4, 28, 2.5], [-24.5, 8.5, 2.5], [9.5, -21.5, 2.5], [-11, -18, 2.5],
    [0, -24, 4.5], [0, -30, 5], [0, -36, 4.5], // bridge corridor stays open
  ];
  const clear = (x: number, z: number): boolean => {
    if (Math.hypot(x, z) < 20.6) return false;
    for (const [ox, oz, or] of openings) if (Math.hypot(x - ox, z - oz) < or) return false;
    for (const s of pathSegs) if (segD(x, z, s) < 1.0) return false;
    return true;
  };
  const ctx: MegaCtx = { scope, height, streamZ, clear, block };

  // ---- 3 waterfalls on ridge cliffs, wide and bright, mist at the base.
  const flowTex = (() => {
    const c = document.createElement('canvas');
    c.width = 64; c.height = 256;
    const g = c.getContext('2d')!;
    g.clearRect(0, 0, 64, 256);
    const r = mulberry32(9);
    for (let i = 0; i < 30; i++) {
      const x = r() * 64, w = 2 + r() * 5;
      const gr = g.createLinearGradient(0, 0, 0, 256);
      gr.addColorStop(0, 'rgba(250,252,252,0.1)');
      gr.addColorStop(0.25, `rgba(250,252,252,${0.75 + r() * 0.25})`);
      gr.addColorStop(1, 'rgba(250,252,252,0.35)');
      g.fillStyle = gr;
      g.fillRect(x, 0, w, 256);
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  scope.track(flowTex);
  const falls: [number, number, number, number][] = [ // x, z, height, width
    [-30, -64, 26, 6], [18, -68, 30, 7], [64, -28, 24, 5.5],
  ];
  {
    const rockGeos: THREE.BufferGeometry[] = [];
    const fallGeos: THREE.BufferGeometry[] = [];
    const rc = new THREE.Color('#5a584e'), mossC = new THREE.Color('#4a7040');
    for (const [fx, fz, fh, fw] of falls) {
      const away = Math.atan2(fz, fx);
      const cx = fx + Math.cos(away) * 7, cz = fz + Math.sin(away) * 7;
      const g = new THREE.SphereGeometry(1, 20, 14);
      const p = g.attributes.position as THREE.BufferAttribute;
      const rr = mulberry32(Math.floor(fx + fz));
      for (let v = 0; v < p.count; v++) {
        const nse = 1 + (fbm3(p.getX(v) * 1.6 + fx, p.getY(v) * 1.6, p.getZ(v) * 1.6 + fz, 3) - 0.5) * 0.85;
        p.setXYZ(v, p.getX(v) * nse, p.getY(v) * (p.getY(v) < 0 ? 0.2 : nse), p.getZ(v) * nse);
      }
      g.computeVertexNormals();
      const col = new Float32Array(p.count * 3);
      for (let v = 0; v < p.count; v++) {
        const mossy = Math.max(0, p.getY(v)) * 0.7 + rr() * 0.25;
        const cc = rc.clone().lerp(mossC, Math.min(1, mossy));
        col[v * 3] = cc.r; col[v * 3 + 1] = cc.g; col[v * 3 + 2] = cc.b;
      }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      g.scale(17, fh * 0.9, 9);
      g.translate(cx, 0, cz); // rooted in the ground, not floating
      rockGeos.push(g);
      const face = new THREE.PlaneGeometry(fw, fh * 0.74, 1, 4);
      face.translate(0, fh * 0.37, 0);
      face.rotateY(away + Math.PI / 2);
      const dir = new THREE.Vector3(fx - cx, 0, fz - cz).normalize();
      face.translate(fx + dir.x * 3.5, 0, fz + dir.z * 3.5);
      fallGeos.push(face);
    }
    const rocks = new THREE.Mesh(scope.track(mergeGeos(rockGeos)),
      scope.track(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 })));
    scope.add(rocks);
    const fallMesh = new THREE.Mesh(scope.track(mergeGeos(fallGeos)),
      scope.track(new THREE.MeshBasicMaterial({
        map: flowTex, transparent: true, opacity: 0.92, depthWrite: false, side: THREE.DoubleSide,
      })));
    scope.add(fallMesh);
    scope.onUpdate((t) => {
      flowTex.offset.y = (-t * 0.7) % 1;
      (fallMesh.material as THREE.MeshBasicMaterial).opacity = 0.86 + Math.sin(t * 2.4) * 0.06;
    });
  }
  // Faint rainbow over the north fall.
  {
    const c = document.createElement('canvas');
    c.width = 128; c.height = 16;
    const g = c.getContext('2d')!;
    const bands = ['#e86a5a', '#e8a04a', '#e8d84a', '#6ac86a', '#5aa8e8', '#8a6ad8'];
    bands.forEach((b, i) => { g.fillStyle = b; g.fillRect((i * 128) / 6, 0, 128 / 6 + 1, 16); });
    const t = scope.track(new THREE.CanvasTexture(c));
    t.colorSpace = THREE.SRGBColorSpace;
    const bow = new THREE.Mesh(scope.track(new THREE.TorusGeometry(7, 0.8, 8, 40, Math.PI * 0.62)),
      scope.track(new THREE.MeshBasicMaterial({
        map: t, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending,
        depthWrite: false, side: THREE.DoubleSide, fog: false,
      })));
    bow.position.set(-37, 1.5, -57);
    bow.rotation.y = 0.3;
    bow.rotation.z = Math.PI * 0.19;
    scope.add(bow);
  }

  // ---- Low mist cards drifting through the trees + fall-base mist.
  {
    const cards: { x: number; z: number; y: number; w: number; h: number; sp: number; ph: number }[] = [];
    for (let i = 0; i < 16; i++) {
      const a = rnd() * Math.PI * 2, d = 22 + rnd() * 22;
      cards.push({
        x: Math.cos(a) * d, z: Math.sin(a) * d, y: 1.5 + rnd() * 3.5,
        w: 10 + rnd() * 9, h: 3 + rnd() * 2, sp: 0.2 + rnd() * 0.4, ph: rnd() * 6.28,
      });
    }
    for (const [fx, fz] of falls) {
      const toward = Math.atan2(-fz, -fx);
      for (let i = 0; i < 4; i++) {
        cards.push({
          x: fx - Math.cos(toward) * (5 + i * 4), z: fz - Math.sin(toward) * (5 + i * 4),
          y: 2 + i * 2, w: 12 + i * 5, h: 4 + i, sp: 0.3, ph: i * 2,
        });
      }
    }
    const mistMap = scope.track(mistSprite());
    const mat = scope.track(new THREE.MeshBasicMaterial({
      map: mistMap, transparent: true, opacity: 0.32, depthWrite: false, color: '#f2f5f0',
    }));
    const inst = new THREE.InstancedMesh(scope.track(new THREE.PlaneGeometry(1, 1)), mat, cards.length);
    cards.forEach((_, i) => inst.setMatrixAt(i, new THREE.Matrix4()));
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    scope.add(inst);
    scope.track(inst);
    const m4 = new THREE.Matrix4(), vv = new THREE.Vector3(), ss = new THREE.Vector3();
    const qq = new THREE.Quaternion(), ee = new THREE.Euler();
    scope.onUpdate((t, dt, focus) => {
      const d = Math.min(dt, 0.05);
      cards.forEach((c, i) => {
        c.x += Math.sin(t * 0.07 + c.ph) * d * c.sp * 3;
        c.z += Math.cos(t * 0.05 + c.ph) * d * c.sp * 2;
        vv.set(c.x, c.y, c.z);
        ee.set(0, Math.atan2(focus.x - c.x, focus.z - c.z), 0);
        qq.setFromEuler(ee);
        ss.set(c.w, c.h, 1);
        m4.compose(vv, qq, ss);
        inst.setMatrixAt(i, m4);
      });
      inst.instanceMatrix.needsUpdate = true;
    });
  }

  buildBridge(ctx);
  buildGrove(ctx);
  buildWater(ctx);
  buildHomes(ctx, pathSegs, stories);

  kit.onUpdate((t, dt, focus) => scope.update(t, dt, focus));
  kit.blockers.push(...blockers);
  kit.stories.push(...stories);

  // ---- DEV contract asserts: open flat arena, clear reachable stories.
  if (import.meta.env.DEV) {
    for (let x = -19; x <= 19; x += 2) {
      for (let z = -19; z <= 19; z += 2) {
        if (Math.hypot(x, z) >= ARENA_R) continue;
        const h = height(x, z);
        if (h !== 0) throw new Error(`[meghalaya] heightAt(${x},${z}) = ${h}, want 0 inside ARENA_R`);
      }
    }
    for (const b of blockers) {
      if (Math.hypot(b.x, b.z) < ARENA_R) throw new Error(`[meghalaya] blocker inside arena at ${b.x},${b.z}`);
    }
    if (stories.length !== 4) throw new Error(`[meghalaya] want 4 stories, have ${stories.length}`);
    const seen = new Set<number>();
    for (const s of stories) {
      const r = Math.hypot(s.x, s.z);
      if (r < ARENA_R || r > WORLD_R) throw new Error(`[meghalaya] story ${s.storyIndex} out of reach at ${s.x},${s.z}`);
      if (seen.has(s.storyIndex)) throw new Error(`[meghalaya] duplicate story ${s.storyIndex}`);
      seen.add(s.storyIndex);
      for (const b of blockers) {
        if (Math.hypot(b.x - s.x, b.z - s.z) < b.r + 0.4) {
          throw new Error(`[meghalaya] story ${s.storyIndex} inside blocker ${b.x},${b.z}`);
        }
      }
    }
  }

  return height;
}
