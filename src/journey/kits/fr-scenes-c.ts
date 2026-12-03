// FR scenes C: today (spire raising + blossoms), world (long table + sun),
// beliefs (sunday soup table), hospitality (golden apero + dogs), border.
import * as THREE from 'three';
import type { SceneBuilder, SceneCtx } from '../kit-types.ts';
import {
  glide, makeScene, still,
  faceAll, lineUp, runCues, walkTo, type Trash,
} from './fr-shared.ts';
import { makeBalloon } from './fr-props.ts';
import {
  makeAbbey, makeBlossom, makeBooth, makeBowl, makeBunting, makeLantern,
  makePlaneTree, makeSoupPot, makeSuitcase, makeSun, makeTable,
} from './fr-sets.ts';

// ---------- today: artisans raise the golden spire, blossoms fall ----------
export const today: SceneBuilder = (ctx: SceneCtx) =>
  makeScene(21, [
    glide(0, 7, [-9, 7, 8], [8, 1.5, 7], [0, 2.5, -4], [0, 2, -4]),
    glide(7, 14, [6.5, 1.8, 4.5], [-6.5, 1.8, 4.5], [0, 3, -4], [0, 3, -4]),
    glide(14, 21, [-5, 2, 7], [5, 3, 6], [-3, 2, 0], [3, 2, 0]),
  ], () => {
    const trash: Trash = [];
    const abbey = makeAbbey();
    abbey.g.position.set(0, 0, -4);
    const b1 = makeBlossom(trash, -8.5, -2.5); const b2 = makeBlossom(trash, 8.5, -2.5);
    ctx.root.add(abbey.g, b1.g, b2.g);
    const crew = lineUp(ctx, 8, { z: 1.5, spread: 10 });
    faceAll(crew, 0, -4);
    const cues = [
      { at: 0.6, run: () => { ctx.say(crew[2]!.rig, ctx.phrase.local, 2.5); ctx.sound('start'); } },
      { at: 6, run: () => ctx.sound('whoosh') },
      { at: 12.5, run: () => { for (const c of crew) c.rig.playEmote('cheer'); ctx.sound('win'); } },
      { at: 15, run: () => { ctx.say(crew[6]!.rig, 'Elle brille !', 2); } },
    ];
    return {
      start: () => undefined,
      update: (t, dt) => {
        runCues(cues, t);
        abbey.setHoist(THREE.MathUtils.smoothstep((t - 4) / 9, 0, 1));
        b1.update(t, dt); b2.update(t, dt);
        for (const c of crew) c.rig.update(t, dt, t > 4 && t < 12 ? 0.4 : 0);
      },
      dispose: () => {
        for (const c of crew) c.rig.dispose();
        for (const o of trash) o.dispose();
      },
    };
  });

// ---------- world: one long table, the little sun lights ----------
export const world: SceneBuilder = (ctx: SceneCtx) =>
  makeScene(19, [
    glide(0, 7, [-7, 1.5, 6], [7, 1.5, 6], [0, 1, -1], [0, 1, -1]),
    still(7, 12, [4.5, 1.7, 4.5], [-0.5, 1.5, -1]),
    glide(12, 19, [6, 2.5, 5], [-6, 3.5, 5], [0, 1.5, -1], [0, 2, -1]),
  ], () => {
    const trash: Trash = [];
    const table = makeTable(8);
    table.position.set(0, 0, -0.5);
    const sun = makeSun(trash);
    sun.g.position.set(-4.5, 0, -3.5);
    const bunt = makeBunting([0x0055a4, 0xfbf4e4, 0xef4135, 0xe8b53a, 0x3d7a57]);
    bunt.position.set(0, 0, -4);
    ctx.root.add(table, sun.g, bunt);
    const guests = lineUp(ctx, 7, { z: 2.2, spread: 10 });
    faceAll(guests, 0, -0.5);
    const cues = [
      { at: 0.6, run: () => { ctx.say(guests[0]!.rig, ctx.phrase.local, 2.5); ctx.sound('join'); } },
      { at: 6, run: () => { ctx.sound('win'); } },
      { at: 13, run: () => { for (const g of guests) g.rig.playEmote('cheer'); ctx.sound('win'); } },
      { at: 15.5, run: () => { ctx.say(guests[6]!.rig, 'À table !', 2); } },
    ];
    return {
      start: () => undefined,
      update: (t, dt) => {
        runCues(cues, t);
        sun.update(t, THREE.MathUtils.smoothstep((t - 5) / 4, 0, 1));
        for (const g of guests) g.rig.update(t, dt, 0);
      },
      dispose: () => {
        for (const g of guests) g.rig.dispose();
        for (const o of trash) o.dispose();
      },
    };
  });

