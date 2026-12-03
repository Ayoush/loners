import { Batch } from './parts.ts';

// Round-3 Americas / Russia landmarks. Same rules: chunky primitives, low
// segments, roughly unit-tall and centred; finish() normalises exactly.

const CREAM = '#e8d5ae', RED = '#b84a3a', RED_D = '#7e3524', DARK = '#4a2c22';
const GOLD = '#d9a441', LEAF = '#3d7a57', LEAF_D = '#2f6b4a', WOOD = '#7a5230';
const WOOD_D = '#54371e', STONE = '#9a8f7d', STONE_D = '#6f6355';
const WHITE = '#f4ecdc', WATER = '#4a8fa8', CHAR = '#3a3a3e';

export function delicatearch(b: Batch): void {
  const ROCK = '#cf6a38', BASE = '#b4502e';
  b.box(0.85, 0.1, 0.45, BASE, { y: 0.05 }); // slickrock slab
  b.box(0.5, 0.12, 0.34, BASE, { x: -0.1, y: 0.15, ry: 0.15 }); // layered fin
  // one asymmetric sweep: thick tall leg left, thinning to a short leg right
  const pts: [number, number][] = [
    [-0.32, 0.1], [-0.32, 0.38], [-0.24, 0.58], [-0.08, 0.7],
    [0.1, 0.64], [0.24, 0.48], [0.3, 0.28], [0.3, 0.12],
  ];
  const rad = [0.13, 0.12, 0.095, 0.075, 0.06, 0.048, 0.042, 0.04];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i]!, p1 = pts[i + 1]!;
    const dx = p1[0] - p0[0], dy = p1[1] - p0[1];
    b.cyl(rad[i + 1]!, rad[i]!, Math.hypot(dx, dy) * 1.15, 9, ROCK,
      { x: (p0[0] + p1[0]) / 2, y: (p0[1] + p1[1]) / 2, rz: Math.atan2(-dx, dy) });
  }
  for (let i = 0; i < pts.length; i++) {
    b.sph(rad[i]!, ROCK, 9, 7, { x: pts[i]![0], y: pts[i]![1] });
  }
  b.box(0.24, 0.2, 0.2, BASE, { x: -0.32, y: 0.2 }); // roots the thick leg
  b.box(0.15, 0.12, 0.15, BASE, { x: 0.3, y: 0.16 }); // roots the thin leg
}

export function barn(b: Batch): void {
  b.box(0.8, 0.06, 0.7, '#7fa86a', { y: 0.03 }); // pasture slab
  b.box(0.5, 0.34, 0.4, RED, { y: 0.23 }); // red barn body
  for (const s of [-1, 1]) { // gambrel roof: steep lower slabs, shallow caps
    b.box(0.56, 0.04, 0.46, '#e8e2d4', { y: 0.47, z: s * 0.13, rx: s * 0.9 });
    b.box(0.56, 0.04, 0.3, '#e8e2d4', { y: 0.6, z: s * 0.05, rx: s * 0.25 });
  }
  b.box(0.14, 0.2, 0.03, WHITE, { y: 0.16, z: 0.205 }); // door with X brace
  b.box(0.12, 0.03, 0.035, RED, { y: 0.16, z: 0.205, rz: 0.6 });
  b.box(0.12, 0.03, 0.035, RED, { y: 0.16, z: 0.205, rz: -0.6 });
  b.box(0.1, 0.08, 0.1, WHITE, { y: 0.68 }); // cupola
  b.cone(0.08, 0.07, 4, RED_D, { y: 0.755, ry: Math.PI / 4 });
  b.cyl(0.11, 0.11, 0.42, 10, STONE, { x: 0.36, y: 0.27 }); // silo
  b.dome(0.11, 0.12, RED_D, 10, { x: 0.36, y: 0.48 });
  b.cyl(0.07, 0.07, 0.14, 8, GOLD, { x: -0.32, y: 0.13, z: 0.22, rz: Math.PI / 2 }); // hay bale
}

