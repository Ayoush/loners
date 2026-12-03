// India kit scenes, part B: history, genius, today, world, beliefs,
// hospitality. Same conventions as in-scenes-a.ts.
import * as THREE from 'three';
import type { SceneCtx, SceneBuilder, StagedScene } from '../kit-types.ts';
import { bakeInto, part, shot, troupe, greets, staged } from './in-util.ts';
import { elephant, tiger, peacock, monkey, camel, hornbill, egret, rhino } from './in-animals.ts';
import { diyaRow, marigoldArch, thaliTable, tajMini, rocketPad, solarRow, kiteFlock, yogaRow, sapling, zeroBoard, chaiStall, flagPole, chessBoard } from './in-props.ts';

function driveRigs(rigs: { update(t: number, dt: number, speed: number): void }[], t: number, dt: number): void {
  rigs.forEach((r) => r.update(t, dt, 0));
}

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

// ---- history: "Five thousand years deep" ----

function historyTaj(ctx: SceneCtx): StagedScene {
  undergrowth(ctx, 10);
  const rigs = troupe(ctx, 4, 6);
  const taj = tajMini(); taj.g.position.set(0, 0, -5); taj.g.rotation.y = 0.35; ctx.root.add(taj.g);
  const eg1 = egret(); eg1.g.position.set(-3, 0, 1); ctx.root.add(eg1.g);
  const eg2 = egret(); eg2.g.position.set(3.2, 0, 0.6); ctx.root.add(eg2.g);
  const kites = kiteFlock(3); ctx.root.add(kites.g);
  return staged(ctx, 24,
    [
      shot(0, 9, [-5.5, 1.9, 6], [0.2, 1.7, -3.8], [-4, 1.7, 4.8], [0.2, 1.7, -3.8]),
      shot(9, 17, [7, 4.2, 5.5], [0, 1.5, -4], [0, 6, 8.5], [0, 1.5, -4]),
      shot(17, 24, [0, 2.2, 10], [0, 1.8, -2]),
    ],
    () => {
      rigs[0].playEmote('wave');
      greets(ctx, rigs[0]);
      try { ctx.sound('join'); } catch { /* decorative */ }
    },
    (t, dt) => {
      // Dawn blush: the marble warms as the sun rises. Tight match so the
      // shared clay cache never tints another prop (booth cream is bluer).
      const k = Math.min(1, t / 18);
      taj.g.traverse((o: THREE.Object3D) => {
        const m = o as THREE.Mesh;
        if (m.isMesh && (m.material as THREE.MeshStandardMaterial).color) {
          const c = (m.material as THREE.MeshStandardMaterial).color;
          if (Math.abs(c.r - 0.953) < 0.012 && Math.abs(c.b - 0.863) < 0.03) {
            c.setRGB(0.953, 0.914 - k * 0.1, 0.863 - k * 0.14);
          }
        }
      });
      eg1.update(t, dt); eg2.update(t + 2, dt); kites.update(t, dt);
      driveRigs(rigs, t, dt);
    });
}

function historyChess(ctx: SceneCtx): StagedScene {
  undergrowth(ctx, 6);
  const rigs = troupe(ctx, 6, 4.5);
  const board = chessBoard(); board.g.position.set(0, 0, -2); ctx.root.add(board.g);
  const mky1 = monkey(); mky1.g.position.set(-5, 0, 2); ctx.root.add(mky1.g);
  const mky2 = monkey(0.8); mky2.g.position.set(5, 0, 1); ctx.root.add(mky2.g);
  let last = -1;
  return staged(ctx, 24,
    [
      shot(0, 8, [0, 8, 8], [0, 0.3, -2], [5, 6, 6], [0, 0.3, -2]),
      shot(8, 16, [-5, 1.8, 4], [0, 0.6, -2], [5, 1.8, 4], [0, 0.6, -2]),
      shot(16, 24, [0, 4, 9], [0, 0.5, -2]),
    ],
    () => {
      greets(ctx, rigs[1]);
      rigs[1].playEmote('cheer');
      try { ctx.sound('chat'); } catch { /* decorative */ }
    },
    (t, dt) => {
      const m = Math.floor(t / 4);
      if (m !== last) { last = m; board.move(m); }
      mky1.update(t, dt); mky2.update(t + 2, dt);
      driveRigs(rigs, t, dt);
    });
}

// ---- genius: "Zero and beyond" ----

