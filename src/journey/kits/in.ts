// India country kit: jungle road land plus one big scene per film chapter.
import * as THREE from 'three';
import type { CountryKit, SceneCtx, StagedScene } from '../kit-types.ts';
import { bakeInto, clay, part, shot, troupe, greets, staged } from './in-util.ts';
import { scenesA } from './in-scenes-a.ts';
import { scenesB } from './in-scenes-b.ts';
import { diyaRow, marigoldArch, flagPole } from './in-props.ts';

function scatter(rng: () => number, n: number, x0: number, x1: number, z0: number, z1: number): { x: number; z: number; s: number; r: number }[] {
  const out = [];
  for (let i = 0; i < n; i++) {
    const side = rng() < 0.5 ? -1 : 1;
    const z = side * (z0 + rng() * (z1 - z0));
    out.push({ x: x0 + rng() * (x1 - x0), z, s: 0.7 + rng() * 0.8, r: rng() * Math.PI * 2 });
  }
  return out;
}

function instanced(
  root: THREE.Group, geo: THREE.BufferGeometry, color: string,
  spots: { x: number; z: number; s: number; r: number }[], y: (x: number, z: number) => number,
  dy = 0, tint?: [string, string],
): void {
  const mesh = new THREE.InstancedMesh(geo, clay('#ffffff'), spots.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const c0 = new THREE.Color(tint ? tint[0] : color), c1 = new THREE.Color(tint ? tint[1] : color);
  const c = new THREE.Color();
  spots.forEach((sp, i) => {
    e.set(0, sp.r, 0); q.setFromEuler(e);
    m.compose(new THREE.Vector3(sp.x, y(sp.x, sp.z) + dy * sp.s, sp.z),
      q, new THREE.Vector3(sp.s, sp.s, sp.s));
    mesh.setMatrixAt(i, m);
    mesh.setColorAt(i, c.copy(c0).lerp(c1, (i * 0.618) % 1));
  });
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.castShadow = true;
  root.add(mesh);
}

function flora(
  root: THREE.Group, x0: number, x1: number,
  rng: () => number, heightAt: (x: number, z: number) => number,
): void {
  const y = (x: number, z: number) => heightAt(x, z);
  // Canopy trees: trunks + broad crowns, near/mid/far bands.
  const trees = scatter(rng, 16, x0, x1, 5, 30);
  instanced(root, new THREE.CylinderGeometry(0.22, 0.34, 3.6, 7), '#6b4a30', trees, y, 1.8);
  const crowns = trees.map((t) => ({ ...t, s: t.s * 2.6 }));
  instanced(root, new THREE.IcosahedronGeometry(1.4, 1), '#2f7a35',
    crowns, (x, z) => y(x, z) + 3.4, 0, ['#2f6e35', '#5da24e']);
  const far = scatter(rng, 14, x0, x1, 30, 60);
  instanced(root, new THREE.IcosahedronGeometry(2.2, 1), '#2c6b30',
    far, (x, z) => y(x, z) + 2.5, 0, ['#245a28', '#4a8a3f']);
  // Bamboo fence: dense thin poles close to the road, leafy tops.
  const bamboo = scatter(rng, 90, x0, x1, 5, 11);
  instanced(root, new THREE.CylinderGeometry(0.05, 0.07, 4.6, 5), '#7aa04e', bamboo, y, 2.3, ['#5a8a3f', '#8fbf5a']);
  instanced(root, new THREE.IcosahedronGeometry(0.7, 0), '#3f7a3a',
    bamboo.filter((_, i) => i % 3 === 0), (x, z) => y(x, z) + 4.3, 0, ['#2f6e35', '#6aaa4f']);
  // Betel palms: tall trunks with a puffball crown.
  const palms = scatter(rng, 16, x0, x1, 7, 26);
  instanced(root, new THREE.CylinderGeometry(0.12, 0.18, 7.5, 6), '#7a6a52', palms, y, 3.75);
  instanced(root, new THREE.IcosahedronGeometry(1.1, 1), '#3a7a3a',
    palms.map((t) => ({ ...t, s: t.s * 1.4 })), (x, z) => y(x, z) + 7.4, 0, ['#2f6e35', '#6aaa4f']);
  // Ferns, marigold bushes, grass: the thick jungle floor.
  instanced(root, new THREE.ConeGeometry(0.5, 1.1, 6), '#3a7a3f',
    scatter(rng, 90, x0, x1, 4, 24), y, 0.5, ['#2f7a35', '#6cab55']);
  instanced(root, new THREE.SphereGeometry(0.4, 8, 6), '#e8642e',
    scatter(rng, 46, x0, x1, 4, 18), y, 0.25, ['#f2a33a', '#c22f4a']);
  const blade = new THREE.PlaneGeometry(0.5, 0.6);
  blade.translate(0, 0.3, 0);
  const cross = blade.clone().rotateY(Math.PI / 2);
  const bladePos = blade.attributes.position.array as Float32Array;
  const crossPos = cross.attributes.position.array as Float32Array;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([...bladePos, ...crossPos]), 3));
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 0, 1, 1, 0, 1, 1, 0, 1]), 2));
  g.computeVertexNormals();
  blade.dispose(); cross.dispose();
  instanced(root, g, '#3d7a3a', scatter(rng, 220, x0, x1, 3.5, 40), y, 0, ['#2f6b33', '#7cc243']);
}

