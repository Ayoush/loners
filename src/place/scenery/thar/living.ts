import * as THREE from 'three';
import { KitScope, mergeGeos } from '../kit/scope.ts';
import { tree } from '../kit/trees.ts';
import { grass } from '../kit/grass.ts';
import { bush, flowers, rocks } from '../kit/undergrowth.ts';
import { fbm3 } from '../../../noise.ts';
import { softShadows, BlobShadows } from '../kit/shadows.ts';
import { dotTex } from '../common.ts';
import { Mats, Static, mat4, instanced } from './masonry.ts';
import { stripeTex, lanternTex, speckleBump, plaqueTex } from './tex.ts';
import { pitMask } from './stepwell.ts';

export interface LivingCtx {
  scope: KitScope;
  S: Static;
  mats: Mats;
  blockers: { x: number; z: number; r: number }[];
  block(x: number, z: number, r: number): void;
  place(x: number, z: number): void;
  groundY(x: number, z: number): number;
  stories: { x: number; z: number; y: number; storyIndex: number }[];
  blobs: BlobShadows | null;
}

const blocked = (list: { x: number; z: number; r: number }[], x: number, z: number, pad: number): boolean =>
  list.some((b) => Math.hypot(b.x - x, b.z - z) < b.r + pad);

const inPit = (x: number, z: number, pad: number): boolean =>
  Math.abs(x) < 6 + pad && Math.abs(z + 31) < 6 + pad;

// Scatter mask shared by grass/scrub/rocks: outside the arena, out of the
// well and out of every building footprint.
export function scatterArea(blockers: { x: number; z: number; r: number }[]) {
  return (x: number, z: number): number => {
    const r = Math.hypot(x, z);
    if (r < 21.5 || r > 55) return 0;
    if (inPit(x, z, 2.5) || pitMask(x, z) > 0) return 0;
    if (blocked(blockers, x, z, 1.2)) return 0;
    return 0.9;
  };
}

function camelHide(scope: KitScope): THREE.MeshStandardMaterial {
  const bump = speckleBump(41);
  scope.track(bump);
  const m = new THREE.MeshStandardMaterial({ color: '#b98a52', roughness: 0.85, bumpMap: bump, bumpScale: 0.4 });
  scope.track(m);
  return m;
}

