// Egypt kit scenes D: traditions rainbow spin, beliefs long table,
// hospitality tea. (Split from B/C to keep files small.)
import * as THREE from 'three';
import type { SceneBuilder, SceneCtx, StagedScene } from '../kit-types.ts';
import type { CharacterRig } from '../../contract.ts';
import {
  Baker, G, V3, addCrowd, dishes, glow, lanternPost, longTable, mv,
  orbit, palm, smooth, solid, stageScene,
} from './eg-clay.ts';
import { makeGoat, type Animal } from './eg-animals.ts';

interface Cast {
  rigs: CharacterRig[];
  animals: Animal[];
  own: THREE.Object3D[];
  geo: THREE.BufferGeometry[];
  mat: THREE.Material[];
}

function assembled(ctx: SceneCtx, cast: Cast): () => void {
  return () => {
    for (const r of cast.rigs) { ctx.root.remove(r.root); r.dispose(); }
    for (const a of cast.animals) { ctx.root.remove(a.group); a.dispose(); }
    for (const o of cast.own) ctx.root.remove(o);
    for (const g of cast.geo) g.dispose();
    for (const m of cast.mat) m.dispose();
  };
}

function stepAll(cast: Cast, t: number, dt: number): void {
  for (const r of cast.rigs) r.update(t, dt, 0);
  for (const a of cast.animals) a.update(t, dt);
}

function traditionsSpin(ctx: SceneCtx): StagedScene {
  const cast: Cast = { rigs: [], animals: [], own: [], geo: [], mat: [] };
  const H = (x: number, z: number): number => ctx.heightAt(x, z);

  // Moulid canopy + poles + drum circle + bulb strings.
  const s = new Baker(solid());
  s.add(G.cyl, '#fbf4e4', 0, H(0, -3) + 4.4, -3, 0, 0, 0, 3.4, 0.5, 3.4);
  for (let k = 0; k < 8; k++) {
    const col = k % 2 ? '#c8443a' : '#fbf4e4';
    const a = (k / 8) * Math.PI * 2;
    s.add(G.box, col, Math.cos(a) * 2.6, H(0, -3) + 3.6, -3 + Math.sin(a) * 2.6, 0.3 * Math.sin(a), 0, -0.3 * Math.cos(a), 1.2, 0.1, 1.6);
  }
  for (const [px, pz] of [[-3.2, -5.6], [3.2, -5.6], [-3.2, -0.4], [3.2, -0.4]] as const) {
    s.add(G.cyl, '#8a5a34', px, H(px, pz) + 1.8, pz, 0, 0, 0, 0.12, 3.6, 0.12);
  }
  for (let i = 0; i < 3; i++) {
    s.add(G.cyl, ['#a83a2a', '#2f6b9a', '#e8a13a'][i]!, -4 + i * 1.4, H(-4 + i * 1.4, 2.5) + 0.4, 2.5, 0, 0, 0, 0.32, 0.8, 0.32);
  }
  const g = new Baker(glow());
  for (let i = 0; i <= 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    g.add(G.sphere, i % 2 ? '#ffd98a' : '#ff9a6a', Math.cos(a) * 3.4, H(0, -3) + 4.0, -3 + Math.sin(a) * 3.4, 0, 0, 0, 0.12);
  }
  const smesh = s.build();
  const gmesh = g.build(false);
  ctx.root.add(smesh, gmesh);
  cast.own.push(smesh, gmesh);
  cast.geo.push(smesh.geometry as THREE.BufferGeometry, gmesh.geometry as THREE.BufferGeometry);

  // Confetti burst for the finale (one instanced mesh, hidden till then).
  const cgeo = new THREE.PlaneGeometry(0.16, 0.1);
  cast.geo.push(cgeo);
  const cmat = new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.DoubleSide });
  cast.mat.push(cmat);
  const conf = new THREE.InstancedMesh(cgeo, cmat, 36);
  const CM = new THREE.Matrix4(), CQ = new THREE.Quaternion(), CE = new THREE.Euler(), CC = new THREE.Color();
  const seeds: number[] = [];
  for (let i = 0; i < 36; i++) {
    seeds.push(ctx.rng() * 10);
    CM.makeScale(0.001, 0.001, 0.001);
    conf.setMatrixAt(i, CM);
    conf.setColorAt(i, CC.set(['#c8443a', '#e8a13a', '#2f6b9a', '#3d7a57'][i % 4]!));
  }
  conf.instanceMatrix.needsUpdate = true;
  if (conf.instanceColor) conf.instanceColor.needsUpdate = true;
  conf.frustumCulled = false;
  ctx.root.add(conf);
  cast.own.push(conf);

  cast.rigs = addCrowd(ctx, [
    { x: 0, z: -2.2, ry: 0, coat: '#e8a13a' }, // the rainbow spinner
    { x: -4, z: 1.4, ry: 0, base: 'sailor' }, { x: -2.6, z: 1.8, ry: 0 },
    { x: 3.4, z: 1.6, ry: Math.PI },
  ]);
  for (const [gx, gz] of [[-6, 3], [6.5, 3.4]] as const) {
    const goat = makeGoat(gx < 0 ? 1 : 0.55, gx < 0 ? '#e8e0cc' : '#c9b896');
    goat.group.position.set(gx, H(gx, gz), gz);
    ctx.root.add(goat.group);
    cast.animals.push(goat);
  }

  const dur = 22;
  let burst = false;
  return stageScene(dur, [
    mv(0, 7, V3(-11, 3, 9), V3(-4, 3, 7), V3(0, 1.5, -3), V3(0, 1.5, -3)),
    orbit(7, 15, 0, 1.5, -2, 9, 2.2, 3.6, 3.2),
    mv(15, 22, V3(7, 2.2, 6), V3(4, 2, 4), V3(0, 1.8, -2.5), V3(0, 1.8, -2.5)),
  ], () => {
    cast.rigs[1]!.playEmote('dance');
    cast.rigs[2]!.playEmote('dance');
    cast.rigs[3]!.playEmote('wave');
    ctx.say(cast.rigs[3]!, ctx.phrase.local, 4);
  }, (t, dt) => {
    cast.rigs[0]!.root.rotation.y += dt * (t > 10 ? 7 : 2.5); // spin-up highlight
    if (t > 14 && !burst) {
      burst = true;
      for (const r of cast.rigs) r.playEmote('cheer');
    }
    if (burst) { // confetti fountain over the spinner
      const bt = t - 14;
      for (let i = 0; i < 36; i++) {
        const sd = seeds[i]!;
        const a = sd * 2.4, up = 4.5 - sd * 0.28;
        const ft = Math.max(0, bt - (sd % 1.2));
        CE.set(ft * 5 + sd, sd, ft * 3);
        CQ.setFromEuler(CE);
        CM.compose(
          V3(Math.cos(a) * ft * 1.1, 2 + up * ft - 4.5 * ft * ft, -2.2 + Math.sin(a) * ft * 1.1),
          CQ, V3(1, 1, 1),
        );
        conf.setMatrixAt(i, CM);
      }
      conf.instanceMatrix.needsUpdate = true;
    }
    stepAll(cast, t, dt);
  }, assembled(ctx, cast));
}

