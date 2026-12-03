// Israel kit scenes C: genius (drip desert + tomato greenhouse),
// today (marathon + waves to tap water).
import * as THREE from 'three';
import type { SceneCtx, StagedScene } from '../kit-types.ts';
import {
  COATS, M4, SKIN, cast, craneShot, groundDisc,
  idleCrowd, lowShot, orbitShot, pushShot, bakeStatic, trackShot, type Part,
} from './il-clay.ts';
import { makeCamel, makeChicken, makeGoat, makeStork } from './il-animals.ts';
import { bag, kidLook, release, type Bag } from './il-scenes-a.ts';

const cache = new Map<string, THREE.BufferGeometry>();

function finish(b: Bag, ctx: SceneCtx, extra: THREE.Object3D[], mats: THREE.Material[]): () => void {
  return () => {
    for (const o of extra) ctx.root.remove(o);
    for (const m of mats) m.dispose();
    release(ctx, b);
  };
}

// ---------- genius 1: drops in the desert ----------

export function dripDesert(ctx: SceneCtx): StagedScene {
  const b = bag();
  groundDisc(ctx.root, ctx.radius, '#d9b87a', b.geos);

  const parts: Part[] = [];
  for (let i = 0; i < 5; i++) {
    const z = -6.5 + i * 1.6;
    parts.push({ g: new THREE.BoxGeometry(15, 0.35, 0.9), c: '#7a5a3a', m: M4(0, 0.18, z) });
    parts.push({ g: new THREE.CylinderGeometry(0.05, 0.05, 15, 6), c: '#3a3a3a', m: M4(0, 0.4, z, { rz: Math.PI / 2 }) });
    for (let s = 0; s < 6; s++) {
      parts.push({ g: new THREE.ConeGeometry(0.12, 0.3, 6), c: '#3d7a3a', m: M4(-6 + s * 2.4, 0.5, z) });
    }
  }
  parts.push({ g: new THREE.CylinderGeometry(0.5, 0.6, 1.2, 10), c: '#4a4a52', m: M4(7.5, 0.6, 2) });
  parts.push({ g: new THREE.SphereGeometry(0.55, 10, 8), c: '#4a4a52', m: M4(7.5, 1.3, 2) });
  bakeStatic(ctx.root, parts, b.geos, { key: 'il-drip', cache });

  // The hero seedling that drinks the famous drop.
  const heroGeo = new THREE.ConeGeometry(0.16, 0.5, 7);
  b.geos.push(heroGeo);
  const heroMat = new THREE.MeshStandardMaterial({ color: '#3d7a3a', roughness: 0.85 });
  const hero = new THREE.Mesh(heroGeo, heroMat);
  hero.position.set(0, 0.6, -1.7);
  hero.castShadow = true;
  ctx.root.add(hero);
  const ringGeo = new THREE.TorusGeometry(0.3, 0.05, 6, 16);
  b.geos.push(ringGeo);
  const ringMat = new THREE.MeshBasicMaterial({ color: '#7cc243', transparent: true, opacity: 0 });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(0, 0.12, -1.7);
  ctx.root.add(ring);

  // Ten falling drops cycling on the drip lines: one instanced mesh.
  const dropGeo = new THREE.SphereGeometry(0.06, 7, 6);
  b.geos.push(dropGeo);
  const dropMat = new THREE.MeshStandardMaterial({ color: '#4fb6d6', roughness: 0.2 });
  const drops = new THREE.InstancedMesh(dropGeo, dropMat, 10);
  drops.frustumCulled = false;
  ctx.root.add(drops);
  const dummy = new THREE.Object3D();

  b.rigs.push(...cast(ctx, [
    { look: { base: 'fisher', coat: COATS.olive, hat: '#f2a33a', skin: SKIN.a }, x: -2.5, z: 0.8, ry: Math.PI },
    { look: kidLook(0), x: 1.2, z: 0.6, ry: Math.PI },
    { look: kidLook(3), x: 2.4, z: 1, ry: Math.PI - 0.3 },
  ]));
  const camelA = makeCamel(); camelA.g.position.set(-6, 0, 2.5); camelA.g.rotation.y = 0.7;
  const goatKid = makeGoat({ kid: true }); goatKid.g.position.set(4.5, 0, 1.5); goatKid.g.rotation.y = -1;
  const chick = makeChicken(); chick.g.position.set(-4.2, 0, 0.8); chick.g.rotation.y = 1.4;
  b.crits.push(camelA, goatKid, chick);
  for (const c of b.crits) ctx.root.add(c.g);

  let drunk = false;
  const duration = 20;
  return {
    duration,
    shots: [
      lowShot(0, 6, -2.5, 0.6, 0, -1.7),
      trackShot(6, 11, -7, 7, 3, 2.2, 0, -3.5),
      craneShot(11, 15, 0, -3, 9, 2.6, 14, 7),
      pushShot(15, 20, 0, -1.7, 0.7, 6, 2.8, 0.4),
    ],
    start() {
      ctx.say(b.rigs[1]!, 'שלום', 3);
      ctx.sound('join');
    },
    update(t: number, dt: number) {
      idleCrowd(b.rigs, t, dt, 101);
      for (const c of b.crits) c.tick(t, dt);
      for (let i = 0; i < 10; i++) {
        const row = i % 5;
        const x = -6 + Math.floor(i / 5) * 6 + (i * 1.3) % 3;
        const fall = (t * 0.7 + i * 0.37) % 1;
        dummy.position.set(x, 0.42 + (1 - fall) * 0, -6.5 + row * 1.6);
        dummy.position.y = 0.42;
        dummy.scale.setScalar(0.7 + fall * 0.6);
        dummy.updateMatrix();
        drops.setMatrixAt(i, dummy.matrix);
      }
      drops.instanceMatrix.needsUpdate = true;
      // The famous drop lands on the hero seedling (highlight).
      if (t > 10 && !drunk) {
        drunk = true;
        b.rigs[1]!.playEmote('cheer');
        ctx.say(b.rigs[1]!, '!מים', 2.5);
        ctx.sound('win');
      }
      if (drunk) {
        const k = Math.min(1, (t - 10) / 2);
        hero.scale.set(1 + k * 0.7, 1 + k * 0.9, 1 + k * 0.7);
        ringMat.opacity = Math.max(0, 0.8 - k * 0.8);
        ring.scale.setScalar(1 + k * 2.2);
      }
    },
    dispose: finish(b, ctx, [drops], [dropMat, heroMat, ringMat]),
  };
}

