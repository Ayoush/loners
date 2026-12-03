// CN border: a red-and-gold checkpoint booth, a friendly officer, and the
// passport stamp moment (close-up of the stamp landing, ink burst, thump).
import * as THREE from 'three';
import type { SceneBuilder } from '../kit-types.ts';
import {
  Static, ballGeo, clay, groundDisc, idleAll, lookFor,
  lowAngle, pushIn, runCues, staged, tracking, walkTo,
  type Cue, type Walker,
} from './cn-shared.ts';
import { makeCrane, makeRabbit } from './cn-animals.ts';

export const cnBorder: SceneBuilder = (ctx) => {
  const DUR = 24;
  const padPos = new THREE.Vector3(-1.2, 1.02, -2.8);
  const shots = [
    tracking(0, 7, [0, 1.4, 2], 11, 9, 1.8),
    // the stamp close-up: pad, tool and officer's hand in one warm frame
    pushIn(7, 14, [-0.9, 1.1, -2.6], 3.8, 2.7, 0.6, -0.5),
    lowAngle(14, DUR, [5, 1.0, 5], [-2, 2.0, -4], 1.2),
  ];
  return staged(ctx, DUR, shots, (junk) => {
    groundDisc(ctx, junk, '#b89a6a', '#8a6f45');
    const st = new Static();
    // the booth: red walls, gold tile cap, serving hatch, counter
    st.box('#b84a34', [-2, 1.1, -4], [2.6, 2.2, 2.0]);
    st.cone('#e8a13c', [-2, 2.9, -4], 2.2, 1.2, 4, Math.PI / 4);
    st.ball('#e8a13c', [-2, 3.7, -4], [0.25, 0.25, 0.25]);
    st.box('#6a3628', [-2, 1.5, -2.95], [1.2, 0.6, 0.1]); // serving hatch shade
    st.box('#8a4f2e', [-1.4, 0.95, -2.5], [1.6, 0.14, 0.7]); // counter
    // the stamp pad on the counter
    st.box('#3f3f46', [-1.2, 0.99, -2.8], [0.5, 0.06, 0.5]);
    // flag pair: red silk, gold dots for stars
    for (const fx of [-4.2, 0.2]) {
      st.cyl('#6b4a30', [fx, 1.5, -5], 0.05, 3.0, 6);
      st.box('#c8352a', [fx + 0.45, 2.4, -5], [0.85, 0.55, 0.04]);
      st.ball('#e8c83c', [fx + 0.25, 2.5, -4.97], [0.07, 0.07, 0.03]);
      st.ball('#e8c83c', [fx + 0.5, 2.55, -4.97], [0.04, 0.04, 0.03]);
      st.ball('#e8c83c', [fx + 0.5, 2.35, -4.97], [0.04, 0.04, 0.03]);
    }
    // paper lanterns flanking the gate
    st.cyl('#6b4a30', [-4.2, 1.1, -1], 0.07, 2.2, 6);
    st.cyl('#6b4a30', [2.6, 1.1, -1], 0.07, 2.2, 6);
    st.ball('#ff9a3c', [-4.2, 2.4, -1], [0.24, 0.3, 0.24]);
    st.ball('#ff9a3c', [2.6, 2.4, -1], [0.24, 0.3, 0.24]);
    // fence posts guiding the lane
    for (let i = 0; i < 5; i++) {
      st.cyl('#6b4a30', [-5.5, 0.5, 0.5 + i * 2.2], 0.07, 1.0, 6);
      st.cyl('#6b4a30', [5.5, 0.5, 0.5 + i * 2.2], 0.07, 1.0, 6);
    }
    st.build(ctx.root, true, junk);

    // barrier arm: striped, lifts to let the traveller through
    const armGeo = new THREE.BoxGeometry(3.4, 0.12, 0.12);
    junk.push(armGeo);
    const arm = new THREE.Mesh(armGeo, clay('#fbf4e4'));
    const armG = new THREE.Group();
    armG.position.set(3.4, 1.0, -2);
    arm.position.x = -1.7;
    armG.add(arm);
    // red stripes on the arm
    const stripeGeo = new THREE.BoxGeometry(0.4, 0.13, 0.13);
    junk.push(stripeGeo);
    const stripeMat = clay('#c8352a');
    for (let i = 0; i < 3; i++) {
      const s = new THREE.Mesh(stripeGeo, stripeMat);
      s.position.x = -0.8 - i * 0.9;
      arm.add(s);
    }
    ctx.root.add(armG);
    const post = new THREE.Mesh(ballGeo(1), clay('#8a8a8e'));
    post.scale.set(0.35, 0.5, 0.35);
    post.position.set(3.4, 0.5, -2);
    ctx.root.add(post);

    // the passport: red cover, gold dot, flies both ways
    const passGeo = new THREE.BoxGeometry(0.24, 0.035, 0.32);
    junk.push(passGeo);
    const passport = new THREE.Mesh(passGeo, clay('#c8352a'));
    passport.castShadow = true;
    ctx.root.add(passport);
    const sealGeo = new THREE.CylinderGeometry(0.05, 0.05, 0.045, 10);
    junk.push(sealGeo);
    const seal = new THREE.Mesh(sealGeo, clay('#e8c83c'));
    seal.position.y = 0.01;
    passport.add(seal);

    // the stamp tool hovering over the pad
    const stampG = new THREE.Group();
    const stampWoodGeo = new THREE.CylinderGeometry(0.09, 0.11, 0.22, 10);
    junk.push(stampWoodGeo);
    const stampWood = new THREE.Mesh(stampWoodGeo, clay('#6b4a30'));
    stampWood.position.y = 0.22;
    const stampBaseGeo = new THREE.CylinderGeometry(0.16, 0.18, 0.12, 12);
    junk.push(stampBaseGeo);
    const stampBase = new THREE.Mesh(stampBaseGeo, clay('#c8352a'));
    stampG.add(stampWood, stampBase);
    stampG.position.set(padPos.x, padPos.y + 1.2, padPos.z);
    ctx.root.add(stampG);
    // ink burst ring: pops and fades the instant the stamp lands
    const inkMat = new THREE.MeshBasicMaterial({
      color: '#c8352a', transparent: true, opacity: 0,
      side: THREE.DoubleSide, depthWrite: false,
    });
    junk.push(inkMat);
    const inkGeo = new THREE.RingGeometry(0.18, 0.3, 20);
    inkGeo.rotateX(-Math.PI / 2);
    junk.push(inkGeo);
    const ink = new THREE.Mesh(inkGeo, inkMat);
    ink.position.set(padPos.x, padPos.y + 0.05, padPos.z);
    ctx.root.add(ink);
    // landed chop mark left on the pad
    const chopGeo = new THREE.BoxGeometry(0.2, 0.012, 0.2);
    junk.push(chopGeo);
    const chop = new THREE.Mesh(chopGeo, clay('#c8352a'));
    chop.visible = false;
    chop.position.set(padPos.x, padPos.y + 0.045, padPos.z);
    ctx.root.add(chop);

    const rigs: Walker[] = [];
    // the officer leans at the window-side end of the counter, facing the lane
    const officer = ctx.makeCharacter(lookFor(5));
    officer.root.position.set(-0.3, 0, -2.7);
    officer.root.rotation.y = 0.57;
    const traveller = ctx.makeCharacter(lookFor(0));
    traveller.root.position.set(2.6, 0, 9);
    traveller.root.rotation.y = Math.PI;
    ctx.root.add(officer.root, traveller.root);
    const offW = { rig: officer, speed: 1.4 };
    const traW = { rig: traveller, speed: 2.0 };
    rigs.push(offW, traW);
    const rabbit = makeRabbit(0.8);
    rabbit.group.position.set(-4.8, 0, 0.6);
    ctx.root.add(rabbit.group);
    const cranes = [makeCrane(1.0), makeCrane(0.8)];
    for (const c of cranes) ctx.root.add(c.group);

    const cues: Cue[] = [
      { at: 1.5, run: () => ctx.say(officer, `${ctx.phrase.local} (${ctx.phrase.latin})`, 6) },
      {
        at: 11, run: () => {
          ctx.sound('stamp');
          inkMat.opacity = 0.95;
          chop.visible = true;
        },
      },
      {
        at: 16, run: () => {
          traveller.playEmote('cheer');
          officer.playEmote('wave');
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
        // beginning: the traveller walks up the lane to the window
        if (t < 7) {
          walkTo(traW, dt, 0.4, -1.6);
        } else {
          traW.rig.update(0, dt, 0);
          traveller.root.rotation.y = Math.PI;
        }
        // the passport travels: hand to hand, then under the stamp
        const travHand = new THREE.Vector3(0.4, 1.2, -1.6);
        const offHand = new THREE.Vector3(-0.6, 1.25, -2.5);
        if (t < 4) {
          passport.position.copy(travHand).add(new THREE.Vector3(0, 0, 0.3));
          passport.rotation.y = 0;
        } else if (t < 6.5) {
          const k = (t - 4) / 2.5;
          passport.position.lerpVectors(travHand, offHand, k * k * (3 - 2 * k));
          passport.rotation.y = k * 2;
        } else if (t < 14) {
          passport.position.lerp(padPos, Math.min(1, dt * 3));
          passport.rotation.y *= 0.95;
        } else if (t < 16.5) {
          const k = (t - 14) / 2.5;
          passport.position.lerpVectors(padPos, travHand, k * k * (3 - 2 * k));
        } else {
          passport.position.copy(travHand);
        }
        // the stamp hovers, then lands with a thump at t=11
        if (t < 9) {
          stampG.position.y = padPos.y + 1.2 + Math.sin(t * 1.5) * 0.08;
        } else if (t < 11) {
          const k = (t - 9) / 2;
          stampG.position.y = padPos.y + 1.2 - k * k * k * 1.12;
        } else if (t < 12.5) {
          stampG.position.y = padPos.y + 0.08;
        } else {
          stampG.position.y += ((padPos.y + 1.2) - stampG.position.y) * Math.min(1, dt * 2);
        }
        // ink burst pops and fades
        if (inkMat.opacity > 0) {
          ink.scale.setScalar(ink.scale.x + dt * 3.5);
          inkMat.opacity = Math.max(0, inkMat.opacity - dt * 1.4);
        } else {
          ink.scale.setScalar(1);
        }
        // barrier lifts once stamped; traveller strolls through waving
        armG.rotation.z = t < 15 ? 0 : Math.min(1.2, armG.rotation.z + dt * 1.2);
        if (t > 16) {
          walkTo(traW, dt, 1.8, -7.5);
        }
        officer.root.rotation.y = 0.57 + Math.sin(t * 0.6) * 0.12;
        cranes.forEach((c, i) => {
          const a = t * 0.28 + i * Math.PI;
          c.group.position.set(Math.cos(a) * 11, 9 + i * 1.5, -3 + Math.sin(a) * 7);
          c.group.rotation.y = -a;
          c.update(t, dt, false);
        });
      },
    };
  });
};
