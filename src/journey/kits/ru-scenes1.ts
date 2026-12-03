// Russia kit scenes, part 1: welcome (Baikal seals, Kamchatka bears),
// languages (Pushkin schoolyard), diversity (Sabantuy), traditions
// (Maslenitsa bonfire, Kupala wreaths).
import * as THREE from 'three';
import type { SceneCtx, StagedScene } from '../kit-types.ts';
import {
  B, Batch, BALL, BOX, CONE, CYL, M4, SPH,
  birchInto, buntingInto, crowdStill,
  makeFireworks, makeSnow, orbit, push, still, tableInto,
} from './ru-helpers.ts';
import { makeBear, makeBird, makeCat, makeFish, makeSeal } from './ru-animals.ts';

// ---------- welcome 1: Baikal seals on singing ice ----------

export function welcomeSeals(ctx: SceneCtx): StagedScene {
  const b = new B(ctx);
  const bat = new Batch();
  bat.add(CYL(24), '#cfe0e8', M4(0, -0.28, 1, 0, 12, 0.5));
  bat.add(CYL(24), '#9fc4d4', M4(0, -0.35, 1, 0, 8, 0.5));
  for (let i = 0; i < 7; i++) {
    const a = ctx.rng() * Math.PI * 2;
    const cx = Math.cos(a) * (3 + ctx.rng() * 5), cz = 1 + Math.sin(a) * (3 + ctx.rng() * 4);
    bat.add(BOX(), '#8fb8c8', M4(cx, 0.01, cz, a).multiply(
      new THREE.Matrix4().makeScale(1.4 + ctx.rng() * 0.8, 0.02, 0.09)));
  }
  bat.add(BALL(), '#eef4f6', M4(-7, 0.15, -6, 0, 2.2, 0.5));
  bat.add(BALL(), '#e2ecef', M4(7.5, 0.12, -4, 0, 1.8, 0.45));
  birchInto(bat, -9, 0, 4, 1.0);
  birchInto(bat, 9.5, 0, 5, 0.9);
  b.batch(bat);
  const gran = b.rig(-3.4, 5.2, Math.PI, 'grandma');
  const kid = b.rig(-2.2, 5.6, Math.PI + 0.3, 'kid');
  crowdStill(b, [
    { x: 3.2, z: 5.4, ry: Math.PI }, { x: 4.4, z: 4.6, ry: Math.PI - 0.3 },
    { x: -4.6, z: 4.4, ry: Math.PI + 0.2 }, { x: 2.0, z: 6.2, ry: Math.PI },
  ]);
  const seals = [
    makeSeal(b, -1.5, 0.5, 0.4, 1.0), makeSeal(b, 1.8, -0.5, -0.5, 0.85),
    makeSeal(b, 0.2, -2.2, 2.8, 0.7), makeSeal(b, -3.2, -1.5, 1.2, 0.9),
    makeSeal(b, 3.4, 1.6, -1.8, 0.75),
  ];
  makeSnow(b, 160, 16, 8, 0.7);
  b.ticks.push((t, dt) => { for (const s of seals) s.update(t, dt); });
  return b.finish(18, [
    still(0, 5, -11, 4.5, 12, 0, 0.8, 0),
    push(5, 12, -5, 2.2, 8, -2.5, 1.2, 4.5, -0.5, 0.4, -0.5),
    orbit(12, 18, 11, 3.4, 0.6, 1.5, 0.8),
  ], () => {
    ctx.say(kid, ctx.phrase.local + '! ' + ctx.phrase.latin, 4);
    ctx.sound('join');
    gran.playEmote('wave');
  });
}

// ---------- welcome 2: Kamchatka bears fishing ----------

