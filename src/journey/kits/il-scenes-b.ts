// Israel kit scenes B: traditions (Friday table + Purim parade),
// food (hummus + market tasting), history (scroll cave + Masada sunrise).
import * as THREE from 'three';
import type { SceneCtx, StagedScene } from '../kit-types.ts';
import { WALK } from '../../shared/protocol.ts';
import {
  COATS, M4, SKIN, cast, craneShot, glowMat, groundDisc,
  idleCrowd, lowShot, orbitShot, pushShot, bakeStatic, trackShot, type Part,
} from './il-clay.ts';
import { makeChicken, makeGoat, makeIbex, makeStork } from './il-animals.ts';
import { bag, kidLook, release, type Bag } from './il-scenes-a.ts';

const cache = new Map<string, THREE.BufferGeometry>();

function finish(b: Bag, ctx: SceneCtx, extra: THREE.Object3D[], mats: THREE.Material[]): () => void {
  return () => {
    for (const o of extra) ctx.root.remove(o);
    for (const m of mats) m.dispose();
    release(ctx, b);
  };
}

// ---------- traditions 1: the Friday table ----------

export function fridayTable(ctx: SceneCtx): StagedScene {
  const b = bag();
  groundDisc(ctx.root, ctx.radius, '#d9c48f', b.geos);

  const parts: Part[] = [
    { g: new THREE.BoxGeometry(6.4, 0.22, 1.8), c: '#fbf4e4', m: M4(0, 1.0, -3) },
    { g: new THREE.BoxGeometry(0.3, 1.0, 1.5), c: '#8a5a34', m: M4(-2.8, 0.5, -3) },
    { g: new THREE.BoxGeometry(0.3, 1.0, 1.5), c: '#8a5a34', m: M4(2.8, 0.5, -3) },
    { g: new THREE.BoxGeometry(6.0, 0.18, 0.5), c: '#8a5a34', m: M4(0, 0.5, -1.6) },
    { g: new THREE.BoxGeometry(6.0, 0.18, 0.5), c: '#8a5a34', m: M4(0, 0.5, -4.4) },
  ];
  // Braided challah: three golden twists.
  for (let i = -1; i <= 1; i++) {
    parts.push({ g: new THREE.SphereGeometry(0.3, 10, 8), c: '#d89a3e', m: M4(i * 0.42, 1.28, -3, { s: 1, sy: 0.75, sz: 1.5 }) });
  }
  for (let i = 0; i < 5; i++) {
    parts.push({ g: new THREE.CylinderGeometry(0.22, 0.22, 0.04, 10), c: '#fbf4e4', m: M4(-2.2 + i * 1.1, 1.13, -2.4) });
    parts.push({ g: new THREE.CylinderGeometry(0.09, 0.07, 0.22, 8), c: '#7a3b5a', m: M4(-2.2 + i * 1.1, 1.25, -3.7) });
  }
  // Candlesticks.
  for (const sx of [-1.2, 1.2]) {
    parts.push({ g: new THREE.CylinderGeometry(0.09, 0.14, 0.7, 8), c: '#b8b8c0', m: M4(sx, 1.45, -3) });
  }
  bakeStatic(ctx.root, parts, b.geos, { key: 'il-friday', cache });

  // Flames light at the highlight.
  const flameGeo = new THREE.SphereGeometry(0.09, 8, 6);
  b.geos.push(flameGeo);
  const flames: THREE.Mesh[] = [];
  for (const sx of [-1.2, 1.2]) {
    const f = new THREE.Mesh(flameGeo, glowMat());
    f.position.set(sx, 1.95, -3);
    f.scale.setScalar(0.01);
    ctx.root.add(f);
    flames.push(f);
  }

  b.rigs.push(...cast(ctx, [
    { look: { base: 'fisher', coat: COATS.indigo, hat: 'none', skin: SKIN.a }, x: -2, z: -1.2, ry: Math.PI },
    { look: { base: 'grandma', coat: COATS.plum, hat: 'none', skin: SKIN.b }, x: 0, z: -1.2, ry: Math.PI },
    { look: { base: 'sailor', coat: COATS.teal, hat: '#f2a33a', skin: SKIN.c }, x: 0, z: -4.6, ry: 0 },
  ]));
  const chick = makeChicken({ coat: '#e8dcc0' }); chick.g.position.set(1.5, 0, -0.5);
  const chickB = makeChicken(); chickB.g.position.set(-1.5, 0, 0.2); chickB.g.rotation.y = 1.8;
  const chickC = makeChicken({ coat: '#8a6a45' }); chickC.g.position.set(0.5, 0, 0.8); chickC.g.rotation.y = 2.6;
  b.crits.push(chick, chickB, chickC);
  ctx.root.add(chick.g);
  ctx.root.add(chickB.g);
  ctx.root.add(chickC.g);

  let lit = false;
  let blessed = false;
  const duration = 20;
  return {
    duration,
    shots: [
      craneShot(0, 6, 0, -2.5, 8, 2.2, 13, 6),
      pushShot(6, 10, 0, -3, 1.6, 8, 3.6, 0.2),
      orbitShot(10, 15, 0, -2.4, 9, 0.2, 1.2, 2.4),
      lowShot(15, 20, 3.4, 0.5, 0, -3),
    ],
    start() {
      for (const r of [b.rigs[0]!, b.rigs[1]!]) r.playEmote('sit');
      ctx.say(b.rigs[0]!, 'שלום', 3);
      ctx.sound('join');
    },
    update(t: number, dt: number) {
      idleCrowd(b.rigs, t, dt, 51);
      chick.tick(t, dt);
      if (t > 3 && !lit) {
        lit = true;
        ctx.sound('click');
        ctx.say(b.rigs[2]!, 'שבת שלום', 4);
      }
      if (lit) {
        const s = Math.min(1, (t - 3) / 1.5);
        for (const f of flames) {
          f.scale.setScalar(Math.max(0.01, s * (1 + Math.sin(t * 11 + f.position.x) * 0.15)));
          f.scale.y = Math.max(0.01, s * 1.4 * (1 + Math.sin(t * 13) * 0.12));
        }
      }
      if (t > 14 && !blessed) {
        blessed = true;
        b.rigs[2]!.playEmote('cheer');
        ctx.say(b.rigs[1]!, '!לחיים', 2.5);
        ctx.sound('win');
      }
    },
    dispose: finish(b, ctx, flames, []),
  };
}

