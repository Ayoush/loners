// AU scenes part C: today (reef hope), world (lifesavers), beliefs (mateship),
// hospitality (beach barbie) and the border checkpoint with its stamp moment.
import * as THREE from 'three';
import type { SceneBuilder } from '../kit-types.ts';
import {
  P, Part, M4, batch, villagers, idleCrowd,
  gumTree, spinifex, flagPair, bbq, esky,
  surfboard, bulbString, perch, foam, scene, crane, pushIn, orbit, lowAngle,
} from './au-help.ts';
import { discGeo, shadeDisc } from '../props.ts';
import { koala, quokka, kookaburra, dolphin, turtle, hatchling } from './au-animals.ts';

function groundDisc(ctx: Parameters<SceneBuilder>[0], junk: { dispose(): void }[], c0: string, r = 21): void {
  const g = discGeo(r);
  shadeDisc(g);
  const mat = new THREE.MeshStandardMaterial({ color: c0, roughness: 1, vertexColors: true });
  junk.push(g, mat);
  const m = new THREE.Mesh(g, mat);
  m.position.y = -0.02; m.receiveShadow = true;
  ctx.root.add(m);
}

// today: hatchlings run for the sea, a koala watches from the gum tree.
export const todayReef: SceneBuilder = (ctx) => {
  const DUR = 22;
  const shots = [
    crane(P(-12, 8, 15), P(6, 3, 11), P(0, 0.8, -3), P(0, 1, 0), 0, 8),
    pushIn(P(5, 1.4, 8), P(1.5, 1.0, 3.5), P(-1, 0.8, -5), 8, 15),
    orbit(0, 1.2, -2, 10, 0.4, 1.9, 2.6, 15, DUR),
  ];
  return scene(ctx, DUR, shots, (junk) => {
    groundDisc(ctx, junk, '#f2ead2');
    const parts: Part[] = [];
    // coral heads in the shallows: low bushy mounds, no fingers
    const corals: [number, number, string][] = [[-5, -10, '#d8768a'], [-2, -11, '#f2a8b8'], [3, -10, '#e8748a'], [6, -11, '#c86a9a']];
    for (const [x, z, c] of corals) {
      parts.push({ g: new THREE.SphereGeometry(0.7, 8, 6), c, m: M4(x, 0.05, z, { s: [1, 0.5, 1] }) });
      parts.push({ g: new THREE.SphereGeometry(0.45, 8, 6), c: '#f2c4d0', m: M4(x + 0.5, 0.15, z + 0.3, { s: [1, 0.6, 1] }) });
      parts.push({ g: new THREE.SphereGeometry(0.4, 8, 6), c, m: M4(x - 0.5, 0.12, z - 0.2, { s: [1, 0.7, 1] }) });
    }
    // solar panels blooming on the dune: sheep graze beneath (white blobs)
    for (const dx of [-9, -6.5]) {
      parts.push({ g: new THREE.BoxGeometry(2.2, 0.1, 1.4), c: '#1c3a6a', m: M4(dx, 1.3, 7.5, { rx: -0.4 }) });
      parts.push({ g: new THREE.CylinderGeometry(0.07, 0.07, 1.3, 6), c: '#8a8f96', m: M4(dx, 0.65, 7.5, {}) });
    }
    for (let i = 0; i < 3; i++) {
      parts.push({ g: new THREE.SphereGeometry(0.4, 8, 6), c: '#f0ece0', m: M4(-8 + i * 2.2, 0.3, 5.5 + (i % 2), { s: [1, 0.8, 1.2] }) });
      parts.push({ g: new THREE.SphereGeometry(0.16, 8, 6), c: '#4a3a30', m: M4(-8 + i * 2.2, 0.5, 6.4 + (i % 2), {}) });
    }
    // dune tufts + gum tree with a fork for the koala
    spinifex(parts, 8, 4, 1.1, '#6a9a5a'); spinifex(parts, -11, 2, 1.0, '#a8a078');
    parts.push({ g: new THREE.CylinderGeometry(0.32, 0.4, 5, 8), c: '#e8d8c0', m: M4(10, 2.5, -3, {}) });
    parts.push({ g: new THREE.CylinderGeometry(0.16, 0.2, 2.4, 8), c: '#e8d8c0', m: M4(9.2, 4.6, -3, { rz: 0.6 }) });
    for (let i = 0; i < 4; i++) {
      parts.push({ g: new THREE.SphereGeometry(0.9, 8, 6), c: i % 2 ? '#5a7a52' : '#3f5a3a', m: M4(10 + Math.cos(i * 1.7) * 1.3, 5.6 + (i % 2) * 0.5, -3 + Math.sin(i * 1.7) * 1.3, {}) });
    }
    const stat = batch(parts);
    if (stat) { ctx.root.add(stat); junk.push(stat.geometry); }
    // sea strip
    const wgeo = new THREE.PlaneGeometry(44, 12);
    wgeo.rotateX(-Math.PI / 2);
    const wmat = new THREE.MeshStandardMaterial({ color: '#1e9aaa', roughness: 0.3, transparent: true, opacity: 0.92 });
    junk.push(wgeo, wmat);
    const water = new THREE.Mesh(wgeo, wmat);
    water.position.set(0, 0.02, -15); water.receiveShadow = true;
    ctx.root.add(water);
    ctx.root.add(foam(junk, 44, 0, -8.8));
    const vil = villagers(ctx, junk, 3, { r: 5, arc: 1.6, a0: 3.6 });
    const babies = [
      hatchling(junk, -2.5, 0.5, -3, -9.5, 4, 9),
      hatchling(junk, -1, 1, -1.5, -9.5, 4.6, 9),
      hatchling(junk, 0.5, 0.5, 0.5, -9.5, 5.2, 9),
      hatchling(junk, 2, 1, 2.5, -9.5, 5.8, 9),
      hatchling(junk, 3.2, 0.5, 4, -9.5, 6.4, 9),
    ];
    for (const b of babies) ctx.root.add(b.g);
    const mum = turtle(junk, 0, -14, 6, 0.25, 0);
    ctx.root.add(mum.g);
    const ko = koala(junk, 10, 3.1, -3, 1.0);
    ctx.root.add(ko.g);
    let cheered = false;
    return {
      say() { ctx.say(vil[1]!.rig, ctx.phrase.local, 4); },
      update(t: number, dt: number) {
        idleCrowd(vil, t, dt);
        for (const b of babies) b.update(t);
        mum.update(t);
        ko.update(t);
        water.position.y = 0.02 + Math.sin(t * 1.1) * 0.03;
        if (t > 12 && !cheered) { cheered = true; ctx.sound('win'); for (const c of vil) c.rig.playEmote('cheer'); }
      },
    };
  });
};

