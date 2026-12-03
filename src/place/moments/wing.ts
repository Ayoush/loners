// Birds, sea life, pond scenes and insects. Flock birds merge body+head+tail+eyes
// into one mesh (3 draws each: body + 2 wings); single birds get a separate head.
import * as THREE from 'three';
import { C, G, M, merged, mat4, clay, puff, rnd, TAU, type Puff } from './clay.ts';
import { pond } from './clay.ts';
import type { Built } from './quad.ts';

const S = () => G.sph(), L = () => G.low();

interface BOpts {
  coat: number; belly?: number; headC?: number; beak?: number;
  size?: number; neck?: number; tail?: 'long' | 'none' | 'spots';
  crest?: boolean; detail?: boolean; // detail=false merges head into body (flocks)
  spotC?: number; wingC?: number; wings?: boolean; // wings:false drops the wing meshes (waders)
}

interface Bird { g: THREE.Group; wings: THREE.Mesh[]; head?: THREE.Group; size: number }

function bird(o: BOpts): Bird {
  const size = o.size ?? 1, coat = o.coat, headC = o.headC ?? coat;
  const g = new THREE.Group();
  const detail = o.detail !== false;
  const by = size * 0.55;
  const parts = [
    { c: coat, g: S(), m: mat4(0, by, 0, size * 0.42, size * 0.4, size * 0.62) },
    { c: o.belly ?? coat, g: S(), m: mat4(0, by - size * 0.14, size * 0.12, size * 0.32, size * 0.26, size * 0.45) },
  ];
  if (!detail) {
    parts.push({ c: headC, g: S(), m: mat4(0, by + size * 0.38, size * 0.5, size * 0.26, size * 0.26, size * 0.26) });
    if (o.beak !== undefined) parts.push({ c: o.beak, g: G.cone(), m: mat4(0, by + size * 0.36, size * 0.78, size * 0.09, size * 0.24, size * 0.09, Math.PI / 2, 0, 0) });
    parts.push({ c: 0x2b2620, g: S(), m: mat4(-size * 0.11, by + size * 0.44, size * 0.62, size * 0.045, size * 0.045, size * 0.045) });
    parts.push({ c: 0x2b2620, g: S(), m: mat4(size * 0.11, by + size * 0.44, size * 0.62, size * 0.045, size * 0.045, size * 0.045) });
  }
  if (o.tail === 'long') {
    parts.push({ c: coat, g: S(), m: mat4(0, by + size * 0.05, -size * 0.7, size * 0.2, size * 0.1, size * 0.42) });
  }
  if (o.tail === 'spots' && o.spotC !== undefined) {
    for (let i = 0; i < 5; i++) {
      const a = (i / 4 - 0.5) * 1.6;
      parts.push({ c: o.spotC, g: L(), m: mat4(Math.sin(a) * size * 0.5, by + size * (0.3 + 0.35 * Math.cos(a * 0.7)), -size * 0.75, size * 0.07, size * 0.07, size * 0.05) });
    }
  }
  const body = merged(`wb${coat}${o.belly ?? coat}${headC}${size}${o.tail ?? 'n'}${detail ? 'd' : 'f'}${o.spotC ?? 0}${o.beak ?? -1}`, parts);
  g.add(body);

  let head: THREE.Group | undefined;
  if (detail) {
    head = new THREE.Group();
    head.position.set(0, by + size * 0.28, size * 0.42);
    const hm = merged(`wh${headC}${size}${o.crest ? 1 : 0}${o.beak ?? -1}`, [
      { c: headC, g: S(), m: mat4(0, size * 0.12, size * 0.08, size * 0.26, size * 0.26, size * 0.26) },
      ...(o.beak !== undefined ? [{ c: o.beak, g: G.cone(), m: mat4(0, size * 0.1, size * 0.36, size * 0.09, size * 0.24, size * 0.09, Math.PI / 2, 0, 0) }] : []),
      ...(o.crest ? [{ c: headC, g: G.cone(), m: mat4(0, size * 0.42, size * 0.02, size * 0.1, size * 0.22, size * 0.1) }] : []),
      { c: 0x2b2620, g: S(), m: mat4(-size * 0.11, size * 0.18, size * 0.26, size * 0.045, size * 0.045, size * 0.045) },
      { c: 0x2b2620, g: S(), m: mat4(size * 0.11, size * 0.18, size * 0.26, size * 0.045, size * 0.045, size * 0.045) },
    ]);
    head.add(hm);
    g.add(head);
    if (o.neck) { // neck drops from the head pivot so nodding dips the head
      const nm = M(G.limb(), coat, size * 0.18, o.neck, size * 0.18, 0, size * 0.05, -size * 0.08);
      nm.rotation.x = 0.15;
      head.add(nm);
    }
  }
  const wings: THREE.Mesh[] = [];
  if (o.wings !== false) {
    const wm = clay(o.wingC ?? coat);
    for (const side of [1, -1] as const) {
      const w = new THREE.Mesh(G.wing(), wm);
      w.scale.set(size * 0.85 * side, size * 0.85, size * 0.85);
      w.position.set(side * size * 0.25, by + size * 0.18, 0);
      g.add(w);
      wings.push(w);
    }
  }
  return { g, wings, head, size };
}

