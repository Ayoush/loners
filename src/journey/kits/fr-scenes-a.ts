// FR scenes A: welcome (balloon over lavender), languages (market greetings),
// diversity (fest-noz circle + pelota), traditions (music, tour, fireworks).
import * as THREE from 'three';
import type { SceneBuilder, SceneCtx } from '../kit-types.ts';
import {
  G, TAU, clay, glide, makeScene, mat4, merged, still,
  faceAll, lineUp, runCues, type Trash, type Walker,
} from './fr-shared.ts';
import { makeBees, makeSheep, type Beast } from './fr-beasts.ts';
import { makeBalloon, makeBike, makeDrum, makeStall, makeViolin, type Balloon } from './fr-props.ts';
import { makeBunting, makeComicBoard, makeFireworks, type Fireworks } from './fr-sets.ts';

function lavenderBed(y0: number): THREE.Mesh {
  const parts: Array<{ c: number; g: THREE.BufferGeometry; m: THREE.Matrix4 }> = [];
  for (const sz of [1, -1]) {
    for (let i = 0; i < 26; i++) {
      const x = -13 + i * 1.04 + ((i * 37) % 10) / 22;
      const z = sz * (7.5 + ((i * 53) % 30) / 12);
      parts.push({ c: i % 3 ? 0x7a5fc0 : 0x9a7fd4, g: G.cone(), m: mat4(x, y0 + 0.3, z, 0.32, 0.62, 0.32) });
      parts.push({ c: 0x3f7a3a, g: G.cyl(), m: mat4(x, y0 + 0.1, z, 0.05, 0.2, 0.05) });
    }
  }
  return merged('fr-lavbed', parts);
}

function sunflowerPatch(y0: number): THREE.Mesh {
  const parts: Array<{ c: number; g: THREE.BufferGeometry; m: THREE.Matrix4 }> = [];
  for (let i = 0; i < 9; i++) {
    const x = 6.5 + (i % 3) * 1.4, z = -7.5 - Math.floor(i / 3) * 1.4;
    parts.push({ c: 0x3f7a3a, g: G.cyl(), m: mat4(x, y0 + 0.6, z, 0.06, 1.2, 0.06) });
    parts.push({ c: 0xe8a83a, g: G.cyl(), m: mat4(x, y0 + 1.25, z, 0.32, 0.1, 0.32) });
    parts.push({ c: 0x6b4a30, g: G.cyl(), m: mat4(x, y0 + 1.26, z, 0.16, 0.11, 0.16) });
  }
  return merged('fr-sunfl', parts);
}

// ---------- welcome: "France in one breath" — balloon over lavender at sunrise ----------
export const welcome: SceneBuilder = (ctx: SceneCtx) =>
  makeScene(22, [
    still(0, 6, [4.5, 1.7, 9], [-1.5, 1.3, -3]),
    glide(6, 14, [8, 2.1, 9.5], [-6, 5.5, 8], [-1, 1.5, -3], [-1.5, 5, -4]),
    glide(14, 22, [-7, 3, 9], [0, 4, 9], [-1, 5, -4], [-1, 7, -4]),
  ], () => {
    const trash: Trash = [];
    const ws = lineUp(ctx, 7, { z: 3, spread: 11 });
    faceAll(ws, -2, -4);
    const lav = lavenderBed(0);
    const suns = sunflowerPatch(0);
    const bees = makeBees(12, 7);
    bees.pts.position.set(-4, 0, -7);
    const bal: Balloon = makeBalloon(trash);
    bal.g.position.set(-2, 0, -4);
    ctx.root.add(lav, suns, bees.pts, bal.g);
    const cues = [
      { at: 0.6, run: () => { ctx.sound('whoosh'); ctx.say(ws[3]!.rig, ctx.phrase.local, 3); } },
      { at: 6, run: () => { ctx.sound('win'); for (const w of ws) w.rig.playEmote('cheer'); } },
      { at: 7, run: () => { ctx.say(ws[1]!.rig, 'Oh la la !', 2.5); } },
      { at: 16, run: () => { faceAll(ws, 0, 9); for (const w of ws) w.rig.playEmote('wave'); ctx.sound('join'); } },
    ];
    return {
      start: () => undefined,
      update: (t, dt) => {
        runCues(cues, t);
        const k = THREE.MathUtils.smoothstep(t / 22, 0, 1);
        bal.g.position.y = k * 11;
        bal.update(t);
        bees.update(t);
        for (const w of ws) w.rig.update(t, dt, 0);
      },
      dispose: () => {
        for (const w of ws) w.rig.dispose();
        for (const o of trash) o.dispose();
      },
    };
  });

