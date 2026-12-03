// India kit scenes, part A: welcome, languages, diversity, traditions, food.
// Every scene: 6+ characters or animals, clear beginning-highlight-end arc,
// 10-30 s, 2-4 movie shots. Coordinates: origin = clearing centre on the
// ground, +Z toward the road (road runs along X at z ≈ +radius).
import * as THREE from 'three';
import type { SceneCtx, SceneBuilder, StagedScene } from '../kit-types.ts';
import { bakeInto, clay, part, shot, troupe, greets, staged } from './in-util.ts';
import { elephant, elephantCalf, peacock, monkey, rhino, hornbill, egret } from './in-animals.ts';
import { diyaRow, marigoldArch, thaliTable, toyTrain, chaiStall } from './in-props.ts';

/** Soft bush ring so the clearing edge reads as jungle: baked to 2 meshes. */
function undergrowth(ctx: SceneCtx, n = 10): void {
  const g = new THREE.Group();
  const S: THREE.Mesh[] = [];
  const R = ctx.radius;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + 0.2;
    const r = R * (0.95 + (i % 3) * 0.12);
    const s = 0.5 + (i % 4) * 0.2;
    const geo = new THREE.IcosahedronGeometry(s, 1);
    geo.scale(1, 0.7, 1);
    const b = part(geo, i % 2 ? '#2f7a35' : '#69a84f', Math.cos(a) * r, 0.3 * s, Math.sin(a) * r);
    b.updateMatrix();
    S.push(b);
  }
  bakeInto(g, S);
  ctx.root.add(g);
}

function driveRigs(rigs: { update(t: number, dt: number, speed: number): void }[], t: number, dt: number): void {
  rigs.forEach((r) => r.update(t, dt, 0));
}

// ---- welcome: "A land of rivers and light" ----

function welcomeElephants(ctx: SceneCtx): StagedScene {
  const R = ctx.radius;
  undergrowth(ctx, 12);
  const rigs = troupe(ctx, 4, 6.5);
  const e1 = elephant(1); e1.g.position.set(-7, 0, -5); e1.g.rotation.y = 0.5;
  const e2 = elephant(0.85); e2.g.position.set(-10, 0, -2); e2.g.rotation.y = 0.7;
  const calf = elephantCalf(); calf.g.position.set(-5.2, 0, -3.4); calf.g.rotation.y = 0.4;
  ctx.root.add(e1.g, e2.g, calf.g);
  const birds = hornbill(0, 9, -5, 8, 0.45); ctx.root.add(birds.g);
  const birds2 = hornbill(2, 10, -6, 6, 0.6); ctx.root.add(birds2.g);
  const pool = new THREE.Mesh(new THREE.CircleGeometry(2.2, 20),
    new THREE.MeshStandardMaterial({ color: '#7fc6d6', roughness: 0.3 }));
  pool.rotation.x = -Math.PI / 2; pool.position.set(3.5, 0.02, -3);
  ctx.root.add(pool);
  const eg = egret(); eg.g.position.set(4.5, 0, -2.2); ctx.root.add(eg.g);
  return staged(ctx, 26,
    [
      shot(0, 9, [-16, 6, 10], [0, 2, -3], [-10, 3.5, 7], [-2, 2, -3]),
      shot(9, 17, [6, 2.2, 9], [-4, 1.8, -4], [9, 3, 5], [-5, 1.5, -4]),
      shot(17, 26, [-4, 8, 12], [0, 1, -3]),
    ],
    () => {
      greets(ctx, rigs[0]);
      rigs[0].playEmote('namaste');
      rigs[1].playEmote('wave');
      try { ctx.sound('join'); } catch { /* decorative */ }
    },
    (t, dt) => {
      const k = Math.min(1, t / 14);
      e1.g.position.x = -7 + k * 5; e2.g.position.x = -10 + k * 5; calf.g.position.x = -5.2 + k * 5;
      e1.update(t, dt); e2.update(t + 2, dt); calf.update(t + 4, dt);
      birds.update(t, dt); birds2.update(t + 3, dt); eg.update(t, dt);
      driveRigs(rigs, t, dt);
    });
}

