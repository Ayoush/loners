// Russia kit scenes, part 2: food (pelmeni Sunday), history (swans on ice,
// Trans-Siberian), genius (stars and rockets), today (tiger forest).
import * as THREE from 'three';
import type { SceneCtx, StagedScene } from '../kit-types.ts';
import {
  B, Batch, BALL, BOX, CONE, CYL, M4, SPH,
  birchInto, bridgeInto, buntingInto, crowdStill, izbaInto, ovenInto,
  makeSnow, orbit, push, still, tableInto,
} from './ru-helpers.ts';
import { makeHare, makeTiger } from './ru-animals.ts';

// ---------- food: pelmeni Sunday ----------

export function foodPelmeni(ctx: SceneCtx): StagedScene {
  const b = new B(ctx);
  const bat = new Batch();
  tableInto(bat, 0, 0, 0, 2.0);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    bat.add(BALL(), '#f3ead8', M4(Math.cos(a) * (0.6 + (i % 3) * 0.35), 0.95, Math.sin(a) * (0.6 + (i % 3) * 0.35), 0, 0.11));
  }
  bat.add(CYL(10), '#8a6a44', M4(0, 1.1, 0, 0, 0.5, 0.25));
  for (let i = 0; i < 6; i++) {
    bat.add(BALL(), '#f7f2e2', M4(-0.3 + (i % 3) * 0.3, 1.28, -0.15 + Math.floor(i / 3) * 0.3, 0, 0.09));
  }
  ovenInto(bat, -6.5, 0, -4, 0.5);
  tableInto(bat, 5.5, 0, -1, 1.1);
  bat.add(CYL(8), '#c98d4e', M4(5.5, 1.0, -1, 0, 0.4, 0.5));
  bat.add(CYL(8), '#f7ead0', M4(5.5, 1.3, -1, 0, 0.42, 0.12));
  for (let i = 0; i < 3; i++) {
    bat.add(CYL(6), '#a8642e', M4(4.9 + i * 0.5, 1.15, -0.3, 0, 0.12, 0.3));
  }
  bat.add(BOX(), '#d9b382', M4(6.3, 0.5, 1.2, 0.4, 0.7, 0.5, 0.5));
  for (let i = 0; i < 5; i++) {
    bat.add(BALL(), '#c8443a', M4(6.1 + (i % 3) * 0.2, 0.85, 1.1 + Math.floor(i / 3) * 0.2, 0, 0.09));
  }
  buntingInto(bat, -5, 5, 5, 5, 4.2, 8);
  b.batch(bat);
  const steam: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const s = new THREE.Mesh(SPH(), b.mat('#ffffff', 1, { transparent: true, opacity: 0.35 }));
    s.scale.setScalar(0.12);
    s.position.set(-0.3 + i * 0.3, 1.5, 0.2);
    ctx.root.add(s);
    steam.push(s);
  }
  b.ticks.push((t) => {
    steam.forEach((s, i) => {
      const k = ((t * 0.5 + i * 0.33) % 1);
      s.position.y = 1.4 + k * 1.2;
      s.scale.setScalar(0.1 + k * 0.16);
    });
  });
  const gran = b.rig(-1.5, 1.8, Math.PI + 0.2, 'grandma');
  const dad = b.rig(1.5, 1.8, Math.PI - 0.2, 'fisher');
  const kid = b.rig(-3.2, -0.5, 1.2, 'kid');
  gran.playEmote('sit');
  dad.playEmote('sit');
  crowdStill(b, [
    { x: 3.0, z: -2.6, ry: 2.8 }, { x: -3.6, z: -2.8, ry: -2.8 },
    { x: 0.5, z: 3.6, ry: Math.PI }, { x: 5.8, z: 1.8, ry: -1.2 },
  ]);
  return b.finish(20, [
    still(0, 6, 0, 3.4, 11.5, 0, 1.2, 0),
    push(6, 13, -6, 2.6, 9, -3, 2.4, 7.5, 0, 1.0, 0.5),
    orbit(13, 20, 10, 2.8, -0.7, 0.4, 1.2),
  ], () => {
    ctx.say(kid, ctx.phrase.local + '! ' + ctx.phrase.latin, 4);
    ctx.sound('join');
    kid.playEmote('cheer');
  });
}

// ---------- history 1: swans on a frozen lake stage ----------

