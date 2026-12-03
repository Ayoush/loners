// Russia kit scenes, part 3: world (one orbit), beliefs (first of
// September), hospitality (bread and salt), and the border stamp moment.
import * as THREE from 'three';
import type { SceneCtx, StagedScene } from '../kit-types.ts';
import {
  B, Batch, BOX, CONE, CYL, M4, SPH, batchMaterial,
  birchInto, buntingInto, crowdStill,
  makeSnow, orbit, push, still, tableInto,
} from './ru-helpers.ts';
import { makeBird, makeSquirrel, makeTiger } from './ru-animals.ts';

// ---------- world: one orbit for all ----------

export function worldOrbit(ctx: SceneCtx): StagedScene {
  const b = new B(ctx);
  const bat = new Batch();
  bat.add(BOX(), '#7aa84f', M4(0, -0.3, -6, 0, 1).multiply(new THREE.Matrix4().makeScale(30, 0.6, 14)));
  bat.add(BOX(), '#8a8f96', M4(-5, 0.2, -8, 0, 1).multiply(new THREE.Matrix4().makeScale(4, 0.4, 3)));
  bat.add(CYL(10), '#fbf4e4', M4(-5, 1.6, -8, 0, 0.35, 2.4));
  bat.add(CONE(10), '#c8443a', M4(-5, 3.2, -8, 0, 0.35, 0.9));
  bat.add(BOX(), '#0b3d91', M4(-5, 1.0, -8, 0, 1).multiply(new THREE.Matrix4().makeScale(0.74, 0.3, 0.74)));
  birchInto(bat, 8, 0, 4, 0.9);
  birchInto(bat, -9, 0, 3, 1.0);
  buntingInto(bat, -6, 5, 6, 5, 4.4, 10);
  b.batch(bat);
  const iss = new THREE.Group();
  const issMat = b.mat('#c0c8d0', 0.4, { metalness: 0.5 });
  const hull = new THREE.Mesh(CYL(8), issMat);
  hull.scale.set(0.18, 1.2, 0.18);
  hull.rotation.z = Math.PI / 2;
  iss.add(hull);
  const panelMat = b.mat('#4a7ab8', 0.5, { emissive: '#22395d', emissiveIntensity: 0.5 });
  for (const sx of [-1, 1]) {
    const panel = new THREE.Mesh(BOX(), panelMat);
    panel.scale.set(1.4, 0.04, 0.5);
    panel.position.set(sx * 1.3, 0, 0);
    iss.add(panel);
  }
  const blink = new THREE.Mesh(SPH(), b.mat('#ff3a2a', 0.4,
    { emissive: '#ff2a1a', emissiveIntensity: 3 }));
  blink.scale.setScalar(0.06);
  blink.position.y = 0.3;
  iss.add(blink);
  ctx.root.add(iss);
  b.ticks.push((t) => {
    const k = (t / 26) % 1;
    iss.position.set(-16 + k * 32, 7 + Math.sin(k * Math.PI) * 2, -8);
    iss.rotation.y = Math.PI / 2;
    blink.visible = (t % 1.2) < 0.7;
  });
  const cub = makeTiger(b, 3.4, 1.2, -1.2, 0.55);
  b.ticks.push((t, dt) => {
    cub.update(t, dt, (t % 5) < 1.6 ? 1.2 : 0);
  });
  const mama = b.rig(-2.2, 2.0, 2.6, 'grandma');
  const kid = b.rig(-0.8, 2.6, 2.9, 'kid');
  crowdStill(b, [
    { x: 1.5, z: 3.2 }, { x: 2.8, z: 2.6 }, { x: -3.6, z: 3.4 }, { x: -4.8, z: 2.2 },
    { x: 4.4, z: 3.8 }, { x: 5.6, z: 2.6 }, { x: 0.2, z: 4.4 }, { x: -1.2, z: 4.6 },
  ]);
  return b.finish(26, [
    still(0, 7, 0, 3.0, 13, 0, 2.0, -4),
    push(7, 16, -7, 2.6, 9, -2.5, 2.2, 7, -1, 1.4, 0),
    still(16, 26, 0, 4.5, 13, 0, 2.5, -4),
  ], () => {
    ctx.say(kid, ctx.phrase.local + '!', 3);
    ctx.sound('win');
    kid.playEmote('cheer');
    mama.playEmote('wave');
  });
}

