// Square board geometry + painted canvas tops for ludo, feixingqi and snakes.
// Ludo track: the standard 52-cell ring on a 15x15 grid (clockwise travel),
// matching the engine's STARTS [0,13,26,39] and SAFE set. Four corner turns
// cut the base corners diagonally, as on printed boards.
import * as THREE from 'three';

export const CELL = 0.42; // metres per ludo/feixing grid cell (15 x 0.42 = 6.3 m)
export const gridX = (c: number): number => (c - 7) * CELL;
export const gridZ = (r: number): number => (r - 7) * CELL;

type RC = [c: number, r: number];

function buildTrack(): RC[] {
  const t: RC[] = [];
  const run = (r: number, c: number, dr: number, dc: number, n: number): void => {
    for (let i = 0; i < n; i++) t.push([c + dc * i, r + dr * i]);
  };
  run(6, 1, 0, 1, 5);
  run(5, 6, -1, 0, 6); t.push([7, 0]);
  run(0, 8, 1, 0, 6); run(6, 9, 0, 1, 6); t.push([14, 7]);
  run(8, 14, 0, -1, 6); run(9, 8, 1, 0, 6); t.push([7, 14]);
  run(14, 6, -1, 0, 6); run(8, 5, 0, -1, 6); t.push([0, 7]); t.push([0, 6]);
  return t;
}

/** TRACK[abs] = [col,row] for engine absolute cells 0..51. Seat s enters at s*13. */
export const LUDO_TRACK: RC[] = buildTrack();
/** Six home-run cells per seat (engine p 51..56), then 57 = centre. */
export const LUDO_HOME: RC[][] = [
  [[1, 7], [2, 7], [3, 7], [4, 7], [5, 7], [6, 7]],
  [[7, 1], [7, 2], [7, 3], [7, 4], [7, 5], [7, 6]],
  [[13, 7], [12, 7], [11, 7], [10, 7], [9, 7], [8, 7]],
  [[7, 13], [7, 12], [7, 11], [7, 10], [7, 9], [7, 8]],
];
/** Yard token spots (p = -1): four painted circles per corner, quota uses the first. */
export const YARD_SLOTS: RC[][] = [
  [[2, 2], [3, 2], [2, 3], [3, 3]],
  [[11, 2], [12, 2], [11, 3], [12, 3]],
  [[11, 11], [12, 11], [11, 12], [12, 12]],
  [[2, 11], [3, 11], [2, 12], [3, 12]],
];
/** Feixingqi: every track cell belongs to exactly one seat's colour. */
export const trackOwner = (abs: number): number => ((abs % 4) + 4) % 4;

export const SEAT_COLORS = ['#c8443a', '#3d7a57', '#e8a13c', '#3f6fb5'];
const INK = '#17212b';

export const SNAKE_CELL = 0.63; // 10 x 0.63 = 6.3 m, same footprint
export function snakeXZ(n: number): [number, number] {
  const c = Math.min(100, Math.max(1, n));
  const row = Math.floor((c - 1) / 10);
  const k = (c - 1) % 10;
  const col = row % 2 === 1 ? 9 - k : k;
  return [(col - 4.5) * SNAKE_CELL, (4.5 - row) * SNAKE_CELL];
}

export const SENET_CELL = 0.63; // 3 rows of 10, same 6.3 m footprint
export function senetXZ(n: number): [number, number] {
  const c = Math.min(30, Math.max(1, n));
  const row = Math.floor((c - 1) / 10); // 0,1,2 top to bottom
  const k = (c - 1) % 10;
  const col = row % 2 === 1 ? 9 - k : k; // boustrophedon: every row snakes back
  return [(col - 4.5) * SENET_CELL, (row - 1) * 2.1];
}

/** Painted board surface height; tokens and pieces rest here. */
export const TOP_Y = 0.38;

export type RaceKind = 'ludo' | 'feixing' | 'snakes' | 'senet';
export interface RaceTokens {
  order: string[];
  tokens: Record<string, number[]>;
}