// ---------- traditions 2: booths and costumes (sukkah + Purim dance) ----------

export function purimParade(ctx: SceneCtx): StagedScene {
  const b = bag();
  groundDisc(ctx.root, ctx.radius, '#c9b183', b.geos);

  const parts: Part[] = [];
  // Sukkah at the side: posts, palm-branch roof, hanging oranges.
  for (const [px, pz] of [[-8, -6], [-5, -6], [-8, -3.5], [-5, -3.5]]) {
    parts.push({ g: new THREE.BoxGeometry(0.22, 2.6, 0.22), c: '#8a5a34', m: M4(px, 1.3, pz) });
  }
  for (let i = 0; i < 6; i++) {
    parts.push({ g: new THREE.BoxGeometry(0.5, 0.1, 3.2), c: '#4d7a44', m: M4(-7.7 + i * 0.65, 2.7, -4.75, { ry: 0.15 * (i % 2 ? 1 : -1) }) });
  }
  for (let i = 0; i < 5; i++) {
    parts.push({ g: new THREE.SphereGeometry(0.11, 7, 6), c: '#e8862e', m: M4(-7.6 + i * 0.6, 2.35, -4.4 + (i % 2) * 0.4) });
  }
  // Drum and parcel basket centre-side.
  parts.push({ g: new THREE.CylinderGeometry(0.42, 0.42, 0.5, 12), c: '#c8443a', m: M4(4.6, 0.6, -2, { rx: 0.2 }) });
  parts.push({ g: new THREE.CylinderGeometry(0.44, 0.44, 0.06, 12), c: '#fbf4e4', m: M4(4.6, 0.86, -2.02) });
  parts.push({ g: new THREE.BoxGeometry(1.1, 0.5, 0.8), c: '#a8763e', m: M4(-3.4, 0.25, 1.5, { ry: 0.4 }) });
  for (let i = 0; i < 3; i++) {
    parts.push({ g: new THREE.BoxGeometry(0.3, 0.3, 0.3), c: ['#c8443a', '#f2a33a', '#1f7a8c'][i]!, m: M4(-3.7 + i * 0.35, 0.65, 1.4, { ry: i }) });
  }
  bakeStatic(ctx.root, parts, b.geos, { key: 'il-purim', cache });

  // One gift box tossed hand to hand at the highlight.
  const giftGeo = new THREE.BoxGeometry(0.35, 0.35, 0.35);
  b.geos.push(giftGeo);
  const giftMat = new THREE.MeshStandardMaterial({ color: '#c8443a', roughness: 0.8 });
  const gift = new THREE.Mesh(giftGeo, giftMat);
  gift.castShadow = true;
  gift.position.set(-3.4, 0.8, 1.5);
  ctx.root.add(gift);

  b.rigs.push(...cast(ctx, [
    { look: kidLook(0), x: 2.2, z: -1, ry: Math.PI },
    { look: kidLook(2), x: -2.2, z: -1, ry: Math.PI },
    { look: kidLook(4), x: 0, z: 1.2, ry: Math.PI },
    { look: { base: 'fisher', coat: COATS.marigold, hat: 'none', skin: SKIN.b }, x: 4.6, z: -3.2, ry: -0.6 },
  ]));
  const chick = makeChicken(); chick.g.position.set(0.7, 0, -1); chick.g.rotation.y = 0.7;
  const chickB = makeChicken({ coat: '#e8dcc0' }); chickB.g.position.set(-0.7, 0, -0.6); chickB.g.rotation.y = -0.9;
  b.crits.push(chick, chickB);
  ctx.root.add(chick.g);
  ctx.root.add(chickB.g);

  let tossed = false;
  const duration = 22;
  return {
    duration,
    shots: [
      orbitShot(0, 8, 0, -1, 8, 0.2, 1.2, 2.2),
      lowShot(8, 12, -4.5, 2.5, 0, -1),
      pushShot(12, 16, 0, -1, 1.2, 8, 4, 0.9),
      craneShot(16, 22, -2, -2, 9, 2.6, 13, 7),
    ],
    start() {
      for (let i = 0; i < 3; i++) b.rigs[i]!.playEmote('dance');
      ctx.say(b.rigs[0]!, ctx.phrase.local, 3);
      ctx.sound('join');
    },
    update(t: number, dt: number) {
      idleCrowd([b.rigs[3]!], t, dt, 61);
      chick.tick(t, dt);
      chickB.tick(t, dt);
      // The circle dances; it spins faster for the highlight.
      const speed = t > 8 && t < 15 ? 1.6 : 0.7;
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2 + t * speed + 61;
        const r = b.rigs[i]!;
        r.root.position.set(Math.cos(a) * 2.5, 0, -1 + Math.sin(a) * 2.5);
        r.root.rotation.y = a + Math.PI / 2;
        r.update(t + i, dt, 2.2);
      }
      // Drummer bounces.
      b.rigs[3]!.root.position.y = Math.abs(Math.sin(t * 5)) * 0.08;
      b.rigs[3]!.update(t, dt, 0);
      if (t > 8 && !tossed) {
        tossed = true;
        ctx.sound('win');
        ctx.say(b.rigs[3]!, '!חג שמח', 2.5);
      }
      if (tossed) {
        const k = (t - 8) * 0.9;
        const a0 = k * 1.6 + 61, a1 = (k + 0.5) * 1.6 + 61;
        const x0 = Math.cos(a0) * 2.5, z0 = -1 + Math.sin(a0) * 2.5;
        const x1 = Math.cos(a1) * 2.5, z1 = -1 + Math.sin(a1) * 2.5;
        const f = (k * 2) % 1;
        gift.position.set(x0 + (x1 - x0) * f, 1.4 + Math.sin(f * Math.PI) * 1.1, z0 + (z1 - z0) * f);
        gift.rotation.y = t * 3;
      }
    },
    dispose: finish(b, ctx, [gift], [giftMat]),
  };
}

