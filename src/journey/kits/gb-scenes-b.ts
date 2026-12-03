// GB scenes B: food (chippy tea), history (stones at sunrise) and genius
// (the little steam loco). Same shape as scenes A: 6+ figures, three beats.
import * as THREE from 'three';
import type { SceneBuilder } from '../kit-types.ts';
import type { SceneCtx } from '../kit-types.ts';
import { makeGull, makeSheep } from './gb-animals.ts';
import type { Animal } from './gb-animals.ts';
import { cart, dryStoneWall, stoneCircle, teaTable, loco } from './gb-props.ts';
import {
  clay, crane, glide, idleAll, lineUp, makeScene, orbit, pushIn, rack,
  runCues, smooth, tracking, walkTo, faceAll, Cue,
} from './gb-shared.ts';

/** Chippy tea on the harbour wall: cones, scones and one bold gull. */
export const foodChippy: SceneBuilder = (ctx: SceneCtx) =>
  makeScene(ctx, 18, [
    pushIn(0, 6, [0, 1.1, -1], 10, 6, 1.6),
    tracking(6, 12, [0, 1.1, 0], 8, 7, 1.2),
    orbit(12, 18, [0, 1.1, 0], 6, 0.4, 1.4, 1.8),
  ], () => {
    const wall = dryStoneWall(12, 1.2);
    wall.position.set(0, ctx.heightAt(0, -4), -4);
    ctx.root.add(wall);
    const chippy = cart('#012169', '#fbf4e4');
    chippy.position.set(-5, ctx.heightAt(-5, 2), 2);
    chippy.rotation.y = -0.5;
    ctx.root.add(chippy);
    const tea = teaTable();
    tea.position.set(4.5, ctx.heightAt(4.5, 1.5), 1.5);
    ctx.root.add(tea);
    const sitters = lineUp(ctx, 3, { z: -3.1, spread: 6 });
    for (const w of sitters) {
      w.rig.root.position.y = ctx.heightAt(w.rig.root.position.x, -3.1) + 1.05;
      w.rig.playEmote('sit');
      // Paper cone of chips in hand.
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.2, 8), clay('#fbf4e4'));
      cone.position.set(0.3, 0.95, 0.2);
      cone.rotation.x = Math.PI;
      w.rig.root.add(cone);
    }
    const standers = lineUp(ctx, 3, { z: 1.5, spread: 7 });
    const gull = makeGull(1.1);
    ctx.root.add(gull.group);
    const cues: Cue[] = [
      { at: 1, run: () => ctx.say(standers[0].rig, ctx.phrase.local, 2) },
      { at: 3, run: () => { ctx.say(standers[1].rig, 'Jam first!', 1.6); } },
      { at: 5, run: () => { ctx.say(standers[2].rig, 'Cream first!', 1.6); } },
      // Highlight: the gull snatches a chip; everybody laughs.
      { at: 8.5, run: () => {
        for (const w of standers) w.rig.playEmote('cheer');
        sitters[1].rig.playEmote('cheer');
        ctx.sound('win');
      } },
      { at: 14, run: () => { for (const w of [...sitters, ...standers]) w.rig.playEmote('wave'); } },
    ];
    return {
      start() {
        for (const c of cues) c.done = false;
      },
      update(t: number, dt: number) {
        runCues(cues, t);
        // The bold gull circles, then dives past the wall mid-scene.
        const dive = Math.exp(-Math.pow((t - 8.5) * 1.3, 2));
        const a = t * 0.8;
        gull.group.position.set(
          Math.sin(a) * 7 * (1 - dive) + (-1.5) * dive,
          5 - dive * 3.6,
          Math.cos(a) * 5 - 2.5);
        gull.group.rotation.y = a + Math.PI / 2;
        gull.update(t, dt, true);
        idleAll(standers, dt);
        for (const w of sitters) w.rig.update(0, dt, 0);
        faceAll(standers, 0, 6);
      },
      dispose() {
        for (const w of [...sitters, ...standers]) w.rig.dispose();
      },
    };
  });

