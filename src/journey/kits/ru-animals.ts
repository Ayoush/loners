// Lovely rounded clay animals for the Russia kit. Each one is a single
// merged static mesh plus a few articulated limbs, all from shared caches.
import * as THREE from 'three';
import { B, BALL, Batch, CONE, CYL, M4, SPH, batchMaterial, clayC } from './ru-helpers.ts';

export interface Critter {
  root: THREE.Group;
  update(t: number, dt: number, speed?: number): void;
}

function staticMesh(b: B, bat: Batch): THREE.Mesh {
  const me = new THREE.Mesh(bat.build(), batchMaterial());
  me.castShadow = true;
  b.ctx.root.add(me);
  b.dis.push(me.geometry);
  return me;
}

function limb(b: B, color: string, r: number, len: number): THREE.Mesh {
  const me = new THREE.Mesh(CYL(7), clayC(color));
  me.scale.set(r, len, r);
  me.castShadow = true;
  b.ctx.root.add(me);
  return me;
}

/** Grey Baikal seal: 1 merged body + tail flippers. Bobs and shuffles. */
export function makeSeal(b: B, x: number, z: number, ry: number, s = 1): Critter {
  const y = b.ctx.heightAt(x, z);
  const root = new THREE.Group();
  root.position.set(x, y, z);
  root.rotation.y = ry;
  b.ctx.root.add(root);
  const bat = new Batch();
  bat.add(SPH(), '#9aa4a8', M4(0, 0.45, 0, 0, 1).multiply(new THREE.Matrix4().makeScale(0.42 * s, 0.4 * s, 0.85 * s)));
  bat.add(SPH(), '#aeb8bc', M4(0, 0.62, 0.55 * s, 0, 1).multiply(new THREE.Matrix4().makeScale(0.3 * s, 0.28 * s, 0.34 * s)));
  bat.add(SPH(), '#2c3438', M4(-0.12 * s, 0.72, 0.78 * s, 0, 0.045 * s));
  bat.add(SPH(), '#2c3438', M4(0.12 * s, 0.72, 0.78 * s, 0, 0.045 * s));
  bat.add(SPH(), '#3a4448', M4(0, 0.6, 0.86 * s, 0, 0.07 * s, 0.05 * s));
  for (let i = 0; i < 6; i++) {
    bat.add(BALL(), '#6e7a7e', M4((i % 3 - 1) * 0.22 * s, (0.35 + Math.floor(i / 3) * 0.2) * s, (i % 2 ? -0.3 : 0.1) * s, 0, 0.06 * s));
  }
  const body = new THREE.Mesh(bat.build(), batchMaterial());
  body.castShadow = true;
  root.add(body);
  b.dis.push(body.geometry);
  const tail = new THREE.Mesh(CONE(6), clayC('#8a9498'));
  tail.scale.set(0.22 * s, 0.3 * s, 0.1 * s);
  tail.position.set(0, 0.25 * s, -0.85 * s);
  tail.rotation.x = -Math.PI / 2 + 0.3;
  root.add(tail);
  const flip = new THREE.Mesh(BALL(), clayC('#8a9498'));
  flip.scale.set(0.1 * s, 0.06 * s, 0.28 * s);
  flip.position.set(0.3 * s, 0.12 * s, 0.3 * s);
  root.add(flip);
  const flip2 = flip.clone();
  flip2.position.x = -0.3 * s;
  root.add(flip2);
  return {
    root,
    update: (t) => {
      const w = t * 2.2 + x;
      root.position.y = y + Math.max(0, Math.sin(w)) * 0.12 * s;
      root.rotation.z = Math.sin(w * 0.5) * 0.08;
      tail.rotation.y = Math.sin(w * 1.7) * 0.5;
      flip.position.y = 0.12 * s + Math.max(0, Math.sin(w + 1)) * 0.08;
      flip2.position.y = 0.12 * s + Math.max(0, Math.sin(w + 2)) * 0.08;
    },
  };
}

