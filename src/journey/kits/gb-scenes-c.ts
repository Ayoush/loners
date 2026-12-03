// GB scenes C: today (swans and beaver kits), world (lifeboat launch),
// beliefs (parkrun morning) and hospitality (tea over the fence).
import * as THREE from 'three';
import type { SceneBuilder } from '../kit-types.ts';
import type { SceneCtx } from '../kit-types.ts';
import { makeBeaver, makeSwan } from './gb-animals.ts';
import type { Animal } from './gb-animals.ts';
import { bunting, dryStoneWall, lifeboat, pond, tapeArch, teaTable } from './gb-props.ts';
import {
  clay, crane, glide, idleAll, lineUp, makeScene, orbit, pushIn,
  rack, runCues, smooth, tracking, walkTo, faceAll, Cue,
} from './gb-shared.ts';

/** Swans glide the clean water while beaver kits slap their tails. */
export const todaySwans: SceneBuilder = (ctx: SceneCtx) =>
  makeScene(ctx, 20, [
    crane(0, 6, [0, 0.8, 0]),
    pushIn(6, 13, [0, 0.6, 0], 8, 6, 1.0),
    orbit(13, 20, [0, 0.8, 0], 7.5, 0.3, 1.4, 1.8),
  ], () => {
    const water = pond(4.2);
    water.position.set(0, ctx.heightAt(0, -2), -2);
    ctx.root.add(water);
    // Splash rings reused for every tail slap.
    const rings: { mesh: THREE.Mesh; t: number }[] = [];
    for (let i = 0; i < 3; i++) {
      const m = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.04, 6, 20),
        clay('#e8f2f0', { transparent: true, opacity: 0 }));
      m.rotation.x = Math.PI / 2;
      ctx.root.add(m);
      rings.push({ mesh: m, t: 99 });
    }
    let ringK = 0;
    const slap = (x: number, z: number) => {
      const r = rings[ringK % rings.length]!;
      ringK++;
      r.t = 0;
      r.mesh.position.set(x, ctx.heightAt(0, -2) + 0.06, z);
      ctx.sound('smash');
    };
    const swans: Animal[] = [makeSwan(1), makeSwan(1), makeSwan(0.45), makeSwan(0.45)];
    for (const s of swans) ctx.root.add(s.group);
    const beavers: Animal[] = [
      makeBeaver(1, () => slap(beavers[0].group.position.x, beavers[0].group.position.z)),
      makeBeaver(0.55, () => slap(beavers[1].group.position.x, beavers[1].group.position.z)),
    ];
    beavers[0].group.position.set(-2.2, ctx.heightAt(0, -2) + 0.02, -1.2);
    beavers[1].group.position.set(-1.4, ctx.heightAt(0, -2) + 0.02, -2.8);
    for (const b of beavers) ctx.root.add(b.group);
    const watchers = lineUp(ctx, 3, { z: 4.5, spread: 7 });
    // A notebook in the middle watcher's hands.
    const book = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.3), clay('#fbf4e4', { side: THREE.DoubleSide }));
    book.position.set(0, 1.0, 0.3);
    book.rotation.x = -0.5;
    watchers[1].rig.root.add(book);
    const cues: Cue[] = [
      { at: 1, run: () => ctx.say(watchers[0].rig, ctx.phrase.local, 2) },
      { at: 6, run: () => { for (const w of watchers) w.rig.playEmote('wave'); } },
      // Highlight: both beavers slap within a breath of each other.
      { at: 11, run: () => { for (const w of watchers) w.rig.playEmote('cheer'); ctx.sound('win'); } },
    ];
    return {
      start() {
        for (const c of cues) c.done = false;
      },
      update(t: number, dt: number) {
        runCues(cues, t);
        // Two adult swans circle wide, cygnets trail behind one of them.
        const paths = [0, 1];
        for (let i = 0; i < 2; i++) {
          const a = t * 0.25 + paths[i]! * Math.PI;
          const x = Math.sin(a) * 2.2, z = -2 + Math.cos(a) * 2.2;
          swans[i].group.position.set(x, ctx.heightAt(0, -2) + 0.02, z);
          swans[i].group.rotation.y = Math.atan2(Math.cos(a), -Math.sin(a));
          swans[i].update(t, dt, true);
        }
        for (let c = 0; c < 2; c++) {
          const a = t * 0.25 - 0.35 - c * 0.25;
          const x = Math.sin(a) * 2.2, z = -2 + Math.cos(a) * 2.2;
          swans[2 + c].group.position.set(x, ctx.heightAt(0, -2) + 0.02, z);
          swans[2 + c].group.rotation.y = Math.atan2(Math.cos(a), -Math.sin(a));
          swans[2 + c].update(t, dt, true);
        }
        for (const b of beavers) b.update(t, dt, false);
        for (const r of rings) {
          if (r.t < 1.2) {
            r.t += dt;
            const k = r.t / 1.2;
            r.mesh.scale.setScalar(1 + k * 2.2);
            (r.mesh.material as THREE.MeshStandardMaterial).opacity = 0.7 * (1 - k);
          } else {
            (r.mesh.material as THREE.MeshStandardMaterial).opacity = 0;
          }
        }
        idleAll(watchers, dt);
        faceAll(watchers, 0, -2);
      },
      dispose() {
        for (const w of watchers) w.rig.dispose();
      },
    };
  });

