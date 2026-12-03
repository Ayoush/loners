// Egypt kit scenes B: traditions (lantern street + rainbow spin),
// food (koshary cart + cane juice), history (raising the mountain + rams).
import * as THREE from 'three';
import type { SceneBuilder, SceneCtx, StagedScene } from '../kit-types.ts';
import type { CharacterRig } from '../../contract.ts';
import {
  Baker, G, V3, addCrowd, dishes, glow, lanternPost, longTable, mv,
  orbit, smooth, solid, stageScene, water,
} from './eg-clay.ts';
import { makeCamel, makeDonkey, makeFalcon, makeGoat, type Animal } from './eg-animals.ts';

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

// ------------------------------- traditions -------------------------------

function traditionsLanterns(ctx: SceneCtx): StagedScene {
  const cast: Cast = { rigs: [], animals: [], own: [], geo: [], mat: [] };
  const H = (x: number, z: number): number => ctx.heightAt(x, z);

  // Warm street: houses one side, posts the other, strings overhead.
  const s = new Baker(solid());
  const cols = ['#e8c43a', '#d9a05e', '#c98f6a', '#e8b48a'];
  for (let i = 0; i < 4; i++) {
    const x = -13.5 + i * 9;
    s.add(G.box, cols[i % cols.length]!, x, H(x, -7) + 1.4, -7, 0, 0.05 * (i % 2 ? 1 : -1), 0, 5, 2.8, 3);
    s.add(G.box, '#8a5a34', x, H(x, -7) + 2.95, -7, 0, 0, 0, 5.4, 0.3, 3.4);
    s.add(G.box, '#7fb8c9', x - 1.2, H(x, -7) + 1.6, -5.45, 0, 0, 0, 0.7, 0.7, 0.12);
    s.add(G.box, '#7fb8c9', x + 1.2, H(x, -7) + 1.6, -5.45, 0, 0, 0, 0.7, 0.7, 0.12);
  }
  const g = new Baker(glow());
  const postX = [-9, -3, 3, 9];
  for (const px of postX) lanternPost(s, g, px, H(px, 2.5), 2.5, '#ffd98a');
  for (let i = 0; i <= 14; i++) {
    const x = -13 + i * 2;
    g.add(G.sphere, '#ffd98a', x, H(x, -2) + 3.6 - Math.abs(x % 9) * 0.1, -2, 0, 0, 0, 0.11);
  }
  const smesh = s.build();
  const gmesh = g.build(false);
  gmesh.material = (gmesh.material as THREE.Material).clone(); // fade the whole street in at dusk
  const gmat = gmesh.material as THREE.MeshBasicMaterial;
  gmat.transparent = true;
  gmat.opacity = 0.15;
  ctx.root.add(smesh, gmesh);
  cast.own.push(smesh, gmesh);
  cast.geo.push(smesh.geometry as THREE.BufferGeometry, gmesh.geometry as THREE.BufferGeometry);
  cast.mat.push(gmat);

  // Four lantern glasses that ignite one by one = the highlight.
  const lgeo = new THREE.SphereGeometry(0.26, 8, 7);
  cast.geo.push(lgeo);
  const lmat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  cast.mat.push(lmat);
  const lamps = new THREE.InstancedMesh(lgeo, lmat, postX.length);
  const M = new THREE.Matrix4();
  const dark = new THREE.Color('#5a4a3a'), lit = new THREE.Color('#ffcf7a');
  postX.forEach((px, i) => {
    M.makeTranslation(px + 1.0, H(px, 2.5) + 2.35, 2.5);
    lamps.setMatrixAt(i, M);
    lamps.setColorAt(i, dark);
  });
  lamps.instanceMatrix.needsUpdate = true;
  if (lamps.instanceColor) lamps.instanceColor.needsUpdate = true;
  ctx.root.add(lamps);
  cast.own.push(lamps);

  // Kids swing lanterns down the street; drummer + dancers; a goat supervises.
  const handGeo = new THREE.SphereGeometry(0.16, 8, 6);
  cast.geo.push(handGeo);
  const handMat = new THREE.MeshBasicMaterial({ color: '#ffcf7a' });
  cast.mat.push(handMat);
  const hand = new THREE.Mesh(handGeo, handMat);
  hand.position.set(-6, H(-6, 3) + 1.4, 3);
  ctx.root.add(hand);
  cast.own.push(hand);
  for (const [gx, gz, gs] of [[6, 4.5, 1], [7.2, 5, 0.55]] as const) {
    const goat = makeGoat(gs, gs < 1 ? '#c9b896' : '#e8e0cc');
    goat.group.position.set(gx, H(gx, gz), gz);
    ctx.root.add(goat.group);
    cast.animals!.push(goat);
  }
  cast.rigs = addCrowd(ctx, [
    { x: -6, z: 3, ry: 0.4, base: 'kid' }, { x: -4, z: 3.4, ry: -0.4, base: 'kid' },
    { x: 0, z: 1.5, ry: 0, base: 'grandma' }, { x: 2.5, z: 2, ry: Math.PI },
  ]);

  const dur = 26;
  const C = new THREE.Color();
  return stageScene(dur, [
    mv(0, 9, V3(-16, 6, 10), V3(-6, 7, 9), V3(0, 1.5, -4), V3(0, 1.5, -3)),
    mv(9, 17, V3(-10, 1.6, 5), V3(2, 1.6, 5), V3(-2, 2, -2), V3(4, 2, -2)),
    mv(17, 26, V3(4, 1.4, 7), V3(10, 2.6, 9), V3(0, 2, -2), V3(0, 2, -1)),
  ], () => {
    cast.rigs![0]!.playEmote('wave');
    cast.rigs![1]!.playEmote('wave');
    cast.rigs![2]!.playEmote('dance');
    ctx.say(cast.rigs![2]!, ctx.phrase.local, 4);
  }, (t, dt) => {
    // Ignite the four lanterns one by one, then the whole street glows.
    postX.forEach((_px, i) => {
      const k = Math.min(1, Math.max(0, (t - 6 - i * 2.5) / 2));
      lamps.setColorAt(i, C.copy(dark).lerp(lit, k * k));
    });
    if (lamps.instanceColor) lamps.instanceColor.needsUpdate = true;
    gmat.opacity = 0.15 + 0.85 * Math.min(1, t / 18);
    // Kids parade down the street swinging their lanterns.
    const px = -6 + (t / dur) * 10;
    cast.rigs![0]!.root.position.set(px, H(px, 3), 3);
    cast.rigs![1]!.root.position.set(px - 2, H(px - 2, 3.4), 3.4);
    hand.position.set(px + 0.45, H(px, 3) + 1.3 + Math.sin(t * 6) * 0.18, 3);
    if (t > 18) { cast.rigs![3]!.root.rotation.y += dt * 2.4; }
    stepAll(cast, t, dt);
  }, assembled(ctx, cast));
}