export interface QuadOpts {
  body: string; belly: string; dark: string; nose: string;
  len: number; ht: number; wid: number;
  stripes?: boolean; mane?: string;
}

/** Generic cute quadruped: merged torso+head, 4 swinging legs, tail swish. */
export function makeQuad(b: B, o: QuadOpts, x: number, z: number, ry: number, s = 1): Critter {
  const y = b.ctx.heightAt(x, z);
  const root = new THREE.Group();
  root.position.set(x, y, z);
  root.rotation.y = ry;
  b.ctx.root.add(root);
  const L = o.len * s, H = o.ht * s, W = o.wid * s;
  const bat = new Batch();
  bat.add(SPH(), o.body, M4(0, H, 0, 0, 1).multiply(new THREE.Matrix4().makeScale(W, H * 0.62, L)));
  bat.add(SPH(), o.belly, M4(0, H * 0.72, L * 0.1, 0, 1).multiply(new THREE.Matrix4().makeScale(W * 0.8, H * 0.4, L * 0.8)));
  bat.add(SPH(), o.body, M4(0, H * 1.35, L * 0.95, 0, 1).multiply(new THREE.Matrix4().makeScale(W * 0.62, H * 0.5, W * 0.6)));
  bat.add(SPH(), o.dark, M4(0, H * 1.28, L * 0.95 + W * 0.55, 0, W * 0.16, H * 0.12));
  bat.add(SPH(), '#ffffff', M4(-W * 0.2, H * 1.5, L * 0.95 + W * 0.42, 0, W * 0.13));
  bat.add(SPH(), '#ffffff', M4(W * 0.2, H * 1.5, L * 0.95 + W * 0.42, 0, W * 0.13));
  bat.add(SPH(), '#2c2620', M4(-W * 0.2, H * 1.52, L * 0.95 + W * 0.5, 0, W * 0.06));
  bat.add(SPH(), '#2c2620', M4(W * 0.2, H * 1.52, L * 0.95 + W * 0.5, 0, W * 0.06));
  bat.add(SPH(), o.body, M4(-W * 0.4, H * 1.75, L * 0.8, 0, W * 0.2));
  bat.add(SPH(), o.body, M4(W * 0.4, H * 1.75, L * 0.8, 0, W * 0.2));
  bat.add(SPH(), o.dark, M4(0, H * 0.85, -L * 0.95, 0, W * 0.22));
  if (o.stripes) {
    for (let i = 0; i < 4; i++) {
      bat.add(BALL(), o.dark, M4(0, H * (1.05 + i * 0.14), -L * (0.55 - i * 0.3), 0, 1)
        .multiply(new THREE.Matrix4().makeScale(W * 1.06, H * 0.13, L * 0.17)));
    }
  }
  if (o.mane) {
    for (let i = 0; i < 4; i++) {
      bat.add(BALL(), o.mane, M4(0, H * (1.7 - i * 0.22), L * 0.95 - W * 0.5 - i * 0.06 * s, 0, W * 0.3));
    }
  }
  const body = new THREE.Mesh(bat.build(), batchMaterial());
  body.castShadow = true;
  root.add(body);
  b.dis.push(body.geometry);
  const legs: THREE.Mesh[] = [];
  const lx = W * 0.55, lz = L * 0.55;
  for (const [sx, sz] of [[-1, 1], [1, 1], [-1, -1], [1, -1]] as const) {
    const leg = new THREE.Mesh(CYL(7), clayC(o.dark));
    leg.scale.set(W * 0.22, H * 0.75, W * 0.22);
    leg.position.set(sx * lx, H * 0.38, sz * lz);
    leg.castShadow = true;
    root.add(leg);
    legs.push(leg);
  }
  let phase = x + z;
  return {
    root,
    update: (t, dt, speed = 0) => {
      void dt;
      phase += dt * (2 + speed * 3);
      const a = Math.sin(phase) * (0.25 + speed * 0.35);
      legs[0]!.rotation.x = a; legs[3]!.rotation.x = a;
      legs[1]!.rotation.x = -a; legs[2]!.rotation.x = -a;
      root.position.y = y + Math.abs(Math.sin(phase)) * 0.05 * (1 + speed);
    },
  };
}

