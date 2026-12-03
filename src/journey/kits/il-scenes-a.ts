// Israel kit scenes A: welcome (cliffs + market), languages (school + sign),
// diversity (terraces + two kitchens). All budgets: <=40 calls, <=90k tris.
import * as THREE from 'three';
import type { CharacterRig } from '../../contract.ts';
import type { SceneCtx, StagedScene } from '../kit-types.ts';
import {
  COATS, M4, SKIN, boardTexture, cast, clayMat, craneShot, groundDisc,
  idleCrowd, lowShot, orbitShot, pushShot, bakeStatic, trackShot,
} from './il-clay.ts';
import { makeChicken, makeGoat, makeIbex, makeStork, type Critter } from './il-animals.ts';

export interface Bag {
  rigs: CharacterRig[]; crits: Critter[]; geos: THREE.BufferGeometry[]; texs: THREE.CanvasTexture[];
}
export function bag(): Bag { return { rigs: [], crits: [], geos: [], texs: [] }; }
export function release(ctx: SceneCtx, b: Bag): void {
  for (const r of b.rigs) { ctx.root.remove(r.root); r.dispose(); }
  for (const c of b.crits) { ctx.root.remove(c.g); c.dispose(); }
  for (const g of b.geos) g.dispose();
  for (const t of b.texs) t.dispose();
}

const cache = new Map<string, THREE.BufferGeometry>();

export function kidLook(i: number) {
  const coats = [COATS.marigold, COATS.teal, COATS.plum, COATS.leaf, COATS.kumkum];
  const skins = [SKIN.a, SKIN.b, SKIN.c, SKIN.d];
  return { base: 'kid' as const, coat: coats[i % coats.length]!, hat: 'none', skin: skins[i % skins.length]! };
}

// ---------- welcome 1: ibex cliffs + storks landing ----------

export function welcomeCliffs(ctx: SceneCtx): StagedScene {
  const b = bag();
  const R = ctx.radius;
  groundDisc(ctx.root, R, '#7a9a4a', b.geos);

  // Desert rocks left, green landing patch right: one merged static.
  bakeStatic(ctx.root, [
    { g: new THREE.DodecahedronGeometry(2.2, 0), c: '#b09a78', m: M4(-7.5, 0.7, -5, { ry: 0.7, s: 1, sy: 0.75 }) },
    { g: new THREE.DodecahedronGeometry(1.5, 0), c: '#9a8468', m: M4(-4.5, 0.5, -6.5, { ry: 2, s: 1, sy: 0.7 }) },
    { g: new THREE.DodecahedronGeometry(1.1, 0), c: '#c0a888', m: M4(-6, 1.9, -5.4, { ry: 1 }) },
    { g: new THREE.CylinderGeometry(4.5, 4.5, 0.12, 20), c: '#4d7a44', m: M4(5.5, 0.06, -4) },
    { g: new THREE.IcosahedronGeometry(0.55, 1), c: '#3d7a3a', m: M4(2.5, 0.3, -6, { s: 1, sy: 0.7 }) },
    { g: new THREE.IcosahedronGeometry(0.45, 1), c: '#69a84f', m: M4(8.5, 0.25, -5.5, { s: 1, sy: 0.7 }) },
    { g: new THREE.IcosahedronGeometry(0.4, 1), c: '#4d7a44', m: M4(-1, 0.2, -8) },
  ], b.geos, { key: 'il-cliff', cache });

  const ibexA = makeIbex(); ibexA.g.position.set(-7.2, 1.5, -5.2); ibexA.g.rotation.y = 0.4;
  const ibexB = makeIbex({ coat: '#84744f' }); ibexB.g.position.set(-4.6, 1.0, -6.4); ibexB.g.rotation.y = -0.3;
  const ibexKid = makeIbex({ kid: true }); ibexKid.g.position.set(-5.8, 2.6, -5.4); ibexKid.g.rotation.y = 0.9;
  const storkFly = makeStork({ flying: true }); storkFly.g.position.set(0, 9, -6);
  const storkGround = makeStork(); storkGround.g.position.set(4.6, 0, -3.4); storkGround.g.rotation.y = -0.6;
  b.crits.push(ibexA, ibexB, ibexKid, storkFly, storkGround);
  for (const c of b.crits) ctx.root.add(c.g);

  b.rigs.push(...cast(ctx, [
    { look: kidLook(0), x: 1.5, z: 3.5, ry: -0.4 },
    { look: { base: 'grandma', coat: COATS.indigo, hat: '#f3e6cf', skin: SKIN.b }, x: 3.2, z: 4.2, ry: -0.2 },
  ]));

  const land = new THREE.Vector3(6.2, 0, -3.2);
  let said = false;
  const duration = 20;
  return {
    duration,
    shots: [
      craneShot(0, 6, -2, -4, 9, 2.4, 16, 7),
      pushShot(6, 12, 6, -3.4, 0.6, 9, 4.5, 0.4),
      lowShot(12, 16, -3.5, -3.2, -6, -5.4),
      orbitShot(16, 20, 0, -3, 11, 0.3, 1.4, 3),
    ],
    start() {
      ctx.say(b.rigs[0]!, ctx.phrase.local, 4);
      ctx.sound('join');
      b.rigs[0]!.playEmote('wave');
      b.rigs[1]!.playEmote('wave');
    },
    update(t: number, dt: number) {
      idleCrowd(b.rigs, t, dt, 3);
      for (const c of b.crits) c.tick(t, dt);
      // The flyer circles down and lands beside its friend (the highlight).
      const k = Math.min(1, Math.max(0, (t - 4) / 4));
      const e = k * k * (3 - 2 * k);
      const ang = 2.2 - t * 0.55;
      const cx = 1 + Math.cos(ang) * (7 - e * 3);
      const cz = -4 + Math.sin(ang) * (3 - e * 1.5);
      storkFly.g.position.set(
        cx * (1 - e) + land.x * e,
        9 - e * 8.4 + Math.sin(t * 3) * 0.15 * (1 - e),
        cz * (1 - e) + land.z * e,
      );
      storkFly.g.rotation.y = -ang;
      if (t > 12 && !said) {
        said = true;
        ctx.say(b.rigs[1]!, 'ברוכים הבאים', 3);
        ctx.sound('win');
      }
    },
    dispose() { release(ctx, b); },
  };
}

