// FR scenes B: food (boulangerie dawn), history cave (Lascaux bulls),
// history river (aqueduct + swans), genius (Montgolfier + TGV).
import * as THREE from 'three';
import type { SceneBuilder, SceneCtx } from '../kit-types.ts';
import {
  G, glide, makeScene, mat4, merged, still,
  faceAll, lineUp, runCues, type Trash,
} from './fr-shared.ts';
import { makeGoat, makeSwan, type Beast } from './fr-beasts.ts';
import { makeBalloon, makeStall, makeTGV, makeViaduct, makeOven } from './fr-props.ts';
import { makeCave, makePond } from './fr-sets.ts';

// ---------- food: the boulangerie opens, tasting at the market ----------
export const food: SceneBuilder = (ctx: SceneCtx) =>
  makeScene(20, [
    still(0, 7, [3.4, 1.8, 4.6], [-0.6, 1, -1.6]),
    glide(7, 14, [-5, 2.2, 4.5], [5, 2.2, 4.5], [-0.6, 0.9, -1.6], [-0.6, 0.9, -1.6]),
    glide(14, 20, [0, 3.2, 8], [0, 1.2, -2], [0, 3.2, 8], [-1, 1, -2]),
  ], () => {
    const trash: Trash = [];
    const oven = makeOven(trash);
    oven.g.position.set(-0.6, 0, -1.6);
    oven.g.rotation.y = 0.3;
    const s1 = makeStall(0xc8443a); s1.position.set(-5.5, 0, -3); s1.rotation.y = 0.55;
    const s2 = makeStall(0x5a8ac4); s2.position.set(5, 0, -3.5); s2.rotation.y = -0.5;
    ctx.root.add(oven.g, s1, s2);
    const ws = lineUp(ctx, 7, { z: 2.5, spread: 11 });
    faceAll(ws, -0.6, -1.6);
    ws[0]!.rig.root.position.set(-2.2, 0, -0.4);
    ws[0]!.rig.root.rotation.y = Math.PI + 0.3;
    const cues = [
      { at: 0.6, run: () => { ctx.sound('whoosh'); ctx.say(ws[2]!.rig, ctx.phrase.local, 2.5); } },
      { at: 4, run: () => { ctx.sound('win'); oven.mouth.scale.setScalar(0.75); } },
      { at: 7, run: () => { ws[0]!.rig.playEmote('wave'); ctx.say(ws[0]!.rig, 'Chaud !', 2); ctx.sound('chat'); } },
      { at: 12, run: () => { for (const w of ws) w.rig.playEmote('dance'); ctx.sound('join'); } },
      { at: 17, run: () => { for (const w of ws) w.rig.playEmote('cheer'); } },
    ];
    return {
      start: () => undefined,
      update: (t, dt) => {
        runCues(cues, t);
        oven.update(t);
        for (const w of ws) w.rig.update(t, dt, 0);
      },
      dispose: () => {
        for (const w of ws) w.rig.dispose();
        for (const o of trash) o.dispose();
      },
    };
  });

// ---------- history 1: painted bulls glow in the cave ----------
export const historyCave: SceneBuilder = (ctx: SceneCtx) =>
  makeScene(18, [
    glide(0, 6, [-6, 1.8, 6.5], [5, 1.6, 6.5], [0, 1.8, -3], [0, 1.8, -3]),
    still(6, 12, [2.5, 1.6, 5.5], [-1, 2, -2.2]),
    glide(12, 18, [5, 1.2, 3], [-5, 2.2, 4], [0, 2, -2.2], [-2, 1, 2]),
  ], () => {
    const trash: Trash = [];
    const cave = makeCave(trash);
    cave.g.rotation.y = -0.12;
    ctx.root.add(cave.g);
    const goats: Beast[] = [];
    for (let i = 0; i < 3; i++) {
      const gz = makeGoat(i % 2 ? 0xe8dcc4 : 0xd8c8a8);
      gz.g.position.set(-7 + i * 1.8, 0, 3.5 - (i % 2));
      gz.g.rotation.y = 1 + i * 0.5;
      ctx.root.add(gz.g);
      goats.push(gz);
    }
    const kids = lineUp(ctx, 6, { z: 0.5, spread: 5 });
    faceAll(kids, 0, -2.2);
    let lit = false;
    const lampMat: THREE.MeshStandardMaterial[] = [];
    for (const k of kids) {
      const lamp = new THREE.Mesh(G.sph(), new THREE.MeshStandardMaterial({
        color: 0xffc46a, emissive: 0xff9a3a, emissiveIntensity: 0.2, roughness: 0.6,
      }));
      trash.push(lamp.geometry, lamp.material);
      lamp.scale.setScalar(0.12);
      lamp.position.set(0.4, 0.9, 0.3);
      k.rig.root.add(lamp);
      lampMat.push(lamp.material as THREE.MeshStandardMaterial);
    }
    const cues = [
      { at: 0.6, run: () => { ctx.say(kids[4]!.rig, ctx.phrase.local, 2); } },
      {
        at: 5, run: () => {
          lit = true;
          for (const m of lampMat) m.emissiveIntensity = 1.6;
          ctx.sound('win');
        },
      },
      { at: 8, run: () => { for (const k of kids) k.rig.playEmote('cheer'); ctx.sound('join'); } },
      { at: 13, run: () => { kids[1]!.rig.root.rotation.y = 2.7; ctx.say(kids[1]!.rig, 'Les taureaux !', 2); } },
    ];
    return {
      start: () => undefined,
      update: (t, dt) => {
        runCues(cues, t);
        cave.update(t, lit);
        for (const k of kids) k.rig.update(t, dt, 0);
        for (let i = 0; i < goats.length; i++) goats[i]!.update(t + i * 2, dt, 0.15);
      },
      dispose: () => {
        for (const k of kids) k.rig.dispose();
        for (const o of trash) o.dispose();
      },
    };
  });