export function historyBallet(ctx: SceneCtx): StagedScene {
  const b = new B(ctx);
  const bat = new Batch();
  bat.add(CYL(28), '#cfe0e8', M4(0, -0.2, 0, 0, 7, 0.4));
  bat.add(CYL(28), '#a8ccd8', M4(0, -0.26, 0, 0, 5.2, 0.4));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    bat.add(CYL(8), '#6b4a30', M4(Math.cos(a) * 8.5, 1.5, Math.sin(a) * 8.5, 0, 0.12, 3.0));
    bat.add(SPH(), '#ffe9a8', M4(Math.cos(a) * 8.5, 3.15, Math.sin(a) * 8.5, 0, 0.22),
    );
  }
  bat.add(SPH(), '#e8ecf2', M4(-7, 8, -10, 0, 1.6));
  bat.add(BOX(), '#4a5a6a', M4(5.5, 0.5, -6, -0.3, 1).multiply(new THREE.Matrix4().makeScale(2.0, 1.0, 0.8)));
  bat.add(BOX(), '#6a7a8a', M4(5.5, 1.1, -6, -0.3, 1).multiply(new THREE.Matrix4().makeScale(1.7, 0.25, 0.7)));
  b.batch(bat);
  const spots: THREE.Mesh[] = [];
  for (let i = -1; i <= 1; i++) {
    const s = new THREE.Mesh(SPH(), b.mat('#fff2c8', 0.5,
      { emissive: '#ffdf9a', emissiveIntensity: 2.0 }));
    s.scale.set(0.18, 0.12, 0.18);
    s.position.set(i * 2.2, 0.12, 3.2);
    ctx.root.add(s);
    spots.push(s);
  }
  void spots;
  const odette = b.rig(0, 0.5, 0, 'grandma');
  const swan1 = b.rig(-2.2, 0.8, 0.5, 'kid');
  const swan2 = b.rig(2.2, 0.8, -0.5, 'kid');
  crowdStill(b, [
    { x: -5.5, z: 5.0 }, { x: -4.2, z: 6.0 }, { x: -5.4, z: 6.8 }, { x: 0.5, z: 7.0 },
    { x: 2.2, z: 6.6 }, { x: 4.0, z: 5.8 }, { x: 5.5, z: 5.0 }, { x: -6.5, z: 3.4 },
    { x: 6.5, z: 3.4 }, { x: -7, z: 1.0, ry: 0.6 }, { x: 7, z: 1.0, ry: -0.6 },
  ]);
  makeSnow(b, 180, 16, 9, 0.6);
  return b.finish(24, [
    still(0, 6, 0, 3.0, 13, 0, 1.4, 0),
    push(6, 15, -6, 2.2, 8.5, -3.2, 1.9, 6.2, 0, 1.1, 0),
    orbit(15, 24, 8, 2.8, 0.4, 1.3, 1.1),
  ], () => {
    odette.playEmote('dance');
    swan1.playEmote('dance');
    swan2.playEmote('dance');
    ctx.sound('join');
    ctx.say(swan1, ctx.phrase.local + '!', 3);
  });
}

// ---------- history 2: the Trans-Siberian crosses ----------