// world: surf lifesavers run into the waves; clubbies teach the nippers.
export const worldRescue: SceneBuilder = (ctx) => {
  const DUR = 20;
  const shots = [
    crane(P(-11, 6, 14), P(7, 2.6, 10), P(0, 1, -4), P(0, 1, -2), 0, 7),
    pushIn(P(1, 1.0, 2), P(0, 0.9, -2), P(-1, 0.7, -9), 7, 13),
    lowAngle(P(-5, 0.7, 5), P(-5, 1.2, -8), P(4, 1.4, -10), 13, DUR),
  ];
  return scene(ctx, DUR, shots, (junk) => {
    groundDisc(ctx, junk, '#f2ead2');
    const parts: Part[] = [];
    const flags: THREE.Mesh[] = [];
    flagPair(parts, flags, junk, -5.5, 1.5);
    perch(parts, -6.5, 0, 2.2);
    surfboard(parts, -8, 5, 0.5, '#f2c230');
    surfboard(parts, 8.4, 5.2, -0.4, '#cc142b');
    esky(parts, -6, 7, 0.1);
    const fstat = batch(parts);
    if (fstat) { ctx.root.add(fstat); junk.push(fstat.geometry); }
    for (const f of flags) ctx.root.add(f);
    const wgeo = new THREE.PlaneGeometry(44, 14);
    wgeo.rotateX(-Math.PI / 2);
    const wmat = new THREE.MeshStandardMaterial({ color: '#1673c9', roughness: 0.3, transparent: true, opacity: 0.94 });
    junk.push(wgeo, wmat);
    const water = new THREE.Mesh(wgeo, wmat);
    water.position.set(0, 0.02, -13); water.receiveShadow = true;
    ctx.root.add(water);
    const vil = villagers(ctx, junk, 4, { r: 5.5, arc: 2.2 });
    const dol = dolphin(junk, 4, -14, 8, 2.4, 0.5, 1);
    ctx.root.add(dol.g);
    const kk = kookaburra(junk, -6.5, 2.2, 0, 0.6, 0.9);
    ctx.root.add(kk.g);
    let splashed = false;
    return {
      say() { ctx.say(vil[0]!.rig, ctx.phrase.local, 4); },
      update(t: number, dt: number) {
        // beginning: team lines up; highlight: they sprint into the surf; end: paddling out
        const k = Math.max(0, Math.min(1, (t - 3) / 5));
        for (let i = 0; i < vil.length; i++) {
          const c = vil[i]!;
          c.rig.update(t + c.phase, dt, k > 0 && k < 1 ? 3 : 0);
          const hx = -4.5 + i * 3, hz = 3;
          c.rig.root.position.set(hx, c.home.y, hz + k * (-9 - hz));
          if (k >= 1) c.rig.root.position.z = -9 + Math.sin(t * 2 + c.phase) * 0.4;
        }
        if (k >= 1 && !splashed) { splashed = true; ctx.sound('start'); for (const c of vil) c.rig.playEmote('cheer'); }
        for (const f of flags) f.rotation.y = Math.sin(t * 3.4 + f.position.x) * 0.3;
        water.position.y = 0.02 + Math.sin(t * 1.4) * 0.04;
        dol.update(t);
        kk.update(t);
      },
    };
  });
};

