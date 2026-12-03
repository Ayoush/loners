import { Batch } from './parts.ts';

// South + East Asian landmarks. Each builds roughly unit-tall, centred near
// the origin; finish() normalises exactly. Chunky primitives, low segments.

const WHITE = '#f4ecdc', CREAM = '#e8d5ae', SAND = '#c9a06a', PINK = '#e0705a';
const PINK_D = '#b6543f', DARK = '#4a2c22', GOLD = '#d9a441', LEAF = '#3d7a57';
const WOOD = '#7a5230', STONE = '#9a8f7d', MARBLE = '#f2ede2', BLUE = '#2f5aa8';
const SKY_B = '#7fa8d8', RED = '#b84a3a', WATER = '#4a8fa8';

export function taj(b: Batch): void {
  b.box(0.9, 0.1, 0.9, SAND, { y: 0.05 });
  b.box(0.7, 0.06, 0.7, CREAM, { y: 0.13 });
  b.box(0.42, 0.3, 0.42, WHITE, { y: 0.31 });
  b.box(0.5, 0.42, 0.1, WHITE, { y: 0.33, z: 0.2 }); // pishtaq: tall portal frame
  b.box(0.18, 0.24, 0.04, DARK, { y: 0.26, z: 0.245 }); // arched niche
  b.cyl(0.09, 0.09, 0.04, 10, DARK, { y: 0.38, z: 0.245, rx: Math.PI / 2 }); // arch crown
  b.box(0.5, 0.05, 0.5, CREAM, { y: 0.485 }); // roof slab
  b.cyl(0.21, 0.23, 0.1, 14, WHITE, { y: 0.56 }); // tall drum
  b.dome(0.21, 0.3, WHITE, 14, { y: 0.61 }, 0.45); // full onion dome
  b.cone(0.02, 0.09, 6, GOLD, { y: 0.95 }); // finial
  b.sph(0.025, GOLD, 6, 5, { y: 0.9 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { // four chhatris: pillars + canopy
    const x = sx * 0.16, z = sz * 0.16;
    b.box(0.13, 0.03, 0.13, WHITE, { x, y: 0.525, z });
    for (const px of [-1, 1]) for (const pz of [-1, 1]) {
      b.cyl(0.012, 0.012, 0.07, 6, WHITE, { x: x + px * 0.05, y: 0.575, z: z + pz * 0.05 });
    }
    b.dome(0.06, 0.09, WHITE, 8, { x, y: 0.61, z });
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x = sx * 0.38, z = sz * 0.38; // four minarets
    b.box(0.1, 0.04, 0.1, CREAM, { x, y: 0.12, z });
    b.cyl(0.032, 0.042, 0.62, 8, WHITE, { x, y: 0.43, z });
    b.cyl(0.055, 0.055, 0.03, 8, CREAM, { x, y: 0.66, z }); // balcony
    b.dome(0.04, 0.07, WHITE, 8, { x, y: 0.68, z });
    b.cone(0.012, 0.05, 6, GOLD, { x, y: 0.77, z });
  }
}

export function hawamahal(b: Batch): void {
  b.box(0.5, 0.5, 0.34, PINK_D, { y: 0.25, z: -0.1 }); // back mass for depth
  const widths = [0.8, 0.68, 0.56, 0.44, 0.32];
  let y = 0;
  for (let i = 0; i < widths.length; i++) {
    const w = widths[i]!;
    b.box(w, 0.16, 0.14, PINK, { y: y + 0.08, z: 0.08 });
    b.box(w + 0.02, 0.03, 0.16, CREAM, { y: y + 0.16, z: 0.08 }); // string course
    const n = 5 - Math.min(3, i); // honeycomb window rows shrink upward
    for (let k = 0; k < n; k++) {
      const x = n === 1 ? 0 : -w / 2 + 0.08 + (k * (w - 0.16)) / (n - 1);
      b.box(0.055, 0.09, 0.02, DARK, { x, y: y + 0.085, z: 0.155 });
      b.box(0.075, 0.025, 0.02, CREAM, { x, y: y + 0.14, z: 0.155 }); // lintel
    }
    y += 0.16;
  }
  b.box(0.2, 0.08, 0.12, PINK, { y: y + 0.04, z: 0.08 }); // crown
  b.cone(0.07, 0.09, 6, GOLD, { y: y + 0.12, z: 0.08 });
  for (const sx of [-1, 1]) { // side pavilions sit on the first tier, not floating
    b.cyl(0.06, 0.065, 0.1, 8, PINK, { x: sx * 0.31, y: 0.21, z: 0.08 });
    b.dome(0.06, 0.1, CREAM, 8, { x: sx * 0.31, y: 0.26, z: 0.08 });
  }
}

export function goldentemple(b: Batch): void {
  b.box(0.9, 0.06, 0.9, WATER, { y: 0.03 }); // holy pool
  for (const [x, z, w, d] of [[0, 0.42, 0.9, 0.06], [0, -0.42, 0.9, 0.06], [0.42, 0, 0.06, 0.78], [-0.42, 0, 0.06, 0.78]] as const) {
    b.box(w, 0.085, d, MARBLE, { x, y: 0.042, z }); // marble rim
  }
  b.box(0.16, 0.09, 0.4, MARBLE, { y: 0.045, z: 0.22 }); // causeway
  b.box(0.34, 0.28, 0.34, MARBLE, { y: 0.2 }); // lower storey
  b.box(0.13, 0.17, 0.03, DARK, { y: 0.17, z: 0.175 }); // door
  b.box(0.36, 0.04, 0.36, GOLD, { y: 0.36 }); // gold band
  b.box(0.26, 0.22, 0.26, MARBLE, { y: 0.49 }); // upper storey
  for (const s of [-1, 1]) {
    b.box(0.07, 0.14, 0.03, DARK, { x: s * 0.06, y: 0.49, z: 0.125 });
    b.box(0.07, 0.14, 0.03, DARK, { x: s * 0.06, y: 0.49, z: -0.125 });
    b.box(0.03, 0.14, 0.07, DARK, { x: 0.125, y: 0.49, z: s * 0.06 });
    b.box(0.03, 0.14, 0.07, DARK, { x: -0.125, y: 0.49, z: s * 0.06 });
  }
  b.box(0.3, 0.04, 0.3, GOLD, { y: 0.62 });
  b.dome(0.15, 0.26, GOLD, 12, { y: 0.64 }); // golden dome
  b.sph(0.025, GOLD, 6, 5, { y: 0.92 });
  b.cone(0.012, 0.06, 6, GOLD, { y: 0.96 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    b.dome(0.045, 0.08, GOLD, 8, { x: sx * 0.12, y: 0.64, z: sz * 0.12 });
  }
}

export function rootbridge(b: Batch): void {
  const ROOT = '#6e4a28', ROOT_D = '#54371e';
  for (const sx of [-1, 1]) { // buttressed fig: trunk + flared foot + canopy
    b.cyl(0.1, 0.16, 0.62, 10, WOOD, { x: sx * 0.44, y: 0.31 });
    for (let k = -1; k <= 1; k++) {
      b.cyl(0.035, 0.07, 0.4, 7, WOOD, { x: sx * 0.44 + k * 0.08, y: 0.14, rz: sx * k * 0.4 });
    }
    b.sph(0.17, LEAF, 10, 7, { x: sx * 0.44, y: 0.72, sy: 0.62 });
    b.sph(0.12, LEAF, 9, 6, { x: sx * 0.36, y: 0.62, z: 0.1, sy: 0.6 });
  }
  for (let i = 0; i < 6; i++) { // braided deck ropes along the span
    const z = -0.055 + i * 0.022;
    b.tube([[-0.4, 0.36, z], [-0.2, 0.3, z * 1.4], [0, 0.29, z], [0.2, 0.3, z * 1.4], [0.4, 0.36, z]], 0.018, ROOT, 14);
  }
  for (const sz of [-1, 1]) { // nine woven arcs per side, dipping to deck and rising to rail
    for (let i = 0; i < 9; i++) {
      const t = i / 8, z = sz * (0.075 + (i % 3) * 0.012);
      const sag = 0.29 + (i % 2) * 0.02;
      b.tube([
        [-0.44, 0.5 - t * 0.06, z], [-0.22, sag + 0.1, z],
        [0, sag, z * 0.9], [0.22, sag + 0.1, z], [0.44, 0.5 - (1 - t) * 0.06, z],
      ], 0.014, i % 2 ? ROOT : ROOT_D, 12);
    }
    b.tube([[-0.42, 0.56, sz * 0.08], [0, 0.52, sz * 0.08], [0.42, 0.56, sz * 0.08]], 0.016, ROOT, 10); // top rail
    for (let i = 0; i < 5; i++) { // hangers stitch rail down to the deck
      const x = -0.32 + i * 0.16;
      b.tube([[x, 0.53, sz * 0.08], [x, 0.3, sz * 0.07]], 0.01, ROOT_D, 4);
    }
  }
  for (const x of [-0.24, 0, 0.24]) b.tube([[x, 0.3, 0], [x + 0.02, 0.16, 0.01]], 0.012, ROOT_D, 4); // hanging roots
}

export function templeofheaven(b: Batch): void {
  const radii = [0.45, 0.36, 0.27];
  for (let i = 0; i < 3; i++) b.cyl(radii[i]!, radii[i]! + 0.02, 0.09, 16, MARBLE, { y: 0.045 + i * 0.09 });
  b.box(0.14, 0.1, 0.1, MARBLE, { y: 0.05, z: 0.42, rx: -0.35 }); // stair hint
  b.cyl(0.2, 0.2, 0.2, 12, RED, { y: 0.37 }); // hall drum
  for (let i = 0; i < 8; i++) { // stubby red pillars ring the drum
    const a = (i / 8) * Math.PI * 2;
    b.cyl(0.022, 0.022, 0.2, 6, RED, { x: Math.cos(a) * 0.2, y: 0.37, z: Math.sin(a) * 0.2 });
  }
  b.cyl(0.3, 0.3, 0.025, 12, SKY_B, { y: 0.48 });
  b.cone(0.3, 0.16, 12, BLUE, { y: 0.575 }); // tier-1 eaves
  b.cyl(0.13, 0.13, 0.12, 10, RED, { y: 0.71 });
  b.cyl(0.2, 0.2, 0.025, 10, SKY_B, { y: 0.78 });
  b.cone(0.2, 0.13, 10, BLUE, { y: 0.86 }); // tier-2
  b.cyl(0.07, 0.07, 0.09, 8, RED, { y: 0.96 });
  b.cone(0.12, 0.11, 8, BLUE, { y: 1.03 }); // tier-3
  b.sph(0.03, GOLD, 8, 6, { y: 1.1 });
}

export function borobudur(b: Batch): void {
  b.box(0.8, 0.1, 0.8, '#6f6355', { y: 0.05 });
  const widths = [0.68, 0.58, 0.48];
  for (let i = 0; i < widths.length; i++) b.box(widths[i]!, 0.11, widths[i]!, STONE, { y: 0.155 + i * 0.11 });
  for (let i = 0; i < widths.length; i++) { // bell stupas ring each terrace
    const w = widths[i]! / 2 - 0.07;
    const n = 4 + i * 2;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2 + i * 0.4;
      b.bell(0.04, 0.085, '#a89a86', 8, { x: Math.cos(a) * w, y: 0.21 + i * 0.11, z: Math.sin(a) * w });
      b.sph(0.014, '#6f6355', 6, 5, { x: Math.cos(a) * w, y: 0.3 + i * 0.11, z: Math.sin(a) * w });
    }
  }
  b.cyl(0.17, 0.19, 0.1, 12, STONE, { y: 0.49 }); // central platform
  b.bell(0.13, 0.26, '#a89a86', 12, { y: 0.54 }); // great stupa
  b.cyl(0.02, 0.04, 0.1, 8, '#6f6355', { y: 0.85 });
  b.sph(0.025, '#6f6355', 6, 5, { y: 0.91 });
}
