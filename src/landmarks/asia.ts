import * as THREE from 'three';
import { Batch, mat4 } from './parts.ts';

// Round-3 Asian landmarks. Same rules as south.ts: chunky primitives, low
// segments, roughly unit-tall and centred; finish() normalises exactly.

const SAND = '#c9a06a', CREAM = '#e8d5ae', RED = '#a34a33', RED_D = '#7e3524';
const DARK = '#4a2c22', GOLD = '#d9a441', LEAF = '#3d7a57', LEAF_D = '#2f6b4a';
const WOOD = '#7a5230', WOOD_D = '#54371e', STONE = '#9a8f7d', STONE_D = '#6f6355';
const GRANITE = '#a87658', WATER = '#4a8fa8', WHITE = '#f4ecdc', CHAR = '#3a3a3e';

export function karst(b: Batch): void {
  b.box(0.95, 0.07, 0.55, '#5f9fb5', { y: 0.035 }); // Li river strip
  const hills: [number, number, number, number][] = [ // x, z, radius, height
    [-0.3, -0.04, 0.15, 0.62], [-0.02, -0.09, 0.19, 0.86],
    [0.27, -0.04, 0.14, 0.58], [0.09, 0.13, 0.11, 0.42],
  ];
  const ROCK = ['#7d8f86', '#75897f', '#81937f', '#6e8474'];
  hills.forEach(([x, z, r, h], i) => {
    const y = 0.02 + h / 2; // loaf bottom tucked into the river
    b.sph(r, ROCK[i % ROCK.length]!, 10, 8, { x, y, z, sy: h / (2 * r) });
    b.sph(r * 0.66, LEAF, 8, 6, { x, y: 0.02 + h - r * 0.3, z, sy: 0.75 });
  });
  b.box(0.17, 0.03, 0.06, WOOD_D, { x: -0.08, y: 0.085, z: 0.17 }); // sampan hull
  b.cone(0.03, 0.05, 5, WOOD_D, { x: 0.02, y: 0.095, z: 0.17, rz: -Math.PI / 2 });
  b.cyl(0.015, 0.02, 0.07, 5, '#8c5a2e', { x: -0.1, y: 0.13, z: 0.17 }); // fisher
  b.cone(0.035, 0.028, 6, '#d9b96a', { x: -0.1, y: 0.18, z: 0.17 }); // straw hat
}

export function bulanddarwaza(b: Batch): void {
  const SAND_R = '#b4633a';
  b.box(0.9, 0.08, 0.6, SAND, { y: 0.04 }); // steps terrace
  for (const sx of [-1, 1]) {
    b.box(0.26, 0.68, 0.3, SAND_R, { x: sx * 0.27, y: 0.42, z: 0 }); // pylons
    b.box(0.3, 0.06, 0.34, CREAM, { x: sx * 0.27, y: 0.79, z: 0 }); // cap
    b.dome(0.07, 0.11, CREAM, 8, { x: sx * 0.27, y: 0.82, z: 0 }); // chhatri
  }
  b.box(0.82, 0.14, 0.3, SAND_R, { y: 0.72, z: 0 }); // lintel band
  b.box(0.3, 0.4, 0.05, DARK, { y: 0.32, z: 0.13 }); // gate passage
  b.cyl(0.15, 0.15, 0.05, 10, DARK, { y: 0.52, z: 0.13, rx: Math.PI / 2 }); // arch crown
  b.box(0.2, 0.1, 0.32, CREAM, { y: 0.85, z: 0 }); // centre kiosk
  b.dome(0.09, 0.12, CREAM, 8, { y: 0.9, z: 0 });
  b.cone(0.015, 0.05, 6, GOLD, { y: 1.0, z: 0 });
}

export function brihadisvara(b: Batch): void {
  b.box(0.8, 0.08, 0.8, STONE_D, { y: 0.04 }); // court plinth
  let w = 0.56, y = 0.08; // 13-tier vimana read as six chunky steps
  for (let i = 0; i < 6; i++) {
    b.box(w, 0.11, w, GRANITE, { y: y + 0.055 });
    b.box(w + 0.02, 0.025, w + 0.02, CREAM, { y: y + 0.11 });
    w -= 0.07; y += 0.115;
  }
  b.cyl(0.1, 0.1, 0.07, 8, GRANITE, { y: y + 0.035 }); // cupola drum
  b.dome(0.1, 0.09, GOLD, 10, { y: y + 0.07 });
  b.cone(0.012, 0.05, 6, GOLD, { y: y + 0.19 });
  b.box(0.24, 0.2, 0.3, GRANITE, { y: 0.18, z: 0.33 }); // mandapa hall
  b.box(0.28, 0.05, 0.34, CREAM, { y: 0.3, z: 0.33 });
  b.box(0.1, 0.14, 0.04, DARK, { y: 0.15, z: 0.47 }); // door
  for (const sx of [-1, 1]) { // Nandi pavilion + dwarf shrine
    b.box(0.12, 0.1, 0.12, GRANITE, { x: sx * 0.3, y: 0.13, z: 0.3 });
    b.dome(0.06, 0.07, CREAM, 8, { x: sx * 0.3, y: 0.18, z: 0.3 });
  }
}

