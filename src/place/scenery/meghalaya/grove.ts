import * as THREE from 'three';
import { mulberry32 } from '../../../noise.ts';
import { mergeGeos } from '../kit/scope.ts';
import { tree } from '../kit/trees.ts';
import type { Placement } from '../kit/trees.ts';
import { grass } from '../kit/grass.ts';
import { bush, flowers } from '../kit/undergrowth.ts';
import type { MegaCtx } from '../meghalaya.ts';

// Rainforest walls from kit trees (every canopy grows on a real trunk),
// lawn + fern grass, bushes, 5-petal orchids, vines, fallen leaves, butterflies.
export function buildGrove(ctx: MegaCtx): void {
  const { scope, height, streamZ, clear, block } = ctx;
  const rnd = mulberry32(500);
  const nearStream = (x: number, z: number, m: number): boolean =>
    Math.abs(z - streamZ(x)) < m;

  // Two hero figs flank the bridge; the rest ring the world at 23-55 m.
  const figSpots: Placement[] = [
    { x: -3.6, z: -24.2, y: height(-3.6, -24.2) - 0.1, s: 1.9, ry: 0.6 },
    { x: 3.6, z: -35.8, y: height(3.6, -35.8) - 0.1, s: 1.9, ry: 2.4 },
  ];
  const palmSpots: Placement[] = [];
  const fernSpots: Placement[] = [];
  const bambooSpots: Placement[] = [];
  let seed = 1000;
  // Keep the spawn view open: nothing tall within 8 m of story marker 0 or in a 40-degree corridor to it.
  const m0 = Math.atan2(-21.5, 9.5);
  const hold = (x: number, z: number): boolean => {
    if (Math.hypot(x - 9.5, z + 21.5) < 8) return true;
    const da = Math.atan2(Math.sin(Math.atan2(z, x) - m0), Math.cos(Math.atan2(z, x) - m0));
    return Math.hypot(x, z) < 30 && Math.abs(da) < 0.35;
  };
  const take = (list: Placement[], x: number, z: number, s: number): void => {
    if (hold(x, z)) return;
    list.push({ x, z, y: height(x, z) - 0.1, s, ry: (seed * 2.39) % 6.28 });
    block(x, z, 1.0);
    seed++;
  };
  for (let oct = 0; oct < 8; oct++) {
    for (let k = 0; k < 4; k++) {
      const a = ((oct + rnd() * 0.9) / 8) * Math.PI * 2;
      const d = 26 + rnd() * 20;
      const x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (Math.abs(x) > 52 || Math.abs(z) > 52) continue;
      if (!clear(x, z) || nearStream(x, z, 3.4)) continue;
      const pick = rnd();
      if (pick < 0.28) { take(figSpots, x, z, 1.6 + rnd() * 0.9); }
      else if (pick < 0.52) { take(palmSpots, x, z, 0.85 + rnd() * 0.5); }
      else if (pick < 0.76) { take(fernSpots, x, z, 0.9 + rnd() * 0.7); }
      else { take(bambooSpots, x, z, 0.7 + rnd() * 0.3); }
    }
    for (let k = 0; k < 2; k++) {
      const a = ((oct + 0.3 + rnd() * 0.5) / 8) * Math.PI * 2;
      const d = 23.5 + rnd() * 5;
      const x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (!clear(x, z) || nearStream(x, z, 3.0)) continue;
      const pick = rnd();
      if (pick < 0.4) { take(figSpots, x, z, 1.5 + rnd() * 0.6); }
      else if (pick < 0.7) { take(fernSpots, x, z, 1.0 + rnd() * 0.6); }
      else { take(palmSpots, x, z, 0.8 + rnd() * 0.3); }
    }
  }
  for (let i = 0; i < 20; i++) {
    const a = rnd() * Math.PI * 2, d = 22.5 + rnd() * 20;
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (!clear(x, z) || nearStream(x, z, 2.6)) continue;
    take(fernSpots, x, z, 0.9 + rnd() * 0.9);
  }
  block(-3.6, -24.2, 1.7);
  block(3.6, -35.8, 1.7);

  tree(scope, 'figRubber', figSpots);
  tree(scope, 'betelPalm', palmSpots);
  tree(scope, 'treeFern', fernSpots);
  tree(scope, 'bamboo', bambooSpots);

  const area = (x: number, z: number): number => {
    if (Math.hypot(x, z) < 20.4) return 0;
    if (!clear(x, z) || nearStream(x, z, 1.6)) return 0;
    return 0.9;
  };
  // Thin-bladed lawn, knee height, varied greens: ~7k blades.
  grass(scope, {
    count: 7000, seed: 21, kind: 'lawn', area, heightAt: height,
    colors: [['#2e6b2c', '#7ab648'], ['#3a7a30', '#8cc058'], ['#265e28', '#5da244']],
    height: 0.7, wind: 1.1,
  });
  // Kit fern variant for the damp understory: ~2.5k plants.
  grass(scope, {
    count: 2500, seed: 33, kind: 'fern', area, heightAt: height,
    colors: [['#2c5e2e', '#6fae5a'], ['#35703a', '#7fbf62']],
    height: 0.55, wind: 0.9,
  });
  // Rounded bushes to close the wall bases.
  bush(scope, {
    count: 80, seed: 44, heightAt: height, spread: 46,
    area: (x, z) => (Math.hypot(x, z) > 20.6 && clear(x, z) && !nearStream(x, z, 2.2) ? 0.85 : 0),
    tint: ['#35703a', '#6fae5a'], size: 1.1,
  });

  // Orchids: 5-petal blossoms hugging trunks near the bridge and walls.
  const petal5 = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d')!;
    g.clearRect(0, 0, 64, 64);
    for (let p = 0; p < 5; p++) {
      const a = (p / 5) * Math.PI * 2 - Math.PI / 2;
      g.fillStyle = '#fff4f4';
      g.beginPath();
      g.ellipse(32 + Math.cos(a) * 13, 32 + Math.sin(a) * 13, 11, 8, a, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = '#e8912a';
    g.beginPath(); g.arc(32, 32, 5, 0, Math.PI * 2); g.fill();
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  scope.track(petal5);
  {
    const hosts = [...figSpots.slice(0, 2), ...figSpots.slice(2, 12)];
    const mats: THREE.Matrix4[] = [], cols: THREE.Color[] = [];
    const pal = ['#ffd7e8', '#e8c8ff', '#ffe9a8', '#ffb3c8'].map((c) => new THREE.Color(c));
    const r2 = mulberry32(808);
    for (let i = 0; i < 220 && hosts.length; i++) {
      const h = hosts[Math.floor(r2() * hosts.length)]!;
      const a = r2() * Math.PI * 2;
      const x = h.x + Math.cos(a) * 0.7, z = h.z + Math.sin(a) * 0.7;
      mats.push(new THREE.Matrix4().compose(
        new THREE.Vector3(x, (h.y ?? 0) + 0.9 + r2() * 1.8, z),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.2 + r2() * 0.4, r2() * Math.PI * 2, 0)),
        new THREE.Vector3(1, 1, 1).multiplyScalar(0.8 + r2() * 0.7),
      ));
      cols.push(pal[i % pal.length]!);
    }
    const im = new THREE.InstancedMesh(
      scope.track(new THREE.PlaneGeometry(0.16, 0.16)),
      scope.track(new THREE.MeshStandardMaterial({
        map: petal5, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.6,
        emissive: '#442222', emissiveMap: petal5, emissiveIntensity: 0.5,
      })), Math.max(1, mats.length));
    im.count = mats.length;
    mats.forEach((m, i) => { im.setMatrixAt(i, m); im.setColorAt(i, cols[i]!); });
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    scope.add(im);
  }
  // Low drifts of small blossoms on the forest floor.
  flowers(scope, {
    count: 150, seed: 55, heightAt: height, spread: 44,
    area: (x, z) => (Math.hypot(x, z) > 20.6 && clear(x, z) && !nearStream(x, z, 2.0) ? 0.7 : 0),
    colors: ['#ffd7e8', '#ffffff', '#ffe9a8', '#e8c8ff'],
  });

  // Vines hanging from the wall canopy.
  const vineGeo = (() => {
    const g = new THREE.PlaneGeometry(0.14, 1, 1, 3);
    const p = g.attributes.position as THREE.BufferAttribute;
    const col = new Float32Array(p.count * 3);
    const c = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      const v = (p.getY(i) + 0.5);
      c.setRGB(0.16 + v * 0.14, 0.34 + v * 0.18, 0.14 + v * 0.08);
      col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.translate(0, -0.5, 0);
    return scope.track(g);
  })();
  const vines: THREE.Matrix4[] = [];
  const wallHosts = [...figSpots, ...bambooSpots];
  for (let i = 0; i < 300 && wallHosts.length; i++) {
    const h = wallHosts[Math.floor(rnd() * wallHosts.length)]!;
    const x = h.x + (rnd() - 0.5) * 5, z = h.z + (rnd() - 0.5) * 5;
    if (!clear(x, z) || nearStream(x, z, 2.5)) continue;
    vines.push(new THREE.Matrix4().compose(
      new THREE.Vector3(x, height(x, z) + 3.5 + rnd() * 3, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler((rnd() - 0.5) * 0.2, rnd() * 3, (rnd() - 0.5) * 0.2)),
      new THREE.Vector3(1, 1.6 + rnd() * 2.6, 1),
    ));
  }
  if (vines.length) {
    const im = new THREE.InstancedMesh(vineGeo, scope.track(new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: 0.9, side: THREE.DoubleSide,
    })), vines.length);
    vines.forEach((m, i) => im.setMatrixAt(i, m));
    im.instanceMatrix.needsUpdate = true;
    scope.add(im);
    scope.track(im);
  }

  // Fallen leaves: small 6 cm ochre/russet litter on the arena floor.
  const fallen: THREE.Matrix4[] = [];
  const fallenCols: THREE.Color[] = [];
  const leafPal = ['#b87a35', '#a8642e', '#c8953f', '#8a5226'].map((c) => new THREE.Color(c));
  for (let i = 0; i < 700; i++) {
    const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * 19.4;
    fallen.push(new THREE.Matrix4().compose(
      new THREE.Vector3(Math.cos(a) * d, 0.025 + rnd() * 0.02, Math.sin(a) * d),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2 + (rnd() - 0.5) * 0.4, 0, rnd() * Math.PI * 2)),
      new THREE.Vector3(0.8 + rnd() * 0.6, 0.8 + rnd() * 0.6, 1),
    ));
    const c = leafPal[Math.floor(rnd() * leafPal.length)]!;
    c.offsetHSL(0, 0, (rnd() - 0.5) * 0.08);
    fallenCols.push(c);
  }
  const fim = new THREE.InstancedMesh(scope.track(new THREE.PlaneGeometry(0.06, 0.045)),
    scope.track(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.95, side: THREE.DoubleSide })),
    fallen.length);
  fallen.forEach((m, i) => { fim.setMatrixAt(i, m); fim.setColorAt(i, fallenCols[i]!); });
  fim.instanceMatrix.needsUpdate = true;
  if (fim.instanceColor) fim.instanceColor.needsUpdate = true;
  fim.receiveShadow = true;
  scope.add(fim);
  scope.track(fim);

  // Butterflies: daytime, a dozen looping over the flowers and stream.
  const bGeo = (() => {
    const w1 = new THREE.PlaneGeometry(0.16, 0.12);
    w1.translate(-0.08, 0, 0);
    const w2 = new THREE.PlaneGeometry(0.16, 0.12);
    w2.translate(0.08, 0, 0);
    return scope.track(mergeGeos([w1, w2]));
  })();
  const BN = 12;
  const bfly = new THREE.InstancedMesh(bGeo, scope.track(new THREE.MeshStandardMaterial({
    color: '#ffffff', roughness: 0.6, side: THREE.DoubleSide, emissive: '#333333', emissiveIntensity: 0.5,
  })), BN);
  ['#e8912a', '#e8e4da', '#7a9ad8', '#d8c83a'].forEach((c, k) => {
    for (let i = 0; i < 3; i++) bfly.setColorAt(k * 3 + i, new THREE.Color(c));
  });
  bfly.instanceMatrix.needsUpdate = true;
  if (bfly.instanceColor) bfly.instanceColor.needsUpdate = true;
  bfly.frustumCulled = false;
  scope.add(bfly);
  scope.track(bfly);
  const bSeed = Array.from({ length: BN }, () => ({
    cx: (rnd() - 0.5) * 40, cz: -24 + (rnd() - 0.5) * 14, r: 2 + rnd() * 5,
    sp: 0.25 + rnd() * 0.3, ph: rnd() * 6.28, h: 0.8 + rnd() * 1.6,
  }));
  const bm = new THREE.Matrix4(), bq = new THREE.Quaternion(), be = new THREE.Euler();
  const bv = new THREE.Vector3(), bs = new THREE.Vector3();
  scope.onUpdate((t) => {
    for (let k = 0; k < BN; k++) {
      const b = bSeed[k]!;
      const a = t * b.sp + b.ph;
      bv.set(b.cx + Math.cos(a) * b.r, b.h + Math.sin(t * 0.9 + b.ph) * 0.4, b.cz + Math.sin(a * 1.3) * b.r);
      be.set(0, -a, Math.sin(t * 22 + b.ph) * 0.9);
      bq.setFromEuler(be);
      const flap = 0.45 + Math.abs(Math.sin(t * 22 + b.ph)) * 0.55;
      bs.set(flap, 1, 1);
      bm.compose(bv, bq, bs);
      bfly.setMatrixAt(k, bm);
    }
    bfly.instanceMatrix.needsUpdate = true;
  });
}
