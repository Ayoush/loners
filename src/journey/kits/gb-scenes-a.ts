// GB scenes A: welcome (sheep drift, pier parade), languages, diversity
// (carnival) and traditions (morris, bonfire night). Each scene stages 6+
// figures with a beginning, a highlight and a calm end, plus 2-4 movie shots.
import * as THREE from 'three';
import type { SceneBuilder } from '../kit-types.ts';
import type { SceneCtx } from '../kit-types.ts';
import { makeSheep, makeGull } from './gb-animals.ts';
import type { Animal } from './gb-animals.ts';
import {
  cart, catherineWheel, bonfire, bunting, dryStoneWall, maypole,
  phoneBox, postBox, steelDrum,
} from './gb-props.ts';
import {
  clay, crane, glide, idleAll, lineUp, makeScene, orbit, pushIn, rack,
  runCues, smooth, tracking, walkTo, faceAll, Cue,
} from './gb-shared.ts';

/** Sheep drift through a wall gap, collie weaving, shepherds waving. */
export const welcomeSheep: SceneBuilder = (ctx: SceneCtx) =>
  makeScene(ctx, 18, [
    tracking(0, 6, [0, 1.2, -2], 12, 7),
    tracking(6, 12, [2, 1, -3], 9, 7),
    pushIn(12, 18, [4, 0.8, -3], 9, 5.5, 1.2),
  ], () => {
    const wallL = dryStoneWall(7);
    wallL.position.set(-5.5, ctx.heightAt(-5.5, -6), -6);
    const wallR = dryStoneWall(7);
    wallR.position.set(5.5, ctx.heightAt(5.5, -6), -6);
    ctx.root.add(wallL, wallR);
    const sheep: Animal[] = [];
    for (let i = 0; i < 7; i++) {
      const s = makeSheep(0.85 + (i % 3) * 0.12);
      ctx.root.add(s.group);
      sheep.push(s);
    }
    const collie = ctx.makeCharacter({ base: 'dog', coat: '#2b2b26', hat: 'none', skin: '#f3e6cf' });
    ctx.root.add(collie.root);
    const kids = lineUp(ctx, 2, { z: 2, spread: 4 });
    // Crooks for the shepherds.
    for (const k of kids) {
      const crook = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.6, 6), clay('#6b4a30'));
      crook.position.set(0.45, 0.8, 0.1);
      k.rig.root.add(crook);
    }
    const paths = sheep.map((_, i) => ({
      z: -4 + (i % 3) * 1.2 - i * 0.15,
      off: i * 1.6,
      speed: 1.1 + (i % 2) * 0.15,
    }));
    const x0 = -11, x1 = 11;
    const cues: Cue[] = [
      { at: 1.5, run: () => ctx.say(kids[0].rig, ctx.phrase.local, 2.5) },
      { at: 2, run: () => { kids[0].rig.playEmote('wave'); kids[1].rig.playEmote('wave'); } },
      { at: 13, run: () => { kids[0].rig.playEmote('cheer'); kids[1].rig.playEmote('cheer'); } },
    ];
    return {
      start() {
        for (const c of cues) c.done = false;
        ctx.sound('join');
      },
      update(t: number, dt: number) {
        runCues(cues, t);
        // Beginning: the flock streams in from the left meadow.
        for (let i = 0; i < sheep.length; i++) {
          const s = sheep[i], p = paths[i]!;
          const x = x0 + (x1 - x0) * smooth((t * p.speed - p.off) / 14);
          const cx = Math.max(x0, Math.min(x1, x));
          s.group.position.set(cx, ctx.heightAt(cx, p.z), p.z);
          s.group.rotation.y = Math.PI / 2 + Math.sin(t * 0.9 + i) * 0.15;
          const walking = t * p.speed - p.off > 0 && cx < x1 - 0.2;
          s.update(t, dt, walking);
        }
        // Highlight: the collie dashes figure-eights around the flock.
        const cx = Math.sin(t * 0.9) * 6, cz = -3 + Math.cos(t * 1.7) * 2.5;
        collie.root.position.set(cx, ctx.heightAt(cx, cz), cz);
        collie.root.rotation.y = Math.atan2(Math.cos(t * 0.9) * 6, -Math.sin(t * 1.7) * 2.5);
        collie.update(t, dt, 3.2);
        idleAll(kids, dt);
        faceAll(kids, 0, 8);
      },
      dispose() {
        for (const w of kids) w.rig.dispose();
        collie.dispose();
      },
    };
  });