// ---------- languages: market lane of hellos ----------
const HELLOS = ['Bonjour !', 'Salut !', 'Merci !', "S'il vous plaît !", 'Bienvenue !', 'Demat !', 'Adieu !'];
export const languages: SceneBuilder = (ctx: SceneCtx) =>
  makeScene(17, [
    glide(0, 6, [-5, 1.8, 8.5], [0, 1.6, 6], [0, 1.4, 2], [0, 1.4, -1]),
    still(6, 11, [3.4, 1.7, 4.6], [-2.5, 1.1, -1.5]),
    glide(11, 17, [6, 2.4, 5.5], [-6, 2.2, 5.5], [0, 1.4, 0], [0, 1.4, -2]),
  ], () => {
    const trash: Trash = [];
    const s1 = makeStall(0xc8443a); s1.position.set(-3, 0, -1.5); s1.rotation.y = 0.25;
    const s2 = makeStall(0x3a6ea5); s2.position.set(3, 0, -1.5); s2.rotation.y = -0.25;
    const board = makeComicBoard(trash); board.position.set(5.5, 0, 1.5); board.rotation.y = -0.5;
    const bunt = makeBunting([0x0055a4, 0xfbf4e4, 0xef4135]); bunt.position.set(0, 0, -3); bunt.scale.setScalar(0.9);
    ctx.root.add(s1, s2, board, bunt);
    const ws = lineUp(ctx, 7, { z: 2.5, spread: 11 });
    faceAll(ws, 0, 6);
    ws[0]!.rig.root.position.set(-3, 0, -0.2);
    ws[0]!.rig.root.rotation.y = Math.PI;
    ws[6]!.rig.root.position.set(5.5, 0, 0.4);
    ws[6]!.rig.root.rotation.y = -0.5;
    const cues = HELLOS.map((h, i) => ({
      at: 1 + i * 1.6,
      run: () => {
        const w = ws[i % ws.length]!;
        ctx.say(w.rig, h, 1.6);
        ctx.sound('chat');
        w.rig.playEmote(i === 0 ? 'namaste' : 'wave');
      },
    }));
    cues.push({ at: 14, run: () => { for (const w of ws) w.rig.playEmote('cheer'); ctx.sound('join'); } });
    return {
      start: () => undefined,
      update: (t, dt) => {
        runCues(cues, t);
        for (const w of ws) w.rig.update(t, dt, 0);
      },
      dispose: () => {
        for (const w of ws) w.rig.dispose();
        for (const o of trash) o.dispose();
      },
    };
  });

// ---------- diversity: fest-noz circle dance + pelota wall ----------
export const diversity: SceneBuilder = (ctx: SceneCtx) =>
  makeScene(19, [
    glide(0, 7, [-9, 8, 9], [9, 2, 9], [0, 1, 0], [0, 1, 0]),
    glide(7, 13, [5.5, 2.2, 6.5], [-5.5, 2.4, 6.5], [0, 0.8, -1], [0, 0.8, -1]),
    glide(13, 19, [0, 1.6, 9.5], [0, 3, 9.5], [6, 1, -6], [6, 1.5, -6]),
  ], () => {
    const s1 = makeStall(0xe8b53a); s1.position.set(-6, 0, -4); s1.rotation.y = 0.5;
    const s2 = makeStall(0x66b352); s2.position.set(6, 0, -4); s2.rotation.y = -0.5;
    const wall = merged('fr-pelota', [
      { c: 0xd9c9a8, g: G.box(), m: mat4(0, 1.1, 0, 3.6, 2.2, 0.5) },
      { c: 0xb3563a, g: G.box(), m: mat4(0, 2.3, 0, 3.8, 0.25, 0.6) },
    ]);
    wall.position.set(7, 0, -4.5);
    wall.rotation.y = -0.5;
    ctx.root.add(s1, s2, wall);
    const dancers = lineUp(ctx, 7, { z: 0, spread: 4 });
    const angles = dancers.map((_, i) => (i / 7) * TAU);
    const thrower = lineUp(ctx, 1, { z: 0, spread: 0 })[0]!;
    thrower.rig.root.position.set(4.5, 0, -1.5);
    thrower.rig.root.rotation.y = 2.45;
    const pelota = new THREE.Mesh(G.sph(), clay(0xfbf4e4));
    pelota.scale.setScalar(0.16);
    ctx.root.add(pelota);
    const cues = [
      { at: 0.5, run: () => { ctx.sound('start'); ctx.say(dancers[0]!.rig, ctx.phrase.local, 2.5); } },
      { at: 8, run: () => { thrower.rig.playEmote('wave'); ctx.sound('whoosh'); } },
      { at: 15, run: () => { for (const d of dancers) d.rig.playEmote('cheer'); ctx.sound('win'); } },
    ];
    let lastLead = -1;
    return {
      start: () => undefined,
      update: (t, dt) => {
        runCues(cues, t);
        // circle dances around, holding the round
        for (let i = 0; i < dancers.length; i++) {
          const a = angles[i]! + t * 0.35;
          const w = dancers[i]!;
          w.rig.root.position.set(Math.cos(a) * 2.9, 0, -1 + Math.sin(a) * 2.9);
          w.rig.root.rotation.y = Math.atan2(Math.cos(a + 0.2) * 2.9 - w.rig.root.position.x, -1 + Math.sin(a + 0.2) * 2.9 - w.rig.root.position.z);
          w.rig.update(t, dt, t < 15 ? 1.1 : 0);
        }
        // the lead dancer changes every couple of seconds
        if (t > 3 && t < 14) {
          const lead = Math.floor(t / 2) % 7;
          if (lead !== lastLead) { lastLead = lead; dancers[lead]!.rig.playEmote('dance'); }
        }
        // pelota rallies against the wall
        const bt = (t * 1.4) % 2;
        const k = bt < 1 ? bt : 2 - bt;
        pelota.position.set(5.2 + k * 1.4, 0.6 + Math.sin(k * Math.PI) * 1.2, -2 - k * 1.8);
        thrower.rig.update(t, dt, 0);
      },
      dispose: () => {
        for (const d of dancers) d.rig.dispose();
        thrower.rig.dispose();
      },
    };
  });

