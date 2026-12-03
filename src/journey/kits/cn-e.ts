// CN scenes E: history (the stone dragon wall, the silent army).
// Split from cn-b.ts to keep files small.
import * as THREE from 'three';
import type { SceneBuilder } from '../kit-types.ts';
import {
  Static, ballGeo, clay, crane, glow, groundDisc, idleAll, lookFor,
  lowAngle, pushIn, runCues, softDot, staged, tracking,
  type Cue, type Walker,
} from './cn-shared.ts';
import { makeCrane, makeRabbit } from './cn-animals.ts';

/** One clay soldier, shared by every terracotta rank (module-cached). */
let soldierGeoCache: THREE.BufferGeometry | null = null;
function soldierGeo(): THREE.BufferGeometry {
  if (!soldierGeoCache) {
    const parts: THREE.BufferGeometry[] = [];
    const body = new THREE.CapsuleGeometry(0.26, 0.9, 4, 10);
    body.translate(0, 0.85, 0);
    parts.push(body.toNonIndexed());
    const head = new THREE.SphereGeometry(0.2, 10, 8);
    head.translate(0, 1.7, 0);
    parts.push(head.toNonIndexed());
    const hat = new THREE.CylinderGeometry(0.16, 0.2, 0.22, 8);
    hat.translate(0, 1.92, 0);
    parts.push(hat.toNonIndexed());
    const armL = new THREE.CapsuleGeometry(0.08, 0.6, 3, 8);
    armL.translate(0.36, 0.95, 0.15);
    parts.push(armL.toNonIndexed());
    const armR = new THREE.CapsuleGeometry(0.08, 0.6, 3, 8);
    armR.translate(-0.36, 0.95, 0.15);
    parts.push(armR.toNonIndexed());
    const pos: number[] = [];
    const nor: number[] = [];
    for (const p of parts) {
      pos.push(...(p.attributes.position!.array as Float32Array));
      nor.push(...(p.attributes.normal!.array as Float32Array));
      p.dispose();
    }
    soldierGeoCache = new THREE.BufferGeometry();
    soldierGeoCache.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
    soldierGeoCache.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nor), 3));
  }
  return soldierGeoCache;
}