// beliefs: mateship in action, tool library, blankets for the fire crews.
export const beliefsMateship: SceneBuilder = (ctx) => {
  const DUR = 22;
  const shots = [
    pushIn(P(-10, 2.8, 12), P(-3.5, 1.8, 6.5), P(0, 1.2, -1), 0, 8),
    orbit(0, 1.2, 0, 11, 3.0, 4.6, 2.8, 8, 15),
    crane(P(4, 1.8, 8), P(-8, 6.5, 14), P(0, 1, 0), P(0, 1, -2), 15, DUR),
  ];
  return scene(ctx, DUR, shots, (junk) => {
    groundDisc(ctx, junk, '#7cc243');
    const parts: Part[] = [];
    // hall verandah + tool library shelves
    parts.push({ g: new THREE.BoxGeometry(6, 2.6, 3), c: '#f3e6cf', m: M4(-3, 1.3, -9, {}) });
    parts.push({ g: new THREE.BoxGeometry(6.6, 0.25, 3.6), c: '#7a4a3a', m: M4(-3, 2.75, -9, {}) });
    perch(parts, 2.5, -7.5, 2.4);
    parts.push({ g: new THREE.BoxGeometry(2.4, 1.8, 0.8), c: '#8b5a34', m: M4(4.5, 0.9, -6, { ry: -0.4 }) });
    for (let i = 0; i < 3; i++) parts.push({ g: new THREE.BoxGeometry(2.2, 0.08, 0.7), c: '#5a3a24', m: M4(4.5, 0.5 + i * 0.5, -5.7, { ry: -0.4 }) });
    // tools: ladder, drill boxes, paint tins
    parts.push({ g: new THREE.BoxGeometry(0.08, 2.2, 0.5), c: '#c8a878', m: M4(6.4, 1.1, -4, { ry: 0.3 }) });
    for (let i = 0; i < 3; i++) parts.push({ g: new THREE.CylinderGeometry(0.16, 0.16, 0.3, 8), c: ['#cc142b', '#2a7fd8', '#e8a13a'][i]!, m: M4(4 + i * 0.5, 1.35, -5.8, {}) });
    // blanket boxes stacked for the crews
    const bc = ['#c8443a', '#2a7fd8', '#e8a13a'];
    for (let i = 0; i < 5; i++) {
      parts.push({ g: new THREE.BoxGeometry(1.1, 0.5, 0.8), c: bc[i % 3]!, m: M4(-7 + (i % 2) * 1.2, 0.25 + Math.floor(i / 2) * 0.52, 2.5, { ry: 0.2 * i }) });
    }
    // scone table under the gum
    parts.push({ g: new THREE.BoxGeometry(2.2, 0.12, 1.1), c: '#fbf4e4', m: M4(1, 0.8, 3, { ry: 0.2 }) });
    for (const [lx, lz] of [[0.1, 2.6], [1.9, 3.4]] as const) parts.push({ g: new THREE.BoxGeometry(0.1, 0.8, 0.1), c: '#6b4a30', m: M4(lx, 0.4, lz, {}) });
    for (let i = 0; i < 5; i++) parts.push({ g: new THREE.SphereGeometry(0.11, 8, 6), c: '#d8a860', m: M4(0.4 + (i % 3) * 0.3, 0.92, 2.8 + Math.floor(i / 3) * 0.3, {}) });
    gumTree(parts, 9, -4, 6.5); gumTree(parts, -11, 4, 5.5);
    const stat = batch(parts);
    if (stat) { ctx.root.add(stat); junk.push(stat.geometry); }
    // dusty ute rolls in with the blankets (highlight)
    const uteParts: Part[] = [
      { g: new THREE.BoxGeometry(1.6, 0.7, 3.6), c: '#e8e0cc', m: M4(0, 0.75, 0, {}) },
      { g: new THREE.BoxGeometry(1.5, 0.6, 1.4), c: '#2a7fd8', m: M4(0, 1.15, 0.9, {}) },
      { g: new THREE.BoxGeometry(1.4, 0.4, 1.6), c: '#c8443a', m: M4(0, 1.2, -0.9, {}) },
      { g: new THREE.CylinderGeometry(0.4, 0.4, 0.3, 10), c: '#2c2c30', m: M4(-0.8, 0.4, 1.1, { rz: Math.PI / 2 }) },
      { g: new THREE.CylinderGeometry(0.4, 0.4, 0.3, 10), c: '#2c2c30', m: M4(0.8, 0.4, 1.1, { rz: Math.PI / 2 }) },
      { g: new THREE.CylinderGeometry(0.4, 0.4, 0.3, 10), c: '#2c2c30', m: M4(-0.8, 0.4, -1.1, { rz: Math.PI / 2 }) },
      { g: new THREE.CylinderGeometry(0.4, 0.4, 0.3, 10), c: '#2c2c30', m: M4(0.8, 0.4, -1.1, { rz: Math.PI / 2 }) },
    ];
    const ute = batch(uteParts);
    const uteG = new THREE.Group();
    if (ute) { uteG.add(ute); junk.push(ute.geometry); }
    ctx.root.add(uteG);
    const vil = villagers(ctx, junk, 4, { r: 5, arc: Math.PI * 1.6 });
    const q = quokka(junk, -5, 5.5, 2.5, 0.9);
    ctx.root.add(q.g);
    const kk = kookaburra(junk, 2.5, 2.4, -7.5, 3.0, 0.9);
    ctx.root.add(kk.g);
    let welcomed = false;
    return {
      say() { ctx.say(vil[3]!.rig, ctx.phrase.local, 4); },
      update(t: number, dt: number) {
        idleCrowd(vil, t, dt, t > 8 && t < 18);
        q.update(t); kk.update(t + 1);
        // beginning: ute rolls in; highlight: everyone unloads together; end: scones all round
        const k = Math.max(0, Math.min(1, (t - 2) / 6));
        uteG.position.set(12 - k * 19, 0, 7.5 - k * 1.5);
        uteG.rotation.y = Math.PI / 2 + 0.2;
        if (k >= 1 && !welcomed) {
          welcomed = true;
          for (const c of vil) c.rig.playEmote('cheer');
          ctx.sound('win');
        }
      },
    };
  });
};

