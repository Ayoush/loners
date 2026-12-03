// Israel kit scenes D: world (rescue plane + field clinic),
// beliefs (parcels + one short walk), hospitality (the extra plate).
import * as THREE from 'three';
import type { SceneCtx, StagedScene } from '../kit-types.ts';
import {
  COATS, M4, SKIN, boardTexture, cast, craneShot, groundDisc,
  idleCrowd, lowShot, orbitShot, pushShot, bakeStatic, trackShot, type Part,
} from './il-clay.ts';
import { makeChicken, makeGoat, makeStork } from './il-animals.ts';
import { bag, kidLook, release, type Bag } from './il-scenes-a.ts';

const cache = new Map<string, THREE.BufferGeometry>();

function finish(b: Bag, ctx: SceneCtx, extra: THREE.Object3D[], mats: THREE.Material[]): () => void {
  return () => {
    for (const o of extra) ctx.root.remove(o);
    for (const m of mats) m.dispose();
    release(ctx, b);
  };
}

// ---------- world 1: the rescue plane ----------

export function rescuePlane(ctx: SceneCtx): StagedScene {
  const b = bag();
  groundDisc(ctx.root, ctx.radius, '#c9b183', b.geos);

  const parts: Part[] = [
    // Little clay cargo plane, nose toward the road.
    { g: new THREE.CapsuleGeometry(0.8, 3.4, 6, 12), c: '#fbf4e4', m: M4(-1, 1.5, -4, { rz: Math.PI / 2 }) },
    { g: new THREE.SphereGeometry(0.8, 12, 10), c: '#e8862e', m: M4(1.6, 1.5, -4) },
    { g: new THREE.SphereGeometry(0.55, 10, 8), c: '#23395d', m: M4(0.7, 2.0, -4, { s: 1, sy: 0.7, sz: 0.9 }) },
    { g: new THREE.BoxGeometry(1.1, 0.14, 7.6), c: '#0b3d91', m: M4(-0.4, 1.9, -4) },
    { g: new THREE.BoxGeometry(0.9, 0.12, 3), c: '#0b3d91', m: M4(-3.2, 1.9, -4) },
    { g: new THREE.BoxGeometry(0.12, 1.2, 1.1), c: '#0b3d91', m: M4(-3.3, 2.4, -4) },
    { g: new THREE.CylinderGeometry(0.12, 0.12, 1, 6), c: '#3a3a3a', m: M4(0.6, 0.5, -4.8) },
    { g: new THREE.CylinderGeometry(0.12, 0.12, 1, 6), c: '#3a3a3a', m: M4(0.6, 0.5, -3.2) },
    { g: new THREE.SphereGeometry(0.2, 8, 6), c: '#3a3a3a', m: M4(0.6, 0.2, -4.8) },
    { g: new THREE.SphereGeometry(0.2, 8, 6), c: '#3a3a3a', m: M4(0.6, 0.2, -3.2) },
  ];
  // Crate stack waiting by the tail.
  for (let i = 0; i < 5; i++) {
    parts.push({
      g: new THREE.BoxGeometry(0.8, 0.8, 0.8), c: ['#a8763e', '#c9a06a', '#8a5a34'][i % 3]!,
      m: M4(-5.5 + (i % 2) * 0.9, 0.4 + Math.floor(i / 2) * 0.85, -3.5 + (i % 3) * 0.2, { ry: i * 0.2 }),
    });
  }
  const plane = bakeStatic(ctx.root, parts, b.geos, { key: 'il-plane', cache });

  // Spinning prop + the carried box passed down the loader line.
  const propGeo = new THREE.BoxGeometry(0.08, 2.2, 0.18);
  b.geos.push(propGeo);
  const propMat = new THREE.MeshStandardMaterial({ color: '#3a3a3a', roughness: 0.7 });
  const prop = new THREE.Mesh(propGeo, propMat);
  prop.position.set(2.45, 1.5, -4);
  ctx.root.add(prop);
  const boxGeo = new THREE.BoxGeometry(0.55, 0.55, 0.55);
  b.geos.push(boxGeo);
  const boxMat = new THREE.MeshStandardMaterial({ color: '#c9a06a', roughness: 0.85 });
  const carried = new THREE.Mesh(boxGeo, boxMat);
  carried.castShadow = true;
  ctx.root.add(carried);

  b.rigs.push(...cast(ctx, [
    { look: { base: 'fisher', coat: COATS.indigo, hat: '#fbf4e4', skin: SKIN.a }, x: 2.8, z: -2.2, ry: -1.2 },
    { look: { base: 'sailor', coat: COATS.marigold, hat: 'none', skin: SKIN.d }, x: -4.2, z: -1.6, ry: 0.6 },
    { look: kidLook(1), x: -3, z: -1, ry: -0.5 },
  ]));
  const goatKid = makeGoat({ kid: true }); goatKid.g.position.set(4.5, 0, 0.5); goatKid.g.rotation.y = -1.4;
  const chick = makeChicken({ coat: '#e8dcc0' }); chick.g.position.set(-6.5, 0, -1);
  const chickB = makeChicken(); chickB.g.position.set(-5.5, 0, 0.2); chickB.g.rotation.y = 2;
  b.crits.push(goatKid, chick, chickB);
  for (const c of b.crits) ctx.root.add(c.g);

  let rolling = false;
  const duration = 20;
  return {
    duration,
    shots: [
      lowShot(0, 6, 4.5, -1, -1, -4),
      trackShot(6, 11, -8, 0, 1.5, 1.8, -4.5, -3),
      craneShot(11, 16, -1, -3.5, 9, 2.6, 14, 7),
      orbitShot(16, 20, -1, -3.5, 11, 0.3, 1.2, 2.4),
    ],
    start() {
      ctx.say(b.rigs[2]!, 'שלום', 3);
      ctx.sound('join');
    },
    update(t: number, dt: number) {
      idleCrowd(b.rigs, t, dt, 141);
      for (const c of b.crits) c.tick(t, dt);
      prop.rotation.x = t * (rolling ? 25 : 4);
      // The box travels down the loader line toward the plane.
      const k = (t * 0.25) % 1;
      carried.position.set(-5.4 + k * 3.4, 1.1 + Math.sin(k * Math.PI) * 0.3, -2.4 + k * 0.4);
      carried.rotation.y = t;
      if (t > 12 && !rolling) {
        rolling = true;
        b.rigs[0]!.playEmote('cheer');
        b.rigs[2]!.playEmote('cheer');
        ctx.say(b.rigs[0]!, '!בדרך', 2.5);
        ctx.sound('win');
      }
      if (rolling) {
        const q = Math.min(1, (t - 12) / 6);
        plane.position.x = q * 5;
        plane.position.y = Math.sin(q * Math.PI) * 0.7;
        plane.rotation.z = -q * 0.12;
        prop.position.x = 2.45 + q * 5;
      }
    },
    dispose: finish(b, ctx, [prop, carried], [propMat, boxMat]),
  };
}

