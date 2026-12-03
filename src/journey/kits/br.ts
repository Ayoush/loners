// Brazil country kit: Amazon river-trail to beach-town road dressing, one or
// two movie scenes per film chapter, and the green-and-gold border post.
import * as THREE from 'three';
import type { CountryKit, SceneBuilder, SceneCtx } from '../kit-types.ts';
import { flora, horizon, paint } from './br-flora.ts';
import { Bin, V3, discGround, dress, lookFor, shot, stepRigs, villagers } from './br-stage.ts';
import { makeCafeTray } from './br-crowd.ts';
import { diversityTable, languagesCircle, welcomeBeach, welcomeRiver } from './br-scenes-a.ts';
import { foodFeijoada, foodMarket, historyCoffee, traditionsCapoeira, traditionsSamba } from './br-scenes-b.ts';
import { beliefsLunch, geniusFlight, hospitalityPorch, todayRiverside, worldHarbour } from './br-scenes-c.ts';

function done(bin: Bin, ctx: SceneCtx): void {
  bin.empty();
  ctx.root.clear();
}

// ---------- the border post: green-and-gold booth, friendly officer, stamp ----------

export const brBorder: SceneBuilder = (ctx: SceneCtx) => {
  const bin = new Bin();
  const R = ctx.radius;
  const H = (x: number, z: number): number => ctx.heightAt(x, z);
  discGround(bin, ctx.root, R, '#a6d95a');
  dress(bin, ctx.root, ctx.rng, H, R, 10);

  // booth in flag colours: green walls, yellow roof, blue door
  const boothParts: THREE.BufferGeometry[] = [
    paint(new THREE.BoxGeometry(3, 2.4, 2.4), '#009b3a').translate(3.2, 1.2, -3),
    paint(new THREE.BoxGeometry(3.6, 0.25, 3), '#ffdf00').translate(3.2, 2.55, -3),
    paint(new THREE.BoxGeometry(0.9, 1.7, 0.1), '#002776').translate(3.2, 0.85, -1.79),
    paint(new THREE.CylinderGeometry(0.06, 0.08, 5, 8), '#e8e0cc').translate(-3.4, 2.5, -3),
    paint(new THREE.BoxGeometry(1.5, 0.42, 0.06), '#009b3a').translate(-2.55, 4.5, -3),
    paint(new THREE.BoxGeometry(1.5, 0.42, 0.06), '#ffdf00').translate(-2.55, 4.05, -3),
    paint(new THREE.BoxGeometry(1.5, 0.42, 0.06), '#002776').translate(-2.55, 3.6, -3),
  ];
  const boothGeo = mergeParts(boothParts);
  bin.track(boothGeo);
  const booth = new THREE.Mesh(boothGeo, boothMat());
  booth.castShadow = true;
  booth.receiveShadow = true;
  ctx.root.add(booth);
  // barrier arm lifts as the traveller walks up
  const armGeo = bin.track(new THREE.BoxGeometry(6, 0.16, 0.16));
  const arm = new THREE.Mesh(armGeo, bin.track(new THREE.MeshStandardMaterial({ color: '#fbf4e4', roughness: 0.8 })));
  arm.position.set(-0.5, 1.1, 0.5);
  ctx.root.add(arm);
  const tray = makeCafeTray();
  tray.castShadow = false;
  tray.position.set(2.2, H(2.2, -1.2), -1.2);
  ctx.root.add(tray);
  bin.track(tray.geometry);

  const rng = ctx.rng;
  const rigs = villagers(ctx, bin, [
    { look: { base: 'fisher', coat: '#009b3a', hat: '#ffdf00', skin: '#8a5a3a' }, x: 3.2, z: -1.4, yaw: 0, emote: 'wave' },
    { look: lookFor(1, rng), x: -1.5, z: 3.5, yaw: Math.PI },
    { look: lookFor(6, rng), x: 1.5, z: 4, yaw: Math.PI },
  ]);
  const officer = rigs[0]!;

  // the passport: blue cover + pale pages, flies up and takes the seal
  const passG = new THREE.Group();
  const cover = new THREE.Mesh(bin.track(new THREE.BoxGeometry(0.55, 0.75, 0.08)),
    bin.track(new THREE.MeshStandardMaterial({ color: '#002776', roughness: 0.7 })));
  const pages = new THREE.Mesh(bin.track(new THREE.BoxGeometry(0.48, 0.68, 0.09)),
    bin.track(new THREE.MeshStandardMaterial({ color: '#fbf4e4', roughness: 0.7 })));
  pages.position.z = 0.012;
  const seal = new THREE.Mesh(bin.track(new THREE.CylinderGeometry(0.16, 0.16, 0.03, 20)),
    bin.track(new THREE.MeshStandardMaterial({ color: '#c8443a', roughness: 0.7 })));
  seal.rotation.x = Math.PI / 2;
  seal.position.z = 0.1;
  seal.scale.setScalar(2.4);
  const ink = new THREE.Mesh(bin.track(new THREE.TorusGeometry(0.2, 0.035, 8, 24)),
    bin.track(new THREE.MeshBasicMaterial({ color: '#ffb3a0', transparent: true, opacity: 0 })));
  ink.position.z = 0.12;
  passG.add(cover, pages, seal, ink);
  passG.scale.setScalar(1.5);
  passG.visible = false;
  ctx.root.add(passG);
  const passFrom = V3(-1.5, 1.2, 4.5), passTo = V3(3.2, 2.2, -1.2);
  let stamped = false;

  return {
    duration: 14,
    shots: [
      shot(0, 4, V3(-7, 4.5, 12), V3(-3, 2, 7), V3(2, 1.5, -2), V3(2, 1.5, -2)),
      shot(4, 8, V3(1.0, 2.4, 1.4), V3(2.0, 2.3, 0.2), V3(3.1, 1.9, -1.2), V3(3.0, 1.8, -1.2)),
      shot(8, 14, V3(-5, 3, 10), V3(0, 3.4, 11), V3(1, 1.2, 0), V3(2.5, 1.4, -1)),
    ],
    start() {
      passG.visible = true;
      try { ctx.say(officer, ctx.phrase.local); } catch { /* decorative */ }
    },
    update(t: number, dt: number) {
      stepRigs(rigs, t, dt, 0);
      // barrier rises, passport floats to the officer's hand
      arm.rotation.y = Math.min(1, t / 3) * 1.1;
      const k = THREE.MathUtils.clamp(t / 3.5, 0, 1);
      const e = k * k * (3 - 2 * k);
      passG.position.lerpVectors(passFrom, passTo, e);
      passG.position.y += Math.sin(e * Math.PI) * 0.8;
      passG.rotation.y = -0.65 + e * 0.25;
      // the stamp lands: seal presses down, ink ring bursts, thump
      if (t >= 4 && !stamped) {
        stamped = true;
        try { ctx.sound('stamp'); } catch { /* decorative */ }
        try { officer.playEmote('cheer'); } catch { /* decorative */ }
      }
      if (stamped) {
        const sk = Math.min(1, (t - 4) / 0.25);
        seal.scale.setScalar(2.4 - 1.4 * sk);
        const ik = THREE.MathUtils.clamp((t - 4) / 0.9, 0, 1);
        ink.scale.setScalar(1 + ik * 3.4);
        (ink.material as THREE.MeshBasicMaterial).opacity = 0.9 * (1 - ik);
        if (t > 6 && t < 6.1) {
          for (const r of rigs) { try { r.playEmote('cheer'); } catch { /* decorative */ } }
        }
      }
    },
    dispose() { done(bin, ctx); },
  };
};

import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { paintMat } from './br-flora.ts';
function mergeParts(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const g = mergeGeometries(parts.map((p) => (p.index ? p.toNonIndexed() : p)), false)!;
  parts.forEach((p) => p.dispose());
  return g;
}
function boothMat(): THREE.Material {
  return paintMat('br-booth');
}

export const kit: CountryKit = {
  iso: 'BR',
  land: {
    sky: { top: '#2f7fd4', horizon: '#ffe3b8', sun: '#fff4e0', hour: 'morning' },
    ground: ['#2f7d32', '#eed9a4'],
    road: '#c79a63',
    flora(root, x0, x1, rng, heightAt) {
      flora(root, x0, x1, rng, heightAt);
    },
    horizon(root) {
      horizon(root);
    },
  },
  scenes: {
    welcome: [welcomeBeach, welcomeRiver],
    languages: [languagesCircle],
    diversity: [diversityTable],
    traditions: [traditionsSamba, traditionsCapoeira],
    food: [foodFeijoada, foodMarket],
    history: [historyCoffee],
    genius: [geniusFlight],
    today: [todayRiverside],
    world: [worldHarbour],
    beliefs: [beliefsLunch],
    hospitality: [hospitalityPorch],
  },
  border: brBorder,
};
