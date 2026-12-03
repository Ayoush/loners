// Israel kit scenes E (diversity: Haifa terraces + two kitchens).
import * as THREE from 'three';
import type { CharacterRig } from '../../contract.ts';
import type { SceneCtx, StagedScene } from '../kit-types.ts';
import {
  COATS, M4, SKIN, cast, craneShot, groundDisc,
  idleCrowd, lowShot, orbitShot, pushShot, bakeStatic, trackShot, type Part,
} from './il-clay.ts';
import { makeChicken, makeStork } from './il-animals.ts';
import { bag, kidLook, release, type Bag } from './il-scenes-a.ts';

const cache = new Map<string, THREE.BufferGeometry>();

function finish(b: Bag, ctx: SceneCtx, extra: THREE.Object3D[], mats: THREE.Material[]): () => void {
  return () => {
    for (const o of extra) ctx.root.remove(o);
    for (const m of mats) m.dispose();
    release(ctx, b);
  };
};

// ---------- diversity 1: nineteen terraces ----------

export function haifaTerraces(ctx: SceneCtx): StagedScene {
  const b = bag();
  const R = ctx.radius;
  groundDisc(ctx.root, R, '#6f9a52', b.geos);

  // Stepped garden terraces climbing back, golden dome above, cypress rows.
  const parts: import('./il-clay.ts').Part[] = [];
  for (let i = 0; i < 4; i++) {
    parts.push({ g: new THREE.BoxGeometry(16, 0.8, 1.6), c: '#b09a78', m: M4(0, 0.4 + i * 0.9, -3 - i * 2.2) });
    parts.push({ g: new THREE.BoxGeometry(16, 0.5, 1.2), c: '#4d7a44', m: M4(0, 0.95 + i * 0.9, -3 - i * 2.2) });
    for (let f = 0; f < 8; f++) {
      parts.push({
        g: new THREE.IcosahedronGeometry(0.14, 0),
        c: f % 2 ? '#e86a8a' : '#f2e3ef',
        m: M4(-7 + f * 1.9 + (i % 2) * 0.8, 1.25 + i * 0.9, -3 - i * 2.2),
      });
    }
  }
  parts.push({ g: new THREE.CylinderGeometry(1.6, 1.8, 1.6, 12), c: '#efe6d2', m: M4(0, 4.6, -11) });
  parts.push({ g: new THREE.SphereGeometry(1.5, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), c: '#d8a83e', m: M4(0, 5.4, -11) });
  parts.push({ g: new THREE.SphereGeometry(0.18, 8, 6), c: '#d8a83e', m: M4(0, 7.1, -11) });
  for (let i = 0; i < 6; i++) {
    const x = -9 + i * 3.6;
    parts.push({ g: new THREE.ConeGeometry(0.5, 2.6, 8), c: '#2e5a34', m: M4(x, 1.6, -1.5 - (i % 3)) });
  }
  bakeStatic(ctx.root, parts, b.geos, { key: 'il-terrace', cache });

  b.rigs.push(...cast(ctx, [
    { look: { base: 'fisher', coat: COATS.leaf, hat: 'none', skin: SKIN.a }, x: -3, z: -1.8, ry: 0.25 },
    { look: { base: 'sailor', coat: COATS.olive, hat: 'none', skin: SKIN.d }, x: 3.2, z: -1.8, ry: -0.2 },
    { look: { base: 'grandma', coat: COATS.plum, hat: '#f3e6cf', skin: SKIN.b }, x: -0.5, z: 3.8, ry: 0 },
    { look: { base: 'fisher', coat: COATS.marigold, hat: 'none', skin: SKIN.c }, x: 1, z: 4.1, ry: 0 },
  ]));
  const dove = makeStork({ flying: true, scale: 0.45, coat: '#f7f7f2', beak: 'short', darkWings: false });
  const chick = makeChicken(); chick.g.position.set(-5.5, 0, 1.5);
  b.crits.push(dove, chick);
  ctx.root.add(dove.g);
  ctx.root.add(chick.g);

  let gleam = false;
  const duration = 20;
  return {
    duration,
    shots: [
      craneShot(0, 7, 0, -6, 10, 2.4, 17, 8),
      pushShot(7, 12, 0, -4, 1.5, 13, 6, 0.3),
      orbitShot(12, 16, 0, -1, 9, 0.3, 1.2, 2.2),
      lowShot(16, 20, -5, 1.5, 0, -6),
    ],
    start() {
      ctx.say(b.rigs[2]!, 'שלום', 3);
      ctx.sound('join');
    },
    update(t: number, dt: number) {
      idleCrowd(b.rigs, t, dt, 31);
      dove.tick(t, dt);
      const a = t * 0.5;
      dove.g.position.set(Math.cos(a) * 6, 7.5 + Math.sin(t * 0.8) * 0.5, -6 + Math.sin(a) * 4);
      dove.g.rotation.y = -a;
      // Gardeners shear in rhythm, faster after the highlight gasp.
      const shear = gleam ? 4.5 : 2.2;
      b.rigs[0]!.root.rotation.y = 0.25 + Math.sin(t * shear) * 0.3;
      b.rigs[1]!.root.rotation.y = -0.2 + Math.sin(t * shear + 1) * 0.3;
      if (t > 8 && !gleam) {
        gleam = true;
        ctx.say(b.rigs[3]!, '!וואו', 2.5);
        ctx.sound('win');
      }
    },
    dispose() { release(ctx, b); },
  };
}