export function makeBear(b: B, x: number, z: number, ry: number, s = 1): Critter {
  return makeQuad(b, {
    body: '#7a5c42', belly: '#c8a878', dark: '#4a3826', nose: '#2c2620',
    len: 0.75, ht: 0.85, wid: 0.42,
  }, x, z, ry, s);
}

export function makeTiger(b: B, x: number, z: number, ry: number, s = 1): Critter {
  return makeQuad(b, {
    body: '#dd8a3a', belly: '#f7ead0', dark: '#3a2c20', nose: '#2c2620',
    len: 0.72, ht: 0.7, wid: 0.34, stripes: true,
  }, x, z, ry, s);
}

export function makeHorse(b: B, x: number, z: number, ry: number, s = 1): Critter {
  return makeQuad(b, {
    body: '#8a5a34', belly: '#caa06a', dark: '#3a2a1a', nose: '#2c2620',
    len: 0.7, ht: 1.0, wid: 0.34, mane: '#3a2a1a',
  }, x, z, ry, s);
}

/** Plump hare: one merged body, long flopping ears, whole-body hop. */
export function makeHare(b: B, x: number, z: number, s = 1, white = false): Critter {
  const y = b.ctx.heightAt(x, z);
  const coat = white ? '#eef0ea' : '#a8845c';
  const root = new THREE.Group();
  root.position.set(x, y, z);
  root.rotation.y = b.ctx.rng() * 6.28;
  b.ctx.root.add(root);
  const bat = new Batch();
  bat.add(SPH(), coat, M4(0, 0.3 * s, 0, 0, 1).multiply(new THREE.Matrix4().makeScale(0.26 * s, 0.28 * s, 0.34 * s)));
  bat.add(SPH(), coat, M4(0, 0.55 * s, 0.22 * s, 0, 0.2 * s));
  bat.add(SPH(), '#2c2620', M4(-0.07 * s, 0.6 * s, 0.38 * s, 0, 0.035 * s));
  bat.add(SPH(), '#2c2620', M4(0.07 * s, 0.6 * s, 0.38 * s, 0, 0.035 * s));
  bat.add(SPH(), '#e8a0a8', M4(0, 0.5 * s, 0.4 * s, 0, 0.04 * s, 0.03 * s));
  const body = new THREE.Mesh(bat.build(), batchMaterial());
  body.castShadow = true;
  root.add(body);
  b.dis.push(body.geometry);
  const ears: THREE.Mesh[] = [];
  for (const sx of [-1, 1]) {
    const ear = new THREE.Mesh(BALL(), clayC(coat));
    ear.scale.set(0.06 * s, 0.2 * s, 0.05 * s);
    ear.position.set(sx * 0.09 * s, 0.85 * s, 0.16 * s);
    root.add(ear);
    ears.push(ear);
  }
  const puff = new THREE.Mesh(BALL(), clayC('#fbf4e4'));
  puff.scale.setScalar(0.08 * s);
  puff.position.set(0, 0.3 * s, -0.32 * s);
  root.add(puff);
  return {
    root,
    update: (t) => {
      const w = t * 3 + x * 2;
      root.position.y = y + Math.max(0, Math.sin(w)) * 0.28 * s;
      root.rotation.y += 0.002;
      ears[0]!.rotation.x = -Math.max(0, Math.sin(w)) * 0.6;
      ears[1]!.rotation.x = -Math.max(0, Math.sin(w + 0.4)) * 0.6;
    },
  };
}