// ---------- welcome 2: the Friday market wakes ----------

export function marketWakes(ctx: SceneCtx): StagedScene {
  const b = bag();
  const R = ctx.radius;
  groundDisc(ctx.root, R, '#cbb26a', b.geos);

  // Two stalls + crates + jars: one merged static.
  const stallParts: import('./il-clay.ts').Part[] = [];
  for (const sx of [-4.5, 4.5]) {
    for (const [px, pz] of [[-1.4, -0.8], [1.4, -0.8], [-1.4, 0.8], [1.4, 0.8]]) {
      stallParts.push({ g: new THREE.CylinderGeometry(0.07, 0.09, 2.4, 6), c: '#6b4a30', m: M4(sx + px, 1.2, -4 + pz) });
    }
    stallParts.push({ g: new THREE.BoxGeometry(3.4, 0.25, 2.2), c: '#8a5a34', m: M4(sx, 1.05, -4) });
    for (let i = 0; i < 5; i++) {
      stallParts.push({
        g: new THREE.BoxGeometry(0.7, 0.12, 2.4), c: i % 2 ? '#fbf4e4' : '#c8443a',
        m: M4(sx - 1.4 + i * 0.7, 2.5, -4, { rz: -0.12 }),
      });
    }
    for (let i = 0; i < 3; i++) {
      stallParts.push({ g: new THREE.BoxGeometry(0.7, 0.5, 0.7), c: '#a8763e', m: M4(sx - 1 + i * 1, 0.25, -2.2, { ry: i * 0.3 }) });
    }
  }
  const fruits: Array<[number, number, number, string]> = [
    [-5.2, 1.35, -4, '#e8742a'], [-4.6, 1.35, -4.2, '#e8742a'], [3.8, 1.35, -4, '#7cc243'],
    [4.4, 1.35, -3.8, '#e8b84a'], [-4.9, 1.7, -4.1, '#c8402e'],
  ];
  for (const [x, y, z, c] of fruits) {
    stallParts.push({ g: new THREE.SphereGeometry(0.16, 8, 6), c, m: M4(x, y, z) });
  }
  for (let i = 0; i < 3; i++) {
    stallParts.push({ g: new THREE.CylinderGeometry(0.32, 0.22, 0.8, 9), c: '#b98a5a', m: M4(-8.5 + i * 0.9, 0.4, -1.5) });
  }
  bakeStatic(ctx.root, stallParts, b.geos, { key: 'il-market', cache });

  b.rigs.push(...cast(ctx, [
    { look: { base: 'fisher', coat: COATS.marigold, hat: '#23395d', skin: SKIN.a }, x: -4.5, z: -5.5, ry: 0 },
    { look: { base: 'sailor', coat: COATS.teal, hat: 'none', skin: SKIN.d }, x: -3.4, z: -1.6, ry: Math.PI },
    { look: { base: 'grandma', coat: COATS.plum, hat: 'none', skin: SKIN.b }, x: 4.6, z: -1.8, ry: Math.PI },
    { look: kidLook(2), x: 3.4, z: -0.6, ry: Math.PI - 0.4 },
  ]));
  const chickA = makeChicken(); chickA.g.position.set(-1.5, 0, -2.5);
  const chickB = makeChicken({ coat: '#e8dcc0' }); chickB.g.position.set(6.5, 0, -1.2); chickB.g.rotation.y = 2;
  b.crits.push(chickA, chickB);
  for (const c of b.crits) ctx.root.add(c.g);

  let handed = false;
  const duration = 18;
  return {
    duration,
    shots: [
      trackShot(0, 5, -9, 2, 2.5, 2.4, 0, -4),
      pushShot(5, 10, 3.6, -1.2, 0.9, 8, 4, 0.3),
      orbitShot(10, 14, 0, -3, 9, -0.4, 0.6, 2.2),
      craneShot(14, 18, 0, -3, 8, 2.6, 13, 6.5),
    ],
    start() {
      ctx.say(b.rigs[0]!, ctx.phrase.local, 3);
      ctx.sound('join');
    },
    update(t: number, dt: number) {
      idleCrowd(b.rigs, t, dt, 7);
      for (const c of b.crits) c.tick(t, dt);
      // Shoppers lean in; the tomato handoff (highlight) at t=8.
      b.rigs[1]!.root.position.z = -1.6 - Math.min(1, t / 5) * 0.7;
      b.rigs[2]!.root.position.z = -1.8 - Math.min(1, t / 6) * 0.6;
      if (t > 8 && !handed) {
        handed = true;
        ctx.say(b.rigs[3]!, 'תודה', 3);
        ctx.sound('win');
      }
      // The kid hops once with joy, no emote icon needed.
      b.rigs[3]!.root.position.y = handed ? Math.max(0, 0.35 - (t - 8) * 0.45) : 0;
    },
    dispose() { release(ctx, b); },
  };
}