// ------------------------------- food -------------------------------

function foodKoshary(ctx: SceneCtx): StagedScene {
  const cast: Cast = { rigs: [], animals: [], own: [], geo: [], mat: [] };
  const H = (x: number, z: number): number => ctx.heightAt(x, z);

  // Cart with bowl stacks + clay oven + long table with dishes, one bake.
  const s = new Baker(solid());
  s.add(G.box, '#7a5a2e', -5, H(-5, -2) + 0.9, -2, 0, 0.15, 0, 2.6, 0.25, 1.4); // cart bed
  for (const [wx, wz] of [[-6, -1.4], [-4, -1.4], [-6, -2.6], [-4, -2.6]] as const) {
    s.add(G.torus, '#4a3a28', wx, H(wx, wz) + 0.4, wz, 0, 0.15, 0, 0.4);
  }
  // Koshary layers: rice, lentils, pasta, sauce, crisp onions.
  const layers: Array<[string, number]> = [['#f2e4c8', 0.3], ['#6a4a2a', 0.22], ['#e8c43a', 0.2], ['#a83a2a', 0.14], ['#8a5a2a', 0.08]];
  layers.forEach(([col, r], i) => {
    s.add(G.cyl, col, -5, H(-5, -2) + 1.35 + i * 0.16, -2, 0, 0, 0, r + 0.22, 0.15, r + 0.22);
  });
  s.add(G.sphere, '#b8a888', -2, H(-2, -4) + 0.8, -4, 0, 0, 0, 1.1, 0.9, 1.1); // oven dome
  for (const [ox, oz] of [[-6.5, 3.5], [-3.5, 3.5], [2.5, 4.5], [5.5, 4.5]] as const) {
    s.add(G.cyl, '#5a3a22', ox, H(ox, oz) + 0.2, oz, 0, 0, 0, 0.35, 0.6, 0.35); // pots
  }
  s.add(G.sphere, '#c9a05e', -8.5, H(-8.5, 1) + 1.35, 1, 0, 0, 0, 0.3); // cane sacks
  s.add(G.sphere, '#b89a52', -8.5, H(-8.5, 1) + 1.5, 1, 0.4, 0, 0, 0.24);
  longTable(s, 3.5, H(3.5, 0.5), 0.5, -0.15, 4.4);
  const smesh = s.build();
  ctx.root.add(smesh);
  cast.own.push(smesh);
  cast.geo.push(smesh.geometry as THREE.BufferGeometry);
  // Oven mouth glow + table dishes.
  const g = new Baker(glow());
  g.add(G.sphere, '#ff9a3a', -2, H(-2, -4) + 0.55, -2.95, 0, 0, 0, 0.42, 0.5, 0.2);
  const gmesh = g.build(false);
  ctx.root.add(gmesh);
  cast.own.push(gmesh);
  cast.geo.push(gmesh.geometry as THREE.BufferGeometry);
  const d = new Baker(solid());
  const dg = new Baker(glow());
  dishes(d, dg, 3.5, H(3.5, 0.5), 0.5, -0.15, 4);
  const dm = d.build(), dgm = dg.build(false);
  ctx.root.add(dm, dgm);
  cast.own.push(dm, dgm);
  cast.geo.push(dm.geometry as THREE.BufferGeometry, dgm.geometry as THREE.BufferGeometry);
  // Steam over the cart (one looping puff).
  const stGeo = new THREE.SphereGeometry(0.3, 7, 6);
  cast.geo.push(stGeo);
  const stMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.55 });
  cast.mat.push(stMat);
  const steam = new THREE.Mesh(stGeo, stMat);
  ctx.root.add(steam);
  cast.own.push(steam);

  cast.rigs = addCrowd(ctx, [
    { x: -5, z: -3.6, ry: 0, base: 'sailor' }, // the cook
    { x: 2, z: 2.1, ry: Math.PI - 0.2 }, { x: 3.6, z: 2.3, ry: Math.PI, base: 'kid' },
    { x: 5.2, z: 1.9, ry: Math.PI + 0.3, base: 'grandma' },
  ]);
  const donk = makeDonkey(0.95);
  donk.group.position.set(-8.5, H(-8.5, 1), 1);
  donk.group.rotation.y = 1.2;
  ctx.root.add(donk.group);
  cast.animals!.push(donk);
  const kid = makeGoat(0.55, '#c9b896'); // the kid goat begs a taste
  kid.group.position.set(-7.2, H(-7.2, 2.2), 2.2);
  ctx.root.add(kid.group);
  cast.animals!.push(kid);

  const dur = 24;
  return stageScene(dur, [
    mv(0, 8, V3(-11, 3, 9), V3(-4, 2.8, 7), V3(-3, 1.2, -2), V3(0, 1.2, -1)),
    orbit(8, 16, 1, 1.3, 0, 10, 2.4, 3.9, 4),
    mv(16, 24, V3(7, 1.3, 4.5), V3(4.4, 1.3, 3), V3(0, 1.4, -3), V3(3.5, 1.1, 0.5)),
  ], () => {
    for (const r of cast.rigs!.slice(1)) r.playEmote('sit');
    cast.rigs![0]!.playEmote('wave');
    ctx.say(cast.rigs![0]!, ctx.phrase.local, 4);
  }, (t, _dt) => {
      const k = (t % 2.4) / 2.4; // steam rises and fades, forever
      steam.position.set(-5 + Math.sin(t * 2) * 0.1, H(-5, -2) + 2.1 + k * 1.2, -2);
      steam.scale.setScalar(0.6 + k * 1.1);
      stMat.opacity = 0.55 * (1 - k);
      stepAll(cast, t, _dt);
    }, assembled(ctx, cast));
}

