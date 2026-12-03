// AU scenes part B: traditions (backyard cricket), food (barbie + pies), history (cliff stories), genius (flying doctors).
import * as THREE from 'three';
import type { SceneBuilder } from '../kit-types.ts';
import {
  P, ez, Part, M4, batch, villagers, idleCrowd,
  gumTree, grassTree, spinifex, bbq, cricket, pieStand,
  esky, bulbString, butterflyCloud, galleryPanel, perch, scene, crane, pushIn, orbit, lowAngle,
} from './au-help.ts';
import { discGeo, shadeDisc } from '../props.ts';
import { kangaroo, emu, quokka, kookaburra, type Beast } from './au-animals.ts';

function groundDisc(ctx: Parameters<SceneBuilder>[0], junk: { dispose(): void }[], c0: string, c1: string, r = 21): void {
  const g = discGeo(r);
  shadeDisc(g);
  const mat = new THREE.MeshStandardMaterial({ color: c0, roughness: 1, vertexColors: true });
  junk.push(g, mat);
  const m = new THREE.Mesh(g, mat);
  m.position.y = -0.02; m.receiveShadow = true;
  ctx.root.add(m);
  void c1;
}

// traditions: long summer means backyard cricket, grandma in thongs, littlest bowls.
export const traditionsCricket: SceneBuilder = (ctx) => {
  const DUR = 22;
  const shots = [
    crane(P(-12, 7, 15), P(6, 3, 11), P(0, 1, 0), P(0, 1, 0), 0, 8),
    pushIn(P(7, 1.5, 8), P(2.5, 1.2, 4), P(-2, 1, -2), 8, 15),
    lowAngle(P(-4.5, 0.6, 6), P(-4, 1.2, -4), P(5, 1.6, -5), 15, DUR),
  ];
  return scene(ctx, DUR, shots, (junk) => {
    groundDisc(ctx, junk, '#69a84f', '#4a7a3a');
    const parts: Part[] = [];
    // paling fence ring
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      parts.push({ g: new THREE.BoxGeometry(1.1, 1.1, 0.08), c: '#c8a878', m: M4(Math.cos(a) * 15, 0.55, Math.sin(a) * 12, { ry: -a + Math.PI / 2 }) });
    }
    perch(parts, -8.5, 6.8, 1.6);
    gumTree(parts, -11, -6, 6.5); gumTree(parts, 11, -5, 6);
    esky(parts, 6, 5, 0.4);
    const balls: THREE.Mesh[] = [];
    cricket(parts, balls, junk, -4, -2, 0.2);
    const bulbs = bulbString(junk, parts, -10, -6, 10, -6, 4.2);
    const stat = batch(parts);
    if (stat) { ctx.root.add(stat); junk.push(stat.geometry); }
    for (const b of balls) ctx.root.add(b);
    ctx.root.add(bulbs);
    const ball = balls[0]!;
    const vil = villagers(ctx, junk, 4, { r: 6.5, arc: Math.PI * 1.7 });
    const kk = kookaburra(junk, -8.5, 1.6, 6.8, 2.6, 0.9);
    ctx.root.add(kk.g);
    const qq = quokka(junk, 8, 5.5, -2.8, 0.9);
    ctx.root.add(qq.g);
    let bowled = false;
    return {
      say() { ctx.say(vil[3]!.rig, ctx.phrase.local, 4); ctx.sound('join'); },
      update(t: number, dt: number) {
        idleCrowd(vil, t, dt, t > 4 && t < 18);
        kk.update(t); qq.update(t + 1);
        // beginning: bowler runs up; highlight: the ball flies, batter swings; end: cheers
        const flight = Math.max(0, Math.min(1, (t - 6) / 1.2));
        ball.position.set(-4 + flight * 7.5, 1 + Math.sin(flight * Math.PI) * 1.2, -1.6 + flight * -0.4);
        if (flight >= 1 && !bowled) {
          bowled = true;
          vil[2]!.rig.playEmote('cheer'); vil[3]!.rig.playEmote('cheer');
          ctx.sound('win');
        }
        if (t > 17) ball.position.set(-4, 1, -2);
      },
    };
  });
};

