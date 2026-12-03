// CN scenes B: traditions (lantern rise, dragon dance), food (round table).
// Movie shots, 6+ characters or animals each, one villager speaks per scene.
import * as THREE from 'three';
import type { SceneBuilder } from '../kit-types.ts';
import {
  Static, ballGeo, clay, crane, glow, groundDisc, idleAll, lookFor,
  lowAngle, orbit, pushIn, runCues, softDot, staged, tracking,
  type Cue, type Walker,
} from './cn-shared.ts';
import { makeCrane, makeDragon, makeRabbit } from './cn-animals.ts';

// traditions-0: lanterns rise over the old town. A family lets twelve
// lanterns go; the littlest one's wobbles, steadies, and climbs highest.
export const traditionsLanterns: SceneBuilder = (ctx) => {
  const DUR = 24;
  const shots = [
    lowAngle(0, 8, [-6, 0.8, 8], [0, 3.2, -2], 2.4),
    crane(8, 16, [0, 2.5, 0], 10, 15),
    orbit(16, DUR, [0, 4, -1], 13, -0.6, 0.9, 3.2),
  ];
  return staged(ctx, DUR, shots, (junk) => {
    groundDisc(ctx, junk, '#3a4a5a', '', false);
    const st = new Static();
    // old-town silhouette: whitewashed walls and grey tiles catch the lantern light
    st.box('#e8e0d0', [-6, 1.6, -9], [3.4, 3.2, 2.4]);
    st.cone('#6a6a76', [-6, 4.2, -9], 2.8, 1.8, 4, Math.PI / 4);
    st.box('#e8e0d0', [6, 1.4, -10], [4.2, 2.8, 2.4]);
    st.cone('#6a6a76', [6, 3.7, -10], 3.4, 1.8, 4, Math.PI / 4);
    st.box('#e8e0d0', [0, 2.2, -11], [2.6, 4.4, 1.2]); // gate tower
    st.box('#a03a28', [0, 1.1, -10.3], [1.4, 2.2, 0.2]); // its red doors
    st.cone('#6a6a76', [0, 5.2, -11], 2.4, 1.6, 4, Math.PI / 4);
    st.ball('#ff9a3c', [0, 3.2, -10.3], [0.35, 0.45, 0.35]); // gate lamp
    // plum tree, bare branches holding two lanterns
    st.cyl('#4a3630', [8.5, 1.1, 2.5], 0.14, 2.2, 7);
    st.cyl('#4a3630', [8.0, 2.4, 2.5], 0.07, 1.4, 6, 0, 0, 0.7);
    st.ball('#ff9a3c', [7.4, 2.9, 2.5], [0.22, 0.28, 0.22]);
    st.ball('#ff9a3c', [9.0, 2.6, 2.6], [0.22, 0.28, 0.22]);
    st.build(ctx.root, true, junk);

    // the moon over the roofline, placed to rise with the lanterns in frame
    const moonGeo = new THREE.CircleGeometry(2.6, 24);
    junk.push(moonGeo);
    const moon = new THREE.Mesh(moonGeo, glow('#fdf3d0', 1, { fog: false }));
    moon.position.set(6, 8, -20);
    moon.lookAt(0, 2, 10);
    ctx.root.add(moon);

    // twelve lanterns the family lets go (one instanced mesh, own material)
    const NL = 12;
    const lanMat = new THREE.MeshBasicMaterial({ color: '#ffb84c' });
    junk.push(lanMat);
    const lan = new THREE.InstancedMesh(ballGeo(1), lanMat, NL);
    junk.push(lan);
    ctx.root.add(lan);
    const seeds: number[] = [];
    for (let i = 0; i < NL; i++) seeds.push((i * 2.399) % 6.28);

    const rigs: Walker[] = [];
    const spots: [number, number, number][] = [[-2.2, 1.6, 0], [-0.7, 2.0, 1], [0.9, 2.0, 2], [2.3, 1.6, 3]];
    const famLooks = [1, 2, 17, 4];
    spots.forEach(([x, z], i) => {
      const rig = ctx.makeCharacter(lookFor(famLooks[i]!));
      rig.root.position.set(x, ctx.heightAt(x, z), z);
      // faces toward the road/camera: lanterns rise above them in frame
      rig.root.rotation.y = (i - 1.5) * 0.3;
      ctx.root.add(rig.root);
      rigs.push({ rig, speed: 1.5 });
    });
    const rabbits = [makeRabbit(0.9), makeRabbit(0.7)];
    rabbits[0]!.group.position.set(-3.4, 0, 3.2);
    rabbits[1]!.group.position.set(3.6, 0, 2.6);
    for (const r of rabbits) ctx.root.add(r.group);

    const m4 = new THREE.Matrix4();
    const cues: Cue[] = [
      { at: 2, run: () => ctx.say(rigs[2]!.rig, `${ctx.phrase.local} (${ctx.phrase.latin})`, 5) },
      {
        at: 9, run: () => {
          for (const w of rigs) w.rig.playEmote('cheer');
          ctx.sound('whoosh');
        },
      },
    ];
    return {
      rigs,
      start() { for (const c of cues) c.done = false; },
      update(t: number, dt: number) {
        runCues(cues, t);
        idleAll(rigs, dt);
        rabbits[0]!.update(t, dt, t > 6 && t < 12);
        rabbits[1]!.update(t, dt, t > 10 && t < 16);
        if (t > 6 && t < 12) rabbits[0]!.group.position.x += dt * 0.5;
        if (t > 10 && t < 16) rabbits[1]!.group.position.x -= dt * 0.45;
        // beginning: lanterns tremble in small hands; highlight: released, they climb
        for (let i = 0; i < NL; i++) {
          const sd = seeds[i]!;
          const handX = -2 + (i % 4) * 1.35, handZ = 1.4 + (i % 3) * 0.5;
          const k = THREE.MathUtils.clamp((t - 7 - (i % 4) * 0.7) / 6, 0, 1);
          const e = k * k * (3 - 2 * k);
          const wob = Math.sin(t * 3 + sd) * 0.12 * (1 - e);
          const x = handX + wob + e * Math.sin(sd + t * 0.5) * 2.2;
          const y = 1.5 + (1 - e) * Math.abs(Math.sin(t * 2 + sd)) * 0.1 + e * (4 + (i % 5) * 1.4 + t * 0.35);
          const z = handZ - e * (3 + (i % 4));
          m4.makeScale(0.3, 0.38, 0.3);
          m4.setPosition(x, Math.min(y, 16), z);
          lan.setMatrixAt(i, m4);
        }
        lan.instanceMatrix.needsUpdate = true;
        // moon glow breathes with the release
        moon.scale.setScalar(t > 8 && t < 16 ? 1.06 : 1);
      },
    };
  });
};