export function lighthouse(b: Batch): void {
  b.cyl(0.4, 0.46, 0.1, 10, STONE_D, { y: 0.05 }); // rock platform
  b.box(0.5, 0.05, 0.5, '#7fa86a', { y: 0.025 }); // grass skirt
  b.cyl(0.16, 0.2, 0.3, 12, WHITE, { y: 0.25 }); // tapered tower, white...
  b.cyl(0.145, 0.165, 0.12, 12, RED, { y: 0.4 }); // ...with red bands
  b.cyl(0.125, 0.145, 0.12, 12, WHITE, { y: 0.52 });
  b.cyl(0.11, 0.125, 0.1, 12, RED, { y: 0.62 });
  b.cyl(0.15, 0.15, 0.03, 12, CHAR, { y: 0.69 }); // gallery
  b.cyl(0.09, 0.09, 0.12, 8, CHAR, { y: 0.77 }); // lamp room
  b.box(0.1, 0.08, 0.02, '#bfe8f2', { y: 0.77, z: 0.085 }); // lamp glass
  b.cone(0.12, 0.09, 8, RED, { y: 0.875 }); // cap
  b.sph(0.02, GOLD, 6, 5, { y: 0.93 });
  b.box(0.09, 0.14, 0.03, DARK, { y: 0.17, z: 0.19 }); // door
}

export function iguacufalls(b: Batch): void {
  const BASALT = '#474f45', JUNGLE = '#2f6b4a';
  b.box(0.95, 0.07, 0.9, WATER, { y: 0.035 }); // plunge pool
  b.box(0.72, 0.6, 0.2, BASALT, { y: 0.37, z: -0.3 }); // back wall
  for (const s of [-1, 1]) { // side arms reaching forward: the horseshoe
    b.box(0.2, 0.52, 0.5, BASALT, { x: s * 0.35, y: 0.33, z: -0.06, ry: -s * 0.2 });
    b.box(0.24, 0.09, 0.54, JUNGLE, { x: s * 0.35, y: 0.635, z: -0.06, ry: -s * 0.2 });
  }
  b.box(0.78, 0.09, 0.26, JUNGLE, { y: 0.715, z: -0.3 }); // jungle on top
  for (let i = 0; i < 5; i++) { // leafy blobs along the lip
    b.sph(0.07, LEAF, 7, 5, { x: -0.3 + i * 0.15, y: 0.78, z: -0.3, sy: 0.7 });
  }
  const backs = [-0.24, -0.08, 0.08, 0.24];
  for (const x of backs) { // four wide curtains leaning out to catch the light
    b.box(0.13, 0.52, 0.025, WHITE, { x, y: 0.37, z: -0.1, rx: -0.45 });
    b.sph(0.055, WHITE, 7, 5, { x, y: 0.1, z: -0.02, sy: 0.5 }); // foam
  }
  for (const s of [-1, 1]) { // one front-facing curtain on each arm
    b.box(0.13, 0.44, 0.025, WHITE, { x: s * 0.27, y: 0.35, z: 0.0, rx: -0.45 });
    b.sph(0.055, WHITE, 7, 5, { x: s * 0.23, y: 0.1, z: 0.06, sy: 0.5 });
  }
  b.sph(0.07, WHITE, 7, 5, { x: -0.05, y: 0.12, z: 0.14, sy: 0.6 }); // mist
  b.sph(0.05, WHITE, 7, 5, { x: 0.14, y: 0.1, z: 0.2, sy: 0.6 });
  const bow: [string, number][] = [['#e0705a', 0.2], ['#f2c13c', 0.172], ['#3f8ac8', 0.144]];
  for (const [c, r] of bow) { // small rainbow arc standing in the spray
    const pts: [number, number, number][] = [];
    for (let i = 0; i <= 8; i++) {
      const a = (i / 8) * Math.PI;
      pts.push([0.02 + Math.cos(a) * r, 0.12 + Math.sin(a) * r * 0.9, 0.24]);
    }
    b.tube(pts, 0.011, c, 12);
  }
}

