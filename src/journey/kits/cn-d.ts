// CN scenes D: world (moon soil for everyone), beliefs (teachers light young
// minds), hospitality (two hands, one cup). Movie shots, 6+ characters or
// animals each, one villager speaks.
import * as THREE from 'three';
import type { SceneBuilder } from '../kit-types.ts';
import {
  Static, ballGeo, clay, crane, glow, groundDisc, idleAll, lookFor,
  lowAngle, orbit, pushIn, runCues, staged, tracking,
  type Cue, type Walker,
} from './cn-shared.ts';
import { makeCrane, makePanda, makeRabbit } from './cn-animals.ts';

// world-0: moon soil for everyone. Under a big friendly moon, scientists and
// kids pass a glowing vial of far-side soil hand to hand around the dish.
export const worldMoon: SceneBuilder = (ctx) => {
  const DUR = 22;
  const shots = [
    crane(0, 8, [0, 1.2, 0], 10, 16),
    orbit(8, 15, [0, 1.4, -1], 8, -0.5, 1.1, 2.4),
    lowAngle(15, DUR, [4, 0.8, 6], [-1, 3.0, -4], 1.6),
  ];
  return staged(ctx, DUR, shots, (junk) => {
    groundDisc(ctx, junk, '#3a4a5a', '', false);
    const st = new Static();
    // observatory platform, a tilted dish bowl on its mount, the little lander
    st.cyl('#8a8a8e', [0, 0.15, -3], 3.0, 0.3, 16);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      st.ball('#e8b83c', [Math.cos(a) * 2.9, 0.32, -3 + Math.sin(a) * 2.9], [0.12, 0.12, 0.12]);
    }
    st.cyl('#6a6a6e', [-2.5, 0.8, -5], 0.3, 1.6, 8);
    st.cone('#c8ccd2', [-2.5, 2.2, -5], 1.2, 0.6, 14, 0.3, Math.PI, 0); // dish, mouth to the sky
    st.cyl('#e8b83c', [-2.5, 2.7, -4.7], 0.05, 0.5, 6); // feed mast
    // Chang'e's shoebox lander: gold box, four legs, a small dish
    st.box('#c8953c', [3.2, 0.7, -4.5], [0.7, 0.7, 0.7]);
    for (const [lx, lz] of [[2.8, -4.2], [3.6, -4.2], [2.8, -4.8], [3.6, -4.8]] as const) {
      st.cyl('#8a8a8e', [lx, 0.3, lz], 0.05, 0.7, 6);
    }
    st.ball('#e8ecef', [3.2, 1.25, -4.5], [0.25, 0.25, 0.12]);
    // gift crates from partner countries, ribboned
    st.box('#3a6ea5', [-3.6, 0.3, 0.5], [0.8, 0.6, 0.8]);
    st.box('#c8352a', [-3.6, 0.65, 0.5], [0.84, 0.1, 0.84]);
    st.box('#3f8a36', [3.8, 0.25, 0.8], [0.7, 0.5, 0.7]);
    st.build(ctx.root, true, junk);

    // the big friendly moon, looming over the platform so every shot finds it
    const moonGeo = ballGeo(2);
    const moon = new THREE.Mesh(moonGeo, glow('#fdf3d0', 1, { fog: false }));
    moon.position.set(0, 7.5, -25);
    moon.scale.setScalar(3);
    ctx.root.add(moon);
    // stars: one Points cloud
    const starGeo = new THREE.BufferGeometry();
    {
      const n = 160;
      const arr = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const r = 60 + (i % 7) * 12;
        arr[i * 3] = Math.cos(a) * r;
        arr[i * 3 + 1] = 12 + ((i * 37) % 40);
        arr[i * 3 + 2] = Math.sin(a) * r - 20;
      }
      starGeo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    }
    junk.push(starGeo);
    const starMat = new THREE.PointsMaterial({ color: '#fff8e0', size: 0.5, sizeAttenuation: true, fog: false });
    junk.push(starMat);
    ctx.root.add(new THREE.Points(starGeo, starMat));

    // the vial of far-side soil, glowing softly as it travels
    const vial = new THREE.Mesh(ballGeo(1), glow('#9fe8ff', 1));
    vial.scale.set(0.09, 0.13, 0.09);
    ctx.root.add(vial);

    const rigs: Walker[] = [];
    const moonLooks = [1, 9, 17, 25];
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.4;
      const rig = ctx.makeCharacter(lookFor(moonLooks[i]!));
      rig.root.position.set(Math.cos(a) * 3.4, 0, -1 + Math.sin(a) * 2.6);
      rig.root.rotation.y = Math.atan2(-Math.cos(a) * 3.4, 1 + Math.sin(a) * 2.6);
      ctx.root.add(rig.root);
      rigs.push({ rig, speed: 1.3 });
    }
    const rabbits = [makeRabbit(0.9), makeRabbit(0.7)];
    rabbits[0]!.group.position.set(-4.6, 0, 1.6);
    rabbits[1]!.group.position.set(4.4, 0, 2.0);
    for (const r of rabbits) ctx.root.add(r.group);

    const cues: Cue[] = [
      { at: 2, run: () => ctx.say(rigs[0]!.rig, `${ctx.phrase.local} (${ctx.phrase.latin})`, 5) },
      {
        at: 12, run: () => {
          for (const w of rigs) w.rig.playEmote('cheer');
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
        rabbits[0]!.update(t, dt, false);
        rabbits[1]!.update(t, dt, false);
        // the vial travels the circle hand to hand, held high at the highlight
        const a = 0.4 + (t / DUR) * Math.PI * 2;
        const high = t > 10 && t < 15 ? 0.5 : 0;
        vial.position.set(Math.cos(a) * 3.4, 1.35 + high + Math.sin(t * 2) * 0.05, -1 + Math.sin(a) * 2.6);
        moon.scale.setScalar(t > 10 && t < 15 ? 3.2 : 3);
      },
    };
  });
};

