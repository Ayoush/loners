// AU scenes part A: welcome (outback dawn + harbour morning), languages market, diversity parade.
import * as THREE from 'three';
import type { SceneBuilder, SceneCtx } from '../kit-types.ts';
import {
  R, P, ez, Part, M4, batch, villagers, idleCrowd,
  gumTree, grassTree, spinifex, flagPair, marketStall,
  surfboard, esky, lanterns, perch, foam, scene, crane, pushIn, orbit, lowAngle,
} from './au-help.ts';
import { discGeo, shadeDisc } from '../props.ts';
import { kangaroo, emu, dolphin, kookaburra, quokka, type Beast } from './au-animals.ts';

function groundDisc(ctx: SceneCtx, junk: { dispose(): void }[], c0: string, c1: string): void {
  const g = discGeo(R + 6);
  shadeDisc(g);
  const mat = new THREE.MeshStandardMaterial({ color: c0, roughness: 1, vertexColors: true });
  junk.push(g, mat);
  const m = new THREE.Mesh(g, mat);
  m.position.y = -0.02; m.receiveShadow = true;
  ctx.root.add(m);
  void c1;
}

// welcome-0: red dawn, a roo mob hops the clearing while emus stride through.
export const welcomeOutback: SceneBuilder = (ctx) => {
  const DUR = 18;
  const shots = [
    crane(P(-9, 5, 11), P(4, 2.4, 7.5), P(0, 1, -2), P(0, 1.2, 0), 0, 7),
    pushIn(P(6, 1.6, 9), P(1.5, 1.3, 4.5), P(-2, 1.2, -3), 7, 13),
    lowAngle(P(-6, 0.7, 7), P(-4, 1.5, -4), P(4, 1.2, -6), 13, DUR),
  ];
  return scene(ctx, DUR, shots, (junk) => {
    groundDisc(ctx, junk, '#b4502a', '#8a3a20');
    const parts: Part[] = [];
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2, rr = 5 + (i % 5) * 2.2;
      spinifex(parts, Math.cos(a) * rr, Math.sin(a) * rr * 0.8, 0.8 + (i % 3) * 0.4, i % 2 ? '#8a9a5a' : '#a8a078');
    }
    gumTree(parts, -9, -7, 6); gumTree(parts, 9.5, -6, 7); gumTree(parts, 2, -10, 5);
    for (let i = 0; i < 6; i++) grassTree(parts, -12 + i * 4.4, 8 + (i % 2) * 2, 0.9);
    parts.push({ g: new THREE.CylinderGeometry(6, 7.5, 3, 9), c: '#8a3f22', m: M4(0, -2.2, -26, {}) });
    const mesa = batch(parts);
    if (mesa) { ctx.root.add(mesa); junk.push(mesa.geometry); }
    // sunrise glow card low in the east
    const sunMat = new THREE.MeshBasicMaterial({ color: '#ffe9b8', transparent: true, opacity: 0.4, fog: false });
    junk.push(sunMat);
    const sunGeo = new THREE.CircleGeometry(2.2, 20);
    junk.push(sunGeo);
    const sun = new THREE.Mesh(sunGeo, sunMat);
    sun.position.set(-16, 4.5, -24); sun.lookAt(0, 2, 10);
    ctx.root.add(sun);
    const vil = villagers(ctx, junk, 3, { r: 8.5, arc: 2.0, a0: 3.6 });
    const roos: Beast[] = [
      kangaroo(junk, -10, -3, 1.2, 1.0), kangaroo(junk, -12, -1, 1.2, 0.8),
      kangaroo(junk, -9, -5, 1.2, 0.65), kangaroo(junk, -13, -5.5, 1.2, 0.9),
    ];
    const emus: Beast[] = [emu(junk, 8, -6, -1.4, 0.9), emu(junk, 11, -3.5, -1.2, 0.7)];
    for (const b of [...roos, ...emus]) ctx.root.add(b.g);
    return {
      say() { ctx.say(vil[0]!.rig, ctx.phrase.local, 4); },
      update(t: number, dt: number) {
        idleCrowd(vil, t, dt);
        // beginning: mob grazes far left; highlight: hops across; end: settles right
        const k = ez(t / DUR);
        for (let i = 0; i < roos.length; i++) {
          const b = roos[i]!;
          b.g.position.x = -10 - (i % 3) * 2 + k * 17;
          b.update(t + i * 0.4);
        }
        // emus stride the far side, well clear of the road-side camera
        for (let i = 0; i < emus.length; i++) {
          const b = emus[i]!;
          b.g.position.x = 9 - k * 12 + i * 2.5;
          b.update(t);
        }
        sunMat.opacity = 0.35 + Math.sin(t * 0.8) * 0.05;
      },
    };
  });
};

