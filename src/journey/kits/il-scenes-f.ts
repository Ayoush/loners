// Israel kit scenes F (history: scroll cave + Masada sunrise).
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
};

// ---------- history 1: jars in the cave ----------

export function scrollCave(ctx: SceneCtx): StagedScene {
  const b = bag();
  groundDisc(ctx.root, ctx.radius, '#c4a06a', b.geos);

  const jarPts = [
    new THREE.Vector2(0.05, 0), new THREE.Vector2(0.34, 0.06), new THREE.Vector2(0.44, 0.4),
    new THREE.Vector2(0.3, 0.8), new THREE.Vector2(0.32, 0.95), new THREE.Vector2(0.4, 1.0),
  ];
  const parts: Part[] = [
    { g: new THREE.BoxGeometry(14, 7, 3), c: '#a87f5a', m: M4(0, 3, -9) },
    { g: new THREE.BoxGeometry(14.2, 0.5, 0.4), c: '#8a6a45', m: M4(0, 4.4, -7.6) },
    { g: new THREE.BoxGeometry(14.2, 0.4, 0.4), c: '#c09a6a', m: M4(0, 2.2, -7.6) },
    { g: new THREE.CircleGeometry(1.6, 14), c: '#241a12', m: M4(-1.5, 1.7, -7.4) },
    { g: new THREE.DodecahedronGeometry(0.7, 0), c: '#8a6a4a', m: M4(1.8, 0.35, -6.5) },
    { g: new THREE.DodecahedronGeometry(0.5, 0), c: '#9a7a55', m: M4(-4, 0.25, -6.2) },
    { g: new THREE.DodecahedronGeometry(0.4, 0), c: '#b08a5e', m: M4(3.2, 0.2, -6.8) },
  ];
  const jars: Array<[number, number, number, boolean]> = [
    [-3.2, -5.2, 0, false], [-2.2, -5.4, 0.5, false], [-2.7, -4.5, 1.2, false], [0.5, -5.6, 0.2, true],
  ];
  for (const [x, z, ry, tipped] of jars) {
    parts.push({
      g: new THREE.LatheGeometry(jarPts, 10), c: '#b98a5a',
      m: tipped ? M4(x, 0.42, z, { ry, rz: Math.PI / 2 - 0.15 }) : M4(x, 0, z, { ry }),
    });
  }
  bakeStatic(ctx.root, parts, b.geos, { key: 'il-cave', cache });

  // The scroll rises out of the middle jar at the highlight.
  const scrollGeo = new THREE.CylinderGeometry(0.09, 0.09, 0.7, 8);
  b.geos.push(scrollGeo);
  const scrollMat = new THREE.MeshStandardMaterial({ color: '#e8d9b0', roughness: 0.9 });
  const scroll = new THREE.Mesh(scrollGeo, scrollMat);
  scroll.rotation.z = Math.PI / 2;
  scroll.position.set(-2.7, 0.4, -4.5);
  scroll.visible = false;
  ctx.root.add(scroll);

  b.rigs.push(...cast(ctx, [
    { look: kidLook(2), x: -2.7, z: -3, ry: Math.PI },
    { look: { base: 'grandma', coat: COATS.indigo, hat: '#f3e6cf', skin: SKIN.b }, x: 1.5, z: -3, ry: Math.PI + 0.3 },
  ]));
  const goat = makeGoat(); goat.g.position.set(2.5, 0, -4); goat.g.rotation.y = -0.8;
  const goatKid = makeGoat({ kid: true }); goatKid.g.position.set(-1, 0, -2.5); goatKid.g.rotation.y = 2.5;
  const chickA = makeChicken(); chickA.g.position.set(-4.6, 0, -1.2); chickA.g.rotation.y = 1;
  const chickB = makeChicken({ coat: '#e8dcc0' }); chickB.g.position.set(4.2, 0, -1); chickB.g.rotation.y = -2;
  b.crits.push(goat, goatKid, chickA, chickB);
  for (const c of b.crits) ctx.root.add(c.g);

  let found = false;
  const duration = 20;
  return {
    duration,
    shots: [
      pushShot(0, 6, -1.5, -6.5, 1.6, 10, 5, 0.1),
      lowShot(6, 10, -1, -2.6, -2.7, -4.8),
      orbitShot(10, 15, -1, -4, 8, 0.4, 1.6, 2),
      craneShot(15, 20, 0, -5, 9, 2.6, 13, 7),
    ],
    start() {
      ctx.say(b.rigs[0]!, 'שלום', 3);
      ctx.sound('join');
    },
    update(t: number, dt: number) {
      idleCrowd(b.rigs, t, dt, 91);
      for (const c of b.crits) c.tick(t, dt);
      // The boy peers into the jar, then lifts the scroll high.
      if (t < 9) {
        b.rigs[0]!.root.position.z = -3 - Math.min(1, t / 6) * 1.1;
        b.rigs[0]!.root.rotation.x = Math.min(1, t / 6) * 0.25;
      } else {
        b.rigs[0]!.root.rotation.x = 0;
      }
      if (t > 9 && !found) {
        found = true;
        scroll.visible = true;
        b.rigs[0]!.playEmote('cheer');
        ctx.say(b.rigs[0]!, '!מגילה', 3);
        ctx.sound('win');
      }
      if (found) {
        const k = Math.min(1, (t - 9) / 2.5);
        scroll.position.y = 0.4 + k * 0.9;
        scroll.position.z = -4.5 + k * 0.35;
        scroll.rotation.y = k * 4;
      }
    },
    dispose: finish(b, ctx, [scroll], [scrollMat]),
  };
}

