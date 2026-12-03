import { Batch } from './parts.ts';

// Round-4 Egypt + UAE landmarks. Chunky primitives, low segments,
// roughly unit-tall and centred; finish() normalises exactly.

const CREAM = '#e8d5ae', DARK = '#4a2c22', GOLD = '#d9a441';
const LEAF = '#3d7a57', LEAF_D = '#2f6b4a', WHITE = '#f4ecdc';
const WATER = '#4a8fa8', SANDY = '#d9b96a', WOOD_D = '#54371e';
const MUD = '#a8763e';

export function pyramids(b: Batch): void {
  b.cyl(0.52, 0.55, 0.06, 14, SANDY, { y: 0.03 }); // plateau sand
  const sizes: [number, number, number, number][] = [ // x, z, radius, height
    [-0.14, -0.1, 0.24, 0.5], [0.2, -0.05, 0.18, 0.38], [0.28, 0.22, 0.12, 0.26],
  ];
  for (const [x, z, r, h] of sizes) {
    b.cone(r, h, 4, '#c9a06a', { x, y: 0.06 + h / 2, z, ry: Math.PI / 4 });
    b.cone(0.02, 0.05, 4, GOLD, { x, y: 0.06 + h + 0.02, z, ry: Math.PI / 4 }); // cap
  }
  b.box(0.22, 0.1, 0.1, '#c9a06a', { x: -0.05, y: 0.11, z: 0.32 }); // sphinx body
  b.box(0.08, 0.12, 0.09, '#c9a06a', { x: -0.05, y: 0.2, z: 0.35 }); // sphinx chest
  b.sph(0.055, '#c9a06a', 8, 6, { x: -0.05, y: 0.3, z: 0.35 }); // sphinx head
  b.box(0.05, 0.02, 0.05, DARK, { x: -0.05, y: 0.24, z: 0.36 }); // nemes shadow
  b.cyl(0.02, 0.028, 0.2, 6, WOOD_D, { x: -0.4, y: 0.16, z: 0.15 }); // palm
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    b.cone(0.03, 0.14, 5, LEAF, {
      x: -0.4 + Math.cos(a) * 0.06, y: 0.3, z: 0.15 + Math.sin(a) * 0.06,
      rz: Math.cos(a) * 0.9, rx: -Math.sin(a) * 0.9,
    });
  }
}

export function karnak(b: Batch): void {
  const STONE = '#c9a06a';
  b.box(0.9, 0.06, 0.5, '#b08d5a', { y: 0.03 }); // temple court
  for (const s of [-1, 1]) { // pylon gate towers
    b.box(0.16, 0.5, 0.22, STONE, { x: s * 0.14, y: 0.31, z: -0.15 });
    b.box(0.18, 0.05, 0.24, CREAM, { x: s * 0.14, y: 0.58, z: -0.15 }); // cornice
  }
  b.box(0.14, 0.34, 0.05, DARK, { y: 0.23, z: -0.14 }); // gate passage
  for (const rx of [-1, 1]) for (let i = 0; i < 3; i++) { // column avenue
    const z = 0.02 + i * 0.14;
    b.cyl(0.05, 0.06, 0.4, 8, STONE, { x: rx * 0.2, y: 0.26, z });
    b.cyl(0.08, 0.05, 0.07, 8, STONE, { x: rx * 0.2, y: 0.49, z }); // papyrus capital
    b.box(0.11, 0.03, 0.11, '#a1764e', { x: rx * 0.2, y: 0.44, z }); // painted band
  }
  b.box(0.5, 0.05, 0.48, STONE, { y: 0.55, z: 0.1 }); // architrave slab
  b.box(0.09, 0.5, 0.09, STONE, { x: 0.36, y: 0.31, z: 0.1 }); // obelisk shaft
  b.cone(0.065, 0.08, 4, GOLD, { x: 0.36, y: 0.6, z: 0.1, ry: Math.PI / 4 }); // pyramidion
  b.box(0.13, 0.06, 0.13, '#a1764e', { x: 0.36, y: 0.09, z: 0.1 }); // obelisk base
}

export function abusimbel(b: Batch): void {
  const ROCK = '#b98d5f';
  b.box(0.9, 0.06, 0.5, '#4a8fa8', { y: 0.03 }); // Lake Nasser
  b.box(0.7, 0.5, 0.3, ROCK, { y: 0.31, z: -0.18, rx: -0.1 }); // rock facade
  b.box(0.72, 0.06, 0.32, '#8a6a48', { y: 0.59, z: -0.19 }); // frieze band
  for (const s of [-1, 1]) { // door pillars
    b.box(0.08, 0.2, 0.06, DARK, { x: s * 0.07, y: 0.16, z: 0.03 });
  }
  b.box(0.08, 0.08, 0.06, DARK, { y: 0.28, z: 0.03 }); // door crown
  for (let i = 0; i < 4; i++) { // four seated colossi, plain and still
    const x = -0.27 + i * 0.18;
    b.box(0.11, 0.06, 0.14, '#a1764e', { x, y: 0.09, z: 0.08 }); // throne
    b.box(0.11, 0.12, 0.12, '#a1764e', { x, y: 0.18, z: 0.05 }); // seated legs
    b.box(0.1, 0.16, 0.09, '#a1764e', { x, y: 0.32, z: 0.02 }); // torso
    b.sph(0.05, '#a1764e', 8, 6, { x, y: 0.44, z: 0.02 }); // head, no face
    b.box(0.07, 0.05, 0.06, '#8a6a48', { x, y: 0.4, z: 0.0 }); // nemes mass
  }
}