/** Pier parade: ice-cream cart, wheeling gulls, one steals the show. */
export const welcomePier: SceneBuilder = (ctx: SceneCtx) =>
  makeScene(ctx, 16, [
    glide(0, 5, [-9, 1.4, 9], [0, 1.2, -2], [-4, 1.1, 8], [1, 1.4, -3]),
    orbit(5, 11, [0, 1.2, 0.5], 10.5, 0.6, 1.6, 2.6),
    pushIn(11, 16, [0, 1.2, 1], 8, 4.5, 1.4),
  ], () => {
    const ice = cart('#fbf4e4', '#c8102e');
    ice.position.set(-4, ctx.heightAt(-4, -5), -5);
    ice.rotation.y = 0.4;
    ctx.root.add(ice);
    const kids = lineUp(ctx, 5, { z: 1, spread: 9 });
    // Ice-cream cones in hand for three of them.
    kids.slice(0, 3).forEach((k) => {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.16, 8), clay('#d9a05e'));
      cone.position.set(0.32, 0.95, 0.15);
      cone.rotation.x = Math.PI;
      const scoop = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), clay('#f4a8c8'));
      scoop.position.set(0.32, 1.05, 0.15);
      k.rig.root.add(cone, scoop);
    });
    const gulls: Animal[] = [];
    for (let i = 0; i < 4; i++) {
      const g = makeGull(1 + (i % 2) * 0.2);
      ctx.root.add(g.group);
      gulls.push(g);
    }
    const cues: Cue[] = [
      { at: 1, run: () => ctx.say(kids[2].rig, ctx.phrase.local, 2.5) },
      // Highlight: a gull swoops at the middle child's cone; all laugh.
      { at: 7.5, run: () => { kids[2].rig.playEmote('cheer'); ctx.sound('win'); } },
      { at: 8, run: () => { for (const k of kids) if (k !== kids[2]) k.rig.playEmote('dance'); } },
      { at: 12.5, run: () => { for (const k of kids) k.rig.playEmote('wave'); } },
    ];
    return {
      start() {
        for (const c of cues) c.done = false;
        ctx.sound('join');
      },
      update(t: number, dt: number) {
        runCues(cues, t);
        for (let i = 0; i < gulls.length; i++) {
          const g = gulls[i];
          // Four wheel overhead; the bold one dives at the cones mid-scene.
          if (i === 0) {
            const dive = Math.exp(-Math.pow((t - 7.5) * 1.4, 2));
            const a = t * 0.7;
            g.group.position.set(
              Math.sin(a) * 6 * (1 - dive) + 0.2 * dive,
              5.5 - dive * 4.0,
              Math.cos(a * 0.8) * 5 - 2 + dive * 2.6); // dives at the cones
            g.group.rotation.y = Math.atan2(Math.cos(a) * 6, -Math.sin(a * 0.8) * 5);
          } else {
            const a = t * (0.4 + i * 0.07) + i * 1.7;
            g.group.position.set(Math.sin(a) * (5 + i), 4.5 + Math.sin(t * 0.8 + i) * 0.8, Math.cos(a) * 4.5 - 2);
            g.group.rotation.y = a + Math.PI / 2;
          }
          g.update(t, dt, true);
        }
        idleAll(kids, dt);
        faceAll(kids, 0, 10);
      },
      dispose() {
        for (const k of kids) k.rig.dispose();
      },
    };
  });

/** Six hellos: villagers greet in English, Welsh, Gaelic, Punjabi, Polish. */
export const languagesHellos: SceneBuilder = (ctx: SceneCtx) =>
  makeScene(ctx, 20, [
    crane(0, 6, [0, 1, 0]),
    tracking(6, 14, [0, 1.1, -1], 9, 8),
    orbit(14, 20, [0, 1.2, 0], 6.5, -0.5, 0.7, 2.0),
  ], () => {
    const box = phoneBox();
    box.position.set(-3.4, ctx.heightAt(-3.4, -5), -5);
    ctx.root.add(box);
    const post = postBox();
    post.position.set(3.4, ctx.heightAt(3.4, -5), -5);
    ctx.root.add(post);
    const greets = ['Hello, love!', 'Bore da!', 'Madainn mhath!', 'Sat sri akaal!', 'Cześć!', ctx.phrase.local + '!'];
    const folks = lineUp(ctx, 6, { z: -1, spread: 11 });
    const cues: Cue[] = greets.map((g, i) => ({
      at: 1 + i * 1.8,
      run: () => {
        const w = folks[i]!;
        w.rig.playEmote('wave');
        ctx.say(w.rig, g, 1.6);
        ctx.sound('chat');
      },
    }));
    cues.push({ at: 13, run: () => { for (const w of folks) w.rig.playEmote('cheer'); ctx.sound('win'); } });
    return {
      start() {
        for (const c of cues) c.done = false;
      },
      update(t: number, dt: number) {
        runCues(cues, t);
        // Each greeter steps forward for their line, then rejoins the line.
        for (let i = 0; i < folks.length; i++) {
          const w = folks[i]!;
          const base = -5.5 + i * (11 / 5); // matches lineUp spread 11
          const mine = t - (1 + i * 1.8);
          const step = mine > 0 && mine < 2.2 ? Math.sin((mine / 2.2) * Math.PI) * 1.6 : 0;
          walkTo(w, dt, base, -1 + step, 0);
        }
      },
      dispose() {
        for (const w of folks) w.rig.dispose();
      },
    };
  });

