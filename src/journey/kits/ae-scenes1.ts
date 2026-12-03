// UAE scenes, part 1: welcome (harbour + oryx), languages, diversity,
// traditions (falcon + drums), food. Scene-local coords: clearing centre at
// the origin, road along X at z ~= +radius, villagers face +Z (the road).
import * as THREE from 'three';
import type { Look } from '../../shared/protocol.ts';
import type { SceneBuilder, SceneCtx } from '../kit-types.ts';
import { Batch, Fireworks, M4, Walker, cast, groundDisc, mkScene, shot, still, track, trackMesh, type Baggage } from './ae-helpers.ts';
import { makeAbra, makeDhow, makeFalcon, makeOryx } from './ae-animals.ts';
import { creek, drum, feast, lanternString, pavilion, stall } from './ae-props.ts';

const SKINS = ['#f3e6cf', '#d9a878', '#a06a42', '#6a4a30'];
const COATS = ['#fbf4e4', '#c8443a', '#2e5a6a', '#e8a83a', '#7aa853', '#5a8ac4'];
const HATS = ['#fbf4e4', '#c8443a', '#2e2a26', 'none'];
const BASES: Look['base'][] = ['fisher', 'kid', 'grandma', 'sailor'];

function looks(seed: number, n: number): Look[] {
  const out: Look[] = [];
  for (let i = 0; i < n; i++) {
    out.push({
      base: BASES[(seed + i * 3) % BASES.length]!,
      coat: COATS[(seed + i * 2 + 1) % COATS.length]!,
      hat: HATS[(seed + i) % HATS.length]!,
      skin: SKINS[(seed + i) % SKINS.length]!,
    });
  }
  return out;
}

// ---------- welcome 1: dhow harbour at sunrise ----------

export function harbourSunrise(ctx: SceneCtx) {
  const R = ctx.radius;
  const bag: Baggage = { disposables: [] };
  groundDisc(ctx, '#dcc08a');
  const water = trackMesh(bag, creek(bag, 26, 9));
  water.position.set(-2, 0.02, -6);
  ctx.root.add(water);
  const dhow = makeDhow(bag);
  dhow.group.position.set(-6, 0.1, -6);
  dhow.group.rotation.y = 0.5;
  ctx.root.add(dhow.group);
  const abra = makeAbra(bag);
  abra.group.position.set(8, 0.1, -6);
  abra.group.rotation.y = -Math.PI / 2 + 0.2;
  ctx.root.add(abra.group);
  const stallG = stall(bag, '#c8443a', 'spice');
  stallG.position.set(-5.5, 0, 2);
  stallG.rotation.y = 0.6;
  ctx.root.add(stallG);
  const gulls = [makeFalcon(bag, true), makeFalcon(bag, true)];
  gulls.forEach((g2, i) => {
    g2.group.scale.setScalar(0.55);
    g2.group.position.set(-4 + i * 7, 6.5 + i, -8);
    ctx.root.add(g2.group);
  });
  const [l0, l1, l2] = looks(1, 3);
  const rigs = cast(ctx, [
    { look: l0!, x: -2.5, z: 4.5, emote: 'wave' },
    { look: l1!, x: 0.5, z: 5, face: 0.3, emote: 'cheer' },
    { look: l2!, x: 3, z: 4.2, face: -0.3 },
  ]);
  const dur = 18;
  return mkScene(ctx, {
    duration: dur, bag, rigs,
    shots: [
      shot(0, 6, [10, 9, 16], [-2, 2.5, 2], [0, 2, 8], [-1, 1.5, -2]),
      shot(6, 12, [9, 2.2, 4], [-1, 1.3, 0], [3, 2, 3], [1, 1, -4]),
      still(12, 18, [-7, 1.3, 7], [-6, 2.2, -6]),
    ],
    begin() {
      ctx.say(rigs[0]!, ctx.phrase.local);
      try { ctx.sound('join'); } catch { /* decorative */ }
    },
    tick(t, dt) {
      dhow.update(t);
      abra.update(t);
      // The abra putters across the creek, loops back around off-screen.
      abra.group.position.x = -8 + ((t * 0.7 + 5) % 20);
      if (abra.group.position.x > 11) abra.group.position.x -= 22;
      abra.group.rotation.y = Math.PI / 2 + Math.sin(t * 1.1) * 0.06;
      gulls.forEach((g2, i) => {
        g2.update(t + i * 2, dt);
        g2.group.position.x = -4 + i * 7 + Math.sin(t * 0.5 + i * 2) * 3;
        g2.group.rotation.y = Math.cos(t * 0.5 + i * 2) * 0.8;
      });
      if (t > 12 && t < 13) rigs[2]!.playEmote('wave');
    },
  });
}

