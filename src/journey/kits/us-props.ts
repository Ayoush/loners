// US kit props: baked one-call scenery (geyser, pines, red rocks, farmhouse,
// porch, train, planes, rocket, eclipse rig, goalposts, drums, fireworks).
import * as THREE from 'three';
import { Kit, M, bake, bakedMat, clay, motes, sph, type Part } from './us-helpers.ts';

// A ponderosa pine: straight trunk, three soft tiers (one baked mesh).
export function pine(k: Kit, x: number, z: number, s: number): void {
  const y = k.ctx.heightAt(x, z);
  const m = new THREE.Mesh(k.geo(bake([
    { g: new THREE.CylinderGeometry(1, 1, 1, 8), c: '#6b4a30', m: M(0, 0.8 * s, 0, 0.16 * s, 1.6 * s, 0.16 * s) },
    { g: new THREE.ConeGeometry(1, 1, 9), c: '#2f5a32', m: M(0, 2.4 * s, 0, 1.3 * s, 1.8 * s, 1.3 * s) },
    { g: new THREE.ConeGeometry(1, 1, 9), c: '#3d7a44', m: M(0, 3.5 * s, 0, 1.0 * s, 1.5 * s, 1.0 * s) },
    { g: new THREE.ConeGeometry(1, 1, 9), c: '#4a8a4f', m: M(0, 4.5 * s, 0, 0.7 * s, 1.2 * s, 0.7 * s) },
  ])), bakedMat());
  m.position.set(x, y, z);
  m.castShadow = true;
  k.add(m);
}

// A red canyon spire (one baked mesh).
export function redRock(k: Kit, x: number, z: number, s: number, h = 6): void {
  const y = k.ctx.heightAt(x, z);
  const m = new THREE.Mesh(k.geo(bake([
    { g: new THREE.CylinderGeometry(1, 1, 1, 7), c: '#a8512f', m: M(0, h * s * 0.4, 0, 1.6 * s, h * s * 0.8, 1.6 * s) },
    { g: new THREE.CylinderGeometry(1, 1, 1, 7), c: '#c46a3a', m: M(0.2 * s, h * s * 0.82, 0.1 * s, 1.0 * s, h * s * 0.24, 1.0 * s) },
    { g: new THREE.CylinderGeometry(1, 1, 1, 7), c: '#8a3f24', m: M(-0.1 * s, h * s * 0.12, 0, 1.9 * s, h * s * 0.26, 1.9 * s) },
  ])), bakedMat());
  m.position.set(x, y - 0.3, z);
  m.castShadow = true;
  m.receiveShadow = true;
  k.add(m);
}

// Old Faithful cone with a steaming pool; returns the plume for animation.
export function geyser(k: Kit, x: number, z: number, s: number): THREE.Mesh {
  const y = k.ctx.heightAt(x, z);
  const base = new THREE.Mesh(k.geo(bake([
    { g: new THREE.ConeGeometry(1, 1, 10), c: '#e8e0cc', m: M(0, 0.7 * s, 0, 1.4 * s, 1.4 * s, 1.4 * s) },
    { g: new THREE.CylinderGeometry(1, 1, 1, 10), c: '#efe4ea', m: M(0, 0.15 * s, 0, 2.6 * s, 0.3 * s, 2.6 * s) },
    { g: new THREE.CylinderGeometry(1, 1, 1, 12), c: '#7ec8d8', m: M(0, 0.28 * s, 0, 2.0 * s, 0.12 * s, 2.0 * s) },
  ])), bakedMat());
  base.position.set(x, y, z);
  base.castShadow = true;
  k.add(base);
  const plume = new THREE.Mesh(
    k.geo(new THREE.ConeGeometry(0.7 * s, 2.2 * s, 9, 1, true)),
    new THREE.MeshStandardMaterial({
      color: '#f8fcff', roughness: 1, transparent: true, opacity: 0.85,
      depthWrite: false,
    }),
  );
  plume.position.set(x, y + 1.4 * s + 1.1 * s, z);
  k.add(plume);
  return plume;
}

