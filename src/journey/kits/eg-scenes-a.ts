// Egypt kit scenes A: welcome (feluccas + camel crossing), languages
// (market + owl school), diversity (Nubian street + Siwa spring).
import * as THREE from 'three';
import type { SceneBuilder, SceneCtx, StagedScene } from '../kit-types.ts';
import type { CharacterRig } from '../../contract.ts';
import {
  Baker, G, V3, addCrowd, dishes, feluccaHull, feluccaSail, glow,
  longTable, mv, nubianHouse, orbit, palm, solid, stageScene,
  water,
} from './eg-clay.ts';
import { makeCamel, makeDonkey, makeGoat, makeOwl, makeStork, type Animal } from './eg-animals.ts';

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

// ------------------------------- welcome -------------------------------

function welcomeFeluccas(ctx: SceneCtx): StagedScene {
  const R = ctx.radius;
  const cast: Cast = { rigs: [], animals: [], own: [], geo: [], mat: [] };
  const H = (x: number, z: number): number => ctx.heightAt(x, z);

  // Water band behind the bank.
  const wgeo = new THREE.PlaneGeometry(46, 9, 1, 1);
  cast.geo.push(wgeo);
  const wmesh = new THREE.Mesh(wgeo, water());
  wmesh.rotation.x = -Math.PI / 2;
  wmesh.position.set(0, H(0, -3) + 0.12, -3);
  wmesh.receiveShadow = true;
  ctx.root.add(wmesh);
  cast.own.push(wmesh);

  // Baked bank: pyramids far, reeds, posts.
  const s = new Baker(solid());
  s.add(G.pyr, '#d9b77c', -7, H(-7, -17), -17, 0, Math.PI / 4, 0, 5.5, 5, 5.5);
  s.add(G.pyr, '#c9a05e', 8, H(8, -19), -19, 0, Math.PI / 4, 0, 4, 3.6, 4);
  for (let i = 0; i < 18; i++) {
    const x = -21 + i * 2.4 + ctx.rng() * 1.2;
    s.add(G.cone, i % 2 ? '#2f7a3a' : '#5da24e', x, H(x, 1.6) + 0.3, 1.6, 0, 0, 0, 0.16, 0.7, 0.16);
  }
  for (const px of [-12, 12]) s.add(G.cyl, '#5a3a22', px, H(px, 0.5) + 0.5, 0.5, 0, 0, 0, 0.12, 1.2, 0.12);
  const smesh = s.build();
  ctx.root.add(smesh);
  cast.own.push(smesh);
  cast.geo.push(smesh.geometry as THREE.BufferGeometry);

  // Sun glow path on the water (static sparkles).
  const gg = new Baker(glow());
  for (let i = 0; i < 6; i++) gg.add(G.disc, '#ffe9b8', -1 + (ctx.rng() - 0.5) * 6, H(0, -3) + 0.16, -3 + (ctx.rng() - 0.5) * 6, -Math.PI / 2, 0, 0, 0.5 - i * 0.05);
  const gmesh = gg.build(false);
  ctx.root.add(gmesh);
  cast.own.push(gmesh);
  cast.geo.push(gmesh.geometry as THREE.BufferGeometry);

  // Rising sun (separate so it can climb past the pyramid = the highlight).
  const sunGeo = new THREE.SphereGeometry(2.1, 12, 10);
  cast.geo.push(sunGeo);
  const sunMat = new THREE.MeshBasicMaterial({ color: '#ffd98a' });
  cast.mat.push(sunMat);
  const sun = new THREE.Mesh(sunGeo, sunMat);
  sun.position.set(-1, H(-1, -18) + 3.2, -18.5);
  ctx.root.add(sun);
  cast.own.push(sun);

  // Two feluccas, hulls as single meshes, sails fluttering.
  interface Boat { hull: THREE.Mesh; sail: THREE.Mesh; x0: number; z: number; s: number }
  const boats: Boat[] = [];
  for (const [x0, z, bs] of [[-9, -4.5, 1.1], [7, -2, 0.9]] as const) {
    const hb = new Baker(solid());
    feluccaHull(hb, 0, 0, 0, 0, bs);
    const hull = hb.build();
    hull.position.set(x0, H(x0, z) + 0.15, z);
    ctx.root.add(hull);
    cast.own.push(hull);
    cast.geo.push(hull.geometry as THREE.BufferGeometry);
    const sail = feluccaSail(bs);
    cast.geo.push(sail.geometry as THREE.BufferGeometry);
    cast.mat.push(sail.material as THREE.Material);
    sail.position.set(x0, H(x0, z) + 1.1 * bs, z - 0.2);
    sail.rotation.y = 0.5;
    ctx.root.add(sail);
    cast.own.push(sail);
    boats.push({ hull, sail, x0, z, s: bs });
  }

  // Storks wade at the water edge (clear of the low camera); villagers wave.
  for (const [sx, sz] of [[-10, 0.8], [9, 1.0], [5.5, 0.6]] as const) {
    const st = makeStork(1);
    st.group.position.set(sx, H(sx, sz), sz);
    st.group.rotation.y = Math.PI + (ctx.rng() - 0.5);
    ctx.root.add(st.group);
    cast.animals.push(st);
  }
  cast.rigs = addCrowd(ctx, [
    { x: -6, z: R - 4, ry: Math.PI }, { x: -1, z: R - 3, ry: Math.PI + 0.3 },
    { x: 5, z: R - 3, ry: Math.PI - 0.2 },
  ]);

  const dur = 22;
  let waved = false;
  return stageScene(dur, [
    mv(0, 8, V3(14, 3, 14), V3(-2, 12, 6), V3(-2, 1, -4), V3(-2, 1.5, -6)),
    mv(8, 15, V3(10, 2.5, 8), V3(2, 1.6, 4), V3(-4, 1, -4), V3(-2, 1.2, -4)),
    mv(15, 22, V3(-6, 0.8, 6), V3(-2, 1.4, 5), V3(-4, 2, -18), V3(-1, 4.5, -18), 55, 42),
  ], () => {
    for (const r of cast.rigs!) r.playEmote('wave');
    ctx.say(cast.rigs![1]!, ctx.phrase.local, 4);
  }, (t, dt) => {
    if (t > 11 && !waved) { waved = true; for (const r of cast.rigs!) r.playEmote('wave'); }
    for (const b of boats) {
      const x = b.x0 + (t / dur) * 9;
      b.hull.position.set(x, H(x, b.z) + 0.15 + Math.sin(t * 1.3 + b.x0) * 0.08, b.z);
      b.sail.position.set(x, H(x, b.z) + 1.1 * b.s + Math.sin(t * 1.3 + b.x0) * 0.08, b.z - 0.2);
      b.sail.rotation.z = Math.sin(t * 2 + b.x0) * 0.06;
    }
    sun.position.y = H(-1, -18) + 3.2 + (t / dur) * 3.4; // sunrise highlight
    stepAll(cast, t, dt);
  }, assembled(ctx, cast));
}