/** Stones at sunrise: walkers, a grandma's map, light through the lintels. */
export const historyStones: SceneBuilder = (ctx: SceneCtx) =>
  makeScene(ctx, 20, [
    crane(0, 7, [0, 1.5, 0]),
    rack(7, 13, [-3.6, 1.7, 7.4], [0, 2.6, 0]), // framed through the lintel gap
    orbit(13, 20, [0, 1.5, 0], 9, 0.9, 2.0, 2.2),
  ], () => {
    const circle = stoneCircle(5);
    circle.position.set(0, ctx.heightAt(0, -2), -2);
    ctx.root.add(circle);
    // The rising sun: a warm glow sprite that crests between the stones.
    const sunTex = glowTexture();
    const sun = new THREE.Sprite(new THREE.SpriteMaterial({
      map: sunTex, color: '#ffdf9a', transparent: true, depthWrite: false, opacity: 0.95,
    }));
    sun.scale.set(6, 6, 1);
    sun.position.set(0, 1.2, -14);
    ctx.root.add(sun);
    const walkers = lineUp(ctx, 5, { z: 3, spread: 9 });
    const gran = ctx.makeCharacter({ base: 'grandma', coat: '#7a4a8a', hat: 'none', skin: '#f3e6cf' });
    gran.root.position.set(2.5, ctx.heightAt(2.5, 1), 1);
    ctx.root.add(gran.root);
    // Grandma's hand-drawn map.
    const mapPlane = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.35), clay('#fbf4e4', { side: THREE.DoubleSide }));
    mapPlane.position.set(0.3, 1.05, 0.25);
    mapPlane.rotation.x = -0.5;
    gran.root.add(mapPlane);
    const sheep: Animal[] = [makeSheep(0.9), makeSheep(0.75)];
    sheep[0].group.position.set(-6, ctx.heightAt(-6, -6), -6);
    sheep[1].group.position.set(6.5, ctx.heightAt(6.5, 4), 4);
    for (const s of sheep) ctx.root.add(s.group);
    const cues: Cue[] = [
      { at: 1, run: () => ctx.say(gran, 'Lovely day!', 2) },
      { at: 7.5, run: () => { ctx.say(walkers[2].rig, ctx.phrase.local, 2); ctx.sound('win'); } },
      { at: 8, run: () => { for (const w of walkers) w.rig.playEmote('cheer'); gran.playEmote('cheer'); } },
      { at: 16, run: () => { for (const w of walkers) w.rig.playEmote('wave'); } },
    ];
    return {
      start() {
        for (const c of cues) c.done = false;
      },
      update(t: number, dt: number) {
        runCues(cues, t);
        // Beginning: walkers drift in from the path; highlight: sun crests.
        for (let i = 0; i < walkers.length; i++) {
          const w = walkers[i]!;
          const px = -8 + i * 3.4;
          if (t < 7) walkTo(w, dt, px, -0.5 + (i % 2), 0);
          else { idleAll([w], dt); faceAll([w], 0, -14); }
        }
        const k = Math.min(1, Math.max(0, (t - 5) / 6));
        sun.position.y = 1.2 + k * 3.2; // crests through the lintel gap
        (sun.material as THREE.SpriteMaterial).opacity = 0.6 + k * 0.35;
        gran.update(0, dt, 0);
        gran.root.rotation.y = Math.sin(t * 0.4) * 0.4;
        for (const s of sheep) s.update(t, dt, false);
      },
      dispose() {
        for (const w of walkers) w.rig.dispose();
        gran.dispose();
        sunTex.dispose();
        (sun.material as THREE.Material).dispose();
      },
    };
  });

let glowTex: THREE.CanvasTexture | null = null;
function glowTexture(): THREE.CanvasTexture {
  if (glowTex) return glowTex;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g2 = c.getContext('2d')!;
  const grad = g2.createRadialGradient(64, 64, 4, 64, 64, 62);
  grad.addColorStop(0, 'rgba(255,240,210,1)');
  grad.addColorStop(0.35, 'rgba(255,215,150,0.85)');
  grad.addColorStop(1, 'rgba(255,190,120,0)');
  g2.fillStyle = grad;
  g2.fillRect(0, 0, 128, 128);
  glowTex = new THREE.CanvasTexture(c);
  glowTex.colorSpace = THREE.SRGBColorSpace;
  return glowTex;
}