// ---------- welcome 2: oryx on the dune crest ----------

export function oryxDawn(ctx: SceneCtx) {
  const bag: Baggage = { disposables: [] };
  groundDisc(ctx);
  // A dune crest behind the herd.
  const dune = new Batch();
  const crest = new THREE.SphereGeometry(9, 18, 10);
  crest.scale(1, 0.22, 0.5);
  dune.add(crest, '#dfb96f', M4(-2, -0.4, -9));
  const crest2 = new THREE.SphereGeometry(6, 14, 8);
  crest2.scale(1, 0.25, 0.5);
  dune.add(crest2, '#e8c98a', M4(7, -0.5, -11));
  ctx.root.add(trackMesh(bag, dune.build(bag, false)));
  const herd = [makeOryx(bag), makeOryx(bag), makeOryx(bag), makeOryx(bag)];
  herd.forEach((o, i) => {
    o.group.position.set(-7.5 + i * 3.4, 0, -2.5 + (i % 2) * 1.6);
    o.group.rotation.y = Math.PI / 2 + (i % 2 ? 0.15 : -0.12);
    if (i === 3) o.group.scale.setScalar(0.62); // a calf trots with the herd
    ctx.root.add(o.group);
  });
  const falcon = makeFalcon(bag, true);
  falcon.group.position.set(0, 9, -4);
  ctx.root.add(falcon.group);
  const [l0, l1] = looks(4, 2);
  const rigs = cast(ctx, [
    { look: l0!, x: 4.5, z: 6, face: -0.5, emote: 'wave' },
    { look: l1!, x: 6.2, z: 5.2, face: -0.6 },
  ]);
  const dur = 20;
  return mkScene(ctx, {
    duration: dur, bag, rigs,
    shots: [
      shot(0, 7, [-12, 2.2, 6], [-3, 2.6, 3.5], [-6, 1.4, -3], [0, 1.2, -2]),
      still(7, 13, [1.5, 0.9, 5.5], [-1, 1.6, -2.5], 42),
      shot(13, 20, [8, 7, 10], [-2, 3, 4], [-4, 1.2, 0], [2, 1.2, -2]),
    ],
    begin() {
      ctx.say(rigs[1]!, ctx.phrase.latin);
    },
    tick(t, dt) {
      // The herd crosses the crest left to right, then grazes.
      const walk = THREE.MathUtils.clamp(t / 12, 0, 1);
      herd.forEach((o, i) => {
        if (walk < 1) {
          o.group.position.x = -7.5 + i * 3.4 + walk * 7;
          o.update(t, dt);
        } else {
          o.group.position.y = 0;
          o.group.rotation.x = Math.sin((t - 12) * 0.8 + i) * 0.03;
        }
      });
      falcon.update(t, dt);
      falcon.group.position.x = Math.sin(t * 0.25) * 9;
      falcon.group.position.z = -4 + Math.cos(t * 0.18) * 4;
      falcon.group.rotation.y = Math.cos(t * 0.25) * 1.2;
      if (t > 13 && t < 14) rigs[0]!.playEmote('cheer');
    },
  });
}

// ---------- languages: a market of many voices ----------