// ---------- history 2: Roman water over the Gardon, swans on the moat ----------
export const historyRiver: SceneBuilder = (ctx: SceneCtx) =>
  makeScene(17, [
    glide(0, 6, [0, 1, 9], [0, 1, 9], [4, 2.5, -8], [4, 2.5, -8]),
    glide(6, 12, [-5.5, 2.2, 8], [5.5, 2.2, 8], [0, 0.7, -1], [0, 0.7, -1]),
    glide(12, 17, [-7, 3.5, 6], [-3, 5, -2], [4, 3, -8], [2, 0.5, 0]),
  ], () => {
    const aqua = merged('fr-aqua', [
      { c: 0xd8c9a3, g: G.box(), m: mat4(-6, 1.5, 0, 1.8, 3, 1.6) },
      { c: 0xd8c9a3, g: G.box(), m: mat4(0, 1.5, 0, 1.8, 3, 1.6) },
      { c: 0xd8c9a3, g: G.box(), m: mat4(6, 1.5, 0, 1.8, 3, 1.6) },
      { c: 0xc9b992, g: G.box(), m: mat4(0, 3.2, 0, 14.5, 0.7, 1.8) },
      { c: 0xc9b992, g: G.box(), m: mat4(0, 4.1, 0, 14.5, 0.9, 1.4) },
    ]);
    aqua.position.set(4, 0, -8);
    const pond = makePond(4.5);
    pond.position.set(-1, 0, 1.5);
    ctx.root.add(aqua, pond);
    const swans: Beast[] = [];
    for (let i = 0; i < 3; i++) {
      const s = makeSwan();
      ctx.root.add(s.g);
      swans.push(s);
    }
    const ws = lineUp(ctx, 6, { z: 5, spread: 9 });
    faceAll(ws, -1, 1.5);
    const cues = [
      { at: 1, run: () => { ctx.say(ws[0]!.rig, ctx.phrase.local, 2.5); ctx.sound('chat'); } },
      { at: 6, run: () => { for (const w of ws) w.rig.playEmote('wave'); ctx.sound('join'); } },
      { at: 12, run: () => { ws[2]!.rig.playEmote('cheer'); ctx.say(ws[2]!.rig, 'Regardez !', 2); } },
    ];
    return {
      start: () => undefined,
      update: (t, dt) => {
        runCues(cues, t);
        for (let i = 0; i < swans.length; i++) {
          const s = swans[i]!;
          const a = t * 0.25 + (i * 2.1);
          const r = 1.4 + i * 0.75;
          s.g.position.set(-1 + Math.cos(a) * r, 0.08, 1.5 + Math.sin(a) * r * 0.8);
          s.g.rotation.y = Math.atan2(-Math.sin(a) * r, Math.cos(a) * r * 0.8) + Math.PI / 2;
          s.update(t + i * 1.7, dt, 0.3);
        }
        for (const w of ws) w.rig.update(t, dt, 0);
      },
      dispose: () => {
        for (const w of ws) w.rig.dispose();
      },
    };
  });

// ---------- genius: paper + fire lifts, silver arrows streak ----------
export const genius: SceneBuilder = (ctx: SceneCtx) =>
  makeScene(23, [
    still(0, 7, [5, 1.2, 6.5], [-2, 2, -3]),
    glide(7, 14, [8, 1.4, 3], [-8, 1.4, 3], [-6, 4.5, -8], [6, 4.5, -8]),
    glide(14, 23, [-8, 3, 10], [-3, 10, 7], [0, 4, -3], [0, 8, -3]),
  ], () => {
    const trash: Trash = [];
    const via = makeViaduct();
    via.position.set(0, 0, -9);
    ctx.root.add(via);
    const tgv = makeTGV();
    ctx.root.add(tgv);
    const bal = makeBalloon(trash, ['#2a5aaa', '#f2c94c', '#fbf4e4']);
    bal.g.position.set(-2, 0, -3);
    bal.g.scale.setScalar(0.9);
    ctx.root.add(bal.g);
    const ws = lineUp(ctx, 7, { z: 3.5, spread: 11 });
    faceAll(ws, -2, -3);
    const cues = [
      { at: 0.6, run: () => { ctx.sound('start'); ctx.say(ws[5]!.rig, ctx.phrase.local, 2.5); } },
      { at: 7, run: () => ctx.sound('whoosh') },
      { at: 9, run: () => { for (const w of ws) w.rig.playEmote('cheer'); ctx.sound('win'); } },
      { at: 15, run: () => ctx.sound('whoosh') },
      { at: 17, run: () => { for (const w of ws) w.rig.playEmote('wave'); } },
    ];
    return {
      start: () => undefined,
      update: (t, dt) => {
        runCues(cues, t);
        // TGV streaks across the viaduct twice
        const cyc = t % 11;
        if (cyc < 3) {
          const k = cyc / 3;
          tgv.visible = true;
          tgv.position.set(-20 + k * 40, 3.9, -9);
        } else tgv.visible = false;
        // the paper balloon lifts late
        const lift = THREE.MathUtils.smoothstep((t - 13) / 10, 0, 1);
        bal.g.position.y = lift * 10;
        bal.update(t);
        for (const w of ws) w.rig.update(t, dt, 0);
      },
      dispose: () => {
        for (const w of ws) w.rig.dispose();
        for (const o of trash) o.dispose();
      },
    };
  });