// traditions-1: the dragon dance winds through the old-town gate. Three
// carriers bounce the pearl-chaser around the drums while cranes circle.
export const traditionsDragon: SceneBuilder = (ctx) => {
  const DUR = 22;
  const shots = [
    tracking(0, 8, [0, 1.6, -2], 11, 9, 1.6),
    lowAngle(8, 15, [3.4, 1.0, 7.2], [-1.5, 2.0, -3], 1.0),
    crane(15, DUR, [0, 1.8, -2], 9, 14),
  ];
  return staged(ctx, DUR, shots, (junk) => {
    groundDisc(ctx, junk, '#b89a6a', '', false);
    const st = new Static();
    // old-town gate: red pillars, grey tile cap, drum pair
    for (const sx of [-2.2, 2.2]) {
      st.cyl('#a03a28', [sx, 1.7, -7], 0.28, 3.4, 10);
      st.box('#7a2a20', [sx, 0.15, -7], [0.9, 0.3, 0.9]);
    }
    st.box('#a8a8b0', [0, 3.9, -7], [6.2, 0.5, 2.0]);
    st.cone('#7d7d88', [0, 4.9, -7], 4.0, 1.6, 4, Math.PI / 4);
    st.ball('#ff9a3c', [-2.2, 3.2, -7], [0.2, 0.26, 0.2]);
    st.ball('#ff9a3c', [2.2, 3.2, -7], [0.2, 0.26, 0.2]);
    // two festival drums on stands
    for (const dx of [-4.6, 4.6]) {
      st.cyl('#a03a28', [dx, 0.7, 1.8], 0.45, 0.55, 12);
      st.box('#6b4a30', [dx, 0.3, 1.8], [1.0, 0.6, 1.0]);
    }
    st.build(ctx.root, true, junk);

    const dragon = makeDragon(3);
    ctx.root.add(dragon.group);
    // poles ride with the carriers (children of the rig roots; cached geo/mat)
    const poleGeo = new THREE.CylinderGeometry(0.03, 0.03, 2.1, 6);
    junk.push(poleGeo);
    const rigs: Walker[] = [];
    for (let i = 0; i < 3; i++) {
      const rig = ctx.makeCharacter(lookFor(i * 8 + 1));
      ctx.root.add(rig.root);
      const pole = new THREE.Mesh(poleGeo, clay('#6b4a30'));
      pole.position.set(0.25, 1.4, 0.15);
      rig.root.add(pole);
      rigs.push({ rig, speed: 1.7 });
    }
    const drummer = ctx.makeCharacter(lookFor(9));
    drummer.root.position.set(-4.6, 0, 3.0);
    drummer.root.rotation.y = Math.PI;
    ctx.root.add(drummer.root);
    rigs.push({ rig: drummer, speed: 1.4 });
    const cranes = [makeCrane(1.0), makeCrane(0.85)];
    for (const c of cranes) ctx.root.add(c.group);

    const cues: Cue[] = [
      { at: 2, run: () => ctx.say(drummer, `${ctx.phrase.local} (${ctx.phrase.latin})`, 5) },
      { at: 9, run: () => { drummer.playEmote('dance'); ctx.sound('win'); } },
    ];
    const trail = (a: number, r: number, h: number, out: THREE.Vector3): THREE.Vector3 =>
      out.set(Math.cos(a) * r, h, -2 + Math.sin(a) * r * 0.7);
    const tmp = new THREE.Vector3();
    return {
      rigs,
      start() { for (const c of cues) c.done = false; },
      update(t: number, dt: number) {
        runCues(cues, t);
        drummer.update(0, dt, 0);
        drummer.root.position.y = Math.abs(Math.sin(t * 5)) * 0.09;
        // the dragon winds a figure around the gate drums
        const w = t * 0.55;
        dragon.parts.forEach((part, i) => {
          const a = w - i * 0.42;
          trail(a, 3.6 - i * 0.15, 2.3 + Math.sin(t * 2.4 + i * 1.1) * 0.35, tmp);
          part.position.copy(tmp);
          part.rotation.y = -a;
          part.rotation.z = Math.sin(t * 2.4 + i * 1.1) * 0.25;
        });
        // carriers bounce beneath the first three segments, marching in place
        for (let i = 0; i < 3; i++) {
          const seg = dragon.parts[i + 1]!;
          const wlk = rigs[i]!;
          wlk.rig.root.position.set(seg.position.x, 0, seg.position.z + 0.4);
          wlk.rig.root.rotation.y = Math.atan2(
            Math.cos(w - (i + 1) * 0.42), Math.sin(w - (i + 1) * 0.42) * 0.7) + Math.PI / 2;
          wlk.rig.update(0, dt, 1.7);
        }
        cranes.forEach((c, i) => {
          const a = t * 0.3 + i * Math.PI;
          c.group.position.set(Math.cos(a) * 11, 8.5 + i, -4 + Math.sin(a) * 7);
          c.group.rotation.y = -a + Math.PI / 2;
          c.update(t, dt, false);
        });
      },
    };
  });
};

