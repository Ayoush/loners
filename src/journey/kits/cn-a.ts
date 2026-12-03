// CN scenes A: welcome (panda grove, karst dawn), languages (market of
// many voices), diversity (oasis caravan). Each scene: beginning, highlight,
// calm end; 2-4 movie shots; 6+ characters or animals; one villager speaks.
import * as THREE from 'three';
import type { SceneBuilder } from '../kit-types.ts';
import {
  Static, ballGeo, clay, crane, glow, groundDisc, idleAll, lookFor, lowAngle,
  orbit, pushIn, runCues, smooth, softDot, staged, tracking, walkTo,
  type Cue, type Walker,
} from './cn-shared.ts';
import { makeCamel, makeCrane, makePanda, makeRabbit, pandaRoll } from './cn-animals.ts';

// A bamboo clump: leaning canes with leafy puffs, merged into Static.
function bambooClump(st: Static, x: number, z: number, s: number, y0 = 0): void {
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const bx = x + Math.cos(a) * 0.7 * s, bz = z + Math.sin(a) * 0.7 * s;
    const h = (4.2 + (i % 3)) * s;
    st.cyl('#4f8a3f', [bx, y0 + h / 2, bz], 0.11 * s, h, 7, 0, 0, Math.sin(a) * 0.06);
    st.ball('#3f8a36', [bx + Math.sin(a) * 0.4, y0 + h + 0.4, bz], [1.1 * s, 0.7 * s, 1.1 * s]);
  }
  st.ball('#63a84e', [x, y0 + 4.6 * s, z], [1.6 * s, 1.0 * s, 1.6 * s]);
  // shoots: small pointed cones at the feet
  for (let i = 0; i < 3; i++) {
    st.cone('#7cc46a', [x + 1.2 * s - i * 0.9 * s, y0 + 0.3 * s, z + 0.8 * s], 0.16 * s, 0.6 * s, 6);
  }
}