function camel(c: LivingCtx, hide: THREE.Material, cloth: THREE.Material,
  x: number, z: number, ry: number, seed: number): void {
  const { scope, block, groundY, blobs } = c;
  const y0 = groundY(x, z) - 0.05;
  const g = new THREE.Group();
  // resting body: horizontal capsule, hump, folded legs, curved neck, tail
  const parts: THREE.BufferGeometry[] = [];
  const add = (geo: THREE.BufferGeometry, m: THREE.Matrix4): void => {
    parts.push(geo.clone().applyMatrix4(m));
    geo.dispose();
  };
  const cap = new THREE.CapsuleGeometry(0.55, 1.25, 5, 10);
  add(cap, new THREE.Matrix4().compose(
    new THREE.Vector3(0, 0.62, 0),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, Math.PI / 2)),
    new THREE.Vector3(1, 1, 1)));
  const hump = new THREE.SphereGeometry(0.42, 10, 8);
  add(hump, mat4(0.1, 1.0, 0, 0, new THREE.Vector3(1.25, 0.85, 0.95)));
  for (const [lx, lz] of [[-0.55, -0.32], [0.55, -0.32], [-0.55, 0.32], [0.55, 0.32]] as const) {
    const leg = new THREE.BoxGeometry(0.55, 0.24, 0.22);
    add(leg, mat4(lx, 0.2, lz));
  }
  const neckCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.8, 0.7, 0), new THREE.Vector3(1.15, 1.15, 0.03), new THREE.Vector3(1.1, 1.68, 0.02)]);
  add(new THREE.TubeGeometry(neckCurve, 7, 0.155, 7), new THREE.Matrix4());
  const tailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.92, 0.72, 0), new THREE.Vector3(-1.1, 0.4, 0.04), new THREE.Vector3(-1.06, 0.12, 0.06)]);
  add(new THREE.TubeGeometry(tailCurve, 5, 0.045, 6), new THREE.Matrix4());
  const bodyGeo = mergeGeos(parts);
  scope.track(bodyGeo);
  const body = new THREE.Mesh(bodyGeo, hide);
  body.castShadow = true; body.receiveShadow = true;
  g.add(body);
  // saddle cloth with marigold stripes
  const clothParts: THREE.BufferGeometry[] = [];
  const cadd = (geo: THREE.BufferGeometry, m: THREE.Matrix4): void => {
    clothParts.push(geo.clone().applyMatrix4(m));
    geo.dispose();
  };
  cadd(new THREE.BoxGeometry(0.72, 0.12, 0.78), mat4(0.1, 1.24, 0));
  cadd(new THREE.BoxGeometry(0.72, 0.36, 0.08), mat4(0.1, 1.06, 0.4));
  cadd(new THREE.BoxGeometry(0.72, 0.36, 0.08), mat4(0.1, 1.06, -0.4));
  const clothGeo = mergeGeos(clothParts);
  scope.track(clothGeo);
  const clothMesh = new THREE.Mesh(clothGeo, cloth);
  clothMesh.castShadow = true;
  g.add(clothMesh);
  // head on a pivot: skull + snout + ears (jaw separate for chewing)
  const headG = new THREE.Group();
  headG.position.set(1.1, 1.68, 0.02);
  const headParts: THREE.BufferGeometry[] = [];
  const hadd = (geo: THREE.BufferGeometry, m: THREE.Matrix4): void => {
    headParts.push(geo.clone().applyMatrix4(m));
    geo.dispose();
  };
  hadd(new THREE.BoxGeometry(0.44, 0.26, 0.24), mat4(0.2, 0.02, 0));
  hadd(new THREE.BoxGeometry(0.26, 0.18, 0.2), mat4(0.5, -0.04, 0));
  hadd(new THREE.ConeGeometry(0.07, 0.18, 6), mat4(0.02, 0.22, 0.1));
  hadd(new THREE.ConeGeometry(0.07, 0.18, 6), mat4(0.02, 0.22, -0.1));
  const headGeo = mergeGeos(headParts);
  scope.track(headGeo);
  const head = new THREE.Mesh(headGeo, hide);
  head.castShadow = true;
  headG.add(head);
  const jaw = new THREE.Mesh(scope.track(new THREE.BoxGeometry(0.34, 0.09, 0.18)), hide);
  jaw.position.set(0.46, -0.16, 0);
  headG.add(jaw);
  g.add(headG);
  g.position.set(x, y0, z);
  g.rotation.y = ry;
  scope.add(g);
  scope.onUpdate((t) => {
    jaw.position.y = -0.16 - Math.abs(Math.sin(t * 2.4 + seed)) * 0.055; // chewing
    headG.rotation.y = Math.sin(t * 0.45 + seed * 2.1) * 0.3;
    headG.rotation.x = Math.sin(t * 0.3 + seed) * 0.07;
  });
  block(x, z, 1.7);
  c.place(x, z);
  blobs?.add(x, z, y0, 1.9, 0.22);
}