function welcomeRain(ctx: SceneCtx): StagedScene {
  const R = ctx.radius;
  undergrowth(ctx, 10);
  const rigs = troupe(ctx, 6, 5);
  const pk = peacock(); pk.g.position.set(4, 0, -4); ctx.root.add(pk.g);
  const mky = monkey(); mky.g.position.set(-4, 0, -3); ctx.root.add(mky.g);
  // Monsoon streaks: one Points cloud, wraps around.
  const N = 350;
  const pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 2 * R;
    pos[i * 3 + 1] = Math.random() * 9;
    pos[i * 3 + 2] = (Math.random() - 0.5) * 2 * R;
  }
  const rainG = new THREE.BufferGeometry();
  rainG.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const rain = new THREE.Points(rainG, new THREE.PointsMaterial({
    color: '#bfe0ff', size: 0.09, transparent: true, opacity: 0.7,
  }));
  ctx.root.add(rain);
  return staged(ctx, 22,
    [
      shot(0, 8, [0, 1.2, 11], [0, 3, -2], [0, 2.2, 9], [0, 2.5, -3]),
      shot(8, 15, [-9, 4, 6], [2, 1.5, -2], [9, 4, 6], [-2, 1.5, -2]),
      shot(15, 22, [5, 6, 10], [0, 1, -2]),
    ],
    () => {
      rigs.forEach((r, i) => { if (i % 2 === 0) r.playEmote('cheer'); else r.playEmote('dance'); });
      try { ctx.sound('join'); } catch { /* decorative */ }
    },
    (t, dt) => {
      const a = rainG.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < N; i++) {
        let y = a.getY(i) - dt * 9;
        if (y < 0) y = 9;
        a.setY(i, y);
      }
      a.needsUpdate = true;
      pk.update(t, dt); mky.update(t, dt);
      driveRigs(rigs, t, dt);
    });
}

// ---- languages: "A hundred ways to say mother" ----

function languagesTrain(ctx: SceneCtx): StagedScene {
  const R = ctx.radius;
  undergrowth(ctx, 8);
  const rigs = troupe(ctx, 6, 5.5);
  const train = toyTrain();
  train.g.position.set(-4, 0, -6);
  train.g.rotation.y = 0.06;
  ctx.root.add(train.g);
  const arch = marigoldArch(4, 2.8);
  arch.g.position.set(5, 0, 2);
  ctx.root.add(arch.g);
  return staged(ctx, 24,
    [
      shot(0, 8, [-14, 3, 8], [-4, 1, -6], [-8, 2.5, 6], [-4, 1, -6]),
      shot(8, 16, [4, 2, 8], [5, 1.2, 0], [8, 3, 6], [4, 1, -1]),
      shot(16, 24, [0, 7, 11], [0, 1, -3]),
    ],
    () => {
      greets(ctx, rigs[2]);
      rigs[2].playEmote('namaste');
      rigs.forEach((r, i) => { if (i !== 2) r.playEmote('wave'); });
      try { ctx.sound('join'); } catch { /* decorative */ }
    },
    (t, dt) => {
      train.g.position.x = -4 + Math.min(1, t / 16) * 8;
      train.update(t, dt);
      rigs.forEach((r, i) => {
        r.root.position.y = Math.abs(Math.sin(t * 3 + i)) * 0.15;
      });
      driveRigs(rigs, t, dt);
    });
}

function languagesSchool(ctx: SceneCtx): StagedScene {
  undergrowth(ctx, 8);
  const rigs = troupe(ctx, 6, 4.5);
  const stall = chaiStall(); stall.g.position.set(-5, 0, 3); ctx.root.add(stall.g);
  const board = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.5, 0.1), clay('#2b3a2e'));
  board.position.set(0, 1.5, -6.5);
  ctx.root.add(board);
  return staged(ctx, 20,
    [
      shot(0, 7, [-6, 2.5, 7], [0, 1.2, -2], [-3, 2, 5], [0, 1.2, -2]),
      shot(7, 14, [5, 2, 2], [-5, 1, 3]),
      shot(14, 20, [0, 6, 10], [0, 1, -2]),
    ],
    () => {
      greets(ctx, rigs[1]);
      rigs[1].playEmote('wave');
      try { ctx.sound('chat'); } catch { /* decorative */ }
    },
    (t, dt) => {
      rigs.forEach((r, i) => {
        r.root.rotation.y = Math.sin(t * 0.8 + i) * 0.4 + Math.PI;
      });
      stall.update(t, dt);
      driveRigs(rigs, t, dt);
    });
}

// ---- diversity: "Many peoples, one thali" ----