export function welcomeBears(ctx: SceneCtx): StagedScene {
  const b = new B(ctx);
  const bat = new Batch();
  bat.add(CONE(9), '#5e5a55', M4(-11, 0, -11, 0, 7, 9));
  bat.add(CONE(9), '#eef0ea', M4(-11, 7.2, -11, 0, 2.6, 2.6));
  bat.add(CONE(9), '#6a655e', M4(11, 0, -12, 0, 5.5, 7));
  const water = new THREE.Mesh(
    new THREE.PlaneGeometry(7, 24),
    new THREE.MeshStandardMaterial({ color: '#3f7fa8', roughness: 0.25, metalness: 0.1 }),
  );
  water.rotation.x = -Math.PI / 2;
  water.position.set(1.5, 0.12, -2);
  ctx.root.add(water);
  b.dis.push(water.geometry, water.material as THREE.Material);
  for (let i = 0; i < 8; i++) {
    bat.add(BALL(), i % 2 ? '#7a7f6a' : '#8a8f7a',
      M4(-2.2 - ctx.rng() * 1.2, 0.08, -10 + i * 2.6, 0, 0.3 + ctx.rng() * 0.3));
    bat.add(BALL(), '#8a8f7a',
      M4(5 + ctx.rng(), 0.08, -10 + i * 2.4, 0, 0.28 + ctx.rng() * 0.3));
  }
  birchInto(bat, -6, 0, 3, 0.9);
  birchInto(bat, 7, 0, 2, 1.0);
  b.batch(bat);
  const smoke = new THREE.Mesh(SPH(), new THREE.MeshStandardMaterial({
    color: '#e8e8e8', roughness: 1, transparent: true, opacity: 0.5,
  }));
  smoke.scale.set(1.4, 3.2, 1.4);
  smoke.position.set(-11, 10.5, -11);
  ctx.root.add(smoke);
  b.dis.push(smoke.geometry, smoke.material as THREE.Material);
  b.ticks.push((t) => {
    smoke.position.y = 10.5 + Math.sin(t * 0.7) * 0.8;
    smoke.scale.y = 3.2 + Math.sin(t * 0.9) * 0.5;
  });
  const fisher = b.rig(-3.6, 3.4, 2.6, 'fisher');
  const kid = b.rig(-2.4, 3.9, 2.9, 'kid');
  const bear1 = makeBear(b, 0.4, -1.5, 0.3, 1.0);
  const bear2 = makeBear(b, 2.8, -3.2, -0.4, 0.7);
  const fishes = [
    makeFish(b, 1.5, -1.0, 0.15, 0), makeFish(b, 1.5, -2.6, 0.15, 1.1),
    makeFish(b, 1.5, -4.2, 0.15, 2.2),
  ];
  b.ticks.push((t, dt) => {
    bear1.update(t, dt, t > 6 && t < 9 ? 1 : 0);
    bear1.root.position.x = 0.4 + (t > 6 && t < 9 ? Math.sin(t * 2) * 0.2 : 0);
    bear2.update(t, dt, 0);
    bear2.root.rotation.y = -0.4 + Math.sin(t * 0.4) * 0.3;
    for (const f of fishes) f.update(t, dt);
  });
  return b.finish(22, [
    still(0, 6, -8, 5, 13, -0.5, 1, -1),
    push(6, 14, -5, 2.6, 9.5, -2, 2.0, 6.5, 0.3, 0.8, -1),
    orbit(14, 22, 12, 4, -0.5, 0.5, 1.2),
  ], () => {
    ctx.say(fisher, ctx.phrase.local + '!', 3);
    ctx.sound('join');
    kid.playEmote('wave');
  });
}

// ---------- languages: Pushkin schoolyard ----------

