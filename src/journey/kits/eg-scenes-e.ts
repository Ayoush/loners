// Egypt kit scenes E: world (the canal + graduation caps).
import * as THREE from 'three';
import type { SceneBuilder, SceneCtx, StagedScene } from '../kit-types.ts';
import type { CharacterRig } from '../../contract.ts';
import {
  Baker, G, V3, addCrowd, glow, mv, orbit, smooth, solid, stageScene, water,
} from './eg-clay.ts';
import { makeGoat, makeStork, type Animal } from './eg-animals.ts';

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

function worldCanal(ctx: SceneCtx): StagedScene {
  const cast: Cast = { rigs: [], animals: [], own: [], geo: [], mat: [] };
  const H = (x: number, z: number): number => ctx.heightAt(x, z);

  // Canal water band along the road.
  const wgeo = new THREE.PlaneGeometry(46, 8, 1, 1);
  cast.geo.push(wgeo);
  const wmesh = new THREE.Mesh(wgeo, water());
  wmesh.rotation.x = -Math.PI / 2;
  wmesh.position.set(0, H(0, -4) + 0.1, -4);
  wmesh.receiveShadow = true;
  ctx.root.add(wmesh);
  cast.own.push(wmesh);
  // Banks + beacons, one bake.
  const s = new Baker(solid());
  for (let i = 0; i < 8; i++) {
    const x = -20 + i * 5.5;
    s.add(G.cone, i % 2 ? '#8ac455' : '#2f7a3a', x, H(x, 1.2) + 0.4, 1.2, 0, 0, 0, 0.3, 0.9, 0.3);
  }
  for (const bx of [-10, 10]) {
    s.add(G.cyl, '#fbf4e4', bx, H(bx, -8.5) + 1.5, -8.5, 0, 0, 0, 0.4, 3.0, 0.4);
    s.add(G.cyl, '#c8443a', bx, H(bx, -8.5) + 2.6, -8.5, 0, 0, 0, 0.45, 0.6, 0.45);
  }
  const smesh = s.build();
  ctx.root.add(smesh);
  cast.own.push(smesh);
  cast.geo.push(smesh.geometry as THREE.BufferGeometry);
  const g = new Baker(glow());
  g.add(G.sphere, '#ffe9b8', -10, H(-10, -8.5) + 3.2, -8.5, 0, 0, 0, 0.3);
  g.add(G.sphere, '#ffe9b8', 10, H(10, -8.5) + 3.2, -8.5, 0, 0, 0, 0.3);
  const gmesh = g.build(false);
  ctx.root.add(gmesh);
  cast.own.push(gmesh);
  cast.geo.push(gmesh.geometry as THREE.BufferGeometry);
  // Container ship + pilot boat glide through (own small bakes so they move).
  const ship = new Baker(solid());
  ship.add(G.box, '#a83a2a', 0, 0.6, 0, 0, 0, 0, 3.2, 1.2, 9);
  ship.add(G.box, '#f3e6cf', 0, 1.15, 0, 0, 0, 0, 3.3, 0.18, 9.1); // waterline stripe
  ship.add(G.box, '#c8443a', 0, 1.5, -3, 0, 0, 0, 2.6, 0.9, 1.2);
  ship.add(G.box, '#e8a13a', 0, 1.5, -0.5, 0, 0, 0, 2.6, 0.9, 1.4);
  ship.add(G.box, '#2f6b9a', 0, 1.5, 2, 0, 0, 0, 2.6, 0.9, 1.4);
  ship.add(G.box, '#fbf4e4', 0, 2.0, 4.2, 0, 0, 0, 2.2, 1.0, 1.0);
  const shipMesh = ship.build();
  ctx.root.add(shipMesh);
  cast.own.push(shipMesh);
  cast.geo.push(shipMesh.geometry as THREE.BufferGeometry);
  const pb = new Baker(solid());
  pb.add(G.box, '#fbf4e4', 0, 0.3, 0, 0, 0, 0, 0.9, 0.6, 2.2);
  pb.add(G.box, '#c8443a', 0, 0.75, 0.5, 0, 0, 0, 0.7, 0.4, 0.8);
  const pilot = pb.build();
  ctx.root.add(pilot);
  cast.own.push(pilot);
  cast.geo.push(pilot.geometry as THREE.BufferGeometry);

  cast.rigs = addCrowd(ctx, [
    { x: -4, z: 2.5, ry: Math.PI + 0.3 }, { x: -1, z: 2.8, ry: Math.PI, base: 'kid' },
    { x: 2, z: 2.5, ry: Math.PI - 0.3, base: 'grandma' }, { x: 5, z: 2.8, ry: Math.PI },
  ]);
  // Storks fish the reed edge while the giants pass.
  for (const [sx, sz] of [[-7, 0.5], [-5.8, 0.9]] as const) {
    const stork = makeStork(1);
    stork.group.position.set(sx, H(sx, sz), sz);
    stork.group.rotation.y = Math.PI + 0.4;
    ctx.root.add(stork.group);
    cast.animals!.push(stork);
  }

  const dur = 24;
  let waved = false;
  return stageScene(dur, [
    mv(0, 8, V3(-16, 3, 8), V3(-6, 3, 8), V3(-4, 1, -4), V3(2, 1, -4)),
    orbit(8, 16, 0, 1.5, -3, 12, 2.5, 3.9, 4.5),
    mv(16, 24, V3(6, 1.1, 5), V3(8, 1.2, 4), V3(2, 2.5, -6), V3(6, 2, -5)),
  ], () => {
    for (const r of cast.rigs!) r.playEmote('wave');
    ctx.say(cast.rigs![0]!, ctx.phrase.local, 4);
  }, (t, dt) => {
    const sx = -20 + (t / dur) * 38; // the giant glides through, day and night
    shipMesh.position.set(sx, H(sx, -4) + 0.1, -4);
    pilot.position.set(sx - 3, H(sx - 3, -4) + 0.15, -1.2);
    pilot.rotation.y = 0.2 + Math.sin(t * 1.5) * 0.08;
    if (t > 12 && !waved) {
      waved = true;
      cast.rigs![1]!.playEmote('cheer');
      cast.rigs![3]!.playEmote('cheer');
    }
    stepAll(cast, t, dt);
  }, assembled(ctx, cast));
}

