// UAE scenes, part 2: history, genius, today, world, beliefs, hospitality.
import * as THREE from 'three';
import type { Look } from '../../shared/protocol.ts';
import type { SceneBuilder, SceneCtx } from '../kit-types.ts';
import { Batch, M4, Walker, cast, groundDisc, mkScene, shot, still, track, trackMesh, type Baggage } from './ae-helpers.ts';
import { makeCamel, makeDhow, makeFishSchool, makeRocket, makeTurtle } from './ae-animals.ts';
import { coralFrame, creek, gahwaSet, launchPad, majlis, pavilion, tower, truck } from './ae-props.ts';

const SKINS = ['#f3e6cf', '#d9a878', '#a06a42', '#6a4a30'];
const COATS = ['#23395d', '#c8443a', '#e8a83a', '#2e5a6a', '#fbf4e4', '#7aa853'];
const HATS = ['#fbf4e4', '#2e2a26', '#c8443a', 'none'];
const BASES: Look['base'][] = ['fisher', 'kid', 'grandma', 'sailor'];

function looks(seed: number, n: number): Look[] {
  const out: Look[] = [];
  for (let i = 0; i < n; i++) {
    out.push({
      base: BASES[(seed + i * 2) % BASES.length]!,
      coat: COATS[(seed + i * 3 + 2) % COATS.length]!,
      hat: HATS[(seed + i * 2) % HATS.length]!,
      skin: SKINS[(seed + i * 2 + 1) % SKINS.length]!,
    });
  }
  return out;
}

// ---------- history: towers from memory ----------

export function towersMemory(ctx: SceneCtx) {
  const bag: Baggage = { disposables: [] };
  groundDisc(ctx, '#dcc08a');
  const watch = tower(bag, 'watch');
  watch.position.set(-5.5, 0, -4);
  ctx.root.add(watch);
  const wind = tower(bag, 'wind');
  wind.position.set(5.5, 0, -4.5);
  ctx.root.add(wind);
  // A pale limestone block waits on a sledge; builders haul it to the tower.
  const block = new Batch();
  block.add(new THREE.BoxGeometry(1.0, 0.6, 0.7), '#f2e8d2', M4(0, 0.35, 0));
  const blockMesh = trackMesh(bag, block.build());
  blockMesh.position.set(-2.5, 0, 1.5);
  ctx.root.add(blockMesh);
  const camel = makeCamel(bag, false);
  camel.group.position.set(4, 0, 3);
  camel.group.rotation.y = -Math.PI / 2;
  ctx.root.add(camel.group);
  const dhow = makeDhow(bag);
  dhow.group.scale.setScalar(0.8);
  dhow.group.position.set(0, 0.1, -9);
  dhow.group.rotation.y = Math.PI / 2;
  ctx.root.add(dhow.group);
  const [b0, b1] = looks(51, 2);
  const rigs = cast(ctx, [
    { look: b0!, x: -3.6, z: 2.2, face: 0.5, emote: 'wave' },
    { look: b1!, x: -1.4, z: 2.4, face: -0.4 },
  ]);
  const dur = 20;
  let raised = false;
  return mkScene(ctx, {
    duration: dur, bag, rigs,
    shots: [
      shot(0, 7, [-11, 4, 10], [-8, 2.5, 1], [-5, 2.5, -4], [-4, 2, -3.5]),
      still(7, 13, [2, 1.4, 6.5], [-2.5, 1, 1]),
      shot(13, 20, [7, 2, 7], [8.5, 2.2, -0.5], [0, 1.5, 3], [0, 1.5, -2]),
    ],
    begin() {
      ctx.say(rigs[0]!, ctx.phrase.local);
    },
    tick(t, dt) {
      // The camel paces the back line; the dhow sails past the towers.
      camel.group.position.x = 4 - ((t * 0.9) % 12);
      if (camel.group.position.x < -7.5) camel.group.position.x += 12;
      camel.update(t, dt);
      dhow.update(t);
      dhow.group.position.x = -14 + (t * 1.1) % 30;
      // At the highlight the block rises onto the tower base and all cheer.
      const k = THREE.MathUtils.clamp((t - 10) / 2.5, 0, 1);
      blockMesh.position.set(
        THREE.MathUtils.lerp(-2.5, -5.5, k),
        k * 1.8,
        THREE.MathUtils.lerp(1.5, -3.0, k),
      );
      // The builders turn to watch their block rise.
      const turn = THREE.MathUtils.clamp((t - 9.5) / 1.5, 0, 1);
      rigs[0]!.root.rotation.y = THREE.MathUtils.lerp(0.5, -2.82, turn);
      rigs[1]!.root.rotation.y = THREE.MathUtils.lerp(-0.4, -2.53, turn);
      if (k >= 1 && !raised) {
        raised = true;
        for (const r of rigs) r.playEmote('cheer');
        try { ctx.sound('win'); } catch { /* decorative */ }
      }
    },
  });
}

