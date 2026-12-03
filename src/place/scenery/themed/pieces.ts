// Rounded clay set-piece library: ~45 reusable parametric pieces for the
// Round-3 themed habitats. Every piece pushes vertex-coloured geometry into
// ctx.clay; the theme engine merges it all into one static mesh. Keep segment
// counts low; charm comes from colour and proportion, not triangles.
import * as THREE from 'three';

export interface Ctx {
  clay: THREE.BufferGeometry[];
  rnd: () => number;
  H: (x: number, z: number) => number;
  block: (x: number, z: number, r: number) => void;
}

const C = (hex: string): THREE.Color => new THREE.Color(hex);

/** Paint + place one geometry into the clay merge list. */
export function put(
  ctx: Ctx, geo: THREE.BufferGeometry, hex: string,
  x: number, y: number, z: number,
  sx = 1, sy = 1, sz = 1, ry = 0, rx = 0, rz = 0, jit = 0,
): void {
  if (rx) geo.rotateX(rx);
  if (rz) geo.rotateZ(rz);
  if (ry) geo.rotateY(ry);
  geo.scale(sx, sy, sz);
  geo.translate(x, y, z);
  const n = geo.attributes.position.count;
  const col = C(hex);
  const arr = new Float32Array(n * 3);
  const r = ctx.rnd;
  for (let i = 0; i < n; i++) {
    const j = jit ? 1 + (r() - 0.5) * jit : 1;
    arr[i * 3] = col.r * j; arr[i * 3 + 1] = col.g * j; arr[i * 3 + 2] = col.b * j;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  ctx.clay.push(geo);
}

export const B = (ctx: Ctx, w: number, h: number, d: number, hex: string, x: number, y: number, z: number, ry = 0): void =>
  put(ctx, new THREE.BoxGeometry(w, h, d), hex, x, y, z, 1, 1, 1, ry);
/** Hand-made wobble on a sphere so clay blobs avoid a machined look. */
function clayify(g: THREE.BufferGeometry, r: number, amp = 0.07): THREE.BufferGeometry {
  const p = g.attributes.position as THREE.BufferAttribute;
  const f = 2.4 / Math.max(0.2, r);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const k = 1 + amp * (Math.sin(x * f + 1.3) * Math.sin(y * f * 1.1 + 0.4) + Math.sin(z * f * 0.9 + 2.1) * 0.6);
    p.setXYZ(i, x * k, y * k, z * k);
  }
  g.computeVertexNormals();
  return g;
}
export const SP = (ctx: Ctx, r: number, hex: string, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1): void =>
  put(ctx, clayify(new THREE.SphereGeometry(r, 12, 9), r), hex, x, y, z, sx, sy, sz);
export const CY = (ctx: Ctx, rt: number, rb: number, h: number, hex: string, x: number, y: number, z: number, seg = 12): void =>
  put(ctx, new THREE.CylinderGeometry(rt, rb, h, seg), hex, x, y, z);
export const CO = (ctx: Ctx, r: number, h: number, hex: string, x: number, y: number, z: number, seg = 12, ry = 0): void =>
  put(ctx, new THREE.ConeGeometry(r, h, seg), hex, x, y, z, 1, 1, 1, ry);

export type RoofKind = 'gable' | 'hip' | 'flat' | 'horn' | 'boat' | 'thatch' | 'dome';
export interface HouseOpts {
  w?: number; d?: number; wallH?: number; wall?: string; roof?: string;
  roofKind?: RoofKind; trim?: string; floors?: number; s?: number;
  base?: string; door?: string;
}

/** Chunky clay house; roofKind picks the silhouette. y = ground.
 *  Walls sit on a stone foundation course; door, windows, corner trims and
 *  eaves all read at toy distance. The house faces the arena so the door,
 *  windows and step land on the wall instead of floating beside it. */
