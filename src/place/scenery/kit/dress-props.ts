// Dress prop builders: clay pots, hay, walls, crops, bamboo, festival and
// shoreline props. One merged mesh per place; context shared with dress.ts.
import * as THREE from 'three';
import type { DressBlocker, DressPalette } from './dress.ts';

export type PropKind =
  | 'matka' | 'hay' | 'mudwall' | 'cane' | 'crop' | 'bamboo' | 'fern' | 'bloom'
  | 'limestone' | 'yucca' | 'boulder' | 'coconut' | 'banana' | 'hedge' | 'cypress'
  | 'yam' | 'calabash' | 'umbrella' | 'surfboard' | 'sandcastle' | 'lilytub'
  | 'kash' | 'jute' | 'mushroom' | 'woodpile' | 'lupin' | 'lobelia' | 'erica';

export interface Ctx {
  rnd: () => number;
  gy: number;
  prop: THREE.BufferGeometry[];
  blockers: DressBlocker[];
  bush: { x: number; z: number; s: number }[];
  flower: { x: number; z: number; y?: number; c: THREE.Color }[];
  grass: { x: number; z: number; s: number }[];
  canopy: { x: number; y: number; z: number; sx: number; sy: number; sz: number }[];
  trunk: { x: number; z: number; h: number; r: number; gy: number }[];
  pal: DressPalette;
  dots?: { color: string; n: number };
}

const G = (c: string): THREE.Color => new THREE.Color(c);

export function part(
  list: THREE.BufferGeometry[], geo: THREE.BufferGeometry, c: THREE.Color,
  x: number, y: number, z: number, sx = 1, sy = 1, sz = 1, ry = 0, rx = 0,
): void {
  if (rx) geo.rotateX(rx);
  if (ry) geo.rotateY(ry);
  geo.scale(sx, sy, sz);
  geo.translate(x, y, z);
  const n = geo.attributes.position.count;
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  list.push(geo);
}