// ---------- genius: Hope rises ----------

export function hopeRises(ctx: SceneCtx) {
  const bag: Baggage = { disposables: [] };
  groundDisc(ctx, '#c9a878');
  const pad = launchPad(bag);
  pad.position.set(0, 0, -4);
  ctx.root.add(pad);
  const rocket = makeRocket(bag);
  rocket.group.position.set(0, 0.5, -4);
  ctx.root.add(rocket.group);
  // Smoke pooled at the pad, growing with the launch.
  const smokeMat = track(bag, new THREE.MeshStandardMaterial({
    color: '#f2ede2', transparent: true, opacity: 0, roughness: 1,
  }));
  const smoke = new THREE.Mesh(track(bag, new THREE.SphereGeometry(1.6, 12, 8)), smokeMat);
  smoke.scale.set(1.6, 0.5, 1.6);
  smoke.position.set(0, 0.4, -4);
  ctx.root.add(smoke);
  const [c0, c1, c2, c3] = looks(61, 4);
  const rigs = cast(ctx, [
    { look: c0!, x: -3.5, z: 4.5, face: -0.2, emote: 'wave' },
    { look: c1!, x: -1, z: 5.2 },
    { look: c2!, x: 1.5, z: 5, face: 0.15 },
    { look: c3!, x: 3.8, z: 4.2, face: -0.3 },
  ]);
  const dur = 24;
  let cheered = false;
  return mkScene(ctx, {
    duration: dur, bag, rigs,
    shots: [
      shot(0, 6, [-8, 2.4, 8], [0, 2, -4], [-3, 1.5, 2], [0, 1.5, -4]),
      still(6, 12, [3.2, 1.1, 3.5], [0, 3.2, -4], 38),
      shot(12, 24, [-6, 2.5, 9], [-2, 2, 7], [0, 7, -4], [0, 14, -4]),
    ],
    begin() {
      ctx.say(rigs[1]!, ctx.phrase.latin);
    },
    tick(t, dt) {
      // Liftoff at t = 9: flame on, the rocket climbs, smoke spreads low.
      const flying = t > 9;
      if (flying) {
        rocket.group.position.y = 0.5 + (t - 9) * 1.8;
        smokeMat.opacity = Math.min(0.3, (t - 9) * 0.12);
        smoke.scale.set(1.0 + (t - 9) * 0.15, 0.28 + (t - 9) * 0.05, 1.0 + (t - 9) * 0.15);
      }
      rocket.update(t, dt, flying);
      if (t > 9.5 && !cheered) {
        cheered = true;
        for (const r of rigs) r.playEmote('cheer');
        try { ctx.sound('win'); } catch { /* decorative */ }
      }
      // The crowd tracks the rocket upward.
      for (const r of rigs) r.root.rotation.x = flying ? -0.25 : 0;
    },
  });
}

// ---------- today: the reef garden ----------