export function house(ctx: Ctx, x: number, y: number, z: number, o: HouseOpts = {}): void {
  const s = o.s ?? 1;
  const w = (o.w ?? 3.4) * s, d = (o.d ?? 2.8) * s;
  const floors = o.floors ?? 1;
  const wallH = (o.wallH ?? 2.0) * s * (1 + (floors - 1) * 0.85);
  const wall = o.wall ?? '#e8d5ae', roof = o.roof ?? '#a8443a', trim = o.trim ?? '#6b4423';
  const base = o.base ?? '#9a9486', door = o.door ?? '#5a3a22';
  // Door + windows face the arena; the whole house squares to that face.
  const face = Math.atan2(-x, -z);
  const ry = face;
  const fx = Math.sin(face), fz = Math.cos(face);
  const c = Math.cos(face), sn = Math.sin(face);
  // Foundation: stone slab course + individual base stones + front step.
  B(ctx, w + 0.3 * s, 0.4 * s, d + 0.3 * s, base, x, y + 0.12 * s, z, ry);
  for (let i = 0; i < 6; i++) {
    const off = (i - 2.5) * (w / 6);
    SP(ctx, 0.16 * s, i % 2 ? base : trim, x + c * off + fx * (d / 2 + 0.1), y + 0.12 * s, z - sn * off + fz * (d / 2 + 0.1), 1.2, 0.7, 1);
  }
  B(ctx, w, wallH, d, wall, x, y + 0.2 * s + wallH / 2, z, ry);
  const baseY = y + 0.2 * s;
  // Corner trim boards.
  for (const [e, f] of [[-1, -1], [-1, 1], [1, -1], [1, 1]] as const) {
    const lx = (e * w) / 2, lz = (f * d) / 2;
    B(ctx, 0.18 * s, wallH, 0.18 * s, trim, x + c * lx + sn * lz, baseY + wallH / 2, z - sn * lx + c * lz, face);
  }
  // Plinth trim where walls meet the foundation.
  B(ctx, w + 0.12 * s, 0.14 * s, d + 0.12 * s, trim, x, baseY + 0.35 * s, z, ry);
  // Door leaf + frame + lintel + step, centred on the arena face.
  const dw = d / 2 + 0.02;
  B(ctx, 0.82 * s, 1.36 * s, 0.1, trim, x + fx * dw, baseY + 0.68 * s, z + fz * dw, face);
  B(ctx, 0.6 * s, 1.16 * s, 0.12, door, x + fx * (dw + 0.02), baseY + 0.6 * s, z + fz * (dw + 0.02), face);
  B(ctx, 1.0 * s, 0.16 * s, 0.2, trim, x + fx * (dw + 0.02), baseY + 1.44 * s, z + fz * (dw + 0.02), face);
  B(ctx, 1.0 * s, 0.14 * s, 0.55 * s, base, x + fx * (dw + 0.28), baseY + 0.05 * s, z + fz * (dw + 0.28), face);
  // Windows: frame, warm pane, sill, shutters. Upper row on tall houses.
  const winRows = wallH > 3.2 * s ? [0.62, 1.35] : [0.62];
  for (const wy of winRows) {
    for (const e of [-1, 1]) {
      const wx = x + fx * (d / 2 + 0.02) - fz * w * 0.28 * e;
      const wz = z + fz * (d / 2 + 0.02) + fx * w * 0.28 * e;
      B(ctx, 0.78 * s, 0.78 * s, 0.1, trim, wx, baseY + wallH * wy, wz, face);
      B(ctx, 0.56 * s, 0.56 * s, 0.12, '#ffe9b0', wx + fx * 0.02, baseY + wallH * wy, wz + fz * 0.02, face);
      B(ctx, 0.9 * s, 0.1 * s, 0.22 * s, base, wx, baseY + wallH * wy - 0.45 * s, wz, face);
      B(ctx, 0.24 * s, 0.66 * s, 0.08, trim, wx - fz * 0.52 * s, baseY + wallH * wy, wz + fx * 0.52 * s, face);
      B(ctx, 0.24 * s, 0.66 * s, 0.08, trim, wx + fz * 0.52 * s, baseY + wallH * wy, wz - fx * 0.52 * s, face);
    }
  }
  const top = baseY + wallH;
  const rk = o.roofKind ?? 'gable';
  if (rk === 'flat') {
    B(ctx, w + 0.45 * s, 0.12 * s, d + 0.45 * s, trim, x, top + 0.02 * s, z, ry);
    B(ctx, w + 0.3 * s, 0.22 * s, d + 0.3 * s, roof, x, top + 0.16 * s, z, ry);
    B(ctx, w * 0.4, 0.5 * s, d * 0.4, trim, x - c * w * 0.2, top + 0.45 * s, z + sn * w * 0.2, ry); // roof hut
  } else if (rk === 'dome') {
    CY(ctx, Math.min(w, d) * 0.5, Math.min(w, d) * 0.55, 0.5 * s, trim, x, top + 0.2 * s, z, 16);
    B(ctx, w + 0.3 * s, 0.18 * s, d + 0.3 * s, trim, x, top + 0.02 * s, z, ry);
    put(ctx, new THREE.SphereGeometry(Math.min(w, d) * 0.42, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), roof, x, top + 0.3 * s, z);
    SP(ctx, 0.12 * s, '#e8a13c', x, top + Math.min(w, d) * 0.42 + 0.35 * s, z);
  } else if (rk === 'thatch') {
    CY(ctx, Math.max(w, d) * 0.78, Math.max(w, d) * 0.84, 0.22 * s, trim, x, top + 0.05 * s, z, 12);
    put(ctx, new THREE.ConeGeometry(Math.max(w, d) * 0.72, 1.6 * s, 8), roof, x, top + 0.85 * s, z, 1, 1, 1, ry + Math.PI / 4);
    SP(ctx, 0.14 * s, trim, x, top + 1.7 * s, z);
  } else if (rk === 'horn' || rk === 'boat') {
    // Minang horn / Toraja boat roof: saddle curve with upswept tips.
    const len = Math.max(w, d) * 0.75;
    B(ctx, w * 0.9 + 0.3 * s, 0.3 * s, d * 0.9 + 0.3 * s, trim, x, top + 0.08 * s, z, ry);
    B(ctx, w * 0.9, 0.3 * s, d * 0.9, roof, x, top + 0.28 * s, z, ry);
    for (const e of [-1, 1]) {
      const tip = new THREE.ConeGeometry(0.32 * s, 1.7 * s, 8);
      const off = (len * 0.62) * e;
      put(ctx, tip, roof, x + Math.cos(ry) * off, top + 0.9 * s, z - Math.sin(ry) * off, 1, 1, 1, 0, 0, -e * 0.7);
    }
    if (rk === 'boat') B(ctx, w * 0.5, 1.1 * s, 0.25 * s, trim, x, top - 0.25 * s, z, ry);
  } else {
    // Gable: prism; hip: squashed pyramid. Eaves slab gives the roof thickness.
    const over = 0.35 * s, h = (rk === 'hip' ? 1.1 : 1.3) * s;
    B(ctx, w + over * 2 + 0.15 * s, 0.16 * s, d + over * 2 + 0.15 * s, trim, x, top + 0.04 * s, z, ry);
    if (rk === 'hip') {
      put(ctx, new THREE.ConeGeometry(Math.max(w, d) * 0.72, h, 8), roof, x, top + h / 2 + 0.08, z, 1, 1, d / Math.max(w, d), ry + Math.PI / 4);
    } else {
      const prism = new THREE.CylinderGeometry(0.01, 1, h, 4, 1);
      put(ctx, prism, roof, x, top + h / 2 + 0.08, z, (w / 2 + over) * 1.42, 1, (d / 2 + over) * 1.42, ry + Math.PI / 4);
      for (const e of [-1, 1]) { // gable-end barge boards
        B(ctx, 0.12 * s, h * 0.9, 0.3 * s, trim, x + c * e * (w / 2 + over * 0.9), top + h * 0.45, z - sn * e * (w / 2 + over * 0.9), face);
      }
    }
  }
  ctx.block(x, z, Math.max(w, d) * 0.62);
}

/** Tall landmark-ish tower: minaret, stupa spindle, lighthouse, silo crown. */
export function tower(ctx: Ctx, x: number, y: number, z: number, o: { r?: number; h?: number; body?: string; top?: string; topKind?: 'dome' | 'cone' | 'flat' | 'crown' | 'light' } = {}): void {
  const r = o.r ?? 1.1, h = o.h ?? 7, body = o.body ?? '#d9c39a', top = o.top ?? '#3f6b8a';
  const tk = o.topKind ?? 'dome';
  CY(ctx, r * 0.85, r, h, body, x, y + h / 2 - 0.05, z, 14);
  B(ctx, r * 2.7, 0.5, r * 2.7, body, x, y + 0.2, z);
  if (tk === 'dome') {
    put(ctx, new THREE.SphereGeometry(r * 0.95, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), top, x, y + h, z);
    SP(ctx, 0.14, '#e8a13c', x, y + h + r * 0.95 + 0.1, z);
  } else if (tk === 'cone') {
    CO(ctx, r * 1.05, r * 2.2, top, x, y + h + r * 1.1, z, 14);
  } else if (tk === 'crown') {
    CY(ctx, r * 1.05, r * 1.05, 0.7, top, x, y + h + 0.3, z, 14);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      B(ctx, 0.3, 0.6, 0.3, top, x + Math.cos(a) * r, y + h + 0.85, z + Math.sin(a) * r);
    }
  } else if (tk === 'light') {
    CY(ctx, r * 0.7, r * 0.7, 1.1, '#f5efe0', x, y + h + 0.5, z, 10);
    CO(ctx, r * 0.9, 0.8, top, x, y + h + 1.45, z, 10);
  } else {
    CY(ctx, r * 1.02, r * 1.02, 0.35, top, x, y + h + 0.12, z, 14);
  }
  ctx.block(x, z, r + 0.7);
}