/** Round Hermitage cat: merged loaf + bottle-brush tail. Washes, naps, pounces. */
export function makeCat(b: B, x: number, z: number, coat = '#c8c8c0', s = 1): Critter {
  const y = b.ctx.heightAt(x, z);
  const root = new THREE.Group();
  root.position.set(x, y, z);
  root.rotation.y = b.ctx.rng() * 6.28;
  b.ctx.root.add(root);
  const bat = new Batch();
  bat.add(SPH(), coat, M4(0, 0.26 * s, 0, 0, 1).multiply(new THREE.Matrix4().makeScale(0.26 * s, 0.24 * s, 0.34 * s)));
  bat.add(SPH(), coat, M4(0, 0.48 * s, 0.26 * s, 0, 0.2 * s));
  bat.add(SPH(), coat, M4(-0.12 * s, 0.64 * s, 0.24 * s, 0, 1).multiply(new THREE.Matrix4().makeScale(0.07 * s, 0.1 * s, 0.05 * s)));
  bat.add(SPH(), coat, M4(0.12 * s, 0.64 * s, 0.24 * s, 0, 1).multiply(new THREE.Matrix4().makeScale(0.07 * s, 0.1 * s, 0.05 * s)));
  bat.add(SPH(), '#2c3438', M4(-0.07 * s, 0.52 * s, 0.42 * s, 0, 0.03 * s));
  bat.add(SPH(), '#2c3438', M4(0.07 * s, 0.52 * s, 0.42 * s, 0, 0.03 * s));
  bat.add(SPH(), '#e8a0a8', M4(0, 0.44 * s, 0.43 * s, 0, 0.03 * s, 0.025 * s));
  const body = new THREE.Mesh(bat.build(), batchMaterial());
  body.castShadow = true;
  root.add(body);
  b.dis.push(body.geometry);
  const tail = new THREE.Mesh(CYL(6), clayC(coat));
  tail.scale.set(0.06 * s, 0.4 * s, 0.06 * s);
  tail.position.set(0, 0.35 * s, -0.36 * s);
  tail.rotation.x = 0.7;
  root.add(tail);
  return {
    root,
    update: (t) => {
      tail.rotation.z = Math.sin(t * 2.4 + x) * 0.5;
      root.position.y = y + Math.sin(t * 1.2 + z) * 0.015;
      root.rotation.y += Math.sin(t * 0.3 + x) * 0.0012;
    },
  };
}

/** Songbird: merged round body, two flapping wings. */
export function makeBird(b: B, color: string, x: number, yy: number, z: number, s = 1): Critter {
  const root = new THREE.Group();
  root.position.set(x, yy, z);
  b.ctx.root.add(root);
  const bat = new Batch();
  bat.add(SPH(), color, M4(0, 0, 0, 0, 1).multiply(new THREE.Matrix4().makeScale(0.14 * s, 0.13 * s, 0.2 * s)));
  bat.add(SPH(), color, M4(0, 0.12 * s, 0.12 * s, 0, 0.1 * s));
  bat.add(SPH(), '#2c2620', M4(-0.04 * s, 0.14 * s, 0.2 * s, 0, 0.025 * s));
  bat.add(SPH(), '#2c2620', M4(0.04 * s, 0.14 * s, 0.2 * s, 0, 0.025 * s));
  bat.add(CONE(5), '#e08a2e', M4(0, 0.1 * s, 0.24 * s, Math.PI / 2, 0.035 * s, 0.08 * s));
  const body = new THREE.Mesh(bat.build(), batchMaterial());
  root.add(body);
  b.dis.push(body.geometry);
  const wings: THREE.Mesh[] = [];
  for (const sx of [-1, 1]) {
    const w = new THREE.Mesh(BALL(), clayC(color));
    w.scale.set(0.2 * s, 0.03 * s, 0.1 * s);
    w.position.set(sx * 0.2 * s, 0.05 * s, 0);
    root.add(w);
    wings.push(w);
  }
  const cx = x, cy = yy, cz = z;
  const r = 2 + (x % 3);
  return {
    root,
    update: (t) => {
      const w = t * 0.7 + x;
      root.position.set(cx + Math.cos(w) * r, cy + Math.sin(t * 1.3) * 0.5, cz + Math.sin(w) * r);
      root.rotation.y = -w;
      const f = Math.sin(t * 14 + x) * 0.7;
      wings[0]!.rotation.z = 0.3 + f;
      wings[1]!.rotation.z = -0.3 - f;
    },
  };
}