function welcomeCamels(ctx: SceneCtx): StagedScene {
  const R = ctx.radius;
  const cast: Cast = { rigs: [], animals: [], own: [], geo: [], mat: [] };
  const H = (x: number, z: number): number => ctx.heightAt(x, z);

  // Dune field + far balloons + rocks, all in one bake.
  const s = new Baker(solid());
  for (let i = 0; i < 6; i++) {
    const x = -18 + i * 7 + ctx.rng() * 2, z = -14 + (i % 3) * 5;
    s.add(G.sphere, '#e3c184', x, H(x, z) - 0.4, z, 0, 0, 0, 4.5, 1.3, 3);
  }
  for (const [bx, by, col] of [[-10, 14, '#c8443a'], [9, 17, '#2f6b9a']] as const) {
    s.add(G.sphere, col, bx, H(bx, -16) + by, -16, 0, 0, 0, 1.6, 2.0, 1.6);
    s.add(G.box, '#8a5a34', bx, H(bx, -16) + by - 2.8, -16, 0, 0, 0, 0.7, 0.6, 0.7);
  }
  const smesh = s.build();
  ctx.root.add(smesh);
  cast.own.push(smesh);
  cast.geo.push(smesh.geometry as THREE.BufferGeometry);

  // Camel mother + calf + donkey cross the dunes at their own pace.
  const mother = makeCamel(1.15);
  const calf = makeCamel(0.6, '#d9b078');
  const donk = makeDonkey(1);
  const herd = [mother, calf, donk];
  const lanes = [-3, -1.2, -4.6];
  herd.forEach((a, i) => {
    a.group.position.set(-15 - i * 3.5, H(-15, lanes[i]!), lanes[i]!);
    a.group.rotation.y = Math.PI / 2;
    ctx.root.add(a.group);
    cast.animals!.push(a);
  });
  cast.rigs = addCrowd(ctx, [
    { x: -4, z: 6, ry: Math.PI - 0.2 }, { x: 0, z: 6.5, ry: Math.PI }, { x: 4, z: 6, ry: Math.PI + 0.2 },
  ]);

  const dur = 20;
  let waved = false;
  return stageScene(dur, [
    mv(0, 7, V3(-16, 2.5, 8), V3(-4, 2.5, 8), V3(-8, 1.2, -3), V3(0, 1.2, -3)),
    orbit(7, 14, -1, 1.5, 2, 8, 2.6, 4.4, 4),
    mv(14, 20, V3(8, 1.0, 4), V3(11, 1.4, 3), V3(4, 2.5, -8), V3(6, 2.2, -6), 50, 40),
  ], () => {
    for (const r of cast.rigs!) r.playEmote('wave');
    ctx.say(cast.rigs![0]!, ctx.phrase.local, 4);
  }, (t, dt) => {
    if (t > 10 && !waved) { waved = true; for (const r of cast.rigs!) r.playEmote('cheer'); }
    herd.forEach((a, i) => {
      const x = -15 - i * 3.5 + (t / dur) * 26;
      a.group.position.set(x, H(x, lanes[i]!), lanes[i]!);
    });
    stepAll(cast, t, dt);
  }, assembled(ctx, cast));
}