/** Ceremonial gate: two pylons + lintel, optional arch ring. */
export function gate(ctx: Ctx, x: number, y: number, z: number, o: { w?: number; h?: number; body?: string; trim?: string; ry?: number } = {}): void {
  const w = o.w ?? 4.2, h = o.h ?? 4.6, body = o.body ?? '#b8443a', trim = o.trim ?? '#e8a13c';
  const ry = o.ry ?? Math.atan2(-x, -z);
  const c = Math.cos(ry), s = Math.sin(ry);
  for (const e of [-1, 1]) {
    const px = x + c * e * w * 0.32, pz = z - s * e * w * 0.32;
    B(ctx, 1.1, 0.5, 1.1, '#9a9486', px, y + 0.25, pz, ry); // stone footing
    B(ctx, 0.9, h, 0.9, body, px, y + h / 2, pz, ry);
    B(ctx, 1.0, h * 0.5, 0.15, trim, px + s * 0.5, y + h * 0.45, pz + c * 0.5, ry); // inset panel
    B(ctx, 1.2, 0.35, 1.2, trim, px, y + h + 0.15, pz, ry);
    B(ctx, 0.8, 0.3, 0.8, body, px, y + h + 0.45, pz, ry); // stepped merlon
  }
  B(ctx, w * 0.78, 0.8, 1.0, body, x, y + h - 0.4, z, ry);
  B(ctx, w * 0.9, 0.25, 1.15, trim, x, y + h + 0.12, z, ry);
  ctx.block(x, z, w * 0.32);
}

/** Courtyard wall run with cap. */
export function wallRun(ctx: Ctx, x: number, y: number, z: number, o: { len?: number; h?: number; body?: string; cap?: string; ry?: number } = {}): void {
  const len = o.len ?? 8, h = o.h ?? 1.6, body = o.body ?? '#e8d5ae', cap = o.cap ?? '#6b4423';
  const ry = o.ry ?? 0;
  B(ctx, len, h, 0.45, body, x, y + h / 2 - 0.05, z, ry);
  B(ctx, len + 0.15, 0.18, 0.6, cap, x, y + h, z, ry);
  ctx.block(x, z, len * 0.4);
}

/** Open pavilion: plinth, posts, hipped roof. */
export function pavilion(ctx: Ctx, x: number, y: number, z: number, o: { r?: number; body?: string; roof?: string } = {}): void {
  const r = o.r ?? 2.4, body = o.body ?? '#b8443a', roof = o.roof ?? '#3f6b5a';
  put(ctx, new THREE.CylinderGeometry(r, r * 1.08, 0.5, 6), '#d9c9a8', x, y + 0.2, z);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.26;
    CY(ctx, 0.13, 0.15, 2.2, body, x + Math.cos(a) * r * 0.8, y + 1.55, z + Math.sin(a) * r * 0.8, 6);
  }
  put(ctx, new THREE.ConeGeometry(r * 1.35, 1.5, 6), roof, x, y + 3.35, z, 1, 1, 1, 0.26);
  SP(ctx, 0.2, '#e8a13c', x, y + 4.2, z);
  ctx.block(x, z, r);
}

/** Tiered East-Asian pagoda. */
export function pagoda(ctx: Ctx, x: number, y: number, z: number, o: { tiers?: number; body?: string; roof?: string; s?: number } = {}): void {
  const tiers = o.tiers ?? 3, body = o.body ?? '#b8443a', roof = o.roof ?? '#3f4a5a', s = o.s ?? 1;
  let yy = y;
  put(ctx, new THREE.CylinderGeometry(2.2 * s, 2.4 * s, 0.6 * s, 6), '#cfc4ae', x, yy + 0.25 * s, z);
  yy += 0.55 * s;
  for (let t = 0; t < tiers; t++) {
    const r = (1.9 - t * 0.35) * s;
    CY(ctx, r * 0.82, r * 0.9, 1.3 * s, body, x, yy + 0.65 * s, z, 6);
    put(ctx, new THREE.ConeGeometry((r + 0.7) * s, 0.8 * s, 6), roof, x, yy + 1.65 * s, z);
    yy += 1.95 * s;
  }
  SP(ctx, 0.22 * s, '#e8a13c', x, yy + 0.3 * s, z);
  ctx.block(x, z, 2.4 * s);
}

/** Market stall with striped cloth canopy. */
export function stall(ctx: Ctx, x: number, y: number, z: number, o: { body?: string; cloth?: string; cloth2?: string; ry?: number } = {}): void {
  const body = o.body ?? '#8a5f36', cloth = o.cloth ?? '#c8443a', cloth2 = o.cloth2 ?? '#f5efe0';
  const ry = o.ry ?? ctx.rnd() * Math.PI;
  B(ctx, 1.9, 0.9, 1.1, body, x, y + 0.7, z, ry);
  B(ctx, 2.0, 0.12, 1.2, '#6b4423', x, y + 1.2, z, ry);
  for (const e of [-1, 1]) for (const f of [-1, 1]) {
    const px = x + Math.cos(ry) * e * 0.9 - Math.sin(ry) * f * 0.5;
    const pz = z + Math.sin(ry) * e * 0.9 + Math.cos(ry) * f * 0.5;
    CY(ctx, 0.06, 0.06, 2.0, body, px, y + 1.0, pz, 6);
  }
  const c = Math.cos(ry), s = Math.sin(ry);
  for (let i = 0; i < 5; i++) {
    const off = (i - 2) * 0.44;
    B(ctx, 0.42, 0.08, 1.5, i % 2 ? cloth : cloth2, x + c * off, y + 2.15 + Math.abs(off) * 0.1, z - s * off, ry);
  }
  ctx.block(x, z, 1.3);
}

/** Boat kinds: row, sail, house, canoe, ferry. y = water level. */
export function boat(ctx: Ctx, x: number, y: number, z: number, o: { len?: number; body?: string; kind?: 'row' | 'sail' | 'house' | 'canoe' | 'ferry'; ry?: number } = {}): void {
  const len = o.len ?? 3.4, body = o.body ?? '#6b4423', kind = o.kind ?? 'row';
  const ry = o.ry ?? ctx.rnd() * Math.PI * 2;
  const hull = new THREE.SphereGeometry(1, 9, 6);
  put(ctx, hull, body, x, y - 0.15, z, len / 2, 0.42, 0.55, ry);
  B(ctx, len * 0.86, 0.12, 0.8, '#8a5f36', x, y + 0.22, z, ry);
  if (kind === 'sail') {
    CY(ctx, 0.07, 0.07, 3.0, '#4a2d15', x, y + 1.6, z, 6);
    put(ctx, new THREE.ConeGeometry(0.9, 1.8, 4), '#f5efe0', x, y + 2.2, z, 1, 1, 0.25, ry);
  } else if (kind === 'house') {
    B(ctx, len * 0.5, 1.0, 0.9, '#e8d5ae', x, y + 0.75, z, ry);
    put(ctx, new THREE.ConeGeometry(0.9, 0.7, 4), '#8a5f36', x, y + 1.55, z, 1, 1, 1, ry + Math.PI / 4);
  } else if (kind === 'ferry') {
    B(ctx, len * 0.7, 0.5, 1.0, '#f5efe0', x, y + 0.5, z, ry);
    B(ctx, len * 0.7, 0.3, 1.05, '#3f6b8a', x, y + 0.9, z, ry);
  }
}