function propMatka(c: Ctx, x: number, z: number, s: number): void {
  const t = G('#b06030'), dark = G('#4a2a15');
  for (let i = 0; i < 3; i++) {
    const px = x + (c.rnd() - 0.5) * 1.2 * s, pz = z + (c.rnd() - 0.5) * 1.2 * s;
    const y = c.gy;
    part(c.prop, new THREE.SphereGeometry(0.32 * s, 9, 7), t, px, y + 0.26 * s, pz, 1, 0.85, 1);
    part(c.prop, new THREE.CylinderGeometry(0.13 * s, 0.16 * s, 0.1, 8), dark, px, y + 0.52 * s, pz);
  }
  c.blockers.push({ x, z, r: 0.8 * s });
}
function propHay(c: Ctx, x: number, z: number, s: number): void {
  part(c.prop, new THREE.CylinderGeometry(1.0 * s, 1.1 * s, 0.5 * s, 10), G('#a8803f'), x, c.gy + 0.25 * s, z);
  part(c.prop, new THREE.ConeGeometry(1.15 * s, 1.5 * s, 10), G('#d9b45a'), x, c.gy + 1.2 * s, z);
  c.blockers.push({ x, z, r: 1.0 * s });
}
function propMudwall(c: Ctx, x: number, z: number, s: number): void {
  const a = c.rnd() * Math.PI;
  const dx = Math.cos(a), dz = Math.sin(a);
  for (let i = -2; i <= 2; i++) {
    const j = (c.rnd() - 0.5) * 0.12;
    part(c.prop, new THREE.BoxGeometry(0.9, 0.75 * s, 0.5), G('#c9a06a'),
      x + dx * i * 0.85, c.gy + 0.36 * s, z + dz * i * 0.85 + j, 1, 1, 1, -a);
  }
  part(c.prop, new THREE.BoxGeometry(4.4, 0.14, 0.6), G('#8a5f36'), x, c.gy + 0.78 * s, z, 1, 1, 1, -a);
  for (let i = -1; i <= 1; i++) c.blockers.push({ x: x + dx * i * 1.4, z: z + dz * i * 1.4, r: 0.9 });
}
function propCane(c: Ctx, x: number, z: number, s: number): void {
  for (let i = 0; i < 8; i++) {
    const px = x + (c.rnd() - 0.5) * 1.4, pz = z + (c.rnd() - 0.5) * 1.4;
    part(c.prop, new THREE.CylinderGeometry(0.05, 0.07, 2.3 * s, 5), G('#4a7a2f'), px, c.gy + 1.1 * s, pz);
    part(c.prop, new THREE.ConeGeometry(0.22 * s, 0.5 * s, 6), G('#6aaa4f'), px, c.gy + 2.4 * s, pz);
  }
}
function propCrop(c: Ctx, x: number, z: number, s: number): void {
  const a = c.rnd() * Math.PI;
  for (let i = -2; i <= 2; i++) {
    part(c.prop, new THREE.BoxGeometry(2.6 * s, 0.28 * s, 0.4), G('#5a8a2f'),
      x - Math.sin(a) * i * 0.55, c.gy + 0.14 * s, z - Math.cos(a) * i * 0.55, 1, 1, 1, a);
  }
  for (let i = 0; i < 10; i++) {
    c.flower.push({ x: x + (c.rnd() - 0.5) * 2.4 * s, z: z + (c.rnd() - 0.5) * 2.2 * s, c: G('#f2c21b') });
  }
}
function propBamboo(c: Ctx, x: number, z: number, s: number): void {
  for (let i = 0; i < 6; i++) {
    const px = x + (c.rnd() - 0.5) * 1.1, pz = z + (c.rnd() - 0.5) * 1.1;
    const h = (4.2 + c.rnd() * 1.4) * s;
    part(c.prop, new THREE.CylinderGeometry(0.06, 0.09, h, 6), G('#7aa04e'), px, c.gy + h / 2, pz);
  }
  part(c.prop, new THREE.IcosahedronGeometry(0.9 * s, 1), G('#4a8a3f'), x, c.gy + 4.6 * s, z, 1.2, 0.6, 1.2);
  c.blockers.push({ x, z, r: 0.7 });
}
function propFern(c: Ctx, x: number, z: number, s: number): void {
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + c.rnd();
    part(c.prop, new THREE.ConeGeometry(0.16 * s, 1.1 * s, 5), G('#3a7a3f'),
      x + Math.cos(a) * 0.3, c.gy + 0.35 * s, z + Math.sin(a) * 0.3, 1, 1, 1, 0, 0.9);
  }
}
function propBloom(c: Ctx, x: number, z: number, s: number): void {
  c.bush.push({ x, z, s: 1.5 * s });
  for (let i = 0; i < 12; i++) {
    const cols = c.pal.flowers;
    c.flower.push({
      x: x + (c.rnd() - 0.5) * 1.6 * s, z: z + (c.rnd() - 0.5) * 1.6 * s,
      c: G(cols[Math.floor(c.rnd() * cols.length)]!),
    });
  }
}
function propLimestone(c: Ctx, x: number, z: number, s: number): void {
  for (let i = 0; i < 2; i++) {
    const px = x + (c.rnd() - 0.5) * 1.6, pz = z + (c.rnd() - 0.5) * 1.6;
    const h = (1.8 + c.rnd() * 1.2) * s;
    part(c.prop, new THREE.CylinderGeometry(0.35 * s, 0.55 * s, h, 7), G('#9a9a90'), px, c.gy + h / 2 - 0.1, pz);
  }
  c.blockers.push({ x, z, r: 0.9 });
}
function propYucca(c: Ctx, x: number, z: number, s: number): void {
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    part(c.prop, new THREE.ConeGeometry(0.11 * s, 1.2 * s, 5), G('#5a7a6a'),
      x + Math.cos(a) * 0.35 * s, c.gy + 0.4 * s, z + Math.sin(a) * 0.35 * s, 1, 1, 1, 0, 0.75);
  }
}
function propBoulder(c: Ctx, x: number, z: number, s: number): void {
  c.blockers.push({ x, z, r: 1.5 * s });
}
function propCoconut(c: Ctx, x: number, z: number, s: number): void {
  for (let i = 0; i < 5; i++) {
    part(c.prop, new THREE.SphereGeometry(0.22 * s, 8, 6), G('#6b4a22'),
      x + (c.rnd() - 0.5) * 0.9, c.gy + 0.18 * s + (i > 2 ? 0.3 * s : 0), z + (c.rnd() - 0.5) * 0.9);
  }
  c.blockers.push({ x, z, r: 0.6 });
}
function propBanana(c: Ctx, x: number, z: number, s: number): void {
  for (let i = 0; i < 3; i++) {
    const px = x + (c.rnd() - 0.5) * 1.6, pz = z + (c.rnd() - 0.5) * 1.6;
    c.trunk.push({ x: px, z: pz, h: 2.6 * s, r: 0.16 * s, gy: c.gy });
    c.canopy.push({ x: px, y: c.gy + 2.7 * s, z: pz, sx: 1.9 * s, sy: 0.55 * s, sz: 1.9 * s });
  }
  c.blockers.push({ x, z, r: 0.8 });
}
function propHedge(c: Ctx, x: number, z: number, s: number): void {
  const a = c.rnd() * Math.PI;
  const dx = Math.cos(a), dz = Math.sin(a);
  for (let i = -1.5; i <= 1.5; i++) {
    part(c.prop, new THREE.BoxGeometry(1.1, 0.95 * s, 1.1), G('#2f6e35'),
      x + dx * i * 1.05, c.gy + 0.45 * s, z + dz * i * 1.05, 1, 1, 1, a);
  }
  for (let i = -1; i <= 1; i += 2) c.blockers.push({ x: x + dx * i, z: z + dz * i, r: 0.9 });
}
function propCypress(c: Ctx, x: number, z: number, s: number): void {
  part(c.prop, new THREE.CylinderGeometry(0.12, 0.16, 0.8, 6), G('#5c4530'), x, c.gy + 0.4, z);
  part(c.prop, new THREE.ConeGeometry(0.75 * s, 3.1 * s, 8), G('#2c5a2e'), x, c.gy + 2.2 * s, z);
  c.blockers.push({ x, z, r: 0.55 });
}
function propYam(c: Ctx, x: number, z: number, s: number): void {
  for (let i = 0; i < 3; i++) {
    part(c.prop, new THREE.SphereGeometry(0.55 * s, 8, 6), G('#7a5230'),
      x + (i - 1) * 0.9 * s, c.gy + 0.05, z + (c.rnd() - 0.5) * 0.4, 1, 0.55, 1);
  }
}
function propCalabash(c: Ctx, x: number, z: number, s: number): void {
  for (let i = 0; i < 4; i++) {
    part(c.prop, new THREE.SphereGeometry((0.24 + c.rnd() * 0.12) * s, 8, 6), G('#8a9a3a'),
      x + (c.rnd() - 0.5) * 1.0, c.gy + 0.22 * s + (i === 3 ? 0.35 * s : 0), z + (c.rnd() - 0.5) * 1.0);
  }
  c.blockers.push({ x, z, r: 0.6 });
}
function propUmbrella(c: Ctx, x: number, z: number, s: number): void {
  part(c.prop, new THREE.CylinderGeometry(0.05, 0.05, 2.2, 6), G('#8a5f36'), x, c.gy + 1.1, z);
  part(c.prop, new THREE.ConeGeometry(1.6 * s, 0.7 * s, 10), G('#c8443a'), x, c.gy + 2.3, z);
  part(c.prop, new THREE.ConeGeometry(0.5 * s, 0.3 * s, 8), G('#f5efe0'), x, c.gy + 2.7, z);
  c.blockers.push({ x, z, r: 0.5 });
}
function propSurfboard(c: Ctx, x: number, z: number, s: number): void {
  part(c.prop, new THREE.CapsuleGeometry(0.26, 1.5, 3, 8),
    G(c.rnd() < 0.5 ? '#e8a13c' : '#3f8fd4'), x, c.gy + 0.85, z, 1, 1, 0.35, c.rnd() * 3, 0.28);
}
function propSandcastle(c: Ctx, x: number, z: number, s: number): void {
  part(c.prop, new THREE.CylinderGeometry(0.7 * s, 0.8 * s, 0.5 * s, 10), G('#e0c080'), x, c.gy + 0.25 * s, z);
  part(c.prop, new THREE.CylinderGeometry(0.45 * s, 0.5 * s, 0.45 * s, 9), G('#e0c080'), x, c.gy + 0.7 * s, z);
  part(c.prop, new THREE.ConeGeometry(0.3 * s, 0.4 * s, 8), G('#d4b070'), x, c.gy + 1.1 * s, z);
  c.blockers.push({ x, z, r: 0.8 });
}
function propLilytub(c: Ctx, x: number, z: number, s: number): void {
  part(c.prop, new THREE.CylinderGeometry(1.2 * s, 1.1 * s, 0.4 * s, 12), G('#5a4630'), x, c.gy + 0.2 * s, z);
  part(c.prop, new THREE.CylinderGeometry(1.05 * s, 1.05 * s, 0.1, 12), G('#2e5b52'), x, c.gy + 0.42 * s, z);
  for (let i = 0; i < 5; i++) {
    c.flower.push({
      x: x + (c.rnd() - 0.5) * 1.4 * s, z: z + (c.rnd() - 0.5) * 1.4 * s,
      c: G(c.pal.flowers[i % c.pal.flowers.length]!),
    });
  }
  c.blockers.push({ x, z, r: 1.3 * s });
}
function propKash(c: Ctx, x: number, z: number, s: number): void {
  for (let i = 0; i < 9; i++) {
    const px = x + (c.rnd() - 0.5) * 1.6, pz = z + (c.rnd() - 0.5) * 1.6;
    part(c.prop, new THREE.CylinderGeometry(0.02, 0.03, 1.5 * s, 4), G('#7a8a5a'), px, c.gy + 0.75 * s, pz);
    part(c.prop, new THREE.ConeGeometry(0.09 * s, 0.55 * s, 5), G('#f5f2e8'), px, c.gy + 1.7 * s, pz);
  }
}
function propJute(c: Ctx, x: number, z: number, s: number): void {
  for (let i = 0; i < 9; i++) {
    part(c.prop, new THREE.CylinderGeometry(0.05, 0.05, 1.7 * s, 5), G('#a8803f'),
      x + (c.rnd() - 0.5) * 0.5, c.gy + 0.8 * s, z + (c.rnd() - 0.5) * 0.5, 1, 1, 1, 0, (c.rnd() - 0.5) * 0.3);
  }
  part(c.prop, new THREE.BoxGeometry(0.5, 0.12, 0.5), G('#5a3a20'), x, c.gy + 1.0 * s, z);
  c.blockers.push({ x, z, r: 0.5 });
}
function propMushroom(c: Ctx, x: number, z: number, s: number): void {
  for (let i = 0; i < 4; i++) {
    const px = x + (c.rnd() - 0.5) * 1.2 * s, pz = z + (c.rnd() - 0.5) * 1.2 * s;
    const ms = (0.7 + c.rnd() * 0.7) * s;
    part(c.prop, new THREE.CylinderGeometry(0.09 * ms, 0.12 * ms, 0.4 * ms, 7), G('#efe6d0'), px, c.gy + 0.2 * ms, pz);
    part(c.prop, new THREE.SphereGeometry(0.24 * ms, 9, 6, 0, Math.PI * 2, 0, Math.PI / 2), G('#c8443a'), px, c.gy + 0.38 * ms, pz);
    part(c.prop, new THREE.SphereGeometry(0.045 * ms, 5, 4), G('#f5efe0'), px + 0.1 * ms, c.gy + 0.52 * ms, pz);
  }
}
function propWoodpile(c: Ctx, x: number, z: number, s: number): void {
  const a = c.rnd() * Math.PI;
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 3 - row; i++) {
      part(c.prop, new THREE.CylinderGeometry(0.14 * s, 0.14 * s, 1.4 * s, 7), G('#6b4423'),
        x + (i - (2 - row) / 2) * 0.3 * s, c.gy + 0.14 * s + row * 0.26 * s, z, 1, 1, 1, a + Math.PI / 2, Math.PI / 2);
    }
  }
  c.blockers.push({ x, z, r: 0.8 });
}
function propLupin(c: Ctx, x: number, z: number, s: number): void {
  for (let i = 0; i < 6; i++) {
    const px = x + (c.rnd() - 0.5) * 1.2, pz = z + (c.rnd() - 0.5) * 1.2;
    part(c.prop, new THREE.CylinderGeometry(0.03, 0.04, 0.7 * s, 5), G('#3a6b2f'), px, c.gy + 0.35 * s, pz);
    part(c.prop, new THREE.ConeGeometry(0.1 * s, 0.55 * s, 6), G('#8a6ad8'), px, c.gy + 0.95 * s, pz);
  }
}
function propLobelia(c: Ctx, x: number, z: number, s: number): void {
  part(c.prop, new THREE.SphereGeometry(0.5 * s, 8, 6), G('#4a7a3f'), x, c.gy + 0.15 * s, z, 1, 0.45, 1);
  part(c.prop, new THREE.ConeGeometry(0.22 * s, 1.9 * s, 7), G('#3f6f5a'), x, c.gy + 1.2 * s, z);
  c.blockers.push({ x, z, r: 0.45 });
}
function propErica(c: Ctx, x: number, z: number, s: number): void {
  for (let i = 0; i < 3; i++) {
    c.bush.push({ x: x + (c.rnd() - 0.5) * 2, z: z + (c.rnd() - 0.5) * 2, s: 0.9 * s });
  }
}

export const PROPS: Record<PropKind, (c: Ctx, x: number, z: number, s: number) => void> = {
  matka: propMatka, hay: propHay, mudwall: propMudwall, cane: propCane, crop: propCrop,
  bamboo: propBamboo, fern: propFern, bloom: propBloom, limestone: propLimestone,
  yucca: propYucca, boulder: propBoulder, coconut: propCoconut, banana: propBanana,
  hedge: propHedge, cypress: propCypress, yam: propYam, calabash: propCalabash,
  umbrella: propUmbrella, surfboard: propSurfboard, sandcastle: propSandcastle,
  lilytub: propLilytub, kash: propKash, jute: propJute, mushroom: propMushroom,
  woodpile: propWoodpile, lupin: propLupin, lobelia: propLobelia, erica: propErica,
};
