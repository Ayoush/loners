// Egypt kit scenes C: genius (Sirius + solar), today (museum + rooftop),
// world (canal + graduates), beliefs (one long table), hospitality (tea).
import * as THREE from 'three';
import type { SceneBuilder, SceneCtx, StagedScene } from '../kit-types.ts';
import type { CharacterRig } from '../../contract.ts';
import {
  Baker, G, V3, addCrowd, dishes, glow, lanternPost, longTable, mv,
  orbit, palm, smooth, solid, stageScene, water,
} from './eg-clay.ts';
import { makeDonkey, makeFalcon, makeGoat, makeStork, type Animal } from './eg-animals.ts';

interface Cast {
  rigs: CharacterRig[];
  animals: Animal[];
  own: THREE.Object3D[];
  geo: THREE.BufferGeometry[];
  mat: THREE.Material[];
}

function assembled(ctx: SceneCtx, cast: Cast): () => void {
  return () => {
    for (const r of cast.rigs ?? []) { ctx.root.remove(r.root); r.dispose(); }
    for (const a of cast.animals ?? []) { ctx.root.remove(a.group); a.dispose(); }
    for (const o of cast.own ?? []) ctx.root.remove(o);
    for (const g of cast.geo ?? []) g.dispose();
    for (const m of cast.mat ?? []) m.dispose();
  };
}

function stepAll(cast: Cast, t: number, dt: number): void {
  for (const r of cast.rigs ?? []) r.update(t, dt, 0);
  for (const a of cast.animals ?? []) a.update(t, dt);
}

// ------------------------------- genius -------------------------------

function geniusSirius(ctx: SceneCtx): StagedScene {
  const cast: Cast = { rigs: [], animals: [], own: [], geo: [], mat: [] };
  const H = (x: number, z: number): number => ctx.heightAt(x, z);

  // Calendar stone with notch marks, stelae, papyrus clump, scroll table.
  const s = new Baker(solid());
  s.add(G.box, '#c9a05e', -3, H(-3, -4) + 1.1, -4, 0, 0.1, 0, 2.6, 2.2, 0.7);
  for (let i = 0; i < 12; i++) {
    s.add(G.box, '#8a6a45', -4 + i * 0.19, H(-3, -4) + 1.9, -3.62, 0, 0.1, 0, 0.07, 0.5, 0.06);
  }
  s.add(G.box, '#d9b77c', -6.5, H(-6.5, -5) + 1.0, -5, 0, -0.15, 0, 1.2, 2.0, 0.6);
  s.add(G.box, '#d9b77c', 0.5, H(0.5, -5) + 0.8, -5, 0, 0.2, 0, 1.2, 1.6, 0.6);
  for (let i = 0; i < 9; i++) { // papyrus reeds
    const px = 6 + (i % 3) * 0.5, pz = -4 + Math.floor(i / 3) * 0.5;
    s.add(G.cyl, '#2f7a3a', px, H(px, pz) + 1.0, pz, 0.08 * (i % 2 ? 1 : -1), 0, 0, 0.06, 2.0, 0.06);
    s.add(G.sphere, '#7cc243', px, H(px, pz) + 2.1, pz, 0, 0, 0, 0.28, 0.35, 0.28);
  }
  s.add(G.box, '#8a5a34', 2, H(2, 1) + 0.4, 1, 0, 0.3, 0, 1.4, 0.12, 0.9);
  s.add(G.cyl, '#f2e4c8', 2, H(2, 1) + 0.6, 1, 0, 0, 1.35, 0.09, 0.8, 0.09); // scroll
  const smesh = s.build();
  ctx.root.add(smesh);
  cast.own.push(smesh);
  cast.geo.push(smesh.geometry as THREE.BufferGeometry);
  // Fading stars + the bright Sirius that guides the marking.
  const g = new Baker(glow());
  for (let i = 0; i < 14; i++) {
    const sx = -14 + ctx.rng() * 28, sy = 8 + ctx.rng() * 7;
    g.add(G.sphere, '#fff4d8', sx, sy, -16, 0, 0, 0, 0.09);
  }
  const gmesh = g.build(false);
  gmesh.material = (gmesh.material as THREE.Material).clone();
  const gmat = gmesh.material as THREE.MeshBasicMaterial;
  gmat.transparent = true;
  ctx.root.add(gmesh);
  cast.own.push(gmesh);
  cast.geo.push(gmesh.geometry as THREE.BufferGeometry);
  cast.mat.push(gmat);
  const sirGeo = new THREE.SphereGeometry(0.42, 10, 8);
  cast.geo.push(sirGeo);
  const sirMat = new THREE.MeshBasicMaterial({ color: '#fff8e2' });
  cast.mat.push(sirMat);
  const sirius = new THREE.Mesh(sirGeo, sirMat);
  sirius.position.set(-3, 10.5, -16);
  ctx.root.add(sirius);
  cast.own.push(sirius);

  cast.rigs = addCrowd(ctx, [
    { x: -3.6, z: -2.2, ry: 0, base: 'grandma' }, { x: -2, z: -2.4, ry: -0.2 },
    { x: -4.8, z: -1.6, ry: 0.5, base: 'sailor' },
  ]);
  const donk = makeDonkey(0.9);
  donk.group.position.set(5.5, H(5.5, 2), 2);
  donk.group.rotation.y = -0.8;
  ctx.root.add(donk.group);
  cast.animals!.push(donk);
  for (const [gx, gz, gs] of [[-7, 2.5, 1], [7, 0.5, 0.5]] as const) {
    const goat = makeGoat(gs, gs < 1 ? '#c9b896' : '#e8e0cc');
    goat.group.position.set(gx, H(gx, gz), gz);
    ctx.root.add(goat.group);
    cast.animals!.push(goat);
  }

  const dur = 24;
  let marked = false;
  return stageScene(dur, [
    mv(0, 8, V3(4, 0.9, 5), V3(0, 1.4, 4), V3(-3, 9, -16), V3(-3, 8, -16), 46, 42),
    mv(8, 16, V3(-8, 2.2, 4), V3(-4.5, 1.8, 0), V3(-3, 1.6, -4), V3(-3, 1.6, -4)),
    mv(16, 24, V3(8, 6, 8), V3(0, 7, 6), V3(-2, 1, -3), V3(0, 1, -2)),
  ], () => {
    cast.rigs![0]!.playEmote('wave');
    ctx.say(cast.rigs![2]!, ctx.phrase.local, 4);
  }, (t, dt) => {
    const dawn = Math.min(1, t / 22); // stars fade as the count is completed
    gmat.opacity = 1 - dawn * 0.85;
    sirMat.color.setScalar(0).set('#fff8e2').multiplyScalar(1 - dawn * 0.4);
    sirius.scale.setScalar(1 + Math.sin(t * 3) * 0.08 + (1 - dawn) * 0.35);
    if (t > 14 && !marked) { // the mark is carved: scholars cheer
      marked = true;
      for (const r of cast.rigs!) r.playEmote('cheer');
    }
    stepAll(cast, t, dt);
  }, assembled(ctx, cast));
}