// history-0: the stone dragon. Soldiers march the wall's foot while the
// beacon fire is lit gold and cranes ride the ridge wind.
export const historyWall: SceneBuilder = (ctx) => {
  const DUR = 22;
  const shots = [
    tracking(0, 8, [0, 1.5, -4], 10, 6, 1.8),
    // the march passes in front of the wall, tower and flame beyond
    tracking(8, 15, [-3, 1.2, -4], 9, 5, 2.0),
    lowAngle(15, DUR, [4, 0.8, 3], [-2, 3.4, -8], 1.6),
  ];
  return staged(ctx, DUR, shots, (junk) => {
    groundDisc(ctx, junk, '#8a9a58', '', false);
    const st = new Static();
    // the wall runs the ridge: stepped base, merlons, a beacon tower
    for (let i = 0; i < 9; i++) {
      const x = -12 + i * 3;
      const y = 1.2 + Math.sin(i * 0.6) * 0.9;
      st.box('#9a8a76', [x, y - 1.2, -9], [3.2, 2.4, 2.2]);
      for (let mI = -1; mI <= 1; mI++) st.box('#a89880', [x + mI * 1.0, y + 0.35, -8.2], [0.55, 0.7, 0.5]);
    }
    // beacon tower with its iron basket
    st.box('#8a7a66', [2, 1.6, -10.5], [3.6, 3.2, 3.6]);
    st.box('#7a6a56', [2, 3.5, -10.5], [4.2, 0.4, 4.2]);
    st.cyl('#3a3a3a', [2, 3.95, -10.5], 0.5, 0.5, 10);
    // a pine clinging to the ridge
    st.cyl('#5a4030', [-8, 1.3, -6.5], 0.14, 2.6, 7);
    st.cone('#2f6b33', [-8, 3.4, -6.5], 1.3, 2.4, 8);
    st.cone('#3a7a3a', [-8, 2.4, -6.5], 1.6, 2.0, 8);
    st.build(ctx.root, true, junk);

    // beacon smoke with its own material: the scene breathes its opacity
    const smokeMat = new THREE.MeshBasicMaterial({
      map: softDot(), color: '#9a9a9a', transparent: true, opacity: 0.15,
      side: THREE.DoubleSide, depthWrite: false,
    });
    junk.push(smokeMat);
    // beacon flame (flickers up when lit) and its smoke ribbon
    const flame = new THREE.Mesh(ballGeo(1), glow('#ff9a3c', 1));
    flame.position.set(2, 4.4, -10.5);
    flame.scale.set(0.3, 0.5, 0.3);
    ctx.root.add(flame);
    const smokeGeo = new THREE.PlaneGeometry(0.9, 2.6);
    smokeGeo.rotateX(0.5);
    junk.push(smokeGeo);
    const smoke = new THREE.Mesh(smokeGeo, smokeMat);
    smoke.position.set(2.4, 5.6, -10.8);
    ctx.root.add(smoke);

    // the kid's signal flag on a ridge rock
    const flagGeo = new THREE.PlaneGeometry(0.7, 0.45);
    junk.push(flagGeo);
    const flag = new THREE.Mesh(flagGeo, clay('#c8352a', { side: THREE.DoubleSide }));
    flag.position.set(5.6, 1.9, 1.6);
    ctx.root.add(flag);
    const flagPole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.8, 6), clay('#6b4a30'));
    junk.push(flagPole.geometry);
    flagPole.position.set(5.25, 1.0, 1.6);
    ctx.root.add(flagPole);

    const rigs: Walker[] = [];
    const s1 = ctx.makeCharacter(lookFor(3));
    const s2 = ctx.makeCharacter(lookFor(17));
    const lighter = ctx.makeCharacter(lookFor(1));
    lighter.root.position.set(2, 0, -8.2);
    lighter.root.rotation.y = Math.PI;
    const kid = ctx.makeCharacter(lookFor(9));
    kid.root.position.set(5.6, 0, 2.4);
    kid.root.rotation.y = -0.6;
    ctx.root.add(s1.root, s2.root, lighter.root, kid.root);
    rigs.push({ rig: s1, speed: 1.8 }, { rig: s2, speed: 1.8 }, { rig: lighter, speed: 1.4 }, { rig: kid, speed: 1.6 });
    const cranes = [makeCrane(1.05), makeCrane(0.8)];
    for (const c of cranes) ctx.root.add(c.group);

    const cues: Cue[] = [
      { at: 3, run: () => ctx.say(lighter, `${ctx.phrase.local} (${ctx.phrase.latin})`, 5) },
      {
        at: 10, run: () => {
          // the beacon catches: flame leaps, soldiers cheer, the kid waves the flag
          s1.playEmote('cheer'); s2.playEmote('cheer'); kid.playEmote('wave');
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
        // soldiers march the wall's foot in step, in front of the stones
        const mx = -6 + ((t * 1.1) % 12);
        s1.root.position.set(mx, 0, -4.0);
        s1.root.rotation.y = Math.PI / 2;
        s1.update(0, dt, 1.8);
        s2.root.position.set(mx - 1.4, 0, -3.4);
        s2.root.rotation.y = Math.PI / 2;
        s2.update(0, dt, 1.8);
        // beacon: a spark before the lighting, a proud flame after
        const lit = t > 10 ? 1 : 0.12;
        flame.scale.set(0.3 + Math.sin(t * 13) * 0.05, (0.4 + Math.sin(t * 17) * 0.08) * (0.4 + lit), 0.3);
        smoke.position.y = 5.6 + ((t * 0.35) % 1.2) + Math.sin(t * 0.9) * 0.15;
        smoke.position.x = 2.4 + Math.sin(t * 0.6) * 0.4;
        smokeMat.opacity = 0.08 + lit * 0.22;
        flag.rotation.y = Math.sin(t * 6) * 0.5;
        cranes.forEach((c, i) => {
          const a = t * 0.25 + i * Math.PI;
          c.group.position.set(Math.cos(a) * 10, 9 + i * 1.5, -8 + Math.sin(a) * 5);
          c.group.rotation.y = -a;
          c.update(t, dt, false);
        });
      },
    };
  });
};

