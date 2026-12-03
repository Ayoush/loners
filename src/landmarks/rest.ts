import * as THREE from 'three';
import { Batch, mat4 } from './parts.ts';

// World landmarks. Same rules: chunky, low segments, roughly unit-tall.

const CREAM = '#e8d5ae', GOLD = '#d9a441', STONE = '#9a8f7d', STONE_D = '#6f6355';
const BRICK = '#a34a33', WHITE = '#f4ecdc', MARBLE = '#f2ede2', PATINA = '#57a773';
const PATINA_D = '#3f7d5c', LEAF = '#3d7a57', LEAF_D = '#2f6b4a';
const WOOD = '#7a5a38', WOOD_D = '#5a4228', RED = '#b84a3a';
const DARK = '#4a2c22', BODY = '#7f8ea3';

export function liberty(b: Batch): void {
  b.box(0.3, 0.26, 0.3, STONE, { y: 0.13 }); // star pedestal
  b.box(0.34, 0.05, 0.34, STONE_D, { y: 0.025 });
  b.cyl(0.07, 0.07, 0.02, 5, CREAM, { y: 0.16, z: 0.155 }); // star medallion
  b.lathe([ // robe: flared, softly stepped for fold shading
    new THREE.Vector2(0.16, 0.26), new THREE.Vector2(0.14, 0.36),
    new THREE.Vector2(0.11, 0.5), new THREE.Vector2(0.09, 0.62),
  ], 12, PATINA, { y: 0 });
  for (let i = 0; i < 9; i++) { // robe folds: thin vertical ribs, darker in the hollows
    const a = (i / 9) * Math.PI * 2;
    b.cyl(0.01, 0.017, 0.34, 5, PATINA_D, { x: Math.cos(a) * 0.135, y: 0.44, z: Math.sin(a) * 0.135 });
  }
  b.sph(0.1, PATINA, 12, 8, { y: 0.64, sy: 0.7 }); // shoulders
  b.cyl(0.035, 0.045, 0.3, 7, PATINA, { x: 0.16, y: 0.74, rz: -1.0 }); // right arm raised
  b.cyl(0.05, 0.028, 0.06, 7, GOLD, { x: 0.3, y: 0.86 }); // torch cup
  b.cone(0.035, 0.1, 7, '#f2a13c', { x: 0.3, y: 0.93 }); // flame
  b.cyl(0.032, 0.04, 0.16, 7, PATINA, { x: -0.13, y: 0.66, rz: 0.9 }); // left arm bent across
  b.cyl(0.028, 0.032, 0.14, 7, PATINA, { x: -0.16, y: 0.56, rz: 0.15 }); // left forearm down
  b.box(0.1, 0.14, 0.025, '#7a5a3a', { x: -0.16, y: 0.48, rz: -0.1 }); // book cover
  b.box(0.08, 0.12, 0.028, CREAM, { x: -0.16, y: 0.48, rz: -0.1 }); // pages
  b.sph(0.07, PATINA, 12, 9, { y: 0.76 }); // head
  for (let i = 0; i < 7; i++) { // crown spikes
    const a = (i / 6 - 0.5) * 1.8;
    b.cone(0.014, 0.07, 5, PATINA_D, { x: Math.sin(a) * 0.07, y: 0.83, z: 0, rz: -a * 0.7 });
  }
}

export function minar(b: Batch): void {
  b.cyl(0.34, 0.38, 0.1, 5, '#c9a06a', { y: 0.05 }); // five-lobed platform
  b.box(0.2, 0.06, 0.12, MARBLE, { y: 0.03, z: 0.36, rx: -0.3 }); // steps
  for (let i = 0; i < 5; i++) { // unfolding petals hugging the shaft foot
    const a = (i / 5) * Math.PI * 2;
    b.box(0.12, 0.18, 0.05, MARBLE, { x: Math.cos(a) * 0.12, y: 0.14, z: Math.sin(a) * 0.12, ry: -a, rx: -0.1 });
  }
  b.cyl(0.11, 0.15, 0.24, 10, WHITE, { y: 0.32 });
  b.cyl(0.13, 0.13, 0.04, 10, RED, { y: 0.45 }); // balcony ring
  b.cyl(0.09, 0.11, 0.2, 10, RED, { y: 0.57 });
  b.cyl(0.11, 0.11, 0.035, 10, WHITE, { y: 0.68 }); // second ring
  b.cyl(0.07, 0.09, 0.16, 10, WHITE, { y: 0.78 });
  b.dome(0.07, 0.1, GOLD, 10, { y: 0.86 });
  b.cone(0.012, 0.07, 6, GOLD, { y: 0.99 });
}

