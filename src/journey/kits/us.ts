// US country kit: national-park road dressing plus one to three movie
// scenes per film chapter and the stars-and-stripes border post.
import * as THREE from 'three';
import type { CountryKit, SceneCtx } from '../kit-types.ts';
import { Kit, M, bake, bakedMat, look, shot, type Part } from './us-helpers.ts';
import { makePrairieDog } from './us-animals.ts';
import {
  diversityGeyser, diversityLiberty, languagesDrums, languagesFair,
  welcomeBison, welcomeWhale,
} from './us-scenes-a.ts';
import {
  foodPotluck, historySpike, historyStars, traditionsBand, traditionsThanks,
} from './us-scenes-b.ts';
import {
  beliefsDrive, geniusFlyer, geniusRocket, hospitalityPorch,
  todayEclipse, todayFootball, worldPlane,
} from './us-scenes-c.ts';

// ---- shared flora caches (never disposed) ----
let pineTrunk: THREE.CylinderGeometry | null = null;
let pineTop: THREE.ConeGeometry | null = null;
let sageGeo: THREE.IcosahedronGeometry | null = null;
let rockGeo: THREE.DodecahedronGeometry | null = null;
let spireGeo: THREE.CylinderGeometry | null = null;
let sageMat: THREE.MeshStandardMaterial | null = null;
let rockMat: THREE.MeshStandardMaterial | null = null;
let pineMat: THREE.MeshStandardMaterial | null = null;
let flowerGeo: THREE.IcosahedronGeometry | null = null;
let flowerMat: THREE.MeshStandardMaterial | null = null;

function floraCaches(): void {
  if (!sageGeo) {
    sageGeo = new THREE.IcosahedronGeometry(0.55, 1);
    sageGeo.scale(1, 0.7, 1);
    rockGeo = new THREE.DodecahedronGeometry(0.5, 0);
    spireGeo = new THREE.CylinderGeometry(0.5, 1.4, 7, 7);
    pineTrunk = new THREE.CylinderGeometry(0.14, 0.2, 1.8, 7);
    pineTop = new THREE.ConeGeometry(1.5, 3.4, 8);
    flowerGeo = new THREE.IcosahedronGeometry(0.12, 0);
    const std = (c: string): THREE.MeshStandardMaterial =>
      new THREE.MeshStandardMaterial({ color: c, roughness: 0.95, metalness: 0 });
    sageMat = std('#7a8a5a');
    rockMat = std('#8a5a40');
    pineMat = std('#2f5a32');
    flowerMat = std('#ffffff');
  }
}

function dressing(
  root: THREE.Group, count: number, rng: () => number,
  place: (rng: () => number, i: number) => { x: number; y: number; z: number; s: number; sy: number; ry: number; c?: string },
  geo: THREE.BufferGeometry, mat: THREE.Material,
): void {
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const col = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const p = place(rng, i);
    e.set(0, p.ry, 0);
    q.setFromEuler(e);
    m.compose(
      new THREE.Vector3(p.x, p.y, p.z), q,
      new THREE.Vector3(p.s, p.s * p.sy, p.s),
    );
    mesh.setMatrixAt(i, m);
    if (p.c) mesh.setColorAt(i, col.set(p.c));
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  root.add(mesh);
}

function lat(rng: () => number): number {
  return (rng() < 0.5 ? -1 : 1) * (4 + rng() * 54);
}