export function reefGarden(ctx: SceneCtx) {
  const bag: Baggage = { disposables: [] };
  groundDisc(ctx, '#d9b878');
  const water = trackMesh(bag, creek(bag, 22, 12));
  water.position.set(0, 0.03, -5);
  ctx.root.add(water);
  const frames = [coralFrame(bag), coralFrame(bag), coralFrame(bag)];
  frames.forEach((f, i) => {
    f.position.set(-5 + i * 5, 0.05, -6 + (i % 2) * 2.5);
    f.rotation.y = i * 0.7;
    ctx.root.add(f);
  });
  const fish = makeFishSchool(bag, 7);
  fish.group.position.set(2, 0.55, -6);
  fish.group.scale.setScalar(2);
  ctx.root.add(fish.group);
  const turtle = makeTurtle(bag);
  turtle.group.scale.setScalar(1.25);
  turtle.group.position.set(-6, 0.45, -4);
  turtle.group.rotation.y = Math.PI / 2;
  ctx.root.add(turtle.group);
  const [w0, w1, w2] = looks(71, 3);
  const rigs = cast(ctx, [
    { look: w0!, x: -4.5, z: -3.5, face: Math.PI, emote: 'sit' },
    { look: w1!, x: 2.5, z: -2, face: Math.PI },
    { look: w2!, x: 5.5, z: 2.5, face: -0.5, emote: 'wave' },
  ]);
  const dur = 20;
  return mkScene(ctx, {
    duration: dur, bag, rigs,
    shots: [
      still(0, 6, [4, 1.2, 4], [-2, 0.6, -5], 40),
      shot(6, 13, [-6, 1.6, 3], [0, 1.2, -3.5], [5, 1.2, -1], [-3, 0.5, -6]),
      shot(13, 20, [0, 6, 7], [0, 0.3, -5], [-4, 1, 2], [0, 0.5, -4]),
    ],
    begin() {
      ctx.say(rigs[2]!, ctx.phrase.local);
    },
    tick(t, dt) {
      fish.update(t);
      turtle.update(t);
      // The turtle glides across the reef and the planter waves it through.
      turtle.group.position.x = -6 + (t * 0.7) % 13;
      if (t > 10 && t < 11) rigs[1]!.playEmote('cheer');
    },
  });
}

// ---------- world: the kindness convoy ----------

export function kindnessConvoy(ctx: SceneCtx) {
  const bag: Baggage = { disposables: [] };
  groundDisc(ctx);
  const { group: truckG } = truck(bag);
  truckG.position.set(2.5, 0, -2.5);
  truckG.rotation.y = Math.PI / 2 + 0.15;
  ctx.root.add(truckG);
  // Crate pile waiting to be loaded.
  const pile = new Batch();
  const cols = ['#c8a05e', '#b44a3a', '#7aa853'];
  for (let i = 0; i < 5; i++) {
    pile.add(new THREE.BoxGeometry(0.7, 0.55, 0.7), cols[i % 3]!,
      M4(-4.5 + (i % 2) * 0.8, 0.28 + Math.floor(i / 4) * 0.55, 1.5 + Math.floor((i % 4) / 2) * 0.8, i * 0.3));
  }
  ctx.root.add(trackMesh(bag, pile.build()));
  const [v0, v1, v2, v3] = looks(81, 4);
  const wA = new Walker(ctx, v0!, [[-4, 1], [1.2, 0.5], [1.2, -0.5], [-4, 0]], 1.4);
  const wB = new Walker(ctx, v1!, [[1.2, -0.5], [-4, 0], [-4, 1], [1.2, 0.5]], 1.4);
  const rigs = cast(ctx, [
    { look: v2!, x: -1.5, z: 4.5, emote: 'wave' },
    { look: v3!, x: 4.5, z: 3.5, face: -0.4 },
  ]);
  const dur = 20;
  let waved = false;
  return mkScene(ctx, {
    duration: dur, bag, rigs,
    shots: [
      shot(0, 7, [-8, 2, 7], [-2, 1, 0], [6, 1.6, 4], [0, 1, -1]),
      still(7, 12, [7.5, 2.6, 5.5], [0, 1, -1], 50),
      shot(12, 20, [-6, 3, 9], [0, 1, -1], [6, 1.4, 6], [2, 1, -2]),
    ],
    begin() {
      ctx.say(rigs[0]!, ctx.phrase.latin);
      try { ctx.sound('join'); } catch { /* decorative */ }
    },
    tick(t, dt) {
      wA.update(dt);
      wB.update(dt);
      // The loaded truck rocks forward to leave; everyone waves it off.
      if (t > 14) {
        truckG.position.z = -2.5 - (t - 14) * 0.35;
        truckG.position.y = Math.abs(Math.sin(t * 6)) * 0.03;
        if (!waved) {
          waved = true;
          for (const r of rigs) r.playEmote('cheer');
          try { ctx.sound('win'); } catch { /* decorative */ }
        }
      }
    },
  });
}

// ---------- beliefs: one garden ----------