// welcome-1: harbour morning, dolphins race the bow wave, kookaburras laugh.
export const welcomeHarbour: SceneBuilder = (ctx) => {
  const DUR = 18;
  const shots = [
    crane(P(-12, 8, 16), P(6, 3, 12), P(0, 0.5, -2), P(0, 1, 0), 0, 7),
    orbit(0, 1, 0, 12, 0.5, 1.8, 2.6, 7, 13),
    pushIn(P(3, 1.4, 10), P(0.5, 1.1, 5), P(-1, 1.4, -2), 13, DUR),
  ];
  return scene(ctx, DUR, shots, (junk) => {
    groundDisc(ctx, junk, '#e8d9a8', '#c8b078');
    const parts: Part[] = [];
    // opera-shell sails on the shore side
    for (let i = 0; i < 3; i++) {
      parts.push({ g: new THREE.SphereGeometry(1.6, 12, 8, 0, Math.PI * 2, 0, 1.1), c: '#f7f7f2', m: M4(-6 + i * 2.2, 0, -9 - (i % 2), { ry: 0.5, s: [0.85, 1.8, 1.1] }) });
    }
    parts.push({ g: new THREE.BoxGeometry(7, 0.5, 3), c: '#9a8570', m: M4(-4, 0.25, -9, {}) });
    surfboard(parts, 7, 3, 0.4, '#cc142b');
    surfboard(parts, 8.2, 3.4, 0.3, '#2a7fd8');
    esky(parts, 5.5, 4.5, 0.5);
    perch(parts, -7.5, -8.6, 2.2);
    const stat = batch(parts);
    if (stat) { ctx.root.add(stat); junk.push(stat.geometry); }
    // water strip beyond the sand
    const wgeo = new THREE.PlaneGeometry(40, 10);
    wgeo.rotateX(-Math.PI / 2);
    const wmat = new THREE.MeshStandardMaterial({ color: '#2e8aa8', roughness: 0.35, transparent: true, opacity: 0.92 });
    junk.push(wgeo, wmat);
    const water = new THREE.Mesh(wgeo, wmat);
    water.position.set(0, 0.05, -14); water.receiveShadow = true;
    ctx.root.add(water);
    ctx.root.add(foam(junk, 40, 0, -8.8));
    const vil = villagers(ctx, junk, 3, { r: 7.5, arc: 2.0 });
    const dol: Beast[] = [
      dolphin(junk, -2, -13, 7, 2.6, 0.55, 0),
      dolphin(junk, -2, -13, 7, 2.2, 0.55, 2.1),
      dolphin(junk, -2, -13, 7, 3.0, 0.55, 4.2),
    ];
    for (const b of dol) ctx.root.add(b.g);
    const k1 = kookaburra(junk, -7.5, 2.2, -8.6, 0.6, 1.0);
    const k2 = kookaburra(junk, 5.5, 0.7, 4.5, -2.8, 0.85);
    ctx.root.add(k1.g, k2.g);
    return {
      say() { ctx.say(vil[1]!.rig, ctx.phrase.local, 4); },
      update(t: number, dt: number) {
        idleCrowd(vil, t, dt, t > 6 && t < 13);
        for (const b of dol) b.update(t);
        k1.update(t); k2.update(t + 2);
        water.position.y = 0.05 + Math.sin(t * 1.2) * 0.03;
      },
    };
  });
};