// ------------------------------- languages -------------------------------

function languagesMarket(ctx: SceneCtx): StagedScene {
  const R = ctx.radius;
  const cast: Cast = { rigs: [], animals: [], own: [], geo: [], mat: [] };
  const H = (x: number, z: number): number => ctx.heightAt(x, z);

  // Three stalls with striped awnings + goods, mats and pots.
  const s = new Baker(solid());
  const stallX = [-7, 0, 7];
  stallX.forEach((sx, si) => {
    const z = -2;
    for (const px of [-1.6, 1.6]) {
      s.add(G.cyl, '#5a3a22', sx + px, H(sx, z) + 1.1, z, 0, 0, 0, 0.09, 2.2, 0.09);
      s.add(G.cyl, '#5a3a22', sx + px, H(sx, z) + 1.1, z + 1.6, 0, 0, 0, 0.09, 2.2, 0.09);
    }
    s.add(G.box, '#8a5a34', sx, H(sx, z) + 0.75, z + 0.8, 0, 0, 0, 3.6, 0.12, 1.9);
    for (let k = 0; k < 5; k++) {
      const col = k % 2 ? '#fbf4e4' : si % 2 ? '#c8443a' : '#2f6b9a';
      s.add(G.box, col, sx - 1.6 + k * 0.8, H(sx, z) + 2.35, z + 0.8, 0.12, 0, 0, 0.82, 0.08, 2.0);
    }
    const goods = ['#e8a13a', '#c96a2a', '#7a9a3a', '#a83a2a'];
    for (let k = 0; k < 4; k++) {
      s.add(G.sphere, goods[(si + k) % goods.length]!, sx - 1.2 + k * 0.8, H(sx, z) + 0.95, z + 0.8, 0, 0, 0, 0.28);
    }
    s.add(G.cyl, '#8a5a34', sx + 2.6, H(sx, z) + 0.28, z + 0.6, 0, 0.4, 0, 0.42, 0.55, 0.42); // crate
  });
  // Bulb strings between stalls.
  const g = new Baker(glow());
  for (let i = 0; i <= 10; i++) {
    const x = -8.5 + i * 1.7;
    const sag = Math.sin((i / 10) * Math.PI) * -0.5;
    g.add(G.sphere, '#ffd98a', x, H(x, -2) + 3.1 + sag, -1.2, 0, 0, 0, 0.12);
  }
  const smesh = s.build();
  const gmesh = g.build(false);
  ctx.root.add(smesh, gmesh);
  cast.own.push(smesh, gmesh);
  cast.geo.push(smesh.geometry as THREE.BufferGeometry, gmesh.geometry as THREE.BufferGeometry);

  // Sellers + buyers, goats (a family) browsing the goods.
  const goat = makeGoat(1);
  goat.group.position.set(-3.5, H(-3.5, 1), 1);
  const kid = makeGoat(0.55, '#c9b896');
  kid.group.position.set(-2.4, H(-2.4, 1.6), 1.6);
  const donk = makeDonkey(0.95);
  donk.group.position.set(5.5, H(5.5, 1.2), 1.2);
  donk.group.rotation.y = -0.6;
  for (const a of [goat, kid, donk]) { ctx.root.add(a.group); cast.animals!.push(a); }
  cast.rigs = addCrowd(ctx, [
    { x: -7, z: -3.4, ry: 0, base: 'sailor' }, { x: 0, z: -3.4, ry: 0, base: 'grandma' },
    { x: -4.5, z: 1.5, ry: Math.PI }, { x: 2.5, z: 2, ry: Math.PI - 0.5, base: 'kid' },
  ]);

  const dur = 24;
  let cheered = false;
  return stageScene(dur, [
    mv(0, 8, V3(-12, 3, 10), V3(-2, 3.5, 9), V3(-4, 1.2, -2), V3(0, 1.2, -2)),
    orbit(8, 16, 0, 1.2, -1, 11, -0.6, 0.7, 4.2),
    mv(16, 24, V3(4, 1.1, 5), V3(1, 1.3, 3.4), V3(-1, 1.8, -2), V3(-2, 1.4, -1)),
  ], () => {
    cast.rigs![0]!.playEmote('wave');
    cast.rigs![2]!.playEmote('wave');
    ctx.say(cast.rigs![1]!, ctx.phrase.local, 4);
  }, (t, dt) => {
    if (t > 12 && !cheered) {
      cheered = true;
      cast.rigs![2]!.playEmote('cheer');
      cast.rigs![3]!.playEmote('cheer');
    }
    // Goat kid hops with joy at the highlight.
    kid.group.position.y = H(-2.4, 1.6) + (t > 12 && t < 16 ? Math.abs(Math.sin(t * 9)) * 0.45 : 0);
    stepAll(cast, t, dt);
  }, assembled(ctx, cast));
}