/** Simple arched footbridge. */
export function bridge(ctx: Ctx, x: number, y: number, z: number, o: { len?: number; mat?: string; ry?: number } = {}): void {
  const len = o.len ?? 9, mat = o.mat ?? '#8a5f36', ry = o.ry ?? 0;
  const c = Math.cos(ry), s = Math.sin(ry);
  B(ctx, 1.6, 0.3, len, mat, x, y + 0.75, z, ry);
  for (const e of [-1, 1]) {
    B(ctx, 0.12, 0.7, len, mat, x + c * e * 0.8, y + 1.2, z - s * e * 0.8, ry);
    for (let i = -2; i <= 2; i++) {
      B(ctx, 0.14, 0.7, 0.14, mat, x + c * e * 0.8 + s * i * (len / 5.4), y + 1.2, z - s * e * 0.8 + c * i * (len / 5.4), ry);
    }
  }
  for (const e of [-1, 1]) CY(ctx, 0.3, 0.35, 1.0, '#9a9486', x + s * e * len * 0.42, y + 0.2, z + c * e * len * 0.42, 7);
}

/** Bullock cart: bed, two big disc wheels, shafts. */
export function cart(ctx: Ctx, x: number, y: number, z: number, o: { body?: string; ry?: number; load?: string } = {}): void {
  const body = o.body ?? '#8a5f36', ry = o.ry ?? ctx.rnd() * Math.PI;
  B(ctx, 1.1, 0.35, 2.2, body, x, y + 0.85, z, ry);
  const c = Math.cos(ry), s = Math.sin(ry);
  for (const e of [-1, 1]) {
    put(ctx, new THREE.CylinderGeometry(0.62, 0.62, 0.14, 10), '#5a3a22', x + c * e * 0.72, y + 0.62, z - s * e * 0.72, 1, 1, 1, 0, 0, Math.PI / 2);
    put(ctx, new THREE.CylinderGeometry(0.16, 0.16, 0.18, 8), '#e8a13c', x + c * e * 0.72, y + 0.62, z - s * e * 0.72, 1, 1, 1, 0, 0, Math.PI / 2);
  }
  B(ctx, 0.12, 0.12, 1.8, '#5a3a22', x + s * 0, y + 0.8, z, ry);
  if (o.load) SP(ctx, 0.55, o.load, x, y + 1.35, z, 1.1, 0.8, 1.4);
  ctx.block(x, z, 1.4);
}

/** Draw well: stone ring, posts, little roof, bucket. */
export function well(ctx: Ctx, x: number, y: number, z: number, o: { stone?: string; roof?: string } = {}): void {
  const stone = o.stone ?? '#9a9486', roof = o.roof ?? '#8a5f36';
  put(ctx, new THREE.CylinderGeometry(1.0, 1.1, 0.9, 10, 1, true), stone, x, y + 0.45, z);
  put(ctx, new THREE.TorusGeometry(0.95, 0.14, 7, 12), stone, x, y + 0.92, z, 1, 1, 1, 0, Math.PI / 2);
  for (const e of [-1, 1]) CY(ctx, 0.09, 0.09, 2.2, '#5a3a22', x + e * 0.95, y + 1.6, z, 6);
  B(ctx, 2.3, 0.12, 0.12, '#5a3a22', x, y + 2.6, z);
  put(ctx, new THREE.ConeGeometry(1.6, 0.8, 4), roof, x, y + 3.05, z, 1, 1, 1, Math.PI / 4);
  B(ctx, 0.3, 0.3, 0.3, '#6b4423', x, y + 2.0, z);
  ctx.block(x, z, 1.4);
}

/** Carved drum cluster. */
export function drums(ctx: Ctx, x: number, y: number, z: number, o: { n?: number; body?: string } = {}): void {
  const n = o.n ?? 3, body = o.body ?? '#8a4a2a';
  for (let i = 0; i < n; i++) {
    const px = x + (ctx.rnd() - 0.5) * 1.6, pz = z + (ctx.rnd() - 0.5) * 1.6;
    const h = 0.7 + ctx.rnd() * 0.4;
    CY(ctx, 0.3, 0.24, h, body, px, y + h / 2, pz, 8);
    CY(ctx, 0.32, 0.32, 0.08, '#f5efe0', px, y + h + 0.02, pz, 8);
  }
  ctx.block(x, z, 1.0);
}

/** Lantern on a post. */
export function lanternPost(ctx: Ctx, x: number, y: number, z: number, o: { color?: string } = {}): void {
  CY(ctx, 0.07, 0.09, 2.4, '#4a2d15', x, y + 1.2, z, 6);
  put(ctx, new THREE.SphereGeometry(0.22, 8, 7), o.color ?? '#e86a3a', x, y + 2.2, z, 1, 1.25, 1);
  CO(ctx, 0.26, 0.18, '#4a2d15', x, y + 2.55, z, 6);
  ctx.block(x, z, 0.35);
}

/** Crates + sacks pile. */
export function crates(ctx: Ctx, x: number, y: number, z: number, o: { n?: number } = {}): void {
  const n = o.n ?? 4;
  for (let i = 0; i < n; i++) {
    const px = x + (ctx.rnd() - 0.5) * 1.8, pz = z + (ctx.rnd() - 0.5) * 1.8;
    if (ctx.rnd() < 0.5) B(ctx, 0.6, 0.6, 0.6, '#9a7a4e', px, y + 0.3 + (i > 1 ? 0.6 : 0), pz, ctx.rnd());
    else SP(ctx, 0.42, '#c9a06a', px, y + 0.32, pz, 1, 0.75, 1);
  }
  ctx.block(x, z, 1.2);
}

/** Haystack with pole. */
export function hay(ctx: Ctx, x: number, y: number, z: number, o: { s?: number } = {}): void {
  const s = o.s ?? 1;
  CY(ctx, 1.0 * s, 1.1 * s, 0.5 * s, '#a8803f', x, y + 0.25 * s, z, 9);
  CO(ctx, 1.15 * s, 1.5 * s, '#d9b45a', x, y + 1.2 * s, z, 9);
  CY(ctx, 0.06, 0.06, 2.6 * s, '#5a3a22', x, y + 1.3 * s, z, 6);
  ctx.block(x, z, 1.1 * s);
}