// history-1: the silent army. A farmer, a kid, a guide and a patient
// archaeologist among rows of clay soldiers; rabbits approve from the grass.
export const historyArmy: SceneBuilder = (ctx) => {
  const DUR = 20;
  const shots = [
    crane(0, 7, [0, 1.5, 0], 10, 15),
    // high lane over the pit: ranks below, wellhead behind, nobody blocks
    tracking(7, 14, [0, 1.0, -2], 9, 6, 2.0),
    pushIn(14, DUR, [2.2, 1.0, 2.5], 6, 2.6, 0.5, 0.6),
  ];
  return staged(ctx, DUR, shots, (junk) => {
    groundDisc(ctx, junk, '#c9a875', '#a8895a');
    const st = new Static();
    // the pit: earthen walls, a wooden railing, the ramp the farmer found
    st.box('#8a6a48', [0, -0.7, -3], [13, 0.3, 7]);
    for (const [x, z, w, d] of [[0, -6.8, 13, 0.8], [0, 0.8, 13, 0.8], [-6.8, -3, 0.8, 7.6], [6.8, -3, 0.8, 7.6]] as const) {
      st.box('#a8825a', [x, -0.2, z], [w, 1.0, d]);
    }
    for (let i = 0; i < 7; i++) {
      st.cyl('#6b4a30', [-6 + i * 2, 0.7, 1.6], 0.06, 1.0, 6);
    }
    st.box('#8a6a44', [0, 1.25, 1.6], [12.4, 0.08, 0.08]);
    // the farmer's old wellhead where it all started
    st.cyl('#9a8570', [-5.5, 0.45, 4.5], 0.8, 0.9, 12);
    st.cone('#8a5a3a', [-5.5, 1.5, 4.5], 1.2, 0.8, 4, Math.PI / 4);
    st.build(ctx.root, true, junk);

    const rank = new THREE.InstancedMesh(soldierGeo(), clay('#b08a5a', { roughness: 0.95 }), 12);
    junk.push(rank);
    {
      const m = new THREE.Matrix4();
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0.06, 0));
      for (let i = 0; i < 12; i++) {
        const col = i % 3, row = Math.floor(i / 3);
        m.compose(
          new THREE.Vector3(-3.4 + col * 3.0, -0.55, -4.6 + row * 1.5),
          q, new THREE.Vector3(1, 0.95 + (i % 4) * 0.04, 1));
        rank.setMatrixAt(i, m);
      }
      rank.instanceMatrix.needsUpdate = true;
    }
    rank.castShadow = true;
    ctx.root.add(rank);

    // a shaft of pit light that finds the soldiers at the highlight (own material)
    const shaftMat = new THREE.MeshBasicMaterial({
      color: '#fff2c8', transparent: true, opacity: 0,
      side: THREE.DoubleSide, depthWrite: false,
    });
    junk.push(shaftMat);
    const shaftGeo = new THREE.PlaneGeometry(3.2, 7);
    shaftGeo.rotateX(0.3);
    junk.push(shaftGeo);
    const shaft = new THREE.Mesh(shaftGeo, shaftMat);
    shaft.position.set(-1, 3.4, -3);
    ctx.root.add(shaft);

    const rigs: Walker[] = [];
    const farmer = ctx.makeCharacter(lookFor(1));
    farmer.root.position.set(-4.4, 0, 3.4);
    farmer.root.rotation.y = 2.6;
    const kid = ctx.makeCharacter(lookFor(9));
    kid.root.position.set(-5.0, 0, 3.0);
    kid.root.rotation.y = 2.4;
    const guide = ctx.makeCharacter(lookFor(17));
    guide.root.position.set(5.2, 0, 2.6);
    guide.root.rotation.y = -2.4;
    const digger = ctx.makeCharacter(lookFor(25));
    digger.root.position.set(1.4, -0.55, -1.6);
    digger.root.rotation.y = Math.PI;
    ctx.root.add(farmer.root, kid.root, guide.root, digger.root);
    rigs.push({ rig: farmer, speed: 1.3 }, { rig: kid, speed: 1.6 }, { rig: guide, speed: 1.4 }, { rig: digger, speed: 1.2 });
    const rabbits = [makeRabbit(0.8), makeRabbit(0.65)];
    rabbits[0]!.group.position.set(5.2, 0, 0.4);
    rabbits[1]!.group.position.set(-5.8, 0, 0.8);
    for (const r of rabbits) ctx.root.add(r.group);

    const cues: Cue[] = [
      { at: 2, run: () => ctx.say(guide, `${ctx.phrase.local} (${ctx.phrase.latin})`, 5) },
      {
        at: 10, run: () => {
          kid.playEmote('cheer'); farmer.playEmote('wave');
          ctx.sound('place');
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
        // the digger brushes dust, patient as ever; light finds the ranks
        digger.root.rotation.x = 0.35 + Math.sin(t * 1.4) * 0.1;
        shaftMat.opacity = t < 9 ? 0 : Math.min(0.28, (t - 9) * 0.05);
        // the kid points at the nearest soldier, then hops
        if (t > 10 && t < 14) {
          kid.root.position.y = Math.abs(Math.sin(t * 6)) * 0.15;
        } else {
          kid.root.position.y = 0;
        }
      },
    };
  });
};