function languagesSchool(ctx: SceneCtx): StagedScene {
  const R = ctx.radius;
  void R;
  const cast: Cast = { rigs: [], animals: [], own: [], geo: [], mat: [] };
  const H = (x: number, z: number): number => ctx.heightAt(x, z);

  // Sandstone tablet wall with the wise owl, ankh and sun; benches; marquee posts.
  const s = new Baker(solid());
  s.add(G.box, '#d9b77c', 0, H(0, -6) + 1.6, -6, 0, 0, 0, 7, 3.2, 0.5);
  s.add(G.box, '#c9a05e', 0, H(0, -6) + 3.35, -6, 0, 0, 0, 7.4, 0.3, 0.7);
  // Owl glyph: round body + head + eyes, carved in darker stone.
  s.add(G.sphere, '#8a6a45', -1.8, H(0, -6) + 1.7, -5.7, 0, 0, 0, 0.55, 0.65, 0.15);
  s.add(G.sphere, '#8a6a45', -1.8, H(0, -6) + 2.45, -5.7, 0, 0, 0, 0.35, 0.32, 0.15);
  s.add(G.sphere, '#f7f2e4', -1.95, H(0, -6) + 2.5, -5.6, 0, 0, 0, 0.1);
  s.add(G.sphere, '#f7f2e4', -1.65, H(0, -6) + 2.5, -5.6, 0, 0, 0, 0.1);
  // Ankh + sun disc glyphs.
  s.add(G.torus, '#8a6a45', 0.4, H(0, -6) + 2.2, -5.7, 0, 0, 0, 0.3);
  s.add(G.box, '#8a6a45', 0.4, H(0, -6) + 1.55, -5.7, 0, 0, 0, 0.18, 0.9, 0.1);
  s.add(G.box, '#8a6a45', 0.4, H(0, -6) + 1.5, -5.7, 0, 0, 0, 0.6, 0.16, 0.1);
  s.add(G.sphere, '#8a6a45', 2.2, H(0, -6) + 1.9, -5.7, 0, 0, 0, 0.5, 0.5, 0.12);
  for (let i = -1; i <= 1; i++) s.add(G.box, '#8a5a34', i * 2.2, H(i * 2.2, 1) + 0.3, 1, 0, 0, 0, 1.6, 0.18, 0.5);
  // Cinema-marquee arch.
  for (const px of [-4.5, 4.5]) s.add(G.cyl, '#c8443a', px, H(px, 3) + 1.8, 3, 0, 0, 0, 0.16, 3.6, 0.16);
  s.add(G.box, '#c8443a', 0, H(0, 3) + 3.7, 3, 0, 0, 0, 9.4, 0.9, 0.4);
  const smesh = s.build();
  ctx.root.add(smesh);
  cast.own.push(smesh);
  cast.geo.push(smesh.geometry as THREE.BufferGeometry);
  // Marquee bulbs + tablet sun glow.
  const g = new Baker(glow());
  for (let i = 0; i < 9; i++) g.add(G.sphere, '#ffe9b8', -4 + i, H(0, 3) + 3.7, 3.25, 0, 0, 0, 0.13);
  g.add(G.sphere, '#ffdf9a', 2.2, H(0, -6) + 1.9, -5.68, 0, 0, 0, 0.42, 0.42, 0.06);
  const gmesh = g.build(false);
  ctx.root.add(gmesh);
  cast.own.push(gmesh);
  cast.geo.push(gmesh.geometry as THREE.BufferGeometry);

  // Elder + kids tracing glyphs; the live owl watches from its post.
  const owl = makeOwl(1.35);
  const post = new Baker(solid());
  post.add(G.cyl, '#5a3a22', 4.6, H(4.6, -3.4) + 0.7, -3.4, 0, 0, 0, 0.12, 1.4, 0.12);
  const pmesh = post.build();
  ctx.root.add(pmesh);
  cast.own.push(pmesh);
  cast.geo.push(pmesh.geometry as THREE.BufferGeometry);
  owl.group.position.set(4.6, H(4.6, -3.4) + 1.4, -3.4);
  owl.group.rotation.y = -0.7;
  ctx.root.add(owl.group);
  cast.animals!.push(owl);
  cast.rigs = addCrowd(ctx, [
    { x: -1.2, z: -3.2, ry: 0, base: 'grandma' }, { x: -2.6, z: -0.6, ry: Math.PI, base: 'kid' },
    { x: -0.4, z: -0.4, ry: Math.PI - 0.3, base: 'kid' }, { x: 1.8, z: -0.6, ry: Math.PI + 0.3, base: 'kid' },
  ]);

  const dur = 20;
  let cheered = false;
  return stageScene(dur, [
    mv(0, 7, V3(-8, 2.5, 8), V3(-3, 2, 4), V3(-1, 1.6, -6), V3(-1, 1.6, -6)),
    orbit(7, 14, 1, 1.6, -1, 8, 0.4, 1.8, 3.4),
    mv(14, 20, V3(7, 1.2, 2), V3(5.4, 1.8, -0.5), V3(0, 2.4, 3), V3(4.6, 2.4, -3.4)),
  ], () => {
    for (const r of cast.rigs!) r.playEmote('sit');
    ctx.say(cast.rigs![0]!, ctx.phrase.local, 4);
  }, (t, dt) => {
    if (t > 10 && !cheered) { // the owl turns its wise head: everyone cheers
      cheered = true;
      for (const r of cast.rigs!) r.playEmote('cheer');
    }
    stepAll(cast, t, dt);
  }, assembled(ctx, cast));
}