// ---------- food 1: the hummus bowl ----------

export function hummusBowl(ctx: SceneCtx): StagedScene {
  const b = bag();
  groundDisc(ctx.root, ctx.radius, '#d9c48f', b.geos);

  const bowlPts = [
    new THREE.Vector2(0.15, 0), new THREE.Vector2(0.9, 0.06), new THREE.Vector2(1.2, 0.35),
    new THREE.Vector2(1.28, 0.62),
  ];
  const parts: Part[] = [
    { g: new THREE.CylinderGeometry(1.1, 1.3, 0.9, 12), c: '#8a5a34', m: M4(0, 0.45, -3) },
    { g: new THREE.LatheGeometry(bowlPts, 16), c: '#2f7d8c', m: M4(0, 0.9, -3) },
    { g: new THREE.CircleGeometry(1.05, 16), c: '#e8d9b0', m: M4(0, 1.32, -3, { rx: -Math.PI / 2 }) },
    { g: new THREE.TorusGeometry(0.55, 0.07, 8, 18), c: '#c9962e', m: M4(0, 1.36, -3, { rx: Math.PI / 2 }) },
    // Pita oven: clay dome with a dark mouth.
    { g: new THREE.SphereGeometry(1.5, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), c: '#b98a5a', m: M4(-6.5, 0, -4) },
    { g: new THREE.CircleGeometry(0.55, 12), c: '#2b2018', m: M4(-6.5, 0.75, -2.52) },
    { g: new THREE.CylinderGeometry(0.25, 0.3, 0.8, 8), c: '#8a6a45', m: M4(-6.5, 1.8, -4.3) },
  ];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    parts.push({ g: new THREE.SphereGeometry(0.09, 7, 6), c: '#d8b84a', m: M4(Math.cos(a) * 0.5, 1.36, -3 + Math.sin(a) * 0.5) });
  }
  bakeStatic(ctx.root, parts, b.geos, { key: 'il-hummus', cache });

  // Fire glow breathing in the oven mouth.
  const glowGeo = new THREE.CircleGeometry(0.45, 12);
  b.geos.push(glowGeo);
  const ovenGlow = new THREE.Mesh(glowGeo, glowMat('#ff8a3a'));
  ovenGlow.position.set(-6.5, 0.75, -2.51);
  ctx.root.add(ovenGlow);

  b.rigs.push(...cast(ctx, [
    { look: { base: 'fisher', coat: COATS.marigold, hat: 'none', skin: SKIN.a }, x: 0.5, z: -4.6, ry: 0 },
    { look: { base: 'grandma', coat: COATS.plum, hat: 'none', skin: SKIN.b }, x: -0.5, z: -1.4, ry: Math.PI },
    { look: kidLook(3), x: -2, z: -1.2, ry: Math.PI - 0.3 },
    { look: { base: 'sailor', coat: COATS.teal, hat: '#23395d', skin: SKIN.c }, x: -5.2, z: -2.4, ry: 0.6 },
  ]));
  const chickA = makeChicken(); chickA.g.position.set(4, 0, -0.5);
  const chickB = makeChicken({ coat: '#e8dcc0' }); chickB.g.position.set(-3.5, 0, 0.2); chickB.g.rotation.y = 2.5;
  b.crits.push(chickA, chickB);
  for (const c of b.crits) ctx.root.add(c.g);

  let dipped = false;
  const duration = 18;
  return {
    duration,
    shots: [
      pushShot(0, 6, 0, -3, 1.4, 7, 3.2, 0.5),
      orbitShot(6, 10, -4, -3, 8, 5.8, 6.6, 2),
      lowShot(10, 14, 2.8, -0.6, 0, -3),
      craneShot(14, 18, 0, -2.5, 8, 2.6, 12, 6),
    ],
    start() {
      b.rigs[1]!.playEmote('sit');
      b.rigs[2]!.playEmote('sit');
      ctx.say(b.rigs[0]!, ctx.phrase.local, 3);
      ctx.sound('join');
    },
    update(t: number, dt: number) {
      idleCrowd([b.rigs[0]!, b.rigs[3]!], t, dt, 71);
      b.rigs[1]!.update(t, dt, 0);
      b.rigs[2]!.update(t, dt, 0);
      for (const c of b.crits) c.tick(t, dt);
      ovenGlow.scale.setScalar(1 + Math.sin(t * 7) * 0.12);
      if (t > 8 && !dipped) {
        dipped = true;
        ctx.say(b.rigs[2]!, '!בתיאבון', 2.5);
        ctx.sound('win');
      }
      // The kid dips pita and hops; the table laughs along.
      if (dipped) b.rigs[2]!.root.position.y = Math.max(0, 0.3 - (t - 8) * 0.35);
    },
    dispose: finish(b, ctx, [ovenGlow], []),
  };
}