export function pelourinho(b: Batch): void {
  const PASTEL: string[] = ['#e0705a', '#f2c13c', '#3f8ac8'];
  b.box(0.9, 0.07, 0.6, '#b0a08a', { y: 0.035 }); // cobbled street
  for (let i = 0; i < 3; i++) { // row of pastel houses, stepped heights
    const x = -0.3 + i * 0.22, h = 0.34 - Math.abs(i - 1) * 0.05;
    b.box(0.2, h, 0.3, PASTEL[i]!, { x, y: 0.07 + h / 2, z: 0.08 });
    b.box(0.22, 0.04, 0.32, WHITE, { x, y: 0.07 + h, z: 0.08 }); // cornice
    b.cone(0.16, 0.1, 4, RED_D, { x, y: 0.14 + h, z: 0.08, ry: Math.PI / 4 });
    b.box(0.06, 0.09, 0.02, WHITE, { x, y: 0.2, z: 0.235 }); // windows
    b.box(0.04, 0.07, 0.025, DARK, { x, y: 0.2, z: 0.235 });
  }
  b.box(0.2, 0.52, 0.32, '#3f6ac0', { x: 0.32, y: 0.33, z: -0.05 }); // blue church
  b.box(0.22, 0.06, 0.34, WHITE, { x: 0.32, y: 0.6, z: -0.05 });
  for (const s of [-1, 1]) { // twin bell towers
    b.box(0.07, 0.2, 0.1, '#3f6ac0', { x: 0.32 + s * 0.06, y: 0.72, z: -0.05 });
    b.dome(0.045, 0.07, WHITE, 7, { x: 0.32 + s * 0.06, y: 0.82, z: -0.05 });
  }
  b.box(0.03, 0.07, 0.03, GOLD, { x: 0.32, y: 0.68, z: -0.05 }); // cross
  b.box(0.07, 0.02, 0.03, GOLD, { x: 0.32, y: 0.69, z: -0.05 });
}

export function teatroamazonas(b: Batch): void {
  b.box(0.7, 0.08, 0.55, '#c2a06e', { y: 0.04 }); // plaza
  b.box(0.55, 0.3, 0.4, '#e8b8c0', { y: 0.23 }); // pink opera hall
  b.box(0.57, 0.05, 0.42, CREAM, { y: 0.4 }); // cornice
  for (let i = 0; i < 5; i++) { // arched windows around the hall
    b.box(0.06, 0.14, 0.02, DARK, { x: -0.2 + i * 0.1, y: 0.22, z: 0.205 });
    b.cyl(0.03, 0.03, 0.02, 7, DARK, { x: -0.2 + i * 0.1, y: 0.29, z: 0.205, rx: Math.PI / 2 });
  }
  b.box(0.12, 0.2, 0.03, DARK, { y: 0.18, z: 0.205 }); // grand door
  b.cyl(0.17, 0.19, 0.08, 12, CREAM, { y: 0.46 }); // drum
  b.dome(0.17, 0.24, '#2a8a9c', 14, { y: 0.5 }, 0.25); // mosaic dome
  for (let i = 0; i < 6; i++) { // gold mosaic ribs
    const a = (i / 6) * Math.PI * 2;
    b.box(0.02, 0.2, 0.02, GOLD, {
      x: Math.cos(a) * 0.13, y: 0.6, z: Math.sin(a) * 0.13, rz: -Math.cos(a) * 0.5, rx: Math.sin(a) * 0.5,
    });
  }
  b.sph(0.02, GOLD, 6, 5, { y: 0.76 });
  for (const s of [-1, 1]) { // flag poles
    b.cyl(0.008, 0.008, 0.3, 5, WOOD_D, { x: s * 0.24, y: 0.55, z: 0.15 });
    b.box(0.06, 0.04, 0.01, RED, { x: s * 0.21, y: 0.67, z: 0.15 });
  }
}