function flapTick(b: Bird, ph: number, power: number): void {
  const a = Math.sin(ph) * power;
  b.wings[0].rotation.z = 0.15 + a;
  b.wings[1].rotation.z = -0.15 - a;
}

/** A few flying birds circling the same thermal. path fly. */
function flight(mk: () => Bird, n: number, r: number, h: number, dur = 11, sfx?: Built['sfx']): Built {
  const g = new THREE.Group();
  const bs = Array.from({ length: n }, () => mk());
  bs.forEach((b) => g.add(b.g));
  let ph = rnd(0, 6);
  return {
    g, path: 'fly', dur, sfx,
    tick(_t: number, dt: number) {
      ph += dt * 9;
      bs.forEach((b, i) => {
        const a = (ph * 0.22 + (i / n) * TAU) % TAU;
        b.g.position.set(Math.cos(a) * r, h + Math.sin(ph * 0.4 + i * 2) * 0.8, Math.sin(a) * r * 0.7);
        b.g.rotation.y = -a;
        flapTick(b, ph + i * 1.7, 0.75);
      });
    },
  };
}

/** Fish leaping from the pond in turns. */
function leapers(color: number, n: number, R: number): Built {
  const g = new THREE.Group();
  g.add(pond(R + 1));
  interface F { m: THREE.Group; off: number }
  const fs: F[] = [];
  for (let i = 0; i < n; i++) {
    const m = new THREE.Group();
    const body = M(S(), color, 0.42, 0.38, 0.8);
    body.position.y = 0.3;
    const tail = M(L(), color, 0.15, 0.32, 0.12, 0, 0.3, -0.85);
    m.add(body, tail);
    m.position.set(rnd(-R / 2, R / 2), 0, rnd(-R / 2, R / 2));
    g.add(m);
    fs.push({ m, off: (i / n) * 2.4 });
  }
  return {
    g, path: 'still', dur: 10,
    tick(t: number, _dt: number) {
      fs.forEach((f) => {
        const k = ((t * 0.45 + f.off) % 2.4) / 2.4; // one leap per cycle
        const y = Math.sin(k * Math.PI) * 2.6;
        f.m.position.y = y;
        f.m.rotation.x = k < 0.5 ? -0.7 : 0.7;
        f.m.rotation.y += _dt * 0.4;
      });
    },
  };
}