// A little steam train with two cars on a straight track (baked, one group).
export function train(k: Kit, len: number): THREE.Group {
  const g = new THREE.Group();
  const parts: Part[] = [
    { g: new THREE.BoxGeometry(1, 1, 1), c: '#2c2c30', m: M(0, 0.75, 0, 2.2, 0.5, 0.9) },
    { g: new THREE.CylinderGeometry(1, 1, 1, 12), c: '#3a3a40', m: M(0.4, 1.3, 0, 0.45, 1.8, 0.45, 0, 0, Math.PI / 2) },
    { g: new THREE.BoxGeometry(1, 1, 1), c: '#8a2f2a', m: M(-1.3, 1.35, 0, 1.0, 1.1, 1.0) },
    { g: new THREE.BoxGeometry(1, 1, 1), c: '#c8b898', m: M(-1.3, 2.0, 0, 1.1, 0.18, 1.1) },
    { g: new THREE.CylinderGeometry(1, 1, 1, 8), c: '#2c2c30', m: M(1.35, 1.9, 0, 0.14, 0.7, 0.14) },
    { g: new THREE.BoxGeometry(1, 1, 1), c: '#c8443a', m: M(1.9, 0.75, 0, 0.3, 0.4, 0.9) },
    { g: new THREE.BoxGeometry(1, 1, 1), c: '#23395d', m: M(-3.2, 1.0, 0, 1.4, 0.9, 1.0) },
    { g: new THREE.BoxGeometry(1, 1, 1), c: '#3d7a57', m: M(-5.0, 1.0, 0, 1.4, 0.9, 1.0) },
  ];
  for (const wx of [1.2, 0.2, -3.2, -5.0]) {
    for (const wz of [-0.5, 0.5]) {
      parts.push({ g: new THREE.CylinderGeometry(1, 1, 1, 10), c: '#1c1c20', m: M(wx, 0.35, wz, 0.35, 0.2, 0.35, Math.PI / 2) });
    }
  }
  for (let i = -8; i <= 8; i++) {
    parts.push({ g: new THREE.BoxGeometry(1, 1, 1), c: '#5a4028', m: M(i * 1.1, 0.06, 0, 0.3, 0.12, 2.0) });
  }
  parts.push({ g: new THREE.BoxGeometry(1, 1, 1), c: '#8a8a92', m: M(0, 0.18, -0.75, 19, 0.14, 0.12) });
  parts.push({ g: new THREE.BoxGeometry(1, 1, 1), c: '#8a8a92', m: M(0, 0.18, 0.75, 19, 0.14, 0.12) });
  void len;
  const mesh = new THREE.Mesh(k.geo(bake(parts)), bakedMat());
  mesh.castShadow = true;
  g.add(mesh);
  k.add(g);
  return g;
}

// A trestle bridge the train puffs across (one baked mesh).
export function trestle(k: Kit, x: number, z: number, ry: number, w = 16): void {
  const y = k.ctx.heightAt(x, z);
  const parts: Part[] = [
    { g: new THREE.BoxGeometry(1, 1, 1), c: '#7a5a3a', m: M(0, 2.2, 0, w, 0.3, 1.6) },
  ];
  for (let i = 0; i < 5; i++) {
    const px = -w / 2 + (i + 0.5) * (w / 5);
    parts.push({ g: new THREE.BoxGeometry(1, 1, 1), c: '#5a4028', m: M(px, 1.0, -0.6, 0.3, 2.0, 0.3) });
    parts.push({ g: new THREE.BoxGeometry(1, 1, 1), c: '#5a4028', m: M(px, 1.0, 0.6, 0.3, 2.0, 0.3) });
    parts.push({ g: new THREE.BoxGeometry(1, 1, 1), c: '#6b4a30', m: M(px, 1.2, 0, 0.25, 0.25, 1.5) });
  }
  const mesh = new THREE.Mesh(k.geo(bake(parts)), bakedMat());
  mesh.position.set(x, y, z);
  mesh.rotation.y = ry;
  mesh.castShadow = true;
  k.add(mesh);
}