function geniusSolar(ctx: SceneCtx): StagedScene {
  const cast: Cast = { rigs: [], animals: [], own: [], geo: [], mat: [] };
  const H = (x: number, z: number): number => ctx.heightAt(x, z);

  // Benban rows tilt at the sun; pylon + wire; houses waiting for light.
  const s = new Baker(solid());
  for (let r = 0; r < 2; r++) {
    for (let i = 0; i < 4; i++) {
      const x = -9 + i * 3.4, z = -9 + r * 4;
      s.add(G.box, '#8a8a8a', x, H(x, z) + 0.4, z, 0, 0, 0, 0.18, 0.8, 0.18);
      s.add(G.box, '#2a4a8a', x, H(x, z) + 1.0, z, -0.5, 0, 0, 2.6, 0.1, 1.7);
      s.add(G.box, '#7fb8d9', x, H(x, z) + 1.03, z - 0.1, -0.5, 0, 0, 1.1, 0.11, 1.6);
    }
  }
  s.add(G.box, '#c9a05e', -12, H(-12, 2) + 1.2, 2, 0, 0, 0, 1.6, 2.4, 1.4); // houses
  s.add(G.box, '#c9a05e', 10, H(10, 0) + 1.0, 0, 0, 0.2, 0, 2.0, 2.0, 1.6);
  s.add(G.box, '#8a5a34', 10, H(10, 0) + 2.1, 0, 0, 0.2, 0, 2.2, 0.25, 1.8);
  for (const px of [-6, -1]) s.add(G.cyl, '#6a5a4a', px, H(px, -3) + 2.5, -3, 0, 0, 0, 0.14, 5, 0.14);
  const smesh = s.build();
  ctx.root.add(smesh);
  cast.own.push(smesh);
  cast.geo.push(smesh.geometry as THREE.BufferGeometry);
  // Home windows glow when the switch is thrown.
  const g = new Baker(glow());
  for (const [wx, wy, wz] of [[-12, 1.5, 2.75], [-11.2, 1.5, 2.75], [10, 1.2, 0.85], [9, 1.2, 0.85]] as const) {
    g.add(G.box, '#ffdf9a', wx, H(wx, wz) + wy, wz, 0, 0, 0, 0.4, 0.4, 0.08);
  }
  const gmesh = g.build(false);
  gmesh.material = (gmesh.material as THREE.Material).clone();
  const gmat = gmesh.material as THREE.MeshBasicMaterial;
  gmat.transparent = true;
  gmat.opacity = 0.25;
  ctx.root.add(gmesh);
  cast.own.push(gmesh);
  cast.geo.push(gmesh.geometry as THREE.BufferGeometry);
  cast.mat.push(gmat);
  // The big switch.
  const sw = new Baker(solid());
  sw.add(G.box, '#4a4a4a', 2, H(2, 3) + 0.6, 3, 0, 0, 0, 0.5, 1.2, 0.4);
  const swmesh = sw.build();
  ctx.root.add(swmesh);
  cast.own.push(swmesh);
  cast.geo.push(swmesh.geometry as THREE.BufferGeometry);
  const lvGeo = new THREE.CylinderGeometry(0.07, 0.07, 1.1, 6);
  cast.geo.push(lvGeo);
  const lvMat = new THREE.MeshStandardMaterial({ color: '#c8443a', roughness: 0.8 });
  cast.mat.push(lvMat);
  const lever = new THREE.Mesh(lvGeo, lvMat);
  lever.geometry.translate(0, 0.55, 0);
  lever.position.set(2, H(2, 3) + 1.2, 3);
  lever.rotation.z = 0.7;
  ctx.root.add(lever);
  cast.own.push(lever);

  cast.rigs = addCrowd(ctx, [
    { x: 2, z: 4.4, ry: Math.PI, base: 'sailor' }, { x: 0.4, z: 4.8, ry: Math.PI, base: 'kid' },
    { x: 3.6, z: 4.6, ry: Math.PI - 0.4, base: 'kid' }, { x: -1.2, z: 5, ry: Math.PI + 0.4, base: 'kid' },
  ]);
  const goat = makeGoat(1);
  goat.group.position.set(-4, H(-4, 4.5), 4.5);
  const kid = makeGoat(0.5, '#c9b896');
  kid.group.position.set(-2.8, H(-2.8, 5), 5);
  for (const a of [goat, kid]) { ctx.root.add(a.group); cast.animals!.push(a); }

  const dur = 22;
  let thrown = false;
  return stageScene(dur, [
    mv(0, 8, V3(-14, 7, 6), V3(-4, 8, 6), V3(-2, 1, -7), V3(0, 1, -6)),
    mv(8, 15, V3(-3, 1.8, 7), V3(1.4, 1.6, 5), V3(2, 1.2, 3), V3(2, 1.2, 3)),
    mv(15, 22, V3(8, 2, 7), V3(6, 2, 6), V3(1.5, 1.4, 4.5), V3(1, 1.4, 4.5)),
  ], () => {
    cast.rigs![0]!.playEmote('wave');
    ctx.say(cast.rigs![0]!, ctx.phrase.local, 4);
  }, (t, dt) => {
    if (t > 12 && !thrown) { // the sun rides the wires: homes light up
      thrown = true;
      lever.rotation.z = -0.7;
      for (const r of cast.rigs!.slice(1)) r.playEmote('cheer');
    }
    gmat.opacity = thrown ? Math.min(1, gmat.opacity + dt * 2) : 0.25;
    stepAll(cast, t, dt);
  }, assembled(ctx, cast));
}