export function mogao(b: Batch): void {
  const CLIFF = '#b98d5f', STRATA = '#a1764e';
  b.box(0.7, 0.92, 0.3, CLIFF, { y: 0.46, z: -0.18 }); // cliff face
  for (let i = 0; i < 4; i++) {
    b.box(0.72, 0.03, 0.02, STRATA, { y: 0.2 + i * 0.2, z: -0.02 }); // strata seams
  }
  let w = 0.34; // nine-storey red temple facade pinned to the cliff
  for (let i = 0; i < 9; i++) {
    const y = 0.06 + i * 0.095;
    b.box(w, 0.075, 0.1, RED, { y, z: 0.05 });
    b.box(w + 0.06, 0.02, 0.16, CHAR, { y: y + 0.048, z: 0.05 }); // eave
    b.box(0.07, 0.05, 0.02, DARK, { y, z: 0.105 }); // cave door
    w *= 0.96;
  }
  b.box(0.12, 0.05, 0.12, GOLD, { y: 0.94, z: 0.05 }); // crown
  b.box(0.24, 0.06, 0.2, SAND, { y: 0.03, z: 0.2 }); // forecourt
}

export function leifeng(b: Batch): void {
  b.cyl(0.4, 0.44, 0.1, 8, STONE, { y: 0.05 }); // octagonal stone base
  let w = 0.3, y = 0.1; // five octagonal tiers, brown walls + dark eaves
  for (let i = 0; i < 5; i++) {
    b.cyl(w, w + 0.015, 0.13, 8, WOOD, { y: y + 0.065 });
    b.box(0.07, 0.09, 0.02, DARK, { y: y + 0.065, z: w + 0.005 }); // door
    b.cone(w + 0.12, 0.07, 8, CHAR, { y: y + 0.165 }); // flared eave
    w *= 0.86; y += 0.17;
  }
  b.cyl(0.015, 0.015, 0.12, 6, GOLD, { y: y + 0.06 }); // spire
  b.sph(0.025, GOLD, 6, 5, { y: y + 0.12 });
}

export function paharpurvihara(b: Batch): void {
  const BRICK = '#9a4a30', BAND = '#e8d5ae';
  b.box(0.9, 0.07, 0.9, '#7a6a55', { y: 0.035 }); // ground court
  let w = 0.66, y = 0.07; // stepped cruciform mass, four shrinking terraces
  for (let i = 0; i < 4; i++) {
    b.box(w, 0.13, w, BRICK, { y: y + 0.065 });
    b.box(w + 0.03, 0.03, w + 0.03, BAND, { y: y + 0.13 });
    b.box(0.1, 0.14, 0.02, DARK, { y: y + 0.07, z: w / 2 }); // cell door
    w -= 0.12; y += 0.145;
  }
  b.bell(0.09, 0.2, CREAM, 10, { y }); // central stupa
  b.cyl(0.015, 0.015, 0.08, 6, GOLD, { y: y + 0.22 });
  for (const [sx, sz] of [[-0.32, 0.32], [0.32, 0.32], [0, -0.32]] as const) { // corner shrines
    b.box(0.12, 0.12, 0.12, BRICK, { x: sx, y: 0.13, z: sz });
  }
  b.box(0.14, 0.03, 0.4, BAND, { y: 0.2, z: 0.3, rx: -0.35 }); // stair ramp
}