// ---------- world 2: the field clinic tent ----------

export function fieldClinic(ctx: SceneCtx): StagedScene {
  const b = bag();
  groundDisc(ctx.root, ctx.radius, '#cbb26a', b.geos);

  const parts: Part[] = [
    // White tent with a blue stripe, open toward the road.
    { g: new THREE.BoxGeometry(5.4, 0.18, 4.2), c: '#fbf4e4', m: M4(0, 2.9, -5, { rx: 0.5 }) },
    { g: new THREE.BoxGeometry(5.4, 0.18, 4.2), c: '#fbf4e4', m: M4(0, 2.9, -5, { rx: -0.5 }) },
    { g: new THREE.BoxGeometry(5.4, 0.5, 0.2), c: '#0b3d91', m: M4(0, 2.2, -3.05) },
    { g: new THREE.CylinderGeometry(0.07, 0.09, 3, 6), c: '#6b4a30', m: M4(-2.5, 1.5, -3.2) },
    { g: new THREE.CylinderGeometry(0.07, 0.09, 3, 6), c: '#6b4a30', m: M4(2.5, 1.5, -3.2) },
    // Two cots with blankets.
    { g: new THREE.BoxGeometry(2, 0.4, 0.9), c: '#8a5a34', m: M4(-1.6, 0.45, -5) },
    { g: new THREE.BoxGeometry(1.9, 0.18, 0.8), c: '#7ab5c9', m: M4(-1.6, 0.7, -5) },
    { g: new THREE.BoxGeometry(2, 0.4, 0.9), c: '#8a5a34', m: M4(1.6, 0.45, -5.4) },
    { g: new THREE.BoxGeometry(1.9, 0.18, 0.8), c: '#e8b84a', m: M4(1.6, 0.7, -5.4) },
    // School-kit boxes and a seedling row.
    { g: new THREE.BoxGeometry(0.7, 0.5, 0.5), c: '#c8443a', m: M4(4.2, 0.25, -1.5, { ry: 0.3 }) },
    { g: new THREE.BoxGeometry(0.7, 0.5, 0.5), c: '#1f7a8c', m: M4(5, 0.25, -1.2, { ry: -0.2 }) },
    { g: new THREE.BoxGeometry(0.7, 0.5, 0.5), c: '#f2a33a', m: M4(4.6, 0.25, -0.5, { ry: 0.5 }) },
    { g: new THREE.BoxGeometry(0.6, 0.4, 0.4), c: '#e8dcc0', m: M4(4.2, 0.7, -1.5, { ry: 0.3 }) },
  ];
  for (let i = 0; i < 4; i++) {
    parts.push({ g: new THREE.ConeGeometry(0.12, 0.3, 6), c: '#3d7a3a', m: M4(-5.5 + i * 0.8, 0.15, 1.5) });
  }
  bakeStatic(ctx.root, parts, b.geos, { key: 'il-clinic', cache });

  // Books rise out of the opened kit at the highlight.
  const booksGeo = new THREE.BoxGeometry(0.5, 0.35, 0.4);
  b.geos.push(booksGeo);
  const booksMat = new THREE.MeshStandardMaterial({ color: '#23395d', roughness: 0.8 });
  const books = new THREE.Mesh(booksGeo, booksMat);
  books.position.set(4.2, 0.75, -1.5);
  books.scale.setScalar(0.01);
  ctx.root.add(books);

  b.rigs.push(...cast(ctx, [
    { look: { base: 'fisher', coat: COATS.indigo, hat: 'none', skin: SKIN.a }, x: -1.6, z: -3.4, ry: 0 },
    { look: { base: 'grandma', coat: COATS.teal, hat: 'none', skin: SKIN.c }, x: 1.6, z: -3.8, ry: 0 },
    { look: kidLook(0), x: -1.6, z: -5, ry: 0 },
    { look: kidLook(2), x: 2.6, z: -0.6, ry: Math.PI + 0.4 },
  ]));
  const chick = makeChicken(); chick.g.position.set(-4, 0, -1);
  const chickB = makeChicken({ coat: '#e8dcc0' }); chickB.g.position.set(5.8, 0, 0.5); chickB.g.rotation.y = -2;
  b.crits.push(chick, chickB);
  ctx.root.add(chick.g);
  ctx.root.add(chickB.g);

  let opened = false;
  const duration = 18;
  return {
    duration,
    shots: [
      pushShot(0, 5, 0, -4.5, 1.8, 10, 5, 0.2),
      orbitShot(5, 9, 0, -4, 9, 0.5, 1.7, 2.2),
      lowShot(9, 13, 6.5, 2.5, -1, -4.5),
      craneShot(13, 18, 0, -3.5, 8, 2.6, 12, 6.5),
    ],
    start() {
      b.rigs[2]!.playEmote('sit');
      ctx.say(b.rigs[0]!, 'שלום', 3);
      ctx.sound('join');
    },
    update(t: number, dt: number) {
      idleCrowd([b.rigs[0]!, b.rigs[1]!, b.rigs[3]!], t, dt, 151);
      b.rigs[2]!.update(t, dt, 0);
      chick.tick(t, dt);
      chickB.tick(t, dt);
      if (t > 8 && !opened) {
        opened = true;
        ctx.say(b.rigs[3]!, '!ספרים', 2.5);
        ctx.sound('win');
      }
      if (opened) {
        const k = Math.min(1, (t - 8) / 1.5);
        books.scale.setScalar(Math.max(0.01, k));
        books.position.y = 0.75 + k * 0.5;
        books.rotation.y = k * 2;
      }
    },
    dispose: finish(b, ctx, [books], [booksMat]),
  };
}