// ---------- beliefs: slow sunday lunch, soup for everyone ----------
export const beliefs: SceneBuilder = (ctx: SceneCtx) =>
  makeScene(19, [
    still(0, 6, [3.5, 1.3, 4.5], [-1, 0.9, -1]),
    glide(6, 13, [-6, 1.6, 5], [6, 1.8, 5], [0, 1, -0.5], [0, 1, -0.5]),
    glide(13, 19, [6, 2.5, 4], [-6, 2, 4], [0.5, 1, -0.5], [0.5, 1, -0.5]),
  ], () => {
    const trash: Trash = [];
    void trash;
    const table = makeTable(8);
    table.position.set(0.5, 0, -0.5);
    const pot = makeSoupPot();
    pot.position.set(-4.5, 0, -0.5);
    ctx.root.add(table, pot);
    const family = lineUp(ctx, 8, { z: 2.4, spread: 10 });
    faceAll(family, 0.5, -0.5);
    family[0]!.rig.root.position.set(-4.5, 0, 0.8);
    family[0]!.rig.root.rotation.y = Math.PI;
    family[1]!.rig.root.position.set(-3.4, 0, 0.8);
    family[1]!.rig.root.rotation.y = Math.PI;
    const cues = [
      { at: 0.8, run: () => { ctx.say(family[2]!.rig, ctx.phrase.local, 2.5); ctx.sound('chat'); } },
      { at: 5, run: () => { family[0]!.rig.playEmote('namaste'); ctx.sound('join'); } },
      { at: 10, run: () => { for (const f of family) f.rig.playEmote('dance'); ctx.sound('join'); } },
      { at: 15.5, run: () => { for (const f of family) f.rig.playEmote('sit'); ctx.sound('win'); } },
    ];
    return {
      start: () => undefined,
      update: (t, dt) => {
        runCues(cues, t);
        // the queue shuffles toward the pot, then all sit at 15.5
        if (t < 10) {
          for (let i = 2; i < 5; i++) {
            const f = family[i]!;
            const k = (t / 10 + i * 0.13) % 1;
            f.rig.root.position.z = 2.4 - k * 1.6;
            f.rig.update(t, dt, k > 0.02 && k < 0.98 ? 0.7 : 0);
          }
          for (const f of [family[0]!, family[1]!, family[5]!, family[6]!, family[7]!]) f.rig.update(t, dt, 0);
        } else {
          for (const f of family) f.rig.update(t, dt, 0);
        }
      },
      dispose: () => {
        for (const f of family) f.rig.dispose();
      },
    };
  });

// ---------- hospitality: golden apero under the plane tree, dogs get bowls ----------
export const hospitality: SceneBuilder = (ctx: SceneCtx) =>
  makeScene(19, [
    glide(0, 6, [-7, 2, 7.5], [0, 1.7, 5], [3, 1, 1], [-0.5, 1, -1]),
    still(6, 12, [4.2, 2.1, 5.6], [-1, 0.9, -1]),
    glide(12, 19, [5, 2.6, 5], [-5, 2, 5], [0, 1.2, -1], [0, 1.2, -1]),
  ], () => {
    const trash: Trash = [];
    const tree = makePlaneTree();
    tree.position.set(-6.5, 0, -4.5);
    const table = makeTable(6);
    table.position.set(-0.5, 0, -1);
    table.rotation.y = 0.15;
    // lanterns strung in the branches
    for (let i = 0; i < 3; i++) {
      const l = makeLantern(trash);
      l.position.set(-7.6 + i * 1.1, 3.0 - (i % 2) * 0.4, -3.6);
      ctx.root.add(l);
    }
    const b1 = makeBowl(); b1.position.set(-2.6, 0, 2.2);
    const b2 = makeBowl(); b2.position.set(-1.7, 0, 2.6);
    const guestCase = makeSuitcase();
    guestCase.position.set(6.5, 0, 3.5);
    guestCase.rotation.y = -0.5;
    ctx.root.add(tree, table, b1, b2, guestCase);
    const hosts = lineUp(ctx, 6, { z: 2, spread: 9 });
    faceAll(hosts, -0.5, -1);
    // two bistro dogs by their bowls
    const dogs = [0, 1].map((i) => {
      const rig = ctx.makeCharacter({ base: 'dog', coat: i ? '#8a5a3a' : '#e8d0a8', hat: 'none', skin: '#d9a878' });
      rig.root.position.set(-2.2 + i * 0.9, 0, 1.6);
      rig.root.rotation.y = Math.PI + (i ? -0.4 : 0.4);
      ctx.root.add(rig.root);
      return rig;
    });
    hosts[5]!.rig.root.position.set(6, 0, 2.6);
    hosts[5]!.rig.root.rotation.y = -Math.PI / 2 - 0.4;
    const cues = [
      { at: 0.8, run: () => { ctx.say(hosts[0]!.rig, ctx.phrase.local, 3); ctx.sound('join'); } },
      { at: 4, run: () => { hosts[0]!.rig.playEmote('namaste'); hosts[5]!.rig.playEmote('wave'); ctx.sound('chat'); } },
      { at: 9, run: () => { for (const d of dogs) d.playEmote('cheer'); ctx.sound('win'); } },
      { at: 13, run: () => { for (const h of hosts) h.rig.playEmote('cheer'); } },
    ];
    return {
      start: () => undefined,
      update: (t, dt) => {
        runCues(cues, t);
        for (const h of hosts) h.rig.update(t, dt, 0);
        for (const d of dogs) d.update(t, dt, 0);
      },
      dispose: () => {
        for (const h of hosts) h.rig.dispose();
        for (const d of dogs) d.dispose();
        for (const o of trash) o.dispose();
      },
    };
  });