export function teagarden(b: Batch): void {
  const R = 0.5, SY = 0.55;
  b.cyl(0.56, 0.59, 0.05, 16, '#8a7a5a', { y: 0.025 }); // earth plate
  b.add( // hill: top hemisphere only, flat on the ground
    new THREE.SphereGeometry(R, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2),
    LEAF_D, mat4({ y: 0.05, sy: SY }),
  );
  const domeY = (r: number): number => 0.05 + SY * Math.sqrt(Math.max(0.001, R * R - r * r));
  for (let i = 0; i < 6; i++) { // six concentric raised hedge rows
    const r = 0.09 + i * 0.062;
    b.add(new THREE.TorusGeometry(r, 0.028, 5, 26),
      i % 2 ? LEAF : '#4a8f57', mat4({ y: domeY(r) - 0.008, rx: Math.PI / 2 }));
  }
  const trees: [number, number][] = [[0.5, 0.33], [2.4, 0.36], [4.4, 0.3]]; // angle, radius
  for (const [a, r] of trees) {
    const x = Math.cos(a) * r, z = Math.sin(a) * r, g = domeY(Math.hypot(x, z));
    b.cyl(0.018, 0.024, 0.2, 6, WOOD_D, { x, y: g + 0.1, z });
    b.sph(0.1, LEAF, 8, 6, { x, y: g + 0.24, z, sy: 0.7 });
  }
  b.box(0.1, 0.08, 0.08, WOOD, { x: 0.44, y: 0.09, z: 0.26 }); // picker hut
  b.cone(0.095, 0.06, 4, RED, { x: 0.44, y: 0.16, z: 0.26, ry: Math.PI / 4 });
}

export function kalammosque(b: Batch): void {
  b.box(0.7, 0.08, 0.5, STONE, { y: 0.04 }); // stone plinth
  b.box(0.5, 0.3, 0.34, WOOD, { y: 0.23 }); // carved wooden hall
  for (let i = 0; i < 5; i++) { // carved pillar strips on the front
    b.box(0.035, 0.28, 0.02, WOOD_D, { x: -0.2 + i * 0.1, y: 0.23, z: 0.175 });
  }
  b.box(0.1, 0.2, 0.03, DARK, { y: 0.18, z: 0.175 }); // door
  for (const s of [-1, 1]) { // pitched cedar roof, two slabs + gable
    b.box(0.62, 0.04, 0.24, WOOD_D, { y: 0.44, z: s * 0.1, rx: s * 0.5 });
  }
  b.box(0.56, 0.05, 0.06, GOLD, { y: 0.53 }); // ridge beam
  b.box(0.12, 0.42, 0.12, CREAM, { x: 0.32, y: 0.29 }); // slim minaret
  b.box(0.16, 0.04, 0.16, WOOD_D, { x: 0.32, y: 0.5 });
  b.dome(0.07, 0.09, WOOD_D, 8, { x: 0.32, y: 0.52 });
}

export function mohenjodaro(b: Batch): void {
  const BRICK = '#9a5a38';
  b.box(0.9, 0.07, 0.7, '#c2a06e', { y: 0.035 }); // baked-earth court
  b.box(0.5, 0.14, 0.34, BRICK, { y: 0.14, z: 0.12 }); // bath rim
  b.box(0.4, 0.1, 0.24, WATER, { y: 0.15, z: 0.12 }); // still blue water
  for (const s of [-1, 1]) { // bath steps down at both ends
    b.box(0.08, 0.08, 0.2, BRICK, { x: s * 0.17, y: 0.11, z: 0.12 });
  }
  b.cyl(0.2, 0.23, 0.14, 12, BRICK, { y: 0.14, z: -0.22 }); // stupa drum
  b.dome(0.19, 0.22, '#c9a06a', 12, { y: 0.21, z: -0.22 }); // stupa mound
  b.box(0.16, 0.1, 0.02, DARK, { y: 0.12, z: -0.01 }); // drain arch
  b.box(0.2, 0.18, 0.16, BRICK, { x: -0.32, y: 0.16 }); // ruin wall stub
  b.cyl(0.025, 0.035, 0.3, 6, WOOD_D, { x: 0.34, y: 0.22, rz: 0.12 }); // date palm
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    b.cone(0.035, 0.16, 5, LEAF, { x: 0.34 + Math.cos(a) * 0.07, y: 0.4, z: Math.sin(a) * 0.07, rz: Math.cos(a) * 0.9, rx: -Math.sin(a) * 0.9 });
  }
}

export const ASIA_NAMES: Record<string, string> = {
  karst: 'Karst Peaks',
  bulanddarwaza: 'Buland Darwaza',
  brihadisvara: 'Brihadisvara Temple',
  mogao: 'Mogao Caves',
  leifeng: 'Leifeng Pagoda',
  paharpurvihara: 'Paharpur Vihara',
  teagarden: 'Tea Garden',
  kalammosque: 'Kalam Mosque',
  mohenjodaro: 'Mohenjo-daro',
};

export const asiaBuilders: Record<string, (b: Batch) => void> = {
  karst, bulanddarwaza, brihadisvara, mogao, leifeng,
  paharpurvihara, teagarden, kalammosque, mohenjodaro,
};