export function historyRailway(ctx: SceneCtx): StagedScene {
  const b = new B(ctx);
  const bat = new Batch();
  bat.add(BOX(), '#5e6a72', M4(0, -2.4, -4, 0, 1).multiply(new THREE.Matrix4().makeScale(7, 2.4, 26)));
  bat.add(BOX(), '#9fc4d4', M4(0, -1.2, -4, 0, 1).multiply(new THREE.Matrix4().makeScale(7, 0.12, 26)));
  bat.add(BOX(), '#3f7a3a', M4(-7.5, -0.4, -4, 0, 1).multiply(new THREE.Matrix4().makeScale(9, 0.6, 26)));
  bat.add(BOX(), '#3f7a3a', M4(7.5, -0.4, -4, 0, 1).multiply(new THREE.Matrix4().makeScale(9, 0.6, 26)));
  for (let i = 0; i < 5; i++) {
    bat.add(CONE(8), '#2c5b34', M4(-8 - (i % 2) * 2, 1.2, -12 + i * 4.5, 0, 1.4, 2.4));
    bat.add(CONE(8), '#2c5b34', M4(8 + (i % 2) * 2, 1.2, -12 + i * 4.5, 0, 1.4, 2.4));
  }
  bat.add(BOX(), '#8a6a44', M4(-5.5, 0.6, 4.5, 0.2, 1).multiply(new THREE.Matrix4().makeScale(2.6, 1.2, 2.0)));
  bat.add(BOX(), '#6b4a30', M4(-5.5, 1.5, 4.5, 0.2, 1).multiply(new THREE.Matrix4().makeScale(3.0, 0.4, 2.4)));
  bat.add(BOX(), '#ffd98a', M4(-5.5, 0.7, 5.55, 0.2, 0.8, 0.6, 0.08));
  bridgeInto(bat, 0, 1.0, -4, 0, 13);
  b.batch(bat);
  const train = new THREE.Group();
  const engineMat = b.mat('#23395d', 0.7);
  const carMat = b.mat('#c8443a', 0.7);
  const winMat = b.mat('#ffd98a', 0.5, { emissive: '#ffcf6a', emissiveIntensity: 1.2 });
  const engine = new THREE.Mesh(BOX(), engineMat);
  engine.scale.set(2.2, 1.1, 1.2);
  engine.position.set(0, 0.75, 0);
  const cab = new THREE.Mesh(BOX(), engineMat);
  cab.scale.set(0.9, 0.9, 1.2);
  cab.position.set(-0.9, 1.4, 0);
  const stack = new THREE.Mesh(CYL(8), b.mat('#17212b', 0.8));
  stack.scale.set(0.16, 0.7, 0.16);
  stack.position.set(0.7, 1.6, 0);
  train.add(engine, cab, stack);
  for (let i = 0; i < 3; i++) {
    const car = new THREE.Mesh(BOX(), carMat);
    car.scale.set(1.8, 1.0, 1.2);
    car.position.set(-2.4 - i * 2.1, 0.7, 0);
    train.add(car);
    for (let w = 0; w < 3; w++) {
      const win = new THREE.Mesh(BOX(), winMat);
      win.scale.set(0.3, 0.35, 1.24);
      win.position.set(-2.9 - i * 2.1 + w * 0.5, 0.8, 0);
      train.add(win);
    }
  }
  train.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = true; });
  train.position.set(0, 1.35, -4);
  ctx.root.add(train);
  const puffs: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const p = new THREE.Mesh(SPH(), b.mat('#f2f2f2', 1, { transparent: true, opacity: 0.5 }));
    p.scale.setScalar(0.22);
    ctx.root.add(p);
    puffs.push(p);
  }
  b.ticks.push((t) => {
    const k = (t / 24) % 1;
    const x = -14 + k * 28;
    train.position.x = x;
    puffs.forEach((p, i) => {
      const pk = ((t * 0.8 - i * 0.35) % 1 + 1) % 1;
      p.position.set(x + 0.7 - pk * 2.2, 1.35 + 1.9 + pk * 2.4, -4);
      p.scale.setScalar(0.22 + pk * 0.45);
    });
  });
  const guard = b.rig(-5.5, 2.2, 2.8, 'fisher');
  const kid = b.rig(-4.3, 2.6, 2.6, 'kid');
  crowdStill(b, [
    { x: 5.2, z: 3.4, ry: -2.4 }, { x: 6.4, z: 2.2, ry: -2.6 }, { x: -6.8, z: 1.0, ry: 2.4 },
  ]);
  return b.finish(24, [
    still(0, 6, 0, 4.5, 14, 0, 1.8, -4),
    push(6, 15, -9, 4.2, 7, -4, 3.2, 4.5, 0, 1.8, -4),
    still(15, 24, 7, 3.4, 10, 0, 2.0, -4),
  ], () => {
    ctx.say(kid, ctx.phrase.local + '!', 3);
    ctx.sound('whoosh');
    guard.playEmote('wave');
    kid.playEmote('cheer');
  });
}

// ---------- genius: dreamers who reached the stars ----------