function geniusMoon(ctx: SceneCtx): StagedScene {
  const rigs = troupe(ctx, 6, 5);
  const pad = rocketPad(); pad.g.position.set(0, 0, -5); ctx.root.add(pad.g);
  // Star dome: one Points shell overhead.
  const N = 260;
  const pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    const a = Math.random() * Math.PI * 2, e = 0.3 + Math.random() * 1.2, r = 40;
    pos[i * 3] = Math.cos(a) * Math.cos(e) * r;
    pos[i * 3 + 1] = Math.sin(e) * r * 0.6 + 3;
    pos[i * 3 + 2] = Math.sin(a) * Math.cos(e) * r;
  }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: '#fff3c8', size: 0.35 }));
  ctx.root.add(stars);
  let launched = false;
  return staged(ctx, 26,
    [
      shot(0, 9, [-9, 3, 7], [0, 2, -5], [-5, 2.5, 6], [0, 2.5, -5]),
      shot(9, 17, [6, 1.8, 5], [0, 3, -5], [9, 4, 7], [0, 2, -5]),
      shot(17, 26, [0, 7, 11], [0, 2, -4]),
    ],
    () => {
      rigs.forEach((r) => r.playEmote('cheer'));
      try { ctx.sound('win'); } catch { /* decorative */ }
    },
    (t, dt) => {
      if (t > 12 && !launched) { launched = true; pad.launch(); }
      if (launched && pad.g.position.y < 6) pad.g.position.y += dt * 1.1;
      pad.update(t, dt);
      driveRigs(rigs, t, dt);
    });
}

function geniusChai(ctx: SceneCtx): StagedScene {
  undergrowth(ctx, 6);
  const rigs = troupe(ctx, 5, 4.5);
  const stall = chaiStall(); stall.g.position.set(-2, 0, -2); ctx.root.add(stall.g);
  const zb = zeroBoard(); zb.g.position.set(2.5, 0, -4); zb.g.rotation.y = -0.3; ctx.root.add(zb.g);
  const mky = monkey(); mky.g.position.set(5.2, 0, -2.5); ctx.root.add(mky.g);
  return staged(ctx, 20,
    [
      shot(0, 7, [-6, 2.2, 6], [-2, 1.2, -2]),
      shot(7, 14, [5, 2, 4], [2.5, 1.2, -4], [7, 3, 6], [0, 1, -2]),
      shot(14, 20, [0, 6, 10], [0, 1, -2]),
    ],
    () => {
      greets(ctx, rigs[0]);
      rigs[0].playEmote('namaste');
      try { ctx.sound('chat'); } catch { /* decorative */ }
    },
    (t, dt) => {
      stall.update(t, dt); mky.update(t, dt);
      rigs.forEach((r, i) => { r.root.position.y = Math.abs(Math.sin(t * 2 + i * 2)) * 0.08; });
      driveRigs(rigs, t, dt);
    });
}

// ---- today: "India right now" ----

function todaySolar(ctx: SceneCtx): StagedScene {
  const rigs = troupe(ctx, 5, 5.5);
  const solar = solarRow(6); solar.g.position.set(0, 0, -5); ctx.root.add(solar.g);
  const cam = camel(); cam.g.position.set(-8, 0, 2); cam.g.rotation.y = 1.2; ctx.root.add(cam.g);
  const flag = flagPole(4.5); flag.g.position.set(5.5, 0, -3); ctx.root.add(flag.g);
  return staged(ctx, 22,
    [
      shot(0, 8, [-10, 3, 7], [0, 1, -5], [-5, 2, 6], [0, 1, -5]),
      shot(8, 15, [7, 2.5, 5], [3, 1.5, -4]),
      shot(15, 22, [0, 7, 11], [0, 1, -3]),
    ],
    () => {
      rigs[0].playEmote('wave');
      try { ctx.sound('join'); } catch { /* decorative */ }
    },
    (t, dt) => {
      const k = Math.min(1, t / 16);
      cam.g.position.x = -8 + k * 10;
      cam.update(t, dt); solar.update(t, dt); flag.update(t, dt);
      driveRigs(rigs, t, dt);
    });
}