// The Wright Flyer: two wings, twin props, skids; returns prop group to spin.
export function flyer(k: Kit): { group: THREE.Group; props: THREE.Group } {
  const g = new THREE.Group();
  const mesh = new THREE.Mesh(k.geo(bake([
    { g: sph(10, 8), c: '#d8c8a8', m: M(0, 0, 0.9, 0.18, 0.18, 1.1) },
    { g: new THREE.BoxGeometry(1, 1, 1), c: '#e8e0cc', m: M(0, 0.35, 0, 3.4, 0.08, 0.7) },
    { g: new THREE.BoxGeometry(1, 1, 1), c: '#e8e0cc', m: M(0, -0.35, 0, 3.4, 0.08, 0.7) },
    { g: new THREE.BoxGeometry(1, 1, 1), c: '#c8b898', m: M(0, 0, -1.0, 1.2, 0.5, 0.08) },
    { g: new THREE.BoxGeometry(1, 1, 1), c: '#c8b898', m: M(0, -0.5, 0.9, 0.14, 0.14, 2.0) },
    { g: new THREE.BoxGeometry(1, 1, 1), c: '#c8b898', m: M(0, -0.5, -0.9, 0.14, 0.14, 2.0) },
    { g: sph(8, 6), c: '#8a6a4a', m: M(0, 0.15, 0.6, 0.16, 0.2, 0.16) },
  ])), bakedMat());
  mesh.castShadow = true;
  g.add(mesh);
  const props = new THREE.Group();
  for (const sx of [-0.5, 0.5]) {
    const p = new THREE.Mesh(k.geo(new THREE.BoxGeometry(0.08, 1.1, 0.06)), clay('#5a4028'));
    p.position.set(sx, 0, 1.0);
    props.add(p);
  }
  g.add(props);
  k.add(g);
  return { group: g, props };
}

// A friendly sounding rocket on a rail, with a flame for the launch.
export function rocket(k: Kit, x: number, z: number, s: number): { group: THREE.Group; flame: THREE.Mesh } {
  const y = k.ctx.heightAt(x, z);
  const g = new THREE.Group();
  const mesh = new THREE.Mesh(k.geo(bake([
    { g: new THREE.CylinderGeometry(1, 1, 1, 12), c: '#f4efe2', m: M(0, 1.4 * s, 0, 0.4 * s, 2.4 * s, 0.4 * s) },
    { g: new THREE.ConeGeometry(1, 1, 12), c: '#c8443a', m: M(0, 3.0 * s, 0, 0.4 * s, 0.8 * s, 0.4 * s) },
    { g: new THREE.CylinderGeometry(1, 1, 1, 8), c: '#23395d', m: M(0, 0.5 * s, 0, 0.44 * s, 0.3 * s, 0.44 * s) },
    { g: new THREE.BoxGeometry(1, 1, 1), c: '#c8443a', m: M(0.4 * s, 0.6 * s, 0, 0.12 * s, 0.7 * s, 0.3 * s) },
    { g: new THREE.BoxGeometry(1, 1, 1), c: '#c8443a', m: M(-0.4 * s, 0.6 * s, 0, 0.12 * s, 0.7 * s, 0.3 * s) },
    { g: sph(8, 6), c: '#23395d', m: M(0, 1.8 * s, 0.36 * s, 0.16 * s, 0.16 * s, 0.1 * s) },
  ])), bakedMat());
  mesh.castShadow = true;
  g.add(mesh);
  const flame = new THREE.Mesh(
    k.geo(new THREE.ConeGeometry(0.35 * s, 1.6 * s, 8)),
    new THREE.MeshBasicMaterial({ color: '#ffb13d', transparent: true, opacity: 0.95 }),
  );
  flame.position.set(0, -0.6 * s, 0);
  flame.rotation.x = Math.PI;
  g.add(flame);
  g.position.set(x, y, z);
  k.add(g);
  return { group: g, flame };
}