/** Carnival on the green: steel drums, dancers, confetti burst. */
export const diversityCarnival: SceneBuilder = (ctx: SceneCtx) =>
  makeScene(ctx, 20, [
    orbit(0, 7, [0, 1.2, 0], 10, -0.6, 0.5, 2.4),
    tracking(7, 14, [0, 1.2, 0], 7, 7, 1.1),
    crane(14, 20, [0, 1, 0]),
  ], () => {
    for (const z of [-6, 3]) {
      const b = bunting(16, 3.6);
      b.position.set(0, ctx.heightAt(0, z), z);
      ctx.root.add(b);
    }
    const drums: THREE.Group[] = [];
    const players = lineUp(ctx, 3, { z: -3.5, spread: 6 });
    for (let i = 0; i < 3; i++) {
      const d = steelDrum(['#f2a33a', '#2f8a9a', '#c8102e'][i % 3]!);
      const p = players[i]!.rig.root.position;
      d.position.set(p.x, ctx.heightAt(p.x, p.z + 0.8), p.z + 0.8);
      ctx.root.add(d);
      drums.push(d);
    }
    const dancers = lineUp(ctx, 3, { z: 2, spread: 8 });
    // Confetti: one Points cloud, burst at the highlight, then rain.
    const N = 160;
    const pos = new Float32Array(N * 3);
    const vel = new Float32Array(N * 3);
    const seedPos = (i: number, burst: boolean) => {
      pos[i * 3] = (Math.random() - 0.5) * 10;
      pos[i * 3 + 1] = burst ? 4 + Math.random() * 3 : Math.random() * 6;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 8 - 1;
      vel[i * 3] = (Math.random() - 0.5) * 0.6;
      vel[i * 3 + 1] = -0.6 - Math.random() * 0.8;
      vel[i * 3 + 2] = (Math.random() - 0.5) * 0.6;
    };
    for (let i = 0; i < N; i++) seedPos(i, false);
    const cg = new THREE.BufferGeometry();
    cg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const confetti = new THREE.Points(cg, new THREE.PointsMaterial({
      color: '#f2a33a', size: 0.12, transparent: true, opacity: 0.95, depthWrite: false,
    }));
    ctx.root.add(confetti);
    const cues: Cue[] = [
      { at: 1, run: () => ctx.say(players[0].rig, ctx.phrase.local, 2) },
      { at: 2, run: () => { for (const d of dancers) d.rig.playEmote('dance'); } },
      // Highlight: confetti cannon + everybody cheers.
      { at: 8.5, run: () => {
        for (let i = 0; i < N; i++) seedPos(i, true);
        for (const d of dancers) d.rig.playEmote('cheer');
        for (const p of players) p.rig.playEmote('cheer');
        ctx.sound('win');
      } },
    ];
    return {
      start() {
        for (const c of cues) c.done = false;
      },
      update(t: number, dt: number) {
        runCues(cues, t);
        const p = cg.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < N; i++) {
          let y = p.getY(i) + vel[i * 3 + 1]! * dt;
          if (y < 0.05) { seedPos(i, false); y = 6; }
          p.setXYZ(i, p.getX(i) + vel[i * 3]! * dt + Math.sin(t * 3 + i) * 0.15 * dt, y, p.getZ(i) + vel[i * 3 + 2]! * dt);
        }
        p.needsUpdate = true;
        // Drummers bob; dancers circle the drums from the highlight on.
        idleAll(players, dt);
        for (let i = 0; i < dancers.length; i++) {
          const d = dancers[i]!;
          if (t > 9) {
            const a = t * 0.5 + (i / dancers.length) * Math.PI * 2;
            walkTo(d, dt, Math.sin(a) * 3.5, -1 + Math.cos(a) * 2.5);
          } else idleAll([d], dt);
        }
        faceAll(players, 0, 8);
      },
      dispose() {
        for (const w of [...players, ...dancers]) w.rig.dispose();
        cg.dispose();
        (confetti.material as THREE.Material).dispose();
      },
    };
  });