/** Cell-exact world position for engine seat progress p (-1 yard, 57 done). */
export function raceCellPos(kind: RaceKind, t: RaceTokens, seat: number, p: number, tok: number): THREE.Vector3 {
  if (kind === 'snakes') {
    if (p <= 0) return new THREE.Vector3(-2.6 + seat * 0.55, TOP_Y, 2.9);
    const [x, z] = snakeXZ(Math.min(100, p));
    const q = (seat * 2 + tok) % 4;
    return new THREE.Vector3(x + (q % 2 === 0 ? -0.09 : 0.09), TOP_Y, z + (q < 2 ? -0.09 : 0.09));
  }
  if (kind === 'senet') {
    if (p <= 0) return new THREE.Vector3(-2.2 + tok * 0.42, TOP_Y, 2.9); // waiting pieces
    if (p > 30) return new THREE.Vector3((seat === 0 ? -1 : 1) * (1.9 + (tok % 5) * 0.3), TOP_Y, 2.9); // borne off
    const [x, z] = senetXZ(p);
    const q = (seat * 2 + tok) % 4;
    return new THREE.Vector3(x + (q % 2 === 0 ? -0.1 : 0.1), TOP_Y, z + (q < 2 ? -0.1 : 0.1));
  }
  if (p < 0) {
    const [c, r] = (YARD_SLOTS[seat % 4] as RC[])[tok % 4] as RC;
    return new THREE.Vector3(gridX(c), TOP_Y, gridZ(r));
  }
  if (p <= 50) {
    const [c, r] = LUDO_TRACK[(((seat * 13 + p) % 52) + 52) % 52] as RC;
    const q = (seat * 2 + tok) % 4;
    return new THREE.Vector3(gridX(c) + (q % 2 === 0 ? -0.08 : 0.08), TOP_Y, gridZ(r) + (q < 2 ? -0.08 : 0.08));
  }
  if (p >= 57) return new THREE.Vector3((seat - 1.5) * 0.16, TOP_Y, (seat - 1.5) * 0.16);
  const [c, r] = (LUDO_HOME[seat % 4] as RC[])[p - 51] as RC;
  return new THREE.Vector3(gridX(c), TOP_Y, gridZ(r));
}

function makeCanvas(s: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const cv = document.createElement('canvas');
  cv.width = cv.height = s;
  return [cv, cv.getContext('2d') as CanvasRenderingContext2D];
}
function toTex(cv: HTMLCanvasElement): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
function shade(hex: string, f: number): string {
  const n = parseInt(hex.slice(1), 16);
  const m = (v: number): number => Math.max(0, Math.min(255, Math.round(v * f)));
  return `rgb(${m((n >> 16) & 255)},${m((n >> 8) & 255)},${m(n & 255)})`;
}

function paintBase(g: CanvasRenderingContext2D, S: number): void {
  g.fillStyle = '#e6c795';
  g.fillRect(0, 0, S, S);
}

function paintYards(g: CanvasRenderingContext2D, cell: number, hangar: boolean): void {
  const corners: RC[] = [[0, 0], [9, 0], [9, 9], [0, 9]];
  for (let s = 0; s < 4; s++) {
    const [cc, rr] = corners[s] as RC;
    const x = cc * cell, y = rr * cell, w = 6 * cell;
    g.fillStyle = SEAT_COLORS[s] as string;
    g.beginPath();
    g.roundRect(x + 3, y + 3, w - 6, w - 6, 26);
    g.fill();
    g.fillStyle = 'rgba(255,255,255,0.20)';
    g.beginPath();
    g.roundRect(x + 14, y + 14, w - 28, w - 28, 20);
    g.fill();
    for (const [sc, sr] of YARD_SLOTS[s] as RC[]) {
      const cx = (sc + 0.5) * cell, cy = (sr + 0.5) * cell;
      g.fillStyle = '#fffdf4';
      g.beginPath();
      g.arc(cx, cy, cell * 0.36, 0, Math.PI * 2);
      g.fill();
      g.lineWidth = 3;
      g.strokeStyle = INK;
      g.globalAlpha = 0.45;
      g.stroke();
      g.globalAlpha = 1;
      if (hangar) { // little delta-wing glyph in the seat colour
        g.fillStyle = SEAT_COLORS[s] as string;
        const r = cell * 0.16;
        g.beginPath();
        g.moveTo(cx, cy - r); g.lineTo(cx + r, cy + r); g.lineTo(cx, cy + r * 0.4); g.lineTo(cx - r, cy + r);
        g.closePath();
        g.fill();
      }
    }
  }
}

