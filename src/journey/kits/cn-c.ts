// CN scenes C: genius (the bronze jar, rail and rocket), today (ice lantern
// city, panels and podiums). 6+ characters or animals each, one speaks.
import * as THREE from 'three';
import type { SceneBuilder } from '../kit-types.ts';
import {
  Static, ballGeo, clay, crane, glow, groundDisc, idleAll, lookFor,
  lowAngle, orbit, pushIn, runCues, staged, tracking,
  type Cue, type Walker,
} from './cn-shared.ts';
import { makeCrane, makePanda, makeRabbit } from './cn-animals.ts';

// genius-0: the bronze jar feels the quake. Scholars watch the jar; the east
// dragon drops its ball into the waiting toad, and the courtyard erupts.
export const geniusSeismo: SceneBuilder = (ctx) => {
  const DUR = 22;
  const shots = [
    pushIn(0, 9, [0, 1.3, -1], 7, 3.0, 0.8, 0.5),
    // over the scholars' shoulders: the jar, the east dragon, the waiting toad
    lowAngle(9, 15, [-6.5, 1.4, 1.6], [0.4, 1.2, -2], 0.6),
    orbit(15, DUR, [0, 1.2, -2], 8, 0.6, 1.9, 2.4),
  ];
  return staged(ctx, DUR, shots, (junk) => {
    groundDisc(ctx, junk, '#b8a878', '#988a58');
    const st = new Static();
    // observatory platform, the bronze jar on its stand, eight dragons
    st.cyl('#9a8a76', [0, 0.1, -2], 2.2, 0.2, 14);
    st.box('#7a6a56', [0, 0.45, -2], [1.2, 0.5, 1.2]);
    st.cyl('#8a6a3a', [0, 1.25, -2], 0.55, 1.1, 14); // jar belly
    st.cyl('#7a5a30', [0, 1.95, -2], 0.38, 0.3, 12); // jar neck
    st.cone('#6a4a28', [0, 2.25, -2], 0.42, 0.35, 12); // lid
    st.ball('#4a7a6a', [0, 1.5, -1.45], [0.1, 0.1, 0.1]); // patina studs
    st.ball('#4a7a6a', [0, 1.5, -2.55], [0.1, 0.1, 0.1]);
    // eight dragon heads ring the rim, one per direction
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const hx = Math.cos(a) * 0.75, hz = -2 + Math.sin(a) * 0.75;
      st.cone('#8a6a3a', [hx, 1.75, hz], 0.12, 0.4, 8, -a, Math.PI / 2 - 0.5);
    }
    // eight patient toads below, mouths open to heaven
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const tx = Math.cos(a) * 1.3, tz = -2 + Math.sin(a) * 1.3;
      st.ball('#5a7a4a', [tx, 0.18, tz], [0.28, 0.2, 0.3]);
      st.ball('#3f5a34', [tx, 0.3, tz], [0.12, 0.08, 0.12]);
    }
    // courtyard pine and stone table with star charts
    st.cyl('#5a4030', [-5.5, 1.0, -4], 0.14, 2.0, 7);
    st.ball('#2f6b33', [-5.5, 2.6, -4], [1.3, 0.9, 1.3]);
    st.box('#9a8a76', [4.5, 0.35, 0.5], [1.4, 0.7, 0.9]);
    st.box('#fbf4e4', [4.5, 0.75, 0.5], [1.0, 0.06, 0.6]); // charts
    st.build(ctx.root, true, junk);

    // the bronze ball: cradled in the west dragon's mouth, then it falls
    // (west, on the camera side, so the landing reads in every shot)
    const ball = new THREE.Mesh(ballGeo(1), clay('#c8953c'));
    ball.scale.setScalar(0.11);
    const mouth = new THREE.Vector3(-1.05, 1.72, -2);
    const toad = new THREE.Vector3(-1.3, 0.42, -2);
    ball.position.copy(mouth);
    ball.castShadow = true;
    ctx.root.add(ball);

    const rigs: Walker[] = [];
    const spots: [number, number][] = [[-2.4, 0.8], [-1.2, 1.8], [1.4, 1.6], [2.6, 0.4]];
    spots.forEach(([x, z], i) => {
      const rig = ctx.makeCharacter(lookFor(i * 3 + 1));
      rig.root.position.set(x, ctx.heightAt(x, z), z);
      rig.root.rotation.y = Math.atan2(-x, -2 - z);
      ctx.root.add(rig.root);
      rigs.push({ rig, speed: 1.4 });
    });
    const rabbits = [makeRabbit(0.85), makeRabbit(0.7)];
    rabbits[0]!.group.position.set(-4.2, 0, 1.8);
    rabbits[1]!.group.position.set(4.8, 0, 2.2);
    for (const r of rabbits) ctx.root.add(r.group);

    const cues: Cue[] = [
      { at: 2, run: () => ctx.say(rigs[0]!.rig, `${ctx.phrase.local} (${ctx.phrase.latin})`, 5) },
      {
        at: 11.8, run: () => {
          for (const w of rigs) w.rig.playEmote('cheer');
          ctx.sound('hit');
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
        // the ball trembles, then drops with real gravity into the toad
        if (t < 11) {
          ball.position.copy(mouth);
          ball.position.x += Math.sin(t * 30) * 0.008;
        } else {
          const f = t - 11;
          const drop = Math.min(1, f / 0.55);
          ball.position.lerpVectors(mouth, toad, drop * drop);
          if (drop >= 1) ball.position.y = toad.y + Math.abs(Math.sin((f - 0.55) * 9)) * 0.06 * Math.max(0, 1 - (f - 0.55));
        }
        // scholars lean in as the moment comes
        const lean = t > 9 && t < 13 ? 0.18 : 0;
        for (const w of rigs) w.rig.root.rotation.x = lean;
      },
    };
  });
};