// Eclipse rig: bright sun disc, dark moon disc, glowing corona ring.
export function eclipse(k: Kit, x: number, y: number, z: number, s: number): THREE.Group {
  const g = new THREE.Group();
  const sun = new THREE.Mesh(
    k.geo(new THREE.CircleGeometry(2.2 * s, 24)),
    new THREE.MeshBasicMaterial({ color: '#ffe9b8', fog: false }),
  );
  const corona = new THREE.Mesh(
    k.geo(new THREE.RingGeometry(2.2 * s, 2.9 * s, 32)),
    new THREE.MeshBasicMaterial({
      color: '#fff4e0', transparent: true, opacity: 0, fog: false,
      side: THREE.DoubleSide, depthWrite: false,
    }),
  );
  const moon = new THREE.Mesh(
    k.geo(new THREE.CircleGeometry(2.05 * s, 24)),
    new THREE.MeshBasicMaterial({ color: '#17212b', fog: false }),
  );
  moon.position.z = 0.05;
  moon.position.x = 5 * s;
  corona.position.z = 0.02;
  g.add(sun, corona, moon);
  g.position.set(x, y, z);
  g.lookAt(0, 2, 12);
  k.add(g);
  k.onUpdate((t) => {
    const ph = t / 22;
    moon.position.x = (1 - Math.min(1, ph * 1.4)) * 5 * s;
    const total = 1 - Math.min(1, Math.abs(moon.position.x) / (0.4 * s));
    (corona.material as THREE.MeshBasicMaterial).opacity = Math.max(0, total) * 0.95;
    (sun.material as THREE.MeshBasicMaterial).color.set(
      total > 0.8 ? '#8a97b8' : '#ffe9b8',
    );
  });
  return g;
}

// Football goalposts + a clay football (posts 1 call, ball 1 call).
export function goalposts(k: Kit, x: number, z: number, ry: number): void {
  const y = k.ctx.heightAt(x, z);
  const mesh = new THREE.Mesh(k.geo(bake([
    { g: new THREE.CylinderGeometry(1, 1, 1, 8), c: '#f2c13d', m: M(-1.8, 1.5, 0, 0.09, 3.0, 0.09) },
    { g: new THREE.CylinderGeometry(1, 1, 1, 8), c: '#f2c13d', m: M(1.8, 1.5, 0, 0.09, 3.0, 0.09) },
    { g: new THREE.CylinderGeometry(1, 1, 1, 8), c: '#f2c13d', m: M(0, 2.6, 0, 0.08, 3.6, 0.08, 0, 0, Math.PI / 2) },
  ])), bakedMat());
  mesh.position.set(x, y, z);
  mesh.rotation.y = ry;
  mesh.castShadow = true;
  k.add(mesh);
}

export function football(k: Kit, x: number, z: number, s: number): THREE.Mesh {
  const y = k.ctx.heightAt(x, z);
  const b = new THREE.Mesh(k.geo(bake([
    { g: sph(10, 8), c: '#8a5a3a', m: M(0, 0, 0, 0.3 * s, 0.2 * s, 0.2 * s) },
    { g: new THREE.BoxGeometry(1, 1, 1), c: '#fbf4e4', m: M(0, 0.19 * s, 0, 0.2 * s, 0.03 * s, 0.05 * s) },
  ])), bakedMat());
  b.position.set(x, y + 0.2 * s, z);
  b.castShadow = true;
  k.add(b);
  return b;
}

// A little cargo plane for the world scene (high wing, twin tails).
export function cargoPlane(k: Kit, x: number, z: number, ry: number, s: number): THREE.Group {
  const y = k.ctx.heightAt(x, z);
  const g = new THREE.Group();
  const mesh = new THREE.Mesh(k.geo(bake([
    { g: sph(12, 10), c: '#e8e0cc', m: M(0, 0.9 * s, 0, 0.55 * s, 0.55 * s, 1.6 * s) },
    { g: new THREE.BoxGeometry(1, 1, 1), c: '#c8443a', m: M(0, 1.5 * s, 0, 4.6 * s, 0.12 * s, 0.8 * s) },
    { g: sph(8, 6), c: '#23395d', m: M(0, 1.0 * s, 1.5 * s, 0.4 * s, 0.3 * s, 0.2 * s) },
    { g: new THREE.BoxGeometry(1, 1, 1), c: '#23395d', m: M(-0.5 * s, 1.5 * s, -1.5 * s, 0.12 * s, 0.9 * s, 0.4 * s) },
    { g: new THREE.BoxGeometry(1, 1, 1), c: '#23395d', m: M(0.5 * s, 1.5 * s, -1.5 * s, 0.12 * s, 0.9 * s, 0.4 * s) },
    { g: new THREE.CylinderGeometry(1, 1, 1, 8), c: '#2c2c30', m: M(-0.4 * s, 0.25 * s, 0.6 * s, 0.18 * s, 0.5 * s, 0.18 * s) },
    { g: new THREE.CylinderGeometry(1, 1, 1, 8), c: '#2c2c30', m: M(0.4 * s, 0.25 * s, 0.6 * s, 0.18 * s, 0.5 * s, 0.18 * s) },
  ])), bakedMat());
  mesh.castShadow = true;
  g.add(mesh);
  g.position.set(x, y, z);
  g.rotation.y = ry;
  k.add(g);
  return g;
}