// ---------- beliefs 1: blue boxes and small hands ----------

export function parcelRoom(ctx: SceneCtx): StagedScene {
  const b = bag();
  groundDisc(ctx.root, ctx.radius, '#d9c48f', b.geos);

  const parts: Part[] = [
    { g: new THREE.BoxGeometry(4.4, 0.25, 2), c: '#8a5a34', m: M4(0, 0.9, -3) },
    { g: new THREE.BoxGeometry(0.3, 0.9, 1.8), c: '#6b4a30', m: M4(-1.9, 0.45, -3) },
    { g: new THREE.BoxGeometry(0.3, 0.9, 1.8), c: '#6b4a30', m: M4(1.9, 0.45, -3) },
    // Open parcels with bread and apples.
    { g: new THREE.BoxGeometry(0.8, 0.4, 0.6), c: '#a8763e', m: M4(-1.3, 1.2, -3, { ry: 0.2 }) },
    { g: new THREE.SphereGeometry(0.14, 8, 6), c: '#d89a3e', m: M4(-1.4, 1.45, -3) },
    { g: new THREE.SphereGeometry(0.13, 8, 6), c: '#c8402e', m: M4(-1.1, 1.45, -3.1) },
    { g: new THREE.BoxGeometry(0.8, 0.4, 0.6), c: '#8a5a34', m: M4(0, 1.2, -3.1, { ry: -0.15 }) },
    { g: new THREE.SphereGeometry(0.14, 8, 6), c: '#e8b84a', m: M4(0, 1.45, -3.1) },
    { g: new THREE.BoxGeometry(0.8, 0.5, 0.6), c: '#c9a06a', m: M4(1.3, 1.25, -3, { ry: 0.4 }) },
    // The blue charity box.
    { g: new THREE.BoxGeometry(0.55, 0.7, 0.55), c: '#0b3d91', m: M4(3.4, 1.35, -2.6) },
    { g: new THREE.BoxGeometry(0.6, 0.1, 0.6), c: '#fbf4e4', m: M4(3.4, 1.0, -2.6) },
  ];
  bakeStatic(ctx.root, parts, b.geos, { key: 'il-parcels', cache });

  // The coin that drops into the blue box at the highlight.
  const coinGeo = new THREE.CylinderGeometry(0.12, 0.12, 0.04, 10);
  b.geos.push(coinGeo);
  const coinMat = new THREE.MeshStandardMaterial({ color: '#d8b84a', roughness: 0.4, metalness: 0.4 });
  const coin = new THREE.Mesh(coinGeo, coinMat);
  coin.position.set(3.4, 2.6, -2.6);
  ctx.root.add(coin);

  b.rigs.push(...cast(ctx, [
    { look: { base: 'grandma', coat: COATS.plum, hat: 'none', skin: SKIN.b }, x: 3.4, z: -4, ry: 0 },
    { look: kidLook(0), x: -1.3, z: -1.6, ry: Math.PI },
    { look: kidLook(2), x: 0.6, z: -1.5, ry: Math.PI + 0.1 },
  ]));
  const chickA = makeChicken(); chickA.g.position.set(-3.5, 0, -0.5);
  const chickB = makeChicken({ coat: '#e8dcc0' }); chickB.g.position.set(5, 0, -0.8); chickB.g.rotation.y = -2;
  const chickC = makeChicken({ coat: '#8a6a45' }); chickC.g.position.set(0.5, 0, 1.2); chickC.g.rotation.y = 2.4;
  b.crits.push(chickA, chickB, chickC);
  for (const c of b.crits) ctx.root.add(c.g);

  let given = false;
  const duration = 16;
  return {
    duration,
    shots: [
      pushShot(0, 5, 3.4, -2.6, 1.5, 7, 3.4, 2.6),
      orbitShot(5, 9, 0.5, -2.4, 8, 0.4, 1.6, 2),
      lowShot(9, 12.5, -2.6, -0.6, 0, -3),
      craneShot(12.5, 16, 0, -2.5, 7, 2.4, 11, 6),
    ],
    start() {
      ctx.say(b.rigs[1]!, 'שלום', 3);
      ctx.sound('join');
    },
    update(t: number, dt: number) {
      idleCrowd(b.rigs, t, dt, 161);
      for (const c of b.crits) c.tick(t, dt);
      if (!given) {
        coin.position.y = 2.6 - Math.min(1, t / 6) * 0.2;
        coin.rotation.y = t * 3;
      }
      if (t > 6 && !given) {
        given = true;
        coin.visible = false;
        b.rigs.forEach((r) => r.playEmote('cheer'));
        ctx.say(b.rigs[0]!, '!תודה', 2.5);
        ctx.sound('click');
      }
    },
    dispose: finish(b, ctx, [coin], [coinMat]),
  };
}