// ---------- food 2: taste everything twice ----------

export function tasteTwice(ctx: SceneCtx): StagedScene {
  const b = bag();
  groundDisc(ctx.root, ctx.radius, '#cbb26a', b.geos);

  const parts: Part[] = [
    { g: new THREE.BoxGeometry(4.2, 0.25, 2), c: '#8a5a34', m: M4(0, 1.0, -4) },
    { g: new THREE.BoxGeometry(0.3, 1.0, 1.8), c: '#6b4a30', m: M4(-1.8, 0.5, -4) },
    { g: new THREE.BoxGeometry(0.3, 1.0, 1.8), c: '#6b4a30', m: M4(1.8, 0.5, -4) },
    { g: new THREE.BoxGeometry(4.6, 0.12, 2.4), c: '#fbf4e4', m: M4(0, 2.6, -4, { rz: -0.1 }) },
  ];
  // Halva slabs, bourekas tray, date mounds.
  const halva: Array<[string, number]> = [['#f3e6cf', -1.3], ['#e8b84a', -0.5], ['#c98a8a', 0.3]];
  for (const [c, x] of halva) {
    parts.push({ g: new THREE.BoxGeometry(0.6, 0.35, 0.8), c, m: M4(x, 1.3, -4) });
  }
  parts.push({ g: new THREE.BoxGeometry(1.2, 0.08, 0.8), c: '#b8b8c0', m: M4(1.3, 1.16, -4) });
  for (let i = 0; i < 6; i++) {
    parts.push({ g: new THREE.SphereGeometry(0.11, 7, 6), c: '#d89a3e', m: M4(0.95 + (i % 3) * 0.35, 1.26, -4.2 + Math.floor(i / 3) * 0.4, { s: 1, sy: 0.6 }) });
  }
  for (let i = 0; i < 7; i++) {
    parts.push({
      g: new THREE.SphereGeometry(0.1, 7, 6), c: '#5e2f1e',
      m: M4(-1.5 + (i % 4) * 0.22, 1.2 + Math.floor(i / 4) * 0.16, -3.3 + (i % 2) * 0.2),
    });
  }
  bakeStatic(ctx.root, parts, b.geos, { key: 'il-taste', cache });

  b.rigs.push(...cast(ctx, [
    { look: { base: 'sailor', coat: COATS.teal, hat: 'none', skin: SKIN.d }, x: 0, z: -5.4, ry: 0 },
    { look: { base: 'grandma', coat: COATS.kumkum, hat: 'none', skin: SKIN.b }, x: -1.2, z: -2, ry: Math.PI },
    { look: kidLook(0), x: 0.4, z: -1.8, ry: Math.PI + 0.2 },
    { look: { base: 'fisher', coat: COATS.olive, hat: '#f2a33a', skin: SKIN.a }, x: 1.8, z: -2.2, ry: Math.PI - 0.3 },
  ]));
  const chick = makeChicken(); chick.g.position.set(-3.5, 0, -1);
  b.crits.push(chick);
  ctx.root.add(chick.g);

  let pressed = false;
  const duration = 16;
  return {
    duration,
    shots: [
      trackShot(0, 5, -7, 3, 2.5, 2.2, 0, -4),
      pushShot(5, 9, 0.5, -3, 1.4, 8, 4.5, 0.25),
      orbitShot(9, 13, 0, -3, 8, -0.6, 0.5, 2),
      craneShot(13, 16, 0, -2.5, 7, 2.4, 11, 6),
    ],
    start() {
      ctx.say(b.rigs[0]!, ctx.phrase.local, 3);
      ctx.sound('join');
    },
    update(t: number, dt: number) {
      idleCrowd(b.rigs, t, dt, 81);
      chick.tick(t, dt);
      if (t > 7 && !pressed) {
        pressed = true;
        b.rigs[0]!.playEmote('cheer');
        b.rigs[1]!.playEmote('cheer');
        b.rigs[2]!.playEmote('cheer');
        ctx.say(b.rigs[1]!, '!פעמיים', 2.5);
        ctx.sound('win');
      }
    },
    dispose: finish(b, ctx, [], []),
  };
}
