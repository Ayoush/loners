// GB (England) country kit: a clifftop sea path through green fields,
// stone villages and market town. Land dresses a 200 m road stretch;
// scenes illustrate every chapter of the country film; the border posts
// a friendly checkpoint with the passport stamp moment.
import * as THREE from 'three';
import type { CountryKit, SceneCtx } from '../kit-types.ts';
import { makeSheep } from './gb-animals.ts';
import type { Animal } from './gb-animals.ts';
import { booth, dryStoneWall, passport, phoneBox, stampProp } from './gb-props.ts';
import {
  Static, clay, glide, idleAll, lineUp, makeScene, orbit, pushIn, rack,
  runCues, Cue,
} from './gb-shared.ts';
import {
  diversityCarnival, languagesHellos, traditionsBonfire, traditionsMorris,
  welcomePier, welcomeSheep,
} from './gb-scenes-a.ts';
import { foodChippy, geniusLoco, historyStones } from './gb-scenes-b.ts';
import { beliefsParkrun, hospitalityTea, todaySwans, worldLifeboat } from './gb-scenes-c.ts';

/** Dress a 200 m road stretch: hedgerows, oaks, bluebells, walls. */
function flora(
  root: THREE.Group, x0: number, x1: number,
  rng: () => number, heightAt: (x: number, z: number) => number,
): void {
  const green = new Static(); // trunks, walls, earth
  const leaf = new Static(); // canopies, hedges
  const flower = new Static(); // bluebells, hawthorn blossom
  const putOak = (x: number, z: number) => {
    const y = heightAt(x, z);
    const s = 0.8 + rng() * 0.9;
    green.put(new THREE.CylinderGeometry(1, 1, 1, 7), '#6b4a30',
      new THREE.Matrix4().compose(
        new THREE.Vector3(x, y + 1.1 * s, z),
        new THREE.Quaternion(), new THREE.Vector3(0.22 * s, 2.2 * s, 0.22 * s)));
    const blobs = 2 + Math.floor(rng() * 2);
    for (let i = 0; i < blobs; i++) {
      leaf.ball(i % 2 ? '#4d8a3f' : '#2f6b33',
        [x + (rng() - 0.5) * 1.6 * s, y + (2.4 + rng() * 1.2) * s, z + (rng() - 0.5) * 1.6 * s],
        [1.3 * s, 1.0 * s, 1.3 * s], 1);
    }
    // Bluebell ring under the canopy in May.
    for (let i = 0; i < 6; i++) {
      const a = rng() * Math.PI * 2, r = (1.2 + rng() * 1.4) * s;
      flower.ball(rng() < 0.7 ? '#6a7ac8' : '#fbf4e4',
        [x + Math.cos(a) * r, y + 0.12, z + Math.sin(a) * r], [0.09, 0.12, 0.09], 0);
    }
  };
  for (let x = x0; x <= x1; x += 7 + rng() * 6) {
    for (const side of [-1, 1]) {
      if (rng() < 0.75) {
        const z = side * (9 + rng() * 38);
        putOak(x + (rng() - 0.5) * 5, z);
      }
      // Hedgerow stitching along the road.
      if (rng() < 0.8) {
        const z = side * (4.6 + rng() * 1.2);
        leaf.ball(rng() < 0.5 ? '#2f6b33' : '#4d8a3f',
          [x, heightAt(x, z) + 0.5, z], [0.9, 0.7, 0.9], 1);
      }
      // Grass tufts and the odd wall stump.
      if (rng() < 0.4) {
        const z = side * (5.5 + rng() * 20);
        leaf.ball('#69a84f', [x + 2, heightAt(x + 2, z) + 0.15, z], [0.3, 0.25, 0.3], 0);
      }
    }
  }
  // Short dry-stone runs breaking up the hedges.
  for (let x = x0 + 20; x < x1; x += 55) {
    const side = rng() < 0.5 ? -1 : 1;
    const z = side * 5.2;
    const y = heightAt(x, z);
    for (let i = 0; i < 8; i++) {
      green.ball(i % 2 ? '#9a9a90' : '#8a8a80',
        [x + i * 0.55, y + 0.25 + (i % 2) * 0.35, z], [0.3, 0.28, 0.26], 0);
    }
  }
  // A red phone box where the lane meets the village end.
  const box = phoneBox();
  const bx = x1 - 8;
  box.position.set(bx, heightAt(bx, 5.5), 5.5);
  root.add(box);
  green.build(root);
  leaf.build(root);
  flower.build(root);
}

/** Far silhouettes: white cliffs and sea one way, soft downs the other. */
function horizon(root: THREE.Group): void {
  const g = new THREE.Group();
  const pale = new Static(); // chalk + distant town
  const sea = new Static();
  // Downs ridge rolling away behind.
  for (let i = 0; i < 9; i++) {
    const x = -160 + i * 40;
    pale.ball(i % 2 ? '#a8bf8e' : '#93ad7e', [x, -6, -130 - (i % 3) * 12], [42, 14, 18], 1);
  }
  // White cliff band with a sea strip beyond, to the west.
  pale.ball('#efe9d6', [-150, -2, -40], [30, 16, 90], 1);
  sea.ball('#7fb8c8', [-185, -4, -40], [22, 3, 100], 1);
  // Tiny lighthouse on the cliff end + a far market-town cluster.
  pale.box('#fbf4e4', [-148, 12, 20], [3, 9, 3]);
  pale.box('#c8102e', [-148, 17.5, 20], [3.4, 1.6, 3.4]);
  for (let i = 0; i < 5; i++) {
    pale.box(i % 2 ? '#c8b89a' : '#d9c9a8', [120 + i * 9, 1, -120], [6, 3 + (i % 3), 6]);
  }
  pale.box('#5a6a52', [138, 6, -120], [10, 3, 8]); // church roof hint
  pale.build(g);
  sea.build(g);
  root.add(g);
}