function diversityRhino(ctx: SceneCtx): StagedScene {
  undergrowth(ctx, 14);
  const rigs = troupe(ctx, 4, 6);
  const rh = rhino(1); rh.g.position.set(-6, 0, -5); rh.g.rotation.y = 0.6;
  const calf = rhino(0.5); calf.g.position.set(-4.4, 0, -3.6); calf.g.rotation.y = 0.5;
  ctx.root.add(rh.g, calf.g);
  const eg1 = egret(); eg1.g.position.set(3, 0, -4); ctx.root.add(eg1.g);
  const eg2 = egret(); eg2.g.position.set(4.2, 0, -3); ctx.root.add(eg2.g);
  // Tall grass tufts the rhinos push through, baked to 2 meshes.
  const tg = new THREE.Group();
  const TS: THREE.Mesh[] = [];
  for (let i = 0; i < 8; i++) {
    const tuft = part(new THREE.ConeGeometry(0.3, 1.4, 6), i % 2 ? '#7c9a3a' : '#c9a13a',
      -8 + i * 1.6, 0.6, -6 - (i % 3));
    tuft.updateMatrix();
    TS.push(tuft);
  }
  bakeInto(tg, TS);
  ctx.root.add(tg);
  return staged(ctx, 24,
    [
      shot(0, 9, [-14, 2.5, 6], [-4, 1.2, -4], [-9, 2, 5], [-3, 1.2, -4]),
      shot(9, 17, [7, 3, 7], [-3, 1.2, -4]),
      shot(17, 24, [0, 8, 11], [0, 1, -3]),
    ],
    () => {
      rigs[0].playEmote('wave');
      try { ctx.sound('join'); } catch { /* decorative */ }
    },
    (t, dt) => {
      const k = Math.min(1, t / 15);
      rh.g.position.x = -6 + k * 6; calf.g.position.x = -4.4 + k * 6;
      rh.update(t, dt); calf.update(t + 1.5, dt);
      eg1.update(t, dt); eg2.update(t + 2, dt);
      driveRigs(rigs, t, dt);
    });
}

function diversityGarba(ctx: SceneCtx): StagedScene {
  const rigs = troupe(ctx, 6, 4);
  const lamps = diyaRow(9, 1.1);
  lamps.g.position.set(0, 0, -6.5);
  ctx.root.add(lamps.g);
  const arch = marigoldArch(6, 3.6);
  arch.g.position.set(0, 0, -3);
  ctx.root.add(arch.g);
  const pk = peacock(); pk.g.position.set(6, 0, -2); ctx.root.add(pk.g);
  return staged(ctx, 26,
    [
      shot(0, 9, [0, 9, 9], [0, 0.5, -2], [7, 6, 7], [0, 0.5, -2]),
      shot(9, 18, [-7, 2, 5], [0, 1, -2], [7, 2, 5], [0, 1, -2]),
      shot(18, 26, [0, 3, 10], [0, 1.2, -2]),
    ],
    () => {
      rigs.forEach((r) => r.playEmote('dance'));
      try { ctx.sound('win'); } catch { /* decorative */ }
    },
    (t, dt) => {
      // Garba circle: dancers revolve while dancing in place.
      rigs.forEach((r, i) => {
        const a = (i / rigs.length) * Math.PI * 2 + 0.3 + t * 0.45;
        r.root.position.set(Math.cos(a) * 4, 0, Math.sin(a) * 3.2 - 0.5);
        r.root.rotation.y = -a + Math.PI / 2;
      });
      lamps.update(t, dt); pk.update(t, dt);
      driveRigs(rigs, t, dt);
    });
}

// ---- traditions: "Festivals of light and colour" ----

function traditionsDiya(ctx: SceneCtx): StagedScene {
  const rigs = troupe(ctx, 6, 5);
  for (const dz of [-5, -2.5, 0]) {
    const row = diyaRow(7, 1.0);
    row.g.position.set(0, 0, dz - 1);
    ctx.root.add(row.g);
  }
  const arch = marigoldArch(7, 3.8);
  arch.g.position.set(0, 0, -6);
  ctx.root.add(arch.g);
  return staged(ctx, 24,
    [
      shot(0, 8, [0, 1.1, 10], [0, 0.6, -3], [0, 2.2, 8], [0, 0.8, -3]),
      shot(8, 16, [-8, 3, 4], [0, 0.8, -3], [8, 3, 4], [0, 0.8, -3]),
      shot(16, 24, [0, 7, 11], [0, 1, -3]),
    ],
    () => {
      greets(ctx, rigs[3]);
      rigs.forEach((r) => r.playEmote('namaste'));
      try { ctx.sound('win'); } catch { /* decorative */ }
    },
    (t, dt) => {
      rigs.forEach((r, i) => {
        r.root.position.y = Math.sin(t * 1.2 + i) * 0.05;
      });
      driveRigs(rigs, t, dt);
    });
}