// ------------------------------- today -------------------------------

function todayMuseum(ctx: SceneCtx): StagedScene {
  const cast: Cast = { rigs: [], animals: [], own: [], geo: [], mat: [] };
  const H = (x: number, z: number): number => ctx.heightAt(x, z);

  // Grand Museum wedge + obelisk + far pyramids, one bake.
  const s = new Baker(solid());
  s.add(G.box, '#cbb98f', -2, H(-2, -7) + 1.8, -7, 0, 0, 0, 12, 3.6, 3);
  s.add(G.box, '#8a7a5a', -2, H(-2, -7) + 3.9, -7, 0, 0, 0, 12.4, 0.4, 3.4);
  s.add(G.box, '#7fb8c9', -2, H(-2, -7) + 1.8, -5.4, 0, 0, 0, 11, 2.6, 0.25); // glass front
  s.add(G.cyl, '#d9b77c', 6, H(6, -2) + 1.6, -2, 0, 0, 0, 0.5, 3.2, 0.5); // obelisk
  s.add(G.pyr, '#e8d0a0', 6, H(6, -2) + 3.4, -2, 0, 0, 0, 0.5, 0.5, 0.5);
  s.add(G.pyr, '#d9b77c', -10, H(-10, -18) + 1.2, -18, 0, Math.PI / 4, 0, 6, 5, 6);
  s.add(G.pyr, '#c9a05e', 5, H(5, -19) + 0.9, -19, 0, Math.PI / 4, 0, 4.4, 3.8, 4.4);
  const smesh = s.build();
  ctx.root.add(smesh);
  cast.own.push(smesh);
  cast.geo.push(smesh.geometry as THREE.BufferGeometry);
  // Facade windows ignite at dusk.
  const g = new Baker(glow());
  for (let i = 0; i < 8; i++) {
    g.add(G.box, '#ffe9b8', -6.5 + i * 1.3, H(-2, -7) + 1.6, -5.32, 0, 0, 0, 0.7, 1.2, 0.1);
  }
  const gmesh = g.build(false);
  gmesh.material = (gmesh.material as THREE.Material).clone();
  const gmat = gmesh.material as THREE.MeshBasicMaterial;
  gmat.transparent = true;
  gmat.opacity = 0.12;
  ctx.root.add(gmesh);
  cast.own.push(gmesh);
  cast.geo.push(gmesh.geometry as THREE.BufferGeometry);
  cast.mat.push(gmat);

  cast.rigs = addCrowd(ctx, [
    { x: -3, z: 1, ry: 0.2, base: 'kid' }, { x: -1, z: 1.4, ry: -0.2, base: 'kid' },
    { x: 1.2, z: 1, ry: 0, base: 'grandma' }, { x: 3.4, z: 1.6, ry: -0.5 },
  ]);
  const f1 = makeFalcon(1, false), f2 = makeFalcon(0.8, false);
  for (const f of [f1, f2]) { ctx.root.add(f.group); cast.animals!.push(f); }

  const dur = 24;
  let lit = false;
  return stageScene(dur, [
    mv(0, 8, V3(-14, 6, 8), V3(-5, 7, 7), V3(-2, 2, -7), V3(-2, 2, -7)),
    mv(8, 16, V3(-7, 1.6, 4), V3(-3, 1.6, 3), V3(-2, 2, -6), V3(-2, 2.2, -6)),
    orbit(16, 24, -1, 2.5, -6, 12, 0.5, 2.4, 5),
  ], () => {
    cast.rigs![0]!.playEmote('wave');
    cast.rigs![1]!.playEmote('wave');
    ctx.say(cast.rigs![2]!, ctx.phrase.local, 4);
  }, (t, dt) => {
    gmat.opacity = 0.12 + 0.88 * smooth(Math.min(1, Math.max(0, (t - 10) / 6)));
    if (t > 16 && !lit) {
      lit = true;
      for (const r of cast.rigs!) r.playEmote('cheer');
    }
    const a1 = t * 0.4, a2 = t * 0.4 + 2.4;
    f1.group.position.set(-1 + Math.cos(a1) * 6, 8.5 + Math.sin(t * 0.6) * 0.7, -6 + Math.sin(a1) * 6);
    f1.group.rotation.y = -a1;
    f2.group.position.set(-1 + Math.cos(a2) * 5, 9.5 + Math.sin(t * 0.5 + 1) * 0.7, -6 + Math.sin(a2) * 5);
    f2.group.rotation.y = -a2;
    stepAll(cast, t, dt);
  }, assembled(ctx, cast));
}