// ---------- genius 2: little suns (cherry tomato greenhouse) ----------

export function littleSuns(ctx: SceneCtx): StagedScene {
  const b = bag();
  groundDisc(ctx.root, ctx.radius, '#8a9a52', b.geos);

  const parts: Part[] = [];
  for (let i = 0; i < 4; i++) {
    parts.push({ g: new THREE.TorusGeometry(3.4, 0.12, 6, 14, Math.PI), c: '#7a8a92', m: M4(-4.5 + i * 3, 0, -3) });
  }
  for (const rz of [-3, 1]) {
    parts.push({ g: new THREE.BoxGeometry(0.7, 0.5, 0.7), c: '#a8763e', m: M4(-2 + rz * 2, 0.25, 1.5, { ry: 0.3 }) });
  }
  for (let r = 0; r < 2; r++) {
    const z = -4.2 + r * 2.2;
    for (let s = 0; s < 7; s++) {
      parts.push({ g: new THREE.CylinderGeometry(0.05, 0.07, 1.1, 5), c: '#3d7a3a', m: M4(-5 + s * 1.6, 0.55, z) });
      parts.push({ g: new THREE.SphereGeometry(0.16, 7, 6), c: '#4d8a3a', m: M4(-5 + s * 1.6, 1.0, z) });
      parts.push({ g: new THREE.SphereGeometry(0.11, 7, 6), c: '#d63e2f', m: M4(-4.8 + s * 1.6, 0.85, z + 0.12) });
      parts.push({ g: new THREE.SphereGeometry(0.11, 7, 6), c: '#e8742a', m: M4(-5.2 + s * 1.6, 0.7, z - 0.1) });
    }
    parts.push({ g: new THREE.BoxGeometry(10.5, 0.15, 0.3), c: '#5e4637', m: M4(0, 0.1, z) });
  }
  bakeStatic(ctx.root, parts, b.geos, { key: 'il-greenhouse', cache });

  // Glass walls: one transparent shell.
  const glassGeo = new THREE.CylinderGeometry(3.5, 3.5, 5.4, 12, 1, true, 0, Math.PI);
  glassGeo.rotateZ(Math.PI / 2);
  glassGeo.rotateY(Math.PI / 2);
  b.geos.push(glassGeo);
  const glassMat = new THREE.MeshStandardMaterial({
    color: '#cfe8f2', transparent: true, opacity: 0.22, roughness: 0.1,
    side: THREE.DoubleSide, depthWrite: false,
  });
  const glass = new THREE.Mesh(glassGeo, glassMat);
  glass.position.set(0, 0, -3);
  glass.scale.set(1.6, 1, 1);
  ctx.root.add(glass);

  // The tasted tomato, held high at the highlight.
  const tomGeo = new THREE.SphereGeometry(0.14, 8, 6);
  b.geos.push(tomGeo);
  const tomMat = new THREE.MeshStandardMaterial({ color: '#d63e2f', roughness: 0.5 });
  const tom = new THREE.Mesh(tomGeo, tomMat);
  tom.visible = false;
  ctx.root.add(tom);

  b.rigs.push(...cast(ctx, [
    { look: { base: 'fisher', coat: COATS.leaf, hat: 'none', skin: SKIN.b }, x: -2, z: 0.8, ry: Math.PI },
    { look: { base: 'grandma', coat: COATS.teal, hat: 'none', skin: SKIN.c }, x: 1.5, z: 0.6, ry: Math.PI + 0.2 },
    { look: kidLook(4), x: 0, z: 1.6, ry: Math.PI },
  ]));
  const chickA = makeChicken(); chickA.g.position.set(-4.5, 0, 2.8); chickA.g.rotation.y = 0.9;
  const chickB = makeChicken({ coat: '#e8dcc0' }); chickB.g.position.set(6, 0, 2); chickB.g.rotation.y = -2;
  const goatKid = makeGoat({ kid: true }); goatKid.g.position.set(5, 0, -0.5); goatKid.g.rotation.y = -1.2;
  b.crits.push(chickA, chickB, goatKid);
  for (const c of b.crits) ctx.root.add(c.g);

  let tasted = false;
  const duration = 16;
  return {
    duration,
    shots: [
      pushShot(0, 5, -1, -3.5, 1, 8, 3.6, 2.9),
      orbitShot(5, 9, 0, -2, 9, 0.4, 1.2, 2),
      lowShot(9, 12.5, -6.5, 3.5, 0, -3),
      craneShot(12.5, 16, 0, -2.5, 8, 2.6, 12, 6),
    ],
    start() {
      ctx.say(b.rigs[2]!, 'שלום', 3);
      ctx.sound('join');
    },
    update(t: number, dt: number) {
      idleCrowd(b.rigs, t, dt, 111);
      for (const c of b.crits) c.tick(t, dt);
      if (t > 8 && !tasted) {
        tasted = true;
        tom.visible = true;
        b.rigs[2]!.playEmote('cheer');
        ctx.say(b.rigs[2]!, '!מתוק', 2.5);
        ctx.sound('win');
      }
      if (tasted) {
        const p = b.rigs[2]!.root.position;
        tom.position.set(p.x, 1.9 + Math.sin(t * 4) * 0.05, p.z);
        tom.rotation.y = t * 2;
      }
    },
    dispose: finish(b, ctx, [glass, tom], [glassMat, tomMat]),
  };
}