// ---------- languages 1: the school gate ----------

export function schoolGate(ctx: SceneCtx): StagedScene {
  const b = bag();
  const R = ctx.radius;
  groundDisc(ctx.root, R, '#d9c48f', b.geos);

  bakeStatic(ctx.root, [
    { g: new THREE.BoxGeometry(0.7, 3.4, 0.7), c: '#efe6d2', m: M4(-2.2, 1.7, -5) },
    { g: new THREE.BoxGeometry(0.7, 3.4, 0.7), c: '#efe6d2', m: M4(2.2, 1.7, -5) },
    { g: new THREE.BoxGeometry(5.6, 0.5, 0.8), c: '#0b3d91', m: M4(0, 3.6, -5) },
    { g: new THREE.CylinderGeometry(0.06, 0.08, 4.4, 6), c: '#8a8a8a', m: M4(6.5, 2.2, -6) },
    { g: new THREE.IcosahedronGeometry(0.5, 1), c: '#3d7a3a', m: M4(-6, 0.3, -4, { s: 1, sy: 0.7 }) },
    { g: new THREE.IcosahedronGeometry(0.4, 1), c: '#69a84f', m: M4(7.8, 0.25, -3.5, { s: 1, sy: 0.7 }) },
  ], b.geos, { key: 'il-school', cache });
  const tex = boardTexture([
    { t: 'בית ספר', size: 64, color: '#0b3d91' },
    { t: 'مدرسة • SCHOOL', size: 52, color: '#c8443a' },
  ]);
  b.texs.push(tex);
  const boardGeo = new THREE.PlaneGeometry(3.6, 1.8);
  b.geos.push(boardGeo);
  const board = new THREE.Mesh(boardGeo, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 }));
  board.position.set(0, 2.5, -4.55);
  ctx.root.add(board);

  // Flag ripples in the morning wind (stripes painted into its texture).
  const flagC = document.createElement('canvas');
  flagC.width = 128; flagC.height = 96;
  const fgc = flagC.getContext('2d')!;
  fgc.fillStyle = '#fbf4e4';
  fgc.fillRect(0, 0, 128, 96);
  fgc.fillStyle = '#0b3d91';
  fgc.fillRect(0, 12, 128, 16);
  fgc.fillRect(0, 68, 128, 16);
  const flagTex = new THREE.CanvasTexture(flagC);
  flagTex.colorSpace = THREE.SRGBColorSpace;
  b.texs.push(flagTex);
  const flagGeo = new THREE.PlaneGeometry(1.5, 1, 6, 1);
  b.geos.push(flagGeo);
  const flagMat = new THREE.MeshStandardMaterial({ map: flagTex, roughness: 0.9, side: THREE.DoubleSide });
  const flag = new THREE.Mesh(flagGeo, flagMat);
  flag.position.set(7.35, 3.9, -6);
  ctx.root.add(flag);

  b.rigs.push(...cast(ctx, [
    { look: { base: 'grandma', coat: COATS.indigo, hat: 'none', skin: SKIN.b }, x: 0, z: -3.2, ry: 0 },
    { look: kidLook(0), x: -1.6, z: -1.2, ry: 0.3 },
    { look: kidLook(1), x: 0.6, z: -0.9, ry: -0.1 },
  ]));
  const goatKid = makeGoat({ kid: true, coat: '#3a3430' }); goatKid.g.position.set(4.5, 0, -2); goatKid.g.rotation.y = -0.8;
  const chick = makeChicken({ coat: '#e8dcc0' }); chick.g.position.set(-4.5, 0, -2.5);
  const chickB = makeChicken(); chickB.g.position.set(3.4, 0, 0.6); chickB.g.rotation.y = -1.4;
  b.crits.push(goatKid, chick, chickB);
  for (const c of b.crits) ctx.root.add(c.g);

  const greets: Array<[number, number, string, string]> = [
    [1, 1, 'שלום', 'join'],
    [4, 2, 'مرحبا', 'join'],
    [7, 0, 'Привет', 'join'],
  ];
  const done = [false, false, false];
  let finale = false;
  const duration = 16;
  return {
    duration,
    shots: [
      pushShot(0, 5, 0, -3, 1.2, 10, 5, Math.PI),
      orbitShot(5, 10, 0, -2, 8, -0.5, 0.5, 2),
      lowShot(10, 13, 5.5, 1.5, -1, -2),
      craneShot(13, 16, 0, -2.5, 8, 2.6, 12, 6),
    ],
    start() {
      ctx.say(b.rigs[0]!, ctx.phrase.local, 3);
      ctx.sound('join');
    },
    update(t: number, dt: number) {
      idleCrowd(b.rigs, t, dt, 11);
      for (const c of b.crits) c.tick(t, dt);
      const pos = flagGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        pos.setZ(i, Math.sin(x * 4 + t * 6) * 0.08 * (x + 0.75));
      }
      pos.needsUpdate = true;
      flagGeo.computeVertexNormals();
      greets.forEach(([at, ri, text], i) => {
        if (t > at && !done[i]!) {
          done[i] = true;
          b.rigs[ri]!.playEmote('wave');
          ctx.say(b.rigs[ri]!, text, 2.5);
          ctx.sound('chat');
        }
      });
      if (t > 10 && !finale) {
        finale = true;
        ctx.say(b.rigs[0]!, 'שלום', 3);
        ctx.sound('cheer');
      }
    },
    dispose() {
      ctx.root.remove(board, flag);
      flagMat.dispose();
      release(ctx, b);
    },
  };
}

