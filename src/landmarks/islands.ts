import * as THREE from 'three';
import { Batch, type Hex } from './parts.ts';

// Round-3 Indonesia / Pakistan-hills / Africa landmarks. Same rules: chunky
// primitives, low segments, roughly unit-tall and centred.

const SAND = '#c9a06a', CREAM = '#e8d5ae', RED = '#b84a3a', RED_D = '#7e3524';
const DARK = '#4a2c22', GOLD = '#d9a441', LEAF = '#3d7a57', LEAF_D = '#2f6b4a';
const WOOD = '#7a5230', WOOD_D = '#54371e', STONE = '#9a8f7d', STONE_D = '#6f6355';
const WHITE = '#f4ecdc', MUD = '#a8763e', TERRA = '#b4633a', BRICK = '#9a4a30';

export function rumahgadang(b: Batch): void {
  b.box(0.9, 0.06, 0.7, LEAF_D, { y: 0.03 }); // rice-field base
  for (const x of [-0.3, -0.1, 0.1, 0.3]) for (const z of [-0.12, 0.12]) {
    b.cyl(0.03, 0.035, 0.22, 6, WOOD_D, { x, y: 0.17, z }); // stilts
  }
  b.box(0.7, 0.22, 0.3, '#8c3a2e', { y: 0.39 }); // long carved house
  b.box(0.72, 0.05, 0.32, GOLD, { y: 0.5 }); // gilded trim band
  for (let i = 0; i < 5; i++) { // shutter windows
    b.box(0.07, 0.1, 0.02, DARK, { x: -0.26 + i * 0.13, y: 0.38, z: 0.155 });
  }
  for (const s of [-1, 1]) { // upswept horn roof: sloped slabs, tips flick up
    b.box(0.5, 0.04, 0.44, WOOD_D, { x: s * 0.2, y: 0.62, z: 0, rz: -s * 0.42 });
    b.box(0.16, 0.035, 0.4, WOOD_D, { x: s * 0.44, y: 0.72, z: 0, rz: s * 0.5 });
    b.cone(0.03, 0.09, 5, GOLD, { x: s * 0.49, y: 0.79, z: 0 }); // horn finial
  }
  b.box(0.14, 0.05, 0.46, GOLD, { y: 0.66 }); // ridge cap
}