// languages: community market, elder opens with respect, greetings in many tongues.
export const languagesMarket: SceneBuilder = (ctx) => {
  const DUR = 22;
  const shots = [
    pushIn(P(-11, 3.2, 12), P(-4, 2.0, 7), P(0, 1.4, 0), 0, 8),
    orbit(0, 1.2, 0, 11.5, 2.6, 4.2, 3.0, 8, 15),
    crane(P(5, 2.2, 9), P(-8, 7, 14), P(0, 1.2, 0), P(0, 1, -2), 15, DUR),
  ];
  return scene(ctx, DUR, shots, (junk) => {
    groundDisc(ctx, junk, '#9a7a4a', '#7a5a34');
    const parts: Part[] = [];
    marketStall(parts, -6, -5, 0.4, '#cc142b');
    marketStall(parts, 0.5, -7, 0, '#2a7fd8');
    marketStall(parts, 6.5, -4.5, -0.4, '#3d7a57');
    gumTree(parts, -11, 3, 6); gumTree(parts, 11, 2, 5.5);
    const glow: THREE.Mesh[] = [];
    lanterns(parts, glow, junk, -6, 2, 6, 2, 0, 3);
    const stat = batch(parts);
    if (stat) { ctx.root.add(stat); junk.push(stat.geometry); }
    for (const m of glow) ctx.root.add(m);
    const vil = villagers(ctx, junk, 4, { r: 5.5, arc: Math.PI * 1.6 });
    const q1 = quokka(junk, -3, 5.5, 2.6, 1.0);
    const q2 = quokka(junk, 3.4, 5, -2.4, 0.8);
    ctx.root.add(q1.g, q2.g);
    let greeted = 0;
    return {
      say() { ctx.say(vil[0]!.rig, ctx.phrase.local, 5); },
      update(t: number, dt: number) {
        idleCrowd(vil, t, dt);
        // greetings ripple around the circle: each villager waves in turn
        const n = Math.min(vil.length, Math.floor(t / 2.4));
        if (n > greeted) {
          for (let i = greeted; i < n; i++) vil[i]!.rig.playEmote('wave');
          if (n >= vil.length) ctx.sound('join');
          greeted = n;
        }
        q1.update(t); q2.update(t + 1);
        // lanterns breathe
        for (let i = 0; i < glow.length; i++) {
          const m = glow[i]! as THREE.Mesh & { material: THREE.MeshStandardMaterial };
          m.material.emissiveIntensity = 0.3 + 0.15 * Math.sin(t * 2 + i * 1.3);
        }
      },
    };
  });
};

// diversity: Harmony Week street parade, drums, lanterns, everyone dances.
export const diversityParade: SceneBuilder = (ctx) => {
  const DUR = 22;
  const shots = [
    crane(P(-12, 7, 14), P(8, 3, 11), P(0, 1, 0), P(0, 1.2, 0), 0, 8),
    orbit(0, 1.2, 0, 10.5, 0.2, 2.2, 2.4, 8, 15),
    lowAngle(P(5.5, 0.7, 6.5), P(0, 1.8, -2), P(-3, 1.4, -4), 15, DUR),
  ];
  return scene(ctx, DUR, shots, (junk) => {
    groundDisc(ctx, junk, '#8a7a5a', '#6a5a44');
    const parts: Part[] = [];
    // drums on stands
    for (const dx of [-3.2, 3.2]) {
      parts.push({ g: new THREE.CylinderGeometry(0.45, 0.45, 0.6, 12), c: '#c8443a', m: M4(dx, 0.75, -3, {}) });
      parts.push({ g: new THREE.CylinderGeometry(0.47, 0.47, 0.06, 12), c: '#f3e6cf', m: M4(dx, 1.06, -3, {}) });
      parts.push({ g: new THREE.BoxGeometry(0.5, 0.5, 0.5), c: '#5a3a24', m: M4(dx, 0.25, -3, {}) });
    }
    marketStall(parts, 7.5, 1.5, -1.1, '#e8a13a');
    gumTree(parts, -10, 5, 6);
    const flags: THREE.Mesh[] = [];
    flagPair(parts, flags, junk, -8, 6);
    const glow: THREE.Mesh[] = [];
    lanterns(parts, glow, junk, -9, -2, 9, -2, 0, 3);
    perch(parts, 7.5, 1.2, 2.2);
    const stat = batch(parts);
    if (stat) { ctx.root.add(stat); junk.push(stat.geometry); }
    for (const m of glow) ctx.root.add(m);
    for (const f of flags) ctx.root.add(f);
    const vil = villagers(ctx, junk, 3, { r: 4.5, arc: Math.PI * 2 });
    const q = quokka(junk, -2.5, 7, 2.8, 1.1);
    const q2 = quokka(junk, 2.5, 7.2, -2.9, 0.85);
    ctx.root.add(q.g, q2.g);
    const kk = kookaburra(junk, 7.5, 2.2, 1.2, -1.0, 0.9);
    ctx.root.add(kk.g);
    let started = false;
    return {
      say() { ctx.say(vil[1]!.rig, ctx.phrase.local, 4); },
      update(t: number, dt: number) {
        const dancing = t > 2;
        idleCrowd(vil, t, dt, dancing);
        if (dancing && !started) { for (const c of vil) c.rig.playEmote('dance'); ctx.sound('start'); started = true; }
        q.update(t); q2.update(t + 1); kk.update(t + 2);
        for (const f of flags) f.rotation.y = Math.sin(t * 3 + f.position.x) * 0.25;
        for (let i = 0; i < glow.length; i++) {
          const m = glow[i]! as THREE.Mesh & { material: THREE.MeshStandardMaterial };
          m.material.emissiveIntensity = 0.3 + 0.2 * Math.sin(t * 2.4 + i);
        }
      },
    };
  });
};