function kite(c: LivingCtx, bx: number, by: number, bz: number, ci: number, ph: number): void {
  const { scope } = c;
  const cols = [new THREE.Color('#c8443a'), new THREE.Color('#f2a33a'), new THREE.Color('#f5d76e')];
  const pos: number[] = [], col: number[] = [], idx: number[] = [];
  let vi = 0;
  const quad = (ax: number, ay: number, az: number, bx2: number, by2: number, bz2: number,
    cx: number, cy: number, cz2: number, dx: number, dy: number, dz: number, colr: THREE.Color): void => {
    pos.push(ax, ay, az, bx2, by2, bz2, cx, cy, cz2, dx, dy, dz);
    for (let k = 0; k < 4; k++) col.push(colr.r, colr.g, colr.b);
    idx.push(vi, vi + 2, vi + 1, vi + 1, vi + 2, vi + 3);
    vi += 4;
  };
  const main = cols[ci % cols.length]!;
  const alt = cols[(ci + 1) % cols.length]!;
  quad(-0.55, 0, 0, 0, 0.7, 0, 0, -0.7, 0, 0.55, 0, 0, main); // diamond sail
  for (let k = 0; k < 5; k++) { // ribbon tail down the -y
    const y = -0.8 - k * 0.45, w = 0.16 - k * 0.015;
    quad(-w, y, 0, w, y, 0, -w, y - 0.3, 0.06, w, y - 0.3, 0.06, k % 2 ? main : alt);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  scope.track(geo);
  const mesh = new THREE.Mesh(geo, scope.track(new THREE.MeshBasicMaterial({
    vertexColors: true, side: THREE.DoubleSide, fog: true,
  })));
  mesh.frustumCulled = false;
  scope.add(mesh);
  scope.onUpdate((t) => {
    mesh.position.set(
      bx + Math.sin(t * 0.4 + ph) * 4, by + Math.sin(t * 0.7 + ph) * 1.2, bz + Math.cos(t * 0.33 + ph) * 3);
    mesh.rotation.set(0.4 + Math.sin(t * 0.9 + ph) * 0.12, 0.3, Math.PI / 4 + Math.sin(t * 0.6 + ph) * 0.2);
  });
}

export function buildLiving(c: LivingCtx): void {
  const { scope, S, mats, block, place, groundY, stories, blobs } = c;

  // khejri groves + singles, all well outside the arena
  const grove: [number, number, number][] = [
    [-17, 17, 1.1], [-20, 14, 0.9], [-14.5, 20, 1.0], [-22, 18, 1.2],
    [18, 14, 0.95], [21, 17, 1.15], [16, 18, 0.85], [23, 13, 0.9],
    [-8, 26, 1.0], [34, -24, 1.1], [-30, 10, 0.95],
  ];
  const ring: [number, number, number][] = [];
  const angs = [0.9, 2.9, 4.4];
  angs.forEach((a, i) => {
    const r = 50 + (i % 3) * 3;
    ring.push([Math.cos(a) * r, Math.sin(a) * r, 1.3 + (i % 2) * 0.4]);
  });
  tree(scope, 'khejri', [...grove, ...ring].map(([x, z, s]) => ({ x, z, y: groundY(x, z) - 0.1, s })));
  for (const [x, z] of [...grove, ...ring]) {
    place(x, z);
    if (Math.hypot(x, z) < 46) { block(x, z, 0.55); blobs?.add(x, z, groundY(x, z), 2.2, 0.22); }
  }

  const area = scatterArea(c.blockers);
  bush(scope, { count: 44, seed: 11, heightAt: groundY, spread: 52, area, tint: ['#7d8a5a', '#a8b078'], size: 0.9 });
  // dry grass: thin straw-to-olive blades in patchy drifts, none in the arena
  const patchy = (x: number, z: number): number => {
    const b = area(x, z);
    if (!b) return 0;
    return fbm3(x * 0.06 + 3.1, 0.7, z * 0.06, 2) > 0.52 ? b : b * 0.05;
  };
  grass(scope, {
    count: 4200, seed: 21, kind: 'dry', area: patchy, heightAt: groundY,
    colors: [['#a8914c', '#e3cd8f'], ['#b39a55', '#eed9a0'], ['#97843f', '#d9c178']],
    height: 0.38, wind: 1.2, spread: 55,
  });
  flowers(scope, {
    count: 100, seed: 13, heightAt: groundY, spread: 44, area,
    colors: ['#f2a33a', '#e07b1f', '#f5d76e', '#c8443a'],
  });
  rocks(scope, { count: 26, seed: 14, heightAt: groundY, spread: 52, area, tint: '#9a7a52' });
  // grit: tiny pebbles that speckle the sand with their tiny shadows
  {
    const grit = new THREE.TetrahedronGeometry(1);
    scope.track(grit);
    const gmat = scope.track(new THREE.MeshStandardMaterial({ roughness: 0.95 }));
    const rnd = scope.rng(313);
    const gm: THREE.Matrix4[] = [];
    const gc: THREE.Color[] = [];
    const cA = new THREE.Color('#8a6a45'), cB = new THREE.Color('#caa66e');
    let guard = 0;
    while (gm.length < 600 && guard++ < 60000) {
      const a = rnd() * Math.PI * 2, r = 20.5 + Math.sqrt(rnd()) * 33;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (!area(x, z)) continue;
      const s = 0.03 + rnd() * 0.07;
      gm.push(new THREE.Matrix4().compose(
        new THREE.Vector3(x, groundY(x, z) + s * 0.4, z),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd() * 3, rnd() * 6, rnd() * 3)),
        new THREE.Vector3(s, s, s)));
      gc.push(cA.clone().lerp(cB, rnd()));
    }
    instanced(scope, grit, gmat, gm, gc, false);
  }

  // ker: leafless twiggy stars, instanced
  {
    const cones: THREE.BufferGeometry[] = [];
    for (let k = 0; k < 7; k++) {
      const g = new THREE.ConeGeometry(0.035, 0.75, 4);
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.5 + (k % 3) * 0.3, (k / 7) * Math.PI * 2, 0));
      g.applyQuaternion(q);
      g.translate(0, 0.3, 0);
      cones.push(g);
    }
    const geo = mergeGeos(cones);
    scope.track(geo);
    const mat = scope.track(new THREE.MeshStandardMaterial({ color: '#5a6b35', roughness: 1 }));
    const rnd = scope.rng(77);
    const km: THREE.Matrix4[] = [];
    let guard = 0;
    while (km.length < 60 && guard++ < 3000) {
      const a = rnd() * Math.PI * 2, r = 23 + rnd() * 25;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (!area(x, z)) continue;
      km.push(mat4(x, groundY(x, z), z, rnd() * 6.28, 0.8 + rnd() * 0.7));
    }
    instanced(scope, geo, mat, km);
  }

  const hide = camelHide(scope);
  const cloth = scope.track(new THREE.MeshStandardMaterial({ map: stripeTex(), roughness: 0.85 }));
  camel(c, hide, cloth, 19, 15, -2.0, 1);
  camel(c, hide, cloth, 21.5, 16.5, -2.6, 2);
  camel(c, hide, cloth, 20, 18.8, -1.2, 3);
  camel(c, hide, cloth, 15, -18, 4.0, 4); // flanking the well lane, facing the arena
  camel(c, hide, cloth, -15, -18, -0.9, 5);

  kite(c, -28, 27, -38, 0, 0);
  kite(c, 24, 30, -52, 1, 2.1);
  kite(c, 6, 25, 58, 2, 4.2);

  // small circling birds
  {
    const bg = new THREE.BufferGeometry();
    bg.setAttribute('position', new THREE.Float32BufferAttribute([
      0, 0, 0.3, -0.65, 0.1, -0.25, 0, 0.02, -0.1,
      0, 0, 0.3, 0, 0.02, -0.1, 0.65, 0.1, -0.25,
    ], 3));
    bg.computeVertexNormals();
    const bm = scope.track(new THREE.MeshBasicMaterial({ color: '#2a2018', side: THREE.DoubleSide, fog: true }));
    const birds = new THREE.InstancedMesh(scope.track(bg), bm, 6);
    birds.frustumCulled = false;
    scope.add(birds);
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();
    scope.onUpdate((t) => {
      for (let i = 0; i < 6; i++) {
        const a = t * (0.12 + i * 0.012) + i * 1.05;
        const r = 13 + i * 2.1;
        const px = Math.cos(a) * r, pz = -5 + Math.sin(a) * r, py = 20 + i * 1.1 + Math.sin(t * 0.8 + i) * 0.8;
        E.set(0, -a, Math.sin(t * 2 + i) * 0.15 - 0.3); Q.setFromEuler(E);
        M.compose(new THREE.Vector3(px, py, pz), Q, new THREE.Vector3(1, 1, 1));
        birds.setMatrixAt(i, M);
      }
      birds.instanceMatrix.needsUpdate = true;
    });
  }

  // drifting dust
  {
    const N = 240;
    const posArr = new Float32Array(N * 3);
    const rnd = scope.rng(913);
    for (let i = 0; i < N; i++) {
      posArr[i * 3] = (rnd() - 0.5) * 92;
      posArr[i * 3 + 1] = 0.2 + rnd() * 3.2;
      posArr[i * 3 + 2] = (rnd() - 0.5) * 92;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
    scope.track(geo);
    const dustTex = scope.track(dotTex());
    const pts = new THREE.Points(geo, scope.track(new THREE.PointsMaterial({
      color: '#ffe6b8', size: 0.09, map: dustTex, transparent: true,
      opacity: 0.4, depthWrite: false, sizeAttenuation: true,
    })));
    scope.add(pts);
    scope.onUpdate((t, dt) => {
      const p = geo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < N; i++) {
        let x = p.getX(i) + dt * (0.7 + 0.4 * Math.sin(t * 0.6 + i));
        if (x > 46) x = -46;
        p.setX(i, x);
      }
      p.needsUpdate = true;
    });
  }

  // story lanterns: carved post + engraved plaque + paper lantern mesh
  {
    const paperMat = scope.track(new THREE.MeshStandardMaterial({
      map: lanternTex(), emissive: '#ff9c46', emissiveMap: lanternTex(),
      emissiveIntensity: 1.1, roughness: 0.6, side: THREE.DoubleSide,
    }));
    scope.track(paperMat.map!); scope.track(paperMat.emissiveMap!);
    const plaqueMat = scope.track(new THREE.MeshStandardMaterial({ map: plaqueTex(), roughness: 0.8 }));
    scope.track(plaqueMat.map!);
    const spots: [number, number, number][] = [
      [5.5, -21.6, 0], [-24.2, -11.5, 1], [-14.6, 18.6, 2], [24.4, -9.6, 3],
    ];
    const paperM: THREE.Matrix4[] = [];
    const glowTexC = document.createElement('canvas');
    glowTexC.width = glowTexC.height = 64;
    const gg = glowTexC.getContext('2d')!;
    const grad = gg.createRadialGradient(32, 32, 2, 32, 32, 32);
    grad.addColorStop(0, 'rgba(255,190,120,0.9)');
    grad.addColorStop(0.4, 'rgba(255,160,90,0.35)');
    grad.addColorStop(1, 'rgba(255,150,80,0)');
    gg.fillStyle = grad; gg.fillRect(0, 0, 64, 64);
    const glowTex = new THREE.CanvasTexture(glowTexC);
    scope.track(glowTex);
    for (const [x, z, si] of spots) {
      const y0 = groundY(x, z);
      const ry = Math.atan2(-x, -z);
      const fx = Math.sin(ry), fz = Math.cos(ry);
      S.cyl(mats.wood, 0.09, 0.13, 2.0, 8, x, y0 + 1.0, z);          // post
      S.torus(mats.wood, 0.11, 0.035, Math.PI * 2, x, y0 + 1.62, z, 0); // carved rings
      S.torus(mats.wood, 0.11, 0.035, Math.PI * 2, x, y0 + 0.6, z, 0);
      S.box(mats.wood, 0.75, 0.09, 0.09, x + 0.33, y0 + 1.95, z, 0);  // arm
      S.box(mats.dark, 0.8, 0.5, 0.07, x + fx * 0.08, y0 + 1.35, z + fz * 0.08, ry); // plaque
      S.box(mats.wood, 0.86, 0.08, 0.09, x + fx * 0.08, y0 + 1.63, z + fz * 0.08, ry);
      S.cyl(mats.wood, 0.19, 0.19, 0.05, 8, x + 0.62, y0 + 1.92, z); // lantern caps
      S.cyl(mats.wood, 0.19, 0.15, 0.05, 8, x + 0.62, y0 + 1.58, z);
      paperM.push(mat4(x + 0.62, y0 + 1.6, z, 0, new THREE.Vector3(1, 1.15, 1)));
      const lampY = y0 + 1.75;
      const glow = new THREE.Sprite(scope.track(new THREE.SpriteMaterial({
        map: glowTex, transparent: true, depthWrite: false,
        blending: THREE.AdditiveBlending, opacity: 0.32,
      })));
      glow.scale.set(1.4, 1.4, 1);
      glow.position.set(x + 0.62, lampY, z);
      scope.add(glow);
      stories.push({ x, z, y: y0 + 1.5, storyIndex: si });
      block(x, z, 0.4);
      place(x, z);
      blobs?.add(x, z, y0, 0.9, 0.22);
    }
    // plaque faces: shared engraved texture, one merged mesh
    for (const [x, z] of spots) {
      const y0 = groundY(x, z);
      const ry = Math.atan2(-x, -z);
      const pg = new THREE.PlaneGeometry(0.7, 0.4);
      pg.applyMatrix4(new THREE.Matrix4().compose(
        new THREE.Vector3(x + Math.sin(ry) * 0.12, y0 + 1.35, z + Math.cos(ry) * 0.12),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)),
        new THREE.Vector3(1, 1, 1)));
      S.add(pg, plaqueMat, new THREE.Matrix4());
      pg.dispose();
    }
    const paperGeo = new THREE.CylinderGeometry(0.16, 0.18, 0.3, 8, 1);
    instanced(scope, paperGeo, paperMat, paperM, undefined, false);
    scope.onUpdate((t) => {
      paperMat.emissiveIntensity = 1.05 + Math.sin(t * 2.2) * 0.18 + Math.sin(t * 5.7) * 0.06;
    });
  }
}
