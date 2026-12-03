import * as THREE from 'three';
import type { KitScope } from '../kit/scope.ts';
import { mergeGeos } from '../kit/scope.ts';
import type { BlobShadows } from '../kit/shadows.ts';
import { C, redHeight } from './land.ts';
import { makeLandmark } from '../../../landmarks/index.ts';

const H = redHeight;

export interface Ctx {
  scope: KitScope;
  block(x: number, z: number, r: number): void;
  blobs: BlobShadows;
  clay: THREE.BufferGeometry[];
}

/** Arch, mesas, hoodoos and a balanced rock. */
export function buildRocks(ctx: Ctx): void {
  const { block, blobs, clay } = ctx;
  // ---- Red rock arch on its knoll (walk-to subject, north-west).
  {
    const ax = -22, az = -40, gy = H(ax, az);
    const span = new THREE.TorusGeometry(4.2, 1.35, 10, 20, Math.PI);
    span.translate(ax, gy + 0.4, az);
    clay.push(C(span, '#b4502e'));
    const spanHi = new THREE.TorusGeometry(4.2, 0.7, 8, 18, Math.PI * 0.7);
    spanHi.rotateZ(Math.PI * 0.15);
    spanHi.translate(ax, gy + 0.9, az);
    clay.push(C(spanHi, '#cf6f3f'));
    for (const sx of [-4.4, 4.4]) {
      const foot = new THREE.CylinderGeometry(1.9, 2.5, 2.2, 10);
      foot.translate(ax + sx, gy + 0.4, az);
      clay.push(C(foot, '#a34a2c'));
    }
    // Shallow darker alcoves on the feet read as carved hollows.
    for (const sx of [-4.4, 4.4]) {
      const alc = new THREE.SphereGeometry(0.9, 10, 8);
      alc.scale(1, 1.3, 0.5);
      alc.translate(ax + sx, gy + 1.2, az + 1.9);
      clay.push(C(alc, '#7a3520'));
    }
    block(ax, az - 1, 2.2); block(ax - 4.4, az, 2.0); block(ax + 4.4, az, 2.0);
    blobs.add(ax, az, gy, 5, 0.22);
  }

  // ---- Mesas: faceted asymmetric stacks (talus + cliff + caprock slab).
  const mesa = (x: number, z: number, w: number, h: number, tilt: number): void => {
    const gy = H(x, z);
    const facet = (g: THREE.BufferGeometry): THREE.BufferGeometry => {
      g.rotateY(tilt);
      g.scale(1.16, 1, 0.88);
      return g;
    };
    const talus = new THREE.CylinderGeometry(w * 1.0, w * 1.55, h * 0.3, 9); // flared foot
    facet(talus);
    talus.translate(x, gy + h * 0.15 - 2.3, z); // sunk 2 m: no floating dark rim
    clay.push(C(talus, '#9a4226'));
    const body = new THREE.CylinderGeometry(w * 0.78, w * 1.0, h * 0.62, 9);
    facet(body);
    body.translate(x, gy + h * 0.3 + h * 0.31 - 2.3, z);
    clay.push(C(body, '#b4502e'));
    const cap = new THREE.CylinderGeometry(w * 0.86, w * 0.8, h * 0.1, 9);
    facet(cap);
    cap.translate(x, gy + h - 2.3 - h * 0.05, z);
    clay.push(C(cap, '#c9764a'));
    block(x, z, w * 1.05);
  };
  mesa(-42, -30, 7, 7, 0.4);
  mesa(40, -38, 8, 8, 1.3);
  mesa(46, 18, 5.5, 5.5, 2.2);

  // ---- Hoodoo cluster + balanced rock.
  {
    const hx = 30, hz = 32, gy = H(hx, hz);
    const offs: [number, number, number][] = [[0, 0, 3.4], [2.6, 1.2, 2.4], [-2.4, 1.6, 2.8]];
    for (const [ox, oz, hh] of offs) {
      let y = gy - 0.2;
      const segs = 3;
      for (let i = 0; i < segs; i++) {
        const rr = 0.9 - Math.abs(i - 1) * 0.22;
        const seg = new THREE.CylinderGeometry(rr * 0.9, rr, hh / segs, 9);
        seg.translate(hx + ox, y + hh / segs / 2, hz + oz);
        clay.push(C(seg, i % 2 ? '#c96038' : '#a84428'));
        y += hh / segs;
      }
      const cap = new THREE.DodecahedronGeometry(1.0, 0);
      cap.translate(hx + ox, y + 0.5, hz + oz);
      clay.push(C(cap, '#6e3a24'));
    }
    block(hx, hz, 3.4);
    const bx = -32, bz = 27, bgy = H(bx, bz);
    const ped = new THREE.CylinderGeometry(1.0, 1.4, 2.4, 9);
    ped.translate(bx, bgy + 1.0, bz);
    clay.push(C(ped, '#a84428'));
    const top = new THREE.DodecahedronGeometry(2.1, 1);
    top.scale(1.2, 0.85, 1);
    top.translate(bx, bgy + 3.2, bz);
    clay.push(C(top, '#c96038'));
    block(bx, bz, 2.2);
    blobs.add(hx, hz, gy, 3.5, 0.2);
    blobs.add(bx, bz, bgy, 2.5, 0.2);
  }
}