export function languagesSchool(ctx: SceneCtx): StagedScene {
  const b = new B(ctx);
  const bat = new Batch();
  bat.add(BOX(), '#d9a05a', M4(0, 1.5, -9, 0, 1).multiply(new THREE.Matrix4().makeScale(12, 3, 0.6)));
  bat.add(BOX(), '#8a5a3a', M4(0, 3.4, -9, 0, 1).multiply(new THREE.Matrix4().makeScale(13, 0.7, 1.2)));
  bat.add(BOX(), '#eef0ea', M4(0, 3.9, -9, 0, 1).multiply(new THREE.Matrix4().makeScale(13.4, 0.4, 1.5)));
  for (let i = -2; i <= 2; i++) {
    bat.add(BOX(), '#ffd98a', M4(i * 2.2, 1.6, -8.65, 0, 1.1, 1.1, 0.1));
    bat.add(BOX(), '#7ab8e0', M4(i * 2.2, 1.6, -8.6, 0, 0.8, 0.8, 0.08));
  }
  bat.add(BOX(), '#4a3421', M4(3.2, 0.9, -8.6, 0, 1.1, 1.8, 0.12));
  bat.add(CYL(8), '#9a8a76', M4(-5.5, 0.5, -3, 0, 0.5, 1.0));
  bat.add(SPH(), '#c8b898', M4(-5.5, 1.4, -3, 0, 0.34, 0.4));
  bat.add(BALL(), '#8a7a66', M4(-5.5, 1.75, -3.1, 0, 0.3, 0.12));
  buntingInto(bat, -6, 2, 6, 2, 4.4, 9);
  b.batch(bat);
  const letters = ['А', 'Ж', 'Ю', 'Я', 'Ё'];
  const blocks: THREE.Mesh[] = [];
  letters.forEach((L, i) => {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 128;
    const g2 = cv.getContext('2d')!;
    g2.fillStyle = '#fbf4e4';
    g2.fillRect(0, 0, 128, 128);
    g2.strokeStyle = '#c8443a';
    g2.lineWidth = 10;
    g2.strokeRect(8, 8, 112, 112);
    g2.fillStyle = '#23395d';
    g2.font = '700 84px "Baloo 2", sans-serif';
    g2.textAlign = 'center';
    g2.textBaseline = 'middle';
    g2.fillText(L, 64, 70);
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    b.dis.push(tex);
    const m = new THREE.Mesh(BOX(), b.mat('#ffffff', 0.8, { map: tex }));
    m.scale.setScalar(0.7);
    m.position.set(-3 + i * 1.5, 2.6, -4.5);
    ctx.root.add(m);
    blocks.push(m);
  });
  b.ticks.push((t) => {
    blocks.forEach((m, i) => {
      m.position.y = 2.6 + Math.sin(t * 1.6 + i * 1.3) * 0.35;
      m.rotation.y = Math.sin(t * 0.9 + i) * 0.5;
    });
  });
  const teacher = b.rig(0.5, -1.5, Math.PI, 'grandma');
  const kid1 = b.rig(-1.6, 0.5, 0.2, 'kid');
  const kid2 = b.rig(2.0, 0.8, -0.3, 'kid');
  crowdStill(b, [
    { x: -4.5, z: 1.5 }, { x: -3.2, z: 2.4 }, { x: 4.6, z: 1.8 }, { x: 3.4, z: 2.8 },
    { x: -5.5, z: -0.5, ry: 0.4 }, { x: 5.6, z: -0.2, ry: -0.4 }, { x: 0.2, z: 3.4 },
    { x: -1.4, z: 3.8 }, { x: -6.2, z: 3.0 }, { x: 6.2, z: 3.4 },
  ]);
  makeCat(b, 4.2, -2.2, '#e8a05a', 1);
  return b.finish(20, [
    still(0, 6, 0, 3.2, 12, 0, 1.6, -5),
    push(6, 13, -6, 2.6, 9, -3.5, 2.6, 7, -0.5, 1.6, -4),
    orbit(13, 20, 10, 3, 0.3, 1.1, 1.6),
  ], () => {
    ctx.say(kid1, ctx.phrase.local + '! ' + ctx.phrase.latin, 4);
    ctx.sound('join');
    teacher.playEmote('wave');
    kid2.playEmote('cheer');
  });
}

// ---------- diversity: Sabantuy festival ----------