// food: the sizzling barbecue plus the pie stand at the footy.
export const foodBarbie: SceneBuilder = (ctx) => {
  const DUR = 20;
  const shots = [
    pushIn(P(-10, 2.6, 12), P(-3.5, 1.7, 6.5), P(0, 1, -1), 0, 7),
    orbit(0, 1.1, 0, 11, 3.4, 5.2, 2.8, 7, 14),
    crane(P(4, 1.8, 8), P(-9, 6.5, 14), P(0, 1, 0), P(0, 1, -3), 14, DUR),
  ];
  return scene(ctx, DUR, shots, (junk) => {
    groundDisc(ctx, junk, '#7cc243', '#4a7a3a');
    const parts: Part[] = [];
    bbq(parts, -1.5, -1, 0.3);
    pieStand(parts, 5, -4, -0.3);
    // picnic rugs
    parts.push({ g: new THREE.BoxGeometry(2.2, 0.06, 1.8), c: '#c8443a', m: M4(-4.5, 0.03, 3.5, { ry: 0.3 }) });
    parts.push({ g: new THREE.BoxGeometry(2.2, 0.06, 1.8), c: '#f2b134', m: M4(3.5, 0.03, 4, { ry: -0.2 }) });
    // lamington plate + damper loaf on the rug
    for (let i = 0; i < 4; i++) {
      parts.push({ g: new THREE.BoxGeometry(0.28, 0.2, 0.28), c: '#4a2c1c', m: M4(-4.8 + (i % 2) * 0.4, 0.16, 3.3 + Math.floor(i / 2) * 0.4, { ry: i }) });
    }
    parts.push({ g: new THREE.SphereGeometry(0.35, 10, 8), c: '#c99a5e', m: M4(3.3, 0.2, 3.9, { s: [1, 0.6, 1] }) });
    gumTree(parts, -10, -7, 6); gumTree(parts, 10, -7, 7);
    const stat = batch(parts);
    if (stat) { ctx.root.add(stat); junk.push(stat.geometry); }
    // heat shimmer over the barbie: small rising puffs
    const puffGeo = new THREE.SphereGeometry(0.09, 8, 6);
    junk.push(puffGeo);
    const puffMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.16, fog: false });
    junk.push(puffMat);
    const puffs: THREE.Mesh[] = [];
    for (let i = 0; i < 3; i++) {
      const p = new THREE.Mesh(puffGeo, puffMat);
      p.position.set(-1.5, 1.3, -1);
      ctx.root.add(p); puffs.push(p);
    }
    const vil = villagers(ctx, junk, 4, { r: 5.5, arc: Math.PI * 1.8 });
    const k1 = kookaburra(junk, 5.6, 2.9, -4.4, 0.4, 0.9);
    ctx.root.add(k1.g);
    const q = quokka(junk, -6, 5.5, 2.8, 0.9);
    ctx.root.add(q.g);
    let sizzled = false;
    return {
      say() { ctx.say(vil[0]!.rig, ctx.phrase.local, 4); },
      update(t: number, dt: number) {
        idleCrowd(vil, t, dt, t > 5 && t < 15);
        for (let i = 0; i < puffs.length; i++) {
          const p = puffs[i]!;
          const k = ((t * 0.5 + i / puffs.length) % 1);
          p.position.set(-1.5 + Math.sin((t + i * 2)) * 0.15, 1.2 + k * 1.6, -1 + Math.cos(t + i) * 0.1);
          p.scale.setScalar(0.5 + k * 1.4);
        }
        k1.update(t); q.update(t);
        if (t > 5 && !sizzled) { ctx.sound('start'); sizzled = true; }
      },
    };
  });
};