// ---- the border post: stars-and-stripes booth, officer, stamp moment ----
const usBorder = (ctx: SceneCtx) => {
  const k = new Kit(ctx);
  const R = ctx.radius;
  const rng = ctx.rng;
  const DUR = 24;
  k.ground(R + 4, '#7a9a5a', '#55753a');
  const booth = new THREE.Group();
  const navy = new THREE.MeshStandardMaterial({ color: '#0a3161', roughness: 0.8 });
  const red = new THREE.MeshStandardMaterial({ color: '#b31942', roughness: 0.8 });
  const cream = new THREE.MeshStandardMaterial({ color: '#f3e6cf', roughness: 0.85 });
  const boothBase = new THREE.Mesh(k.geo(bake([
    { g: new THREE.BoxGeometry(1, 1, 1), c: '#f3e6cf', m: M(0, 1.1, 0, 2.6, 2.2, 2.2) },
    { g: new THREE.BoxGeometry(1, 1, 1), c: '#0a3161', m: M(0, 0.5, 0, 2.65, 0.5, 2.25) },
    { g: new THREE.ConeGeometry(1, 1, 4), c: '#b31942', m: M(0, 2.75, 0, 2.3, 1.1, 2.3, Math.PI / 4) },
  ])), bakedMat());
  boothBase.castShadow = true;
  const glass = new THREE.Mesh(
    k.geo(new THREE.PlaneGeometry(1.4, 0.9)),
    k.mat(new THREE.MeshStandardMaterial({ color: '#3a2c1c', roughness: 0.9 })),
  );
  glass.position.set(0, 1.6, -1.11);
  glass.rotation.y = Math.PI;
  const desk = new THREE.Mesh(k.geo(new THREE.BoxGeometry(1.4, 0.12, 0.7)), cream);
  desk.position.set(0, 0.95, -1.4);
  booth.add(boothBase, glass, desk);
  booth.position.set(3.2, ctx.heightAt(3.2, -2), -2);
  booth.rotation.y = Math.PI; // serving face toward the road
  k.add(booth);
  const armBase = new THREE.Mesh(k.geo(new THREE.CylinderGeometry(0.16, 0.2, 1.2, 8)), navy);
  armBase.position.set(-3.4, 0.6, 2);
  k.add(armBase);
  const armParts: Part[] = [];
  for (let i = 0; i < 6; i++) {
    armParts.push({
      g: new THREE.BoxGeometry(1, 1, 1), c: i % 2 ? '#b31942' : '#f3e6cf',
      m: M(0.5 + i, 0, 0, 1.0, 0.14, 0.14),
    });
  }
  const arm = new THREE.Group();
  const armMesh = new THREE.Mesh(k.geo(bake(armParts)), bakedMat());
  armMesh.castShadow = true;
  arm.add(armMesh);
  arm.position.set(-3.4, 1.2, 2);
  k.add(arm);
  const pole = new THREE.Mesh(k.geo(new THREE.CylinderGeometry(0.07, 0.1, 5, 8)), cream);
  pole.position.set(-4.5, ctx.heightAt(-4.5, -3) + 2.5, -3);
  pole.castShadow = true;
  k.add(pole);
  const flagParts: Part[] = [];
  for (let i = 0; i < 7; i++) {
    flagParts.push({
      g: new THREE.BoxGeometry(1, 1, 1), c: i % 2 ? '#fbf4e4' : '#b31942',
      m: M(0.95, 0.45 - i * 0.15, 0, 1.9, 0.15, 0.05),
    });
  }
  flagParts.push({
    g: new THREE.BoxGeometry(1, 1, 1), c: '#0a3161', m: M(0.45, 0.3, 0, 0.9, 0.5, 0.06),
  });
  const flagG = new THREE.Group();
  const flagMesh = new THREE.Mesh(k.geo(bake(flagParts)), bakedMat());
  flagMesh.castShadow = true;
  flagG.add(flagMesh);
  flagG.position.set(-4.5, ctx.heightAt(-4.5, -3) + 4.3, -3);
  k.add(flagG);
  const officer = k.rig(1.4, 0.2, 0, { base: 'fisher', coat: '#0a3161', hat: '#fbf4e4', skin: '#e8b48a' });
  const visitor = k.rig(3, 4, Math.PI + 0.2, look(0, rng), true);
  const pups = [makePrairieDog(k, -6, -4, 1.0, 1), makePrairieDog(k, 6, -4.5, 0.8, 4)];
  const passMat = new THREE.MeshStandardMaterial({ color: '#0a3161', roughness: 0.6 });
  const passport = new THREE.Mesh(k.geo(new THREE.BoxGeometry(0.5, 0.08, 0.7)), passMat);
  k.add(passport);
  const stampG = new THREE.Group();
  const handle = new THREE.Mesh(k.geo(new THREE.CylinderGeometry(0.12, 0.16, 0.5, 10)), cream);
  handle.position.y = 0.35;
  const stampBase = new THREE.Mesh(k.geo(new THREE.CylinderGeometry(0.3, 0.34, 0.18, 12)), red);
  stampG.add(handle, stampBase);
  stampG.position.set(3.2, 2.2, -0.6);
  k.add(stampG);
  const burstMat = new THREE.MeshBasicMaterial({
    color: '#c8443a', transparent: true, opacity: 0,
    side: THREE.DoubleSide, fog: false, depthWrite: false,
  });
  const burst = new THREE.Mesh(k.geo(new THREE.RingGeometry(0.25, 0.45, 20)), burstMat);
  burst.rotation.x = -Math.PI / 2;
  k.add(burst);
  let waved = false, stamped = false, cheered = false;
  k.atStart(() => {
    ctx.say(officer, ctx.phrase.local, 4);
  });
  k.onUpdate((t, dt) => {
    try { officer.update(t, dt, 0); } catch { /* decorative */ }
    for (const p of pups) p.update(t, dt);
    arm.rotation.z = Math.min(1, t / 4) * 1.05;
    flagG.rotation.y = Math.sin(t * 2.4) * 0.12;
    const vk = Math.max(0, Math.min(1, t / 5));
    visitor.root.position.set(3 - vk * 2.0, ctx.heightAt(3 - vk * 2.0, 4 - vk * 2.8), 4 - vk * 2.8);
    visitor.root.rotation.y = Math.PI + 0.2;
    try { visitor.update(t, dt, vk > 0 && vk < 1 ? 2.2 : 0); } catch { /* decorative */ }
    if (t > 1 && !waved) {
      waved = true;
      try { officer.playEmote('wave'); } catch { /* decorative */ }
    }
    // Highlight: the passport lands on the desk and the stamp comes down.
    const fk = Math.max(0, Math.min(1, (t - 3) / 2));
    passport.position.set(
      1.0 + fk * 2.2,
      1.0 + Math.sin(fk * Math.PI) * 1.2,
      1.2 - fk * 1.8,
    );
    passport.rotation.y = fk * 1.2;
    const sk = Math.max(0, Math.min(1, (t - 5) / 0.5));
    stampG.position.y = 2.2 - sk * sk * 1.0;
    if (sk >= 1 && !stamped) {
      stamped = true;
      ctx.sound('stamp');
      burst.position.set(passport.position.x, 1.06, passport.position.z);
      try { officer.playEmote('cheer'); } catch { /* decorative */ }
    }
    if (stamped) {
      const bk = Math.min(1, (t - 5.5) / 1.0);
      burst.scale.setScalar(1 + bk * 3.4);
      burstMat.opacity = 0.9 * (1 - bk);
    }
    if (t > 19 && !cheered) {
      cheered = true;
      try { visitor.playEmote('cheer'); } catch { /* decorative */ }
      ctx.sound('win');
    }
  });
  return k.build(DUR, [
    shot(0, 4, [-9, 4.5, 12], [0, 1.6, -1], [-5, 2.4, 9], [0, 1.6, -1]),
    shot(4, 6, [1.5, 2.0, 6], [2.4, 1.2, -2], [2.6, 1.7, 3.4], [3.0, 1.1, -1]),
    shot(6, 12, [3.2, 1.7, 2.8], [3.2, 1.0, -0.6], [3.2, 1.45, 1.8], [3.2, 1.0, -0.6]),
    shot(12, DUR, [-4, 2.6, 8], [0, 1.6, -1], [0, 3.4, 11], [0, 1.8, -1]),
  ]);
};