export function diversitySabantuy(ctx: SceneCtx): StagedScene {
  const b = new B(ctx);
  const bat = new Batch();
  bat.add(SPH(), '#e8b93a', M4(-7, 0, -8, 0, 1).multiply(new THREE.Matrix4().makeScale(2.2, 1.8, 2.2)));
  bat.add(CONE(8), '#c8443a', M4(-7, 2.6, -8, 0, 2.4, 1.4));
  bat.add(BALL(), '#fbf4e4', M4(-7, 3.6, -8, 0, 0.25));
  bat.add(BOX(), '#fbf4e4', M4(7, 1.6, -8, 0, 1).multiply(new THREE.Matrix4().makeScale(2.4, 3.2, 2.4)));
  bat.add(SPH(), '#e8b93a', M4(7, 3.6, -8, 0, 1.5, 0.8));
  bat.add(CYL(6), '#fbf4e4', M4(7, 4.6, -8, 0, 0.25, 1.6));
  bat.add(SPH(), '#3d7a57', M4(7, 5.5, -8, 0, 0.4));
  bat.add(BOX(), '#fbf4e4', M4(9.6, 1.2, -7, 0.3, 1).multiply(new THREE.Matrix4().makeScale(1.4, 2.4, 1.4)));
  bat.add(CONE(6), '#0b3d91', M4(9.6, 3.0, -7, 0, 1.5, 1.2));
  tableInto(bat, -3.5, 0, 2.5, 1.4);
  for (let i = 0; i < 5; i++) {
    bat.add(CYL(8), '#e8a05a', M4(-4.2 + (i % 3) * 0.7, 1.0, 2.2 + Math.floor(i / 3) * 0.6, 0, 0.28, 0.18));
    bat.add(SPH(), '#fff2cc', M4(-4.2 + (i % 3) * 0.7, 1.14, 2.2 + Math.floor(i / 3) * 0.6, 0, 0.12));
  }
  tableInto(bat, 3.5, 0, 2.8, 1.2);
  for (let i = 0; i < 4; i++) {
    bat.add(SPH(), '#dd9a4a', M4(3.0 + (i % 2) * 0.8, 1.05, 2.6 + Math.floor(i / 2) * 0.5, 0, 0.22));
  }
  bat.add(CYL(16), '#c8b088', M4(0, 0.06, -1, 0, 3.4, 0.12));
  bat.add(CYL(16), '#c8443a', M4(0, 0.12, -1, 0, 3.0, 0.1));
  buntingInto(bat, -6, 4, 6, 4, 4.6, 11);
  b.batch(bat);
  const elder = b.rig(-3.5, 1.2, 0.4, 'grandma');
  const w1 = b.rig(1.5, -1, 0, 'sailor');
  const w2 = b.rig(-1.5, -1, 0, 'fisher');
  b.manual.add(w1); b.manual.add(w2);
  crowdStill(b, [
    { x: -6, z: 0.5 }, { x: -5, z: -2 }, { x: 5.5, z: 0.8 }, { x: 4.6, z: -2.2 },
    { x: -2.5, z: 4.6 }, { x: 0, z: 5.2 }, { x: 0.8, z: 5.6 }, { x: -6.5, z: -3.5 },
    { x: 6.3, z: -3.6 }, { x: -0.5, z: -5 }, { x: 1.8, z: -5.2 }, { x: -7, z: 3 },
  ]);
  b.ticks.push((t, dt) => {
    const a = t * 0.55;
    for (const [w, ph] of [[w1, 0], [w2, Math.PI]] as const) {
      const x = Math.cos(a + ph) * 1.7, z = -1 + Math.sin(a + ph) * 1.7;
      w.root.position.set(x, ctx.heightAt(x, z) + Math.abs(Math.sin(t * 3 + ph)) * 0.08, z);
      w.root.rotation.y = Math.atan2(-Math.sin(a + ph), Math.cos(a + ph)) + Math.PI / 2;
      w.update(t, dt, 1.4);
    }
  });
  return b.finish(24, [
    still(0, 6, 0, 4.5, 14, 0, 1.2, -3),
    push(6, 15, 7, 2.8, 10, 3.2, 2.4, 7.5, 0, 1.0, -1),
    orbit(15, 24, 11, 3.6, -0.6, 0.6, 1.2),
  ], () => {
    ctx.say(elder, ctx.phrase.local + '!', 3);
    ctx.sound('join');
    elder.playEmote('wave');
  });
}

// ---------- traditions 1: Maslenitsa bonfire ----------