// ---------- today 1: marathon morning ----------

export function marathon(ctx: SceneCtx): StagedScene {
  const b = bag();
  groundDisc(ctx.root, ctx.radius, '#d9c48f', b.geos);

  const parts: Part[] = [
    // Old Jaffa gate arch + the shining sea strip beyond.
    { g: new THREE.BoxGeometry(1, 4.2, 1.2), c: '#c9b183', m: M4(-2.6, 2.1, -7) },
    { g: new THREE.BoxGeometry(1, 4.2, 1.2), c: '#c9b183', m: M4(2.6, 2.1, -7) },
    { g: new THREE.BoxGeometry(6.6, 1, 1.3), c: '#b39a72', m: M4(0, 4.6, -7) },
    { g: new THREE.SphereGeometry(0.8, 10, 8), c: '#7a9a52', m: M4(0, 5.5, -7) },
    { g: new THREE.BoxGeometry(26, 0.06, 5), c: '#2e5b8a', m: M4(0, 0.03, -11) },
  ];
  for (let i = 0; i < 8; i++) {
    parts.push({ g: new THREE.BoxGeometry(0.7, 0.02, 0.25), c: '#fbf4e4', m: M4(-7 + i * 2, 0.02, 2) });
  }
  bakeStatic(ctx.root, parts, b.geos, { key: 'il-marathon', cache });

  b.rigs.push(...cast(ctx, [
    { look: kidLook(0), x: -6, z: 2, ry: Math.PI / 2 },
    { look: kidLook(1), x: -7.5, z: 2, ry: Math.PI / 2 },
    { look: { base: 'fisher', coat: COATS.marigold, hat: 'none', skin: SKIN.a }, x: 5.5, z: 3.5, ry: -0.5 },
    { look: { base: 'grandma', coat: COATS.teal, hat: 'none', skin: SKIN.b }, x: 6.8, z: 3, ry: -0.8 },
  ]));
  const doveA = makeStork({ flying: true, scale: 0.45, coat: '#f7f7f2', beak: 'short', darkWings: false });
  const doveB = makeStork({ flying: true, scale: 0.4, coat: '#e8e8e2', beak: 'short', darkWings: false });
  doveA.g.position.set(0, 4.5, -7);
  doveB.g.position.set(0, 4.5, -7);
  b.crits.push(doveA, doveB);
  for (const c of b.crits) ctx.root.add(c.g);

  let cheered = false;
  const duration = 20;
  return {
    duration,
    shots: [
      trackShot(0, 7, -9, 1, 4.5, 1.8, -3, 2),
      lowShot(7, 11, -4, 4.5, 0, -7),
      craneShot(11, 15, 0, 0, 9, 2.6, 14, 7),
      orbitShot(15, 20, 2, 0, 10, 4.5, 5.7, 2),
    ],
    start() {
      ctx.say(b.rigs[2]!, 'שלום', 3);
      ctx.sound('join');
    },
    update(t: number, dt: number) {
      idleCrowd([b.rigs[2]!, b.rigs[3]!], t, dt, 121);
      // Runners jog the road toward the old gate.
      for (let i = 0; i < 2; i++) {
        const r = b.rigs[i]!;
        const x = -8 + ((t * 1.6 + i * 3.5) % 15);
        r.root.position.set(x, 0, 2 - i * 0.5);
        r.root.rotation.y = Math.PI / 2;
        r.update(t + i * 2, dt, 3.2);
      }
      // Doves burst from the arch at the highlight, then circle it.
      const k = Math.max(0, t - 6);
      for (let i = 0; i < 2; i++) {
        const d = b.crits[i]!;
        d.tick(t + i * 1.3, dt);
        const a = k * 1.2 + i * Math.PI;
        const rr = Math.min(5, k * 1.5);
        d.g.position.set(Math.cos(a) * rr, 4.5 + Math.min(3, k * 0.8) + Math.sin(t * 2 + i) * 0.3, -7 + Math.sin(a) * rr);
        d.g.rotation.y = -a;
      }
      if (t > 12 && !cheered) {
        cheered = true;
        ctx.sound('cheer');
      }
    },
    dispose: finish(b, ctx, [], []),
  };
}