function worldGrads(ctx: SceneCtx): StagedScene {
  const cast: Cast = { rigs: [], animals: [], own: [], geo: [], mat: [] };
  const H = (x: number, z: number): number => ctx.heightAt(x, z);

  // Cotton rows + old study hall porch, one bake.
  const s = new Baker(solid());
  for (let r = 0; r < 4; r++) {
    for (let i = 0; i < 9; i++) {
      const x = -14 + i * 3.2 + (r % 2) * 1.2, z = -8 + r * 2.2;
      s.add(G.sphere, '#3d7a57', x, H(x, z) + 0.35, z, 0, 0, 0, 0.42, 0.35, 0.42);
      s.add(G.sphere, '#f7f2e4', x, H(x, z) + 0.62, z, 0, 0, 0, 0.3, 0.24, 0.3);
    }
  }
  s.add(G.box, '#d9b382', 0, H(0, 4) + 1.5, 6.5, 0, Math.PI, 0, 9, 3.0, 2.5);
  s.add(G.box, '#fbf4e4', 0, H(0, 4) + 0.4, 5.1, 0, Math.PI, 0, 9, 0.5, 0.8);
  for (let i = -2; i <= 2; i++) s.add(G.cyl, '#8a5a34', i * 1.8, H(0, 4) + 1.6, 5.1, 0, 0, 0, 0.12, 2.4, 0.12);
  const smesh = s.build();
  ctx.root.add(smesh);
  cast.own.push(smesh);
  cast.geo.push(smesh.geometry as THREE.BufferGeometry);

  cast.rigs = addCrowd(ctx, [
    { x: -4, z: -1, ry: 0.2 }, { x: -2, z: -0.6, ry: 0 }, { x: 0, z: -0.6, ry: -0.2, base: 'kid' },
    { x: 2, z: -1, ry: -0.3, base: 'grandma' }, { x: 4, z: -0.6, ry: -0.5, base: 'sailor' },
  ]);
  const goat = makeGoat(0.9);
  goat.group.position.set(-6.5, H(-6.5, 1.5), 1.5);
  ctx.root.add(goat.group);
  cast.animals!.push(goat);
  // Graduation caps ride heads, then fly = the highlight (one instanced mesh).
  const capGeo = new THREE.BoxGeometry(0.34, 0.1, 0.34);
  cast.geo.push(capGeo);
  const capMat = new THREE.MeshStandardMaterial({ color: '#2a2a3a', roughness: 0.9 });
  cast.mat.push(capMat);
  const caps = new THREE.InstancedMesh(capGeo, capMat, cast.rigs.length);
  const CM = new THREE.Matrix4(), CQ = new THREE.Quaternion(), CE = new THREE.Euler();
  cast.rigs.forEach((r, i) => {
    CM.makeTranslation(r.root.position.x, r.root.position.y + r.headHeight + 0.06, r.root.position.z);
    caps.setMatrixAt(i, CM);
  });
  caps.instanceMatrix.needsUpdate = true;
  caps.frustumCulled = false;
  ctx.root.add(caps);
  cast.own.push(caps);

  const dur = 20;
  let tossed = false;
  return stageScene(dur, [
    mv(0, 7, V3(-12, 2.5, 8), V3(-4, 2.5, 7), V3(0, 1.4, -2), V3(0, 1.4, -2)),
    mv(7, 13, V3(0, 1.0, 5), V3(0, 1.1, 3.6), V3(0, 1.6, -2), V3(0, 1.8, -2), 55, 38),
    mv(13, 20, V3(-6, 5, 7), V3(0, 6, 6), V3(0, 1, -2), V3(0, 1.2, -1)),
  ], () => {
    ctx.say(cast.rigs![2]!, ctx.phrase.local, 4);
  }, (t, dt) => {
    if (t > 10 && !tossed) {
      tossed = true;
      for (const r of cast.rigs!) r.playEmote('cheer');
    }
    cast.rigs.forEach((r, i) => { // caps perch, then fountain up and settle back
      const hx = r.root.position.x, hz = r.root.position.z, hy = r.root.position.y + r.headHeight + 0.06;
      if (!tossed) {
        CM.makeTranslation(hx, hy + Math.sin(t * 2 + i) * 0.02, hz);
      } else {
        const ft = Math.min(t - 10, 1.4), off = (i - 2) * 0.5;
        const cy = Math.max(H(hx, hz) + 0.05, hy + 2.4 * ft - 1.7 * ft * ft);
        CM.compose(
          V3(hx + off * ft * 0.5, cy, hz - ft * 0.4),
          CQ.setFromEuler(CE.set(ft * (3 + i), i, ft * 2)),
          V3(1, 1, 1),
        );
      }
      caps.setMatrixAt(i, CM);
    });
    caps.instanceMatrix.needsUpdate = true;
    stepAll(cast, t, dt);
  }, assembled(ctx, cast));
}

export const egScenesE: Record<string, SceneBuilder[]> = {
  world: [worldCanal, worldGrads],
};