export function traditionsMaslenitsa(ctx: SceneCtx): StagedScene {
  const b = new B(ctx);
  const bat = new Batch();
  tableInto(bat, -4, 0, 0, 1.5);
  for (let i = 0; i < 7; i++) {
    bat.add(CYL(10), '#e8b93a', M4(-4, 0.95 + i * 0.09, 0, 0, 0.75 - i * 0.03, 0.08));
  }
  bat.add(SPH(), '#fff2cc', M4(-4, 1.62, 0, 0, 0.2, 0.12));
  tableInto(bat, 4.2, 0, 1, 1.2);
  for (let i = 0; i < 4; i++) {
    bat.add(CYL(8), '#e8a05a', M4(3.8 + (i % 2) * 0.6, 1.0, 0.8 + Math.floor(i / 2) * 0.5, 0, 0.26, 0.16));
  }
  samovarB(bat, 4.2, 0.9, 1);
  bat.add(CYL(7), '#6b4a30', M4(0, 1.6, -6, 0, 0.14, 3.2));
  bat.add(CONE(8), '#d8b25a', M4(0, 3.6, -6, 0, 1.3, 1.8));
  bat.add(SPH(), '#e8c898', M4(0, 4.6, -6, 0, 0.32));
  bat.add(BALL(), '#c8443a', M4(0, 5.0, -6, 0, 0.36, 0.18));
  for (const sx of [-1, 1]) {
    bat.add(BOX(), '#c8443a', M4(sx * 0.9, 3.8, -6, sx * 0.5, 0.16, 1.1, 0.16));
  }
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    bat.add(CYL(6), '#5a3a24', M4(Math.cos(a) * 0.7, 0.45, 2.8 + Math.sin(a) * 0.7, a, 0.12, 0.9));
  }
  bat.add(BALL(), '#3a3a3a', M4(0, 0.35, 2.8, 0, 0.8, 0.4));
  b.batch(bat);
  const flames: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const f = new THREE.Mesh(CONE(7), b.mat(i === 1 ? '#ff9a2a' : '#ff7a1a', 0.6,
      { emissive: '#e04a0a', emissiveIntensity: 2.2 }));
    f.position.set((i - 1) * 0.35, 0.9, 2.8);
    f.scale.set(0.4, 0.9 - i * 0.15, 0.4);
    ctx.root.add(f);
    flames.push(f);
  }
  const glow = new THREE.PointLight('#ff9a3a', 12, 14, 1.8);
  glow.position.set(0, 1.6, 2.8);
  ctx.root.add(glow);
  b.dis.push(glow as unknown as { dispose(): void });
  b.ticks.push((t) => {
    flames.forEach((f, i) => {
      f.scale.y = (0.9 - i * 0.15) * (1 + Math.sin(t * 9 + i * 2) * 0.22);
      f.rotation.y = t * 2 + i;
    });
    glow.intensity = 11 + Math.sin(t * 9) * 2.5;
  });
  const cook = b.rig(-2.6, 1.6, -0.6, 'grandma');
  const kid = b.rig(2.2, 0.2, 2.4, 'kid');
  const dad = b.rig(-1.2, 3.6, Math.PI, 'fisher');
  crowdStill(b, [
    { x: 3.4, z: 4.2 }, { x: 4.6, z: 3.2 }, { x: -4.8, z: 3.4 }, { x: -3.4, z: 4.4 },
    { x: 0.5, z: 5.4 }, { x: -1.8, z: 5.6 }, { x: 5.8, z: 1.2 },
  ]);
  makeSnow(b, 200, 17, 9, 1.0);
  makeFireworks(b, [
    { x: -6, y: 9, z: -8, color: '#ffcf4a', t0: 8 },
    { x: 5, y: 10, z: -9, color: '#ff6a5a', t0: 11 },
    { x: 0, y: 11, z: -10, color: '#7ab8ff', t0: 14.5 },
  ]);
  return b.finish(26, [
    still(0, 6, -9, 3.6, 11, 0, 1.4, -2),
    push(6, 14, 5, 2.2, 8, 1.5, 1.2, 4.5, 0, 1.0, 0.5),
    still(14, 26, 0, 6.5, 13, 0, 2.5, -6),
  ], () => {
    ctx.say(cook, ctx.phrase.local + '!', 3);
    ctx.sound('win');
    kid.playEmote('cheer');
    dad.playEmote('dance');
  });
}

function samovarB(bat: Batch, x: number, y: number, z: number): void {
  bat.add(SPH(), '#c9962e', M4(x, y + 0.55, z, 0, 0.42, 0.55));
  bat.add(CYL(8), '#a87a24', M4(x, y + 1.15, z, 0, 0.12, 0.3));
  bat.add(CYL(8), '#8a5a1a', M4(x, y + 0.08, z, 0, 0.3, 0.12));
  bat.add(SPH(), '#ff9a3a', M4(x, y + 0.55, z + 0.4, 0, 0.07));
}

// ---------- traditions 2: Kupala wreaths on the river ----------