// ---------- languages 2: the three-scripts sign ----------

export function threeScripts(ctx: SceneCtx): StagedScene {
  const b = bag();
  const R = ctx.radius;
  groundDisc(ctx.root, R, '#c9b183', b.geos);

  bakeStatic(ctx.root, [
    { g: new THREE.CylinderGeometry(0.09, 0.12, 3.2, 7), c: '#6b4a30', m: M4(-1.1, 1.6, -4) },
    { g: new THREE.CylinderGeometry(0.09, 0.12, 3.2, 7), c: '#6b4a30', m: M4(1.1, 1.6, -4) },
    { g: new THREE.DodecahedronGeometry(0.9, 0), c: '#9a8a76', m: M4(5.5, 0.4, -5, { s: 1, sy: 0.6 }) },
    { g: new THREE.CylinderGeometry(0.35, 0.45, 2.6, 8), c: '#5e6e2e', m: M4(-6, 1.3, -5) },
    { g: new THREE.IcosahedronGeometry(1.2, 1), c: '#4d7a44', m: M4(-6, 3.2, -5) },
  ], b.geos, { key: 'il-sign', cache });
  const tex = boardTexture([
    { t: 'חיפה • حيفا', size: 60, color: '#17212b' },
    { t: 'HAIFA 2 →', size: 56, color: '#23395d' },
  ]);
  b.texs.push(tex);
  const boardGeo = new THREE.BoxGeometry(3.4, 1.7, 0.12);
  b.geos.push(boardGeo);
  const board = new THREE.Mesh(boardGeo, clayMat('#fbf4e4'));
  board.position.set(0, 2.6, -4);
  board.castShadow = true;
  ctx.root.add(board);
  const faceGeo = new THREE.PlaneGeometry(3.2, 1.5);
  b.geos.push(faceGeo);
  const face = new THREE.Mesh(faceGeo, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 }));
  face.position.set(0, 2.6, -3.93);
  ctx.root.add(face);

  b.rigs.push(...cast(ctx, [
    { look: kidLook(4), x: -0.6, z: -2.2, ry: Math.PI },
    { look: { base: 'sailor', coat: COATS.teal, hat: '#f2a33a', skin: SKIN.c }, x: 2.2, z: -1, ry: Math.PI - 0.5 },
    { look: { base: 'fisher', coat: COATS.olive, hat: 'none', skin: SKIN.a }, x: 3.2, z: -1.6, ry: Math.PI - 0.3 },
  ]));
  const goat = makeGoat(); goat.g.position.set(5.2, 0, -4.2); goat.g.rotation.y = -2.2;
  const chick = makeChicken(); chick.g.position.set(-3, 0, -1.5); chick.g.rotation.y = 1;
  b.crits.push(goat, chick);
  for (const c of b.crits) ctx.root.add(c.g);

  let hi = false;
  const duration = 14;
  return {
    duration,
    shots: [
      pushShot(0, 5, 0, -4, 2.2, 10, 5, 0),
      orbitShot(5, 9, 0.5, -3, 8, 0.2, 1.4, 2),
      lowShot(9, 11.5, 3.6, -2.2, 5.2, -4.2),
      craneShot(11.5, 14, 0, -3, 7, 2.4, 11, 6),
    ],
    start() {
      ctx.say(b.rigs[0]!, 'Shalom', 3);
      b.rigs[0]!.playEmote('wave');
      ctx.sound('join');
    },
    update(t: number, dt: number) {
      idleCrowd(b.rigs, t, dt, 21);
      for (const c of b.crits) c.tick(t, dt);
      // The tourists find their street; everybody turns to the sign.
      b.rigs[1]!.root.rotation.y += (Math.PI - 0.5 - b.rigs[1]!.root.rotation.y) * Math.min(1, dt * 2);
      if (t > 7 && !hi) {
        hi = true;
        b.rigs.forEach((r) => r.playEmote('cheer'));
        ctx.say(b.rigs[0]!, 'שלום', 3);
        ctx.sound('win');
      }
    },
    dispose() {
      ctx.root.remove(board, face);
      (face.material as THREE.Material).dispose();
      release(ctx, b);
    },
  };
}