// ------------------------------- diversity -------------------------------

function diversityNubian(ctx: SceneCtx): StagedScene {
  const cast: Cast = { rigs: [], animals: [], own: [], geo: [], mat: [] };
  const H = (x: number, z: number): number => ctx.heightAt(x, z);

  // Blue, pink and yellow houses; drums; tea table; bulb strings.
  const s = new Baker(solid());
  nubianHouse(s, -7, H(-7, -6), -6, 0.25, '#3a7ac4');
  nubianHouse(s, 0, H(0, -8), -8, 0, '#e87aa8');
  nubianHouse(s, 7, H(7, -6), -6, -0.25, '#e8c43a');
  for (let i = 0; i < 3; i++) {
    s.add(G.cyl, '#a83a2a', -2 + i * 2, H(-2 + i * 2, 0) + 0.45, 0, 0, 0, 0, 0.35, 0.9, 0.35);
    s.add(G.cyl, '#f3e6cf', -2 + i * 2, H(-2 + i * 2, 0) + 0.92, 0, 0, 0, 0, 0.37, 0.08, 0.37);
  }
  longTable(s, 4.5, H(4.5, 3), 3, 0.2, 3.2);
  const smesh = s.build();
  ctx.root.add(smesh);
  cast.own.push(smesh);
  cast.geo.push(smesh.geometry as THREE.BufferGeometry);
  const g = new Baker(glow());
  for (let i = 0; i <= 12; i++) {
    const x = -8 + i * 1.3;
    g.add(G.sphere, '#ffd98a', x, H(x, -3) + 4 - Math.abs(x) * 0.08, -3, 0, 0, 0, 0.13);
  }
  const gmesh = g.build(false);
  ctx.root.add(gmesh);
  cast.own.push(gmesh);
  cast.geo.push(gmesh.geometry as THREE.BufferGeometry);
  // Sweet tea glasses on the table.
  const d = new Baker(solid());
  const dg = new Baker(glow());
  dishes(d, dg, 4.5, H(4.5, 3), 3, 0.2, 3);
  const dmesh = d.build();
  const dgmesh = dg.build(false);
  ctx.root.add(dmesh, dgmesh);
  cast.own.push(dmesh, dgmesh);
  cast.geo.push(dmesh.geometry as THREE.BufferGeometry, dgmesh.geometry as THREE.BufferGeometry);

  const goat = makeGoat(1);
  goat.group.position.set(-4.5, H(-4.5, 2.5), 2.5);
  const kid = makeGoat(0.55, '#c9b896');
  kid.group.position.set(-3.4, H(-3.4, 3), 3);
  for (const a of [goat, kid]) { ctx.root.add(a.group); cast.animals!.push(a); }
  cast.rigs = addCrowd(ctx, [
    { x: -2.6, z: -0.8, ry: 0.4 }, { x: -0.6, z: -0.8, ry: -0.4 },
    { x: 1.2, z: 1.2, ry: Math.PI }, { x: 5.2, z: 1.6, ry: Math.PI + 0.5, base: 'grandma' },
  ]);

  const dur = 24;
  let phase = false;
  return stageScene(dur, [
    mv(0, 8, V3(-12, 5, 10), V3(-4, 8, 8), V3(0, 1.5, -5), V3(0, 1.5, -5)),
    orbit(8, 16, 0, 1.4, -1, 10, -0.5, 0.9, 3.6),
    mv(16, 24, V3(7.5, 1.6, 5.5), V3(5, 1.5, 4), V3(2, 1.2, -1), V3(4.5, 1.2, 3)),
  ], () => {
    cast.rigs![0]!.playEmote('dance');
    cast.rigs![1]!.playEmote('dance');
    cast.rigs![2]!.playEmote('wave');
    ctx.say(cast.rigs![3]!, ctx.phrase.local, 4);
  }, (t, dt) => {
    if (t > 12 && !phase) { // wedding drums quicken: dancers spin
      phase = true;
      cast.rigs![0]!.playEmote('dance');
      cast.rigs![1]!.playEmote('dance');
    }
    const spin = t > 12 ? 2.6 : 1.1;
    cast.rigs![0]!.root.rotation.y += dt * spin;
    cast.rigs![1]!.root.rotation.y -= dt * spin;
    stepAll(cast, t, dt);
  }, assembled(ctx, cast));
}