function paintHomeAndCentre(g: CanvasRenderingContext2D, cell: number): void {
  for (let s = 0; s < 4; s++) {
    g.fillStyle = SEAT_COLORS[s] as string;
    for (const [c, r] of LUDO_HOME[s] as RC[]) g.fillRect(c * cell + 1, r * cell + 1, cell - 2, cell - 2);
  }
  // Centre: four home triangles meeting in the middle.
  const x0 = 6 * cell, x1 = 9 * cell, xm = 7.5 * cell;
  const tris: [string, [number, number][]][] = [
    [SEAT_COLORS[1] as string, [[x0, x0], [x1, x0], [xm, xm]]],
    [SEAT_COLORS[2] as string, [[x1, x0], [x1, x1], [xm, xm]]],
    [SEAT_COLORS[3] as string, [[x1, x1], [x0, x1], [xm, xm]]],
    [SEAT_COLORS[0] as string, [[x0, x1], [x0, x0], [xm, xm]]],
  ];
  for (const [col, pts] of tris) {
    g.fillStyle = col;
    g.beginPath();
    g.moveTo(pts[0][0], pts[0][1]);
    g.lineTo(pts[1][0], pts[1][1]);
    g.lineTo(pts[2][0], pts[2][1]);
    g.closePath();
    g.fill();
  }
  g.fillStyle = '#fffdf4';
  g.beginPath();
  g.arc(xm, xm, cell * 0.22, 0, Math.PI * 2);
  g.fill();
}

function arrow(g: CanvasRenderingContext2D, x: number, y: number, dx: number, dy: number, size: number, color: string): void {
  const a = Math.atan2(dy, dx);
  g.fillStyle = color;
  g.save();
  g.translate(x, y);
  g.rotate(a);
  g.beginPath();
  g.moveTo(size, 0); g.lineTo(-size * 0.7, size * 0.62); g.lineTo(-size * 0.25, 0); g.lineTo(-size * 0.7, -size * 0.62);
  g.closePath();
  g.fill();
  g.restore();
}

