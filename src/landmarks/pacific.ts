import * as THREE from 'three';
import { Batch, mat4 } from './parts.ts';

// Round-4 Australia + Israel landmarks. Chunky primitives, low segments,
// roughly unit-tall and centred; finish() normalises exactly.

const DARK = '#4a2c22', GOLD = '#d9a441', LEAF = '#3d7a57';
const LEAF_D = '#2f6b4a', STONE = '#9a8f7d', WHITE = '#f4ecdc';
const WATER = '#4a8fa8', SAND = '#c9a06a', WOOD_D = '#54371e';

export function operahouse(b: Batch): void {
  b.cyl(0.5, 0.53, 0.06, 16, WATER, { y: 0.03 }); // harbour water
  b.box(0.62, 0.08, 0.42, '#8a6a48', { y: 0.1 }); // podium
  b.box(0.5, 0.05, 0.3, '#a8825c', { y: 0.165 }); // podium steps
  const shells: [number, number, number, number][] = [ // x, z, size, lean: one fan
    [0.16, -0.02, 0.2, 0.85], [0.0, -0.02, 0.17, 0.8], [-0.15, -0.02, 0.14, 0.75],
  ];
  for (const [x, z, r, lean] of shells) { // white sails: overlapping tilted shells
    b.add(new THREE.SphereGeometry(r, 10, 7), WHITE,
      mat4({ x, y: 0.12 + r * 0.5, z, rz: lean, sx: 0.6, sy: 1.15, sz: 0.9 }));
  }
  for (const s of [-1, 1]) { // side pair of smaller sails
    b.add(new THREE.SphereGeometry(0.09, 8, 6), WHITE,
      mat4({ x: -0.02, y: 0.2, z: s * 0.15, rx: -s * 0.55, sx: 0.6, sy: 1.1, sz: 0.9 }));
  }
  b.box(0.16, 0.1, 0.14, '#a8825c', { x: 0.24, y: 0.2, z: 0.08 }); // entrance block
}

export function uluru(b: Batch): void {
  b.cyl(0.52, 0.55, 0.06, 16, '#c96a3a', { y: 0.03 }); // red sand plain
  b.cyl(0.3, 0.38, 0.3, 12, '#9c3f26', { y: 0.21, sx: 1.6, sz: 0.65 }); // long monolith body
  b.add(new THREE.SphereGeometry(0.3, 14, 7), '#9c3f26', // broad rounded top
    mat4({ y: 0.31, sx: 1.6, sy: 0.3, sz: 0.65 }));
  for (const [x, z] of [[-0.42, 0.2], [0.44, -0.15], [0.1, 0.42]] as const) { // spinifex at the foot
    b.cone(0.05, 0.09, 6, '#7a8a4a', { x, y: 0.1, z });
  }
  for (const s of [-1, 1]) { // desert oaks keep their distance at the base
    b.cyl(0.02, 0.03, 0.22, 6, '#e8e2d4', { x: s * 0.34, y: 0.17, z: -0.32 });
    b.sph(0.09, LEAF_D, 8, 6, { x: s * 0.34, y: 0.32, z: -0.32, sy: 0.7 });
  }
}