export function zuma(b: Batch): void {
  const loaf = new THREE.SphereGeometry(0.42, 20, 14); // giant loaf, smooth
  const p = loaf.attributes.position! as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) { // a tall rounded monolith: sheer sides, softly domed top, foot on the ground
    const y = p.getY(i) / 0.42, r = Math.hypot(p.getX(i), p.getZ(i)) || 1e-6;
    const t = (y + 1) / 2, side = 0.5 * Math.pow(Math.max(0, 1 - Math.pow(t, 3.2)), 0.5) + 0.02 * Math.sin(Math.atan2(p.getZ(i), p.getX(i)) * 5);
    const flat = t < 0.02 ? 0 : side;
    p.setXYZ(i, (p.getX(i) / r) * flat, t * 0.92, (p.getZ(i) / r) * flat * 0.8);
  }
  loaf.computeVertexNormals();
  const light = new THREE.Color('#c9b08a'), dark = new THREE.Color('#8d7a62');
  const c = new THREE.Color();
  const arr = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { // bold vertical light/dark streaks in the vertex paint
    const a = Math.atan2(p.getZ(i) / 0.86, p.getX(i));
    const band = 0.62 + 0.38 * Math.sin(a * 7 + 1.0) * Math.sin(a * 3 - 0.5);
    const t = Math.min(1, Math.max(0, (band - 0.3) / 0.4));
    c.copy(dark).lerp(light, t * t * (3 - 2 * t));
    c.offsetHSL(0, 0.1, 0.04);
    arr.set([c.r, c.g, c.b], i * 3);
  }
  loaf.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  b.raw(loaf, mat4({ y: 0.04 }));
  b.sph(0.14, LEAF_D, 8, 6, { y: 0.95, sy: 0.35 }); // scrub cap on top
  b.cyl(0.46, 0.52, 0.08, 14, '#7a6a55', { y: 0.04 }); // earth skirt
}

export function cristo(b: Batch): void {
  b.dome(0.46, 0.3, LEAF, 18, { y: 0 }, 0.05); // smooth green hill, flat on the ground
  b.sph(0.22, '#7a7568', 12, 8, { x: 0.16, y: 0.08, z: 0.3, sx: 0.7, sy: 0.55, sz: 0.5, rx: -0.4 }); // rock face
  for (const [x, z] of [[-0.24, 0.1], [0.28, -0.1], [0.02, -0.3]] as const) {
    b.cone(0.05, 0.15, 8, LEAF_D, { x, y: 0.24, z }); // hill trees
  }
  b.box(0.2, 0.18, 0.2, STONE, { y: 0.3 }); // pedestal
  b.lathe([ // robe with a flared hem
    new THREE.Vector2(0.13, 0.39), new THREE.Vector2(0.105, 0.52),
    new THREE.Vector2(0.08, 0.66),
  ], 12, BODY, { y: 0 });
  for (let i = 0; i < 7; i++) { // robe folds
    const a = (i / 7) * Math.PI * 2;
    b.cyl(0.009, 0.014, 0.26, 5, '#6b7a89', { x: Math.cos(a) * 0.105, y: 0.52, z: Math.sin(a) * 0.105 });
  }
  b.sph(0.1, BODY, 10, 7, { y: 0.68, sy: 0.75 }); // shoulders
  b.box(0.46, 0.06, 0.07, BODY, { y: 0.73 }); // wide horizontal arms
  for (const sx of [-1, 1]) { // forearms taper down, hands read at the ends
    b.cyl(0.026, 0.032, 0.13, 7, BODY, { x: sx * 0.26, y: 0.7, rz: sx * 1.1 });
    b.sph(0.03, BODY, 8, 6, { x: sx * 0.32, y: 0.64 });
  }
  b.cyl(0.032, 0.038, 0.05, 8, BODY, { y: 0.75 }); // neck
  b.sph(0.056, BODY, 12, 9, { y: 0.82 }); // head
}