export function marketVoices(ctx: SceneCtx) {
  const bag: Baggage = { disposables: [] };
  groundDisc(ctx, '#e0c084');
  const fish = stall(bag, '#2e5a6a', 'fish');
  fish.position.set(-3.2, 0, -1.5);
  fish.rotation.y = 0.25;
  ctx.root.add(fish);
  const bread = stall(bag, '#c8443a', 'bread');
  bread.position.set(3.4, 0, -1.8);
  bread.rotation.y = -0.25;
  ctx.root.add(bread);
  const [s0, s1, s2, s3] = looks(7, 4);
  const seller = cast(ctx, [{ look: s0!, x: -3.2, z: -3.2, face: 0, emote: 'wave' }]);
  // The buyer stands clear of the stall so the side camera sees the exchange.
  const buyer = cast(ctx, [{ look: s1!, x: -1.2, z: 0.8, face: -2.68 }]);
  // The kids run their errands behind the stalls, clear of every camera.
  const kidA = new Walker(ctx, s2!, [[-5, -4.5], [5, -4.5], [5, -6.5], [-5, -6.5]], 1.5);
  const kidB = new Walker(ctx, s3!, [[5, -4.2], [-5, -4.2], [-5, -6.2], [5, -6.2]], 1.3);
  const rigs = [...seller, ...buyer];
  const greeted = new Set<number>();
  const dur = 18;
  return mkScene(ctx, {
    duration: dur, bag, rigs,
    shots: [
      shot(0, 6, [-8, 3.2, 10], [0, 1.2, 0], [-5.5, 2, 3.5], [-2, 1.2, -1]),
      shot(6, 12, [6.5, 2.2, 4.5], [6, 2, 0.5], [-2.5, 1.4, -1], [-3, 1.3, -1.2]),
      still(12, 18, [0, 2.6, 11], [0, 1, -1]),
    ],
    begin() {
      ctx.say(buyer[0]!, ctx.phrase.local);
      try { ctx.sound('join'); } catch { /* decorative */ }
    },
    tick(t, dt) {
      // Greetings ripple through the market: seller, buyer, then the kids.
      const fire = (at: number, i: number, e: 'wave' | 'cheer' | 'namaste') => {
        if (t > at && !greeted.has(i)) { greeted.add(i); rigs[i % rigs.length]!.playEmote(e); }
      };
      fire(3, 0, 'wave');
      fire(7, 1, 'namaste');
      kidA.update(dt);
      kidB.update(dt);
      if (t > 11 && !greeted.has(9)) {
        greeted.add(9);
        kidA.rig.playEmote('cheer');
        kidB.rig.playEmote('cheer');
      }
    },
  });
}

// ---------- diversity: Global Village night ----------

export function globalVillage(ctx: SceneCtx) {
  const bag: Baggage = { disposables: [] };
  groundDisc(ctx, '#c9a05e');
  const pavs = [pavilion(bag, 0, '#c8443a'), pavilion(bag, 1, '#2e5a6a'), pavilion(bag, 2, '#7aa853')];
  pavs.forEach((p, i) => {
    const a = (-0.5 + i * 0.5) * Math.PI;
    p.position.set(Math.sin(a) * 6.5, 0, -3.5 - Math.cos(a) * 1.5);
    ctx.root.add(p);
  });
  const lamps = lanternString(bag, 12);
  lamps.position.set(0, 0, 1.5);
  lamps.rotation.y = 0.2;
  ctx.root.add(lamps);
  const [l0, l1, l2] = looks(11, 3);
  const rigs = cast(ctx, [
    { look: l0!, x: -2, z: 4.5, emote: 'wave' },
    { look: l1!, x: 1.5, z: 5, face: 0.2 },
    { look: l2!, x: 4, z: 3.5, face: -0.4 },
  ]);
  const fw = new Fireworks(150);
  fw.points.position.set(0, 0, 0);
  ctx.root.add(fw.points);
  track(bag, fw);
  let cheered = false;
  const dur = 22;
  return mkScene(ctx, {
    duration: dur, bag, rigs,
    shots: [
      shot(0, 7, [-10, 8, 14], [0, 2.5, 5], [0, 1.5, -3], [0, 1.5, -3]),
      shot(7, 14, [6, 1.8, 6], [-2, 1.4, -2], [2, 1.4, 2], [-4, 1.5, -3]),
      still(14, 22, [-6, 2.6, 9.5], [1, 3.2, -4]),
    ],
    begin() {
      ctx.say(rigs[1]!, ctx.phrase.local);
    },
    tick(t, dt) {
      // Families drift between pavilions; fireworks bloom over the finale.
      rigs[0]!.root.position.x = -2 + Math.sin(t * 0.4) * 1.6;
      rigs[2]!.root.position.x = 4 - Math.sin(t * 0.33 + 1) * 1.8;
      rigs[0]!.root.rotation.y = Math.cos(t * 0.4) * 0.7;
      rigs[2]!.root.rotation.y = -Math.cos(t * 0.33 + 1) * 0.7 - 0.4;
      if (t > 13) {
        fw.update(dt, Math.floor(t / 2.6));
        if (!cheered) {
          cheered = true;
          for (const r of rigs) r.playEmote('cheer');
          try { ctx.sound('win'); } catch { /* decorative */ }
        }
      }
    },
  });
}

// ---------- traditions 1: the falconer ----------