function horizon(root: THREE.Group): void {
  // Kanchenjunga massif far to the north: grey rock with snow caps.
  const peaks: [number, number, number, number][] = [
    [-120, -260, 90, 70], [-30, -290, 120, 95], [80, -250, 75, 55], [170, -280, 95, 70],
  ];
  for (const [x, z, h, w] of peaks) {
    const rock = part(new THREE.ConeGeometry(w / 2, h, 5), '#6a6f7d', x, h / 2 - 4, z);
    rock.castShadow = false;
    root.add(rock);
    const cap = part(new THREE.ConeGeometry(w / 4.2, h / 2.6, 5), '#f7f7f2', x, h - h / 5.2 - 4, z);
    cap.castShadow = false;
    root.add(cap);
  }
  // Western Ghats ridge, low and green, opposite side.
  const ridge = part(new THREE.CylinderGeometry(60, 80, 26, 3, 1), '#2c5a3c', 40, 4, 260);
  ridge.castShadow = false;
  ridge.rotation.y = 0.5;
  root.add(ridge);
}

// The border post: tricolour booth, friendly officer, the stamp moment.
function border(ctx: SceneCtx): StagedScene {
  const rigs = troupe(ctx, 3, 4.5);
  const officer = rigs[0];
  officer.root.position.set(2.5, 0, -2);
  officer.root.rotation.y = Math.PI;
  // Booth in flag colours, baked to one mesh per colour.
  const BS: THREE.Mesh[] = [];
  for (const [geo, col, x, y, z] of [
    [new THREE.BoxGeometry(3, 2.4, 2.4), '#f3e6cf', -3, 1.2, -4],
    [new THREE.BoxGeometry(3.8, 0.3, 3), '#138808', -3, 2.6, -4],
    [new THREE.BoxGeometry(3.05, 0.5, 2.45), '#ff9933', -3, 2.1, -4],
    [new THREE.BoxGeometry(1.6, 0.8, 0.9), '#7a4a28', 2.5, 0.4, -0.5],
    [new THREE.CylinderGeometry(0.35, 0.4, 0.1, 12), '#c22f4a', 2.5, 0.85, -0.5],
  ] as const) {
    const m = part(geo, col, x, y, z);
    m.updateMatrix(); BS.push(m);
  }
  const boothG = new THREE.Group();
  bakeInto(boothG, BS);
  ctx.root.add(boothG);
  const passport = part(new THREE.BoxGeometry(0.4, 0.06, 0.55), '#23395d', 2.5, 3.2, 2.5);
  ctx.root.add(passport);
  const stamp = part(new THREE.CylinderGeometry(0.18, 0.22, 0.35, 10), '#8a2a20', 2.5, 2.6, -0.5);
  ctx.root.add(stamp);
  const burst = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.09, 8, 20),
    new THREE.MeshStandardMaterial({ color: '#c22f4a', transparent: true, opacity: 0, roughness: 0.8 }));
  burst.position.set(2.5, 0.95, -0.5);
  burst.rotation.x = -Math.PI / 2;
  ctx.root.add(burst);
  const flag = flagPole(4.5); flag.g.position.set(-5.5, 0, -3); ctx.root.add(flag.g);
  const arch = marigoldArch(6, 3.6); arch.g.position.set(0, 0, 4); ctx.root.add(arch.g);
  const lamps = diyaRow(5, 1.0); lamps.g.position.set(-1.5, 0, 1.5); ctx.root.add(lamps.g);
  let stamped = false;
  return staged(ctx, 22,
    [
      shot(0, 7, [-7, 3, 10], [0, 1.5, -2], [-4, 2.2, 7], [1, 1.5, -2]),
      shot(7, 13, [4.6, 2.4, 2.0], [2.5, 0.9, -0.5], [3.4, 1.8, 1.0], [2.5, 0.9, -0.5], 38),
      shot(13, 22, [0, 4, 10], [0, 1.2, -2], [-6, 3, 8], [0, 1.2, -2]),
    ],
    () => {
      officer.playEmote('wave');
      try { ctx.sound('join'); } catch { /* decorative */ }
    },
    (t, dt) => {
      // The passport flies up, the stamp lands with a burst, the officer bows.
      const fly = THREE.MathUtils.clamp((t - 2) / 3, 0, 1);
      passport.position.set(2.5, 3.2 - fly * 2.25, 2.5 - fly * 3);
      passport.rotation.y = fly * 2;
      const hit = THREE.MathUtils.clamp((t - 7) / 0.7, 0, 1);
      stamp.position.y = 2.6 - hit * 1.55 + (hit >= 1 ? Math.max(0, 1 - (t - 7.7) / 0.6) * 1.55 : 0);
      if (t > 7.7 && !stamped) {
        stamped = true;
        try { ctx.sound('stamp'); } catch { /* decorative */ }
        greets(ctx, officer);
        officer.playEmote('namaste');
        rigs[1].playEmote('cheer'); rigs[2].playEmote('cheer');
      }
      const bm = burst.material as THREE.MeshStandardMaterial;
      if (stamped) {
        const k = Math.min(1, (t - 7.7) / 1.2);
        burst.scale.setScalar(1 + k * 3);
        bm.opacity = 0.9 * (1 - k);
      }
      flag.update(t, dt); lamps.update(t, dt);
      rigs.forEach((r) => r.update(t, dt, 0));
    });
}

export const kit: CountryKit = {
  iso: 'IN',
  land: {
    sky: { top: '#3f8fd2', horizon: '#f7cf9c', sun: '#ffd9a0', hour: 'golden' },
    ground: ['#3f7a3a', '#2c5a2e'],
    road: '#a06844',
    flora,
    horizon,
  },
  scenes: { ...scenesA, ...scenesB },
  border,
};