// genius-1: dawn in Beijing, lunch in Shanghai. The white train streaks the
// viaduct, then the rocket climbs with the kid's whole heart behind it.
export const geniusRail: SceneBuilder = (ctx) => {
  const DUR = 20;
  const shots = [
    tracking(0, 8, [0, 1.6, 0], 12, 10, 1.8),
    lowAngle(8, 14, [7, 0.7, 6], [-4, 2.0, -6], 1.2),
    crane(14, DUR, [4, 1, 2], 9, 14),
  ];
  return staged(ctx, DUR, shots, (junk) => {
    groundDisc(ctx, junk, '#7aa858', '#5a8840');
    const st = new Static();
    // rail viaduct across the back on twin pillars
    for (let i = 0; i < 7; i++) {
      const x = -15 + i * 5;
      st.box('#9a9a9e', [x, 2.2, -9], [1.2, 4.4, 2.0]);
    }
    st.box('#b8b8bc', [0, 4.6, -9], [34, 0.5, 2.4]);
    st.box('#3a6ea5', [0, 4.95, -9], [34, 0.12, 0.4]); // guideway stripe
    // launch pad on the right: pad, gantry, waiting rocket's cradle
    st.box('#8a8a8e', [8, 0.2, -3], [3.4, 0.4, 3.4]);
    st.box('#a03a28', [6.6, 1.6, -3.6], [0.3, 3.2, 0.3]);
    st.box('#a03a28', [6.6, 3.1, -3.6], [1.2, 0.2, 0.2]);
    // terraced fields in front, green steps down to the road
    st.box('#4f9a44', [-6, -0.1, 4], [6, 0.3, 3]);
    st.box('#63a84e', [-5, -0.1, 6.5], [8, 0.3, 2.4]);
    st.build(ctx.root, true, junk);

    // the white train: one merged mesh that streaks the viaduct
    const tst = new Static();
    tst.box('#f4f6f8', [0, 0, 0], [8.5, 1.1, 1.1]);
    tst.box('#2a6ab5', [0, 0.1, 0], [8.6, 0.35, 1.14]);
    tst.box('#bfd8ea', [-1, 0.32, 0], [4.5, 0.3, 1.16]);
    tst.cone('#e8ecef', [5.2, 0, 0], 0.55, 2.0, 10, 0, -Math.PI / 2);
    const trainHolder = new THREE.Group();
    const train = tst.build(trainHolder, true, junk);
    trainHolder.position.set(-20, 5.5, -9);
    ctx.root.add(trainHolder);
    void train;

    // the rocket waiting on its pad
    const rst = new Static();
    rst.cyl('#f4f6f8', [0, 1.5, 0], 0.45, 2.6, 12);
    rst.cone('#c8352a', [0, 3.1, 0], 0.45, 0.9, 12);
    rst.box('#2a6ab5', [0, 1.8, 0], [0.92, 0.5, 0.92]);
    rst.box('#c8352a', [0.55, 0.4, 0], [0.18, 0.9, 0.5], 0, 0, -0.25);
    rst.box('#c8352a', [-0.55, 0.4, 0], [0.18, 0.9, 0.5], 0, 0, 0.25);
    const rocketHolder = new THREE.Group();
    const rocket = rst.build(rocketHolder, true, junk);
    rocketHolder.position.set(8, 0.4, -3);
    ctx.root.add(rocketHolder);
    void rocket;
    // launch flame and twin smoke
    const flame = new THREE.Mesh(ballGeo(1), glow('#ffcf5a', 1));
    flame.visible = false;
    ctx.root.add(flame);
    const puffMat = new THREE.MeshBasicMaterial({ color: '#e8e8e8', transparent: true, opacity: 0 });
    junk.push(puffMat);
    const puffs: THREE.Mesh[] = [];
    for (let i = 0; i < 2; i++) {
      const p = new THREE.Mesh(ballGeo(1), puffMat);
      p.visible = false;
      ctx.root.add(p);
      puffs.push(p);
    }

    const rigs: Walker[] = [];
    const w1 = ctx.makeCharacter(lookFor(2));
    w1.root.position.set(-3, 0, 2.5);
    w1.root.rotation.y = Math.PI;
    const w2 = ctx.makeCharacter(lookFor(6));
    w2.root.position.set(-1.6, 0, 2.8);
    w2.root.rotation.y = Math.PI;
    const kid = ctx.makeCharacter(lookFor(9));
    kid.root.position.set(4.6, 0, 1.8);
    kid.root.rotation.y = 0.6;
    const gran = ctx.makeCharacter(lookFor(13));
    gran.root.position.set(5.8, 0, 2.4);
    gran.root.rotation.y = 0.4;
    ctx.root.add(w1.root, w2.root, kid.root, gran.root);
    rigs.push({ rig: w1, speed: 1.5 }, { rig: w2, speed: 1.5 }, { rig: kid, speed: 1.7 }, { rig: gran, speed: 1.2 });
    const cranes = [makeCrane(1.0), makeCrane(0.8)];
    for (const c of cranes) ctx.root.add(c.group);

    const cues: Cue[] = [
      { at: 2, run: () => ctx.say(w1, `${ctx.phrase.local} (${ctx.phrase.latin})`, 5) },
      {
        at: 7, run: () => {
          w1.playEmote('wave'); w2.playEmote('cheer');
          ctx.sound('whoosh');
        },
      },
      {
        at: 13.5, run: () => {
          kid.playEmote('cheer'); gran.playEmote('wave');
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
        // the train crosses the whole viaduct in four glorious seconds
        const tk = THREE.MathUtils.clamp((t - 6.5) / 4, 0, 1);
        trainHolder.position.x = -20 + tk * 40;
        // then the rocket climbs through its own smoke
        const rk = THREE.MathUtils.clamp((t - 13) / 5, 0, 1);
        const rise = rk * rk * 26;
        rocketHolder.position.y = 0.4 + rise;
        rocketHolder.rotation.z = Math.sin(rk * Math.PI) * 0.02;
        flame.visible = rk > 0 && rk < 1;
        flame.position.set(8, 0.5 + rise, -3);
        flame.scale.set(0.5, 0.9 + Math.sin(t * 40) * 0.2, 0.5);
        puffs.forEach((p, i) => {
          p.visible = rk > 0;
          const c = rk;
          p.position.set(8 + (i ? 0.7 : -0.7) * c * 2.4, 0.5 + c * 1.6, -3 + (i ? 0.4 : -0.3));
          p.scale.setScalar(0.35 + c * 1.3);
        });
        puffMat.opacity = rk > 0 && rk < 1 ? 0.55 : Math.max(0, puffMat.opacity - dt);
        cranes.forEach((c, i) => {
          const a = t * 0.3 + i * Math.PI + 1;
          c.group.position.set(Math.cos(a) * 12, 10 + i, -2 + Math.sin(a) * 8);
          c.group.rotation.y = -a;
          c.update(t, dt, false);
        });
      },
    };
  });
};

// today-0: the ice lantern city. A frosted palace glows over the frozen
// river while skaters glide and rabbits slide on the ice.
export const todayIce: SceneBuilder = (ctx) => {
  const DUR = 22;
  const shots = [
    crane(0, 8, [0, 1, 0], 10, 16),
    tracking(8, 15, [0, 1.2, 1], 10, 8, 1.4),
    lowAngle(15, DUR, [-5, 0.6, 6], [1, 2.6, -5], 1.4),
  ];
  return staged(ctx, DUR, shots, (junk) => {
    groundDisc(ctx, junk, '#bfe0ea', '#9ac4d4');
    const st = new Static();
    // frosted ice palace: blocks, towers, glowing window dots
    st.box('#cfeaf2', [-3, 1.2, -8], [5, 2.4, 3.5]);
    st.box('#cfeaf2', [2.5, 1.8, -8.5], [3, 3.6, 3]);
    st.cone('#bfe0ea', [2.5, 4.6, -8.5], 2.0, 1.8, 6);
    st.box('#cfeaf2', [-6.5, 0.9, -7], [2, 1.8, 2.5]);
    st.cone('#bfe0ea', [-6.5, 2.5, -7], 1.5, 1.4, 6);
    for (const [wx, wy] of [[-4, 1.4], [-2.4, 1.4], [1.8, 2.0], [3.2, 2.0], [-6.5, 1.0]] as const) {
      st.box('#ffb84c', [wx, wy, -6.2], [0.35, 0.5, 0.1]);
    }
    // ice lantern wall along the rink
    for (let i = 0; i < 6; i++) {
      const x = -7.5 + i * 3;
      st.box('#cfeaf2', [x, 0.5, 4.5], [1.0, 1.0, 1.0]);
      st.box('#ff9a3c', [x, 0.55, 4.5], [0.6, 0.5, 0.6]);
    }
    st.build(ctx.root, true, junk);

    const rigs: Walker[] = [];
    for (let i = 0; i < 4; i++) {
      const rig = ctx.makeCharacter(lookFor(i * 2 + 1));
      ctx.root.add(rig.root);
      rigs.push({ rig, speed: 2.2 });
    }
    const rabbits = [makeRabbit(0.9), makeRabbit(0.7)];
    for (const r of rabbits) ctx.root.add(r.group);

    const cues: Cue[] = [
      { at: 2, run: () => ctx.say(rigs[0]!.rig, `${ctx.phrase.local} (${ctx.phrase.latin})`, 5) },
      {
        at: 11, run: () => {
          rigs[1]!.rig.playEmote('cheer'); rigs[2]!.rig.playEmote('wave');
          ctx.sound('win');
        },
      },
    ];
    return {
      rigs,
      start() { for (const c of cues) c.done = false; },
      update(t: number, dt: number) {
        runCues(cues, t);
        // skaters carve slow loops on the frozen river
        rigs.forEach((w, i) => {
          const a = t * (0.35 + i * 0.05) + (i * Math.PI * 2) / rigs.length;
          const rx = 4.5 + (i % 2) * 2, rz = 2.5 + (i % 3);
          const x = Math.cos(a) * rx, z = Math.sin(a) * rz - 0.5;
          const px = w.rig.root.position.x, pz = w.rig.root.position.z;
          w.rig.root.position.set(x, 0, z);
          w.rig.root.rotation.y = Math.atan2(x - px, z - pz);
          w.rig.update(0, dt, 2.0);
        });
        // rabbits slide: long happy glides with leg-kick recoveries
        rabbits.forEach((r, i) => {
          const c = (t * 0.14 + i * 0.5) % 1;
          r.group.position.set(-6 + c * 12, Math.abs(Math.sin(c * 9 + i)) * 0.12, 2.2 + i * 1.1);
          r.group.rotation.y = Math.PI / 2;
          r.update(t + i * 2, dt, c < 0.55);
        });
      },
    };
  });
};

// today-1: panels, medals, pandas. Solar rows march to the horizon, three
// athletes take their podium, and a returned panda naps in a straw nest.
export const todaySolar: SceneBuilder = (ctx) => {
  const DUR = 20;
  const shots = [
    lowAngle(0, 7, [-8, 0.7, 6], [2, 1.6, -4], 1.2),
    pushIn(7, 14, [1.5, 1.2, 2.5], 6, 2.8, 0.6, 0.4),
    crane(14, DUR, [0, 1.2, -1], 9, 14),
  ];
  return staged(ctx, DUR, shots, (junk) => {
    groundDisc(ctx, junk, '#7aa858', '#5a8840');
    const st = new Static();
    // podium with gold, silver, bronze faces
    st.box('#8a6a44', [-1.4, 0.3, -4], [1.2, 0.6, 1.2]);
    st.box('#8a6a44', [0, 0.45, -4], [1.2, 0.9, 1.2]);
    st.box('#8a6a44', [1.4, 0.2, -4], [1.2, 0.4, 1.2]);
    // medals hang proud of the podium faces
    st.box('#e8b83c', [0, 0.95, -3.35], [0.5, 0.5, 0.06]);
    st.box('#c8c8d0', [-1.4, 0.65, -3.35], [0.4, 0.4, 0.06]);
    st.box('#c87f3c', [1.4, 0.45, -3.35], [0.4, 0.4, 0.06]);
    // the travel crate the panda came home in, straw spilling out
    st.box('#a8763e', [4.2, 0.4, 1.8], [1.2, 0.8, 1.2]);
    st.box('#d8b878', [4.2, 0.85, 1.8], [1.3, 0.1, 1.3]);
    st.ball('#e8d89a', [3.4, 0.15, 2.2], [0.5, 0.15, 0.5]);
    // panel posts marching back
    for (let rI = 0; rI < 3; rI++) {
      for (let i = 0; i < 5; i++) {
        st.box('#6b6f75', [-8 + i * 3.2, 0.5, -9 - rI * 2.6], [0.18, 1.0, 0.18]);
      }
    }
    st.build(ctx.root, true, junk);

    // the solar rows themselves, tilted to drink the sun
    const panelGeo = new THREE.BoxGeometry(2.4, 0.08, 1.6);
    junk.push(panelGeo);
    const panels = new THREE.InstancedMesh(panelGeo, clay('#2a4a8a', { roughness: 0.35 }), 15);
    junk.push(panels);
    {
      const m = new THREE.Matrix4();
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.5, 0, 0));
      for (let rI = 0; rI < 3; rI++) {
        for (let i = 0; i < 5; i++) {
          m.compose(
            new THREE.Vector3(-8 + i * 3.2, 1.15, -9 - rI * 2.6), q, new THREE.Vector3(1, 1, 1));
          panels.setMatrixAt(rI * 5 + i, m);
        }
      }
      panels.instanceMatrix.needsUpdate = true;
    }
    ctx.root.add(panels);

    const rigs: Walker[] = [];
    const heights = [0.9, 0.6, 0.4];
    for (let i = 0; i < 3; i++) {
      const rig = ctx.makeCharacter(lookFor(i * 4 + 1));
      rig.root.position.set([-1.4, 0, 1.4][i]!, heights[i]!, -4);
      rig.root.rotation.y = 0;
      ctx.root.add(rig.root);
      rigs.push({ rig, speed: 1.2 });
    }
    const kid = ctx.makeCharacter(lookFor(9));
    kid.root.position.set(2.8, 0, 1.2);
    kid.root.rotation.y = -0.8;
    ctx.root.add(kid.root);
    rigs.push({ rig: kid, speed: 1.6 });
    const panda = makePanda(0.85);
    panda.group.position.set(2.9, 0.1, 3.6);
    panda.group.rotation.y = -2.0;
    ctx.root.add(panda.group);
    const crane0 = makeCrane(0.95);
    ctx.root.add(crane0.group);

    const cues: Cue[] = [
      { at: 2, run: () => ctx.say(kid, `${ctx.phrase.local} (${ctx.phrase.latin})`, 5) },
      {
        at: 10, run: () => {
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
        panda.update(t, dt, false);
        // the panda dreams of bamboo, paws twitching
        panda.group.rotation.z = t > 10 ? Math.sin(t * 7) * 0.05 : 0;
        crane0.group.position.set(-12 + (t / DUR) * 24, 9, -8);
        crane0.group.rotation.y = Math.PI / 2;
        crane0.update(t, dt, false);
        // panels track the sun a finger's width through the scene
        panels.rotation.y = Math.sin(t * 0.1) * 0.03;
      },
    };
  });
};
