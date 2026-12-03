import { Batch } from './parts.ts';

// Round-4 England + France landmarks. Chunky primitives, low segments,
// roughly unit-tall and centred; finish() normalises exactly.

const CREAM = '#e8d5ae', DARK = '#4a2c22', GOLD = '#d9a441';
const LEAF = '#3d7a57', LEAF_D = '#2f6b4a', STONE = '#9a8f7d';
const STONE_D = '#6f6355', WHITE = '#f4ecdc', WATER = '#4a8fa8';
const SKY_B = '#7fa8d8', SLATE = '#5a6a75', IRON = '#6b5a44';

export function towerbridge(b: Batch): void {
  b.box(0.95, 0.06, 0.5, WATER, { y: 0.03 }); // Thames strip
  for (const s of [-1, 1]) { // stone embankments at both ends
    b.box(0.2, 0.12, 0.5, STONE, { x: s * 0.4, y: 0.06, z: 0 });
  }
  for (const s of [-1, 1]) { // two towers with pointed blue caps
    const x = s * 0.2;
    b.box(0.14, 0.1, 0.2, STONE_D, { x, y: 0.1, z: 0 }); // pier
    b.box(0.13, 0.42, 0.16, CREAM, { x, y: 0.36, z: 0 }); // tower body
    b.box(0.15, 0.05, 0.18, WHITE, { x, y: 0.5, z: 0 }); // cornice
    b.cyl(0.07, 0.07, 0.02, 8, SKY_B, { x, y: 0.4, z: 0.085 }); // clock roundel
    b.cone(0.11, 0.16, 4, SKY_B, { x, y: 0.6, z: 0, ry: Math.PI / 4 }); // cap
    for (const px of [-1, 1]) for (const pz of [-1, 1]) { // corner pinnacles
      b.cone(0.025, 0.08, 5, CREAM, { x: x + px * 0.055, y: 0.56, z: pz * 0.07 });
    }
  }
  b.box(0.3, 0.09, 0.14, SKY_B, { y: 0.56, z: 0 }); // high walkway
  for (let i = 0; i < 4; i++) { // walkway windows
    b.box(0.04, 0.05, 0.02, DARK, { x: -0.1 + i * 0.065, y: 0.56, z: 0.075 });
  }
  b.box(0.95, 0.04, 0.12, STONE_D, { y: 0.13, z: 0 }); // road deck
  for (const s of [-1, 1]) { // suspension arcs out to the banks
    b.tube([[-s * 0.48, 0.14, 0], [-s * 0.34, 0.38, 0], [-s * 0.2, 0.62, 0]], 0.014, SKY_B, 8);
  }
}

export function stonehenge(b: Batch): void {
  b.cyl(0.5, 0.53, 0.06, 16, LEAF_D, { y: 0.03 }); // chalk-down grass
  const ROCK = '#a8a094';
  const ring: [number, number][] = [];
  for (let i = 0; i < 9; i++) { // outer sarsen ring, one gap for the entrance
    if (i === 2) continue;
    const a = (i / 9) * Math.PI * 2;
    ring.push([Math.cos(a) * 0.3, Math.sin(a) * 0.3]);
  }
  for (const [x, z] of ring) b.box(0.09, 0.32, 0.07, ROCK, { x, y: 0.22, z, ry: Math.atan2(x, z) });
  for (let i = 0; i < ring.length; i++) { // lintels where neighbours stand
    const [x0, z0] = ring[i]!, [x1, z1] = ring[(i + 1) % ring.length]!;
    if (Math.hypot(x1 - x0, z1 - z0) > 0.26) continue;
    b.box(0.16, 0.06, 0.08, ROCK, { x: (x0 + x1) / 2, y: 0.41, z: (z0 + z1) / 2, ry: Math.atan2(x1 - x0, z1 - z0) + Math.PI / 2 });
  }
  for (const a of [0.5, 2.6, 4.7]) { // three inner trilithons
    const x = Math.cos(a) * 0.13, z = Math.sin(a) * 0.13;
    const dx = Math.cos(a + 1), dz = Math.sin(a + 1);
    b.box(0.08, 0.42, 0.07, STONE, { x: x - dx * 0.06, y: 0.27, z: z - dz * 0.06, ry: -a });
    b.box(0.08, 0.42, 0.07, STONE, { x: x + dx * 0.06, y: 0.27, z: z + dz * 0.06, ry: -a });
    b.box(0.2, 0.06, 0.08, STONE, { x, y: 0.51, z, ry: -a + Math.PI / 2 });
  }
  b.box(0.1, 0.2, 0.06, ROCK, { x: 0.42, y: 0.16, z: 0.15, ry: 0.5 }); // heel stone
}