export function reef(b: Batch): void {
  b.cyl(0.5, 0.53, 0.06, 16, '#3f9ab5', { y: 0.03 }); // turquoise sea
  b.cyl(0.3, 0.36, 0.09, 12, '#e8d9b0', { x: -0.08, y: 0.06 }); // silica island
  b.sph(0.12, LEAF, 8, 6, { x: -0.2, y: 0.12, z: -0.08, sy: 0.5 }); // island green
  b.cyl(0.025, 0.045, 0.34, 7, WOOD_D, { x: -0.12, y: 0.26, z: -0.05, rz: -0.25 }); // palm trunk
  for (let i = 0; i < 5; i++) { // palm crown
    const a = (i / 5) * Math.PI * 2;
    b.cone(0.045, 0.24, 5, LEAF_D, {
      x: -0.16 + Math.cos(a) * 0.1, y: 0.45, z: -0.05 + Math.sin(a) * 0.1,
      rz: Math.cos(a) * 1.25, rx: -Math.sin(a) * 1.25,
    });
  }
  b.sph(0.035, '#7a5230', 7, 5, { x: -0.16, y: 0.42, z: -0.05 }); // coconuts
  const corals: [number, number, string][] = [ // coral heads in the shallows
    [0.3, 0.25, '#e0705a'], [0.38, 0.05, '#e08ab0'], [0.22, 0.33, '#f2a13c'], [0.05, 0.4, '#7a4a8c'],
  ];
  for (const [x, z, col] of corals) {
    b.sph(0.055, col, 7, 5, { x, y: 0.07, z });
    b.cone(0.025, 0.09, 5, col, { x: x + 0.04, y: 0.09, z: z - 0.03 });
  }
  b.sph(0.09, LEAF_D, 9, 6, { x: 0.08, y: 0.1, z: 0.12, sx: 1.15, sy: 0.55 }); // turtle body
  b.sph(0.04, LEAF_D, 7, 5, { x: 0.2, y: 0.11, z: 0.12 }); // turtle head
  for (const [x, z] of [[0.02, 0.03], [0.02, 0.21], [0.13, 0.02], [0.13, 0.22]] as const) {
    b.box(0.07, 0.025, 0.05, LEAF, { x, y: 0.07, z, ry: 0.5 }); // flippers
  }
  b.box(0.05, 0.02, 0.09, '#8a9a5a', { x: 0.08, y: 0.14, z: 0.12 }); // shell patch
}

export function masada(b: Batch): void {
  b.box(0.95, 0.06, 0.6, '#4ab5a8', { y: 0.03 }); // Dead Sea strip
  b.box(0.95, 0.03, 0.08, WHITE, { y: 0.035, z: 0.2 }); // salt rim
  b.cyl(0.34, 0.37, 0.34, 9, '#b98d5f', { y: 0.23, z: -0.08, sx: 1.3, sz: 0.8 }); // long cliff plateau
  b.cyl(0.35, 0.35, 0.025, 9, '#a1764e', { y: 0.28, z: -0.08, sx: 1.3, sz: 0.8 }); // strata seam
  b.cyl(0.36, 0.36, 0.025, 9, '#7d6248', { y: 0.16, z: -0.08, sx: 1.3, sz: 0.8 }); // strata seam
  b.cyl(0.32, 0.34, 0.05, 9, '#c2a06e', { y: 0.425, z: -0.08, sx: 1.3, sz: 0.8 }); // flat top slab
  b.box(0.2, 0.06, 0.1, '#8a6a48', { x: -0.04, y: 0.48, z: -0.1 }); // low palace walls
  b.box(0.07, 0.1, 0.07, '#8a6a48', { x: 0.1, y: 0.5, z: -0.12 }); // tower stub
  b.box(0.1, 0.04, 0.3, '#8a6a48', { x: 0.28, y: 0.14, z: 0.02, rx: -0.5 }); // siege ramp
  for (const s of [-1, 1]) { // date palms at the foot
    b.cyl(0.02, 0.028, 0.2, 6, WOOD_D, { x: s * 0.4, y: 0.16, z: 0.2 });
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      b.cone(0.03, 0.14, 5, LEAF, {
        x: s * 0.4 + Math.cos(a) * 0.06, y: 0.3, z: 0.2 + Math.sin(a) * 0.06,
        rz: Math.cos(a) * 0.9, rx: -Math.sin(a) * 0.9,
      });
    }
  }
}