/** Lifeboat launch: the crew rolls her down the slipway, box rattling. */
export const worldLifeboat: SceneBuilder = (ctx: SceneCtx) =>
  makeScene(ctx, 20, [
    glide(0, 6, [-8, 1.3, 7], [0, 1.2, -2], [-4, 1.1, 6], [0, 1.2, -2]),
    tracking(6, 13, [0, 1.2, -1], 6.5, 6, 1.2),
    crane(13, 20, [0, 1.2, -1]),
  ], () => {
    const boat = lifeboat();
    boat.scale.setScalar(1.25);
    ctx.root.add(boat);
    const crew = lineUp(ctx, 6, { z: 2.5, spread: 10 }).map((w, i) => {
      // Oilskins: yellow coats, plain hats.
      ctx.root.remove(w.rig.root);
      w.rig.dispose();
      const rig = ctx.makeCharacter({
        base: (['fisher', 'sailor', 'kid'] as const)[i % 3],
        coat: '#e8a13c', hat: '#7a4a3a', skin: ['#f3e6cf', '#c98d5e', '#8a5a3a'][i % 3]!,
      });
      const p = w.rig.root.position;
      rig.root.position.copy(p);
      ctx.root.add(rig.root);
      return { rig, speed: 1.2 };
    });
    // Collection box the smallest crew member rattles.
    const boxMesh = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.4, 0.2), clay('#012169'));
    boxMesh.position.set(0.35, 1.0, 0.2);
    crew[2].rig.root.add(boxMesh);
    const cues: Cue[] = [
      { at: 1, run: () => ctx.say(crew[0].rig, ctx.phrase.local, 2) },
      // Highlight: the boat rolls, the box rattles, the crew cheers.
      { at: 8, run: () => {
        for (const c of crew) c.rig.playEmote('cheer');
        ctx.sound('win');
      } },
      { at: 15, run: () => { for (const c of crew) c.rig.playEmote('wave'); } },
    ];
    return {
      start() {
        for (const c of cues) c.done = false;
      },
      update(t: number, dt: number) {
        runCues(cues, t);
        // Beginning: crew leans on her sides; highlight: she rolls 3 m.
        const roll = t < 8 ? 0 : Math.min(3, (t - 8) * 0.8);
        boat.position.set(0, ctx.heightAt(0, -3), -3 + roll);
        boat.rotation.x = roll > 0 && roll < 3 ? 0.02 : 0;
        for (let i = 0; i < crew.length; i++) {
          const c = crew[i]!;
          const side = i % 2 ? 1 : -1;
          const px = -2.5 + i * 1.0;
          walkTo(c, dt, px, -3 + roll + side * 1.6);
          c.rig.root.rotation.y = side > 0 ? Math.PI : 0; // lean on her sides
        }
        if (t > 8 && t < 8.6) {
          boxMesh.position.y = 1.0 + Math.abs(Math.sin(t * 20)) * 0.06; // rattling
        }
      },
      dispose() {
        for (const c of crew) c.rig.dispose();
      },
    };
  });