export function sixtydome(b: Batch): void {
  b.box(0.8, 0.22, 0.56, BRICK, { y: 0.13 }); // prayer hall: lower and wider
  b.box(0.84, 0.04, 0.6, CREAM, { y: 0.26 }); // stepped cornice, lower course
  b.cyl(0.46, 0.42, 0.05, 4, CREAM, { y: 0.3, ry: Math.PI / 4, sx: 1, sz: 0.68 }); // curved flared crown
  for (const dx of [-0.24, 0, 0.24]) { // arched doors
    b.box(0.11, 0.14, 0.03, DARK, { x: dx, y: 0.11, z: 0.28 });
    b.cyl(0.055, 0.055, 0.03, 8, DARK, { x: dx, y: 0.18, z: 0.28, rx: Math.PI / 2 });
  }
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { // arched side windows
    b.box(0.03, 0.1, 0.07, DARK, { x: s * 0.4, y: 0.13, z: -0.14 + i * 0.14 });
  }
  for (let ix = 0; ix < 5; ix++) for (let iz = 0; iz < 3; iz++) { // fifteen small domes
    const x = -0.3 + ix * 0.15, z = -0.17 + iz * 0.17;
    b.cyl(0.038, 0.042, 0.05, 6, BRICK, { x, y: 0.35, z }); // drum
    b.dome(0.042, 0.07, CREAM, 7, { x, y: 0.375, z });
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { // slim corner towers, 1.1x hall height
    const x = sx * 0.42, z = sz * 0.3;
    b.cyl(0.028, 0.036, 0.24, 8, BRICK, { x, y: 0.12, z });
    b.cyl(0.04, 0.04, 0.025, 8, CREAM, { x, y: 0.245, z });
    b.dome(0.036, 0.06, CREAM, 7, { x, y: 0.258, z });
  }
}

export function kizhi(b: Batch): void {
  const SILVER_D = '#64686e'; // dark silver-wood
  b.box(0.52, 0.16, 0.34, WOOD, { y: 0.08 }); // log nave
  b.box(0.4, 0.14, 0.28, WOOD, { y: 0.23 }); // log upper walls
  for (const [r, y] of [[0.3, 0.3], [0.24, 0.42], [0.18, 0.52]] as const) {
    b.cyl(r, r + 0.05, 0.06, 8, WOOD_D, { y }); // tiered skirt roofs
  }
  const drum = (r: number, x: number, y: number, z: number): void => {
    b.cyl(r * 0.55, r * 0.62, 0.1, 8, WOOD, { x, y, z });
  };
  drum(0.13, 0, 0.6, 0);
  b.dome(0.13, 0.26, SILVER_D, 12, { y: 0.65 }, 0.4); // great onion dome
  b.cone(0.012, 0.06, 6, WOOD_D, { y: 0.94 });
  for (let i = 0; i < 4; i++) { // four mid domes on the second tier
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const x = Math.cos(a) * 0.2, z = Math.sin(a) * 0.15;
    drum(0.07, x, 0.42, z);
    b.dome(0.07, 0.13, SILVER_D, 10, { x, y: 0.47, z }, 0.4);
  }
  for (let i = 0; i < 4; i++) { // four small domes ring the nave roof
    const a = (i / 4) * Math.PI * 2;
    const x = Math.cos(a) * 0.26, z = Math.sin(a) * 0.19;
    drum(0.05, x, 0.28, z);
    b.dome(0.05, 0.1, SILVER_D, 8, { x, y: 0.33, z }, 0.4);
  }
}

export function lalibela(b: Batch): void {
  const rock = '#bc7a56', rim = '#7d6248', trim = CREAM;
  b.box(0.56, 0.06, 0.56, '#9a7a5e', { y: 0.03 }); // courtyard floor
  for (const [w, d, x, z] of [[0.56, 0.05, 0, 0.255], [0.56, 0.05, 0, -0.255], [0.05, 0.46, 0.255, 0], [0.05, 0.46, -0.255, 0]] as const) {
    b.box(w, 0.12, d, rim, { x, y: 0.06, z }); // low pit rim, 12% of height
  }
  b.box(0.54, 0.58, 0.12, rock, { y: 0.39 }); // cross church: long bar
  b.box(0.12, 0.58, 0.54, rock, { y: 0.39 }); // cross church: crossing bar
  b.box(0.58, 0.06, 0.2, trim, { y: 0.71 }); // roof: outer cross, wide overhang
  b.box(0.2, 0.06, 0.58, trim, { y: 0.71 });
  b.box(0.44, 0.06, 0.12, rock, { y: 0.76 }); // roof: middle cross relief
  b.box(0.12, 0.06, 0.46, rock, { y: 0.76 });
  b.box(0.3, 0.06, 0.08, trim, { y: 0.81 }); // roof: inner cross relief
  b.box(0.08, 0.06, 0.32, trim, { y: 0.81 });
  b.box(0.1, 0.22, 0.03, DARK, { y: 0.2, z: 0.27 }); // door on the arm end
  b.cyl(0.05, 0.05, 0.03, 8, DARK, { y: 0.33, z: 0.27, rx: Math.PI / 2 }); // arch over door
  for (const s of [-1, 1]) for (const x of [-0.18, -0.12, 0.12, 0.18]) {
    b.box(0.05, 0.1, 0.02, DARK, { x, y: 0.5, z: s * 0.075 }); // long-bar windows
  }
  for (const s of [-1, 1]) for (const z of [-0.18, -0.12, 0.12, 0.18]) {
    b.box(0.05, 0.1, 0.02, DARK, { x: s * 0.075, y: 0.5, z }); // crossing-bar windows
  }
  for (const s of [-1, 1]) { // windows on all four arm ends
    b.box(0.02, 0.12, 0.05, DARK, { x: s * 0.275, y: 0.5, z: 0 });
    b.box(0.05, 0.12, 0.02, DARK, { x: 0, y: 0.5, z: s * 0.275 });
  }
}