/** Morris dancers weave ribbons round the maypole. */
export const traditionsMorris: SceneBuilder = (ctx: SceneCtx) =>
  makeScene(ctx, 20, [
    crane(0, 6, [0, 1, 0]),
    orbit(6, 14, [0, 1.6, 0], 8, 0.2, 1.5, 2.0),
    rack(14, 20, [0, 2.2, 7.5], [0, 2.6, 0]),
  ], () => {
    const { group: pole, top } = maypole();
    pole.position.set(0, ctx.heightAt(0, -2), -2);
    ctx.root.add(pole);
    const whites = lineUp(ctx, 5, { z: 1, spread: 9 }).map((w, i) => {
      // Morris whites: cream coats, no hats but one.
      const look = { base: (['kid', 'fisher', 'sailor', 'grandma'] as const)[i % 4], coat: '#f3e6cf', hat: i === 0 ? '#2f6b4f' : 'none', skin: ['#f3e6cf', '#e8c39a', '#c98d5e'][i % 3]! };
      ctx.root.remove(w.rig.root);
      w.rig.dispose();
      const rig = ctx.makeCharacter(look);
      const p = w.rig.root.position;
      rig.root.position.copy(p);
      ctx.root.add(rig.root);
      return { rig, speed: 1.8 };
    });
    const squeeze = ctx.makeCharacter({ base: 'fisher', coat: '#7a4a3a', hat: 'none', skin: '#e8c39a' });
    squeeze.root.position.set(4.5, ctx.heightAt(4.5, -5), -5);
    squeeze.root.rotation.y = -0.6;
    ctx.root.add(squeeze.root);
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.3, 0.2), clay('#c8102e'));
    box.position.set(0, 1.0, 0.3);
    squeeze.root.add(box);
    const cues: Cue[] = [
      { at: 1, run: () => { ctx.say(whites[0].rig, ctx.phrase.local, 2); squeeze.playEmote('dance'); } },
      // Highlight: the weave tightens, ribbons wind, all cheer.
      { at: 9, run: () => { for (const w of whites) w.rig.playEmote('cheer'); ctx.sound('win'); } },
      { at: 16, run: () => { for (const w of whites) w.rig.playEmote('wave'); } },
    ];
    return {
      start() {
        for (const c of cues) c.done = false;
      },
      update(t: number, dt: number) {
        runCues(cues, t);
        top.rotation.y = t * (t > 9 && t < 15 ? 1.6 : 0.5); // ribbons wind in the highlight
        for (let i = 0; i < whites.length; i++) {
          const w = whites[i]!;
          const a = t * 0.55 + (i / whites.length) * Math.PI * 2;
          const r = 2.6 + Math.sin(t * 0.9 + i) * (t > 9 && t < 15 ? 1.1 : 0.5);
          walkTo(w, dt, Math.sin(a) * r, -2 + Math.cos(a) * r, Math.atan2(Math.cos(a), -Math.sin(a)));
        }
        squeeze.update(0, dt, 0);
      },
      dispose() {
        for (const w of whites) w.rig.dispose();
        squeeze.dispose();
      },
    };
  });