// hospitality: sunset beach barbecue, bring a salad, stay for stories.
export const hospitalityBarbie: SceneBuilder = (ctx) => {
  const DUR = 22;
  const shots = [
    crane(P(-12, 7, 15), P(6, 2.8, 11), P(0, 1, -2), P(0, 1.2, 0), 0, 8),
    orbit(0, 1.1, 0, 10.5, 1.2, 2.8, 2.2, 8, 15),
    pushIn(P(4, 1.4, 7), P(1, 1.1, 3.5), P(-2, 1.4, -3), 15, DUR),
  ];
  return scene(ctx, DUR, shots, (junk) => {
    groundDisc(ctx, junk, '#e8d0a0');
    const parts: Part[] = [];
    bbq(parts, -1, -1.5, 0.2);
    esky(parts, 3.5, 2.5, -0.3);
    // tent for the campers next door
    parts.push({ g: new THREE.CylinderGeometry(0.02, 1.6, 1.8, 4, 1), c: '#2f8a7a', m: M4(-7, 0.9, -4, { ry: Math.PI / 4 }) });
    // damper on sticks over a small fire ring
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      parts.push({ g: new THREE.SphereGeometry(0.22, 7, 6), c: '#8a7a6a', m: M4(5 + Math.cos(a) * 0.7, 0.15, -4 + Math.sin(a) * 0.7, {}) });
    }
    parts.push({ g: new THREE.CylinderGeometry(0.3, 0.35, 0.3, 8), c: '#c8443a', m: M4(5, 0.2, -4, {}) });
    parts.push({ g: new THREE.CylinderGeometry(0.05, 0.05, 1.4, 6), c: '#6b4a30', m: M4(4.4, 0.7, -3.8, { rz: 0.7 }) });
    parts.push({ g: new THREE.SphereGeometry(0.14, 8, 6), c: '#d8a860', m: M4(4.85, 0.95, -3.8, {}) });
    gumTree(parts, -11, 3, 6);
    perch(parts, -6.4, -3.6, 3.1);
    const bulbs = bulbString(junk, parts, -9, -5, 9, -5, 3.4);
    const stat = batch(parts);
    if (stat) { ctx.root.add(stat); junk.push(stat.geometry); }
    ctx.root.add(bulbs);
    // low amber sun over the water
    const sunMat = new THREE.MeshBasicMaterial({ color: '#ffb060', transparent: true, opacity: 0.9, fog: false, toneMapped: false });
    junk.push(sunMat);
    const sunGeo = new THREE.CircleGeometry(2.6, 20);
    junk.push(sunGeo);
    const sun = new THREE.Mesh(sunGeo, sunMat);
    sun.position.set(2, 3.4, -24); sun.lookAt(0, 2, 10);
    ctx.root.add(sun);
    const vil = villagers(ctx, junk, 3, { r: 5.5, arc: Math.PI * 1.7 });
    const dog = ctx.makeCharacter({ base: 'dog', coat: '#c98a5e', hat: 'none', skin: '#f3e6cf' });
    dog.root.position.set(0.5, 0, 6); dog.root.rotation.y = 3.1;
    ctx.root.add(dog.root); junk.push(dog);
    const k = kookaburra(junk, -6.4, 3.1, -3.6, 0.5, 0.9);
    ctx.root.add(k.g);
    const q1 = quokka(junk, -4, 6.2, 2.7, 0.9);
    const q2 = quokka(junk, 4.5, 6, -2.6, 0.8);
    ctx.root.add(q1.g, q2.g);
    let approved = false;
    return {
      say() { ctx.say(vil[0]!.rig, ctx.phrase.local, 4); },
      update(t: number, dt: number) {
        idleCrowd(vil, t, dt, t > 4);
        dog.update(t, dt, 0);
        k.update(t); q1.update(t + 1); q2.update(t + 2);
        // highlight: the happy dog approves the newcomer, everyone laughs and waves
        if (t > 7 && !approved) {
          approved = true;
          dog.playEmote('cheer');
          for (const c of vil) c.rig.playEmote('wave');
          ctx.sound('join');
        }
        sunMat.opacity = 0.8 + Math.sin(t * 0.6) * 0.1;
      },
    };
  });
};