/** The border: booth, friendly officer, passport stamp close-up. */
function borderBuilder(ctx: SceneCtx) {
  return makeScene(ctx, 14, [
    pushIn(0, 4.5, [0, 1.2, -2], 10, 6, 1.6),
    rack(4.5, 9, [0.5, 2.3, 1.4], [0, 1.0, -1.2]), // the stamp lands: tight lens
    orbit(9, 14, [0, 1.2, -1], 7, 0.9, 1.9, 2.0),
  ], () => {
    const { group: hut, arm } = booth();
    hut.position.set(-3.2, ctx.heightAt(-3.2, -5), -5);
    hut.rotation.y = 0.35;
    ctx.root.add(hut);
    const officer = ctx.makeCharacter({ base: 'fisher', coat: '#012169', hat: '#fbf4e4', skin: '#8a5a3a' });
    officer.root.position.set(2.4, ctx.heightAt(2.4, -3.2), -3.2);
    officer.root.rotation.y = -0.3;
    ctx.root.add(officer.root);
    const sheep: Animal[] = [makeSheep(0.9), makeSheep(0.7)];
    sheep[0].group.position.set(4.5, ctx.heightAt(4.5, -4), -4);
    sheep[1].group.position.set(5.6, ctx.heightAt(5.6, -2.5), -2.5);
    for (const s of sheep) ctx.root.add(s.group);
    const wall = dryStoneWall(6, 0.9);
    wall.position.set(4.8, ctx.heightAt(4.8, -5.5), -5.5);
    ctx.root.add(wall);
    // The passport floats at chest height; the stamp drops onto its page.
    const pass = passport();
    pass.position.set(0, 1.0, -1.2);
    ctx.root.add(pass);
    const { group: stampG, head } = stampProp();
    head.position.set(0, 2.3, -1.2);
    stampG.position.set(0, 0, 0);
    ctx.root.add(stampG);
    // Ink burst ring blooming on the page itself.
    const ink = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.05, 6, 18),
      clay('#c8102e', { transparent: true, opacity: 0 }));
    ink.rotation.x = Math.PI / 2;
    ink.position.set(0, 1.19, -1.2);
    ctx.root.add(ink);
    const cues: Cue[] = [
      { at: 0.5, run: () => { officer.playEmote('wave'); ctx.say(officer, ctx.phrase.local + '! Passport, please!', 3); } },
      { at: 2, run: () => ctx.sound('whoosh') },
      // Highlight: the stamp lands with a thump and an ink burst.
      { at: 6, run: () => {
        (ink.material as THREE.MeshStandardMaterial).opacity = 0.95;
        ink.scale.setScalar(0.4);
        ctx.sound('stamp');
      } },
      { at: 7, run: () => { officer.playEmote('cheer'); ctx.say(officer, 'Welcome in!', 2.5); } },
      { at: 10, run: () => officer.playEmote('wave') },
    ];
    return {
      start() {
        for (const c of cues) c.done = false;
      },
      update(t: number, dt: number) {
        runCues(cues, t);
        // Passport hovers gently, shivering with delight when stamped.
        pass.position.y = 1.0 + Math.sin(t * 1.4) * 0.03
          + (t > 6 ? Math.sin((t - 6) * 20) * 0.02 * Math.exp(-(t - 6)) : 0);
        pass.rotation.y = Math.sin(t * 0.4) * 0.2;
        // The stamp hovers, drops at the highlight, holds, lifts clear.
        const drop = t < 5.3 ? 2.3 - t * 0.04
          : t < 6 ? 2.1 - ((t - 5.3) / 0.7) * 0.93
          : t < 6.6 ? 1.17
          : 1.17 + Math.min(1.1, (t - 6.6) * 1.4);
        head.position.set(0, drop, -1.2);
        // Ink burst blooms and sets.
        const im = ink.material as THREE.MeshStandardMaterial;
        if (t > 6) {
          const k = Math.min(1, (t - 6) / 0.8);
          ink.scale.setScalar(0.4 + k * 0.9);
          im.opacity = 0.95 - k * 0.25;
        }
        // Barrier arm lifts to wave the traveller through.
        arm.rotation.z = t < 9 ? 0 : Math.min(1.2, (t - 9) * 0.8);
        officer.update(0, dt, 0);
        officer.root.rotation.y = -0.3 + Math.sin(t * 0.5) * 0.15;
        for (const s of sheep) s.update(t, dt, false);
        idleAll([], dt);
      },
      dispose() {
        officer.dispose();
      },
    };
  });
}

export const kit: CountryKit = {
  iso: 'GB',
  land: {
    sky: { top: '#7fb2e0', horizon: '#e8e4d2', sun: '#fff2d8', hour: 'morning' },
    ground: ['#5d8a4a', '#79a85a'],
    road: '#8f8a80',
    flora,
    horizon,
  },
  scenes: {
    welcome: [welcomeSheep, welcomePier],
    languages: [languagesHellos],
    diversity: [diversityCarnival],
    traditions: [traditionsMorris, traditionsBonfire],
    food: [foodChippy],
    history: [historyStones],
    genius: [geniusLoco],
    today: [todaySwans],
    world: [worldLifeboat],
    beliefs: [beliefsParkrun],
    hospitality: [hospitalityTea],
  },
  border: borderBuilder,
};