function todayRooftop(ctx: SceneCtx): StagedScene {
  const cast: Cast = { rigs: [], animals: [], own: [], geo: [], mat: [] };
  const H = (x: number, z: number): number => ctx.heightAt(x, z);
  const roofY = (x: number, z: number): number => H(x, z) + 3.0;

  // Apartment block + parapet + goals; tea corner on the street.
  const s = new Baker(solid());
  s.add(G.box, '#d9b382', -2, H(-2, -4) + 1.5, -4, 0, 0, 0, 10, 3.0, 4);
  s.add(G.box, '#b89a62', -2, H(-2, -4) + 3.1, -4, 0, 0, 0, 10.4, 0.3, 4.4);
  s.add(G.box, '#c9a05e', -6.2, roofY(-6.2, -4) + 0.5, -4, 0, 0, 0, 0.25, 1.0, 2.4); // goal
  s.add(G.box, '#c9a05e', 2.2, roofY(2.2, -4) + 0.5, -4, 0, 0, 0, 0.25, 1.0, 2.4);
  s.add(G.box, '#8a5a34', 8.5, H(8.5, 3.5) + 0.45, 3.5, 0, 0.2, 0, 1.2, 0.9, 0.8); // tea table
  s.add(G.cyl, '#3a3a3a', 8.5, H(8.5, 3.5) + 1.05, 3.5, 0, 0, 0, 0.2, 0.3, 0.2); // pot
  const smesh = s.build();
  ctx.root.add(smesh);
  cast.own.push(smesh);
  cast.geo.push(smesh.geometry as THREE.BufferGeometry);
  const g = new Baker(glow());
  for (const wx of [-4.5, -2, 0.5]) g.add(G.box, '#ffdf9a', wx, H(wx, -4) + 1.6, -1.95, 0, 0, 0, 0.7, 0.7, 0.1);
  const gmesh = g.build(false);
  ctx.root.add(gmesh);
  cast.own.push(gmesh);
  cast.geo.push(gmesh.geometry as THREE.BufferGeometry);
  // The ball.
  const bgeo = new THREE.SphereGeometry(0.22, 8, 7);
  cast.geo.push(bgeo);
  const bmat = new THREE.MeshStandardMaterial({ color: '#fbf4e4', roughness: 0.8 });
  cast.mat.push(bmat);
  const ball = new THREE.Mesh(bgeo, bmat);
  ball.castShadow = true;
  ctx.root.add(ball);
  cast.own.push(ball);

  cast.rigs = addCrowd(ctx, [
    { x: -4, z: -4, ry: 1.2, base: 'kid' }, { x: 0, z: -4, ry: -1.2, base: 'kid' },
    { x: -1, z: -3, ry: 1.2, base: 'kid' }, { x: 8, z: 5, ry: Math.PI, base: 'grandma' },
    { x: 9.5, z: 5.2, ry: Math.PI - 0.4, base: 'kid' },
  ]);
  // First three live on the roof.
  for (let i = 0; i < 3; i++) {
    const r = cast.rigs![i]!;
    r.root.position.set(r.root.position.x, roofY(r.root.position.x, r.root.position.z), r.root.position.z);
  }
  const goat = makeGoat(0.9);
  goat.group.position.set(-5, H(-5, 5), 5);
  ctx.root.add(goat.group);
  cast.animals!.push(goat);

  const dur = 22;
  const K = [[-4, -4], [0, -4], [-1, -3]];
  let scored = false;
  return stageScene(dur, [
    mv(0, 7, V3(-12, 7, 6), V3(-4, 8, 5), V3(-2, 3.4, -4), V3(-2, 3.4, -4)),
    mv(7, 14, V3(-10, 6.5, 2), V3(-4, 6.5, 1), V3(-4, 3.8, -4), V3(-3, 3.6, -4)),
    mv(14, 22, V3(3, 1.3, 7), V3(5.4, 1.3, 5.4), V3(5, 1.2, 1.5), V3(8.5, 1.1, 3.5)),
  ], () => {
    cast.rigs![0]!.playEmote('wave');
    ctx.say(cast.rigs![3]!, ctx.phrase.local, 4);
  }, (t, dt) => {
    // Ball shuttles between the roof kids, then flies into the goal.
    const k = (t % 6) / 6;
    const a = K[Math.floor(t / 6) % 3]!, b = K[(Math.floor(t / 6) + 1) % 3]!;
    if (t < 12) {
      const bx = a[0] + (b[0] - a[0]) * k, bz = a[1] + (b[1] - a[1]) * k;
      ball.position.set(bx, roofY(bx, bz) + 0.35 + Math.sin(k * Math.PI) * 0.5, bz);
    } else {
      if (!scored) {
        scored = true;
        for (const r of cast.rigs!) r.playEmote('cheer');
      }
      const gk = Math.min(1, (t - 12) / 1.2);
      ball.position.set(-1 + (-6.2 + 1) * gk, roofY(-1, -4) + 0.5 + Math.sin(gk * Math.PI) * 0.8, -4);
    }
    stepAll(cast, t, dt);
  }, assembled(ctx, cast));
}

// ------------------------------- world -------------------------------



// ------------------------------- beliefs -------------------------------


// ------------------------------- hospitality -------------------------------


export const egScenesC: Record<string, SceneBuilder[]> = {
  genius: [geniusSirius, geniusSolar],
  today: [todayMuseum, todayRooftop],
};