// ---------- beliefs: the first of September ----------

export function beliefsSept(ctx: SceneCtx): StagedScene {
  const b = new B(ctx);
  const bat = new Batch();
  bat.add(BOX(), '#d9a05a', M4(0, 1.2, -9, 0, 1).multiply(new THREE.Matrix4().makeScale(10, 2.4, 0.6)));
  bat.add(BOX(), '#8a5a3a', M4(0, 2.7, -9, 0, 1).multiply(new THREE.Matrix4().makeScale(11, 0.5, 1.0)));
  for (let i = -1; i <= 1; i++) {
    bat.add(BOX(), '#ffd98a', M4(i * 2.6, 1.3, -8.65, 0, 1.0, 1.0, 0.1));
  }
  tableInto(bat, -4.5, 0, 2.0, 1.0);
  bat.add(SPH(), '#c9962e', M4(-4.5, 1.55, 2.0, 0, 0.3, 0.4));
  bat.add(CYL(8), '#a87a24', M4(-4.5, 2.0, 2.0, 0, 0.09, 0.2));
  bat.add(CYL(8), '#6b4a30', M4(3.8, 0.5, 3.4, 0, 0.14, 1.0));
  bat.add(SPH(), '#c8443a', M4(3.8, 1.1, 3.4, 0, 0.5));
  bat.add(SPH(), '#f2a33a', M4(3.8, 1.15, 3.4, 0, 0.4, 0.3));
  bat.add(BOX(), '#8a5a34', M4(-2.0, 0.4, 4.6, 0.3, 0.5, 0.4, 0.35));
  for (let i = 0; i < 4; i++) {
    bat.add(SPH(), '#c8a878', M4(-2.1 + (i % 2) * 0.2, 0.7, 4.5 + Math.floor(i / 2) * 0.2, 0, 0.09, 0.07));
  }
  for (const [kx, kz] of [[-1.5, 0.8], [0.2, 1.0], [1.8, 0.6]] as const) {
    for (let i = 0; i < 3; i++) {
      bat.add(CYL(5), '#3d7a57', M4(kx - 0.15 + i * 0.15, 1.15, kz + 0.3, 0, 0.02, 0.4));
      bat.add(SPH(), i % 2 ? '#e8e86a' : '#c8443a', M4(kx - 0.15 + i * 0.15, 1.4, kz + 0.3, 0, 0.09));
    }
  }
  buntingInto(bat, -5, 4.5, 5, 4.5, 4.0, 7);
  b.batch(bat);
  const steam = new THREE.Mesh(SPH(), b.mat('#ffffff', 1, { transparent: true, opacity: 0.32 }));
  steam.scale.setScalar(0.12);
  steam.position.set(-4.5, 2.2, 2.0);
  ctx.root.add(steam);
  b.ticks.push((t) => {
    const k = (t * 0.6) % 1;
    steam.position.y = 2.1 + k * 0.8;
    steam.scale.setScalar(0.1 + k * 0.12);
  });
  const teacher = b.rig(0.2, -0.5, Math.PI, 'grandma');
  const kid1 = b.rig(-1.5, 1.6, 0.2, 'kid');
  const kid2 = b.rig(1.8, 1.4, -0.2, 'kid');
  crowdStill(b, [
    { x: -3.4, z: 2.6 }, { x: 3.6, z: 2.4 }, { x: -4.6, z: 0.6, ry: 0.8 },
    { x: 4.8, z: 0.4, ry: -0.8 }, { x: -0.6, z: 3.4 }, { x: -5.5, z: 3.4 },
  ]);
  makeBird(b, '#7ab8e0', 0, 5.5, -3, 1);
  makeSquirrel(b, 5.2, 4.2, 0.9);
  return b.finish(20, [
    still(0, 6, 0, 3.0, 11.5, 0, 1.4, -3),
    push(6, 13, -6, 2.6, 9, -3.5, 2.6, 7, 0, 1.3, -1),
    orbit(13, 20, 10, 2.8, -0.5, 0.5, 1.2),
  ], () => {
    ctx.say(kid1, ctx.phrase.local + '! ' + ctx.phrase.latin, 4);
    ctx.sound('join');
    teacher.playEmote('wave');
    kid2.playEmote('cheer');
  });
}