// history: sunrise on the ancient cliffs, stories live on in dance and song.
export const historyCliffs: SceneBuilder = (ctx) => {
  const DUR = 22;
  const shots = [
    crane(P(-13, 8, 14), P(5, 2.6, 10), P(0, 2, -4), P(0, 1.4, -2), 0, 8),
    pushIn(P(7, 2.2, 9), P(2.5, 1.6, 4.5), P(-1, 1.2, -5), 8, 15),
    lowAngle(P(-5, 0.7, 5), P(-5, 2.5, -8), P(3, 1.6, -6), 15, DUR),
  ];
  return scene(ctx, DUR, shots, (junk) => {
    groundDisc(ctx, junk, '#a8512f', '#7a3a20');
    const parts: Part[] = [];
    // layered cliff wall across the back
    for (let i = 0; i < 7; i++) {
      const w = 6 - (i % 3), x = -14 + i * 4.6;
      parts.push({ g: new THREE.BoxGeometry(w, 2.2 + (i % 3) * 0.9, 2.5), c: i % 2 ? '#8a3f22' : '#a8512f', m: M4(x, 1.4 + (i % 2) * 0.4, -13.5 - (i % 2) * 1.5, { ry: 0.06 * (i - 3) }) });
      parts.push({ g: new THREE.BoxGeometry(w * 0.9, 0.5, 2.7), c: '#d8763a', m: M4(x, 2.9 + (i % 2) * 0.4, -13.5 - (i % 2) * 1.5, { ry: 0.06 * (i - 3) }) });
    }
    spinifex(parts, -8, 4, 1.2, '#8a9a5a'); spinifex(parts, 8, 5, 1.0, '#a8a078');
    grassTree(parts, -12, 1, 1.1); grassTree(parts, 12, 0, 1.0);
    const stat = batch(parts);
    if (stat) { ctx.root.add(stat); junk.push(stat.geometry); }
    const gal = galleryPanel(junk, -4.5, 1.7, -12, 0.1, 4.4, 2.6);
    ctx.root.add(gal);
    // butterflies drift where artists painted long ago
    const flies = butterflyCloud(junk, 8, -4, 2.2, -6, 5);
    const vil = villagers(ctx, junk, 4, { r: 5, arc: Math.PI * 1.5 });
    const roo = kangaroo(junk, 9, 6, -2.2, 0.8, 0.5);
    ctx.root.add(roo.g);
    const qq = quokka(junk, -8, 5.5, 2.5, 0.9);
    ctx.root.add(qq.g);
    let danced = false;
    return {
      say() { ctx.say(vil[1]!.rig, ctx.phrase.local, 4); },
      update(t: number, dt: number) {
        const dancing = t > 4 && t < 18;
        idleCrowd(vil, t, dt, dancing);
        if (dancing && !danced) { for (const c of vil) c.rig.playEmote('dance'); ctx.sound('start'); danced = true; }
        roo.update(t * 0.5);
        qq.update(t);
        flies.update(t);
      },
    };
  });
};