export function burjkhalifa(b: Batch): void {
  const GLASS = '#9fb8c8';
  b.cyl(0.45, 0.5, 0.06, 14, '#b0a08a', { y: 0.03 }); // plaza
  b.cyl(0.3, 0.32, 0.03, 14, WATER, { y: 0.06 }); // fountain pool
  let r = 0.18, y = 0.07; // eight stepping glass tiers around a core
  for (let i = 0; i < 8; i++) {
    const h = 0.1;
    b.cyl(r, r + 0.015, h, 8, GLASS, { y: y + h / 2 });
    b.cyl(r + 0.018, r + 0.018, 0.022, 8, CREAM, { y: y + h }); // wing cap
    r *= 0.84; y += h;
  }
  b.cyl(0.008, 0.02, 0.14, 6, GLASS, { y: y + 0.07 }); // needle
  for (const s of [-1, 1]) { // palms at the plaza edge
    b.cyl(0.015, 0.02, 0.14, 6, WOOD_D, { x: s * 0.38, y: 0.13, z: 0.2 });
    b.sph(0.06, LEAF_D, 7, 5, { x: s * 0.38, y: 0.23, z: 0.2, sy: 0.7 });
  }
}

export function louvreabudhabi(b: Batch): void {
  b.cyl(0.5, 0.53, 0.06, 16, WATER, { y: 0.03 }); // the sea
  b.box(0.4, 0.08, 0.3, WHITE, { x: -0.12, y: 0.1, z: 0.05 }); // gallery blocks
  b.box(0.2, 0.14, 0.2, WHITE, { x: 0.22, y: 0.13, z: -0.1 });
  for (let i = 0; i < 8; i++) { // colonnade ring under the dome
    const a = (i / 8) * Math.PI * 2;
    b.cyl(0.02, 0.02, 0.22, 6, WHITE, { x: Math.cos(a) * 0.26, y: 0.2, z: 0.02 + Math.sin(a) * 0.2 });
  }
  b.dome(0.3, 0.17, '#c8ccd2', 14, { y: 0.3, z: 0.02 }, 0.1); // lattice dome
  for (let i = 0; i < 8; i++) { // white lattice ribs hugging the dome
    const a = (i / 8) * Math.PI * 2;
    b.box(0.02, 0.13, 0.02, WHITE, {
      x: Math.cos(a) * 0.19, y: 0.38, z: 0.02 + Math.sin(a) * 0.19,
      rz: -Math.cos(a) * 0.5, rx: Math.sin(a) * 0.5,
    });
  }
  b.box(0.5, 0.03, 0.08, CREAM, { y: 0.075, z: 0.32 }); // causeway
}

export function liwafort(b: Batch): void {
  b.dome(0.5, 0.22, '#d97b2f', 16, { y: 0 }, 0.05); // great orange dune
  b.box(0.36, 0.2, 0.3, MUD, { y: 0.28 }); // mud walls
  for (let i = 0; i < 5; i++) { // crenellation
    b.box(0.05, 0.05, 0.3, MUD, { x: -0.14 + i * 0.07, y: 0.405 });
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { // round corner towers
    b.cyl(0.06, 0.07, 0.3, 8, MUD, { x: sx * 0.19, y: 0.33, z: sz * 0.16 });
    b.cone(0.075, 0.09, 8, '#7a5230', { x: sx * 0.19, y: 0.525, z: sz * 0.16 }); // palm caps
  }
  b.box(0.09, 0.13, 0.03, DARK, { y: 0.245, z: 0.155 }); // gate
  b.cyl(0.045, 0.045, 0.03, 8, DARK, { y: 0.335, z: 0.155, rx: Math.PI / 2 }); // arch crown
  b.box(0.1, 0.05, 0.1, MUD, { y: 0.455 }); // watch room
  for (const s of [-1, 1]) { // date palms on the dune
    b.cyl(0.018, 0.025, 0.18, 6, WOOD_D, { x: s * 0.36, y: 0.16, z: 0.25 });
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      b.cone(0.028, 0.13, 5, LEAF, {
        x: s * 0.36 + Math.cos(a) * 0.055, y: 0.29, z: 0.25 + Math.sin(a) * 0.055,
        rz: Math.cos(a) * 0.9, rx: -Math.sin(a) * 0.9,
      });
    }
  }
}

export const MIDEAST_NAMES: Record<string, string> = {
  pyramids: 'Pyramids of Giza',
  karnak: 'Karnak Temple',
  abusimbel: 'Abu Simbel',
  burjkhalifa: 'Burj Khalifa',
  louvreabudhabi: 'Louvre Abu Dhabi',
  liwafort: 'Liwa Fort',
};

export const mideastBuilders: Record<string, (b: Batch) => void> = {
  pyramids, karnak, abusimbel, burjkhalifa, louvreabudhabi, liwafort,
};