/** Bonfire night: bonfire, Catherine wheel, sparklers, sky pops. */
export const traditionsBonfire: SceneBuilder = (ctx: SceneCtx) =>
  makeScene(ctx, 22, [
    glide(0, 6, [-8, 1.6, 8], [0, 1.5, -2], [-4, 1.2, 7], [0, 1.8, -2]),
    orbit(6, 14, [0, 1.8, -1], 8.5, -0.4, 0.8, 1.8),
    crane(14, 22, [0, 1.4, -1]),
  ], () => {
    const { group: fire, flame, sparks } = bonfire();
    fire.position.set(0, ctx.heightAt(0, -3), -3);
    ctx.root.add(fire);
    const { group: wheelG, wheel } = catherineWheel();
    wheelG.position.set(-4.5, ctx.heightAt(-4.5, -4), -4);
    wheelG.rotation.y = 0.7;
    ctx.root.add(wheelG);
    const folks = lineUp(ctx, 5, { z: 2.5, spread: 9 });
    // Sparklers in hand: stick + glow sprite.
    const glows: THREE.Sprite[] = [];
    const glowTex = sparkTexture();
    for (const w of folks) {
      const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.5, 5), clay('#8a8a80'));
      stick.position.set(0.32, 1.05, 0.15);
      stick.rotation.z = 0.4;
      const sm = new THREE.SpriteMaterial({ map: glowTex, color: '#ffe89a', transparent: true, depthWrite: false });
      const sp = new THREE.Sprite(sm);
      sp.scale.set(0.5, 0.5, 1);
      sp.position.set(0.42, 1.28, 0.15);
      w.rig.root.add(stick, sp);
      glows.push(sp);
    }
    // One Points cloud reused for three sky pops.
    const N = 90;
    const pos = new Float32Array(N * 3);
    const vel = new Float32Array(N * 3);
    const burst = (cx: number, cy: number, cz: number) => {
      for (let i = 0; i < N; i++) {
        const a = Math.random() * Math.PI * 2, b = Math.random() * Math.PI - Math.PI / 2;
        const sp = 2.5 + Math.random() * 2;
        pos[i * 3] = cx; pos[i * 3 + 1] = cy; pos[i * 3 + 2] = cz;
        vel[i * 3] = Math.cos(a) * Math.cos(b) * sp;
        vel[i * 3 + 1] = Math.sin(b) * sp;
        vel[i * 3 + 2] = Math.sin(a) * Math.cos(b) * sp;
      }
    };
    burst(0, 30, -20); // parked overhead until the highlight
    const fg = new THREE.BufferGeometry();
    fg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const fw = new THREE.Points(fg, new THREE.PointsMaterial({ color: '#ffd257', size: 0.16, transparent: true, opacity: 0.95, depthWrite: false }));
    ctx.root.add(fw);
    const cues: Cue[] = [
      { at: 1, run: () => ctx.say(folks[0].rig, ctx.phrase.local, 2) },
      { at: 4, run: () => { folks[1].rig.playEmote('wave'); folks[3].rig.playEmote('wave'); } },
      // Highlight: Catherine wheel spins up, three sky pops bloom.
      { at: 9, run: () => { burst(-3, 6.5, -5); ctx.sound('win'); } },
      { at: 11.5, run: () => { burst(3, 7, -6); ctx.sound('win'); } },
      { at: 14, run: () => { burst(0, 6, -4); for (const w of folks) w.rig.playEmote('cheer'); ctx.sound('win'); } },
    ];
    let wheelSpeed = 2;
    return {
      start() {
        for (const c of cues) c.done = false;
        wheelSpeed = 2;
      },
      update(t: number, dt: number) {
        runCues(cues, t);
        wheelSpeed = t > 8 && t < 16 ? 14 : 2; // spins up for the highlight
        wheel.rotation.z += wheelSpeed * dt;
        flame.scale.set(1 + Math.sin(t * 9) * 0.08, 1 + Math.sin(t * 12) * 0.15, 1);
        const sp = sparks.geometry.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < sp.count; i++) {
          let y = sp.getY(i) + dt * (1 + (i % 3) * 0.5);
          if (y > 2.4) y = 0;
          sp.setY(i, y);
        }
        sp.needsUpdate = true;
        const p = fg.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < N; i++) {
          vel[i * 3 + 1]! -= 2.2 * dt;
          p.setXYZ(i, p.getX(i) + vel[i * 3]! * dt, Math.max(0.1, p.getY(i) + vel[i * 3 + 1]! * dt), p.getZ(i) + vel[i * 3 + 2]! * dt);
        }
        p.needsUpdate = true;
        for (let i = 0; i < glows.length; i++) {
          const s = 0.4 + Math.abs(Math.sin(t * 7 + i * 2)) * 0.35;
          glows[i]!.scale.set(s, s, 1);
        }
        idleAll(folks, dt);
        faceAll(folks, 0, -3);
      },
      dispose() {
        for (const w of folks) w.rig.dispose();
        fg.dispose();
        (fw.material as THREE.Material).dispose();
        (sparks.geometry as THREE.BufferGeometry).dispose();
        (sparks.material as THREE.Material).dispose();
        glowTex.dispose();
      },
    };
  });

let sparkTex: THREE.CanvasTexture | null = null;
function sparkTexture(): THREE.CanvasTexture {
  if (sparkTex) return sparkTex;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g2 = c.getContext('2d')!;
  const grad = g2.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, 'rgba(255,240,200,1)');
  grad.addColorStop(0.4, 'rgba(255,200,100,0.8)');
  grad.addColorStop(1, 'rgba(255,160,60,0)');
  g2.fillStyle = grad;
  g2.fillRect(0, 0, 64, 64);
  sparkTex = new THREE.CanvasTexture(c);
  sparkTex.colorSpace = THREE.SRGBColorSpace;
  return sparkTex;
}