// Supply crates the volunteers pass along (one baked mesh).
export function crates(k: Kit, spots: Array<[number, number, number, number]>): THREE.Group {
  const g = new THREE.Group();
  const parts = spots.map(([x, z, s, ry], i) => {
    const y = k.ctx.heightAt(x, z);
    return {
      g: new THREE.BoxGeometry(1, 1, 1),
      c: i % 2 ? '#c49a62' : '#a8845a',
      m: M(x, y + 0.3 * s, z, 0.6 * s, 0.6 * s, 0.6 * s, ry),
    };
  });
  const mesh = new THREE.Mesh(k.geo(bake(parts)), bakedMat());
  mesh.castShadow = true;
  g.add(mesh);
  k.add(g);
  return g;
}

// A farm porch with a swinging seat and a warm door light.
export function porch(k: Kit, x: number, z: number, ry: number): { swing: THREE.Group; lamp: THREE.Mesh } {
  const y = k.ctx.heightAt(x, z);
  const g = new THREE.Group();
  const mesh = new THREE.Mesh(k.geo(bake([
    { g: new THREE.BoxGeometry(1, 1, 1), c: '#e8e0cc', m: M(0, 1.5, -1.5, 5.4, 3.0, 3.0) },
    { g: new THREE.BoxGeometry(1, 1, 1), c: '#8a4a3a', m: M(0, 3.25, -1.3, 6.0, 0.5, 3.6) },
    { g: new THREE.BoxGeometry(1, 1, 1), c: '#c8b898', m: M(0, 0.15, 1.2, 5.4, 0.3, 2.4) },
    { g: new THREE.BoxGeometry(1, 1, 1), c: '#4a3421', m: M(-1.6, 1.3, 0.05, 0.9, 1.9, 0.12) },
    { g: new THREE.BoxGeometry(1, 1, 1), c: '#7ec8d8', m: M(0.6, 1.7, 0.06, 1.0, 0.9, 0.1) },
    { g: new THREE.BoxGeometry(1, 1, 1), c: '#7ec8d8', m: M(1.9, 1.7, 0.06, 0.8, 0.9, 0.1) },
    { g: new THREE.CylinderGeometry(1, 1, 1, 8), c: '#6b4a30', m: M(-2.5, 1.8, 2.2, 0.09, 3.0, 0.09) },
    { g: new THREE.CylinderGeometry(1, 1, 1, 8), c: '#6b4a30', m: M(2.5, 1.8, 2.2, 0.09, 3.0, 0.09) },
    { g: new THREE.BoxGeometry(1, 1, 1), c: '#6b4a30', m: M(0, 0.55, 2.3, 5.2, 0.12, 0.12) },
  ])), bakedMat());
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  g.add(mesh);
  const swing = new THREE.Group();
  const seat = new THREE.Mesh(k.geo(bake([
    { g: new THREE.BoxGeometry(1, 1, 1), c: '#8a5a3a', m: M(0, 0, 0, 1.2, 0.1, 0.5) },
    { g: new THREE.CylinderGeometry(1, 1, 1, 5), c: '#c8b898', m: M(-0.5, 0.85, 0, 0.02, 1.6, 0.02) },
    { g: new THREE.CylinderGeometry(1, 1, 1, 5), c: '#c8b898', m: M(0.5, 0.85, 0, 0.02, 1.6, 0.02) },
  ])), bakedMat());
  seat.castShadow = true;
  swing.add(seat);
  swing.position.set(1.2, 1.9, 2.0);
  g.add(swing);
  const lamp = new THREE.Mesh(
    k.geo(new THREE.SphereGeometry(0.14, 10, 8)),
    new THREE.MeshBasicMaterial({ color: '#ffd98a' }),
  );
  lamp.position.set(-0.9, 2.5, 0.15);
  g.add(lamp);
  g.position.set(x, y, z);
  g.rotation.y = ry;
  k.add(g);
  k.onUpdate((t) => {
    swing.rotation.x = Math.sin(t * 1.4) * 0.16;
  });
  return { swing, lamp };
}