export function falconer(ctx: SceneCtx) {
  const bag: Baggage = { disposables: [] };
  groundDisc(ctx);
  // Perch stand for the resting bird.
  const perch = new Batch();
  perch.add(new THREE.CylinderGeometry(0.12, 0.12, 0.5, 8), '#8a6a45', M4(-3.5, 0.25, -1));
  perch.add(new THREE.CylinderGeometry(0.07, 0.09, 1.4, 7), '#6b4a30', M4(-3.5, 1.1, -1));
  perch.add(new THREE.BoxGeometry(0.7, 0.08, 0.2), '#6b4a30', M4(-3.5, 1.82, -1));
  ctx.root.add(perch.build(bag));
  const [f0, k0, k1] = looks(21, 3);
  const rigs = cast(ctx, [
    { look: f0!, x: 0, z: 1.2, face: 0.2, emote: 'wave' },
    { look: k0!, x: -3.4, z: 3.0, face: 0.5 },
    { look: k1!, x: 3.4, z: 3.0, face: -0.5 },
  ]);
  // The hooded bird waits on its own block beside the falconer.
  const block = new Batch();
  block.add(new THREE.CylinderGeometry(0.12, 0.12, 0.5, 8), '#8a6a45', M4(1.3, 0.25, 2.4));
  block.add(new THREE.CylinderGeometry(0.07, 0.09, 1.3, 7), '#6b4a30', M4(1.3, 1.1, 2.4));
  block.add(new THREE.BoxGeometry(0.6, 0.08, 0.2), '#6b4a30', M4(1.3, 1.78, 2.4));
  ctx.root.add(trackMesh(bag, block.build(bag)));
  const gloveBird = makeFalcon(bag, false);
  gloveBird.group.position.set(1.3, 1.86, 2.4);
  gloveBird.group.rotation.y = -0.4;
  ctx.root.add(gloveBird.group);
  const soarer = makeFalcon(bag, true);
  soarer.group.position.set(-6, 8, -6);
  ctx.root.add(soarer.group);
  const dur = 20;
  let landed = false;
  return mkScene(ctx, {
    duration: dur, bag, rigs,
    shots: [
      still(0, 6, [3.5, 1.8, 6], [0, 1.4, 1]),
      shot(6, 13, [4, 2.6, 7], [2, 2, 3.5], [-1, 2.2, 0], [-2.5, 1.8, -0.8]),
      shot(13, 20, [-5, 2.4, 6], [-1, 1.7, 2.5], [-1, 1.5, 3], [-2.5, 1.6, -0.5]),
    ],
    begin() {
      ctx.say(rigs[0]!, ctx.phrase.latin);
    },
    tick(t, dt) {
      gloveBird.group.rotation.y = Math.sin(t * 0.7) * 0.3;
      soarer.update(t, dt);
      // The wild falcon circles above the clearing, then lands on the perch.
      if (t < 13) {
        soarer.group.position.set(
          -2 + Math.cos(t * 0.55) * 4.5, 7.6 - t * 0.18, -2 + Math.sin(t * 0.55) * 3.5);
        soarer.group.rotation.y = -t * 0.55;
      } else {
        const k = THREE.MathUtils.clamp((t - 13) / 3, 0, 1);
        soarer.group.position.set(
          THREE.MathUtils.lerp(soarer.group.position.x, -3.5, k * 0.2),
          THREE.MathUtils.lerp(soarer.group.position.y, 2.1, k * 0.2),
          THREE.MathUtils.lerp(soarer.group.position.z, -1, k * 0.2),
        );
        if (k >= 1 && !landed) {
          landed = true;
          soarer.settle?.();
          rigs[1]!.playEmote('cheer');
          rigs[2]!.playEmote('cheer');
          try { ctx.sound('win'); } catch { /* decorative */ }
        }
      }
    },
  });
}

// ---------- traditions 2: Al Ayala drum lines ----------