/** The little steam loco puffs across the clearing, kids chasing. */
export const geniusLoco: SceneBuilder = (ctx: SceneCtx) =>
  makeScene(ctx, 18, [
    tracking(0, 7, [-2, 1, 0], 7, 6, 1.3),
    glide(7, 12, [5, 1.1, 6], [0, 1, 0], [-2, 1.4, 7], [-3, 1, -1]),
    pushIn(12, 18, [-4, 1, 0], 8, 4.5, 1.5),
  ], () => {
    const { group: train, wheels, funnel } = loco();
    ctx.root.add(train);
    // Puffs: three steam sprites cycling from the funnel.
    const puffTex = puffTexture();
    const puffs: THREE.Sprite[] = [];
    for (let i = 0; i < 4; i++) {
      const sm = new THREE.SpriteMaterial({ map: puffTex, transparent: true, opacity: 0.7, depthWrite: false });
      const sp = new THREE.Sprite(sm);
      ctx.root.add(sp);
      puffs.push(sp);
    }
    const driver = ctx.makeCharacter({ base: 'sailor', coat: '#012169', hat: '#0b3d91', skin: '#e8c39a' });
    driver.root.position.set(-1.2, 0.95, 0); // on the footplate in the cab
    train.add(driver.root);
    const kids = lineUp(ctx, 5, { z: 3, spread: 8 });
    const cues: Cue[] = [
      { at: 1, run: () => { ctx.say(kids[0].rig, ctx.phrase.local, 2); ctx.sound('join'); } },
      // Highlight: whistle steam + the chase.
      { at: 7, run: () => { for (const k of kids) k.rig.playEmote('cheer'); ctx.sound('win'); } },
      { at: 14, run: () => { driver.playEmote('wave'); for (const k of kids) k.rig.playEmote('wave'); } },
    ];
    return {
      start() {
        for (const c of cues) c.done = false;
      },
      update(t: number, dt: number) {
        runCues(cues, t);
        // Beginning: train rolls in from the left, slows to a stop at the end.
        const x = -9 + 11 * smooth(t / 15);
        train.position.set(x, ctx.heightAt(x, -2), -2);
        for (const w of wheels) w.rotation.z -= dt * (t < 14 ? 6 : 1.5);
        // Kids trot alongside while it moves, then crowd round to wave.
        for (let i = 0; i < kids.length; i++) {
          const k = kids[i]!;
          if (t < 13) {
            // Chase alongside on the far side: runners flank the boiler.
            walkTo(k, dt, x + 0.6 - (i % 4) * 1.4, -3.6 - Math.floor(i / 4) * 1.2);
            k.speed = 2.6;
          } else {
            k.speed = 1.6;
            walkTo(k, dt, x - 1 + (i - 2) * 1.3, 0.5, 0);
          }
        }
        // Steam puffs rise and fade in rotation.
        for (let i = 0; i < puffs.length; i++) {
          const ph = ((t * 0.9 + i / puffs.length) % 1);
          const sp = puffs[i]!;
          sp.position.set(x + 0.65 - ph * 0.8, ctx.heightAt(x, -2) + 1.9 + ph * 1.6, -2 + ph * 0.5);
          const s = 0.4 + ph * 1.1;
          sp.scale.set(s, s, 1);
          (sp.material as THREE.SpriteMaterial).opacity = 0.7 * (1 - ph);
        }
        driver.update(0, dt, 0);
        void funnel;
      },
      dispose() {
        for (const k of kids) k.rig.dispose();
        driver.dispose();
        puffTex.dispose();
        for (const p of puffs) (p.material as THREE.Material).dispose();
      },
    };
  });

let puffTex: THREE.CanvasTexture | null = null;
function puffTexture(): THREE.CanvasTexture {
  if (puffTex) return puffTex;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g2 = c.getContext('2d')!;
  const grad = g2.createRadialGradient(32, 32, 4, 32, 32, 30);
  grad.addColorStop(0, 'rgba(250,250,250,0.9)');
  grad.addColorStop(1, 'rgba(250,250,250,0)');
  g2.fillStyle = grad;
  g2.fillRect(0, 0, 64, 64);
  puffTex = new THREE.CanvasTexture(c);
  puffTex.colorSpace = THREE.SRGBColorSpace;
  return puffTex;
}