/** Crop rows: paddy, tea, corn, cotton, sorghum. */
export function crops(ctx: Ctx, x: number, y: number, z: number, o: { kind?: 'paddy' | 'tea' | 'corn' | 'cotton' | 'sorghum'; rows?: number; cols?: number; step?: number } = {}): void {
  const kind = o.kind ?? 'paddy', rows = o.rows ?? 4, cols = o.cols ?? 6, step = o.step ?? 0.9;
  const ry = ctx.rnd() * Math.PI;
  const c = Math.cos(ry), s = Math.sin(ry);
  const at = (i: number, j: number): [number, number] => [x + c * i * step - s * j * step, z - s * i * step - c * j * step];
  for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
    const [px, pz] = at(i - rows / 2, j - cols / 2);
    const py = ctx.H(px, pz);
    if (kind === 'paddy') {
      CO(ctx, 0.16, 0.5, ctx.rnd() < 0.5 ? '#5da24e' : '#7cc465', px, py + 0.25, pz, 5);
    } else if (kind === 'tea') {
      SP(ctx, 0.32, ctx.rnd() < 0.5 ? '#2f6e35' : '#4a8a3f', px, py + 0.22, pz, 1, 0.7, 1);
    } else if (kind === 'corn') {
      CY(ctx, 0.05, 0.06, 1.4, '#4a7a2f', px, py + 0.7, pz, 5);
      SP(ctx, 0.2, '#e8c83a', px, py + 1.45, pz, 0.8, 1.1, 0.8);
    } else if (kind === 'cotton') {
      CY(ctx, 0.05, 0.06, 0.8, '#5a6b3a', px, py + 0.4, pz, 5);
      SP(ctx, 0.16, '#f5f2e8', px, py + 0.85, pz);
    } else {
      CY(ctx, 0.05, 0.06, 1.1, '#7a6b35', px, py + 0.55, pz, 5);
      SP(ctx, 0.14, '#a8443a', px, py + 1.15, pz);
    }
  }
  ctx.block(x, z, Math.max(rows, cols) * step * 0.4);
}

// ---- Clay trees: squat trunk + blob canopy, species colours. ----
function clayTree(ctx: Ctx, x: number, y: number, z: number, trunkH: number, trunkR: number, trunkC: string, blobs: [number, number, number, number, string][], s = 1): void {
  CY(ctx, trunkR * s, trunkR * 1.3 * s, trunkH * s, trunkC, x, y + (trunkH * s) / 2 - 0.05, z, 7);
  for (const [ox, oy, oz, r, hex] of blobs) SP(ctx, r * s, hex, x + ox * s, y + oy * s, z + oz * s, 1.25, 0.8, 1.25);
  ctx.block(x, z, Math.max(0.5, trunkR * s * 2.4));
}
export function palm(ctx: Ctx, x: number, y: number, z: number, o: { s?: number } = {}): void {
  const s = o.s ?? 1, lean = (ctx.rnd() - 0.5) * 1.2;
  CY(ctx, 0.14 * s, 0.2 * s, 4.2 * s, '#7a6a52', x + lean / 2, y + 2.05 * s, z, 7);
  const tx = x + lean, ty = y + 4.2 * s;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + ctx.rnd() * 0.4;
    put(ctx, new THREE.SphereGeometry(0.5 * s, 7, 5), i % 2 ? '#3a7a3a' : '#5da24e',
      tx + Math.cos(a) * 1.1 * s, ty - 0.25 * s, z + Math.sin(a) * 1.1 * s, 2.0, 0.32, 0.9, a);
  }
  SP(ctx, 0.2 * s, '#6b4a30', tx, ty - 0.35 * s, z, 1, 0.8, 1);
  ctx.block(x, z, 0.5);
}
export function banana(ctx: Ctx, x: number, y: number, z: number, o: { s?: number } = {}): void {
  const s = o.s ?? 1;
  CY(ctx, 0.16 * s, 0.22 * s, 1.6 * s, '#6aaa4f', x, y + 0.75 * s, z, 7);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    put(ctx, new THREE.SphereGeometry(0.4 * s, 7, 5), '#4a8a3f', x + Math.cos(a) * 0.8 * s, y + (1.9 + (i % 2) * 0.3) * s, z + Math.sin(a) * 0.8 * s, 1.7, 0.3, 0.8, a);
  }
  ctx.block(x, z, 0.5);
}
export function pine(ctx: Ctx, x: number, y: number, z: number, o: { s?: number; leaf?: string } = {}): void {
  const s = o.s ?? 1, leaf = o.leaf ?? '#2f5b3a';
  CY(ctx, 0.16 * s, 0.24 * s, 1.4 * s, '#5a4230', x, y + 0.65 * s, z, 7);
  CO(ctx, 1.4 * s, 2.0 * s, leaf, x, y + 2.2 * s, z, 8);
  CO(ctx, 1.0 * s, 1.6 * s, leaf, x, y + 3.4 * s, z, 8);
  ctx.block(x, z, 0.8 * s);
}
export function birch(ctx: Ctx, x: number, y: number, z: number, o: { s?: number } = {}): void {
  const s = o.s ?? 1;
  put(ctx, new THREE.CylinderGeometry(0.13 * s, 0.18 * s, 2.6 * s, 7), '#e3ddd0', x, y + 1.25 * s, z);
  B(ctx, 0.3 * s, 0.5 * s, 0.05, '#4a4a44', x, y + 1.1 * s, z + 0.16 * s);
  SP(ctx, 0.9 * s, '#7aaa55', x, y + 3.0 * s, z, 1.2, 0.9, 1.2);
  SP(ctx, 0.6 * s, '#a8c86a', x + 0.5 * s, y + 2.5 * s, z + 0.3 * s);
  ctx.block(x, z, 0.45);
}
export function maple(ctx: Ctx, x: number, y: number, z: number, o: { s?: number; leaf?: string } = {}): void {
  const s = o.s ?? 1;
  clayTree(ctx, x, y, z, 2.0, 0.2, '#5a4230',
    [[0, 3.1, 0, 1.1, o.leaf ?? '#c86a2a'], [0.7, 2.6, 0.3, 0.7, o.leaf ?? '#d88a3a'], [-0.6, 2.7, -0.3, 0.65, '#e8a13c']], s);
}
export function juniper(ctx: Ctx, x: number, y: number, z: number, o: { s?: number } = {}): void {
  const s = o.s ?? 1;
  CY(ctx, 0.3 * s, 0.42 * s, 1.6 * s, '#4a3524', x, y + 0.7 * s, z, 8);
  CO(ctx, 1.1 * s, 2.6 * s, '#3a5b3a', x, y + 2.8 * s, z, 8);
  SP(ctx, 0.4 * s, '#4a6b42', x, y + 1.6 * s, z, 1.2, 0.9, 1.2);
  ctx.block(x, z, 0.7 * s);
}
export function baobab(ctx: Ctx, x: number, y: number, z: number, o: { s?: number } = {}): void {
  const s = o.s ?? 1;
  CY(ctx, 0.9 * s, 1.2 * s, 2.6 * s, '#8a6a52', x, y + 1.25 * s, z, 9);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    CY(ctx, 0.14 * s, 0.2 * s, 1.4 * s, '#8a6a52', x + Math.cos(a) * 0.7 * s, y + 3.1 * s, z + Math.sin(a) * 0.7 * s, 6);
  }
  SP(ctx, 1.3 * s, '#5a8a3f', x, y + 3.9 * s, z, 1.3, 0.55, 1.3);
  ctx.block(x, z, 1.2 * s);
}
export function acacia(ctx: Ctx, x: number, y: number, z: number, o: { s?: number } = {}): void {
  const s = o.s ?? 1;
  CY(ctx, 0.16 * s, 0.24 * s, 2.4 * s, '#5a4230', x, y + 1.15 * s, z, 7);
  put(ctx, new THREE.SphereGeometry(1.7 * s, 9, 6), '#5a7a3a', x, y + 2.9 * s, z, 1, 0.32, 1);
  put(ctx, new THREE.SphereGeometry(1.1 * s, 8, 5), '#6a8a42', x + 0.9 * s, y + 2.7 * s, z + 0.4 * s, 1, 0.32, 1);
  ctx.block(x, z, 0.5);
}
export function mangrove(ctx: Ctx, x: number, y: number, z: number, o: { s?: number } = {}): void {
  const s = o.s ?? 1;
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + ctx.rnd();
    put(ctx, new THREE.CylinderGeometry(0.07 * s, 0.1 * s, 1.4 * s, 5), '#4e3a26',
      x + Math.cos(a) * 0.5 * s, y + 0.4 * s, z + Math.sin(a) * 0.5 * s, 1, 1, 1, 0, Math.cos(a) * 0.5, Math.sin(a) * -0.5);
  }
  SP(ctx, 1.0 * s, '#2f6e35', x, y + 1.9 * s, z, 1.3, 0.7, 1.3);
  SP(ctx, 0.6 * s, '#4a8a45', x + 0.6 * s, y + 1.6 * s, z, 1.2, 0.7, 1.2);
  ctx.block(x, z, 0.9 * s);
}
export function willow(ctx: Ctx, x: number, y: number, z: number, o: { s?: number } = {}): void {
  const s = o.s ?? 1;
  CY(ctx, 0.2 * s, 0.3 * s, 2.0 * s, '#5a4a36', x, y + 0.95 * s, z, 7);
  put(ctx, new THREE.SphereGeometry(1.4 * s, 9, 7), '#6aaa4f', x, y + 2.6 * s, z, 1, 1.05, 1);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    put(ctx, new THREE.CylinderGeometry(0.05 * s, 0.02 * s, 1.6 * s, 5), '#7cbf5a',
      x + Math.cos(a) * 1.2 * s, y + 1.9 * s, z + Math.sin(a) * 1.2 * s);
  }
  ctx.block(x, z, 0.6);
}
export function blossom(ctx: Ctx, x: number, y: number, z: number, o: { s?: number; petal?: string } = {}): void {
  const s = o.s ?? 1, petal = o.petal ?? '#e8a0b0';
  CY(ctx, 0.18 * s, 0.26 * s, 2.0 * s, '#4e3a26', x, y + 0.95 * s, z, 7);
  SP(ctx, 1.1 * s, petal, x, y + 2.8 * s, z, 1.25, 0.85, 1.25);
  SP(ctx, 0.7 * s, '#f5d0d8', x + 0.6 * s, y + 2.4 * s, z + 0.4 * s);
  ctx.block(x, z, 0.5);
}
export function fig(ctx: Ctx, x: number, y: number, z: number, o: { s?: number } = {}): void {
  const s = o.s ?? 1;
  clayTree(ctx, x, y, z, 2.2, 0.3, '#5f4632',
    [[0, 3.3, 0, 1.5, '#3a8038'], [1.0, 2.8, 0.5, 0.9, '#4a9440'], [-0.9, 2.9, -0.4, 0.85, '#2f6e35']], s);
}