// ---------- hospitality: bread and salt ----------

export function hospitalityBread(ctx: SceneCtx): StagedScene {
  const b = new B(ctx);
  const bat = new Batch();
  tableInto(bat, 0, 0, 0.5, 1.5);
  bat.add(BOX(), '#fbf4e4', M4(0, 0.92, 0.5, 0, 1).multiply(new THREE.Matrix4().makeScale(1.1, 0.06, 0.7)));
  bat.add(BOX(), '#c8443a', M4(0, 0.96, 0.28, 0, 1).multiply(new THREE.Matrix4().makeScale(1.1, 0.02, 0.12)));
  bat.add(BOX(), '#c8443a', M4(0, 0.96, 0.72, 0, 1).multiply(new THREE.Matrix4().makeScale(1.1, 0.02, 0.12)));
  bat.add(SPH(), '#c98d4e', M4(0, 1.15, 0.5, 0, 1).multiply(new THREE.Matrix4().makeScale(0.42, 0.2, 0.26)));
  bat.add(CYL(8), '#fbf4e4', M4(0.28, 1.28, 0.5, 0, 0.1, 0.08));
  tableInto(bat, -4.2, 0, 1.5, 1.2);
  bat.add(SPH(), '#c9962e', M4(-4.2, 1.75, 1.5, 0, 0.36, 0.48));
  bat.add(CYL(8), '#a87a24', M4(-4.2, 2.3, 1.5, 0, 0.1, 0.26));
  for (let i = 0; i < 3; i++) {
    bat.add(CYL(7), '#8a5a34', M4(4.0 + i * 0.9, 0.3, 2.6, 0, 0.4, 0.5));
    bat.add(CYL(7), '#a87a52', M4(4.0 + i * 0.9, 0.6, 2.6, 0, 0.44, 0.1));
    for (let k = 0; k < 4; k++) {
      bat.add(CYL(5), '#e8d9b8', M4(3.8 + i * 0.9 + (k % 2) * 0.35, 0.78, 2.5 + Math.floor(k / 2) * 0.25, 0, 0.05, 0.12));
      bat.add(SPH(), '#a8542e', M4(3.8 + i * 0.9 + (k % 2) * 0.35, 0.88, 2.5 + Math.floor(k / 2) * 0.25, 0, 0.08, 0.05));
    }
  }
  birchInto(bat, -7, 0, -4, 1.0);
  birchInto(bat, 7.5, 0, -3, 1.1);
  b.batch(bat);
  const steam: THREE.Mesh[] = [];
  for (let i = 0; i < 2; i++) {
    const s = new THREE.Mesh(SPH(), b.mat('#ffffff', 1, { transparent: true, opacity: 0.32 }));
    s.scale.setScalar(0.12);
    s.position.set(-4.2 + i * 0.3, 2.4, 1.5);
    ctx.root.add(s);
    steam.push(s);
  }
  b.ticks.push((t) => {
    steam.forEach((s, i) => {
      const k = ((t * 0.55 + i * 0.5) % 1);
      s.position.y = 2.3 + k * 0.8;
      s.scale.setScalar(0.1 + k * 0.12);
    });
  });
  const train = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const cb = new Batch();
    cb.add(BOX(), '#3a4a5c', M4(0, 0.8, 0, 0, 1).multiply(
      new THREE.Matrix4().makeScale(2.4, 1.2, 1.2)));
    for (let wI = 0; wI < 3; wI++) {
      cb.add(BOX(), '#ffd98a', M4(-0.6 + wI * 0.6, 0.9, 0, 0, 1).multiply(
        new THREE.Matrix4().makeScale(0.4, 0.4, 1.24)));
    }
    const car = new THREE.Mesh(cb.build(), batchMaterial());
    car.castShadow = true;
    b.dis.push(car.geometry);
    car.position.set(-i * 2.7, 0, 0);
    train.add(car);
  }
  train.position.set(0, 0.4, -10.5);
  ctx.root.add(train);
  b.ticks.push((t) => {
    const k = (t / 30) % 1;
    train.position.x = 20 - k * 40;
    if ((t % 12) < 0.1) ctx.sound('whoosh');
  });
  const host = b.rig(-1.6, 1.8, Math.PI, 'grandma');
  const guest = b.rig(1.4, 2.2, Math.PI + 0.4, 'fisher');
  const kid = b.rig(0.2, 3.0, Math.PI, 'kid');
  crowdStill(b, [
    { x: -3.2, z: 3.6 }, { x: 3.0, z: 3.8 }, { x: -5.2, z: 0.2, ry: 0.9 }, { x: 5.4, z: 0.4, ry: -0.9 },
  ]);
  makeSnow(b, 120, 16, 8, 0.6);
  return b.finish(24, [
    still(0, 6, 0, 3.0, 12, 0, 1.3, 0),
    push(6, 14, -6, 2.6, 9, -3.5, 2.6, 7.5, 0, 1.2, 0.5),
    orbit(14, 24, 10, 3.0, -0.6, 0.5, 1.2),
  ], () => {
    ctx.say(host, ctx.phrase.local + '! ' + ctx.phrase.latin, 4);
    ctx.sound('join');
    host.playEmote('wave');
    guest.playEmote('namaste');
  });
}