// A Stars-and-Stripes pole: pole + baked waving flag.
export function flagPole(k: Kit, x: number, z: number, s: number): void {
  const y = k.ctx.heightAt(x, z);
  const pole = new THREE.Mesh(k.geo(new THREE.CylinderGeometry(0.07 * s, 0.1 * s, 5 * s, 8)), clay('#e8e0cc'));
  pole.position.set(x, y + 2.5 * s, z);
  pole.castShadow = true;
  k.add(pole);
  const parts: Part[] = [];
  for (let i = 0; i < 7; i++) {
    parts.push({
      g: new THREE.BoxGeometry(1, 1, 1),
      c: i % 2 ? '#fbf4e4' : '#b31942',
      m: M(1.0 * s, 0.15 * s * (6 - i * 2) + 0, 0, 1.9 * s, 0.14 * s, 0.05 * s),
    });
  }
  parts.push({
    g: new THREE.BoxGeometry(1, 1, 1), c: '#0a3161',
    m: M(0.5 * s, 0.55 * s, 0, 0.9 * s, 0.5 * s, 0.07 * s),
  });
  const flag = new THREE.Mesh(k.geo(bake(parts)), bakedMat());
  flag.position.set(x, y + 3.9 * s, z);
  flag.castShadow = true;
  k.add(flag);
  k.onUpdate((t) => {
    flag.rotation.y = Math.sin(t * 2.4) * 0.12;
  });
}

// A firework burst: points that fly out, twinkle and fade, then relaunch.
export function firework(k: Kit, x: number, y: number, z: number, color: string, delay: number): void {
  const n = 90;
  const { pts } = motes(k, n, color, 0.3, 0.5, 0.5, 0);
  pts.position.set(x, y, z);
  const g = pts.geometry;
  const vel: number[] = [];
  const r = k.ctx.rng;
  for (let i = 0; i < n; i++) {
    const a = r() * Math.PI * 2, b = r() * Math.PI - Math.PI / 2;
    const sp = 2.2 + r() * 2.4;
    vel.push(Math.cos(a) * Math.cos(b) * sp, Math.abs(Math.sin(b)) * sp + 1.2, Math.sin(a) * Math.cos(b) * sp);
  }
  const mat = pts.material as THREE.PointsMaterial;
  k.onUpdate((t) => {
    const cyc = (t + delay) % 4;
    const kk = Math.min(1, cyc / 1.1);
    const p = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < n; i++) {
      p.setXYZ(
        i,
        vel[i * 3]! * kk,
        vel[i * 3 + 1]! * kk - kk * kk * 2.2,
        vel[i * 3 + 2]! * kk,
      );
    }
    p.needsUpdate = true;
    mat.opacity = cyc < 0.2 ? cyc / 0.2 : Math.max(0, 1 - (cyc - 0.2) / 1.6);
  });
}

// Fireflies rising over a meadow at dusk.
export function fireflies(k: Kit, n: number, area: number): void {
  motes(k, n, '#ffe98a', 0.12, area, 2.2, 0.35);
}

// A roasted turkey on a platter for the Thanksgiving table (one mesh).
export function turkeyDish(k: Kit, parent: THREE.Group, px: number, pz: number): void {
  const mesh = new THREE.Mesh(k.geo(bake([
    { g: new THREE.CylinderGeometry(1, 1, 1, 14), c: '#fbf4e4', m: M(0, 0, 0, 0.45, 0.06, 0.32) },
    { g: sph(12, 10), c: '#b8743a', m: M(0, 0.16, 0, 0.3, 0.2, 0.22) },
    { g: sph(8, 6), c: '#c98a4a', m: M(0.3, 0.2, 0.1, 0.1, 0.09, 0.09) },
    { g: sph(8, 6), c: '#c98a4a', m: M(0.3, 0.2, -0.1, 0.1, 0.09, 0.09) },
    { g: new THREE.CylinderGeometry(1, 1, 1, 6), c: '#e8dcc0', m: M(0.38, 0.2, 0.1, 0.03, 0.12, 0.03, 0, 0, -0.5) },
    { g: new THREE.CylinderGeometry(1, 1, 1, 6), c: '#e8dcc0', m: M(0.38, 0.2, -0.1, 0.03, 0.12, 0.03, 0, 0, -0.5) },
  ])), bakedMat());
  mesh.position.set(px, 1.1, pz);
  mesh.castShadow = true;
  parent.add(mesh);
}