// ---- Animals: chunky clay blobs, faces toward ry. ----
function legs(ctx: Ctx, x: number, y: number, z: number, w: number, h: number, hex: string, ry: number): void {
  const c = Math.cos(ry), s = Math.sin(ry);
  for (const [e, f] of [[-1, -1], [-1, 1], [1, -1], [1, 1]] as const) {
    CY(ctx, 0.09, 0.11, h, hex, x + c * e * w - s * f * w * 0.6, y + h / 2, z + s * e * w + c * f * w * 0.6, 6);
  }
}
export function deer(ctx: Ctx, x: number, y: number, z: number, o: { hex?: string; ry?: number } = {}): void {
  const hex = o.hex ?? '#b08954', ry = o.ry ?? 0;
  SP(ctx, 0.42, hex, x, y + 0.75, z, 1, 0.95, 1.35);
  legs(ctx, x, y, z, 0.22, 0.55, hex, ry);
  const fx = Math.sin(ry), fz = Math.cos(ry);
  CY(ctx, 0.11, 0.13, 0.6, hex, x + fx * 0.5, y + 1.25, z + fz * 0.5, 6);
  SP(ctx, 0.2, hex, x + fx * 0.62, y + 1.6, z + fz * 0.62, 0.85, 1, 1.1);
  CO(ctx, 0.05, 0.3, '#e8e0cc', x + fx * 0.62 - 0.1, y + 1.85, z + fz * 0.62, 5);
  CO(ctx, 0.05, 0.3, '#e8e0cc', x + fx * 0.62 + 0.1, y + 1.85, z + fz * 0.62, 5);
  ctx.block(x, z, 0.7);
}
export function buffalo(ctx: Ctx, x: number, y: number, z: number, o: { ry?: number } = {}): void {
  const ry = o.ry ?? 0;
  SP(ctx, 0.6, '#4a4a52', x, y + 0.95, z, 1, 0.95, 1.4);
  legs(ctx, x, y, z, 0.3, 0.6, '#3a3a42', ry);
  const fx = Math.sin(ry), fz = Math.cos(ry);
  SP(ctx, 0.34, '#4a4a52', x + fx * 0.85, y + 1.25, z + fz * 0.85);
  put(ctx, new THREE.TorusGeometry(0.42, 0.07, 6, 10, Math.PI), '#d9c9a8', x + fx * 0.95, y + 1.5, z + fz * 0.95, 1, 1, 1, ry);
  ctx.block(x, z, 1.1);
}
export function pelican(ctx: Ctx, x: number, y: number, z: number, o: { ry?: number } = {}): void {
  const ry = o.ry ?? 0, fx = Math.sin(ry), fz = Math.cos(ry);
  SP(ctx, 0.34, '#f2f2ea', x, y + 0.55, z, 1, 1.1, 1.25);
  SP(ctx, 0.18, '#f2f2ea', x + fx * 0.3, y + 1.0, z + fz * 0.3);
  B(ctx, 0.12, 0.1, 0.55, '#e8a13c', x + fx * 0.55, y + 0.95, z + fz * 0.55, ry);
  CY(ctx, 0.07, 0.07, 0.4, '#e8a13c', x, y + 0.2, z, 6);
  ctx.block(x, z, 0.5);
}
export function macaw(ctx: Ctx, x: number, y: number, z: number, o: { hex?: string; ry?: number } = {}): void {
  const ry = o.ry ?? 0;
  SP(ctx, 0.22, o.hex ?? '#c8443a', x, y + 0.9, z, 1, 1.2, 1);
  SP(ctx, 0.12, '#f5efe0', x, y + 1.1, z + 0.16);
  B(ctx, 0.1, 0.5, 0.12, '#2e6b8a', x, y + 0.45, z - 0.15, ry);
  CY(ctx, 0.05, 0.05, 0.5, '#6b4a30', x, y + 0.55, z, 6);
  ctx.block(x, z, 0.4);
}
export function seal(ctx: Ctx, x: number, y: number, z: number, o: { ry?: number } = {}): void {
  const ry = o.ry ?? 0;
  put(ctx, new THREE.SphereGeometry(0.5, 9, 7), '#8a8a92', x, y + 0.45, z, 1, 0.75, 1.7, ry);
  SP(ctx, 0.22, '#8a8a92', x + Math.sin(ry) * 0.85, y + 0.7, z + Math.cos(ry) * 0.85);
  put(ctx, new THREE.ConeGeometry(0.16, 0.5, 6), '#7a7a82', x - Math.sin(ry) * 0.8, y + 0.35, z - Math.cos(ry) * 0.8, 1, 1, 1, ry, 0, 1.2);
  ctx.block(x, z, 0.9);
}
export function camel(ctx: Ctx, x: number, y: number, z: number, o: { ry?: number } = {}): void {
  const ry = o.ry ?? 0, hex = '#c09a5e';
  SP(ctx, 0.5, hex, x, y + 1.15, z, 1, 1, 1.4);
  SP(ctx, 0.3, hex, x, y + 1.75, z, 0.9, 0.9, 0.9);
  legs(ctx, x, y, z, 0.26, 0.9, hex, ry);
  const fx = Math.sin(ry), fz = Math.cos(ry);
  CY(ctx, 0.13, 0.15, 0.7, hex, x + fx * 0.65, y + 1.6, z + fz * 0.65, 6);
  SP(ctx, 0.2, hex, x + fx * 0.8, y + 2.0, z + fz * 0.8, 0.9, 1, 1.1);
  ctx.block(x, z, 1.1);
}
export function cat(ctx: Ctx, x: number, y: number, z: number, o: { hex?: string } = {}): void {
  const hex = o.hex ?? '#e8a13c';
  put(ctx, new THREE.ConeGeometry(0.3, 0.7, 8), hex, x, y + 0.35, z);
  SP(ctx, 0.22, hex, x, y + 0.85, z);
  CO(ctx, 0.07, 0.18, hex, x - 0.12, y + 1.1, z, 5);
  CO(ctx, 0.07, 0.18, hex, x + 0.12, y + 1.1, z, 5);
  put(ctx, new THREE.CylinderGeometry(0.05, 0.05, 0.5, 6), hex, x + 0.3, y + 0.5, z, 1, 1, 1, 0, 0, 1.1);
  ctx.block(x, z, 0.45);
}
export function ducks(ctx: Ctx, x: number, y: number, z: number, o: { n?: number } = {}): void {
  const n = o.n ?? 3;
  for (let i = 0; i < n; i++) {
    const px = x + (ctx.rnd() - 0.5) * 2.2, pz = z + (ctx.rnd() - 0.5) * 2.2;
    SP(ctx, 0.16, i % 2 ? '#f5efe0' : '#e8a13c', px, y + 0.16, pz, 1, 0.85, 1.25);
    SP(ctx, 0.09, i % 2 ? '#f5efe0' : '#e8a13c', px, y + 0.32, pz + 0.14);
  }
}