export function traditionsKupala(ctx: SceneCtx): StagedScene {
  const b = new B(ctx);
  const bat = new Batch();
  birchInto(bat, -8, 0, -5, 1.1);
  birchInto(bat, 8.5, 0, -4, 1.0);
  birchInto(bat, -6, 0, 6, 0.8);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.4;
    bat.add(CYL(6), '#5a3a24', M4(Math.cos(a) * 1.1, 0.4, -5 + Math.sin(a) * 1.1, a, 0.11, 0.8));
  }
  bat.add(BALL(), '#3a3a3a', M4(0, 0.3, -5, 0, 1.0, 0.4));
  b.batch(bat);
  const river = new THREE.Mesh(
    new THREE.PlaneGeometry(7, 26),
    new THREE.MeshStandardMaterial({ color: '#2e5a7a', roughness: 0.2, metalness: 0.15 }),
  );
  river.rotation.x = -Math.PI / 2;
  river.position.set(-1, 0.1, -1);
  ctx.root.add(river);
  b.dis.push(river.geometry, river.material as THREE.Material);
  const flames: THREE.Mesh[] = [];
  for (let i = 0; i < 2; i++) {
    const f = new THREE.Mesh(CONE(7), b.mat('#ffcf4a', 0.6, { emissive: '#ff7a1a', emissiveIntensity: 1.6 }));
    f.position.set((i - 0.5) * 0.4, 0.75, -5);
    f.scale.set(0.35, 0.7, 0.35);
    ctx.root.add(f);
    flames.push(f);
  }
  const glow = new THREE.PointLight('#ff9a3a', 9, 10, 1.8);
  glow.position.set(0, 1.4, -5);
  ctx.root.add(glow);
  b.dis.push(glow as unknown as { dispose(): void });
  interface Wreath { g: THREE.Group; x: number; off: number }
  const wreaths: Wreath[] = [];
  for (let i = 0; i < 4; i++) {
    const g = new THREE.Group();
    const ring = new THREE.Mesh(CONE(8), b.mat(['#e8642e', '#c22f4a', '#f2a33a', '#e8e86a'][i % 4]!, 0.8));
    ring.rotation.x = Math.PI;
    ring.scale.set(0.3, 0.12, 0.3);
    const candle = new THREE.Mesh(SPH(), b.mat('#ffe9a8', 0.4,
      { emissive: '#ffb03a', emissiveIntensity: 2.2 }));
    candle.scale.setScalar(0.06);
    candle.position.y = 0.1;
    g.add(ring, candle);
    ctx.root.add(g);
    wreaths.push({ g, x: -3 + i * 1.4, off: i * 2.3 });
  }
  b.ticks.push((t) => {
    flames.forEach((f, i) => {
      f.scale.y = 0.7 * (1 + Math.sin(t * 10 + i * 2.4) * 0.25);
    });
    glow.intensity = 8 + Math.sin(t * 10) * 2;
    for (const w of wreaths) {
      const k = ((t * 0.5 + w.off) % 12) / 12;
      w.g.position.set(w.x + Math.sin(k * 9 + w.off) * 0.5, 0.22, 8 - k * 20);
      w.g.rotation.y = t * 0.4 + w.off;
    }
  });
  const singer = b.rig(3.2, 3.4, -2.6, 'grandma');
  const girl = b.rig(1.6, 4.4, -2.9, 'kid');
  crowdStill(b, [
    { x: -3.4, z: -3.2, ry: 1.2 }, { x: -4.4, z: -1.6, ry: 1.5 }, { x: 4.6, z: -2.4, ry: -1.2 },
    { x: 5.4, z: -0.6, ry: -1.6 }, { x: -5.2, z: 1.8, ry: 0.8 }, { x: 5.8, z: 2.2, ry: -0.8 },
  ]);
  makeBird(b, '#e8e8f0', 0, 6, -4, 1);
  return b.finish(22, [
    still(0, 6, 6, 3.4, 11, -0.5, 1, -3),
    push(6, 14, 5, 2.6, 9.5, 3.5, 2.4, 8, -1, 0.3, -3),
    orbit(14, 22, 10, 3.2, 0.5, 1.4, 1),
  ], () => {
    ctx.say(singer, ctx.phrase.local + '!', 3);
    ctx.sound('join');
    girl.playEmote('dance');
  });
}