export function lakecottage(b: Batch): void {
  b.dome(0.46, 0.34, LEAF, 14, { x: -0.1, y: 0, z: -0.25 }, 0.05); // the fell
  b.sph(0.07, LEAF_D, 7, 5, { x: -0.3, y: 0.3, z: -0.3, sy: 0.7 }); // felltop tuft
  b.box(0.95, 0.06, 0.34, WATER, { y: 0.03, z: 0.28 }); // the lake
  b.box(0.26, 0.05, 0.1, STONE_D, { y: 0.06, z: 0.28 }); // jetty
  b.box(0.05, 0.03, 0.02, IRON, { x: 0.18, y: 0.09, z: 0.28 }); // rowing boat
  b.box(0.34, 0.22, 0.26, WHITE, { x: -0.22, y: 0.17, z: 0.06 }); // cottage walls
  for (const s of [-1, 1]) { // slate pitched roof, two slabs + ridge
    b.box(0.4, 0.035, 0.19, SLATE, { x: -0.22, y: 0.34, z: s * 0.075, rx: s * 0.55 });
  }
  b.box(0.06, 0.14, 0.06, STONE, { x: -0.1, y: 0.4, z: 0 }); // chimney
  b.box(0.09, 0.15, 0.03, DARK, { x: -0.22, y: 0.135, z: 0.145 }); // door
  for (const s of [-1, 1]) { // lit windows
    b.box(0.07, 0.07, 0.03, GOLD, { x: -0.22 + s * 0.11, y: 0.18, z: 0.145 });
  }
  b.box(0.3, 0.09, 0.06, STONE_D, { x: 0.3, y: 0.045, z: 0.02 }); // dry-stone wall
  for (const s of [-1, 1]) { // stone bridge feet over the lake edge
    b.box(0.06, 0.12, 0.1, STONE, { x: 0.3 + s * 0.08, y: 0.09, z: 0.28 });
  }
  b.box(0.24, 0.05, 0.1, STONE, { x: 0.3, y: 0.17, z: 0.28 }); // bridge deck
  for (let i = 0; i < 3; i++) { // daffodils by the wall
    b.cyl(0.008, 0.008, 0.07, 5, LEAF_D, { x: 0.16 + i * 0.05, y: 0.095, z: -0.06 });
    b.cone(0.02, 0.04, 6, GOLD, { x: 0.16 + i * 0.05, y: 0.14, z: -0.06 });
  }
}

export function eiffel(b: Batch): void {
  b.cyl(0.48, 0.52, 0.06, 14, LEAF, { y: 0.03 }); // Champ-de-Mars lawn
  b.cyl(0.17, 0.3, 0.46, 4, IRON, { y: 0.29, ry: Math.PI / 4 }); // tapering pylon
  for (const [x, z, ry] of [[0, 0.2, 0], [0, -0.2, 0], [0.2, 0, Math.PI / 2], [-0.2, 0, Math.PI / 2]] as const) {
    b.box(0.14, 0.18, 0.02, DARK, { x, y: 0.15, z, ry }); // open arch on each face
    b.cyl(0.07, 0.07, 0.02, 8, DARK, { x, y: 0.24, z, rx: Math.PI / 2, ry }); // arch crown
  }
  b.box(0.4, 0.06, 0.4, IRON, { y: 0.54 }); // first platform
  b.box(0.42, 0.025, 0.42, CREAM, { y: 0.58 }); // platform trim
  b.cyl(0.1, 0.16, 0.22, 4, IRON, { y: 0.71, ry: Math.PI / 4 }); // upper taper
  b.box(0.22, 0.05, 0.22, IRON, { y: 0.84 }); // second platform
  b.cyl(0.02, 0.05, 0.08, 8, IRON, { y: 0.9 }); // crown
  b.cyl(0.007, 0.015, 0.08, 6, IRON, { y: 0.97 }); // antenna
}