export const WING: Record<string, () => Built> = {
  parrots: () => flight(() => bird({ coat: 0x2fa05a, headC: 0xd63e2f, beak: 0x3a3430, size: 1.15, tail: 'long', detail: false }), 4, 7, 9, 12, 'whoosh'),
  macaws: () => flight(() => bird({ coat: 0xd63e2f, belly: 0xf2b134, headC: 0x2fa05a, beak: 0x3a3430, size: 1.35, tail: 'long', detail: false }), 3, 8, 10, 13, 'whoosh'),
  eagle: () => {
    const b = flight(() => bird({ coat: 0x6b5138, belly: 0xc9a06a, headC: 0xf3ead8, beak: 0xf2b134, size: 1.9, tail: 'long', detail: false }), 2, 9, 13, 14, 'whoosh');
    return b;
  },
  falcon: () => {
    const g = new THREE.Group();
    const b = bird({ coat: 0x6e7a80, belly: 0xf3ead8, beak: 0xf2b134, size: 0.8, detail: false });
    g.add(b.g);
    let ph = 0;
    return {
      g, path: 'still', dur: 8, sfx: 'whoosh',
      tick(_t: number, dt: number) {
        ph += dt;
        const k = (ph % 4) / 4;
        const x = (k - 0.5) * 26;
        b.g.position.set(x, 11 - Math.sin(k * Math.PI) * 7.5, -4);
        b.g.rotation.y = Math.PI / 2;
        b.g.rotation.z = k < 0.5 ? -0.5 : 0.5;
        flapTick(b, ph * (k > 0.35 && k < 0.65 ? 4 : 22), k > 0.35 && k < 0.65 ? 0.25 : 0.8);
      },
    };
  },
  peacock: () => {
    const g = new THREE.Group();
    const b = bird({ coat: 0x2a6fd6, headC: 0x2a6fd6, beak: 0x3a3430, size: 1.35, crest: true, detail: true, wings: false });
    const fan = merged('peafan2', [
      { c: 0x2f8d6a, g: S(), m: mat4(0, 1.9, -0.7, 1.5, 1.5, 0.22) },
      { c: 0x2a6fd6, g: L(), m: mat4(-0.72, 2.2, -0.55, 0.21, 0.21, 0.12) },
      { c: 0x2a6fd6, g: L(), m: mat4(0, 2.65, -0.55, 0.21, 0.21, 0.12) },
      { c: 0x2a6fd6, g: L(), m: mat4(0.72, 2.2, -0.55, 0.21, 0.21, 0.12) },
      { c: 0x35c08a, g: L(), m: mat4(-1.05, 1.8, -0.55, 0.18, 0.18, 0.12) },
      { c: 0x35c08a, g: L(), m: mat4(1.05, 1.8, -0.55, 0.18, 0.18, 0.12) },
      { c: 0xf2b134, g: L(), m: mat4(-0.36, 1.7, -0.55, 0.16, 0.16, 0.12) },
      { c: 0xf2b134, g: L(), m: mat4(0.36, 1.7, -0.55, 0.16, 0.16, 0.12) },
    ]);
    const legs: THREE.Mesh[] = [];
    for (const sx of [-0.18, 0.18]) {
      const l = M(G.limb(), 0x8a6a55, 0.28, 0.5, 0.28, sx, 0.55, 0.1);
      g.add(l);
      legs.push(l);
    }
    g.add(b.g, fan);
    b.g.rotation.y = Math.PI; // fan faces the player side
    fan.position.z = -0.2;
    let ph = rnd(0, 6);
    return {
      g, path: 'still', dur: 13, sfx: 'join',
      tick(t: number, dt: number) {
        ph += dt * 5;
        legs[0].rotation.x = Math.sin(ph) * 0.5;
        legs[1].rotation.x = Math.sin(ph + Math.PI) * 0.5;
        // highlight: the fan opens over the first 3 s, then shimmers as he struts
        const open = Math.min(1, t / 3), k = open * open * (3 - 2 * open);
        fan.scale.set(Math.max(0.12, k), 1 + Math.sin(ph * 1.3) * 0.03, 1);
        fan.rotation.y = Math.sin(ph * 0.35) * 0.3 + Math.sin(t * 0.6) * 0.18;
        b.g.rotation.y = Math.PI + Math.sin(t * 0.6) * 0.12;
        if (b.head) b.head.rotation.y = Math.sin(ph * 0.5) * 0.5;
      },
    };
  },
  toucan: () => {
    const g = new THREE.Group();
    const branch = M(G.cyl(), 0x6e4c34, 0.18, 3.4, 0.18, 0, 1.7, 0);
    branch.rotation.z = Math.PI / 2;
    const leaves = merged('toucanleaf', [
      { c: 0x2f7d32, g: L(), m: mat4(1.9, 2.5, 0, 0.75, 0.5, 0.6) },
      { c: 0x3d7a57, g: L(), m: mat4(-1.9, 2.3, 0.2, 0.7, 0.48, 0.55) },
    ]);
    const b = bird({ coat: 0x3a3430, belly: 0xf3ead8, headC: 0x3a3430, beak: 0xf2a33a, size: 1.3, tail: 'long', detail: true });
    g.add(branch, leaves, b.g);
    b.g.position.set(-0.8, 1.72, 0);
    b.wings.forEach((w) => { w.scale.multiplyScalar(0.45); });
    let ph = rnd(0, 6);
    return {
      g, path: 'still', dur: 11,
      tick(_t: number, dt: number) {
        ph += dt * 2;
        if (b.head) b.head.rotation.y = Math.sin(ph * 0.6) * 0.9;
        // hop along the branch, tail bobbing
        b.g.position.x = -1.2 + (Math.sin(ph * 0.45) * 0.5 + 0.5) * 2.4;
        b.g.position.y = 1.72 + Math.abs(Math.sin(ph * 1.4)) * 0.18;
        b.wings[0].rotation.z = 0.1 + Math.sin(ph * 3) * 0.06;
        b.wings[1].rotation.z = -0.1 - Math.sin(ph * 3) * 0.06;
      },
    };
  },
  flamingos: () => {
    const g = new THREE.Group();
    g.add(pond(4.2, 0, 0, 0x7fe3dc));
    const mk = (x: number, z: number, s: number): Bird & { legs: THREE.Mesh[] } => {
      const b = bird({ coat: 0xf2808e, headC: 0xf2808e, beak: 0x3a3430, size: 1.35 * s, neck: 1.1, detail: true, wings: false }) as Bird & { legs: THREE.Mesh[] };
      const legs: THREE.Mesh[] = [];
      for (const sx of [-0.14, 0.14]) {
        const l = M(G.limb(), 0xd63e5a, 0.16, 1.2, 0.16, sx, 0.9, 0);
        b.g.add(l);
        legs.push(l);
      }
      b.legs = legs;
      b.g.position.set(x, 0.1, z);
      b.g.rotation.y = rnd(0, TAU);
      g.add(b.g);
      return b;
    };
    const bs = [mk(-1.4, 0.5, 1), mk(1.3, -0.7, 1), mk(0.1, 0.9, 0.55)];
    let ph = rnd(0, 6);
    return {
      g, path: 'still', dur: 13, sfx: 'join',
      tick(_t: number, dt: number) {
        ph += dt * 2.4;
        bs.forEach((b, i) => {
          const p = ph + i * 2.1;
          b.legs[0].rotation.x = Math.max(0, Math.sin(p)) * 0.5;
          b.legs[1].rotation.x = Math.max(0, Math.sin(p + Math.PI)) * 0.5;
          if (b.head) b.head.rotation.x = 0.15 + Math.max(0, Math.sin(p * 0.5)) * 0.7; // dip to drink
        });
      },
    };
  },
  storks: () => {
    const g = new THREE.Group();
    const bs: Array<Bird & { legs: THREE.Mesh[] }> = [];
    for (let i = 0; i < 3; i++) {
      const young = i === 2;
      const b = bird({ coat: 0xf3ead8, headC: 0xf3ead8, beak: 0xd63e2f, size: young ? 0.8 : 1.5, neck: 1.2, tail: 'long', detail: true, wings: false }) as Bird & { legs: THREE.Mesh[] };
      const legs: THREE.Mesh[] = [];
      for (const sx of [-0.16, 0.16]) {
        const l = M(G.limb(), 0xd63e2f, 0.15, young ? 0.8 : 1.3, 0.15, sx, young ? 0.65 : 1, 0);
        b.g.add(l);
        legs.push(l);
      }
      b.legs = legs;
      b.g.position.set(young ? 1.2 : -0.8 * i, 0, -i * 2.6);
      g.add(b.g);
      bs.push(b);
    }
    let ph = rnd(0, 6);
    return {
      g, path: 'walk', dur: 12,
      tick(_t: number, dt: number) {
        ph += dt * 4.4;
        bs.forEach((b, i) => {
          const p = ph + i * 1.4;
          b.legs[0].rotation.x = Math.sin(p) * 0.55;
          b.legs[1].rotation.x = Math.sin(p + Math.PI) * 0.55;
          if (b.head) b.head.rotation.x = Math.sin(p * 0.5) * 0.1;
        });
      },
    };
  },
  emus: () => {
    const g = new THREE.Group();
    const bs: Array<Bird & { legs: THREE.Mesh[] }> = [];
    for (let i = 0; i < 3; i++) {
      const young = i === 2;
      const b = bird({ coat: young ? 0x8a7460 : 0x6e5a46, headC: 0x3a3430, beak: 0x3a3430, size: young ? 0.85 : 1.6, neck: 1.1, tail: 'none', detail: true, wings: false }) as Bird & { legs: THREE.Mesh[] };
      const legs: THREE.Mesh[] = [];
      for (const sx of [-0.16, 0.16]) {
        const l = M(G.limb(), 0x4a3b30, 0.2, young ? 0.85 : 1.6, 0.2, sx, young ? 0.65 : 1.2, 0);
        b.g.add(l);
        legs.push(l);
      }
      b.legs = legs;
      b.g.position.set(young ? 1 : 0, 0, -i * 2.8);
      g.add(b.g);
      bs.push(b);
    }
    let ph = rnd(0, 6);
    return {
      g, path: 'walk', dur: 9,
      tick(_t: number, dt: number) {
        ph += dt * 8;
        bs.forEach((b, i) => {
          const p = ph + i * 1.1;
          b.legs[0].rotation.x = Math.sin(p) * 0.7;
          b.legs[1].rotation.x = Math.sin(p + Math.PI) * 0.7;
          b.g.position.y = Math.abs(Math.sin(p)) * 0.12;
        });
      },
    };
  },
  swans: () => {
    const g = new THREE.Group();
    g.add(pond(4, 0, 0, 0x2fc6d6));
    const bs: Bird[] = [];
    for (let i = 0; i < 3; i++) {
      const young = i === 2;
      const b = bird({ coat: young ? 0xd8d8d0 : 0xf7f7f2, headC: young ? 0xd8d8d0 : 0xf7f7f2, beak: 0xd97b2b, size: young ? 0.7 : 1.4, neck: 0.9, detail: true, wings: false });
      void b.wings;
      b.g.position.set(i === 0 ? -1.6 : i === 1 ? 1.6 : 0, 0.1, i === 2 ? 1 : i ? -1 : 1);
      g.add(b.g);
      bs.push(b);
    }
    let ph = rnd(0, 6);
    return {
      g, path: 'still', dur: 12,
      tick(_t: number, dt: number) {
        ph += dt * 0.9;
        bs.forEach((b, i) => {
          const a = ph * 0.35 + i * Math.PI;
          b.g.position.x += Math.cos(a) * dt * 0.5;
          b.g.position.z += Math.sin(a) * dt * 0.5;
          b.g.rotation.y = -a + Math.PI / 2;
          if (b.head) b.head.rotation.x = 0.2 + Math.max(0, Math.sin(ph + i * 2)) * 0.6;
        });
      },
    };
  },
  cormorant_boat: () => {
    const g = new THREE.Group();
    g.add(pond(4.2));
    const hull = merged('sampan', [
      { c: 0x8b5a34, g: G.box(), m: mat4(0, 0.35, 0, 1.4, 0.5, 3.2) },
      { c: 0x6e4c2a, g: G.box(), m: mat4(0, 0.62, 0, 1.6, 0.14, 3.4) },
    ]);
    hull.position.set(-1.5, 0, 1);
    hull.rotation.y = 0.5;
    g.add(hull);
    const bs = [bird({ coat: 0x3d444b, belly: 0xd8d5c8, beak: 0xf2b134, size: 1, tail: 'long', detail: false }), bird({ coat: 0x3d444b, belly: 0xd8d5c8, beak: 0xf2b134, size: 1, tail: 'long', detail: false })];
    bs.forEach((b) => g.add(b.g));
    let ph = rnd(0, 6);
    return {
      g, path: 'still', dur: 12, sfx: 'whoosh',
      tick(_t: number, dt: number) {
        ph += dt * 1.6;
        hull.position.y = Math.sin(ph * 0.8) * 0.08;
        hull.rotation.z = Math.sin(ph * 0.8) * 0.03;
        bs.forEach((b, i) => {
          const k = ((ph * 0.32 + i * 0.5) % 1);
          const a = k * Math.PI;
          b.g.position.set(1.5 + i * 1.2 + Math.cos(a) * 1.4, Math.sin(a) * 2.4 + 0.4, -1 - i * 0.5);
          b.g.rotation.y = Math.PI / 2 + (k > 0.5 ? 0.9 : -0.9);
          flapTick(b, ph * 6 + i * 2, 0.8);
        });
      },
    };
  },
  whale_breach: () => {
    const g = new THREE.Group();
    g.add(pond(6));
    const whale = new THREE.Group();
    const body = M(S(), 0x3a5a8c, 1.4, 1.3, 2.6, 0, 0, 0);
    const belly = M(S(), 0xf3ead8, 1.1, 0.9, 2, 0, -0.55, 0.2);
    const fluke = merged('fluke', [
      { c: 0x3a5a8c, g: L(), m: mat4(-0.55, 0, -2.9, 0.7, 0.18, 0.5) },
      { c: 0x3a5a8c, g: L(), m: mat4(0.55, 0, -2.9, 0.7, 0.18, 0.5) },
    ]);
    const finL = M(L(), 0x3a5a8c, 0.9, 0.18, 0.4, -1.3, -0.3, 0.6);
    const finR = M(L(), 0x3a5a8c, 0.9, 0.18, 0.4, 1.3, -0.3, 0.6);
    whale.add(body, belly, fluke, finL, finR);
    const spout: Puff = puff(26, 0xf4fbff, 0.5, 0.85);
    g.add(whale, spout.pts);
    const ring = M(G.ring(), C.foam, 1, 1, 1, 0, 0.1, 0);
    ring.rotation.x = -Math.PI / 2;
    g.add(ring);
    return {
      g, path: 'still', dur: 11, sfx: 'whoosh',
      dispose: () => spout.dispose(),
      tick(t: number, _dt: number) {
        const k = (t % 5.5) / 5.5;
        const y = -1.5 + Math.sin(k * Math.PI) * 5.2;
        whale.position.y = y;
        whale.rotation.x = k < 0.5 ? -0.55 : 0.45;
        fluke.rotation.x = Math.sin(t * 6) * 0.3;
        const rs = 1 + (1 - Math.max(0, (y + 1.5) / 5.2)) * 3;
        ring.scale.set(rs, rs, 1);
        const p = spout.pos;
        for (let i = 0; i < spout.n; i++) {
          const a = rnd(0, TAU), r = rnd(0, 1);
          p[i * 3] = Math.cos(a) * r * (0.5 + t % 1);
          p[i * 3 + 1] = 4.5 + rnd(0, 2.5) - (t % 1) * 1.5;
          p[i * 3 + 2] = Math.sin(a) * r * (0.5 + t % 1);
        }
        spout.pts.geometry.attributes.position.needsUpdate = true;
      },
    };
  },
  dolphins: () => leapers(0x5a7a9c, 3, 4),
  fish_jump: () => leapers(0xf2a33a, 3, 3),
  sea_turtle: () => {
    const g = new THREE.Group();
    g.add(pond(3.6));
    const shell = M(S(), 0x3d7a57, 0.85, 0.4, 1, 0, 0.3, 0);
    const head = M(S(), 0x5a8a5a, 0.28, 0.24, 0.3, 0, 0.35, 1.05);
    const fl = M(L(), 0x5a8a5a, 0.5, 0.1, 0.3, -0.9, 0.15, 0.4);
    const fr = M(L(), 0x5a8a5a, 0.5, 0.1, 0.3, 0.9, 0.15, 0.4);
    const turtle = new THREE.Group();
    turtle.add(shell, head, fl, fr);
    g.add(turtle);
    let ph = rnd(0, 6);
    return {
      g, path: 'still', dur: 12,
      tick(_t: number, dt: number) {
        ph += dt * 0.7;
        turtle.position.set(Math.cos(ph) * 1.6, 0.1 + Math.sin(ph * 2) * 0.05, Math.sin(ph) * 1.6);
        turtle.rotation.y = -ph - Math.PI / 2 + Math.PI;
        fl.rotation.y = Math.sin(ph * 6) * 0.4;
        fr.rotation.y = -Math.sin(ph * 6) * 0.4;
        head.position.y = 0.35 + Math.sin(ph * 3) * 0.05;
      },
    };
  },
};