// One continuous saddle shell: a grid bent up at both ends with a crowned
// ridge, closed underneath so it reads solid from every angle.
function saddleRoof(b: Batch, color: Hex): void {
  const NU = 20, NV = 10, L = 0.8, T = 0.035;
  const top = (u: number, v: number): [number, number, number] => {
    const e = 2 * u - 1, c = 2 * v - 1;
    const w = 0.3 * (1 + 0.18 * e * e);
    return [(u - 0.5) * L, 0.5 + 0.3 * Math.pow(Math.abs(e), 2.4) + 0.09 * (1 - c * c), c * w];
  };
  const pos: number[] = [];
  for (let k = 0; k < 2; k++) {
    for (let iu = 0; iu <= NU; iu++) {
      for (let iv = 0; iv <= NV; iv++) {
        const p = top(iu / NU, iv / NV);
        pos.push(p[0], p[1] - k * T, p[2]);
      }
    }
  }
  const W = NV + 1, at = (k: number, iu: number, iv: number): number => k * (NU + 1) * W + iu * W + iv;
  const idx: number[] = [];
  for (let iu = 0; iu < NU; iu++) {
    for (let iv = 0; iv < NV; iv++) {
      const a = at(0, iu, iv), c2 = at(0, iu, iv + 1), bb = at(0, iu + 1, iv), d = at(0, iu + 1, iv + 1);
      idx.push(a, c2, bb, c2, d, bb); // crown faces up
      const a2 = at(1, iu, iv), c3 = at(1, iu, iv + 1), b2 = at(1, iu + 1, iv), d2 = at(1, iu + 1, iv + 1);
      idx.push(a2, b2, c3, b2, d2, c3); // belly faces down
    }
  }
  for (let iv = 0; iv < NV; iv++) { // prow + stern skirts
    for (const iu of [0, NU]) {
      const T0 = at(0, iu, iv), T1 = at(0, iu, iv + 1), B0 = at(1, iu, iv), B1 = at(1, iu, iv + 1);
      if (iu === 0) idx.push(T0, B0, B1, T0, B1, T1);
      else idx.push(B0, T0, T1, B0, T1, B1);
    }
  }
  for (let iu = 0; iu < NU; iu++) { // eave skirts
    const T0 = at(0, iu, 0), T1 = at(0, iu + 1, 0), B0 = at(1, iu, 0), B1 = at(1, iu + 1, 0);
    idx.push(T0, T1, B1, T0, B1, B0);
    const U0 = at(0, iu, NV), U1 = at(0, iu + 1, NV), V0 = at(1, iu, NV), V1 = at(1, iu + 1, NV);
    idx.push(U1, U0, V0, U1, V0, V1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  b.add(geo, color);
}

export function tongkonan(b: Batch): void {
  b.box(0.9, 0.06, 0.62, '#7fa86a', { y: 0.03 }); // valley floor
  for (const x of [-0.14, 0.14]) for (const z of [-0.1, 0.1]) {
    b.cyl(0.028, 0.033, 0.22, 6, WOOD_D, { x, y: 0.17, z }); // stilts
  }
  b.box(0.44, 0.22, 0.3, '#6e4a30', { y: 0.38 }); // hull body
  b.box(0.46, 0.045, 0.32, RED_D, { y: 0.49 }); // painted band
  b.box(0.2, 0.12, 0.02, DARK, { y: 0.37, z: 0.155 }); // door
  saddleRoof(b, '#4a3a2c');
  for (const s of [-1, 1]) { // horn finials on the upswept tips
    b.cone(0.035, 0.12, 6, GOLD, { x: s * 0.42, y: 0.93, z: 0, rz: -s * 0.5 });
  }
}

export function purabali(b: Batch): void {
  b.cyl(0.48, 0.52, 0.05, 12, '#4a8fa8', { y: 0.025 }); // lake base
  b.cyl(0.3, 0.34, 0.1, 10, STONE, { y: 0.1 }); // isle plinth
  b.box(0.17, 0.56, 0.17, '#a34a33', { y: 0.43 }); // red wall core
  let w = 0.42, y = 0.2; // eleven thatch tiers, one vertical axis, shrinking up
  for (let i = 0; i < 11; i++) {
    b.box(w, 0.028, w, i % 2 ? '#38291a' : '#2b2318', { y });
    if (i % 3 === 2) b.box(w * 0.62, 0.018, w * 0.62, GOLD, { y: y + 0.023 });
    y += 0.062; w *= 0.93;
  }
  b.cyl(0.012, 0.012, 0.1, 6, GOLD, { y: y + 0.05 }); // crown spire
  b.sph(0.02, GOLD, 6, 5, { y: y + 0.1 });
  for (const s of [-1, 1]) { // split gate in front
    b.box(0.09, 0.24, 0.1, STONE_D, { x: s * 0.13, y: 0.22, z: 0.42 });
    b.box(0.07, 0.13, 0.08, STONE_D, { x: s * 0.13, y: 0.4, z: 0.42 });
    b.box(0.05, 0.07, 0.06, STONE_D, { x: s * 0.13, y: 0.5, z: 0.42 });
  }
}

export function residency(b: Batch): void {
  b.box(0.7, 0.07, 0.55, '#8a9a7a', { y: 0.035 }); // hill lawn
  b.box(0.46, 0.26, 0.34, CREAM, { y: 0.2 }); // ground floor
  b.box(0.46, 0.22, 0.34, '#a8563c', { y: 0.44 }); // timber upper floor
  for (let i = 0; i < 6; i++) { // verandah posts across the front
    b.cyl(0.018, 0.018, 0.24, 6, WHITE, { x: -0.2 + i * 0.08, y: 0.19, z: 0.24 });
  }
  b.box(0.48, 0.04, 0.14, WHITE, { y: 0.33, z: 0.24 }); // verandah roof
  b.box(0.48, 0.04, 0.02, WHITE, { y: 0.26, z: 0.3 }); // rail
  for (let i = 0; i < 4; i++) { // upper windows with white frames
    b.box(0.07, 0.1, 0.02, WHITE, { x: -0.15 + i * 0.1, y: 0.44, z: 0.175 });
    b.box(0.05, 0.08, 0.025, DARK, { x: -0.15 + i * 0.1, y: 0.44, z: 0.175 });
  }
  for (const s of [-1, 1]) { // pitched tin roof
    b.box(0.56, 0.04, 0.26, '#5a6e5a', { y: 0.62, z: s * 0.11, rx: s * 0.55 });
  }
  b.box(0.06, 0.14, 0.06, BRICK, { x: 0.15, y: 0.66 }); // chimney
  b.box(0.14, 0.05, 0.2, STONE, { y: 0.025, z: 0.36 }); // steps
}

export function osungrove(b: Batch): void {
  b.box(0.8, 0.07, 0.6, '#8a7a5a', { y: 0.035 }); // grove floor
  for (const s of [-1, 1]) { // sculpted pillars: stacked swelling rings
    b.cyl(0.11, 0.13, 0.1, 9, TERRA, { x: s * 0.24, y: 0.12 });
    b.cyl(0.085, 0.11, 0.16, 9, TERRA, { x: s * 0.24, y: 0.25 });
    b.sph(0.1, TERRA, 9, 6, { x: s * 0.24, y: 0.38, sy: 0.9 });
    b.sph(0.05, DARK, 7, 5, { x: s * 0.24, y: 0.47 }); // head knob
  }
  b.box(0.72, 0.12, 0.16, TERRA, { y: 0.56 }); // lintel beam
  for (let i = 0; i < 5; i++) { // relief studs along the beam
    b.sph(0.045, '#c98a5a', 7, 5, { x: -0.28 + i * 0.14, y: 0.56, z: 0.09 });
  }
  b.box(0.34, 0.34, 0.04, DARK, { y: 0.28, z: 0 }); // passage shadow
  b.cyl(0.15, 0.15, 0.06, 9, TERRA, { y: 0.03, z: 0 }); // worn sill
  for (const s of [-1, 1]) { // talking drums flanking the gate
    b.cyl(0.07, 0.05, 0.16, 8, WOOD, { x: s * 0.42, y: 0.15, z: 0.1, rz: s * 0.25 });
    b.cyl(0.075, 0.075, 0.02, 8, CREAM, { x: s * 0.445, y: 0.22, z: 0.1, rz: s * 0.25 });
  }
}

export function carnival(b: Batch): void {
  const PLUME = ['#e0408a', '#f2c13c', '#3fb86a', '#3f8ac8', '#e06a2a'];
  b.box(0.5, 0.1, 0.24, '#2a7a8c', { y: 0.12 }); // float hull
  b.box(0.56, 0.04, 0.3, GOLD, { y: 0.19 }); // deck trim
  for (const s of [-1, 1]) { // canopy poles + striped canopy
    b.cyl(0.02, 0.02, 0.4, 6, WOOD_D, { x: s * 0.18, y: 0.4, z: 0 });
  }
  b.box(0.5, 0.04, 0.34, '#e0408a', { y: 0.61 }); // canopy
  b.box(0.52, 0.05, 0.08, '#f2c13c', { y: 0.58, z: 0.14 });
  for (let i = 0; i < 8; i++) { // feather fan across the back
    const a = (i / 7 - 0.5) * 1.6;
    b.cone(0.045, 0.34, 6, PLUME[i % PLUME.length]!, {
      x: Math.sin(a) * 0.3, y: 0.62, z: -0.12, rz: -Math.sin(a) * 0.55,
    });
  }
  b.sph(0.07, '#8c5a2e', 8, 6, { y: 0.32, sy: 1.1 }); // dancer torso
  b.sph(0.05, '#8c5a2e', 8, 6, { y: 0.44 }); // head
  for (const s of [-1, 1]) { // big wheels
    b.cyl(0.09, 0.09, 0.04, 10, DARK, { x: s * 0.15, y: 0.09, z: 0.14, rx: Math.PI / 2 });
    b.cyl(0.09, 0.09, 0.04, 10, DARK, { x: s * 0.15, y: 0.09, z: -0.14, rx: Math.PI / 2 });
  }
}

export function kanogate(b: Batch): void {
  b.box(0.9, 0.07, 0.5, '#c2a06e', { y: 0.035 }); // dusty forecourt
  for (const s of [-1, 1]) { // adobe towers with white patterned bands
    b.box(0.24, 0.62, 0.3, MUD, { x: s * 0.28, y: 0.38 });
    b.box(0.26, 0.06, 0.32, CREAM, { x: s * 0.28, y: 0.5 });
    b.box(0.26, 0.06, 0.32, CREAM, { x: s * 0.28, y: 0.28 });
    for (let i = 0; i < 3; i++) { // crenellation
      b.box(0.07, 0.07, 0.3, MUD, { x: s * 0.28 - 0.08 + i * 0.08, y: 0.72 });
    }
  }
  b.box(0.34, 0.18, 0.3, MUD, { y: 0.6 }); // lintel over the arch
  b.box(0.2, 0.44, 0.05, DARK, { y: 0.29, z: 0.13 }); // gate passage
  b.cyl(0.1, 0.1, 0.05, 8, DARK, { y: 0.51, z: 0.13, rx: Math.PI / 2 });
  for (const s of [-1, 1]) { // patterned side walls stepping out
    b.box(0.2, 0.3, 0.24, MUD, { x: s * 0.5, y: 0.22, z: -0.05, ry: s * 0.3 });
    b.box(0.21, 0.05, 0.25, CREAM, { x: s * 0.5, y: 0.3, z: -0.05, ry: s * 0.3 });
  }
}

export function harargate(b: Batch): void {
  const TEAL = '#2a8a8c', SUN = '#f2c13c';
  b.box(0.85, 0.07, 0.55, '#c2a06e', { y: 0.035 }); // lane
  b.box(0.3, 0.55, 0.28, TEAL, { x: -0.26, y: 0.345 }); // painted towers
  b.box(0.3, 0.55, 0.28, SUN, { x: 0.26, y: 0.345 });
  b.box(0.32, 0.07, 0.3, WHITE, { x: -0.26, y: 0.58 }); // white caps
  b.box(0.32, 0.07, 0.3, WHITE, { x: 0.26, y: 0.58 });
  b.box(0.3, 0.14, 0.28, TEAL, { y: 0.56 }); // lintel
  b.box(0.32, 0.05, 0.3, SUN, { y: 0.65 }); // sun-yellow crown
  b.box(0.2, 0.4, 0.05, DARK, { y: 0.27, z: 0.12 }); // passage
  b.cyl(0.1, 0.1, 0.05, 8, DARK, { y: 0.47, z: 0.12, rx: Math.PI / 2 });
  for (let i = 0; i < 4; i++) { // painted merlons, alternating colours
    b.box(0.07, 0.07, 0.28, i % 2 ? WHITE : SUN, { x: -0.12 + i * 0.08, y: 0.71 });
  }
  b.box(0.14, 0.3, 0.2, '#e0705a', { x: -0.44, y: 0.22, z: -0.1 }); // alley houses
  b.box(0.12, 0.24, 0.18, '#3f8ac8', { x: 0.44, y: 0.19, z: -0.12 });
}

export function konso(b: Batch): void {
  b.cyl(0.48, 0.52, 0.12, 12, STONE_D, { y: 0.06 }); // terrace one
  b.cyl(0.36, 0.4, 0.12, 12, STONE, { y: 0.18 }); // terrace two
  b.cyl(0.24, 0.28, 0.12, 10, STONE_D, { y: 0.3 }); // terrace three
  for (const [x, z, s] of [[-0.1, 0.05, 1], [0.14, -0.08, 0.8]] as const) { // thatched towers
    b.cyl(0.09 * s, 0.1 * s, 0.18, 8, MUD, { x, y: 0.45, z });
    b.cone(0.14 * s, 0.3 * s, 8, '#d9b96a', { x, y: 0.69, z }); // tall thatch cap
    b.cone(0.02, 0.07, 5, WOOD_D, { x, y: 0.87 * s + 0.1, z });
  }
  b.cyl(0.015, 0.02, 0.4, 6, WOOD_D, { x: 0.02, y: 0.56, z: 0.14 }); // waka pole
  b.sph(0.03, WOOD_D, 6, 5, { x: 0.02, y: 0.77, z: 0.14 });
  b.sph(0.06, LEAF, 7, 5, { x: -0.3, y: 0.4, z: -0.15, sy: 0.8 }); // moringa tree
  b.cyl(0.018, 0.025, 0.2, 6, WOOD_D, { x: -0.3, y: 0.28, z: -0.15 });
}

export const ISLANDS_NAMES: Record<string, string> = {
  rumahgadang: 'Rumah Gadang',
  tongkonan: 'Tongkonan',
  purabali: 'Pura Bali Meru',
  residency: 'Ziarat Residency',
  osungrove: 'Osun Grove Gate',
  carnival: 'Carnival Float',
  kanogate: 'Kano Gate',
  harargate: 'Harar Gate',
  konso: 'Konso Terraces',
};

export const islandsBuilders: Record<string, (b: Batch) => void> = {
  rumahgadang, tongkonan, purabali, residency, osungrove,
  carnival, kanogate, harargate, konso,
};