export function ayalaDrums(ctx: SceneCtx) {
  const bag: Baggage = { disposables: [] };
  groundDisc(ctx, '#d8b878');
  // Drums stand in front of their drummers so the camera sees both.
  const dA = drum(bag);
  dA.position.set(-1.4, 0, 4.4);
  ctx.root.add(dA);
  const dB = drum(bag);
  dB.position.set(1.4, 0, 4.4);
  ctx.root.add(dB);
  const [m0, m1, m2, m3] = looks(31, 4);
  const rigs = cast(ctx, [
    { look: m0!, x: -1.4, z: 3.0, emote: 'dance' },
    { look: m1!, x: 1.4, z: 3.0, emote: 'dance' },
    { look: m2!, x: -2.6, z: -1.5 },
    { look: m3!, x: 2.6, z: -1.5 },
  ]);
  const dur = 20;
  return mkScene(ctx, {
    duration: dur, bag, rigs,
    shots: [
      shot(0, 7, [-8, 2.2, 5], [0, 1.2, 0], [6, 1.6, 4], [-4, 1.3, -1]),
      still(7, 13, [0, 2.2, 9.5], [0, 1.2, -1]),
      shot(13, 20, [-4, 6, 9], [0, 0.8, -1], [4, 1.5, 6], [0, 1.2, 0]),
    ],
    begin() {
      ctx.say(rigs[2]!, ctx.phrase.local);
      try { ctx.sound('join'); } catch { /* decorative */ }
    },
    tick(t) {
      // Two facing lines sway and clap; drummers bounce with the beat.
      const beat = Math.sin(t * 5.2);
      for (let i = 0; i < rigs.length; i++) {
        const r = rigs[i]!;
        r.root.rotation.z = Math.sin(t * 2.6 + i * 1.7) * 0.12;
        r.root.position.y = ctx.heightAt(r.root.position.x, r.root.position.z) + Math.max(0, beat) * 0.05 * (i < 2 ? 2 : 1);
      }
      dA.position.y = Math.max(0, Math.sin(t * 5.2)) * 0.03;
      dB.position.y = Math.max(0, Math.sin(t * 5.2 + Math.PI)) * 0.03;
    },
  });
}

// ---------- food: the Friday feast ----------

export function fridayFeast(ctx: SceneCtx) {
  const bag: Baggage = { disposables: [] };
  groundDisc(ctx, '#ddb877');
  const table = feast(bag);
  ctx.root.add(table);
  const stand = stall(bag, '#7aa853', 'dates');
  stand.position.set(5.5, 0, -2);
  stand.rotation.y = -0.6;
  ctx.root.add(stand);
  const [g0, p0, p1, p2] = looks(41, 4);
  const rigs = cast(ctx, [
    { look: g0!, x: -1.2, z: 2.6, face: Math.PI, emote: 'wave' },
    { look: p0!, x: -3.2, z: -2.2, face: 0.4, emote: 'sit' },
    { look: p1!, x: 0.6, z: -2.4, face: -0.2, emote: 'sit' },
    { look: p2!, x: 2.8, z: 1.8, face: -0.7, emote: 'sit' },
  ]);
  // Steam over the wedding pot: a soft rising puff, one additive sprite.
  const steamTex = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g2 = c.getContext('2d')!;
    const gr = g2.createRadialGradient(32, 32, 2, 32, 32, 30);
    gr.addColorStop(0, 'rgba(255,252,244,0.85)');
    gr.addColorStop(1, 'rgba(255,252,244,0)');
    g2.fillStyle = gr;
    g2.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  })();
  track(bag, steamTex);
  const steamMat = track(bag, new THREE.SpriteMaterial({ map: steamTex, transparent: true, opacity: 0.55, depthWrite: false }));
  const steam = new THREE.Sprite(steamMat);
  steam.position.set(-1.2, 1.6, 0);
  steam.scale.set(1.2, 1.6, 1);
  ctx.root.add(steam);
  const dur = 20;
  let served = false;
  return mkScene(ctx, {
    duration: dur, bag, rigs,
    shots: [
      shot(0, 7, [-6, 7, 9], [0, 0.5, 0], [-2, 1, 3], [0, 0.8, -1]),
      shot(7, 13, [-7, 4, 7], [-1, 0.7, 0], [-1, 3, 5.5], [-1, 0.8, -1]),
      still(13, 20, [4.5, 1.4, 5], [-1, 1, 0]),
    ],
    begin() {
      ctx.say(rigs[0]!, ctx.phrase.local);
    },
    tick(t) {
      steam.position.y = 1.6 + (t % 2.4) * 0.55;
      const k = (t % 2.4) / 2.4;
      steamMat.opacity = 0.55 * (1 - k);
      steam.scale.set(1.2 + k * 0.9, 1.6 + k * 0.6, 1);
      if (t > 9 && !served) {
        served = true;
        rigs[1]!.playEmote('cheer');
        rigs[2]!.playEmote('cheer');
        rigs[3]!.playEmote('wave');
        try { ctx.sound('win'); } catch { /* decorative */ }
      }
    },
  });
}

export const scenes1: Record<string, SceneBuilder[]> = {
  welcome: [harbourSunrise, oryxDawn],
  languages: [marketVoices],
  diversity: [globalVillage],
  traditions: [falconer, ayalaDrums],
  food: [fridayFeast],
};