function diversitySiwa(ctx: SceneCtx): StagedScene {
  const cast: Cast = { rigs: [], animals: [], own: [], geo: [], mat: [] };
  const H = (x: number, z: number): number => ctx.heightAt(x, z);

  // Palms, white salt pool, fire pit with kettle, Bedouin tent wedges.
  const s = new Baker(solid());
  palm(s, -8, H(-8, -4), -4, 1.1, 0.08);
  palm(s, -5.5, H(-5.5, -6), -6, 0.9, -0.06);
  palm(s, 7.5, H(7.5, -5), -5, 1.0, 0.05);
  s.add(G.torus, '#f7f5ee', 3, H(3, -5) + 0.1, -5, Math.PI / 2, 0, 0, 2.2);
  for (const [tx, tz, tr] of [[-9, 3, 0.4], [9, 2, -0.4]] as const) {
    s.add(G.box, '#c9a05e', tx, H(tx, tz) + 0.9, tz, 0, tr, 0, 2.6, 1.8, 2.2);
    s.add(G.box, '#8a6a3a', tx, H(tx, tz) + 1.9, tz, 0, tr, 0, 2.8, 0.25, 2.4);
  }
  for (const [fx, fz] of [[-1, 1], [1, 1.4], [0, 0.2]] as const) {
    s.add(G.box, '#5e4637', fx, H(fx, fz) + 0.35, fz, 0, ctx.rng() * 3, 0, 0.5, 0.7, 0.28);
  }
  s.add(G.cyl, '#3a3a3a', 0, H(0, 0.8) + 0.85, 0.8, 0, 0, 0, 0.22, 0.35, 0.22); // kettle
  s.add(G.cyl, '#3a3a3a', 0, H(0, 0.8) + 1.1, 0.8, 0, 0, 0, 0.06, 0.2, 0.06);
  const smesh = s.build();
  ctx.root.add(smesh);
  cast.own.push(smesh);
  cast.geo.push(smesh.geometry as THREE.BufferGeometry);
  // Pool water + fire glow.
  const pgeo = new THREE.CircleGeometry(1.9, 14);
  cast.geo.push(pgeo);
  const pool = new THREE.Mesh(pgeo, water());
  pool.rotation.x = -Math.PI / 2;
  pool.position.set(3, H(3, -5) + 0.14, -5);
  ctx.root.add(pool);
  cast.own.push(pool);
  const fmat = new THREE.MeshBasicMaterial({ color: '#ff9a3a', transparent: true, opacity: 0.9 });
  cast.mat.push(fmat);
  const fgeo = new THREE.SphereGeometry(0.4, 8, 6);
  cast.geo.push(fgeo);
  const fire = new THREE.Mesh(fgeo, fmat);
  fire.position.set(0, H(0, 0.8) + 0.35, 0.8);
  fire.scale.set(1, 0.7, 1);
  ctx.root.add(fire);
  cast.own.push(fire);

  cast.rigs = addCrowd(ctx, [
    { x: -1.6, z: 2.2, ry: 2.6, base: 'sailor' }, { x: 1.7, z: 2.2, ry: -2.6, base: 'grandma' },
    { x: -0.2, z: -0.9, ry: 0, base: 'fisher' }, { x: 0.4, z: 2.8, ry: Math.PI, base: 'kid' },
  ]);
  const goat = makeGoat(0.9);
  goat.group.position.set(-5, H(-5, 2), 2);
  const kid = makeGoat(0.5);
  kid.group.position.set(-4, H(-4, 2.6), 2.6);
  for (const a of [goat, kid]) { ctx.root.add(a.group); cast.animals!.push(a); }

  const dur = 22;
  return stageScene(dur, [
    mv(0, 7, V3(-10, 2.5, 9), V3(-3, 2.2, 6), V3(0, 1, -2), V3(0, 1, -1)),
    mv(7, 14, V3(6, 6, 8), V3(0, 7, 4), V3(0, 0.8, -3), V3(1, 0.8, -4)),
    mv(14, 22, V3(-3, 1.1, 4.5), V3(-0.8, 1.0, 3), V3(1, 1.4, -4), V3(0, 1.0, 0.8)),
  ], () => {
    for (const r of cast.rigs!.slice(0, 3)) r.playEmote('sit');
    cast.rigs![3]!.playEmote('wave');
    ctx.say(cast.rigs![2]!, ctx.phrase.local, 4);
  }, (t, dt) => {
    const k = 0.75 + Math.sin(t * 9) * 0.18 + Math.sin(t * 23) * 0.07; // fire breathes
    fire.scale.set(k, 0.7 * k + 0.2, k);
    pool.position.y = H(3, -5) + 0.14 + Math.sin(t * 0.8) * 0.02;
    stepAll(cast, t, dt);
  }, assembled(ctx, cast));
}

export const egScenesA: Record<string, SceneBuilder[]> = {
  welcome: [welcomeFeluccas, welcomeCamels],
  languages: [languagesMarket, languagesSchool],
  diversity: [diversityNubian, diversitySiwa],
};