// ---- Culture, water, landform pieces. ----
/** Standing carved pole / memorial statue. */
export function statue(ctx: Ctx, x: number, y: number, z: number, o: { h?: number; body?: string } = {}): void {
  const h = o.h ?? 2.6, body = o.body ?? '#8a6a4a';
  B(ctx, 1.2, 0.5, 1.2, '#9a9486', x, y + 0.2, z);
  CY(ctx, 0.35, 0.45, h * 0.55, body, x, y + 0.5 + h * 0.27, z, 8);
  SP(ctx, 0.32, body, x, y + 0.5 + h * 0.55 + 0.35, z, 0.9, 1.15, 0.9);
  B(ctx, 0.9, 0.5, 0.35, body, x, y + 0.5 + h * 0.55, z);
  ctx.block(x, z, 0.9);
}
/** Market cloth: awning panel or hanging banner. */
export function cloth(ctx: Ctx, x: number, y: number, z: number, o: { w?: number; h?: number; hex?: string; hex2?: string; ry?: number } = {}): void {
  const w = o.w ?? 2.4, h = o.h ?? 1.4, hex = o.hex ?? '#c8443a', hex2 = o.hex2 ?? '#f2a33a';
  const ry = o.ry ?? ctx.rnd() * Math.PI;
  const c = Math.cos(ry), s = Math.sin(ry);
  for (let i = 0; i < 4; i++) {
    const off = (i - 1.5) * (w / 4);
    B(ctx, w / 4, h, 0.06, i % 2 ? hex : hex2, x + c * off, y + 1.6, z - s * off, ry);
  }
  for (const e of [-1, 1]) CY(ctx, 0.06, 0.06, 2.3, '#4a2d15', x + c * e * w * 0.48, y + 1.15, z - s * e * w * 0.48, 6);
  ctx.block(x, z, 0.6);
}
/** Tall pennant pole (penjor): curved bamboo + cloth. */
export function penjor(ctx: Ctx, x: number, y: number, z: number, o: { h?: number; hex?: string } = {}): void {
  const h = o.h ?? 6, hex = o.hex ?? '#e8a13c';
  put(ctx, new THREE.CylinderGeometry(0.06, 0.1, h, 6), '#7aa04e', x, y + h / 2, z, 1, 1, 1, 0, 0, 0.12);
  B(ctx, 0.5, 1.6, 0.06, hex, x + 0.55, y + h - 1.4, z);
  B(ctx, 0.35, 1.1, 0.06, '#c8443a', x + 0.75, y + h - 2.2, z);
  ctx.block(x, z, 0.5);
}
/** Ferris wheel: rim, spokes, cabins. Static clay. */
export function ferrisWheel(ctx: Ctx, x: number, y: number, z: number, o: { r?: number; colors?: string[] } = {}): void {
  const r = o.r ?? 4, colors = o.colors ?? ['#c8443a', '#e8a13c', '#3f8ab8', '#3d7a57'];
  const face = Math.atan2(-x, -z);
  for (const e of [-1, 1]) {
    B(ctx, 0.3, r + 1.5, 0.3, '#5a3a22', x + Math.cos(face) * e * 0.7, y + (r + 1) / 2, z - Math.sin(face) * e * 0.7, face);
  }
  const rim = new THREE.TorusGeometry(r, 0.12, 6, 20);
  put(ctx, rim, '#5a3a22', x, y + r + 1, z, 1, 1, 1, face);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const px = x + Math.cos(face) * 0 + Math.sin(face) * Math.cos(a) * r;
    const pz = z - Math.sin(face) * 0 + Math.cos(face) * Math.cos(a) * r;
    B(ctx, 0.5, 0.5, 0.5, colors[i % colors.length]!, px, y + r + 1 + Math.sin(a) * r - 0.4, pz, face);
  }
  ctx.block(x, z, r * 0.7);
}
/** Waterfall sheet (opaque clay foam + blue glass behind). */
export function waterfall(ctx: Ctx, x: number, y: number, z: number, o: { w?: number; h?: number; ry?: number } = {}): void {
  const w = o.w ?? 6, h = o.h ?? 7, ry = o.ry ?? 0;
  B(ctx, w, h, 0.5, '#7ab8d0', x, y + h / 2, z, ry);
  for (let i = 0; i < 5; i++) {
    const off = (i - 2) * (w / 5.4);
    B(ctx, w / 6, h * 0.96, 0.6, i % 2 ? '#f2fbff' : '#d8ecf4', x + Math.cos(ry) * off, y + h / 2, z - Math.sin(ry) * off, ry);
  }
  put(ctx, new THREE.SphereGeometry(w * 0.3, 8, 6), '#f2fbff', x, y + 0.3, z, 1.6, 0.5, 1);
}
/** Lotus cluster on water. y = water level. */
export function lotus(ctx: Ctx, x: number, y: number, z: number, o: { n?: number; bloom?: string } = {}): void {
  const n = o.n ?? 5, bloom = o.bloom ?? '#e87a9a';
  for (let i = 0; i < n; i++) {
    const px = x + (ctx.rnd() - 0.5) * 3, pz = z + (ctx.rnd() - 0.5) * 3;
    put(ctx, new THREE.CylinderGeometry(0.3 + ctx.rnd() * 0.2, 0.32, 0.06, 8), '#3a7a3f', px, y + 0.05, pz);
    if (i % 2 === 0) {
      for (let p = 0; p < 5; p++) {
        const a = (p / 5) * Math.PI * 2;
        put(ctx, new THREE.SphereGeometry(0.11, 6, 5), bloom, px + Math.cos(a) * 0.12, y + 0.22, pz + Math.sin(a) * 0.12, 1, 1.4, 1);
      }
      SP(ctx, 0.09, '#f2d76a', px, y + 0.3, pz);
    }
  }
}
/** Clay peak: volcano, snowcap or karst knob. */
export function mountain(ctx: Ctx, x: number, y: number, z: number, o: { r?: number; h?: number; rock?: string; snow?: boolean } = {}): void {
  const r = o.r ?? 6, h = o.h ?? 9, rock = o.rock ?? '#6a7a5a';
  put(ctx, new THREE.ConeGeometry(r, h, 9), rock, x, y + h / 2 - Math.max(0.4, r * 0.2), z, 1, 1, 1, ctx.rnd());
  if (o.snow) put(ctx, new THREE.ConeGeometry(r * 0.38, h * 0.36, 9), '#f2f4f6', x, y + h - h * 0.18 - 0.4, z);
  ctx.block(x, z, r * 0.75);
}
/** Mogao-style cave facade: cliff band with dark shrine openings. */
export function caveFacade(ctx: Ctx, x: number, y: number, z: number, o: { w?: number; h?: number; rock?: string; ry?: number } = {}): void {
  const w = o.w ?? 14, h = o.h ?? 8, rock = o.rock ?? '#b08954', ry = o.ry ?? 0;
  B(ctx, w, h, 2.5, rock, x, y + h / 2 - 0.3, z, ry);
  B(ctx, w * 0.96, h * 0.3, 2.7, '#8a6840', x, y + h - h * 0.15 - 0.3, z, ry);
  const c = Math.cos(ry), s = Math.sin(ry);
  for (let i = 0; i < 4; i++) {
    const off = (i - 1.5) * w * 0.2;
    B(ctx, 1.1, 1.9, 0.3, '#2e1f14', x + c * off + s * 1.3, y + 1.3, z - s * off + c * 1.3, ry);
    B(ctx, 1.4, 0.25, 0.35, '#7a3a2a', x + c * off + s * 1.3, y + 2.4, z - s * off + c * 1.3, ry);
  }
  ctx.block(x, z, w * 0.4);
}
/** Stilt house over water or floodplain. */
export function stiltHouse(ctx: Ctx, x: number, y: number, z: number, o: { s?: number; wall?: string; roof?: string } = {}): void {
  const s = o.s ?? 1, wall = o.wall ?? '#e8d5ae', roof = o.roof ?? '#8a5f36';
  for (const [e, f] of [[-1, -1], [-1, 1], [1, -1], [1, 1]] as const) {
    CY(ctx, 0.11 * s, 0.13 * s, 1.8 * s, '#5a3a22', x + e * 1.2 * s, y + 0.85 * s, z + f * 1.0 * s, 6);
  }
  B(ctx, 3.0 * s, 0.25 * s, 2.6 * s, '#7a5a3a', x, y + 1.8 * s, z);
  B(ctx, 2.6 * s, 1.5 * s, 2.2 * s, wall, x, y + 2.65 * s, z);
  put(ctx, new THREE.ConeGeometry(2.2 * s, 1.2 * s, 4), roof, x, y + 4.0 * s, z, 1, 1, 1, Math.PI / 4);
  ctx.block(x, z, 1.8 * s);
}
/** Honey hut: small round thatch on posts. */
export function honeyHut(ctx: Ctx, x: number, y: number, z: number, o: { s?: number } = {}): void {
  const s = o.s ?? 1;
  for (const [e, f] of [[-1, -1], [-1, 1], [1, -1], [1, 1]] as const) {
    CY(ctx, 0.09 * s, 0.09 * s, 1.2 * s, '#5a3a22', x + e * 0.8 * s, y + 0.6 * s, z + f * 0.8 * s, 5);
  }
  CY(ctx, 1.1 * s, 1.2 * s, 1.0 * s, '#c9a06a', x, y + 1.6 * s, z, 8);
  CO(ctx, 1.4 * s, 0.9 * s, '#d9b45a', x, y + 2.5 * s, z, 8);
  ctx.block(x, z, 1.2 * s);
}
/** Wooden fence run. */
export function fence(ctx: Ctx, x: number, y: number, z: number, o: { len?: number; ry?: number; mat?: string } = {}): void {
  const len = o.len ?? 6, ry = o.ry ?? 0, mat = o.mat ?? '#7a5a3a';
  const c = Math.cos(ry), s = Math.sin(ry);
  for (let i = 0; i <= 5; i++) {
    const off = (i - 2.5) * (len / 5);
    B(ctx, 0.14, 1.0, 0.14, mat, x + c * off, y + 0.5, z - s * off, ry);
  }
  for (const hh of [0.45, 0.8]) B(ctx, len, 0.1, 0.08, mat, x, y + hh, z, ry);
}
/** Farm silo with dome cap. */
export function silo(ctx: Ctx, x: number, y: number, z: number, o: { h?: number; body?: string } = {}): void {
  const h = o.h ?? 5, body = o.body ?? '#b8b0a0';
  CY(ctx, 1.1, 1.15, h, body, x, y + h / 2, z, 10);
  put(ctx, new THREE.SphereGeometry(1.1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), '#8a8578', x, y + h, z);
  ctx.block(x, z, 1.5);
}
/** Groundnut pyramid: stacked sack cone. */
export function groundnut(ctx: Ctx, x: number, y: number, z: number, o: { s?: number } = {}): void {
  const s = o.s ?? 1;
  put(ctx, new THREE.ConeGeometry(1.3 * s, 1.8 * s, 8), '#c9a06a', x, y + 0.9 * s, z);
  put(ctx, new THREE.ConeGeometry(1.32 * s, 0.5 * s, 8, 1, true), '#8a6840', x, y + 0.35 * s, z);
  ctx.block(x, z, 1.3 * s);
}