// ---------- history 2: sunrise on Masada ----------

export function masadaSunrise(ctx: SceneCtx): StagedScene {
  const b = bag();
  groundDisc(ctx.root, ctx.radius, '#c4a06a', b.geos);

  const parts: Part[] = [
    { g: new THREE.CylinderGeometry(4.2, 5.2, 3.4, 9), c: '#a87f5a', m: M4(0, 1.7, -8) },
    { g: new THREE.BoxGeometry(3.2, 0.9, 0.4), c: '#c9a06a', m: M4(-1, 3.85, -8.6) },
    { g: new THREE.BoxGeometry(0.4, 0.9, 3), c: '#c9a06a', m: M4(-2.4, 3.85, -8) },
    { g: new THREE.CylinderGeometry(0.22, 0.26, 1.6, 8), c: '#d9b87a', m: M4(0.8, 4.2, -8.2) },
    { g: new THREE.CylinderGeometry(0.22, 0.26, 1.6, 8), c: '#d9b87a', m: M4(1.8, 4.2, -8.2) },
    // Switchback path up the rock.
    { g: new THREE.BoxGeometry(3.4, 0.12, 0.7), c: '#8a6a4a', m: M4(-3.5, 0.5, -4.6, { ry: 0.5 }) },
    { g: new THREE.BoxGeometry(3.4, 0.12, 0.7), c: '#8a6a4a', m: M4(-1.5, 1.6, -5.6, { ry: -0.4 }) },
    { g: new THREE.BoxGeometry(3.4, 0.12, 0.7), c: '#8a6a4a', m: M4(0, 2.7, -6.4, { ry: 0.4 }) },
    { g: new THREE.DodecahedronGeometry(1.1, 0), c: '#9a7a55', m: M4(6, 0.5, -5, { s: 1, sy: 0.7 }) },
  ];
  bakeStatic(ctx.root, parts, b.geos, { key: 'il-masada', cache });

  // The sun climbs during the scene.
  const sunGeo = new THREE.CircleGeometry(1.4, 20);
  b.geos.push(sunGeo);
  const sun = new THREE.Mesh(sunGeo, glowMat('#ffb347'));
  sun.position.set(6.5, 1.2, -13);
  ctx.root.add(sun);

  b.rigs.push(...cast(ctx, [
    { look: kidLook(0), x: -3.5, z: -3.4, ry: 2.6 },
    { look: { base: 'fisher', coat: COATS.marigold, hat: 'none', skin: SKIN.c }, x: -1.5, z: -4.4, ry: 2.8 },
    { look: { base: 'sailor', coat: COATS.teal, hat: '#23395d', skin: SKIN.a }, x: 0.5, z: -3.2, ry: -2.9 },
  ]));
  const ibexA = makeIbex(); ibexA.g.position.set(-1.5, 3.4, -8); ibexA.g.rotation.y = 0.5;
  const ibexKid = makeIbex({ kid: true }); ibexKid.g.position.set(0.2, 3.4, -8.4); ibexKid.g.rotation.y = -0.6;
  const dove = makeStork({ perched: true, scale: 0.5, coat: '#f7f7f2', beak: 'short', darkWings: false });
  dove.g.position.set(-1, 4.35, -8.6);
  dove.g.rotation.y = 0.6;
  b.crits.push(ibexA, ibexKid, dove);
  for (const c of b.crits) ctx.root.add(c.g);

  let waved = false;
  const duration = 22;
  return {
    duration,
    shots: [
      craneShot(0, 7, 2, -8, 9, 2.4, 15, 8),
      trackShot(7, 12, -6, 2, 1.5, 2, -1, -5),
      orbitShot(12, 17, 0, -6, 11, 0.4, 1.3, 4.6, 3.6),
      lowShot(17, 22, -4, 0.5, 6.5, -10),
    ],
    start() {
      ctx.say(b.rigs[0]!, 'שלום', 3);
      ctx.sound('join');
    },
    update(t: number, dt: number) {
      for (const c of b.crits) c.tick(t, dt);
      // Sunrise: the disc climbs and warms over the first ten seconds.
      sun.position.y = 1.2 + Math.min(1, t / 10) * 4.5;
      // Climbers wind up the path, then wave from the top.
      const k = Math.min(1, t / 14);
      const spots: Array<[number, number, number]> = [
        [-3.5 + k * 2.2, -3.4 - k * 2.4, 0.5 + k * 2.9],
        [-1.5 + k * 1.2, -4.4 - k * 1.8, 0.5 + k * 2.9],
        [0.5 - k * 0.8, -3.2 - k * 2.8, 0.5 + k * 2.9],
      ];
      b.rigs.forEach((r, i) => {
        const [x, z, y] = spots[i]!;
        r.root.position.set(x, y, z);
        r.update(t + i, dt, k < 1 ? WALK : 0);
      });
      if (k >= 1 && !waved) {
        waved = true;
        b.rigs[0]!.playEmote('wave');
        ctx.say(b.rigs[2]!, '!בוקר טוב', 2);
        ctx.sound('win');
      }
    },
    dispose: finish(b, ctx, [sun], []),
  };
}