/** Barn, fence, windmill. */
export function buildRanch(ctx: Ctx): void {
  const { scope, block, blobs, clay } = ctx;
  // ---- Wooden barn with porch (north-east pasture).
  {
    const bx = 30, bz = 13, ry = -0.5, gy = H(bx, bz);
    const put = (g: THREE.BufferGeometry, hex: string, x: number, y: number, z: number, r = 0): void => {
      g.rotateY(r); g.translate(x, y, z); clay.push(C(g, hex));
    };
    const L = (lx: number, lz: number): [number, number] => [bx + lx * Math.cos(ry) + lz * Math.sin(ry), bz - lx * Math.sin(ry) + lz * Math.cos(ry)];
    const [wx, wz] = L(0, 0);
    put(new THREE.BoxGeometry(6, 3.4, 5), '#b03a2a', wx, gy + 1.7, wz, ry);
    put(new THREE.BoxGeometry(5.6, 1.6, 4.6), '#93301f', wx, gy + 4.0, wz, ry);
    for (const s of [-1, 1]) {
      const slab = new THREE.BoxGeometry(6.8, 0.18, 3.1);
      slab.rotateX(s * 0.52);
      slab.rotateY(ry);
      const ox = Math.sin(ry) * s * 1.15, oz = Math.cos(ry) * s * 1.15;
      slab.translate(wx + ox, gy + 5.05, wz + oz);
      clay.push(C(slab, '#7a4a3a'));
    }
    const [dx, dz] = L(0, 2.55);
    put(new THREE.BoxGeometry(1.8, 2.4, 0.15), '#4e2d18', dx, gy + 1.2, dz, ry);
    const [tx, tz] = L(-2, 2.55);
    put(new THREE.BoxGeometry(1.2, 1.0, 0.12), '#f2e8d5', tx, gy + 2.2, tz, ry);
    const [tx2, tz2] = L(2, 2.55);
    put(new THREE.BoxGeometry(1.2, 1.0, 0.12), '#f2e8d5', tx2, gy + 2.2, tz2, ry);
    // Porch: slab, posts and a shed roof on the arena side.
    const [px, pz] = L(0, -3.6);
    put(new THREE.BoxGeometry(5, 0.25, 2.2), '#8a5a34', px, gy + 0.12, pz, ry);
    for (const s of [-2.2, 2.2]) {
      const [qx, qz] = L(s, -4.4);
      put(new THREE.CylinderGeometry(0.12, 0.14, 2.2, 8), '#6b4423', qx, gy + 1.2, qz);
    }
    const [sx, sz2] = L(0, -3.9);
    put(new THREE.BoxGeometry(5.4, 0.18, 2.8), '#7a4a3a', sx, gy + 2.45, sz2, ry);
    const [hayx, hayz] = L(4.6, 1);
    const hay = new THREE.CylinderGeometry(0.7, 0.7, 1.1, 12);
    hay.rotateZ(Math.PI / 2);
    put(hay, '#d9a84e', hayx, H(hayx, hayz) + 0.7, hayz, ry + 0.4);
    block(bx, bz, 4.2);
    blobs.add(bx, bz, gy, 4.5, 0.22);
  }

  // ---- Split-rail fence + windmill pump.
  {
    const run = (x0: number, z0: number, x1: number, z1: number): void => {
      const len = Math.hypot(x1 - x0, z1 - z0);
      const n = Math.max(2, Math.round(len / 2.4));
      const ang = Math.atan2(-(z1 - z0), x1 - x0); // rail axis (X-rotated) -> run dir
      for (let i = 0; i <= n; i++) {
        const x = x0 + ((x1 - x0) * i) / n, z = z0 + ((z1 - z0) * i) / n;
        const p = new THREE.CylinderGeometry(0.09, 0.11, 1.1, 7);
        p.translate(x, H(x, z) + 0.55, z);
        clay.push(C(p, '#7a5230'));
        if (i > 0) {
          const qx = x0 + ((x1 - x0) * (i - 0.5)) / n, qz = z0 + ((z1 - z0) * (i - 0.5)) / n;
          for (const hh of [0.55, 0.9]) {
            const r = new THREE.CylinderGeometry(0.05, 0.05, len / n + 0.15, 6);
            r.rotateZ(Math.PI / 2); r.rotateY(ang);
            r.translate(qx, H(qx, qz) + hh, qz);
            clay.push(C(r, '#8a6238'));
          }
        }
        if (i % 2 === 0) block(x, z, 0.35);
      }
    };
    run(22, 6, 22, 22);
    run(22, 22, 38, 22);
    const wx = 24, wz = 24, wgy = H(wx, wz);
    for (const [ox, oz] of [[-0.7, -0.7], [0.7, -0.7], [-0.7, 0.7], [0.7, 0.7]]) {
      const leg = new THREE.CylinderGeometry(0.07, 0.09, 5.2, 6);
      leg.translate(ox * 0.5, 2.6, oz * 0.5);
      leg.translate(wx, wgy, wz);
      clay.push(C(leg, '#8a8a8e'));
    }
    const tank = new THREE.CylinderGeometry(0.9, 0.9, 1.0, 12);
    tank.translate(wx, wgy + 1.4, wz);
    clay.push(C(tank, '#3f7a9a'));
    block(wx, wz, 1.0);
    blobs.add(wx, wz, wgy, 1.6, 0.2);
    // Blades spin in the wind: the one animated prop mesh.
    const blades: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 4; i++) {
      const bl = new THREE.BoxGeometry(0.5, 1.6, 0.06);
      bl.translate(0, 1.1, 0);
      bl.rotateZ((i / 4) * Math.PI * 2);
      blades.push(C(bl, '#d9d9de'));
    }
    const hub = new THREE.SphereGeometry(0.22, 8, 6);
    blades.push(C(hub, '#5a5a60'));
    const bladeMesh = new THREE.Mesh(
      scope.track(mergeGeos(blades)),
      scope.track(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.2 })),
    );
    bladeMesh.castShadow = true;
    bladeMesh.position.set(wx, wgy + 5.4, wz);
    scope.add(bladeMesh);
    scope.onUpdate((t) => { bladeMesh.rotation.z = t * 0.9; });
  }
}