function beliefsTable(ctx: SceneCtx): StagedScene {
  const cast: Cast = { rigs: [], animals: [], own: [], geo: [], mat: [] };
  const H = (x: number, z: number): number => ctx.heightAt(x, z);

  // One street, every prayer: houses both sides, lantern posts, the long table.
  const s = new Baker(solid());
  const cols = ['#e87aa8', '#e8c43a', '#7fb8c9', '#e8b48a'];
  for (let i = 0; i < 4; i++) {
    const x = -13.5 + i * 9;
    s.add(G.box, cols[i % cols.length]!, x, H(x, -7) + 1.3, -7, 0, 0, 0, 4.6, 2.6, 3);
    s.add(G.box, '#8a5a34', x, H(x, -7) + 2.7, -7, 0, 0, 0, 5, 0.28, 3.4);
  }
  longTable(s, -2, H(-2, 0), 0, 0, 5);
  const smesh = s.build();
  ctx.root.add(smesh);
  cast.own.push(smesh);
  cast.geo.push(smesh.geometry as THREE.BufferGeometry);
  const g = new Baker(glow());
  for (const px of [-8, -2, 4]) lanternPost(s, g, px, H(px, 3), 3, '#ffd98a');
  const gmesh = g.build(false);
  ctx.root.add(gmesh);
  cast.own.push(gmesh);
  cast.geo.push(gmesh.geometry as THREE.BufferGeometry);
  const d = new Baker(solid());
  const dg = new Baker(glow());
  dishes(d, dg, -2, H(-2, 0), 0, 0, 4);
  const dm = d.build(), dgm = dg.build(false);
  ctx.root.add(dm, dgm);
  cast.own.push(dm, dgm);
  cast.geo.push(dm.geometry as THREE.BufferGeometry, dgm.geometry as THREE.BufferGeometry);
  // Two table leaves that slide in so everyone fits, with their own dishes.
  interface Leaf { mesh: THREE.Mesh; x1: number }
  const leaves: Leaf[] = [];
  for (const [lx, dl] of [[-6.2, 0], [2.2, 1]] as const) {
    const lb = new Baker(solid());
    lb.add(G.box, '#fbf4e4', 0, 0.78, 0, 0, 0, 0, 2.4, 0.12, 1.1);
    for (const e of [-1, 1]) lb.add(G.box, '#8a5a34', e * 0.9, 0.39, 0, 0, 0, 0, 0.12, 0.78, 0.9);
    const lglow = new Baker(glow());
    dishes(lb, lglow, 0, 0, 0, 0, 2);
    const lm = lb.build();
    const lgm = lglow.build(false);
    lm.add(lgm);
    lm.position.set(lx + (dl === 0 ? -3 : 3), H(lx, 0), 0);
    ctx.root.add(lm);
    cast.own.push(lm);
    cast.geo.push(lm.geometry as THREE.BufferGeometry, lgm.geometry as THREE.BufferGeometry);
    leaves.push({ mesh: lm, x1: lx });
  }

  cast.rigs = addCrowd(ctx, [
    { x: -3.2, z: -1.5, ry: 0.2, base: 'grandma' }, { x: -0.6, z: 1.5, ry: Math.PI + 0.3 },
    { x: 1.8, z: -1.5, ry: -0.2, base: 'kid' }, { x: -2, z: -1.4, ry: 0.2, base: 'sailor' },
  ]);
  for (const [gx, gz, gs] of [[-7.5, 2.5, 1], [7.5, 2, 0.55]] as const) {
    const goat = makeGoat(gs, gs < 1 ? '#c9b896' : '#e8e0cc');
    goat.group.position.set(gx, H(gx, gz), gz);
    ctx.root.add(goat.group);
    cast.animals.push(goat);
  }

  const dur = 24;
  let fed = false;
  return stageScene(dur, [
    mv(0, 8, V3(-13, 3.5, 9), V3(-5, 3.5, 8), V3(-1, 1.2, -1), V3(0, 1.2, 0)),
    orbit(8, 16, -1, 1.4, 0, 10, 2.3, 3.8, 3.6),
    mv(16, 24, V3(6, 1.2, 5), V3(3.4, 1.3, 3.6), V3(-4, 1.4, -2), V3(-1, 1.2, 0)),
  ], () => {
    for (const r of cast.rigs) r.playEmote('wave');
    ctx.say(cast.rigs[0]!, ctx.phrase.local, 4);
  }, (t, dt) => {
    // The table grows: leaves slide in for late neighbours.
    const k1 = smooth(Math.min(1, Math.max(0, (t - 6) / 3)));
    const k2 = smooth(Math.min(1, Math.max(0, (t - 12) / 3)));
    leaves[0]!.mesh.position.x = leaves[0]!.x1 - 3 * (1 - k1);
    leaves[1]!.mesh.position.x = leaves[1]!.x1 + 3 * (1 - k2);
    if (t > 15 && !fed) { // room for everyone: elders are greeted standing
      fed = true;
      cast.rigs[0]!.playEmote('cheer');
      cast.rigs[3]!.playEmote('cheer');
    }
    if (fed) cast.animals[1]!.group.position.y = H(7.5, 2) + Math.abs(Math.sin(t * 7)) * 0.35;
    stepAll(cast, t, dt);
  }, assembled(ctx, cast));
}