// ---------- diversity 2: one building, two kitchens ----------

export function twoKitchens(ctx: SceneCtx): StagedScene {
  const b = bag();
  const R = ctx.radius;
  groundDisc(ctx.root, R, '#d9c48f', b.geos);

  const parts: import('./il-clay.ts').Part[] = [];
  for (const sx of [-3.2, 3.2]) {
    parts.push({ g: new THREE.BoxGeometry(3.6, 0.25, 1.6), c: '#8a5a34', m: M4(sx, 0.85, -3) });
    for (const [lx, lz] of [[-1.5, -0.6], [1.5, -0.6], [-1.5, 0.6], [1.5, 0.6]]) {
      parts.push({ g: new THREE.BoxGeometry(0.25, 0.85, 0.25), c: '#6b4a30', m: M4(sx + lx, 0.42, -3 + lz) });
    }
    parts.push({ g: new THREE.BoxGeometry(3.6, 0.25, 1.6), c: '#7a4a28', m: M4(sx, 0.45, -0.5) });
  }
  // Pickle jars and couscous pots.
  for (let i = 0; i < 5; i++) {
    parts.push({
      g: new THREE.CylinderGeometry(0.28, 0.24, 0.55, 9),
      c: ['#c98a2e', '#7a9a3a', '#b85a2e', '#d8b84a', '#8a5a2e'][i]!,
      m: M4(-4.4 + i * 0.65, 1.25, -3.2),
    });
  }
  parts.push({ g: new THREE.CylinderGeometry(0.55, 0.45, 0.5, 10), c: '#4a4a52', m: M4(3.2, 1.2, -3) });
  parts.push({ g: new THREE.ConeGeometry(0.5, 0.4, 10), c: '#e8c87a', m: M4(3.2, 1.6, -3) });
  bakeStatic(ctx.root, parts, b.geos, { key: 'il-kitchens', cache });

  // Steam ribbons over the hot pot.
  const steamGeo = new THREE.PlaneGeometry(0.5, 1.4);
  b.geos.push(steamGeo);
  const steamMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide });
  const steam = new THREE.Mesh(steamGeo, steamMat);
  steam.position.set(3.2, 2.4, -3);
  ctx.root.add(steam);

  b.rigs.push(...cast(ctx, [
    { look: { base: 'grandma', coat: COATS.kumkum, hat: 'none', skin: SKIN.b }, x: -3.2, z: -4.4, ry: 0 },
    { look: { base: 'grandma', coat: COATS.teal, hat: 'none', skin: SKIN.c }, x: 3.2, z: -4.4, ry: 0 },
    { look: kidLook(0), x: -1.6, z: -1.4, ry: Math.PI },
    { look: kidLook(3), x: 1.8, z: -1.2, ry: Math.PI + 0.2 },
  ]));
  const chickA = makeChicken(); chickA.g.position.set(-5.5, 0, -0.5);
  const chickB = makeChicken({ coat: '#e8dcc0' }); chickB.g.position.set(5.8, 0, -0.8); chickB.g.rotation.y = -1;
  b.crits.push(chickA, chickB);
  for (const c of b.crits) ctx.root.add(c.g);

  let served = false;
  const duration = 18;
  return {
    duration,
    shots: [
      orbitShot(0, 6, 0, -2.5, 9, 0.3, 1.1, 2.4),
      pushShot(6, 11, 3.2, -3, 1.2, 9, 5, 0.3),
      trackShot(11, 15, -5, 5, 3.5, 2, 0, -2.5),
      craneShot(15, 18, 0, -2.5, 8, 2.6, 12, 6),
    ],
    start() {
      ctx.say(b.rigs[0]!, 'שלום', 3);
      ctx.sound('join');
    },
    update(t: number, dt: number) {
      idleCrowd(b.rigs, t, dt, 41);
      for (const c of b.crits) c.tick(t, dt);
      steam.position.y = 2.4 + ((t * 0.5) % 0.6);
      steamMat.opacity = 0.3 + Math.sin(t * 3) * 0.08;
      steam.rotation.y = t * 0.8;
      if (t > 9 && !served) {
        served = true;
        b.rigs[2]!.root.position.y = 0.3;
        ctx.say(b.rigs[2]!, 'טעים', 2.5);
        ctx.sound('win');
      }
      if (served) b.rigs[2]!.root.position.y = Math.max(0, 0.3 - (t - 9) * 0.4);
    },
    dispose() {
      ctx.root.remove(steam);
      steamMat.dispose();
      release(ctx, b);
    },
  };
}