// genius: the flying doctors land on the red strip, kids wave, Hills Hoist turns.
export const geniusDoctors: SceneBuilder = (ctx) => {
  const DUR = 24;
  const shots = [
    crane(P(-14, 9, 16), P(4, 3, 12), P(0, 1, -4), P(0, 1.2, 0), 0, 8),
    orbit(0, 1, 0, 12, 0.8, 2.4, 2.2, 8, 16),
    pushIn(P(6, 1.6, 8), P(2, 1.2, 4), P(-4, 1.6, -6), 16, DUR),
  ];
  return scene(ctx, DUR, shots, (junk) => {
    groundDisc(ctx, junk, '#b4502a', '#8a3a20');
    const parts: Part[] = [];
    // red airstrip windsock + shed
    parts.push({ g: new THREE.CylinderGeometry(0.08, 0.1, 4, 8), c: '#e8e0cc', m: M4(10, 2, -4, {}) });
    parts.push({ g: new THREE.BoxGeometry(3.4, 2.2, 2.6), c: '#d9b382', m: M4(-9, 1.1, -7, { ry: 0.3 }) });
    parts.push({ g: new THREE.ConeGeometry(2.6, 1.4, 4), c: '#7a4a3a', m: M4(-9, 2.9, -7, { ry: 0.3 + Math.PI / 4 }) });
    // Hills Hoist: pole, cross arms, washing
    parts.push({ g: new THREE.CylinderGeometry(0.07, 0.09, 3.4, 8), c: '#b8bcc0', m: M4(7, 1.7, 3.5, {}) });
    for (const a of [0, Math.PI / 2]) {
      parts.push({ g: new THREE.BoxGeometry(2.6, 0.06, 0.08), c: '#b8bcc0', m: M4(7 + Math.cos(a) * 0, 3.3, 3.5, { ry: a }) });
    }
    parts.push({ g: new THREE.BoxGeometry(0.7, 0.8, 0.04), c: '#fbf4e4', m: M4(6.2, 2.8, 3.5, {}) });
    parts.push({ g: new THREE.BoxGeometry(0.7, 0.8, 0.04), c: '#7cc2e8', m: M4(7.8, 2.8, 3.5, {}) });
    spinifex(parts, -4, 8, 1.1, '#a8a078'); spinifex(parts, 3, 9, 0.9, '#8a9a5a');
    gumTree(parts, -12, 5, 5.5);
    const stat = batch(parts);
    if (stat) { ctx.root.add(stat); junk.push(stat.geometry); }
    // toy RFDS plane: merged clay, propeller spins, lands then takes off again
    const planeParts: Part[] = [
      { g: new THREE.CylinderGeometry(0.45, 0.3, 3.4, 12), c: '#fbf4e4', m: M4(0, 0, 0, { rx: Math.PI / 2 }) },
      { g: new THREE.SphereGeometry(0.45, 12, 10), c: '#cc142b', m: M4(0, 0.1, 1.5, { s: [1, 0.8, 0.8] }) },
      { g: new THREE.BoxGeometry(4.6, 0.12, 0.9), c: '#cc142b', m: M4(0, 0.15, 0.2, {}) },
      { g: new THREE.BoxGeometry(1.6, 0.1, 0.7), c: '#cc142b', m: M4(0, 0.25, -1.6, {}) },
      { g: new THREE.CylinderGeometry(0.06, 0.06, 0.5, 8), c: '#2c2c30', m: M4(-0.3, -0.6, 0.6, {}) },
      { g: new THREE.CylinderGeometry(0.06, 0.06, 0.5, 8), c: '#2c2c30', m: M4(0.3, -0.6, 0.6, {}) },
      { g: new THREE.SphereGeometry(0.18, 8, 6), c: '#7cc2e8', m: M4(0, 0.35, 0.7, {}) },
    ];
    // NOTE: batch() uses shared geos; fresh geos here are merged then freed below
    const lp: { g: THREE.BufferGeometry; c: string; m: THREE.Matrix4 }[] = planeParts.map((p) => ({ g: p.g.clone(), c: p.c, m: p.m }));
    const plane = batch(lp);
    planeParts.forEach((p) => p.g.dispose());
    const propGeo = new THREE.BoxGeometry(0.12, 1.6, 0.06);
    junk.push(propGeo);
    const propMat = new THREE.MeshStandardMaterial({ color: '#4a4a50', roughness: 0.6 });
    junk.push(propMat);
    const prop = new THREE.Mesh(propGeo, propMat);
    prop.position.set(0, 0, 1.75);
    const planeG = new THREE.Group();
    if (plane) { planeG.add(plane); junk.push(plane.geometry); }
    planeG.add(prop);
    planeG.scale.setScalar(0.9);
    ctx.root.add(planeG);
    // windsock cone waves
    const sockGeo = new THREE.ConeGeometry(0.28, 1.4, 8);
    junk.push(sockGeo);
    const sockMat = new THREE.MeshStandardMaterial({ color: '#e8742a', roughness: 0.8, side: THREE.DoubleSide });
    junk.push(sockMat);
    const sock = new THREE.Mesh(sockGeo, sockMat);
    sock.position.set(10.7, 3.8, -4); sock.rotation.z = Math.PI / 2 - 0.2;
    ctx.root.add(sock);
    const vil = villagers(ctx, junk, 4, { r: 6, arc: 1.8 });
    const em = emu(junk, -6, 7, 2.4, 0.8);
    ctx.root.add(em.g);
    let cheered = false;
    return {
      say() { ctx.say(vil[0]!.rig, ctx.phrase.local, 4); },
      update(t: number, dt: number) {
        idleCrowd(vil, t, dt);
        em.update(t);
        prop.rotation.z = t * 30;
        sock.rotation.y = Math.sin(t * 2.5) * 0.3;
        // beginning: plane descends; highlight: touchdown + kids cheer; end: lifts away
        const k = t / DUR;
        const alt = k < 0.35 ? (1 - ez(k / 0.35)) * 9 + 1.2 : k < 0.6 ? 1.2 : ez((k - 0.6) / 0.4) * 10 + 1.2;
        const px = -16 + ez(Math.min(1, k * 1.15)) * 30;
        planeG.position.set(px, alt, -3 + Math.sin(k * 9) * 0.4);
        planeG.rotation.y = Math.PI / 2 - 0.15;
        planeG.rotation.z = k < 0.35 ? -0.18 : k < 0.6 ? 0 : 0.22;
        if (k > 0.36 && k < 0.6 && !cheered) {
          cheered = true;
          for (const c of vil) c.rig.playEmote('cheer');
          ctx.sound('win');
        }
      },
    };
  });
};