function foodCane(ctx: SceneCtx): StagedScene {
  const cast: Cast = { rigs: [], animals: [], own: [], geo: [], mat: [] };
  const H = (x: number, z: number): number => ctx.heightAt(x, z);

  // Brass cane press, mango/date mountains, karkadeh jug, cane bundle.
  const s = new Baker(solid());
  s.add(G.box, '#8a5a34', -4, H(-4, -2) + 0.5, -2, 0, 0.2, 0, 1.6, 1.0, 1.0);
  for (const off of [-0.3, 0.3]) s.add(G.cyl, '#c9a13a', -4 + off, H(-4, -2) + 1.25, -2, 0, 0, 0, 0.22, 0.7, 0.22);
  s.add(G.cyl, '#8a5a34', -4, H(-4, -2) + 1.7, -2, 0, 0, 1.2, 0.08, 1.2, 0.08); // crank
  for (let i = 0; i < 7; i++) { // mango mountain
    s.add(G.sphere, i % 2 ? '#e8a13a' : '#c96a2a', 2.5 + (i % 3) * 0.5 - 0.5, H(2.5, -3) + 0.7 + Math.floor(i / 3) * 0.4, -3, 0, 0, 0, 0.3);
  }
  for (let i = 0; i < 6; i++) { // date piles
    s.add(G.sphere, '#6a3a22', 5 + (i % 3) * 0.35 - 0.3, H(5, -3) + 0.65 + Math.floor(i / 3) * 0.28, -3, 0, 0, 0, 0.2);
  }
  s.add(G.box, '#7a4a2a', -6.5, H(-6.5, 0) + 0.25, 0, 0, 0.5, 0, 2.2, 0.5, 0.5); // cane bundle crate
  for (let i = 0; i < 5; i++) s.add(G.cyl, '#7cc243', -6.9 + i * 0.2, H(-6.5, 0) + 0.75, 0, 0, 0, 0.15, 0.06, 1.6, 0.06);
  s.add(G.cyl, '#8a5a34', 0.5, H(0.5, 0.5) + 0.4, 0.5, 0, 0, 0, 0.5, 0.8, 0.5); // serving table
  const smesh = s.build();
  ctx.root.add(smesh);
  cast.own.push(smesh);
  cast.geo.push(smesh.geometry as THREE.BufferGeometry);
  const g = new Baker(glow()); // karkadeh jug + juice glasses glow ruby/amber
  g.add(G.cyl, '#a8183a', 0.5, H(0.5, 0.5) + 1.0, 0.5, 0, 0, 0, 0.22, 0.35, 0.22);
  for (const [jx, jz] of [[-0.2, 1.4], [1.2, 1.2]] as const) {
    g.add(G.cyl, '#e8a13a', jx, H(jx, jz) + 0.95, jz, 0, 0, 0, 0.11, 0.18, 0.11);
  }
  const gmesh = g.build(false);
  ctx.root.add(gmesh);
  cast.own.push(gmesh);
  cast.geo.push(gmesh.geometry as THREE.BufferGeometry);
  // Juice stream appears at the highlight.
  const jgeo = new THREE.CylinderGeometry(0.05, 0.05, 0.8, 6);
  cast.geo.push(jgeo);
  const jmat = new THREE.MeshBasicMaterial({ color: '#e8c43a' });
  cast.mat.push(jmat);
  const juice = new THREE.Mesh(jgeo, jmat);
  juice.position.set(-4, H(-4, -2) + 0.7, -1.2);
  juice.visible = false;
  ctx.root.add(juice);
  cast.own.push(juice);

  cast.rigs = addCrowd(ctx, [
    { x: -4, z: -3.4, ry: 0, base: 'sailor' }, { x: -1.5, z: 1.8, ry: Math.PI, base: 'kid' },
    { x: 0.2, z: 2.2, ry: Math.PI + 0.4, base: 'kid' }, { x: 4, z: -1, ry: Math.PI - 0.6, base: 'grandma' },
  ]);
  const donk = makeDonkey(0.9);
  donk.group.position.set(-7.5, H(-7.5, 2.5), 2.5);
  donk.group.rotation.y = -1.1;
  ctx.root.add(donk.group);
  cast.animals!.push(donk);
  const kid = makeGoat(0.5);
  kid.group.position.set(3, H(3, 1.5), 1.5);
  ctx.root.add(kid.group);
  cast.animals!.push(kid);

  const dur = 22;
  let poured = false;
  return stageScene(dur, [
    mv(0, 7, V3(-10, 2.8, 9), V3(-3, 2.6, 7), V3(-2, 1.2, -2), V3(0, 1.2, -1)),
    orbit(7, 15, 0, 1.3, -1, 10, 2.3, 3.7, 3.8),
    mv(15, 22, V3(4, 1.1, 4), V3(1.4, 1.2, 2.6), V3(-3, 1.2, -2), V3(-1, 1.2, 0)),
  ], () => {
    cast.rigs![0]!.playEmote('wave');
    ctx.say(cast.rigs![3]!, ctx.phrase.local, 4);
  }, (t, dt) => {
    if (t > 11 && !poured) { // fresh cane juice flows: kids raise their glasses
      poured = true;
      juice.visible = true;
      cast.rigs![1]!.playEmote('cheer');
      cast.rigs![2]!.playEmote('cheer');
    }
    stepAll(cast, t, dt);
  }, assembled(ctx, cast));
}