// ---------- border: the stamp moment ----------

export function borderPost(ctx: SceneCtx): StagedScene {
  const b = new B(ctx);
  const bat = new Batch();
  bat.add(BOX(), '#f3e6cf', M4(3.4, 1.2, -2, 0, 1).multiply(new THREE.Matrix4().makeScale(2.6, 2.4, 2.2)));
  bat.add(BOX(), '#0b3d91', M4(3.4, 2.6, -2, 0, 1).multiply(new THREE.Matrix4().makeScale(3.2, 0.3, 2.8)));
  bat.add(BOX(), '#3a2c1c', M4(3.4, 1.6, -0.85, 0, 1.2, 0.8, 0.08));
  bat.add(CYL(8), '#e8e0cc', M4(-3.2, 2.7, -2, 0, 0.07, 5.4));
  bat.add(CYL(10), '#fbf4e4', M4(-4.4, 2.5, 2, 0, 0.24, 5.0));
  bat.add(CYL(10), '#d52b1e', M4(-4.4, 3.4, 2, 0, 0.25, 1.0));
  bat.add(CYL(10), '#fbf4e4', M4(4.4, 2.5, 2, 0, 0.24, 5.0));
  bat.add(CYL(10), '#d52b1e', M4(4.4, 3.4, 2, 0, 0.25, 1.0));
  bat.add(BOX(), '#f3e6cf', M4(0, 5.2, 2, 0, 1).multiply(new THREE.Matrix4().makeScale(9.2, 0.9, 0.4)));
  b.batch(bat);
  const flagGeo = new THREE.PlaneGeometry(1.6, 1.0, 8, 3);
  b.dis.push(flagGeo);
  const flagCols = ['#fbf4e4', '#0039a6', '#d52b1e'];
  {
    const posA = flagGeo.attributes.position as THREE.BufferAttribute;
    const colA = new Float32Array(posA.count * 3);
    const c = new THREE.Color();
    for (let i = 0; i < posA.count; i++) {
      const fy = posA.getY(i);
      c.set(flagCols[fy > 0.17 ? 0 : fy > -0.17 ? 1 : 2]!);
      colA[i * 3] = c.r; colA[i * 3 + 1] = c.g; colA[i * 3 + 2] = c.b;
    }
    flagGeo.setAttribute('color', new THREE.BufferAttribute(colA, 3));
  }
  const flag = new THREE.Mesh(flagGeo, new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.8, side: THREE.DoubleSide,
  }));
  b.dis.push(flag.material as THREE.Material);
  flag.position.set(-2.3, 4.9, -2);
  ctx.root.add(flag);
  b.ticks.push((t) => {
    const p = flagGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const fx = p.getX(i);
      p.setZ(i, Math.sin(fx * 4 + t * 6) * 0.1 * (fx + 0.8));
    }
    p.needsUpdate = true;
  });
  const arm = new THREE.Mesh(BOX(), b.mat('#fbf4e4', 0.7));
  arm.scale.set(5.5, 0.16, 0.16);
  const armPivot = new THREE.Group();
  arm.position.x = 2.75;
  armPivot.add(arm);
  armPivot.position.set(-3.4, 1.15, 0.5);
  ctx.root.add(armPivot);
  b.ticks.push((t) => {
    armPivot.rotation.z = Math.min(1, Math.max(0, (t - 1) / 2)) * 1.1;
  });
  const officer = b.rig(1.2, -0.6, 0.2, 'fisher');
  const kid = b.rig(-1.8, 3.4, 2.5, 'kid');
  const passport = new THREE.Group();
  const cover = new THREE.Mesh(BOX(), b.mat('#23395d', 0.6));
  cover.scale.set(0.55, 0.75, 0.08);
  const pages = new THREE.Mesh(BOX(), b.mat('#fbf4e4', 0.8));
  pages.scale.set(0.48, 0.68, 0.09);
  pages.position.z = 0.012;
  const seal = new THREE.Mesh(CYL(16), b.mat('#c8443a', 0.7, { transparent: true, opacity: 0.95 }));
  seal.rotation.x = Math.PI / 2;
  seal.scale.set(0.16, 0.16, 0.03);
  seal.position.z = 0.09;
  passport.add(cover, pages, seal);
  passport.scale.setScalar(1.2);
  passport.visible = false;
  ctx.root.add(passport);
  const ink = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.035, 8, 24),
    new THREE.MeshBasicMaterial({
      color: '#c8443a', transparent: true, opacity: 0,
      blending: THREE.AdditiveBlending, depthWrite: false,
    }));
  b.dis.push(ink.geometry, ink.material as THREE.Material);
  ink.position.z = 0.1;
  passport.add(ink);
  let stamped = false;
  b.ticks.push((t) => {
    if (t < 4) {
      passport.visible = false;
      stamped = false;
      return;
    }
    passport.visible = true;
    const k = Math.min(1, (t - 4) / 1.2);
    const e = k * k * (3 - 2 * k);
    passport.position.set(-1.4 + e * 2.0, 0.6 + e * 1.3 + Math.sin(e * Math.PI) * 0.7, 1.6 - e * 1.2);
    passport.rotation.y = e * 0.6;
    if (t >= 5.2 && !stamped) {
      stamped = true;
      ctx.sound('stamp');
      officer.playEmote('cheer');
    }
    const sk = Math.min(1, Math.max(0, (t - 5.2) / 0.18));
    seal.scale.set(0.16 * (1.8 - 0.8 * sk), 0.16 * (1.8 - 0.8 * sk), 0.03);
    const ik = Math.min(1, Math.max(0, (t - 5.2) / 0.9));
    ink.scale.setScalar(1 + ik * 3.2);
    (ink.material as THREE.MeshBasicMaterial).opacity = 0.85 * (1 - ik);
  });
  makeSnow(b, 140, 16, 9, 0.8);
  return b.finish(15, [
    still(0, 4.5, -7, 3.0, 10, 0.5, 1.6, -1),
    still(4.5, 9, 1.2, 2.2, 3.4, 0.5, 1.85, 0.3),
    still(9, 15, 6, 2.8, 9, 0, 1.6, -1),
  ], () => {
    ctx.say(officer, ctx.phrase.local + '! ' + ctx.phrase.latin, 4);
    ctx.sound('join');
    officer.playEmote('wave');
    kid.playEmote('cheer');
  });
}