export function stbasil(b: Batch): void {
  const DOME: string[] = ['#c8443a', '#3d7a57', '#2f5aa8', '#d9a441', '#e0705a', '#2a8a9c', '#f4ecdc', '#7a4a8c', '#3fb86a'];
  b.box(0.62, 0.3, 0.5, RED, { y: 0.15 }); // red-brick base
  b.box(0.64, 0.06, 0.52, WHITE, { y: 0.33 }); // white cornice band
  for (const [x, z] of [[-0.2, -0.15], [0, -0.15], [0.2, -0.15], [-0.2, 0.15], [0.2, 0.15]] as const) {
    b.box(0.08, 0.16, 0.02, DARK, { x, y: 0.15, z: z > 0 ? z + 0.16 : z - 0.16 }); // arcade niches
  }
  const spots: [number, number, number, number][] = [ // nine drums, centre tallest
    [0, 0, 0.11, 0.34], [-0.22, -0.14, 0.08, 0.24], [0.22, -0.14, 0.08, 0.24],
    [-0.22, 0.14, 0.08, 0.24], [0.22, 0.14, 0.08, 0.24],
    [-0.11, 0, 0.07, 0.28], [0.11, 0, 0.07, 0.28], [0, -0.2, 0.07, 0.26], [0, 0.2, 0.07, 0.26],
  ];
  spots.forEach(([x, z, r, h], i) => {
    b.cyl(r * 0.8, r * 0.9, 0.1, 8, WHITE, { x, y: 0.41, z }); // drum
    b.dome(r, h, DOME[i]!, 10, { x, y: 0.46, z }, 0.45); // candy onion
    b.cone(0.01, 0.05, 5, GOLD, { x, y: 0.48 + h, z });
  });
}

export function shamanrock(b: Batch): void {
  b.box(0.9, 0.08, 0.8, WATER, { y: 0.04 }); // Baikal slab
  b.cone(0.3, 0.3, 5, '#8a8f96', { x: -0.16, y: 0.23, z: -0.04, ry: 0.4 }); // grey foot
  b.cone(0.21, 0.78, 5, '#efe6d6', { x: -0.16, y: 0.47, z: -0.04, ry: 0.4 }); // tall marble peak
  b.cone(0.16, 0.55, 5, '#d8d2c2', { x: 0.22, y: 0.355, z: 0.08, ry: 1.1 }); // second peak
  const lichen: [number, number, number, number][] = [ // x, y, z, width
    [-0.16, 0.42, 0.078, 0.12], [-0.16, 0.58, 0.033, 0.09], [-0.16, 0.28, 0.112, 0.1],
    [0.22, 0.33, 0.164, 0.08], [0.22, 0.45, 0.13, 0.06],
  ];
  for (const [x, y, z, w] of lichen) { // orange patches pinned to the faces
    b.box(w, 0.05, 0.03, '#d96f2a', { x, y, z, rx: -0.26 });
  }
  b.cyl(0.012, 0.016, 0.4, 6, WOOD_D, { x: 0.38, y: 0.28, z: 0.22 }); // ribbon pole
  const ribbons = ['#2a8ac0', '#e0408a', '#f2c13c', '#3fb86a', '#e8e2d4'];
  ribbons.forEach((c, i) => {
    const s = i % 2 ? -1 : 1;
    b.box(0.1, 0.022, 0.008, c, { x: 0.38 + s * 0.05, y: 0.38 + i * 0.028, z: 0.22, ry: s * 0.3, rz: -s * 0.14 });
  });
  b.sph(0.08, LEAF_D, 7, 5, { x: -0.38, y: 0.1, z: 0.2, sy: 0.5 }); // taiga scrub
}

export const FAR_NAMES: Record<string, string> = {
  delicatearch: 'Delicate Arch',
  barn: 'County Barn',
  lighthouse: 'Lighthouse Key',
  iguacufalls: 'Iguacu Falls',
  pelourinho: 'Pelourinho',
  teatroamazonas: 'Teatro Amazonas',
  stbasil: "St Basil's",
  shamanrock: 'Shaman Rock',
};

export const farBuilders: Record<string, (b: Batch) => void> = {
  delicatearch, barn, lighthouse, iguacufalls,
  pelourinho, teatroamazonas, stbasil, shamanrock,
};