// ------------------------------- history -------------------------------

function historyRamp(ctx: SceneCtx): StagedScene {
  const cast: Cast = { rigs: [], animals: [], own: [], geo: [], mat: [] };
  const H = (x: number, z: number): number => ctx.heightAt(x, z);

  // Half-built pyramid + work ramp, one bake.
  const s = new Baker(solid());
  const tiers: Array<[number, number]> = [[4.6, 1.1], [3.4, 2.4], [2.2, 3.5]];
  for (const [w, y] of tiers) s.add(G.box, '#d9b77c', -4, H(-4, -8) + y, -8, 0, 0, 0, w, 1.2, w);
  s.add(G.box, '#c9a05e', 2.2, H(2.2, -4) + 1.35, -4, 0, 0, -0.30, 7, 0.7, 1.8); // ramp
  for (const u of [2.2, 1.2, 0.2]) { // rollers the sledge rides on
    s.add(G.cyl, '#b89a52', 2.2 + 0.955 * u, H(2.2, -4) + 1.35 - 0.296 * u + 0.35, -4, Math.PI / 2, 0, 0, 0.09, 1.7, 0.09);
  }
  const smesh = s.build();
  ctx.root.add(smesh);
  cast.own.push(smesh);
  cast.geo.push(smesh.geometry as THREE.BufferGeometry);
  // The block on its sledge slides up the ramp = the highlight.
  const bk = new Baker(solid());
  bk.add(G.box, '#e8d0a0', 0, 0.45, 0, 0, 0, 0, 1.3, 0.9, 0.9);
  bk.add(G.box, '#7a5a2e', 0, 0.12, 0, 0, 0, 0, 1.5, 0.22, 1.1);
  const block = bk.build();
  ctx.root.add(block);
  cast.own.push(block);
  cast.geo.push(block.geometry as THREE.BufferGeometry);
  // Rope from haulers to sledge.
  const rgeo = new THREE.CylinderGeometry(0.045, 0.045, 1, 5);
  cast.geo.push(rgeo);
  const rmat = new THREE.MeshStandardMaterial({ color: '#8a6a3a', roughness: 0.95 });
  cast.mat.push(rmat);
  const rope = new THREE.Mesh(rgeo, rmat);
  ctx.root.add(rope);
  cast.own.push(rope);

  // Four haulers + overseer; a falcon soars over the works.
  cast.rigs = addCrowd(ctx, [
    { x: 5.5, z: 0.5, ry: -1.2 }, { x: 6.6, z: 0.9, ry: -1.2, base: 'kid' },
    { x: 7.7, z: 1.3, ry: -1.2 }, { x: 8.8, z: 1.7, ry: -1.2, base: 'grandma' },
    { x: 3.4, z: 2.6, ry: Math.PI - 0.5, base: 'sailor' },
  ]);
  const falcon = makeFalcon(1.2, false);
  ctx.root.add(falcon.group);
  cast.animals!.push(falcon);

  const dur = 26;
  const ux = (k: number): number => 3.2 - k * 6.0; // sledge travel along the ramp
  const bx = (k: number): number => 2.2 + 0.955 * ux(k) + 0.24; // block x on the ramp
  const by = (k: number): number => H(2.2, -4) + 1.35 - 0.296 * ux(k) + 0.76;
  let done = false;
  const V = new THREE.Vector3(), W = new THREE.Vector3();
  return stageScene(dur, [
    mv(0, 9, V3(-12, 5, 10), V3(-4, 8, 8), V3(-2, 2, -6), V3(0, 2, -5)),
    mv(9, 18, V3(11, 1.6, 6), V3(8, 1.5, 5), V3(0, 2.5, -5), V3(1, 3, -4.5), 48, 40),
    orbit(18, 26, -1, 3, -5, 13, 0.4, 1.6, 6),
  ], () => {
    cast.rigs![4]!.playEmote('wave');
    ctx.say(cast.rigs![4]!, ctx.phrase.local, 4);
  }, (t, dt) => {
    const k = smooth(Math.min(1, Math.max(0, (t - 8) / 10))); // the great haul
    block.position.set(bx(k), by(k), -4);
    block.rotation.z = -0.30; // sits flush on the ramp
    V.set(5.5, H(5.5, 0.5) + 1.0, 0.5); // rope from lead hauler to block
    W.set(bx(k), by(k) + 0.4, -4);
    const mid = V.clone().add(W).multiplyScalar(0.5);
    rope.position.copy(mid);
    rope.scale.y = V.distanceTo(W);
    rope.lookAt(W);
    rope.rotateX(Math.PI / 2);
    if (k >= 1 && !done) { // the block seats: everyone cheers
      done = true;
      for (const r of cast.rigs!) r.playEmote('cheer');
    }
    const fa = t * 0.35; // falcon circles the works
    falcon.group.position.set(-1 + Math.cos(fa) * 9, 12 + Math.sin(t * 0.7) * 0.8, -5 + Math.sin(fa) * 9);
    falcon.group.rotation.y = -fa;
    stepAll(cast, t, dt);
  }, assembled(ctx, cast));
}