// food-0: dinner is round. The lazy susan spins, steam rises off the
// dumplings, the host pours with both hands, and the kid shares with a rabbit.
export const foodFeast: SceneBuilder = (ctx) => {
  const DUR = 24;
  const shots = [
    orbit(0, 8, [0, 1.0, 0], 9, -0.7, 0.8, 2.6),
    pushIn(8, 15, [0, 1.1, 0.5], 6.5, 3.8, 0.9, -0.6),
    crane(15, DUR, [0, 1, 0], 8, 12),
  ];
  return staged(ctx, DUR, shots, (junk) => {
    groundDisc(ctx, junk, '#b89a6a', '#8a6f45', false);
    const st = new Static();
    // round table, stools, steamer baskets, tea cups
    st.cyl('#8a4f2e', [0, 0.45, 0], 1.7, 0.12, 18);
    st.cyl('#6b3a22', [0, 0.22, 0], 0.25, 0.45, 10);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + 0.3;
      st.cyl('#7a5230', [Math.cos(a) * 2.5, 0.25, Math.sin(a) * 2.5], 0.3, 0.5, 8);
    }
    // steamer baskets stacked at the table side
    st.cyl('#d8b878', [-2.8, 0.25, -1.2], 0.45, 0.22, 12);
    st.cyl('#d8b878', [-2.8, 0.47, -1.2], 0.45, 0.22, 12);
    st.cyl('#d8b878', [-2.8, 0.69, -1.2], 0.45, 0.22, 12);
    // dumpling-board with pleated blobs ready for the pot
    st.box('#c8955c', [2.9, 0.55, -0.6], [1.1, 0.12, 0.8]);
    for (let i = 0; i < 6; i++) {
      st.ball('#f3e8d2', [2.6 + (i % 3) * 0.32, 0.68, -0.8 + Math.floor(i / 3) * 0.35], [0.13, 0.1, 0.13]);
    }
    st.cyl('#3a6ea5', [2.9, 0.75, 0.1], 0.14, 0.24, 10); // tea pot waiting
    st.build(ctx.root, true, junk);

    // the lazy susan: tray, dishes and dumplings merged into ONE turning mesh
    const susan = new THREE.Group();
    susan.position.set(0, 0.56, 0);
    const sst = new Static();
    sst.cyl('#a8763e', [0, 0, 0], 1.05, 0.06, 18);
    const dishCols = ['#c8352a', '#3f8a36', '#e8a13c', '#3a6ea5', '#f3e8d2', '#7a4a8a'];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      sst.cyl(dishCols[i]!, [Math.cos(a) * 0.62, 0.08, Math.sin(a) * 0.62], 0.2, 0.1, 10);
      sst.ball('#f7efdc', [Math.cos(a) * 0.62, 0.16, Math.sin(a) * 0.62], [0.11, 0.08, 0.11]);
    }
    sst.build(susan, true, junk);
    ctx.root.add(susan);

    // dumpling steam: a small soft puff that breathes with the feast
    const steamMat = new THREE.MeshBasicMaterial({
      map: softDot(), color: '#ffffff', transparent: true, opacity: 0.3, depthWrite: false,
    });
    junk.push(steamMat);
    const steam = new THREE.Mesh(ballGeo(1), steamMat);
    steam.position.set(0, 1.1, 0);
    steam.scale.setScalar(0.3);
    ctx.root.add(steam);

    const rigs: Walker[] = [];
    const host = ctx.makeCharacter(lookFor(4));
    host.root.position.set(-2.4, 0, 1.4);
    host.root.rotation.y = Math.PI * 0.85;
    ctx.root.add(host.root);
    rigs.push({ rig: host, speed: 1.5 });
    const seats: [number, number][] = [[1.8, 1.8], [2.5, -0.9], [-0.4, -2.6]];
    seats.forEach(([x, z], i) => {
      const rig = ctx.makeCharacter(lookFor(i * 3 + 2));
      rig.root.position.set(x, 0, z);
      rig.root.rotation.y = Math.atan2(-x, -z);
      rig.playEmote('sit');
      ctx.root.add(rig.root);
      rigs.push({ rig, speed: 1.2 });
    });
    const rabbit = makeRabbit(0.85);
    rabbit.group.position.set(1.1, 0, 1.1);
    ctx.root.add(rabbit.group);
    const crane0 = makeCrane(0.9);
    ctx.root.add(crane0.group);

    const cues: Cue[] = [
      { at: 3, run: () => ctx.say(host, `${ctx.phrase.local} (${ctx.phrase.latin})`, 5) },
      {
        at: 11, run: () => {
          // the peanut! the kid finds it and the whole table cheers
          rigs[3]!.rig.playEmote('cheer');
          host.playEmote('wave');
          ctx.sound('win');
        },
      },
    ];
    return {
      rigs,
      start() { for (const c of cues) c.done = false; },
      update(t: number, dt: number) {
        runCues(cues, t);
        idleAll(rigs, dt);
        rabbit.update(t, dt, false);
        // lazy susan turns; steam rises and blooms at the peanut moment
        susan.rotation.y = t * (t > 10 && t < 14 ? 1.4 : 0.35);
        const bloom = t > 10 && t < 14 ? 1 : 0;
        steam.position.y = 1.0 + ((t * 0.5) % 0.5);
        steam.scale.setScalar(0.22 + ((t * 0.5) % 0.5) * 0.25 + bloom * 0.12);
        // host pours with both hands, leaning in
        host.root.rotation.x = 0.12 + Math.sin(t * 1.2) * 0.04;
        // crane crosses with a blessing on the feast
        crane0.group.position.set(-13 + (t / DUR) * 26, 8.5, -7);
        crane0.group.rotation.y = Math.PI / 2;
        crane0.update(t, dt, false);
      },
    };
  });
};