export function pontdugard(b: Batch): void {
  const SAND = '#c9a06a';
  b.box(0.9, 0.06, 0.4, WATER, { y: 0.03 }); // Gardon river
  for (const s of [-1, 1]) b.box(0.14, 0.1, 0.4, LEAF_D, { x: s * 0.45, y: 0.05 }); // banks
  const tiers: [number, number, number][] = [ // pier count, pier height, base y
    [7, 0.3, 0.06], [7, 0.2, 0.36], [9, 0.12, 0.56],
  ];
  for (const [n, h, y0] of tiers) {
    for (let i = 0; i < n; i++) {
      const x = -0.4 + (i * 0.8) / (n - 1);
      b.box(0.055, h, 0.16, SAND, { x, y: y0 + h / 2, z: 0 }); // pier
    }
    b.box(0.88, 0.045, 0.16, SAND, { y: y0 + h + 0.022, z: 0 }); // arcade band
    for (let i = 0; i < n - 1; i++) { // dark arch mouths between piers
      const x = -0.4 + ((i + 0.5) * 0.8) / (n - 1);
      b.box(0.05, h * 0.7, 0.02, DARK, { x, y: y0 + h * 0.35, z: 0.085 });
      b.cyl(h * 0.2, h * 0.2, 0.02, 7, DARK, { x, y: y0 + h * 0.7, z: 0.085, rx: Math.PI / 2 });
    }
  }
  b.box(0.88, 0.05, 0.18, SAND, { y: 0.75 }); // water channel
  b.box(0.88, 0.03, 0.1, WATER, { y: 0.78 }); // channel water
}

export function montsaintmichel(b: Batch): void {
  const ROCK = '#8a7f72';
  b.cyl(0.5, 0.53, 0.05, 14, '#c2a06e', { y: 0.025 }); // tidal sand
  b.box(0.5, 0.02, 0.12, WATER, { y: 0.05, z: 0.4 }); // tidal water
  b.cyl(0.3, 0.4, 0.3, 10, ROCK, { y: 0.2 }); // the rock
  b.dome(0.3, 0.13, ROCK, 10, { y: 0.35 }, 0.1); // rock crown
  for (let i = 0; i < 6; i++) { // rampart houses ring the rock
    const a = (i / 6) * Math.PI * 2 + 0.3;
    const x = Math.cos(a) * 0.32, z = Math.sin(a) * 0.32;
    b.box(0.09, 0.12, 0.09, CREAM, { x, y: 0.3, z });
    b.cone(0.075, 0.07, 4, SLATE, { x, y: 0.395, z, ry: Math.PI / 4 });
  }
  b.box(0.2, 0.3, 0.18, CREAM, { y: 0.58 }); // abbey
  b.box(0.22, 0.05, 0.2, STONE_D, { y: 0.75 }); // abbey roof slab
  b.box(0.09, 0.1, 0.1, CREAM, { y: 0.82 }); // choir tower
  b.cone(0.06, 0.2, 6, SLATE, { y: 0.96 }); // spire
  b.sph(0.018, GOLD, 6, 5, { y: 1.07 }); // gilded crown
  b.box(0.4, 0.03, 0.08, STONE_D, { y: 0.065, z: 0.44 }); // causeway
}

export const EUROPE_NAMES: Record<string, string> = {
  towerbridge: 'Tower Bridge',
  stonehenge: 'Stonehenge',
  lakecottage: 'Lake Cottage Fell',
  eiffel: 'Eiffel Tower',
  pontdugard: 'Pont du Gard',
  montsaintmichel: 'Mont Saint-Michel',
};

export const europeBuilders: Record<string, (b: Batch) => void> = {
  towerbridge, stonehenge, lakecottage, eiffel, pontdugard, montsaintmichel,
};