// ---------- today 2: turning waves to tap water ----------

export function tapWater(ctx: SceneCtx): StagedScene {
  const b = bag();
  groundDisc(ctx.root, ctx.radius, '#d9c48f', b.geos);

  const parts: Part[] = [
    { g: new THREE.SphereGeometry(2, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), c: '#efe6d2', m: M4(-4, 0, -6) },
    { g: new THREE.SphereGeometry(1.5, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), c: '#e2d3b4', m: M4(0.5, 0, -7) },
    { g: new THREE.CylinderGeometry(0.35, 0.35, 5, 8), c: '#7a8a92', m: M4(4, 0.35, -5.5, { rz: Math.PI / 2, ry: 0.3 }) },
    { g: new THREE.CylinderGeometry(0.3, 0.3, 3.4, 8), c: '#7a8a92', m: M4(-1.5, 0.3, -3.4, { rx: Math.PI / 2 }) },
    { g: new THREE.BoxGeometry(26, 0.06, 4), c: '#2e5b8a', m: M4(3, 0.03, -11) },
  ];
  // Fountain basin with blue water.
  const basinPts = [new THREE.Vector2(0.2, 0), new THREE.Vector2(1.4, 0.1), new THREE.Vector2(1.6, 0.6)];
  parts.push({ g: new THREE.LatheGeometry(basinPts, 14), c: '#b09a78', m: M4(5.5, 0, 0.5) });
  parts.push({ g: new THREE.CircleGeometry(1.3, 14), c: '#4fb6d6', m: M4(5.5, 0.45, 0.5, { rx: -Math.PI / 2 }) });
  bakeStatic(ctx.root, parts, b.geos, { key: 'il-tap', cache });

  // The fountain jet breathes higher at the highlight.
  const jetGeo = new THREE.ConeGeometry(0.35, 2.2, 10, 1, true);
  b.geos.push(jetGeo);
  const jetMat = new THREE.MeshBasicMaterial({ color: '#bfe4ea', transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide });
  const jet = new THREE.Mesh(jetGeo, jetMat);
  jet.position.set(5.5, 1.6, 0.5);
  ctx.root.add(jet);

  b.rigs.push(...cast(ctx, [
    { look: { base: 'fisher', coat: COATS.indigo, hat: '#f2a33a', skin: SKIN.a }, x: -2, z: -2, ry: 0.6 },
    { look: kidLook(2), x: 4.2, z: 1.8, ry: -1.2 },
    { look: kidLook(4), x: 6.8, z: 1.8, ry: -2 },
  ]));
  const gullA = makeStork({ flying: true, scale: 0.5, coat: '#f7f7f2', beak: 'short', darkWings: false });
  const chick = makeChicken(); chick.g.position.set(-4.5, 0, 1.5); chick.g.rotation.y = 1.2;
  const goatKid = makeGoat({ kid: true }); goatKid.g.position.set(3.2, 0, 2.6); goatKid.g.rotation.y = -2.6;
  b.crits.push(gullA, chick, goatKid);
  for (const c of b.crits) ctx.root.add(c.g);

  let splashed = false;
  const duration = 16;
  return {
    duration,
    shots: [
      pushShot(0, 5, 5.5, 0.5, 1.2, 8, 4, 3.4),
      lowShot(5, 8.5, -6, 2.5, 5.5, 0.5),
      orbitShot(8.5, 12.5, 1, -2, 9, 0.3, 1.2, 2),
      craneShot(12.5, 16, 0, -3, 8, 2.6, 12, 6),
    ],
    start() {
      ctx.say(b.rigs[0]!, 'שלום', 3);
      ctx.sound('join');
    },
    update(t: number, dt: number) {
      idleCrowd(b.rigs, t, dt, 131);
      for (const c of b.crits) c.tick(t, dt);
      const a = t * 0.6;
      gullA.g.position.set(Math.cos(a) * 7, 7 + Math.sin(t) * 0.5, -5 + Math.sin(a) * 5);
      gullA.g.rotation.y = -a;
      jet.scale.set(1, 1 + Math.sin(t * 2.4) * 0.12, 1);
      if (t > 6 && !splashed) {
        splashed = true;
        b.rigs[2]!.playEmote('cheer');
        ctx.say(b.rigs[2]!, '!לחיים', 2.5);
        ctx.sound('win');
      }
      if (splashed) jet.scale.set(1.25, 1.7, 1.25);
    },
    dispose: finish(b, ctx, [jet], [jetMat]),
  };
}