export function geniusStars(ctx: SceneCtx): StagedScene {
  const b = new B(ctx);
  const bat = new Batch();
  bat.add(BOX(), '#8a8f96', M4(0, 0.25, -7, 0, 1).multiply(new THREE.Matrix4().makeScale(7, 0.5, 5)));
  bat.add(BOX(), '#6a6f76', M4(-2.8, 2.2, -7.5, 0, 1).multiply(new THREE.Matrix4().makeScale(0.5, 4.5, 0.5)));
  bat.add(BOX(), '#6a6f76', M4(2.8, 2.2, -7.5, 0, 1).multiply(new THREE.Matrix4().makeScale(0.5, 4.5, 0.5)));
  bat.add(BOX(), '#c8443a', M4(0, 4.3, -7.5, 0, 1).multiply(new THREE.Matrix4().makeScale(6.2, 0.4, 0.4)));
  bat.add(BOX(), '#3a2c1c', M4(-4.5, 1.2, 2.5, 0.4, 1).multiply(new THREE.Matrix4().makeScale(2.6, 2.0, 0.25)));
  const tiles: Array<[number, number, string]> = [
    [-5.1, 1.7, '#e8742a'], [-4.4, 1.7, '#7cc243'], [-3.7, 1.7, '#7ab8e0'],
    [-5.1, 1.1, '#f2b134'], [-4.4, 1.1, '#c8443a'], [-3.7, 1.1, '#fbf4e4'],
    [-5.1, 0.5, '#3d7a57'], [-4.4, 0.5, '#e8e86a'], [-3.7, 0.5, '#7a4a8a'],
  ];
  for (const [tx, ty, tc] of tiles) bat.add(BOX(), tc, M4(tx, ty, 2.64, 0.4, 0.5, 0.4, 0.06));
  bat.add(CYL(8), '#6b4a30', M4(-3.2, 0.6, 1.5, 0, 0.1, 1.2));
  bat.add(SPH(), '#23395d', M4(-3.2, 1.35, 1.5, 0, 0.3));
  b.batch(bat);
  const rocket = new THREE.Group();
  const rBody = new THREE.Mesh(CYL(12), b.mat('#fbf4e4', 0.5));
  rBody.scale.set(0.45, 3.2, 0.45);
  rBody.position.y = 2.2;
  const rNose = new THREE.Mesh(CONE(12), b.mat('#c8443a', 0.5));
  rNose.scale.set(0.45, 1.0, 0.45);
  rNose.position.y = 4.3;
  const rBand = new THREE.Mesh(CYL(12), b.mat('#0b3d91', 0.5));
  rBand.scale.set(0.47, 0.4, 0.47);
  rBand.position.y = 1.4;
  const flame = new THREE.Mesh(CONE(10), b.mat('#ffcf4a', 0.5,
    { emissive: '#ff7a1a', emissiveIntensity: 2.4, transparent: true, opacity: 0.95 }));
  flame.scale.set(0.4, 1.4, 0.4);
  flame.position.y = 0.1;
  rocket.add(rBody, rNose, rBand, flame);
  rocket.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = true; });
  rocket.position.set(0, 0.5, -7);
  ctx.root.add(rocket);
  const sputnik = new THREE.Group();
  const sat = new THREE.Mesh(SPH(), b.mat('#c0c8d0', 0.35, { metalness: 0.6 }));
  sat.scale.setScalar(0.3);
  sputnik.add(sat);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const ant = new THREE.Mesh(CYL(5), b.mat('#8a8f96', 0.6));
    ant.scale.set(0.02, 0.8, 0.02);
    ant.position.set(Math.cos(a) * 0.35, 0, Math.sin(a) * 0.35);
    ant.rotation.z = Math.cos(a) * 1.1;
    ant.rotation.x = -Math.sin(a) * 1.1;
    sputnik.add(ant);
  }
  ctx.root.add(sputnik);
  const starGeo = new THREE.BufferGeometry();
  {
    const n = 260;
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const a = ctx.rng() * Math.PI * 2;
      const e = ctx.rng() * 0.9 + 0.15;
      const r = 60;
      pos[i * 3] = Math.cos(a) * Math.cos(e) * r;
      pos[i * 3 + 1] = Math.sin(e) * r * 0.6 + 4;
      pos[i * 3 + 2] = Math.sin(a) * Math.cos(e) * r;
    }
    starGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  }
  b.dis.push(starGeo);
  const starMat = new THREE.PointsMaterial({ color: '#fff4d8', size: 0.5, sizeAttenuation: false });
  b.dis.push(starMat);
  const stars = new THREE.Points(starGeo, starMat);
  stars.frustumCulled = false;
  ctx.root.add(stars);
  const glow = new THREE.PointLight('#ffb03a', 20, 18, 1.8);
  glow.position.set(0, 1.5, -7);
  ctx.root.add(glow);
  b.dis.push(glow as unknown as { dispose(): void });
  b.ticks.push((t) => {
    const k = Math.min(1, Math.max(0, (t - 4) / 16));
    const e = k * k;
    rocket.position.y = 0.5 + e * 20;
    flame.scale.y = 1.4 * (1 + Math.sin(t * 30) * 0.2) * (1 - e * 0.3);
    flame.visible = k < 1;
    glow.intensity = 20 * (1 - e) + 2;
    const sa = t * 0.25;
    sputnik.position.set(Math.cos(sa) * 11, 8 + Math.sin(t * 0.5) * 1.2, -6 + Math.sin(sa) * 6);
    sputnik.rotation.y = t;
  });
  const dreamer = b.rig(-3.2, 0.2, 0.6, 'kid');
  const babushka = b.rig(-2.2, 2.8, 2.8, 'grandma');
  const papa = b.rig(2.4, 3.0, -2.8, 'fisher');
  crowdStill(b, [
    { x: -4.2, z: 3.6 }, { x: -5.4, z: 2.4 }, { x: 4.6, z: -0.6, ry: -0.8 },
    { x: -0.5, z: 4.4 }, { x: 1.5, z: 4.8 },
  ]);
  return b.finish(24, [
    still(0, 5, 0, 2.6, 11, 0, 2.2, -6),
    still(5, 13, -7, 3.2, 6.5, 0, 4.2, -7),
    still(13, 24, 0, 5, 13, 0, 7.5, -8),
  ], () => {
    ctx.say(dreamer, ctx.phrase.local + '!', 3);
    ctx.sound('win');
    dreamer.playEmote('cheer');
    babushka.playEmote('wave');
    papa.playEmote('wave');
  });
}