/** School bus, baseball backstop, pumpkin patch, campfire ring. */
export function buildTown(ctx: Ctx): void {
  const { scope, block, blobs, clay } = ctx;
  // ---- Yellow school bus (south-east, a walk-to subject).
  {
    const bx = -25, bz = 12, ry = 0.6, gy = H(bx, bz);
    const put = (g: THREE.BufferGeometry, hex: string, lx: number, y: number, lz: number): void => {
      const cos = Math.cos(ry), sin = Math.sin(ry);
      g.rotateY(ry);
      g.translate(bx + lx * cos + lz * sin, y, bz - lx * sin + lz * cos);
      clay.push(C(g, hex));
    };
    put(new THREE.BoxGeometry(6.4, 1.9, 2.2), '#e8a91c', 0, gy + 1.45, 0);
    put(new THREE.BoxGeometry(6.0, 0.5, 2.0), '#f2c14e', 0, gy + 2.6, 0);
    put(new THREE.BoxGeometry(5.6, 0.6, 2.26), '#33414e', -0.2, gy + 1.9, 0);
    put(new THREE.BoxGeometry(0.9, 0.9, 2.26), '#33414e', 2.6, gy + 1.75, 0);
    for (const s of [-2.1, 2.1]) for (const e of [-1, 1]) {
      const w = new THREE.CylinderGeometry(0.5, 0.5, 0.3, 12);
      w.rotateX(Math.PI / 2);
      put(w, '#2e2a26', s, gy + 0.5, e * 1.05);
      const hub = new THREE.CylinderGeometry(0.2, 0.2, 0.32, 8);
      hub.rotateX(Math.PI / 2);
      put(hub, '#c9c9ce', s, gy + 0.5, e * 1.05);
    }
    put(new THREE.BoxGeometry(0.3, 0.5, 2.3), '#8a8a8e', -3.3, gy + 0.6, 0);
    put(new THREE.CylinderGeometry(0.12, 0.12, 0.5, 8), '#c8443a', -2.9, gy + 2.5, 0.9);
    block(bx, bz, 3.4);
    blobs.add(bx, bz, gy, 3.6, 0.22);
  }

  // ---- Baseball backstop + pumpkin patch (south).
  {
    const nx = 12, nz = 30, gy = H(nx, nz);
    for (const [ox, hh] of [[-3, 3.4], [0, 3.8], [3, 3.4]] as [number, number][]) {
      const p = new THREE.CylinderGeometry(0.09, 0.11, hh, 8);
      p.translate(nx + ox, gy + hh / 2, nz);
      clay.push(C(p, '#5a6a72'));
    }
    const netMat = scope.track(new THREE.MeshStandardMaterial({
      color: '#dfe8ea', transparent: true, opacity: 0.35,
      side: THREE.DoubleSide, roughness: 0.9, depthWrite: false,
    }));
    const net = new THREE.Mesh(scope.track(new THREE.PlaneGeometry(6.4, 3.2, 8, 4)), netMat);
    net.position.set(nx, gy + 1.9, nz - 0.1);
    scope.add(net);
    const plate = new THREE.CylinderGeometry(0.35, 0.35, 0.08, 5);
    plate.translate(nx, gy + 0.04, nz + 3.2);
    clay.push(C(plate, '#f2ede0'));
    block(nx, nz, 1.2);
    const px = 20, pz = 7, pgy = H(px, pz);
    for (let i = 0; i < 3; i++) {
      const row = new THREE.CylinderGeometry(0.9, 0.9, 5.5, 10);
      row.scale(1, 0.12, 1);
      row.translate(px - 2 + i * 2, pgy + 0.05, pz);
      clay.push(C(row, '#5a3a26'));
    }
    const rnd = scope.rng(77);
    for (let i = 0; i < 9; i++) {
      const x = px - 3.4 + rnd() * 6.8, z = pz - 1 + rnd() * 2;
      const p = new THREE.SphereGeometry(0.32 + rnd() * 0.14, 10, 8);
      p.scale(1, 0.8, 1);
      p.translate(x, H(x, z) + 0.26, z);
      clay.push(C(p, rnd() < 0.8 ? '#e07a28' : '#c85f1e'));
      const stem = new THREE.CylinderGeometry(0.04, 0.06, 0.22, 6);
      stem.translate(x, H(x, z) + 0.52, z);
      clay.push(C(stem, '#3d7a3a'));
    }
    block(px, pz, 1.6);
    blobs.add(px, pz, pgy, 3, 0.15);
  }

  // ---- Campfire ring with embers + log benches (west-south).
  {
    const fx = -10, fz = 32, gy = H(fx, fz);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      const s = new THREE.DodecahedronGeometry(0.22, 0);
      s.translate(fx + Math.cos(a) * 1.1, gy + 0.12, fz + Math.sin(a) * 1.1);
      clay.push(C(s, '#8a7a6a'));
    }
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.4;
      const log = new THREE.CylinderGeometry(0.09, 0.11, 1.2, 7);
      log.rotateZ(Math.PI / 2.3);
      log.rotateY(a);
      log.translate(fx, gy + 0.25, fz);
      clay.push(C(log, '#5a3a22'));
    }
    for (const [ox, oz, a] of [[2.6, 0.6, 0.3], [-2.6, -0.6, 0.3]] as [number, number, number][]) {
      const bench = new THREE.CylinderGeometry(0.28, 0.28, 2.0, 9);
      bench.rotateZ(Math.PI / 2); bench.rotateY(a);
      bench.translate(fx + ox, gy + 0.28, fz + oz);
      clay.push(C(bench, '#7a5230'));
    }
    const fireMat = scope.track(new THREE.MeshStandardMaterial({
      color: '#ff9c46', emissive: '#ff7a1e', emissiveIntensity: 2.0, roughness: 0.8,
    }));
    const fire = new THREE.Mesh(scope.track(new THREE.ConeGeometry(0.35, 0.9, 8)), fireMat);
    fire.position.set(fx, gy + 0.6, fz);
    scope.add(fire);
    const glowC = document.createElement('canvas');
    glowC.width = glowC.height = 64;
    const fg = glowC.getContext('2d')!;
    const fgrad = fg.createRadialGradient(32, 32, 2, 32, 32, 30);
    fgrad.addColorStop(0, 'rgba(255,170,90,0.55)');
    fgrad.addColorStop(1, 'rgba(255,170,90,0)');
    fg.fillStyle = fgrad; fg.fillRect(0, 0, 64, 64);
    const fglow = new THREE.Sprite(scope.track(new THREE.SpriteMaterial({
      map: scope.track(new THREE.CanvasTexture(glowC)), transparent: true, depthWrite: false, opacity: 0.7,
    })));
    fglow.scale.set(2.2, 2.2, 1);
    fglow.position.set(fx, gy + 0.9, fz);
    scope.add(fglow);
    scope.onUpdate((t) => {
      const f = 1 + Math.sin(t * 9) * 0.12 + Math.sin(t * 23) * 0.06;
      fire.scale.set(f, 1 + (f - 1) * 1.6, f);
      fireMat.emissiveIntensity = 1.8 + Math.sin(t * 11) * 0.35;
    });
    block(fx, fz, 1.4);
    blobs.add(fx, fz, gy, 1.8, 0.2);
  }
}