// ---------- border: the blue-white-red booth and the stamp landing ----------
export const border: SceneBuilder = (ctx: SceneCtx) =>
  makeScene(15, [
    still(0, 5, [3.4, 1.7, 6.5], [-0.6, 1.3, -0.5]),
    still(5, 9, [1.8, 1.6, 4.6], [-1.2, 1.1, 0.8]),
    glide(9, 15, [-4.5, 2.4, 6.5], [4.5, 2.4, 6.5], [-0.5, 1.2, -0.5], [-0.5, 1.2, -0.5]),
  ], () => {
    const trash: Trash = [];
    const booth = makeBooth(trash);
    booth.g.position.set(0, 0, -1);
    ctx.root.add(booth.g);
    const officer = lineUp(ctx, 1, { z: 0, spread: 0 })[0]!;
    officer.rig.root.position.set(-2.4, 0, 0.2);
    officer.rig.root.rotation.y = 1.35;
    const friend = lineUp(ctx, 1, { z: 0, spread: 0 })[0]!;
    friend.rig.root.position.set(-3.4, 0, 4.2);
    friend.rig.root.rotation.y = Math.PI;
    // a distant balloon drifts home
    const far = makeBalloon(trash, ['#0055a4', '#fbf4e4', '#ef4135']);
    far.g.position.set(-14, 9, -14);
    far.g.scale.setScalar(0.7);
    ctx.root.add(far.g);
    let stamped = false;
    const cues = [
      { at: 0.6, run: () => { officer.rig.playEmote('wave'); ctx.say(officer.rig, ctx.phrase.local, 3); ctx.sound('join'); } },
      {
        at: 5, run: () => {
          stamped = true;
          ctx.sound('stamp');
          booth.passport.scale.set(1.25, 0.6, 1.25);
          for (let i = 0; i < booth.ink.n; i++) {
            booth.ink.pos[i * 3] = (Math.random() - 0.5) * 0.7;
            booth.ink.pos[i * 3 + 1] = Math.random() * 0.4;
            booth.ink.pos[i * 3 + 2] = (Math.random() - 0.5) * 0.7;
            booth.ink.vel[i * 3] = (Math.random() - 0.5) * 1.4;
            booth.ink.vel[i * 3 + 1] = 0.6 + Math.random();
            booth.ink.vel[i * 3 + 2] = (Math.random() - 0.5) * 1.4;
          }
        },
      },
      { at: 6.5, run: () => { officer.rig.playEmote('cheer'); friend.rig.playEmote('cheer'); } },
      { at: 10, run: () => { ctx.say(friend.rig, 'Merci !', 2.5); ctx.sound('win'); } },
    ];
    return {
      start: () => undefined,
      update: (t, dt) => {
        runCues(cues, t);
        booth.update(t, stamped);
        booth.passport.scale.lerp(new THREE.Vector3(1, 1, 1), Math.min(1, dt * 6));
        if (stamped) {
          const p = booth.ink.pos, v = booth.ink.vel;
          for (let i = 0; i < booth.ink.n; i++) {
            p[i * 3] += v[i * 3] * dt;
            p[i * 3 + 1] += v[i * 3 + 1] * dt;
            p[i * 3 + 2] += v[i * 3 + 2] * dt;
            v[i * 3 + 1] -= dt * 2.5;
          }
          (booth.ink.pts.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
        }
        far.g.position.x += dt * 0.25;
        far.update(t);
        officer.rig.update(t, dt, 0);
        if (!stamped) friend.rig.update(t, dt, 0);
        else walkTo(friend, dt, -1.7, 0.4, 1.9);
      },
      dispose: () => {
        officer.rig.dispose();
        friend.rig.dispose();
        for (const o of trash) o.dispose();
      },
    };
  });