// ---------- today: tiger forest ----------

export function todayTigers(ctx: SceneCtx): StagedScene {
  const b = new B(ctx);
  const bat = new Batch();
  const spruce = (x: number, z: number, s: number): void => {
    bat.add(CYL(7), '#5a4230', M4(x, 0.5 * s, z, 0, 0.16 * s, 1.0 * s));
    bat.add(CONE(8), '#2c5b34', M4(x, 2.2 * s, z, 0, 1.5 * s, 2.2 * s));
    bat.add(CONE(8), '#35703e', M4(x, 3.4 * s, z, 0, 1.1 * s, 1.8 * s));
    bat.add(CONE(8), '#eef2ee', M4(x, 4.5 * s, z, 0, 0.7 * s, 1.0 * s));
  };
  spruce(-8, -6, 1.2); spruce(8.5, -5, 1.1); spruce(-9, 3, 0.9);
  spruce(9, 4, 1.0); spruce(-4, -9, 1.3); spruce(5, -9, 1.2); spruce(0, -11, 1.0);
  for (let i = 0; i < 8; i++) {
    bat.add(BALL(), '#eef2ee', M4(-9 + ctx.rng() * 18, 0.12, -8 + ctx.rng() * 14, 0, 0.8 + ctx.rng() * 0.9, 0.3));
  }
  izbaInto(bat, -7.5, 0, 5.5, 0.6, 0.8);
  bat.add(CYL(6), '#5a4230', M4(5.5, 0.8, -3, 0, 0.1, 1.6));
  bat.add(BOX(), '#3a3a3a', M4(5.5, 1.7, -3, -0.4, 0.4, 0.3, 0.25));
  b.batch(bat);
  const blink = new THREE.Mesh(SPH(), b.mat('#ff3a2a', 0.4,
    { emissive: '#ff2a1a', emissiveIntensity: 3 }));
  blink.scale.setScalar(0.05);
  blink.position.set(5.5, 1.78, -2.85);
  ctx.root.add(blink);
  b.ticks.push((t) => {
    blink.visible = (t % 1.6) < 0.9;
  });
  const mama = makeTiger(b, 0.5, -1.5, 2.6, 1.15);
  const cub1 = makeTiger(b, -1.8, 0.2, 0.8, 0.55);
  const cub2 = makeTiger(b, 2.2, 0.6, -0.9, 0.5);
  b.ticks.push((t, dt) => {
    mama.update(t, dt, 0);
    mama.root.rotation.y = 2.6 + Math.sin(t * 0.35) * 0.4;
    const w1 = (t * 0.9) % 3;
    cub1.update(t, dt, w1 < 1 ? 1.2 : 0);
    cub1.root.position.x = -1.8 + (w1 < 1 ? Math.sin(t * 4) * 0.5 : 0);
    const w2 = ((t + 1.5) * 0.9) % 3;
    cub2.update(t, dt, w2 < 1 ? 1.2 : 0);
    cub2.root.position.z = 0.6 + (w2 < 1 ? Math.cos(t * 4.4) * 0.5 : 0);
  });
  const ranger = b.rig(-4.2, 3.2, 2.4, 'fisher');
  const kid = b.rig(-2.8, 3.8, 2.7, 'kid');
  makeHare(b, 6.5, 2.5, 0.9, true);
  makeSnow(b, 220, 17, 9, 0.9);
  return b.finish(22, [
    still(0, 6, -8, 3.2, 11, 0, 1.2, -2),
    push(6, 14, -5, 2.0, 8, -2, 1.0, 4.5, 0.5, 0.7, -1),
    orbit(14, 22, 11, 3.2, -0.6, 0.4, 1),
  ], () => {
    ctx.say(ranger, ctx.phrase.local + '!', 3);
    ctx.sound('join');
    kid.playEmote('wave');
  });
}