// border: the friendly checkpoint, passport stamp close-up with ink burst.
export const auBorder: SceneBuilder = (ctx) => {
  const DUR = 20;
  const shots = [
    crane(P(-11, 6, 14), P(5, 2.4, 10), P(0, 1.4, -2), P(0, 1.4, 0), 0, 7),
    pushIn(P(1.2, 1.9, 5.5), P(0.4, 1.5, 2.6), P(0, 1.15, -1.5), 7, 13),
    orbit(0, 1.3, 0, 9, 0.6, 2.0, 2.2, 13, DUR),
  ];
  return scene(ctx, DUR, shots, (junk) => {
    groundDisc(ctx, junk, '#b4502a');
    const parts: Part[] = [];
    // booth in Australian blue with white trim and red roof
    parts.push({ g: new THREE.BoxGeometry(3.2, 2.4, 2.6), c: '#f3e6cf', m: M4(-1.5, 1.2, -4, {}) });
    parts.push({ g: new THREE.BoxGeometry(3.5, 0.3, 2.9), c: '#00247d', m: M4(-1.5, 2.55, -4, {}) });
    parts.push({ g: new THREE.ConeGeometry(2.7, 1.2, 4), c: '#cc142b', m: M4(-1.5, 3.3, -4, { ry: Math.PI / 4 }) });
    parts.push({ g: new THREE.BoxGeometry(1.6, 1.0, 0.06), c: '#7cc2e8', m: M4(-1.5, 1.6, -2.68, {}) });
    parts.push({ g: new THREE.BoxGeometry(1.4, 0.12, 0.7), c: '#8b5a34', m: M4(0.6, 0.95, -2.6, {}) });
    // flag pole with the Southern Cross colours
    parts.push({ g: new THREE.CylinderGeometry(0.06, 0.08, 4.4, 8), c: '#e8e0cc', m: M4(4.5, 2.2, -5, {}) });
    parts.push({ g: new THREE.BoxGeometry(1.5, 0.9, 0.04), c: '#00247d', m: M4(5.3, 3.9, -5, {}) });
    for (const [sx, sy] of [[-0.4, 0.2], [0.3, -0.1], [0.1, 0.25], [-0.1, -0.25]] as const) {
      parts.push({ g: new THREE.SphereGeometry(0.07, 6, 5), c: '#fbf4e4', m: M4(5.3 + sx, 3.9 + sy, -4.97, {}) });
    }
    gumTree(parts, -9, 3, 5.5); gumTree(parts, 9, 2, 6);
    spinifex(parts, 7, 6, 1.0, '#a8a078'); spinifex(parts, -7, 6, 0.9, '#8a9a5a');
    const stat = batch(parts);
    if (stat) { ctx.root.add(stat); junk.push(stat.geometry); }
    // passport + stamp (animated)
    const passMat = new THREE.MeshStandardMaterial({ color: '#00247d', roughness: 0.6 });
    junk.push(passMat);
    const passGeo = new THREE.BoxGeometry(0.5, 0.08, 0.7);
    junk.push(passGeo);
    const passport = new THREE.Mesh(passGeo, passMat);
    ctx.root.add(passport);
    const stampG = new THREE.Group();
    const handleMat = new THREE.MeshStandardMaterial({ color: '#8b5a34', roughness: 0.8 });
    junk.push(handleMat);
    const handleGeo = new THREE.CylinderGeometry(0.12, 0.16, 0.5, 10);
    junk.push(handleGeo);
    const handle = new THREE.Mesh(handleGeo, handleMat);
    handle.position.y = 0.35;
    const baseMat = new THREE.MeshStandardMaterial({ color: '#cc142b', roughness: 0.7 });
    junk.push(baseMat);
    const baseGeo = new THREE.CylinderGeometry(0.3, 0.34, 0.18, 12);
    junk.push(baseGeo);
    const base = new THREE.Mesh(baseGeo, baseMat);
    stampG.add(handle, base);
    ctx.root.add(stampG);
    // ink burst ring
    const burstMat = new THREE.MeshBasicMaterial({ color: '#cc142b', transparent: true, opacity: 0, side: THREE.DoubleSide, fog: false });
    junk.push(burstMat);
    const burstGeo = new THREE.RingGeometry(0.3, 0.5, 20);
    junk.push(burstGeo);
    const burst = new THREE.Mesh(burstGeo, burstMat);
    burst.rotation.x = -Math.PI / 2;
    burst.position.set(0.6, 1.06, -2.6);
    ctx.root.add(burst);
    // officer + visitor
    const officer = ctx.makeCharacter({ base: 'sailor', coat: '#00247d', hat: '#fbf4e4', skin: '#e8b48a' });
    officer.root.position.set(-1.5, 0, -2.2); officer.root.rotation.y = 0;
    ctx.root.add(officer.root); junk.push(officer);
    const visitor = ctx.makeCharacter({ base: 'kid', coat: '#c9442f', hat: '#f2b134', skin: '#f3e6cf' });
    ctx.root.add(visitor.root); junk.push(visitor);
    const roo = quokka(junk, 6.5, 5.5, -2.5, 1.0);
    ctx.root.add(roo.g);
    let stamped = false, waved = false, bye = false;
    return {
      say() { ctx.say(officer, ctx.phrase.local, 4); },
      update(t: number, dt: number) {
        officer.update(t, dt, 0);
        roo.update(t);
        // beginning: visitor walks up; officer waves
        const k = Math.max(0, Math.min(1, t / 5));
        visitor.update(t, dt, k > 0 && k < 1 ? 2.5 : 0);
        visitor.root.position.set(3 - k * 2.2, 0, 4 - k * 4.5);
        visitor.root.rotation.y = Math.PI + 0.2;
        if (t > 1 && !waved) { waved = true; officer.playEmote('wave'); }
        // passport flies to the desk, stamp slams down (highlight), ink bursts
        const fk = Math.max(0, Math.min(1, (t - 5) / 2));
        passport.position.set(0.8 - (1 - fk) * 2, 1.0 + Math.sin(fk * Math.PI) * 1.2, -0.5 - fk * 2.1);
        passport.rotation.y = fk * 1.2;
        const sk = Math.max(0, Math.min(1, (t - 7.5) / 1.5));
        const slam = sk < 0.5 ? sk / 0.5 : 1; // slams down, then rests on the desk
        stampG.position.set(0.6, 1.1 + (1 - slam) * 1.6, -2.6);
        if (sk >= 0.55 && !stamped) {
          stamped = true;
          ctx.sound('stamp');
          officer.playEmote('cheer');
          visitor.playEmote('cheer');
        }
        if (stamped) {
          const bk = Math.min(1, (t - 9) / 1.5);
          burst.scale.setScalar(1 + bk * 3);
          burstMat.opacity = 0.75 * (1 - bk);
        }
        // end: visitor holds passport up, both wave
        if (t > 13) {
          passport.position.set(visitor.root.position.x, 1.6, visitor.root.position.z);
          passport.rotation.y = t;
          if (!bye) { bye = true; visitor.playEmote('wave'); officer.playEmote('wave'); ctx.sound('join'); }
        }
      },
    };
  });
};