function historyRams(ctx: SceneCtx): StagedScene {
  const cast: Cast = { rigs: [], animals: [], own: [], geo: [], mat: [] };
  const H = (x: number, z: number): number => ctx.heightAt(x, z);

  // Ram-headed guardians + pylon gate, one bake.
  const s = new Baker(solid());
  for (let i = 0; i < 4; i++) {
    const x = -9 + i * 6;
    for (const z of [-4.5, 3.5]) {
      s.add(G.box, '#c9a05e', x, H(x, z) + 0.4, z, 0, 0, 0, 1.4, 0.8, 1.0);
      s.add(G.sphere, '#d9b77c', x, H(x, z) + 1.3, z, 0, 0, 0, 0.5, 0.42, 0.8);
      s.add(G.sphere, '#b89a52', x, H(x, z) + 1.75, z + 0.75, 0, 0, 0, 0.3, 0.34, 0.36); // ram head
      s.add(G.torus, '#b89a52', x, H(x, z) + 1.75, z + 0.75, 0, 0, 0, 0.28, 0.1); // curled horns
    }
  }
  for (const px of [-11, 11]) { // pylon towers, clear of the walking line
    s.add(G.box, '#d9b77c', px, H(px, -4) + 2.2, -4, 0, 0, px < 0 ? 0.1 : -0.1, 2.2, 4.4, 2.2);
    s.add(G.box, '#c8443a', px, H(px, -4) + 4.5, -4, 0, 0, 0, 2.3, 0.25, 2.3);
  }
  const smesh = s.build();
  ctx.root.add(smesh);
  cast.own.push(smesh);
  cast.geo.push(smesh.geometry as THREE.BufferGeometry);
  // Dawn beam that walks the avenue and kisses the gate = the highlight.
  const bgeo = new THREE.PlaneGeometry(16, 0.5);
  cast.geo.push(bgeo);
  const bmat = new THREE.MeshBasicMaterial({ color: '#ffe9b8', transparent: true, opacity: 0.0, side: THREE.DoubleSide });
  cast.mat.push(bmat);
  const beam = new THREE.Mesh(bgeo, bmat);
  beam.rotation.x = -Math.PI / 2;
  beam.position.set(0, H(0, 0) + 0.15, -0.5);
  ctx.root.add(beam);
  cast.own.push(beam);

  cast.rigs = addCrowd(ctx, [
    { x: -6, z: -1.6, ry: 1.2, base: 'grandma' }, { x: -2, z: -1.0, ry: 1.2, base: 'kid' },
    { x: 2, z: -1.3, ry: 1.2, base: 'kid' }, { x: -8, z: -2.0, ry: 1.2 },
  ]);
  for (const [gx, gz] of [[3.5, 4.8, 1], [4.8, 5.4, 0.55]] as const) {
    const goat = makeGoat(gz > 5 ? 0.55 : 1, gz > 5 ? '#c9b896' : '#e8e0cc');
    goat.group.position.set(gx, H(gx, gz), gz);
    ctx.root.add(goat.group);
    cast.animals!.push(goat);
  }

  const dur = 24;
  return stageScene(dur, [
    mv(0, 8, V3(-13, 2.2, 6), V3(-6, 2.2, 5), V3(2, 2, -2), V3(4, 2.2, -1)),
    mv(8, 16, V3(-10, 1.7, 1.5), V3(6, 1.7, 1.5), V3(-4, 2.1, -1), V3(12, 2.3, -1)),
    mv(16, 24, V3(6, 5, 8), V3(0, 8, 6), V3(0, 2, -2), V3(2, 2, -1)),
  ], () => {
    cast.rigs![0]!.playEmote('wave');
    ctx.say(cast.rigs![3]!, ctx.phrase.local, 4);
  }, (t, dt) => {
    // Villagers stroll the avenue toward the gate.
    cast.rigs!.forEach((r, i) => {
      const x = [-6, -2, 2, -8][i]! + (t / dur) * 5;
      r.root.position.set(x, H(x, [-1.6, -1.0, -1.3, -2.0][i]!), [-1.6, -1.0, -1.3, -2.0][i]!);
      r.update(t, dt, 1.1);
    });
    for (const a of cast.animals!) a.update(t, dt);
    bmat.opacity = 0.75 * smooth(Math.min(1, Math.max(0, (t - 10) / 6))); // sunrise kiss
    beam.position.x = -6 + smooth(Math.min(1, Math.max(0, (t - 10) / 6))) * 12;
  }, assembled(ctx, cast));
}

export const egScenesB: Record<string, SceneBuilder[]> = {
  traditions: [traditionsLanterns],
  food: [foodKoshary, foodCane],
  history: [historyRamp, historyRams],
};