// ---------- beliefs 2: one short walk ----------

export function shortWalk(ctx: SceneCtx): StagedScene {
  const b = bag();
  groundDisc(ctx.root, ctx.radius, '#a8a06a', b.geos);

  const parts: Part[] = [
    // Old stone arch and worn steps up a green hill.
    { g: new THREE.BoxGeometry(0.9, 3.6, 0.9), c: '#b8a888', m: M4(-1.8, 1.8, -6) },
    { g: new THREE.BoxGeometry(0.9, 3.6, 0.9), c: '#b8a888', m: M4(1.8, 1.8, -6) },
    { g: new THREE.BoxGeometry(4.8, 0.9, 1.1), c: '#a89478', m: M4(0, 4, -6) },
    { g: new THREE.CylinderGeometry(0.5, 0.5, 0.24, 8), c: '#c9b183', m: M4(0, 4.6, -6) },
    { g: new THREE.BoxGeometry(3, 0.3, 1.4), c: '#9a8a6e', m: M4(0, 0.15, -3.4) },
    { g: new THREE.BoxGeometry(3, 0.3, 1.4), c: '#9a8a6e', m: M4(0, 0.45, -4.4) },
    { g: new THREE.BoxGeometry(3, 0.3, 1.4), c: '#9a8a6e', m: M4(0, 0.75, -5.4) },
    // Old olive tree beside the arch.
    { g: new THREE.CylinderGeometry(0.35, 0.5, 2.4, 8), c: '#6e5a44', m: M4(-5.5, 1.2, -5, { rz: 0.15 }) },
    { g: new THREE.IcosahedronGeometry(1.8, 1), c: '#5e7a3a', m: M4(-5.5, 3.4, -5, { s: 1, sy: 0.75 }) },
    { g: new THREE.IcosahedronGeometry(1.1, 1), c: '#6f9a52', m: M4(-4.2, 2.8, -4.4) },
  ];
  bakeStatic(ctx.root, parts, b.geos, { key: 'il-walk', cache });

  b.rigs.push(...cast(ctx, [
    { look: { base: 'grandma', coat: COATS.indigo, hat: '#f3e6cf', skin: SKIN.b }, x: -0.8, z: -1.5, ry: Math.PI },
    { look: kidLook(3), x: 0.8, z: -1.2, ry: Math.PI - 0.2 },
    { look: { base: 'fisher', coat: COATS.olive, hat: 'none', skin: SKIN.a }, x: 2.2, z: 0.5, ry: -0.7 },
  ]));
  const doveA = makeStork({ flying: true, scale: 0.45, coat: '#f7f7f2', beak: 'short', darkWings: false });
  const doveB = makeStork({ flying: true, scale: 0.4, coat: '#e8e8e2', beak: 'short', darkWings: false });
  const goatKid = makeGoat({ kid: true }); goatKid.g.position.set(4.5, 0, -1.5); goatKid.g.rotation.y = -2;
  b.crits.push(doveA, doveB, goatKid);
  for (const c of b.crits) ctx.root.add(c.g);

  let topped = false;
  const duration = 16;
  return {
    duration,
    shots: [
      craneShot(0, 5, 0, -4, 8, 2.2, 12, 6),
      trackShot(5, 9, -5, 3, 2.5, 1.8, 0, -4.5),
      lowShot(9, 12.5, 2.8, -1, 0, -6),
      orbitShot(12.5, 16, -1, -3, 9, 0.3, 1.2, 2.4),
    ],
    start() {
      ctx.say(b.rigs[1]!, 'שלום', 3);
      ctx.sound('join');
    },
    update(t: number, dt: number) {
      goatKid.tick(t, dt);
      const k = Math.min(1, t / 10);
      // Two generations climb the old steps hand in hand.
      b.rigs[0]!.root.position.set(-0.8 + k * 0.4, k * 0.75, -1.5 - k * 2.6);
      b.rigs[1]!.root.position.set(0.8 - k * 0.5, k * 0.75, -1.2 - k * 2.8);
      b.rigs[0]!.update(t, dt, k < 1 ? 1.6 : 0);
      b.rigs[1]!.update(t + 1, dt, k < 1 ? 1.6 : 0);
      b.rigs[2]!.update(t + 2, dt, 0);
      b.rigs[2]!.root.rotation.y = -0.7 + Math.sin(t * 0.4) * 0.1;
      const a = t * 0.7;
      doveA.tick(t, dt);
      doveB.tick(t + 1.4, dt);
      doveA.g.position.set(Math.cos(a) * 5, 6.5 + Math.sin(t * 0.9) * 0.4, -5 + Math.sin(a) * 4);
      doveA.g.rotation.y = -a;
      doveB.g.position.set(Math.cos(a + 2.6) * 4.5, 7 + Math.cos(t * 0.7) * 0.4, -5 + Math.sin(a + 2.6) * 4);
      doveB.g.rotation.y = -a - 2.6;
      if (k >= 1 && !topped) {
        topped = true;
        b.rigs[0]!.playEmote('wave');
        b.rigs[1]!.playEmote('cheer');
        ctx.say(b.rigs[0]!, '!ביחד', 2.5);
        ctx.sound('win');
      }
    },
    dispose: finish(b, ctx, [], []),
  };
}