// ---------- traditions: street music, the Tour whizzes past, sheep, fireworks ----------
export const traditions: SceneBuilder = (ctx: SceneCtx) =>
  makeScene(26, [
    glide(0, 8, [-6, 1.5, 7], [6, 1.5, 7], [0, 1.2, -2], [0, 1.2, -2]),
    glide(8, 15, [9, 1.1, 4], [-9, 1.1, 4], [0, 1, -4], [0, 1, -4]),
    glide(15, 26, [-6, 1.6, 7], [-2, 2.5, 7], [0, 5, -5], [0, 6, -5]),
  ], () => {
    const trash: Trash = [];
    const mus: Walker[] = [];
    for (let i = 0; i < 2; i++) {
      const w = lineUp(ctx, 1, { z: 0, spread: 0 })[0]!;
      w.rig.root.position.set(-2.4 + i * 1.6, 0, -2.5);
      w.rig.root.rotation.y = 0.2;
      const v = makeViolin();
      v.position.set(0.35, 1.15, 0.3);
      w.rig.root.add(v);
      mus.push(w);
    }
    for (let i = 0; i < 2; i++) {
      const w = lineUp(ctx, 1, { z: 0, spread: 0 })[0]!;
      w.rig.root.position.set(2.6 + i * 1.6, 0, -2.8);
      w.rig.root.rotation.y = -0.2;
      const d = makeDrum();
      d.position.set(0, 0, 0.7);
      w.rig.root.add(d);
      mus.push(w);
    }
    faceAll(mus, 0, 8);
    const flock: Beast[] = [];
    for (let i = 0; i < 5; i++) {
      const s = makeSheep(i % 2 ? 0xf3ead8 : 0xe4d6bc);
      s.g.position.set(-14 - (i % 3) * 1.6, 0, -4.5 + Math.floor(i / 3) * 1.8);
      ctx.root.add(s.g);
      flock.push(s);
    }
    const riders: Array<{ w: Walker; bike: THREE.Group }> = [];
    for (let i = 0; i < 2; i++) {
      const w = lineUp(ctx, 1, { z: 0, spread: 0 })[0]!;
      const bike = makeBike();
      bike.position.set(0, 0, 0);
      w.rig.root.add(bike);
      w.rig.root.position.set(-16 - i * 4, 0.15, -6.5);
      w.rig.root.rotation.y = Math.PI / 2;
      bike.rotation.y = Math.PI / 2;
      riders.push({ w, bike });
    }
    const fw: Fireworks = makeFireworks(trash, 5);
    fw.pts.position.set(0, 0, -4);
    ctx.root.add(fw.pts);
    const cues = [
      { at: 0.5, run: () => { ctx.sound('start'); ctx.say(mus[0]!.rig, ctx.phrase.local, 2.5); } },
      { at: 8, run: () => ctx.sound('whoosh') },
      { at: 9.5, run: () => ctx.sound('whoosh') },
      { at: 18, run: () => { ctx.sound('win'); for (const m of mus) m.rig.playEmote('cheer'); } },
    ];
    return {
      start: () => undefined,
      update: (t, dt) => {
        runCues(cues, t);
        for (const m of mus) {
          m.rig.root.position.y = Math.abs(Math.sin(t * 2.4)) * 0.05;
          m.rig.update(t, dt, 0);
        }
        // sheep cross with bells
        for (let i = 0; i < flock.length; i++) {
          const s = flock[i]!;
          const x = -14 + ((t * 1.1 + i * 2.3) % 30);
          s.g.position.x = x;
          s.g.rotation.y = Math.PI / 2;
          s.update(t + i, dt, t > 2 && x < 14 ? 1 : 0);
        }
        // tour sprint
        for (let i = 0; i < riders.length; i++) {
          const r = riders[i]!;
          const x = -16 + ((t * 7 + i * 9) % 34);
          r.w.rig.root.position.x = x;
          r.w.rig.update(t, dt, 2.2);
        }
        fw.update(t, dt, t > 17.5);
      },
      dispose: () => {
        for (const m of mus) m.rig.dispose();
        for (const r of riders) r.w.rig.dispose();
        for (const o of trash) o.dispose();
      },
    };
  });