// welcome-0: panda breakfast in the bamboo. Mum munches, cubs tumble,
// a keeper family watches. Highlight: the littlest cub rolls right over.
export const welcomePandas: SceneBuilder = (ctx) => {
  const DUR = 22;
  const shots = [
    crane(0, 8, [0, 1, -1], 9, 15),
    // camera behind the pandas looking out: the rolling cub up close, family beyond
    pushIn(8, 15, [-1.6, 0.9, -1.5], 7, 3.6, 0.9, -2.2),
    lowAngle(15, DUR, [-3.4, 0.8, 2.6], [0.4, 1.0, -1.2]),
  ];
  return staged(ctx, DUR, shots, (junk) => {
    groundDisc(ctx, junk, '#5d9a48', '#3f7a38');
    const st = new Static();
    bambooClump(st, -7, -6, 1.15);
    bambooClump(st, 7, -6.5, 1.3);
    bambooClump(st, 0, -9, 1.5);
    bambooClump(st, -10, 1, 0.8);
    bambooClump(st, 10, 0.5, 0.9);
    // mossy rocks and a keeper's stool
    st.ball('#7a7f6a', [-4.4, 0.1, -3.4], [1.2, 0.7, 1.0]);
    st.ball('#8a8f7a', [5.2, 0.05, -4.2], [0.8, 0.5, 0.9]);
    st.cyl('#6b4a30', [3.6, 0.25, 3.4], 0.3, 0.5, 8);
    // dropped bamboo canes the pandas are munching
    st.cyl('#63a84e', [-0.6, 0.12, -0.6], 0.05, 1.6, 6, 0.4, Math.PI / 2 - 0.08);
    st.cyl('#63a84e', [1.8, 0.12, -1.2], 0.05, 1.4, 6, -0.5, Math.PI / 2 + 0.06);
    st.build(ctx.root, true, junk);

    const mum = makePanda(1.15);
    mum.group.position.set(0.6, 0, -1.4);
    mum.group.rotation.y = 0.5;
    const cubA = makePanda(0.62);
    cubA.group.position.set(-1.9, 0, -1.0);
    cubA.group.rotation.y = -0.6;
    const cubB = makePanda(0.55);
    cubB.group.position.set(2.4, 0, -0.4);
    cubB.group.rotation.y = -2.2;
    ctx.root.add(mum.group, cubA.group, cubB.group);

    const rigs: Walker[] = [];
    // keeper, mum and kid watch from the road side, faces toward the pandas
    const spots: [number, number][] = [[-1.8, 4.4], [0.2, 4.8], [2.2, 4.2]];
    spots.forEach(([x, z], i) => {
      const rig = ctx.makeCharacter(lookFor(i + 2));
      rig.root.position.set(x, ctx.heightAt(x, z), z);
      rig.root.rotation.y = Math.PI + (i - 1) * 0.25;
      ctx.root.add(rig.root);
      rigs.push({ rig, speed: 1.6 });
    });

    const cues: Cue[] = [
      { at: 2, run: () => ctx.say(rigs[1]!.rig, `${ctx.phrase.local} (${ctx.phrase.latin})`, 5) },
      {
        at: 9, run: () => {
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
        mum.update(t, dt, false);
        cubA.update(t, dt, false);
        // highlight: the littlest cub rolls right over, then shakes it off
        const k = THREE.MathUtils.clamp((t - 9.5) / 3.2, 0, 1);
        if (k > 0 && k < 1) {
          pandaRoll(cubB, k);
          cubB.group.position.y = Math.sin(k * Math.PI) * 0.35;
        } else {
          cubB.group.rotation.set(0, -2.2 + Math.sin(t * 0.8) * 0.15, 0);
          cubB.group.position.y = 0;
          cubB.update(t, dt, false);
        }
        // keeper kneels a touch toward the cubs during the roll
        if (rigs[0]) rigs[0].rig.root.position.z = 4.2 - (k > 0 && k < 1 ? Math.sin(k * Math.PI) * 0.8 : 0);
      },
    };
  });
};

// welcome-1: dawn over the karst river. Mist pours between stone towers,
// cranes glide the thermals, a fisherman poles his raft through the gold.
export const welcomeKarst: SceneBuilder = (ctx) => {
  const DUR = 20;
  const shots = [
    crane(0, 7, [0, 0.8, -2], 10, 16),
    tracking(7, 14, [0, 1.2, -3], 9, 7, 1.4),
    orbit(14, DUR, [0, 2.2, -5], 12, 0.4, 1.6, 3.0),
  ];
  return staged(ctx, DUR, shots, (junk) => {
    groundDisc(ctx, junk, '#6aa84f', '#4a7a3c');
    const st = new Static();
    // karst teeth on both flanks, grey-green in the morning haze
    const teeth: [number, number, number, number][] = [
      [-9, -8, 2.6, 11], [-12, -2, 2.0, 8], [9, -9, 3.0, 13], [12, -3, 2.2, 9], [0, -13, 3.4, 15],
    ];
    for (const [x, z, w, h] of teeth) {
      st.cyl('#93a894', [x, h / 2 - 0.5, z], w, h, 9);
      st.cone('#a8bfa8', [x, h - 0.4, z], w * 0.85, w * 1.6, 9);
      st.ball('#5fa854', [x, h + w * 0.5, z], [w * 0.9, w * 0.5, w * 0.9]); // cap of green
    }
    // bamboo raft: lashed poles, a canopy, the fishing pole
    for (let i = 0; i < 5; i++) st.cyl('#b08a54', [-3.4 + i * 0.42, 0.28, -1.2], 0.09, 3.4, 6, 0, Math.PI / 2);
    st.box('#8a6a44', [-2.6, 0.5, -2.2], [0.18, 0.5, 1.6]);
    st.box('#e8dcc0', [-2.6, 1.0, -2.2], [0.7, 0.08, 1.8]);
    st.cyl('#6b4a30', [-1.4, 1.2, -0.8], 0.035, 3.2, 6, 0, 0, 1.1); // fishing pole
    // bank rocks
    st.ball('#7a7f6a', [4.6, 0.0, 0.6], [1.0, 0.5, 0.8]);
    st.ball('#8a8f7a', [-5.4, 0.0, 1.0], [0.7, 0.4, 0.7]);
    st.build(ctx.root, true, junk);

    // river ribbon behind the raft, catching the dawn
    const wgeo = new THREE.PlaneGeometry(30, 7);
    wgeo.rotateX(-Math.PI / 2);
    junk.push(wgeo);
    const water = new THREE.Mesh(wgeo, clay('#7fd4d8', { roughness: 0.25, transparent: true, opacity: 0.9 }));
    water.position.set(0, 0.04, -5.5);
    water.receiveShadow = true;
    ctx.root.add(water);
    // drifting mist cards between the towers (soft radial texture, no hard edges)
    const mistGeo = new THREE.PlaneGeometry(11, 3.4);
    junk.push(mistGeo);
    const mistMat = new THREE.MeshBasicMaterial({
      map: softDot(), color: '#eef4f2', transparent: true, opacity: 0.5,
      side: THREE.DoubleSide, depthWrite: false,
    });
    junk.push(mistMat);
    const mists: THREE.Mesh[] = [];
    for (let i = 0; i < 3; i++) {
      const m = new THREE.Mesh(mistGeo, mistMat);
      m.position.set(-6 + i * 6, 2.4 + (i % 2), -8 - (i % 2) * 2);
      ctx.root.add(m);
      mists.push(m);
    }

    const cranes = [makeCrane(1.1), makeCrane(0.9), makeCrane(1.25), makeCrane(0.7)];
    for (const c of cranes) ctx.root.add(c.group);

    const rigs: Walker[] = [];
    const fisher = ctx.makeCharacter(lookFor(4));
    fisher.root.position.set(-2.6, 0.42, -0.9);
    fisher.root.rotation.y = Math.PI * 0.9;
    ctx.root.add(fisher.root);
    rigs.push({ rig: fisher, speed: 1.2 });
    const kid = ctx.makeCharacter(lookFor(7));
    kid.root.position.set(4.6, 0.5, 0.7);
    kid.root.rotation.y = -0.7;
    ctx.root.add(kid.root);
    rigs.push({ rig: kid, speed: 1.6 });

    const cues: Cue[] = [
      { at: 3, run: () => ctx.say(kid, 'Hao piaoliang! So pretty!', 4) },
      { at: 10, run: () => { kid.playEmote('wave'); ctx.sound('chat'); } },
    ];
    return {
      rigs,
      start() { for (const c of cues) c.done = false; },
      update(t: number, dt: number) {
        runCues(cues, t);
        idleAll(rigs, dt);
        // the fisherman sways with his pole, planted on the raft
        fisher.root.position.x = -2.6 + Math.sin(t * 0.7) * 0.15;
        fisher.root.rotation.z = Math.sin(t * 0.7) * 0.04;
        // cranes ride a wide thermal, banking through the towers
        cranes.forEach((c, i) => {
          const a = t * 0.22 + (i * Math.PI * 2) / cranes.length;
          const r = 9 + i * 1.6;
          c.group.position.set(Math.cos(a) * r, 7.5 + Math.sin(t * 0.5 + i) * 0.8, -5 + Math.sin(a) * r * 0.5);
          c.group.rotation.y = -a;
          c.update(t, dt, false);
        });
        mists.forEach((m, i) => {
          m.position.x += Math.sin(t * 0.3 + i * 2) * dt * 0.5;
        });
      },
    };
  });
};

// languages-0: a market where every stall speaks. Skewers, tea, character
// blocks, a drummer; the whole lane turns and waves hello. Includes a dog.
export const languagesMarket: SceneBuilder = (ctx) => {
  const DUR = 22;
  const shots = [
    tracking(0, 8, [0, 1.2, 0], 10, 8, 1.6),
    // the whole lane turns to the road and waves hello at the highlight
    pushIn(8, 15, [1.0, 1.1, 1.4], 7, 3.6, 0.7, -0.5),
    crane(15, DUR, [0, 1, 0], 8, 13),
  ];
  return staged(ctx, DUR, shots, (junk) => {
    groundDisc(ctx, junk, '#c9a06a', '#a87f4e');
    const st = new Static();
    // three stalls: lamb skewers, tea house counter, character-block toys
    const stall = (x: number, z: number, ry: number, awn: string): void => {
      for (const sx of [-1.3, 1.3]) {
        st.cyl('#6b4a30', [x + sx * Math.cos(ry), 1.1, z - sx * Math.sin(ry)], 0.09, 2.2, 7);
      }
      st.box(awn, [x, 2.45, z], [3.2, 0.12, 1.8], ry, 0, 0.06);
      st.box('#8a6a44', [x, 0.85, z], [2.8, 0.7, 1.2], ry);
    };
    stall(-4.5, -2.5, 0.25, '#c8352a');
    stall(0.5, -3.5, -0.1, '#2f6b4f');
    stall(5, -2.2, -0.35, '#e8a13c');
    // skewers on the grill: sticks with glossy meat cubes
    for (let i = 0; i < 6; i++) {
      st.cyl('#d8b878', [-5.3 + i * 0.32, 1.35, -2.4], 0.02, 0.7, 5, 0, 0, 0.25);
      for (let k = 0; k < 3; k++) st.box('#a03a28', [-5.3 + i * 0.32 + (k - 1) * 0.05, 1.32 + k * 0.13, -2.4], [0.11, 0.1, 0.11]);
    }
    // tea pots steaming on the middle counter (self-serve while the vendor grills)
    st.cyl('#3a6ea5', [0.0, 1.35, -3.4], 0.16, 0.3, 10);
    st.cone('#3a6ea5', [0.0, 1.6, -3.4], 0.1, 0.14, 10);
    st.cyl('#c8352a', [0.7, 1.35, -3.5], 0.14, 0.26, 10);
    // woven basket the rabbit sits in
    st.cyl('#a8763e', [1.2, 0.18, -2.6], 0.32, 0.36, 10);
    st.cyl('#8a5f30', [1.2, 0.38, -2.6], 0.36, 0.08, 10);
    // character blocks stacked like toy bricks on the third counter
    const chars: [number, number][] = [[4.4, -2.1], [4.8, -2.2], [4.6, -1.9], [5.2, -2.0], [5.6, -2.2]];
    chars.forEach(([x, z], i) => {
      st.box(i % 2 ? '#f2e8ce' : '#c8352a', [x, 1.28 + (i % 2) * 0.34, z], [0.32, 0.32, 0.32], i * 0.4);
    });
    // festival drum on its stand
    st.cyl('#a03a28', [-0.5, 0.55, 2.2], 0.42, 0.5, 12);
    st.box('#6b4a30', [-0.5, 0.2, 2.2], [0.9, 0.4, 0.9]);
    st.build(ctx.root, true, junk);

    // paper lantern string over the lane (own material: we pulse its warmth)
    const lanMat = new THREE.MeshBasicMaterial({ color: '#ff9a3c' });
    junk.push(lanMat);
    const lan = new THREE.InstancedMesh(ballGeo(1), lanMat, 9);
    junk.push(lan);
    {
      const m = new THREE.Matrix4();
      for (let i = 0; i < 9; i++) {
        const x = -6 + i * 1.5;
        m.makeScale(0.22, 0.28, 0.22);
        m.setPosition(x, 3.4 - Math.abs(i - 4) * 0.12, -1.2);
        lan.setMatrixAt(i, m);
      }
      lan.instanceMatrix.needsUpdate = true;
    }
    ctx.root.add(lan);

    const rigs: Walker[] = [];
    const vendorA = ctx.makeCharacter(lookFor(0));
    vendorA.root.position.set(-4.5, 0, -1.2);
    vendorA.root.rotation.y = Math.PI;
    const drummer = ctx.makeCharacter(lookFor(5));
    drummer.root.position.set(-0.5, 0, 3.2);
    drummer.root.rotation.y = Math.PI;
    const mum = ctx.makeCharacter(lookFor(6));
    mum.root.position.set(1.8, 0, 1.6);
    mum.root.rotation.y = Math.PI * 1.1;
    const kid = ctx.makeCharacter(lookFor(7));
    kid.root.position.set(2.6, 0, 2.0);
    kid.root.rotation.y = Math.PI * 0.9;
    // at the highlight the lane turns road-side to wave at the viewer
    const faceRoad: { w: Walker; base: number }[] = [
      { w: { rig: drummer, speed: 1.4 }, base: Math.PI },
      { w: { rig: mum, speed: 1.6 }, base: Math.PI * 1.1 },
      { w: { rig: kid, speed: 1.8 }, base: Math.PI * 0.9 },
    ];
    ctx.root.add(vendorA.root, drummer.root, mum.root, kid.root);
    rigs.push(
      { rig: vendorA, speed: 1.4 }, { rig: drummer, speed: 1.4 },
      { rig: mum, speed: 1.6 }, { rig: kid, speed: 1.8 },
    );
    // the kid's rabbit sits in a basket by the tea stall; a crane crosses overhead
    const rabbit = makeRabbit(0.8);
    rabbit.group.position.set(1.2, 0.35, -2.6);
    ctx.root.add(rabbit.group);
    const crane0 = makeCrane(1.0);
    ctx.root.add(crane0.group);

    const cues: Cue[] = [
      { at: 3, run: () => ctx.say(vendorA, `${ctx.phrase.local} (${ctx.phrase.latin})`, 5) },
      {
        at: 9, run: () => {
          mum.playEmote('wave'); kid.playEmote('cheer'); drummer.playEmote('dance');
          ctx.sound('chat');
        },
      },
      { at: 12, run: () => ctx.say(kid, 'Ni hao! Hello!', 4) },
    ];
    return {
      rigs,
      start() { for (const c of cues) c.done = false; },
      update(t: number, dt: number) {
        runCues(cues, t);
        idleAll(rigs, dt);
        // the lane turns: by the wave, everyone faces the road
        const fk = smooth(THREE.MathUtils.clamp((t - 8) / 1.5, 0, 1));
        for (const f of faceRoad) {
          f.w.rig.root.rotation.y = f.base + (0 - f.base) * fk;
        }
        rabbit.update(t, dt, false);
        // drummer bounces at the drum; the crane crosses the lane, banking
        drummer.root.position.y = Math.abs(Math.sin(t * 4)) * 0.08;
        crane0.group.position.set(-14 + (t / DUR) * 28, 9 + Math.sin(t * 0.8) * 0.7, -6);
        crane0.group.rotation.y = Math.PI / 2;
        crane0.update(t, dt, false);
        // lanterns breathe a little warmer at the highlight
        const warm = t > 8 && t < 16 ? 1 : 0.82;
        lanMat.color.set('#ff9a3c').multiplyScalar(warm);
      },
    };
  });
};

// diversity-0: the oasis caravan. Two-humped camels sway over a dune crest
// to green water and palms while the bazaar tent grills lunch.
export const diversityCaravan: SceneBuilder = (ctx) => {
  const DUR = 22;
  const shots = [
    lowAngle(0, 8, [-9, 1.0, 7], [2, 2.2, -4], 1.2),
    tracking(8, 15, [0, 1.6, -1], 9, 8, 1.5),
    crane(15, DUR, [1, 1, -2], 9, 14),
  ];
  return staged(ctx, DUR, shots, (junk) => {
    groundDisc(ctx, junk, '#d8b878', '#b89a58');
    const st = new Static();
    // dune swells at the back, oasis pond and palms on the right
    st.ball('#e0c080', [-4, -1.6, -9], [7, 2.6, 4]);
    st.ball('#e8cc88', [5, -1.8, -10], [8, 3.0, 4.5]);
    st.ball('#d8b878', [9, -1.4, -4], [4, 1.6, 3]);
    for (const [px, pz, ps] of [[7.5, -3.5, 1.1], [9.2, -2.2, 0.85], [6.4, -1.6, 0.95]] as const) {
      st.cyl('#7a5a3a', [px, 1.1 * ps, pz], 0.14 * ps, 2.2 * ps, 7, 0, 0, 0.08);
      for (let f = 0; f < 6; f++) {
        const a = (f / 6) * Math.PI * 2;
        st.cone('#3f8a36', [px + Math.cos(a) * 0.9 * ps, 2.4 * ps, pz + Math.sin(a) * 0.9 * ps], 0.32 * ps, 1.8 * ps, 6, a, Math.PI / 2 - 0.5);
      }
      st.ball('#8a5a2a', [px + 0.5 * ps, 2.0 * ps, pz], [0.16 * ps, 0.2 * ps, 0.16 * ps]); // date clusters
    }
    // bazaar tent: striped canopy, crates, grill with skewers
    for (const sx of [-1.6, 1.6]) st.cyl('#6b4a30', [-6 + sx, 1.1, 3.5], 0.09, 2.2, 7);
    st.box('#fbf4e4', [-6, 2.35, 3.5], [3.8, 0.1, 2.2], 0, 0, 0.04);
    st.box('#c8352a', [-6, 2.42, 3.5], [3.8, 0.06, 0.55]);
    st.box('#8a6a44', [-6.8, 0.3, 4.4], [0.7, 0.6, 0.7]);
    st.box('#8a6a44', [-6.0, 0.25, 4.5], [0.6, 0.5, 0.6]);
    st.box('#3a3a3a', [-4.6, 0.35, 3.2], [1.2, 0.5, 0.6]); // grill
    for (let i = 0; i < 4; i++) {
      st.cyl('#d8b878', [-4.9 + i * 0.25, 0.75, 3.2], 0.02, 0.5, 5);
      st.box('#a03a28', [-4.9 + i * 0.25, 0.85, 3.2], [0.09, 0.12, 0.09]);
    }
    st.build(ctx.root, true, junk);

    // oasis pond
    const wgeo = new THREE.CircleGeometry(2.6, 20);
    wgeo.rotateX(-Math.PI / 2);
    junk.push(wgeo);
    const pond = new THREE.Mesh(wgeo, clay('#4fb8c8', { roughness: 0.2, transparent: true, opacity: 0.92 }));
    pond.position.set(7.8, 0.03, -2.6);
    pond.receiveShadow = true;
    ctx.root.add(pond);
    // grill smoke: two soft puffs that rise and fade (soft texture, faint)
    const smokeGeo = ballGeo(1);
    const smokeMat = new THREE.MeshBasicMaterial({
      map: softDot(), color: '#f4f4f0', transparent: true, opacity: 0.35, depthWrite: false,
    });
    junk.push(smokeMat);
    const smoke: THREE.Mesh[] = [];
    for (let i = 0; i < 2; i++) {
      const s = new THREE.Mesh(smokeGeo, smokeMat);
      s.position.set(-4.6, 1.2, 3.2);
      s.scale.setScalar(0.3);
      ctx.root.add(s);
      smoke.push(s);
    }

    const camels = [makeCamel(1.05), makeCamel(0.9)];
    camels[0]!.group.position.set(-9, 0, -1);
    camels[1]!.group.position.set(-11.5, 0, 0.4);
    for (const c of camels) { c.group.rotation.y = Math.PI / 2 - 0.15; ctx.root.add(c.group); }

    const rigs: Walker[] = [];
    const riderA = ctx.makeCharacter(lookFor(1));
    riderA.root.position.set(-9, 1.95, -0.7);
    riderA.root.rotation.y = Math.PI / 2 - 0.15;
    riderA.playEmote('sit');
    const riderB = ctx.makeCharacter(lookFor(7));
    riderB.root.position.set(-11.5, 1.8, 0.7);
    riderB.root.rotation.y = Math.PI / 2 - 0.15;
    riderB.playEmote('sit');
    const guide = ctx.makeCharacter(lookFor(4));
    guide.root.position.set(-7.2, 0, 0.2);
    guide.root.rotation.y = Math.PI / 2;
    const kid = ctx.makeCharacter(lookFor(6));
    kid.root.position.set(-7.6, 0, 1.6);
    kid.root.rotation.y = Math.PI / 2;
    ctx.root.add(riderA.root, riderB.root, guide.root, kid.root);
    rigs.push({ rig: riderA, speed: 1.2 }, { rig: riderB, speed: 1.2 }, { rig: guide, speed: 1.6 }, { rig: kid, speed: 1.8 });

    const cues: Cue[] = [
      { at: 2, run: () => ctx.say(guide, `${ctx.phrase.local} (${ctx.phrase.latin})`, 5) },
      {
        at: 10, run: () => {
          riderA.playEmote('wave'); kid.playEmote('cheer');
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
        // beginning: caravan crosses from the left; highlight: crests the rise
        const k = smooth(THREE.MathUtils.clamp(t / 14, 0, 1));
        const front = -9 + k * 13;
        camels[0]!.group.position.x = front;
        camels[1]!.group.position.x = front - 2.5;
        camels[0]!.update(t, dt, true);
        camels[1]!.update(t + 1.3, dt, true);
        riderA.root.position.set(front, 1.95 + Math.abs(Math.sin(t * 2.4)) * 0.07, -0.7);
        riderB.root.position.set(front - 2.5, 1.8 + Math.abs(Math.sin(t * 2.4 + 1.3)) * 0.07, 0.7);
        riderA.update(0, dt, 0);
        riderB.update(0, dt, 0);
        // guide leads on foot, kid trots beside the second camel
        walkTo(rigs[2]!, dt, front + 2.2, 0.2);
        walkTo(rigs[3]!, dt, front - 2.2, 1.8);
        smoke.forEach((s, i) => {
          const c = (t * 0.4 + i * 0.5) % 1;
          s.position.set(-4.6 + Math.sin(c * 5 + i) * 0.3, 1.0 + c * 1.5, 3.2);
          s.scale.setScalar(0.2 + c * 0.35);
        });
      },
    };
  });
};