function todayJavelin(ctx: SceneCtx): StagedScene {
  const rigs = troupe(ctx, 6, 5);
  const flag = flagPole(5); flag.g.position.set(-5, 0, -5); ctx.root.add(flag.g);
  // The silver throw: a javelin arcs across the clearing and lands quivering.
  const jg = new THREE.Group();
  const shaft = part(new THREE.CylinderGeometry(0.045, 0.045, 1.9, 6), '#f3e6cf', 0, -0.15, 0);
  const tip = part(new THREE.ConeGeometry(0.07, 0.3, 6), '#c22f4a', 0, 0.95, 0);
  jg.add(shaft, tip);
  ctx.root.add(jg);
  const jav = jg;
  return staged(ctx, 22,
    [
      shot(0, 7, [-7, 2, 6], [0, 1.2, 0]),
      shot(7, 13, [0, 1.5, 9], [0, 4, -6], [0, 3, 8], [0, 2, -6]),
      shot(13, 22, [0, 6, 10], [0, 1, -2]),
    ],
    () => {
      rigs.forEach((r) => r.playEmote('cheer'));
      try { ctx.sound('win'); } catch { /* decorative */ }
    },
    (t, dt) => {
      const k = THREE.MathUtils.clamp((t - 6) / 3, 0, 1);
      const x = -4 + k * 9, y = 1.5 + Math.sin(k * Math.PI) * 5, z = -k * 5;
      jav.position.set(x, y, z);
      jav.rotation.z = -0.9 + k * 0.5;
      jav.rotation.y = 0.3;
      if (k >= 1) jav.rotation.x = Math.sin(t * 20) * 0.03;
      flag.update(t, dt);
      rigs.forEach((r, i) => { r.root.position.y = k > 0.9 ? Math.abs(Math.sin(t * 5 + i)) * 0.3 : 0; });
      driveRigs(rigs, t, dt);
    });
}

// ---- world: "Gifts for the planet" ----

function worldYoga(ctx: SceneCtx): StagedScene {
  undergrowth(ctx, 8);
  const rigs = troupe(ctx, 6, 4.2);
  const mats = yogaRow(6); mats.g.position.set(0, 0.01, 0); ctx.root.add(mats.g);
  const arch = marigoldArch(8, 3.6); arch.g.position.set(0, 0, -6); ctx.root.add(arch.g);
  const birds = hornbill(0, 10, -6, 9, 0.35); ctx.root.add(birds.g);
  return staged(ctx, 26,
    [
      shot(0, 9, [-10, 2.5, 8], [0, 1, -1], [-6, 2, 6], [0, 1, -1]),
      shot(9, 18, [0, 8, 9], [0, 0.5, -1], [8, 5, 7], [0, 0.5, -1]),
      shot(18, 26, [0, 3, 11], [0, 1.2, -1]),
    ],
    () => {
      try { ctx.sound('join'); } catch { /* decorative */ }
    },
    (t, dt) => {
      // One shared breath: everyone rises and folds together, slowly.
      const br = Math.sin(t * 0.55);
      rigs.forEach((r, i) => {
        r.root.position.y = Math.max(0, br) * 0.22;
        r.root.rotation.x = Math.min(0, br) * 0.28;
        void i;
      });
      birds.update(t, dt);
      driveRigs(rigs, t, dt);
    });
}

// ---- beliefs: "What we hold dear" ----

function beliefsTree(ctx: SceneCtx): StagedScene {
  const rigs = troupe(ctx, 5, 4.5);
  // Grand khejri: trunk + hanging pods baked, flat canopy breathing above.
  const kg = new THREE.Group();
  const KS: THREE.Mesh[] = [];
  const trunk = part(new THREE.CylinderGeometry(0.35, 0.5, 3.4, 9), '#6b4a30', -3, 1.7, -4);
  trunk.updateMatrix(); KS.push(trunk);
  for (let i = 0; i < 6; i++) {
    const pod = part(new THREE.CylinderGeometry(0.03, 0.03, 0.8, 5), '#c9a13a',
      -3 + (Math.cos(i * 1.1) * 2), 3.2, -4 + (Math.sin(i * 1.1) * 2));
    pod.updateMatrix(); KS.push(pod);
  }
  bakeInto(kg, KS);
  ctx.root.add(kg);
  const canopyGeo = new THREE.SphereGeometry(3.2, 12, 8);
  canopyGeo.scale(1, 0.45, 1);
  const canopy = part(canopyGeo, '#5a7a3a', -3, 4.2, -4);
  ctx.root.add(canopy);
  const young = sapling(); young.g.position.set(2.5, 0, -2); ctx.root.add(young.g);
  const e = elephant(0.8); e.g.position.set(6, 0, -5); e.g.rotation.y = -0.6; ctx.root.add(e.g);
  return staged(ctx, 24,
    [
      shot(0, 8, [-9, 2.5, 6], [-3, 2.5, -4], [-6, 2, 5], [-2, 2, -4]),
      shot(8, 16, [5, 2, 4], [2.5, 0.8, -2]),
      shot(16, 24, [0, 7, 11], [0, 1.5, -3]),
    ],
    () => {
      greets(ctx, rigs[2]);
      rigs[2].playEmote('namaste');
      try { ctx.sound('chat'); } catch { /* decorative */ }
    },
    (t, dt) => {
      young.pour(t < 10 ? THREE.MathUtils.clamp(t / 3, 0, 1) : Math.max(0, 1 - (t - 10) / 3));
      e.update(t, dt);
      canopy.position.y = 4.2 + Math.sin(t * 0.8) * 0.08;
      driveRigs(rigs, t, dt);
    });
}