function traditionsHoli(ctx: SceneCtx): StagedScene {
  undergrowth(ctx, 8);
  const rigs = troupe(ctx, 6, 4.5);
  // Colour powder: one Points burst, thrown again and again.
  const N = 320;
  const pos = new Float32Array(N * 3);
  const vel = new Float32Array(N * 3);
  const col = new Float32Array(N * 3);
  const palette = [[0.95, 0.25, 0.5], [0.95, 0.65, 0.15], [0.3, 0.5, 0.9], [0.35, 0.7, 0.3], [0.7, 0.3, 0.8]]
    .map(([r, g, b]) => new THREE.Color(r, g, b));
  const seed = (i: number, spread: number) => {
    pos[i * 3] = (Math.random() - 0.5) * 2;
    pos[i * 3 + 1] = 1 + Math.random();
    pos[i * 3 + 2] = (Math.random() - 0.5) * 2;
    vel[i * 3] = (Math.random() - 0.5) * spread;
    vel[i * 3 + 1] = 1.5 + Math.random() * 2.5;
    vel[i * 3 + 2] = (Math.random() - 0.5) * spread;
    const c = palette[i % palette.length];
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  };
  for (let i = 0; i < N; i++) seed(i, 3);
  const pg = new THREE.BufferGeometry();
  pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  pg.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const powderMat = new THREE.PointsMaterial({
    size: 0.22, vertexColors: true, transparent: true, opacity: 0.95,
  });
  powderMat.toneMapped = false;
  const powder = new THREE.Points(pg, powderMat);
  ctx.root.add(powder);
  return staged(ctx, 22,
    [
      shot(0, 7, [-8, 3, 7], [0, 1.5, -1], [-5, 2, 6], [0, 1.5, -1]),
      shot(7, 14, [8, 2.5, 5], [0, 1.5, -1], [4, 4, 8], [0, 1.5, -1]),
      shot(14, 22, [0, 7, 10], [0, 1, -1]),
    ],
    () => {
      rigs.forEach((r, i) => { r.playEmote(i % 2 ? 'dance' : 'cheer'); });
      try { ctx.sound('win'); } catch { /* decorative */ }
    },
    (t, dt) => {
      const a = pg.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < N; i++) {
        let y = a.getY(i) + vel[i * 3 + 1] * dt;
        let x = a.getX(i) + vel[i * 3] * dt;
        vel[i * 3 + 1] -= dt * 3.5;
        if (y < 0.05) seed(i, 3);
        else { a.setX(i, x); a.setY(i, y); }
      }
      a.needsUpdate = true;
      rigs.forEach((r, i) => {
        r.root.position.y = Math.abs(Math.sin(t * 4 + i * 1.3)) * 0.3;
      });
      driveRigs(rigs, t, dt);
    });
}

// ---- food: "Eat with fingers" ----

function foodThali(ctx: SceneCtx): StagedScene {
  const rigs = troupe(ctx, 6, 5);
  const t1 = thaliTable(1); t1.g.position.set(-2, 0, -1); ctx.root.add(t1.g);
  const t2 = thaliTable(0.9); t2.g.position.set(2.2, 0, -2); ctx.root.add(t2.g);
  const stall = chaiStall(); stall.g.position.set(0, 0, -6); ctx.root.add(stall.g);
  const arch = marigoldArch(5, 3.2); arch.g.position.set(-4, 0, 3); ctx.root.add(arch.g);
  return staged(ctx, 22,
    [
      shot(0, 8, [-7, 2.5, 7], [-1, 0.8, -1], [-4, 2, 5], [0, 0.8, -1.5]),
      shot(8, 15, [6, 1.6, 4], [0, 0.8, -4]),
      shot(15, 22, [0, 6.5, 10], [0, 1, -2]),
    ],
    () => {
      greets(ctx, rigs[0]);
      rigs[0].playEmote('namaste');
      rigs.forEach((r, i) => { if (i > 0 && i % 2 === 0) r.playEmote('sit'); });
      try { ctx.sound('chat'); } catch { /* decorative */ }
    },
    (t, dt) => {
      stall.update(t, dt);
      driveRigs(rigs, t, dt);
    });
}

export const scenesA: Record<string, SceneBuilder[]> = {
  welcome: [welcomeElephants, welcomeRain],
  languages: [languagesTrain, languagesSchool],
  diversity: [diversityRhino, diversityGarba],
  traditions: [traditionsDiya, traditionsHoli],
  food: [foodThali],
};