// beliefs-0: teachers light young minds. Four kids bow one by one to their
// teacher with fruit and flowers; she answers with joined palms.
export const beliefsTeacher: SceneBuilder = (ctx) => {
  const DUR = 20;
  const shots = [
    tracking(0, 7, [0, 1.0, 0], 9, 7, 1.5),
    // side-on to the bow line: each kid dips in turn, teacher answers
    tracking(7, 14, [-0.5, 0.9, -0.8], 8, 6, 1.3),
    crane(14, DUR, [0, 1, 0], 8, 13),
  ];
  return staged(ctx, DUR, shots, (junk) => {
    groundDisc(ctx, junk, '#7aa858', '', false);
    const st = new Static();
    // school gate with its tile cap, a scholar tree, desks with books
    for (const sx of [-2.5, 2.5]) st.cyl('#8a4f2e', [sx, 1.2, -6], 0.16, 2.4, 8);
    st.box('#fbf4e4', [0, 2.3, -6], [5.6, 0.7, 0.3]);
    st.cone('#3f3f46', [0, 3.0, -6], 3.4, 0.9, 4, Math.PI / 4);
    st.ball('#ff9a3c', [-2.5, 1.9, -6], [0.18, 0.24, 0.18]);
    st.ball('#ff9a3c', [2.5, 1.9, -6], [0.18, 0.24, 0.18]);
    st.cyl('#5a4030', [-6, 1.2, -2], 0.18, 2.4, 8);
    st.ball('#3f8a36', [-6, 3.0, -2], [1.6, 1.1, 1.6]);
    for (let i = 0; i < 3; i++) {
      const x = -1.6 + i * 1.6;
      st.box('#8a6a44', [x, 0.35, 3.6], [1.1, 0.7, 0.6]);
      st.box('#fbf4e4', [x - 0.2, 0.75, 3.6], [0.35, 0.06, 0.45]);
      st.box('#c8352a', [x + 0.25, 0.75, 3.6], [0.3, 0.06, 0.4]);
    }
    // gift baskets: woven base, fruit and flower balls heaped high
    const gifts: [number, number][] = [[-1.2, 0.2], [0.2, -0.2], [1.6, 0.3]];
    for (const [gx, gz] of gifts) {
      st.cyl('#a8763e', [gx, 0.15, gz], 0.3, 0.3, 10);
      st.ball('#e8642e', [gx - 0.12, 0.36, gz], [0.12, 0.1, 0.12]);
      st.ball('#c22f4a', [gx + 0.1, 0.38, gz + 0.05], [0.11, 0.1, 0.11]);
      st.ball('#f2b134', [gx, 0.44, gz - 0.08], [0.11, 0.1, 0.11]);
    }
    st.build(ctx.root, true, junk);

    const rigs: Walker[] = [];
    const teacher = ctx.makeCharacter(lookFor(17));
    teacher.root.position.set(0, 0, -2.6);
    teacher.root.rotation.y = 0;
    ctx.root.add(teacher.root);
    rigs.push({ rig: teacher, speed: 1.2 });
    const kids: Walker[] = [];
    const kidLooks = [1, 9, 25];
    for (let i = 0; i < 3; i++) {
      const rig = ctx.makeCharacter(lookFor(kidLooks[i]!));
      const x = -2.4 + i * 2.4;
      rig.root.position.set(x, 0, 1.2);
      rig.root.rotation.y = Math.PI;
      ctx.root.add(rig.root);
      const w = { rig, speed: 1.5 };
      kids.push(w);
      rigs.push(w);
    }
    const rabbits = [makeRabbit(0.8), makeRabbit(0.65)];
    rabbits[0]!.group.position.set(3.8, 0, 1.8);
    rabbits[1]!.group.position.set(-4.0, 0, 2.2);
    for (const r of rabbits) ctx.root.add(r.group);

    const cues: Cue[] = [
      { at: 2, run: () => ctx.say(teacher, `${ctx.phrase.local} (${ctx.phrase.latin})`, 5) },
      {
        at: 11, run: () => {
          teacher.playEmote('namaste');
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
        rabbits[0]!.update(t, dt, false);
        rabbits[1]!.update(t, dt, false);
        // beginning: kids fidget in line; highlight: each bows in turn, low and true
        kids.forEach((w, i) => {
          const at = 7 + i * 1.6;
          const k = THREE.MathUtils.clamp((t - at) / 1.2, 0, 1);
          const bow = k < 0.5 ? k * 2 : (1 - k) * 2;
          w.rig.root.rotation.x = Math.max(0, bow) * 0.7;
          w.rig.root.position.z = 1.2 - Math.max(0, bow) * 0.3;
        });
        if (t > 12) teacher.root.rotation.x = 0.15;
        else teacher.root.rotation.x = 0;
      },
    };
  });
};

// hospitality-0: two hands, one cup. In a red-doored courtyard the host pours
// with both hands, the guest sips, the rabbit gets a dumpling, all is well.
export const hospitalityTea: SceneBuilder = (ctx) => {
  const DUR = 22;
  const shots = [
    pushIn(0, 8, [0, 1.1, 1.5], 7, 3.0, 0.7, -0.5),
    orbit(8, 15, [0, 1.0, 0], 7.5, 0.5, 2.0, 2.2),
    crane(15, DUR, [0, 1.2, 0.5], 8, 13),
  ];
  return staged(ctx, DUR, shots, (junk) => {
    groundDisc(ctx, junk, '#c9a06a', '', false);
    const st = new Static();
    // red-doored courtyard gate, grey brick walls, a plum in a pot
    st.box('#8a8a8e', [-4.5, 1.0, -6], [3.5, 2.0, 0.6]);
    st.box('#8a8a8e', [4.5, 1.0, -6], [3.5, 2.0, 0.6]);
    st.box('#a03a28', [-1.4, 1.1, -6], [1.5, 2.2, 0.3]);
    st.box('#a03a28', [1.4, 1.1, -6], [1.5, 2.2, 0.3]);
    st.ball('#c8953c', [0, 2.1, -5.8], [0.18, 0.18, 0.18]); // gate knobs
    st.box('#3f3f46', [0, 2.6, -6], [4.4, 0.5, 1.0]);
    st.cone('#3f3f46', [0, 3.3, -6], 3.0, 1.0, 4, Math.PI / 4);
    st.ball('#ff9a3c', [-2.9, 2.2, -5.9], [0.16, 0.22, 0.16]);
    st.ball('#ff9a3c', [2.9, 2.2, -5.9], [0.16, 0.22, 0.16]);
    // plum in a pot by the doors
    st.cyl('#8a5a3a', [-3.4, 0.3, -4.2], 0.35, 0.6, 10);
    st.cyl('#5a4030', [-3.4, 1.0, -4.2], 0.08, 0.9, 7);
    st.ball('#e87fa8', [-3.4, 1.8, -4.2], [0.55, 0.45, 0.55]);
    // low round table with two cups and the steamer
    st.cyl('#8a4f2e', [0, 0.32, 0.6], 0.85, 0.1, 14);
    st.cyl('#6b3a22', [0, 0.14, 0.6], 0.12, 0.28, 8);
    st.cyl('#fbf4e4', [-0.25, 0.42, 0.6], 0.07, 0.09, 8);
    st.cyl('#fbf4e4', [0.3, 0.42, 0.7], 0.07, 0.09, 8);
    st.cyl('#d8b878', [0.05, 0.45, 0.3], 0.22, 0.18, 10);
    st.build(ctx.root, true, junk);

    // tea steam curling off the guest's cup
    const steam = new THREE.Mesh(ballGeo(1), glow('#ffffff', 0.35, { depthWrite: false }));
    steam.position.set(0.3, 0.6, 0.7);
    steam.scale.setScalar(0.16);
    ctx.root.add(steam);
    // the teapot, held aloft in both hands at the pour
    const pot = new THREE.Mesh(ballGeo(1), clay('#3a6ea5'));
    pot.scale.set(0.14, 0.11, 0.12);
    ctx.root.add(pot);

    const rigs: Walker[] = [];
    const host = ctx.makeCharacter(lookFor(4));
    host.root.position.set(-1.1, 0, 1.6);
    host.root.rotation.y = Math.PI * 0.75;
    const guest = ctx.makeCharacter(lookFor(0));
    guest.root.position.set(1.2, 0, 1.8);
    guest.root.rotation.y = -Math.PI * 0.8;
    guest.playEmote('sit');
    const mum = ctx.makeCharacter(lookFor(6));
    mum.root.position.set(-2.4, 0, -0.6);
    mum.root.rotation.y = Math.PI * 0.6;
    const kid = ctx.makeCharacter(lookFor(9));
    kid.root.position.set(2.6, 0, -0.4);
    kid.root.rotation.y = -Math.PI * 0.6;
    ctx.root.add(host.root, guest.root, mum.root, kid.root);
    rigs.push({ rig: host, speed: 1.4 }, { rig: guest, speed: 1.4 }, { rig: mum, speed: 1.5 }, { rig: kid, speed: 1.7 });
    const rabbit = makeRabbit(0.8);
    rabbit.group.position.set(1.9, 0, 0.6);
    ctx.root.add(rabbit.group);
    const crane0 = makeCrane(0.9);
    ctx.root.add(crane0.group);

    const cues: Cue[] = [
      { at: 2, run: () => ctx.say(host, `${ctx.phrase.local} (${ctx.phrase.latin})`, 5) },
      {
        at: 11, run: () => {
          // the pour lands: guest sips, the table laughs, the rabbit gets one
          guest.playEmote('cheer');
          mum.playEmote('wave');
          kid.playEmote('cheer');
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
        rabbit.update(t, dt, t > 12 && t < 16);
        if (t > 12 && t < 16) rabbit.group.position.z -= dt * 0.4;
        // the host lifts the pot high with both hands through the pour
        const pouring = t > 8 && t < 14 ? 1 : 0;
        host.root.rotation.x = pouring * 0.12;
        pot.position.set(
          -0.5 + Math.sin(t * 1.1) * 0.03,
          1.25 + pouring * 0.15,
          1.35);
        pot.rotation.z = pouring ? -0.5 : 0;
        steam.position.y = 0.55 + ((t * 0.6) % 0.5);
        steam.scale.setScalar(0.14 + ((t * 0.6) % 0.5) * 0.3 + pouring * 0.08);
        crane0.group.position.set(-11 + (t / DUR) * 22, 8, -9);
        crane0.group.rotation.y = Math.PI / 2;
        crane0.update(t, dt, false);
      },
    };
  });
};

// (panda guest-star for the hospitality courtyard: naps by the plum pot)
export const hospitalityPanda: SceneBuilder = (ctx) => {
  const DUR = 20;
  const shots = [
    tracking(0, 7, [0, 1.0, 0], 9, 7, 1.5),
    pushIn(7, 14, [2.2, 0.8, 1.2], 6.5, 3.4, 0.7, 0.6),
    crane(14, DUR, [0, 1.2, 0], 8, 13),
  ];
  return staged(ctx, DUR, shots, (junk) => {
    groundDisc(ctx, junk, '#8ab858', '#6a9848');
    const st = new Static();
    // bamboo edge and the open door with dumpling steamers
    for (let i = 0; i < 5; i++) {
      const x = -7 + i * 1.4;
      st.cyl('#4f8a3f', [x, 2.2, -7], 0.1, 4.4, 7, 0, 0, 0.05);
      st.ball('#3f8a36', [x, 4.6, -7], [1.0, 0.7, 1.0]);
    }
    st.box('#a8763e', [3.5, 0.5, -3], [2.2, 1.0, 1.4]);
    st.box('#c8352a', [3.5, 1.15, -3], [2.4, 0.2, 1.6]);
    st.cyl('#d8b878', [3.2, 1.4, -3], 0.4, 0.2, 10);
    st.cyl('#d8b878', [3.8, 1.4, -3], 0.4, 0.2, 10);
    st.ball('#fbf4e4', [3.2, 1.55, -3], [0.3, 0.12, 0.3]);
    st.build(ctx.root, true, junk);

    const pandas = [makePanda(1.0), makePanda(0.6)];
    pandas[0]!.group.position.set(1.8, 0, 0.8);
    pandas[0]!.group.rotation.y = -0.8;
    pandas[1]!.group.position.set(-3.4, 0, 1.4);
    pandas[1]!.group.rotation.y = 0.7;
    for (const p of pandas) ctx.root.add(p.group);

    const rigs: Walker[] = [];
    const keeper = ctx.makeCharacter(lookFor(3));
    keeper.root.position.set(0.2, 0, 2.4);
    keeper.root.rotation.y = Math.PI;
    const kidA = ctx.makeCharacter(lookFor(7));
    kidA.root.position.set(-3.4, 0, 3.4);
    kidA.root.rotation.y = Math.PI * 0.85;
    const kidB = ctx.makeCharacter(lookFor(11));
    kidB.root.position.set(3.6, 0, 3.6);
    kidB.root.rotation.y = Math.PI * 1.2;
    const gran = ctx.makeCharacter(lookFor(13));
    gran.root.position.set(4.0, 0, 0.6);
    gran.root.rotation.y = -1.2;
    ctx.root.add(keeper.root, kidA.root, kidB.root, gran.root);
    rigs.push({ rig: keeper, speed: 1.5 }, { rig: kidA, speed: 1.7 }, { rig: kidB, speed: 1.7 }, { rig: gran, speed: 1.2 });

    const cues: Cue[] = [
      { at: 2, run: () => ctx.say(keeper, `${ctx.phrase.local} (${ctx.phrase.latin})`, 5) },
      {
        at: 10, run: () => {
          kidA.playEmote('cheer'); kidB.playEmote('wave');
          ctx.sound('chat');
        },
      },
    ];
    return {
      rigs,
      start() { for (const c of cues) c.done = false; },
      update(t: number, dt: number) {
        runCues(cues, t);
        idleAll(rigs, dt);
        pandas[0]!.update(t, dt, false);
        pandas[1]!.update(t, dt, t > 8 && t < 14);
        if (t > 8 && t < 14) pandas[1]!.group.position.x += dt * 0.35;
      },
    };
  });
};