function beliefsLamps(ctx: SceneCtx): StagedScene {
  undergrowth(ctx, 8);
  const rigs = troupe(ctx, 5, 5);
  const lamps = diyaRow(7, 1.0);
  lamps.g.position.set(0, 0, -4);
  ctx.root.add(lamps.g);
  const eg1 = egret(); eg1.g.position.set(-4, 0, -2); ctx.root.add(eg1.g);
  const eg2 = egret(); eg2.g.position.set(-2.8, 0, -1); ctx.root.add(eg2.g);
  const rh = rhino(0.7); rh.g.position.set(6, 0, -4); rh.g.rotation.y = -0.5; ctx.root.add(rh.g);
  return staged(ctx, 22,
    [
      shot(0, 8, [0, 1.4, 9], [0, 0.5, -4], [-5, 2.5, 6], [-2, 0.8, -3]),
      shot(8, 15, [7, 2, 5], [4, 1, -4]),
      shot(15, 22, [0, 6, 10], [0, 1, -2]),
    ],
    () => {
      rigs.forEach((r) => r.playEmote('namaste'));
      try { ctx.sound('win'); } catch { /* decorative */ }
    },
    (t, dt) => {
      lamps.update(t, dt);
      eg1.update(t, dt); eg2.update(t + 1, dt); rh.update(t, dt);
      driveRigs(rigs, t, dt);
    });
}

// ---- hospitality: "The guest is God" ----

function hospitalityFeast(ctx: SceneCtx): StagedScene {
  const rigs = troupe(ctx, 6, 5);
  const t1 = thaliTable(1); t1.g.position.set(0, 0, -2); ctx.root.add(t1.g);
  const stall = chaiStall(); stall.g.position.set(-4.5, 0, -4); ctx.root.add(stall.g);
  const arch = marigoldArch(6, 3.6); arch.g.position.set(0, 0, 3.5); ctx.root.add(arch.g);
  const lamps = diyaRow(5, 1.0); lamps.g.position.set(3.5, 0, 1); ctx.root.add(lamps.g);
  const pk = peacock(); pk.g.position.set(-6, 0, 0); ctx.root.add(pk.g);
  const tg = tiger(0.8); tg.g.position.set(7, 0, -5); tg.g.rotation.y = -0.5; ctx.root.add(tg.g);
  return staged(ctx, 26,
    [
      shot(0, 9, [0, 2.5, 12], [0, 1, 3.5], [0, 2, 9], [0, 1, -2]),
      shot(9, 18, [-7, 2, 5], [0, 1, -2], [7, 2, 5], [-1, 1, -2]),
      shot(18, 26, [0, 6, 11], [0, 1, -2]),
    ],
    () => {
      greets(ctx, rigs[0]);
      rigs[0].playEmote('namaste');
      rigs.forEach((r, i) => { if (i > 0) r.playEmote(i % 2 ? 'wave' : 'cheer'); });
      try { ctx.sound('win'); } catch { /* decorative */ }
    },
    (t, dt) => {
      stall.update(t, dt); lamps.update(t, dt);
      pk.update(t, dt); tg.update(t, dt);
      rigs.forEach((r, i) => { r.root.position.y = Math.abs(Math.sin(t * 2.5 + i)) * 0.12; });
      driveRigs(rigs, t, dt);
    });
}

export const scenesB: Record<string, SceneBuilder[]> = {
  history: [historyTaj, historyChess],
  genius: [geniusMoon, geniusChai],
  today: [todaySolar, todayJavelin],
  world: [worldYoga],
  beliefs: [beliefsTree, beliefsLamps],
  hospitality: [hospitalityFeast],
};