/** Parkrun morning: eight runners loop the green, last gets the loudest cheer. */
export const beliefsParkrun: SceneBuilder = (ctx: SceneCtx) =>
  makeScene(ctx, 20, [
    tracking(0, 7, [0, 1.2, 0], 8, 7, 1.4),
    orbit(7, 14, [0, 1.2, 0], 10.5, -0.4, 0.8, 2.8),
    crane(14, 20, [0, 1.2, 0]),
  ], () => {
    const { group: arch, tape } = tapeArch('parkrun');
    arch.position.set(0, ctx.heightAt(0, 4), 4);
    arch.rotation.y = Math.PI;
    ctx.root.add(arch);
    const runners = lineUp(ctx, 6, { z: -2, spread: 10 });
    runners[runners.length - 1].speed = 2.2; // the gran: slowest, loved most
    const dog = ctx.makeCharacter({ base: 'dog', coat: '#8a5a3a', hat: 'none', skin: '#e8c39a' });
    ctx.root.add(dog.root);
    const cues: Cue[] = [
      { at: 1, run: () => { ctx.say(runners[0].rig, ctx.phrase.local, 2); for (const r of runners) r.rig.playEmote('dance'); } },
      // Highlight: the last finisher breaks the tape to the loudest cheer.
      { at: 12, run: () => {
        for (const r of runners) r.rig.playEmote('cheer');
        dog.playEmote('cheer');
        ctx.sound('win');
      } },
      { at: 16, run: () => { for (const r of runners) r.rig.playEmote('wave'); } },
    ];
    return {
      start() {
        for (const c of cues) c.done = false;
        tape.position.y = 1.0;
        tape.visible = true;
      },
      update(t: number, dt: number) {
        runCues(cues, t);
        // Beginning: warm-up hops; then two loops of the green; then the tape.
        for (let i = 0; i < runners.length; i++) {
          const r = runners[i]!;
          if (t < 3) {
            idleAll([r], dt);
          } else {
            const a = (t - 3) * 0.55 * (r.speed / 2.6) + (i / runners.length) * Math.PI * 2;
            const x = Math.sin(a) * 5.5, z = -1 + Math.cos(a) * 4;
            const px = r.rig.root.position.x, pz = r.rig.root.position.z;
            const d = Math.hypot(x - px, z - pz);
            if (d > 0.05) {
              r.rig.root.position.x = px + ((x - px) / d) * Math.min(d, r.speed * dt * 1.6);
              r.rig.root.position.z = pz + ((z - pz) / d) * Math.min(d, r.speed * dt * 1.6);
              r.rig.root.position.y = ctx.heightAt(r.rig.root.position.x, r.rig.root.position.z);
              r.rig.root.rotation.y = Math.atan2(x - px, z - pz);
              r.rig.update(0, dt, r.speed * 1.6);
            } else r.rig.update(0, dt, 0);
          }
        }
        // The dog runs the short loop with everybody.
        if (t >= 3) {
          const a = (t - 3) * 0.8;
          dog.root.position.set(Math.sin(a) * 3.5, ctx.heightAt(Math.sin(a) * 3.5, -1 + Math.cos(a) * 2.5), -1 + Math.cos(a) * 2.5);
          dog.root.rotation.y = Math.atan2(Math.cos(a), -Math.sin(a));
          dog.update(0, dt, 4);
        } else dog.update(0, dt, 0);
        if (t > 12) tape.visible = false; // broken through by the last finisher
      },
      dispose() {
        for (const r of runners) r.rig.dispose();
        dog.dispose();
      },
    };
  });

/** Tea over the fence: biscuits passed over, cups raised, kettle on. */
export const hospitalityTea: SceneBuilder = (ctx: SceneCtx) =>
  makeScene(ctx, 18, [
    pushIn(0, 6, [0, 1.2, 0], 9, 5.5, 1.5),
    orbit(6, 12, [0, 1.1, 0], 8.5, -0.5, 0.6, 2.4),
    rack(12, 18, [0.5, 1.4, 5.5], [0, 1.0, -1]),
  ], () => {
    const fence = dryStoneWall(9, 0.85);
    fence.position.set(0, ctx.heightAt(0, 0), 0);
    ctx.root.add(fence);
    const tea = teaTable();
    tea.position.set(-2.5, ctx.heightAt(-2.5, -3), -3);
    ctx.root.add(tea);
    const bun = bunting(12, 3.0);
    bun.position.set(0, ctx.heightAt(0, -6), -6);
    ctx.root.add(bun);
    const hosts = lineUp(ctx, 2, { z: -2.2, spread: 4 });
    const guests = lineUp(ctx, 2, { z: 2.2, spread: 4 });
    // Biscuit plate travels over the fence mid-scene.
    const biscuits = new THREE.Group();
    for (let i = 0; i < 3; i++) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.03, 0.09), clay('#d9a05e'));
      b.position.set(-0.08 + i * 0.08, 0.05, 0);
      biscuits.add(b);
    }
    biscuits.position.set(-1, 1.5, -2.2);
    ctx.root.add(biscuits);
    const cues: Cue[] = [
      { at: 1, run: () => ctx.say(hosts[0].rig, ctx.phrase.local, 2.5) },
      // Highlight: biscuits over the fence, cups raised.
      { at: 7, run: () => {
        for (const w of [...hosts, ...guests]) w.rig.playEmote('cheer');
        ctx.sound('win');
      } },
      { at: 13, run: () => { ctx.say(guests[0].rig, 'Ta, love!', 1.8); for (const w of [...hosts, ...guests]) w.rig.playEmote('wave'); } },
    ];
    return {
      start() {
        for (const c of cues) c.done = false;
      },
      update(t: number, dt: number) {
        runCues(cues, t);
        // The biscuits arc gently over the wall to the guests' side.
        const k = smooth((t - 4) / 3);
        biscuits.position.set(-1 + k * 2, 1.5 + Math.sin(k * Math.PI) * 0.8, -2.2 + k * 4.2);
        biscuits.rotation.y = t * 0.8;
        const all = [...hosts, ...guests];
        idleAll(all, dt);
        faceAll(hosts, 0, 4);
        faceAll(guests, 0, -4);
      },
      dispose() {
        for (const w of [...hosts, ...guests]) w.rig.dispose();
      },
    };
  });