export const kit: CountryKit = {
  iso: 'us',
  land: {
    sky: { top: '#3f7fd4', horizon: '#ffd9a0', sun: '#fff2dc', hour: 'golden' },
    ground: ['#b06034', '#8a4a2c'],
    road: '#c79a63',
    flora(root, x0, x1, rng, heightAt) {
      floraCaches();
      const len = Math.max(1, x1 - x0);
      // ponderosa trunks + canopies along the stretch
      const pines = Math.floor(len / 9);
      dressing(root, pines, rng, (r) => {
        const x = x0 + r() * len, z = lat(r);
        return { x, y: heightAt(x, z), z, s: 0.8 + r() * 0.9, sy: 1, ry: r() * 6.28 };
      }, pineTrunk!, pineMat!);
      dressing(root, pines, rng, (r) => {
        const x = x0 + r() * len, z = lat(r);
        return { x, y: heightAt(x, z) + 2.6, z, s: 0.8 + r() * 0.9, sy: 1, ry: r() * 6.28 };
      }, pineTop!, pineMat!);
      // red rock spires for the canyon miles
      dressing(root, Math.floor(len / 22), rng, (r) => {
        const x = x0 + r() * len, z = lat(r);
        return { x, y: heightAt(x, z) + 2.2, z, s: 0.7 + r() * 1.1, sy: 1, ry: r() * 6.28 };
      }, spireGeo!, rockMat!);
      // sage + stones everywhere, two sage tones via instance colour
      dressing(root, Math.floor(len * 2.2), rng, (r, i) => {
        const x = x0 + r() * len, z = lat(r);
        return {
          x, y: heightAt(x, z) + 0.15, z, s: 0.6 + r() * 1.2, sy: 0.8, ry: r() * 6.28,
          c: i % 2 ? '#7a8a5a' : '#a8a078',
        };
      }, sageGeo!, sageMat!);
      // wildflower dots in the grass
      dressing(root, Math.floor(len * 1.2), rng, (r, i) => {
        const x = x0 + r() * len, z = lat(r);
        const cols = ['#e8642e', '#f2b134', '#fbf4e4', '#c22f4a'];
        return {
          x, y: heightAt(x, z) + 0.35, z, s: 0.8 + r() * 0.9, sy: 1, ry: r() * 6.28,
          c: cols[i % cols.length],
        };
      }, flowerGeo!, flowerMat!);
      dressing(root, Math.floor(len / 5), rng, (r) => {
        const x = x0 + r() * len, z = lat(r);
        return { x, y: heightAt(x, z), z, s: 0.4 + r() * 1.2, sy: 0.7, ry: r() * 6.28 };
      }, rockGeo!, rockMat!);
    },
    horizon(root) {
      // far mesa range, hazy red, with a pine treeline below
      const mesaMat = new THREE.MeshStandardMaterial({ color: '#a8512f', roughness: 1 });
      const mesaTop = new THREE.MeshStandardMaterial({ color: '#c06a3f', roughness: 1 });
      const treeMat = new THREE.MeshStandardMaterial({ color: '#3d5a3a', roughness: 1 });
      const mesas: Array<[number, number, number, number]> = [
        [-90, -130, 46, 15], [-30, -145, 60, 19], [45, -135, 50, 13], [110, -125, 40, 11],
      ];
      for (const [x, z, w, h] of mesas) {
        const m1 = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.42, w * 0.5, h, 9), mesaMat);
        m1.position.set(x, h / 2 - 2, z);
        const m2 = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.38, w * 0.42, h * 0.18, 9), mesaTop);
        m2.position.set(x, h - 2 + h * 0.05, z);
        root.add(m1, m2);
      }
      for (let i = 0; i < 26; i++) {
        const blob = new THREE.Mesh(new THREE.SphereGeometry(5 + (i % 3) * 2, 7, 5), treeMat);
        blob.scale.set(1.4, 0.7, 1);
        blob.position.set(-140 + i * 11, -1, -95 - (i % 4) * 6);
        root.add(blob);
      }
    },
  },
  scenes: {
    welcome: [welcomeBison, welcomeWhale],
    languages: [languagesFair, languagesDrums],
    diversity: [diversityGeyser, diversityLiberty],
    traditions: [traditionsThanks, traditionsBand],
    food: [foodPotluck],
    history: [historySpike, historyStars],
    genius: [geniusFlyer, geniusRocket],
    today: [todayEclipse, todayFootball],
    world: [worldPlane],
    beliefs: [beliefsDrive],
    hospitality: [hospitalityPorch],
  },
  border: usBorder,
};