export function whitecity(b: Batch): void {
  b.box(0.9, 0.06, 0.6, SAND, { y: 0.03 }); // promenade sand
  b.box(0.9, 0.04, 0.14, WATER, { y: 0.03, z: -0.26 }); // sea strip
  b.box(0.4, 0.3, 0.3, WHITE, { x: -0.08, y: 0.24 }); // Bauhaus block
  b.cyl(0.15, 0.15, 0.3, 10, WHITE, { x: 0.22, y: 0.24 }); // curved stair corner
  for (let i = 0; i < 3; i++) { // ribbon windows
    b.box(0.3, 0.05, 0.02, DARK, { x: -0.08, y: 0.2 + i * 0.09, z: 0.155 });
  }
  b.box(0.3, 0.04, 0.24, WHITE, { x: -0.08, y: 0.41 }); // roof slab
  for (let i = 0; i < 4; i++) { // roof pergola strips
    b.box(0.03, 0.06, 0.24, WHITE, { x: -0.2 + i * 0.08, y: 0.46 });
  }
  for (const x of [-0.2, 0.04]) for (const z of [-0.08, 0.08]) { // pilotis
    b.cyl(0.018, 0.018, 0.09, 6, WHITE, { x, y: 0.075, z });
  }
  b.cyl(0.025, 0.035, 0.3, 7, WOOD_D, { x: 0.38, y: 0.21, z: 0.12 }); // palm
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    b.cone(0.04, 0.2, 5, LEAF, {
      x: 0.38 + Math.cos(a) * 0.09, y: 0.4, z: 0.12 + Math.sin(a) * 0.09,
      rz: Math.cos(a) * 1.2, rx: -Math.sin(a) * 1.2,
    });
  }
  b.sph(0.07, '#c04070', 7, 5, { x: -0.36, y: 0.12, z: 0.1, sy: 0.8 }); // bougainvillea
}

export function galilee(b: Batch): void {
  b.cyl(0.48, 0.52, 0.06, 16, WATER, { y: 0.03 }); // the lake
  b.dome(0.42, 0.3, LEAF, 12, { y: 0.02, z: -0.32 }, 0.05); // green hill
  b.sph(0.06, LEAF_D, 7, 5, { x: -0.15, y: 0.28, z: -0.35, sy: 0.8 }); // hill trees
  b.sph(0.05, LEAF_D, 7, 5, { x: 0.1, y: 0.24, z: -0.38, sy: 0.8 });
  b.box(0.2, 0.05, 0.07, '#6e4a30', { x: 0.05, y: 0.085, z: 0.15 }); // hull
  b.cone(0.035, 0.08, 5, '#6e4a30', { x: 0.17, y: 0.085, z: 0.15, rz: -Math.PI / 2 }); // bow
  b.cyl(0.012, 0.012, 0.3, 6, WOOD_D, { x: 0.05, y: 0.26, z: 0.15 }); // mast
  b.box(0.02, 0.2, 0.14, WHITE, { x: 0.12, y: 0.26, z: 0.15, rz: -0.25 }); // sail
  for (const s of [-1, 1]) { // eucalyptus trunks on the shore
    b.cyl(0.02, 0.03, 0.2, 6, '#d8d2c2', { x: s * 0.38, y: 0.16, z: 0.3 });
    b.sph(0.08, LEAF, 7, 5, { x: s * 0.38, y: 0.3, z: 0.3, sy: 0.75 });
  }
  for (let i = 0; i < 3; i++) { // reeds
    b.cone(0.015, 0.1, 5, LEAF_D, { x: -0.3 + i * 0.06, y: 0.1, z: 0.32 });
  }
}

export const PACIFIC_NAMES: Record<string, string> = {
  operahouse: 'Sydney Opera House',
  uluru: 'Uluru',
  reef: 'Reef Beach',
  masada: 'Masada',
  whitecity: 'White City',
  galilee: 'Sea of Galilee',
};

export const pacificBuilders: Record<string, (b: Batch) => void> = {
  operahouse, uluru, reef, masada, whitecity, galilee,
};