// Three powwow-style drums the circle players can reach (one baked mesh).
export function drums(k: Kit, x: number, z: number): THREE.Group {
  const y = k.ctx.heightAt(x, z);
  const g = new THREE.Group();
  const parts: Part[] = [];
  const spots: Array<[number, number]> = [[-1.2, 0], [0, 0.6], [1.2, 0]];
  for (const [dx, dz] of spots) {
    parts.push({ g: new THREE.CylinderGeometry(1, 1, 1, 12), c: '#8a5a3a', m: M(dx, 0.35, dz, 0.45, 0.7, 0.45) });
    parts.push({ g: new THREE.CylinderGeometry(1, 1, 1, 12), c: '#f3e6cf', m: M(dx, 0.72, dz, 0.46, 0.06, 0.46) });
  }
  const mesh = new THREE.Mesh(k.geo(bake(parts)), bakedMat());
  mesh.castShadow = true;
  g.add(mesh);
  g.position.set(x, y, z);
  k.add(g);
  return g;
}

// A farmhouse with a red barn option (one baked mesh).
export function farmhouse(k: Kit, x: number, z: number, ry: number, barn: boolean): void {
  const y = k.ctx.heightAt(x, z);
  const wall = barn ? '#b3402e' : '#e8e0cc';
  const roof = barn ? '#fbf4e4' : '#8a4a3a';
  const mesh = new THREE.Mesh(k.geo(bake([
    { g: new THREE.BoxGeometry(1, 1, 1), c: wall, m: M(0, 1.4, 0, 4.6, 2.8, 3.4) },
    { g: new THREE.ConeGeometry(1, 1, 4), c: roof, m: M(0, 3.6, 0, 3.6, 1.6, 2.7, Math.PI / 4) },
    { g: new THREE.BoxGeometry(1, 1, 1), c: '#4a3421', m: M(-1.2, 1.0, 1.72, 0.9, 1.8, 0.1) },
    { g: new THREE.BoxGeometry(1, 1, 1), c: '#7ec8d8', m: M(1.0, 1.7, 1.72, 0.9, 0.8, 0.1) },
    { g: new THREE.BoxGeometry(1, 1, 1), c: '#7ec8d8', m: M(1.0, 1.7, -1.72, 0.9, 0.8, 0.1) },
    { g: new THREE.BoxGeometry(1, 1, 1), c: '#8a8a92', m: M(1.4, 3.6, -0.6, 0.5, 1.6, 0.5) },
  ])), bakedMat());
  mesh.position.set(x, y, z);
  mesh.rotation.y = ry;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  k.add(mesh);
}

// A county-fair stall with a striped awning (one baked mesh + counter).
export function stall(k: Kit, x: number, z: number, ry: number, stripe: string): void {
  const y = k.ctx.heightAt(x, z);
  const parts: Part[] = [
    { g: new THREE.BoxGeometry(1, 1, 1), c: '#8b5a34', m: M(0, 0.5, 0, 2.6, 1.0, 1.2) },
    { g: new THREE.BoxGeometry(1, 1, 1), c: '#fbf4e4', m: M(0, 1.05, 0, 2.7, 0.1, 1.3) },
  ];
  for (const sx of [-1.25, 1.25]) {
    for (const sz of [-0.55, 0.55]) {
      parts.push({ g: new THREE.CylinderGeometry(1, 1, 1, 7), c: '#6b4a30', m: M(sx, 1.6, sz, 0.07, 2.2, 0.07) });
    }
  }
  for (let i = 0; i < 7; i++) {
    parts.push({
      g: new THREE.BoxGeometry(1, 1, 1), c: i % 2 ? '#fbf4e4' : stripe,
      m: M(-1.5 + i * 0.5, 2.75, 0, 0.5, 0.08, 1.6),
    });
  }
  const mesh = new THREE.Mesh(k.geo(bake(parts)), bakedMat());
  mesh.position.set(x, y, z);
  mesh.rotation.y = ry;
  mesh.castShadow = true;
  k.add(mesh);
}