export function paintLudo(): THREE.CanvasTexture {
  const S = 1024;
  const [cv, g] = makeCanvas(S);
  const cell = S / 15;
  paintBase(g, S);
  paintYards(g, cell, false);
  // Track squares.
  for (let i = 0; i < 52; i++) {
    const [c, r] = LUDO_TRACK[i] as RC;
    const seat = i % 13 === 0 ? Math.floor(i / 13) : -1; // 0,13,26,39 are starts
    g.fillStyle = seat >= 0 ? (SEAT_COLORS[seat] as string) : '#fffdf4';
    g.fillRect(c * cell + 1, r * cell + 1, cell - 2, cell - 2);
    g.lineWidth = 2;
    g.strokeStyle = 'rgba(23,33,43,0.35)';
    g.strokeRect(c * cell + 1, r * cell + 1, cell - 2, cell - 2);
    if (seat >= 0) {
      const [nc, nr] = LUDO_TRACK[(i + 1) % 52] as RC;
      arrow(g, (c + 0.5) * cell, (r + 0.5) * cell, nc - c, nr - r, cell * 0.26, '#fffdf4');
    }
  }
  // Safe stars (non-start safe cells).
  g.fillStyle = INK;
  g.font = `bold ${Math.round(cell * 0.44)}px sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (const i of [8, 21, 34, 47]) {
    const [c, r] = LUDO_TRACK[i] as RC;
    g.fillText('★', (c + 0.5) * cell, (r + 0.5) * cell + 1);
  }
  paintHomeAndCentre(g, cell);
  return toTex(cv);
}

export function paintFeixing(): THREE.CanvasTexture {
  const S = 1024;
  const [cv, g] = makeCanvas(S);
  const cell = S / 15;
  paintBase(g, S);
  paintYards(g, cell, true);
  // 52 coloured round cells; every cell belongs to one seat (abs % 4).
  for (let i = 0; i < 52; i++) {
    const [c, r] = LUDO_TRACK[i] as RC;
    const seat = trackOwner(i);
    const cx = (c + 0.5) * cell, cy = (r + 0.5) * cell;
    g.fillStyle = '#fffdf4';
    g.beginPath();
    g.arc(cx, cy, cell * 0.46, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = shade(SEAT_COLORS[seat] as string, 1.0);
    g.beginPath();
    g.arc(cx, cy, cell * 0.36, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(255,255,255,0.85)';
    g.beginPath();
    g.arc(cx, cy, cell * 0.13, 0, Math.PI * 2);
    g.fill();
    if (i % 13 === 0) { // launch cell: white ring + arrow
      g.lineWidth = 4;
      g.strokeStyle = '#fffdf4';
      g.beginPath();
      g.arc(cx, cy, cell * 0.42, 0, Math.PI * 2);
      g.stroke();
      const [nc, nr] = LUDO_TRACK[(i + 1) % 52] as RC;
      arrow(g, cx, cy, nc - c, nr - r, cell * 0.2, '#fffdf4');
    }
  }
  // Dotted flight shortcuts: progress 18 -> 30 per seat (engine rule).
  g.lineWidth = 5;
  for (let s = 0; s < 4; s++) {
    const a = LUDO_TRACK[(s * 13 + 18) % 52] as RC;
    const b = LUDO_TRACK[(s * 13 + 30) % 52] as RC;
    g.strokeStyle = SEAT_COLORS[s] as string;
    g.setLineDash([10, 8]);
    g.beginPath();
    g.moveTo((a[0] + 0.5) * cell, (a[1] + 0.5) * cell);
    g.lineTo((b[0] + 0.5) * cell, (b[1] + 0.5) * cell);
    g.stroke();
    g.setLineDash([]);
    arrow(g, (b[0] + 0.5) * cell, (b[1] + 0.5) * cell, b[0] - a[0], b[1] - a[1], cell * 0.22, SEAT_COLORS[s] as string);
  }
  paintHomeAndCentre(g, cell);
  return toTex(cv);
}

export function paintSnakes(): THREE.CanvasTexture {
  const S = 1024;
  const [cv, g] = makeCanvas(S);
  const cell = S / 10;
  for (let n = 1; n <= 100; n++) {
    const row = Math.floor((n - 1) / 10);
    const k = (n - 1) % 10;
    const col = row % 2 === 1 ? 9 - k : k;
    const x = col * cell, y = (9 - row) * cell; // row 0 (1..10) paints at the bottom
    g.fillStyle = (row + col) % 2 === 0 ? '#f3c46e' : '#e9a94f';
    if (n === 100) g.fillStyle = '#f2a33a';
    if (n === 1) g.fillStyle = '#9dc08b';
    g.fillRect(x, y, cell, cell);
    g.lineWidth = 2;
    g.strokeStyle = 'rgba(23,33,43,0.4)';
    g.strokeRect(x + 1, y + 1, cell - 2, cell - 2);
    g.fillStyle = 'rgba(23,33,43,0.78)';
    g.font = `700 ${Math.round(cell * 0.24)}px Mukta, sans-serif`;
    g.textAlign = 'left';
    g.textBaseline = 'top';
    g.fillText(String(n), x + 7, y + 5);
  }
  return toTex(cv);
}

/** Senet: three rows of ten on aged papyrus, gold dividers, marked houses. */
export function paintSenet(): THREE.CanvasTexture {
  const S = 1024;
  const [cv, g] = makeCanvas(S);
  g.fillStyle = '#dfc08a';
  g.fillRect(0, 0, S, S);
  const cell = S / 10, rh = S / 3;
  for (let n = 1; n <= 30; n++) {
    const row = Math.floor((n - 1) / 10);
    const k = (n - 1) % 10;
    const col = row % 2 === 1 ? 9 - k : k;
    const x = col * cell, y = row * rh;
    if (n === 27) g.fillStyle = '#4d7fa3'; // the waters
    else if (n === 26) g.fillStyle = '#7fae6e'; // the house of rest
    else if (n === 15) g.fillStyle = '#b5d3c0'; // the rebirth house
    else if (n === 30) g.fillStyle = '#e8a13c'; // the last house
    else g.fillStyle = (row + col) % 2 === 0 ? '#eed9a4' : '#e4c48d';
    g.fillRect(x, y, cell, rh);
    g.lineWidth = 4;
    g.strokeStyle = n === 30 ? '#8a5a1e' : 'rgba(90,58,30,0.55)';
    g.strokeRect(x + 2, y + 2, cell - 4, rh - 4);
    g.fillStyle = n === 27 ? '#fbf4e4' : 'rgba(35,57,93,0.85)';
    g.font = `700 ${Math.round(cell * 0.22)}px Mukta, sans-serif`;
    g.textAlign = 'left';
    g.textBaseline = 'top';
    g.fillText(String(n), x + 10, y + 8);
    const cx = x + cell / 2, cy = y + rh / 2;
    g.strokeStyle = n === 27 ? '#fbf4e4' : 'rgba(35,57,93,0.7)';
    g.lineWidth = 5;
    if (n === 15 || n === 26) { // ankh: life for rebirth, rest for the weary
      g.beginPath(); g.arc(cx, cy - 14, 13, 0, Math.PI * 2); g.stroke();
      g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx, cy + 34); g.stroke();
      g.beginPath(); g.moveTo(cx - 20, cy + 10); g.lineTo(cx + 20, cy + 10); g.stroke();
    } else if (n === 27) { // three ripples for the waters
      for (let w = -1; w <= 1; w++) {
        g.beginPath(); g.arc(cx, cy + w * 18, 22, Math.PI * 0.15, Math.PI * 0.85); g.stroke();
      }
    } else if (n === 30) { // the sun disc on the last house
      g.fillStyle = '#8a5a1e';
      g.beginPath(); g.arc(cx, cy, 24, 0, Math.PI * 2); g.fill();
    }
    if (n < 30) { // travel arrow toward the next house
      const nn = n + 1;
      const nrow = Math.floor((nn - 1) / 10);
      const nk = (nn - 1) % 10;
      const ncol = nrow % 2 === 1 ? 9 - nk : nk;
      arrow(g, cx, cy + rh * 0.32, ncol - col, 0.001, cell * 0.16, 'rgba(90,58,30,0.5)');
    }
  }
  return toTex(cv);
}

export function paintBoard(kind: 'ludo' | 'feixing' | 'snakes' | 'senet'): THREE.CanvasTexture {
  return kind === 'ludo' ? paintLudo() : kind === 'feixing' ? paintFeixing() : kind === 'senet' ? paintSenet() : paintSnakes();
}

/** Shared token geometries for one board instance; caller disposes. */
export class TokenKit {
  private geos: { dispose(): void }[] = [];
  readonly pawn: THREE.LatheGeometry;
  readonly body: THREE.BoxGeometry;
  readonly wing: THREE.BoxGeometry;
  readonly tail: THREE.BoxGeometry;
  readonly nose: THREE.ConeGeometry;
  readonly pickGeo: THREE.SphereGeometry;
  readonly pickMat: THREE.MeshBasicMaterial;
  constructor() {
    const keep = <T extends { dispose(): void }>(x: T): T => { this.geos.push(x); return x; };
    this.pawn = keep(new THREE.LatheGeometry([
      new THREE.Vector2(0.001, 0), new THREE.Vector2(0.15, 0), new THREE.Vector2(0.15, 0.04),
      new THREE.Vector2(0.09, 0.09), new THREE.Vector2(0.07, 0.14), new THREE.Vector2(0.12, 0.18),
      new THREE.Vector2(0.12, 0.21), new THREE.Vector2(0.07, 0.24), new THREE.Vector2(0.09, 0.3),
      new THREE.Vector2(0.05, 0.34), new THREE.Vector2(0.001, 0.35),
    ], 18));
    this.body = keep(new THREE.BoxGeometry(0.2, 0.14, 0.46));
    this.wing = keep(new THREE.BoxGeometry(0.62, 0.05, 0.18));
    this.tail = keep(new THREE.BoxGeometry(0.24, 0.16, 0.07));
    this.nose = keep(new THREE.ConeGeometry(0.09, 0.16, 10));
    this.pickGeo = keep(new THREE.SphereGeometry(0.34, 8, 6));
    this.pickMat = keep(new THREE.MeshBasicMaterial({ visible: false }));
  }
  /** Group with a `pick` hit-mesh as its last child. */
  token(kind: 'ludo' | 'feixing' | 'snakes' | 'senet', mat: THREE.Material): THREE.Group {
    const g = new THREE.Group();
    if (kind === 'feixing') {
      const body = new THREE.Mesh(this.body, mat);
      body.position.y = 0.12;
      const wing = new THREE.Mesh(this.wing, mat);
      wing.position.y = 0.14;
      const tail = new THREE.Mesh(this.tail, mat);
      tail.position.set(0, 0.17, -0.24);
      const nose = new THREE.Mesh(this.nose, mat);
      nose.rotation.x = Math.PI / 2;
      nose.position.set(0, 0.12, 0.3);
      g.add(body, wing, tail, nose);
      g.traverse((o) => { o.castShadow = true; });
    } else {
      const pawn = new THREE.Mesh(this.pawn, mat);
      pawn.castShadow = true;
      g.add(pawn);
    }
    const pick = new THREE.Mesh(this.pickGeo, this.pickMat);
    pick.position.y = 0.2;
    g.add(pick);
    return g;
  }
  dispose(): void {
    for (const d of this.geos) d.dispose();
  }
}

export interface SnakeLadderDef {
  ladders: { from: number; to: number }[];
  snakes: { from: number; to: number }[];
}

/** 3D snakes (striped clay tubes with heads and eyes) and wooden ladders. */
export function buildSnakesAndLadders(root: THREE.Group, d: SnakeLadderDef, topY: number): { dispose(): void }[] {
  const owned: { dispose(): void }[] = [];
  const keep = <T extends { dispose(): void }>(x: T): T => { owned.push(x); return x; };
  const dummy = new THREE.Object3D();
  const stripe = (c1: string, c2: string): THREE.CanvasTexture => {
    const cv = document.createElement('canvas');
    cv.width = 128; cv.height = 16;
    const g2 = cv.getContext('2d') as CanvasRenderingContext2D;
    for (let i = 0; i < 16; i++) {
      g2.fillStyle = i % 2 === 0 ? c1 : c2;
      g2.fillRect(i * 8, 0, 8, 16);
    }
    const t = keep(new THREE.CanvasTexture(cv));
    t.wrapS = THREE.RepeatWrapping;
    t.repeat.set(7, 1);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  const skins = [stripe('#3d7a57', '#7fae6e'), stripe('#c8443a', '#e89a7c'), stripe('#3f6fb5', '#8fb3e0')];
  const headGeo = keep(new THREE.SphereGeometry(0.21, 14, 10));
  const eyeW = new THREE.InstancedMesh(
    keep(new THREE.SphereGeometry(0.06, 8, 6)), keep(new THREE.MeshBasicMaterial({ color: '#fffdf4' })), d.snakes.length * 2);
  const eyeP = new THREE.InstancedMesh(
    keep(new THREE.SphereGeometry(0.028, 8, 6)), keep(new THREE.MeshBasicMaterial({ color: INK })), d.snakes.length * 2);
  eyeW.frustumCulled = eyeP.frustumCulled = false;
  root.add(eyeW, eyeP);
  owned.push(eyeW, eyeP);
  const maxRail = Math.max(0.5, ...d.ladders.map((lad) => {
    const [ax, az] = snakeXZ(lad.from);
    const [bx, bz] = snakeXZ(lad.to);
    return Math.hypot(bx - ax, bz - az);
  }));
  d.snakes.forEach((sn, si) => {
    const [hx, hz] = snakeXZ(sn.from);
    const [tx, tz] = snakeXZ(sn.to);
    const a = new THREE.Vector3(hx, topY + 0.55, hz);
    const b = new THREE.Vector3(tx, topY + 0.12, tz);
    const lift = 0.5 + Math.min(1.2, a.distanceTo(b) * 0.12);
    const mid = new THREE.Vector3((hx + tx) / 2, topY + lift, (hz + tz) / 2);
    const side = new THREE.Vector3(-(tz - hz), 0, tx - hx).normalize().multiplyScalar(0.5);
    const curve = new THREE.CatmullRomCurve3([a, mid.clone().add(side), mid.clone().addScaledVector(side, -0.6), b]);
    const mat = keep(new THREE.MeshStandardMaterial({ map: skins[si % skins.length], roughness: 0.6, metalness: 0 }));
    const tube = new THREE.Mesh(keep(new THREE.TubeGeometry(curve, 40, 0.11, 10)), mat);
    tube.castShadow = true;
    root.add(tube);
    const tan = curve.getTangentAt(0).setY(0).normalize();
    const head = new THREE.Mesh(headGeo, mat);
    head.position.copy(a).addScaledVector(tan, 0.12);
    head.scale.set(1, 0.9, 1.15);
    head.castShadow = true;
    root.add(head);
    const sideV = new THREE.Vector3(-tan.z, 0, tan.x);
    for (let e = 0; e < 2; e++) {
      const s = e === 0 ? 1 : -1;
      dummy.position.copy(head.position).addScaledVector(sideV, s * 0.1).addScaledVector(tan, 0.12);
      dummy.position.y += 0.07;
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      eyeW.setMatrixAt(si * 2 + e, dummy.matrix);
      dummy.position.addScaledVector(tan, 0.045);
      dummy.updateMatrix();
      eyeP.setMatrixAt(si * 2 + e, dummy.matrix);
    }
  });
  eyeW.instanceMatrix.needsUpdate = true;
  eyeP.instanceMatrix.needsUpdate = true;
  const railT: THREE.Matrix4[] = [];
  const rungT: THREE.Matrix4[] = [];
  const m4 = new THREE.Matrix4();
  const q0 = new THREE.Quaternion();
  const eul = new THREE.Euler();
  for (const lad of d.ladders) {
    const [ax, az] = snakeXZ(lad.from);
    const [bx, bz] = snakeXZ(lad.to);
    const A = new THREE.Vector3(ax, topY + 0.1, az);
    const B = new THREE.Vector3(bx, topY + 0.1, bz);
    const dir = B.clone().sub(A);
    const len = dir.length();
    dir.normalize();
    eul.set(0, Math.atan2(dir.x, dir.z), 0);
    q0.setFromEuler(eul);
    const perp = new THREE.Vector3(dir.z, 0, -dir.x);
    for (const s of [-0.13, 0.13]) {
      m4.compose(A.clone().add(B).multiplyScalar(0.5).addScaledVector(perp, s), q0,
        new THREE.Vector3(1, 1, (len + 0.2) / (maxRail + 0.2)));
      railT.push(m4.clone());
    }
    const n = Math.max(2, Math.floor(len / 0.32));
    for (let i = 1; i < n; i++) {
      m4.compose(A.clone().addScaledVector(dir, (len * i) / n), q0, new THREE.Vector3(1, 1, 1));
      rungT.push(m4.clone());
    }
  }
  const rails = new THREE.InstancedMesh(
    keep(new THREE.BoxGeometry(0.09, 0.08, maxRail + 0.2)),
    keep(new THREE.MeshStandardMaterial({ color: '#8a5a33', roughness: 0.65, metalness: 0 })), railT.length);
  const rungs = new THREE.InstancedMesh(
    keep(new THREE.BoxGeometry(0.32, 0.06, 0.07)),
    keep(new THREE.MeshStandardMaterial({ color: '#c08a4a', roughness: 0.6, metalness: 0 })), Math.max(1, rungT.length));
  railT.forEach((m, i) => rails.setMatrixAt(i, m));
  rungT.forEach((m, i) => rungs.setMatrixAt(i, m));
  rails.instanceMatrix.needsUpdate = true;
  rungs.instanceMatrix.needsUpdate = true;
  rails.frustumCulled = rungs.frustumCulled = false;
  root.add(rails, rungs);
  owned.push(rails, rungs);
  return owned;
}

export function pipTexture(n: number): THREE.CanvasTexture {
  const [cv, g] = makeCanvas(128);
  g.fillStyle = '#fbf4e4';
  g.fillRect(0, 0, 128, 128);
  g.fillStyle = INK;
  const P: Record<number, [number, number][]> = {
    1: [[64, 64]],
    2: [[36, 36], [92, 92]],
    3: [[36, 36], [64, 64], [92, 92]],
    4: [[36, 36], [92, 36], [36, 92], [92, 92]],
    5: [[36, 36], [92, 36], [64, 64], [36, 92], [92, 92]],
    6: [[36, 36], [92, 36], [36, 64], [92, 64], [36, 92], [92, 92]],
  };
  for (const [x, y] of P[n] ?? []) {
    g.beginPath();
    g.arc(x, y, 13, 0, Math.PI * 2);
    g.fill();
  }
  return toTex(cv);
}