function hospitalityTea(ctx: SceneCtx): StagedScene {
  const cast: Cast = { rigs: [], animals: [], own: [], geo: [], mat: [] };
  const H = (x: number, z: number): number => ctx.heightAt(x, z);

  // Painted doorway corner, tea table with six glowing glasses, stools.
  const s = new Baker(solid());
  s.add(G.box, '#3a7ac4', -4, H(-4, -4) + 1.5, -4, 0, 0.3, 0, 4, 3.0, 0.6); // blue doorway wall
  s.add(G.box, '#5a3a22', -4, H(-4, -4) + 1.1, -3.65, 0, 0.3, 0, 1.1, 1.9, 0.15);
  s.add(G.box, '#e8c43a', -4, H(-4, -4) + 3.15, -4, 0, 0.3, 0, 4.3, 0.3, 0.9);
  palm(s, 6.5, H(6.5, -3), -3, 1.0, -0.05);
  s.add(G.box, '#8a5a34', 0, H(0, 1) + 0.5, 1, 0, 0.1, 0, 1.6, 0.12, 1.0); // tea table
  for (const [cx, cz] of [[-1.1, 1], [1.1, 1], [-1.1, 2.2], [1.1, 2.2], [0, -0.2]] as const) {
    s.add(G.cyl, '#7a5a2e', cx, H(cx, cz) + 0.25, cz, 0, 0, 0, 0.28, 0.5, 0.28);
  }
  const smesh = s.build();
  ctx.root.add(smesh);
  cast.own.push(smesh);
  cast.geo.push(smesh.geometry as THREE.BufferGeometry);
  const g = new Baker(glow()); // six sweet teas, steaming in the sun
  const teaCols = ['#c96a2a', '#c96a2a', '#e8a13a', '#c96a2a', '#a83a2a', '#c96a2a'];
  teaCols.forEach((col, i) => {
    g.add(G.cyl, col, -0.5 + (i % 3) * 0.5, H(0, 1) + 0.68, 0.75 + Math.floor(i / 3) * 0.5, 0, 0, 0, 0.09, 0.14, 0.09);
  });
  const gmesh = g.build(false);
  ctx.root.add(gmesh);
  cast.own.push(gmesh);
  cast.geo.push(gmesh.geometry as THREE.BufferGeometry);
  // The host's kettle: it pours the practically-mandatory second glass.
  const k = new Baker(solid());
  k.add(G.sphere, '#c9a13a', 0, 0.2, 0, 0, 0, 0, 0.24, 0.22, 0.24);
  k.add(G.cyl, '#c9a13a', 0.28, 0.3, 0, 0, 0, -0.7, 0.05, 0.35, 0.05);
  const kettle = k.build();
  kettle.position.set(0.6, H(0.6, 0.2) + 1.3, 0.2);
  ctx.root.add(kettle);
  cast.own.push(kettle);
  cast.geo.push(kettle.geometry as THREE.BufferGeometry);

  cast.rigs = addCrowd(ctx, [
    { x: -12, z: 2, ry: 1.3, base: 'sailor' }, // host, walks the guest in
    { x: -13.2, z: 2.6, ry: 1.3 }, // the guest
    { x: -1.4, z: 0.2, ry: 2.8 }, { x: 1.4, z: 0.2, ry: -2.8 }, // the bill-fight
  ]);
  for (const [gx, gz, gs] of [[-3, 3.2, 1], [-4.2, 3.8, 0.55]] as const) {
    const goat = makeGoat(gs, gs < 1 ? '#c9b896' : '#e8e0cc');
    goat.group.position.set(gx, H(gx, gz), gz);
    ctx.root.add(goat.group);
    cast.animals.push(goat);
  }

  const dur = 22;
  let fought = false, second = false;
  return stageScene(dur, [
    mv(0, 7, V3(-14, 2.5, 8), V3(-8, 2.2, 6), V3(-6, 1.2, 0), V3(-1, 1.2, 0)),
    mv(7, 14, V3(-4, 1.6, 5.5), V3(0, 1.5, 4.5), V3(0, 1.1, 0), V3(0, 1.1, 1)),
    mv(14, 22, V3(5, 1.2, 4.5), V3(6.5, 1.2, 4), V3(-2, 1.4, -3), V3(0, 1.3, 1), 50, 40),
  ], () => {
    cast.rigs[0]!.playEmote('wave');
    ctx.say(cast.rigs[0]!, ctx.phrase.local, 4);
  }, (t, dt) => {
    // Ask for directions and you are walked to your bus: host leads guest in.
    const wk = smooth(Math.min(1, t / 6));
    cast.rigs[0]!.root.position.set(-12 + 10.6 * wk, H(-1.4, 2) * wk + H(-12, 2) * (1 - wk), 2);
    cast.rigs[1]!.root.position.set(-13.2 + 11 * wk, H(-2.2, 2.6) * wk + H(-13.2, 2.6) * (1 - wk), 2.6);
    if (wk < 1) {
      cast.rigs[0]!.update(t, dt, 2.2);
      cast.rigs[1]!.update(t, dt, 2.2);
    }
    if (t > 11 && !fought) { // the fierce battle for the bill
      fought = true;
      cast.rigs[2]!.playEmote('wave');
      cast.rigs[3]!.playEmote('wave');
    }
    if (fought) {
      cast.rigs[2]!.root.rotation.y = 2.8 + Math.sin(t * 3) * 0.25;
      cast.rigs[3]!.root.rotation.y = -2.8 - Math.sin(t * 3) * 0.25;
    }
    if (t > 16 && !second) { // the second glass arrives: practically law
      second = true;
      for (const r of cast.rigs) r.playEmote('cheer');
    }
    if (second) {
      kettle.rotation.z = -0.5 - Math.min(1, (t - 16) / 2) * 0.6;
      cast.animals[1]!.group.position.y = H(-4.2, 3.8) + Math.abs(Math.sin(t * 7)) * 0.3;
    }
    if (wk >= 1) stepAll(cast, t, dt);
    else for (const r of cast.rigs.slice(2)) r.update(t, dt, 0);
    for (const a of cast.animals) a.update(t, dt);
  }, assembled(ctx, cast));
}

export const egScenesD: Record<string, SceneBuilder[]> = {
  traditions: [traditionsSpin],
  beliefs: [beliefsTable],
  hospitality: [hospitalityTea],
};