// ---------- hospitality: the extra plate ----------

export function extraPlate(ctx: SceneCtx): StagedScene {
  const b = bag();
  groundDisc(ctx.root, ctx.radius, '#d9c48f', b.geos);

  const parts: Part[] = [
    // Round home table with a cloth, chairs, salads and the chicken.
    { g: new THREE.CylinderGeometry(2, 2.1, 0.18, 14), c: '#8a5a34', m: M4(0, 0.95, -3) },
    { g: new THREE.CylinderGeometry(2.15, 2.15, 0.5, 14), c: '#c8443a', m: M4(0, 0.75, -3) },
    { g: new THREE.CylinderGeometry(0.3, 0.4, 0.9, 8), c: '#6b4a30', m: M4(0, 0.45, -3) },
    { g: new THREE.SphereGeometry(0.5, 10, 8), c: '#d89a3e', m: M4(0, 1.2, -3, { s: 1, sy: 0.7 }) },
    { g: new THREE.SphereGeometry(0.12, 7, 6), c: '#d89a3e', m: M4(-0.5, 1.15, -2.6) },
    { g: new THREE.SphereGeometry(0.12, 7, 6), c: '#d89a3e', m: M4(0.5, 1.15, -2.6) },
  ];
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.5;
    parts.push({ g: new THREE.CylinderGeometry(0.3, 0.22, 0.18, 9), c: '#fbf4e4', m: M4(Math.cos(a) * 1.2, 1.1, -3 + Math.sin(a) * 1.2) });
    parts.push({ g: new THREE.SphereGeometry(0.2, 7, 6), c: ['#7cc243', '#e8742a', '#c8402e'][i]!, m: M4(Math.cos(a) * 1.2, 1.24, -3 + Math.sin(a) * 1.2, { s: 1, sy: 0.6 }) });
  }
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    parts.push({ g: new THREE.BoxGeometry(0.55, 0.9, 0.55), c: '#8a5a34', m: M4(Math.cos(a) * 3, 0.45, -3 + Math.sin(a) * 3, { ry: -a }) });
  }
  bakeStatic(ctx.root, parts, b.geos, { key: 'il-plate', cache });

  // The extra plate flies to the table's heart at the highlight.
  const plateGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.05, 12);
  b.geos.push(plateGeo);
  const plateMat = new THREE.MeshStandardMaterial({ color: '#fbf4e4', roughness: 0.7 });
  const plate = new THREE.Mesh(plateGeo, plateMat);
  plate.position.set(5.5, 1.6, 1.5);
  plate.castShadow = true;
  ctx.root.add(plate);

  const tex = boardTexture([{ t: 'ברוכים הבאים', size: 60, color: '#0b3d91' }]);
  b.texs.push(tex);
  const signGeo = new THREE.PlaneGeometry(2.6, 1.3);
  b.geos.push(signGeo);
  const sign = new THREE.Mesh(signGeo, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 }));
  sign.position.set(-6.5, 2.2, -5);
  sign.rotation.y = 0.5;
  ctx.root.add(sign);

  b.rigs.push(...cast(ctx, [
    { look: { base: 'fisher', coat: COATS.marigold, hat: 'none', skin: SKIN.a }, x: -2.6, z: -1.2, ry: Math.PI - 0.3 },
    { look: { base: 'grandma', coat: COATS.teal, hat: 'none', skin: SKIN.b }, x: 2.6, z: -1.2, ry: Math.PI + 0.3 },
    { look: { base: 'grandma', coat: COATS.plum, hat: '#f3e6cf', skin: SKIN.c }, x: 0, z: -4.8, ry: 0 },
    { look: kidLook(0), x: 3.8, z: 2.5, ry: -2.4 },
  ]));
  const chick = makeChicken({ coat: '#e8dcc0' }); chick.g.position.set(4.3, 0, 2.8); chick.g.rotation.y = -2.6;
  const chickB = makeChicken(); chickB.g.position.set(4.8, 0, 0.8); chickB.g.rotation.y = -2.2;
  b.crits.push(chick, chickB);
  ctx.root.add(chick.g);
  ctx.root.add(chickB.g);

  let plated = false;
  let welcomed = false;
  const duration = 18;
  return {
    duration,
    shots: [
      pushShot(0, 6, 0, -3, 1.4, 9, 4.5, 0.6),
      orbitShot(6, 11, 0, -2.8, 9, 0.5, 1.7, 2.2),
      lowShot(11, 14, 0, 3.5, 0, -3),
      craneShot(14, 18, 0, -2.5, 8, 2.6, 12, 6),
    ],
    start() {
      b.rigs[3]!.playEmote('sit');
      ctx.say(b.rigs[0]!, 'שלום', 3);
      ctx.sound('join');
    },
    update(t: number, dt: number) {
      idleCrowd([b.rigs[0]!, b.rigs[1]!, b.rigs[2]!], t, dt, 171);
      chick.tick(t, dt);
      chickB.tick(t, dt);
      // The guest hurries in from the stairwell.
      if (t < 10) {
        const k = Math.min(1, t / 10);
        b.rigs[3]!.root.position.set(3.8 - k * 2.2, 0, 2.5 - k * 2.6);
        if (k < 1) b.rigs[3]!.update(t, dt, 2.4);
        else b.rigs[3]!.update(t, dt, 0);
      } else {
        b.rigs[3]!.update(t, dt, 0);
      }
      // The extra plate sails to the table's heart.
      if (t > 6 && !plated) {
        plated = true;
        ctx.sound('click');
        ctx.say(b.rigs[0]!, '!בבקשה', 3);
      }
      if (plated && t < 9) {
        const k = Math.min(1, (t - 6) / 2.5);
        const e = k * k * (3 - 2 * k);
        plate.position.set(5.5 - e * 5.5, 1.6 - e * 0.45, 1.5 - e * 4.5);
        plate.rotation.y = e * 5;
      } else if (plated) {
        plate.position.set(0, 1.15, -3);
      }
      if (t > 12 && !welcomed) {
        welcomed = true;
        ctx.sound('win');
      }
      // The guest bounces with joy at the welcome, no icon needed.
      if (welcomed) b.rigs[3]!.root.position.y = Math.max(0, Math.sin((t - 12) * 6) * 0.18);
    },
    dispose: finish(b, ctx, [plate, sign], [plateMat, sign.material as THREE.Material]),
  };
}