/** Hero landmark: liberty, 20 m on a seated terrace near stories[0]. */
export function buildLandmark(ctx: Ctx): void {
  const { scope, block, clay } = ctx;
  const S = 20, lx = 30.7, lz = 49.2;
  let minH = Infinity;
  for (let ix = -1; ix <= 1; ix++) for (let iz = -1; iz <= 1; iz++) {
    minH = Math.min(minH, H(lx + ix * 0.5 * S, lz + iz * 0.5 * S));
  }
  const baseY = minH - 0.3;
  const g = makeLandmark('liberty');
  g.scale.setScalar(S);
  const bb = new THREE.Box3().setFromObject(g);
  const fx = bb.max.x - bb.min.x, fz = bb.max.z - bb.min.z; // Box3 is post-scale: metres
  const skirt = new THREE.BoxGeometry(fx + 3, 2.2, fz + 3);
  skirt.translate(lx, baseY - 0.8, lz);
  clay.push(C(skirt, '#9a6a4a'));
  g.position.set(lx, baseY, lz);
  g.rotation.y = Math.atan2(-lx, -lz);
  g.traverse((o) => {
    const mm = o as THREE.Mesh;
    if (mm.isMesh) { mm.castShadow = true; mm.receiveShadow = true; }
  });
  scope.add(g);
  block(lx, lz, Math.max(fx, fz) / 2 + 1.5);
}