/** Red squirrel: merged body, big curling tail. Darts between perches. */
export function makeSquirrel(b: B, x: number, z: number, s = 1): Critter {
  const y = b.ctx.heightAt(x, z);
  const root = new THREE.Group();
  root.position.set(x, y, z);
  b.ctx.root.add(root);
  const bat = new Batch();
  bat.add(SPH(), '#b8642e', M4(0, 0.2 * s, 0, 0, 1).multiply(new THREE.Matrix4().makeScale(0.14 * s, 0.16 * s, 0.2 * s)));
  bat.add(SPH(), '#e8c898', M4(0, 0.32 * s, 0.12 * s, 0, 0.11 * s));
  bat.add(SPH(), '#2c2620', M4(-0.05 * s, 0.37 * s, 0.2 * s, 0, 0.025 * s));
  bat.add(SPH(), '#2c2620', M4(0.05 * s, 0.37 * s, 0.2 * s, 0, 0.025 * s));
  const body = new THREE.Mesh(bat.build(), batchMaterial());
  body.castShadow = true;
  root.add(body);
  b.dis.push(body.geometry);
  const tail = new THREE.Mesh(BALL(), clayC('#a8542a'));
  tail.scale.set(0.1 * s, 0.22 * s, 0.12 * s);
  tail.position.set(0, 0.35 * s, -0.2 * s);
  tail.rotation.x = -0.5;
  root.add(tail);
  const x0 = x;
  return {
    root,
    update: (t) => {
      const w = t * 0.5 + x0;
      root.position.x = x0 + Math.sin(w) * 1.6;
      root.position.y = y + Math.max(0, Math.sin(t * 6 + x0)) * 0.15;
      root.rotation.y = Math.cos(w) > 0 ? Math.PI / 2 : -Math.PI / 2;
      tail.rotation.x = -0.5 + Math.sin(t * 5) * 0.2;
    },
  };
}

/** Leaping salmon for the bear river: silver-pink arc, splash rings. */
export function makeFish(b: B, x: number, z: number, y: number, delay: number): Critter {
  const root = new THREE.Group();
  b.ctx.root.add(root);
  const bat = new Batch();
  bat.add(SPH(), '#c8d4d8', M4(0, 0, 0, 0, 1).multiply(new THREE.Matrix4().makeScale(0.09, 0.11, 0.3)));
  bat.add(SPH(), '#e87a7a', M4(0, 0.02, 0.05, 0, 1).multiply(new THREE.Matrix4().makeScale(0.095, 0.08, 0.2)));
  bat.add(CONE(5), '#9aa4a8', M4(0, 0, -0.36, -Math.PI / 2, 0.09, 0.14));
  const body = new THREE.Mesh(bat.build(), batchMaterial());
  root.add(body);
  b.dis.push(body.geometry);
  const T = 3.2;
  return {
    root,
    update: (t) => {
      const k = ((t + delay) % T) / T;
      root.position.set(x + Math.sin(k * Math.PI) * 0.8 - 0.4, y + Math.sin(k * Math.PI) * 1.4, z);
      root.rotation.y = Math.PI / 2;
      root.rotation.z = k * Math.PI * 2;
      root.visible = k < 0.55;
    },
  };
}

export function voidCritter(dis: { dispose(): void }[]): void {
  void dis;
}