export function oneGarden(ctx: SceneCtx) {
  const bag: Baggage = { disposables: [] };
  groundDisc(ctx, '#d3b578');
  const pavs = [pavilion(bag, 0, '#2e5a6a'), pavilion(bag, 1, '#7aa853'), pavilion(bag, 2, '#c8443a')];
  pavs.forEach((p, i) => {
    const a = (-0.6 + i * 0.6) * Math.PI;
    p.scale.setScalar(0.8);
    p.position.set(Math.sin(a) * 7, 0, -4 - Math.cos(a) * 1.2);
    ctx.root.add(p);
  });
  const tea = gahwaSet(bag);
  tea.position.set(0, 0, 1.5);
  ctx.root.add(tea);
  const ring = majlis(bag, 4);
  ring.position.set(0, 0, 1.5);
  ring.scale.setScalar(1.25);
  ctx.root.add(ring);
  const [e0, e1, e2, e3] = looks(91, 4);
  const rigs = cast(ctx, [
    { look: e0!, x: -1.6, z: 3.2, face: Math.PI + 0.3, emote: 'sit' },
    { look: e1!, x: 1.6, z: 3.2, face: Math.PI - 0.3, emote: 'sit' },
    { look: e2!, x: -2.2, z: 0.2, face: 0.6, emote: 'wave' },
    { look: e3!, x: 2.2, z: 0.2, face: -0.6 },
  ]);
  const dur = 20;
  let toasted = false;
  return mkScene(ctx, {
    duration: dur, bag, rigs,
    shots: [
      shot(0, 7, [-9, 3, 9], [0, 1, -2], [0, 1.2, -2], [0, 1.2, -2]),
      still(7, 13, [0, 1.6, 6.5], [0, 0.8, 1]),
      shot(13, 20, [6, 4.5, 8], [0, 1, -2], [-6, 2, 7], [0, 1, 0]),
    ],
    begin() {
      ctx.say(rigs[2]!, ctx.phrase.local);
    },
    tick(t) {
      // Late in the scene the two hosts raise their cups together.
      if (t > 12 && !toasted) {
        toasted = true;
        rigs[2]!.playEmote('cheer');
        rigs[3]!.playEmote('cheer');
        try { ctx.sound('join'); } catch { /* decorative */ }
      }
    },
  });
}

// ---------- hospitality: gahwa and the caravan ----------

export function gahwaCaravan(ctx: SceneCtx) {
  const bag: Baggage = { disposables: [] };
  groundDisc(ctx);
  const set = gahwaSet(bag);
  set.position.set(-1, 0, 1);
  ctx.root.add(set);
  const ring = majlis(bag, 3);
  ring.position.set(-1, 0, 1);
  ctx.root.add(ring);
  const camels = [makeCamel(bag, false), makeCamel(bag, true), makeCamel(bag, false)];
  camels.forEach((c, i) => {
    c.group.position.set(-10 + i * 2.6, 0, -5.5 - (i % 2));
    c.group.rotation.y = Math.PI / 2;
    if (i === 1) c.group.scale.setScalar(0.92);
    ctx.root.add(c.group);
  });
  const [h0, g0, g1] = looks(101, 3);
  const rigs = cast(ctx, [
    { look: h0!, x: -1, z: 2.8, face: Math.PI, emote: 'wave' },
    { look: g0!, x: -2.8, z: 0.2, face: 0.5, emote: 'sit' },
    { look: g1!, x: 0.8, z: 0.2, face: -0.5, emote: 'sit' },
  ]);
  const dur = 22;
  let welcomed = false;
  return mkScene(ctx, {
    duration: dur, bag, rigs,
    shots: [
      shot(0, 6, [-4, 1.6, 4.5], [-1, 0.7, 1], [-2.5, 1, 3], [-1, 0.8, 0]),
      shot(6, 14, [-8, 2, 6], [-4, 1.5, -5], [7, 1.6, 3], [3, 1.5, -5]),
      shot(14, 22, [-6, 5, 9], [-1, 0.8, -1], [2, 1.4, 5], [-1, 1, 0]),
    ],
    begin() {
      ctx.say(rigs[0]!, ctx.phrase.local);
    },
    tick(t, dt) {
      // The caravan crosses behind the majlis, bells rocking with the gait.
      camels.forEach((c, i) => {
        c.group.position.x = -10 + i * 2.6 + (t * 1.1) % 24;
        if (c.group.position.x > 13) c.group.position.x -= 24;
        c.update(t + i, dt);
      });
      if (t > 15 && !welcomed) {
        welcomed = true;
        rigs[1]!.playEmote('cheer');
        rigs[2]!.playEmote('wave');
        try { ctx.sound('win'); } catch { /* decorative */ }
      }
    },
  });
}

export const scenes2: Record<string, SceneBuilder[]> = {
  history: [towersMemory],
  genius: [hopeRises],
  today: [reefGarden],
  world: [kindnessConvoy],
  beliefs: [oneGarden],
  hospitality: [gahwaCaravan],
};
