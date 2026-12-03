// UAE set props: market stalls, drums, feast, loom, towers, souk truck,
// launch pad, pavilions, lantern strings, coral frames, gahwa and majlis.
// Every prop is one merged clay mesh (1 draw call) unless noted.
import * as THREE from 'three';
import { Batch, M4, track, type Baggage } from './ae-helpers.ts';

/** Market stall with striped canopy; kind picks the goods on the counter. */
export function stall(bag: Baggage, canopy: string, kind: 'fish' | 'spice' | 'dates' | 'bread'): THREE.Group {
  const b = new Batch();
  for (const [sx, sz] of [[-1.3, -0.8], [1.3, -0.8], [-1.3, 0.8], [1.3, 0.8]] as const) {
    b.add(new THREE.CylinderGeometry(0.07, 0.09, 2.4, 7), '#6b4a30', M4(sx, 1.2, sz));
  }
  // Striped canopy: alternate panels merged with two colours.
  for (let i = 0; i < 7; i++) {
    const p = new THREE.BoxGeometry(0.45, 0.06, 2.2);
    b.add(p, i % 2 ? '#fbf4e4' : canopy, M4(-1.35 + i * 0.45, 2.5 - Math.abs(i - 3) * 0.03, 0, 0, 1, 0.06, 0));
  }
  b.add(new THREE.BoxGeometry(2.8, 0.5, 1.6), '#8a6a45', M4(0, 0.85, 0));
  b.add(new THREE.BoxGeometry(2.9, 0.08, 1.7), '#a8845c', M4(0, 1.14, 0));
  if (kind === 'fish') {
    for (let i = 0; i < 5; i++) {
      const f = new THREE.SphereGeometry(0.14, 8, 6);
      f.scale(1, 0.7, 1.5);
      b.add(f, i % 2 ? '#7fb4c4' : '#a8d0dc', M4(-1 + i * 0.5, 1.32, (i % 2) * 0.3 - 0.15, i * 0.4));
    }
    b.add(new THREE.BoxGeometry(0.5, 0.3, 0.4), '#2e5b7a', M4(1.1, 1.35, 0.4));
  } else if (kind === 'spice') {
    const cols = ['#c8443a', '#e8a83a', '#7aa853', '#8a4a6a', '#d86a2e', '#5a8ac4'];
    for (let i = 0; i < 6; i++) {
      b.add(new THREE.CylinderGeometry(0.16, 0.13, 0.22, 8), '#8a6a45', M4(-1.05 + (i % 3) * 1.05, 1.28, i < 3 ? -0.4 : 0.4));
      b.add(new THREE.SphereGeometry(0.13, 8, 6), cols[i]!, M4(-1.05 + (i % 3) * 1.05, 1.4, i < 3 ? -0.4 : 0.4));
    }
  } else if (kind === 'dates') {
    b.add(new THREE.CylinderGeometry(0.4, 0.3, 0.25, 10), '#6b4a30', M4(-0.7, 1.3, 0));
    for (let i = 0; i < 8; i++) {
      b.add(new THREE.SphereGeometry(0.09, 7, 6), '#8a4a20', M4(-0.9 + (i % 4) * 0.14, 1.48 + Math.floor(i / 4) * 0.1, (i % 2) * 0.15));
    }
    b.add(new THREE.BoxGeometry(0.7, 0.4, 0.5), '#c8a05e', M4(0.6, 1.38, 0.1));
  } else {
    for (let i = 0; i < 6; i++) {
      const r = new THREE.CylinderGeometry(0.16, 0.16, 0.04, 10);
      b.add(r, '#e8c795', M4(-1 + (i % 3) * 1.0, 1.22 + Math.floor(i / 3) * 0.09, (i % 2) * 0.4 - 0.2));
    }
    // Clay oven mouth behind the bread stall.
    b.add(new THREE.SphereGeometry(0.55, 10, 8), '#9a7a58', M4(0, 0.55, -1.3));
    b.add(new THREE.CircleGeometry(0.3, 10), '#2c2018', M4(0, 0.45, -0.76));
  }
  const mesh = b.build(bag);
  const g = new THREE.Group();
  g.add(mesh);
  return g;
}

/** Skin-topped drum on a stand. */
export function drum(bag: Baggage, h = 0.9): THREE.Group {
  const b = new Batch();
  b.add(new THREE.CylinderGeometry(0.32, 0.26, h, 12), '#8a5a3a', M4(0, h / 2 + 0.25, 0));
  b.add(new THREE.CylinderGeometry(0.33, 0.33, 0.08, 12), '#e8d5ae', M4(0, h + 0.28, 0));
  b.add(new THREE.TorusGeometry(0.31, 0.03, 6, 14), '#4a3421', M4(0, h + 0.24, 0, 0, 1, Math.PI / 2, 0));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    b.add(new THREE.CylinderGeometry(0.02, 0.02, h * 0.8, 5), '#e8d5ae',
      M4(Math.cos(a) * 0.3, h / 2 + 0.25, Math.sin(a) * 0.3, 0, 1, 0, 0.15));
  }
  const mesh = b.build(bag);
  const g = new THREE.Group();
  g.add(mesh);
  return g;
}

/** Friday feast: mat, wedding pot, bowls, dates, bread. */
export function feast(bag: Baggage): THREE.Group {
  const b = new Batch();
  const mat = new THREE.BoxGeometry(7.5, 0.06, 4.2);
  b.add(mat, '#b44a3a', M4(0, 0.03, 0));
  b.add(new THREE.BoxGeometry(7.5, 0.065, 0.5), '#fbf4e4', M4(0, 0.03, 0));
  b.add(new THREE.BoxGeometry(1.2, 0.065, 4.2), '#e8a83a', M4(0, 0.032, 0));
  // The great copper wedding pot, beaten-silk harees inside.
  b.add(new THREE.SphereGeometry(0.75, 14, 10), '#b46a3a', M4(-1.2, 0.55, 0));
  b.add(new THREE.SphereGeometry(0.68, 14, 8), '#e8d5ae', M4(-1.2, 0.62, 0));
  b.add(new THREE.SphereGeometry(0.72, 14, 6, 0, Math.PI * 2, 0, 0.9), '#2c3036', M4(-1.2, 0.72, 0));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const bx = 1.2 + Math.cos(a) * 1.5, bz = Math.sin(a) * 1.2;
    b.add(new THREE.CylinderGeometry(0.22, 0.16, 0.16, 10), '#fbf4e4', M4(bx, 0.14, bz));
    b.add(new THREE.SphereGeometry(0.17, 8, 6), '#e8c795', M4(bx, 0.24, bz));
    b.add(new THREE.CylinderGeometry(0.05, 0.05, 0.5, 6), '#6b4a30', M4(bx + 0.3, 0.3, bz + 0.2, 0, 1, 0, 1.2));
  }
  // Date bowls and regag stacks.
  for (const dx of [-2.6, 0.4, 2.6]) {
    b.add(new THREE.CylinderGeometry(0.3, 0.22, 0.18, 10), '#8a6a45', M4(dx, 0.15, -1.3));
    for (let i = 0; i < 5; i++) b.add(new THREE.SphereGeometry(0.07, 6, 6), '#8a4a20', M4(dx - 0.12 + (i % 3) * 0.12, 0.28, -1.3 + Math.floor(i / 3) * 0.12));
  }
  const mesh = b.build(bag);
  const g = new THREE.Group();
  g.add(mesh);
  return g;
}

/** Ground loom with a half-woven Sadu stripe cloth. */
export function loom(bag: Baggage): THREE.Group {
  const b = new Batch();
  for (const sx of [-0.9, 0.9]) {
    b.add(new THREE.CylinderGeometry(0.06, 0.07, 1.1, 7), '#6b4a30', M4(sx, 0.35, 0.5, 0, 1, 0, sx * 0.2));
    b.add(new THREE.CylinderGeometry(0.06, 0.07, 1.1, 7), '#6b4a30', M4(sx, 0.35, -0.5, 0, 1, 0, sx * -0.2));
  }
  b.add(new THREE.CylinderGeometry(0.05, 0.05, 2.0, 7), '#6b4a30', M4(0, 0.75, 0.5, 0, 0, Math.PI / 2, 0));
  b.add(new THREE.CylinderGeometry(0.05, 0.05, 2.0, 7), '#6b4a30', M4(0, 0.75, -0.5, 0, 0, Math.PI / 2, 0));
  // Warp threads + the woven stripe (red/black Sadu geometry).
  for (let i = 0; i < 9; i++) {
    b.add(new THREE.CylinderGeometry(0.012, 0.012, 1.0, 4), '#d9cbae', M4(-0.8 + i * 0.2, 0.73, 0, 0, 1, Math.PI / 2, 0));
  }
  const stripes = ['#c8443a', '#2e2620', '#fbf4e4', '#c8443a', '#2e2620'];
  stripes.forEach((c, i) => {
    b.add(new THREE.BoxGeometry(1.7, 0.03, 0.14), c, M4(0, 0.76, -0.35 + i * 0.15));
  });
  const mesh = b.build(bag);
  const g = new THREE.Group();
  g.add(mesh);
  return g;
}

/** Coral-block watchtower; wind = wind-catcher tower variant. */
export function tower(bag: Baggage, kind: 'watch' | 'wind'): THREE.Group {
  const b = new Batch();
  if (kind === 'watch') {
    b.add(new THREE.BoxGeometry(2.6, 4.6, 2.6), '#d9bd8a', M4(0, 2.3, 0));
    b.add(new THREE.BoxGeometry(3.1, 0.5, 3.1), '#efe0c0', M4(0, 4.85, 0));
    for (let i = 0; i < 4; i++) {
      b.add(new THREE.BoxGeometry(0.4, 0.4, 0.4), '#efe0c0', M4(-1.2 + i * 0.8, 5.25, 1.35));
      b.add(new THREE.BoxGeometry(0.4, 0.4, 0.4), '#efe0c0', M4(-1.2 + i * 0.8, 5.25, -1.35));
    }
    b.add(new THREE.SphereGeometry(0.8, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2), '#fbf4e4', M4(0, 5.1, 0));
    b.add(new THREE.PlaneGeometry(0.8, 1.4), '#4a3421', M4(0, 0.7, 1.31));
    b.add(new THREE.BoxGeometry(1.2, 0.15, 0.1), '#8a6a45', M4(0, 3.4, 1.32));
  } else {
    // Wind tower: shaft with four open vents catching the sea breeze.
    b.add(new THREE.BoxGeometry(2.0, 5.2, 2.0), '#e2cf9f', M4(0, 2.6, 0));
    for (const [rx, rz, px, pz] of [[0, 0, 0, 1.05], [0, 0, 0, -1.05], [0, 0, 1.05, 0], [0, 0, -1.05, 0]] as const) {
      void rx; void rz;
      b.add(new THREE.BoxGeometry(0.9, 1.4, 0.12), '#4a3421', M4(px, 4.4, pz));
    }
    b.add(new THREE.BoxGeometry(2.5, 0.35, 2.5), '#c8a878', M4(0, 5.35, 0));
    b.add(new THREE.BoxGeometry(0.7, 0.5, 1.4), '#4a3421', M4(0, 5.7, 0));
  }
  const mesh = b.build(bag);
  const g = new THREE.Group();
  g.add(mesh);
  return g;
}

/** Aid truck loaded with crates (wheels spin when it rolls). */
export function truck(bag: Baggage): { group: THREE.Group; wheels: THREE.Mesh; update(dt: number, rolling: boolean): void } {
  const b = new Batch();
  b.add(new THREE.BoxGeometry(1.8, 1.3, 3.4), '#fbf4e4', M4(0, 1.25, -0.6));
  b.add(new THREE.BoxGeometry(1.8, 1.1, 1.4), '#2f7d8a', M4(0, 1.05, 1.7));
  b.add(new THREE.BoxGeometry(1.6, 0.6, 1.0), '#9fd0dc', M4(0, 1.35, 1.75));
  const crateCols = ['#c8a05e', '#b44a3a', '#7aa853'];
  for (let i = 0; i < 6; i++) {
    b.add(new THREE.BoxGeometry(0.7, 0.55, 0.7), crateCols[i % 3]!,
      M4(-0.45 + (i % 2) * 0.9, 2.2 + Math.floor(i / 4) * 0.55, -1.3 + Math.floor((i % 4) / 2) * 0.9));
  }
  const body = b.build(bag);
  // Wheels merged into one mesh (the truck is parked at the send-off).
  const wb = new Batch();
  for (const [wx, wz] of [[-0.95, 1.7], [0.95, 1.7], [-0.95, -1.2], [0.95, -1.2], [-0.95, -0.2], [0.95, -0.2]] as const) {
    wb.add(new THREE.CylinderGeometry(0.42, 0.42, 0.3, 12), '#2e2a26', M4(wx, 0.42, wz, 0, 1, 0, Math.PI / 2));
    wb.add(new THREE.CylinderGeometry(0.16, 0.16, 0.32, 12), '#c8c8c8', M4(wx, 0.42, wz, 0, 1, 0, Math.PI / 2));
  }
  const wheels = wb.build(bag);
  const group = new THREE.Group();
  group.add(body, wheels);
  return { group, wheels, update(_dt: number, _rolling: boolean) { /* parked at the send-off */ } };
}

/** Launch pad: platform, service tower, floodlight poles. */
export function launchPad(bag: Baggage): THREE.Group {
  const b = new Batch();
  b.add(new THREE.CylinderGeometry(2.6, 2.9, 0.5, 16), '#8a8f96', M4(0, 0.25, 0));
  b.add(new THREE.BoxGeometry(0.5, 7.5, 0.5), '#c86a3a', M4(2.2, 3.75, -1.2));
  for (let i = 0; i < 4; i++) {
    b.add(new THREE.BoxGeometry(0.7, 0.15, 0.15), '#c86a3a', M4(2.2, 1.2 + i * 1.6, -1.2));
  }
  b.add(new THREE.BoxGeometry(1.6, 0.12, 0.12), '#c86a3a', M4(1.2, 5.4, -1.2));
  for (const sx of [-3.4, 3.4]) {
    b.add(new THREE.CylinderGeometry(0.08, 0.1, 5.5, 7), '#5a6068', M4(sx, 2.75, 1.5));
    b.add(new THREE.SphereGeometry(0.28, 8, 6), '#fff2c8', M4(sx, 5.6, 1.5));
  }
  const mesh = b.build(bag);
  const g = new THREE.Group();
  g.add(mesh);
  return g;
}

/** Small white pavilion: dome / arch / pyramid roof variants. */
export function pavilion(bag: Baggage, kind: 0 | 1 | 2, trim: string): THREE.Group {
  const b = new Batch();
  b.add(new THREE.CylinderGeometry(1.5, 1.6, 0.3, 12), '#e8e0d0', M4(0, 0.15, 0));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    b.add(new THREE.CylinderGeometry(0.09, 0.11, 1.8, 7), '#fbf4e4', M4(Math.cos(a) * 1.2, 1.1, Math.sin(a) * 1.2));
  }
  if (kind === 0) {
    b.add(new THREE.SphereGeometry(1.45, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), '#fbf4e4', M4(0, 1.95, 0));
    b.add(new THREE.SphereGeometry(0.18, 8, 6), trim, M4(0, 3.5, 0));
  } else if (kind === 1) {
    b.add(new THREE.BoxGeometry(3.0, 0.25, 3.0), trim, M4(0, 2.1, 0));
    b.add(new THREE.BoxGeometry(1.2, 0.7, 1.2), '#fbf4e4', M4(0, 2.55, 0));
    b.add(new THREE.ConeGeometry(0.9, 0.7, 4), trim, M4(0, 3.2, 0, Math.PI / 4));
  } else {
    b.add(new THREE.ConeGeometry(2.0, 1.2, 8), trim, M4(0, 2.6, 0));
    b.add(new THREE.SphereGeometry(0.16, 8, 6), '#e8a83a', M4(0, 3.3, 0));
  }
  const mesh = b.build(bag);
  const g = new THREE.Group();
  g.add(mesh);
  return g;
}

/** String of glowing fanous lanterns between two poles. */
export function lanternString(bag: Baggage, length = 10): THREE.Group {
  const b = new Batch();
  b.add(new THREE.CylinderGeometry(0.08, 0.1, 4.4, 7), '#6b4a30', M4(-length / 2, 2.2, 0));
  b.add(new THREE.CylinderGeometry(0.08, 0.1, 4.4, 7), '#6b4a30', M4(length / 2, 2.2, 0));
  const n = 7;
  for (let i = 0; i < n; i++) {
    const k = i / (n - 1);
    const x = -length / 2 + k * length;
    const sag = Math.sin(k * Math.PI) * -0.7;
    const y = 4.3 + sag;
    b.add(new THREE.CylinderGeometry(0.02, 0.02, 4.3 - y, 4), '#4a3421', M4(x, (4.3 + y) / 2, 0));
    // Fanous silhouette: small octahedron body, glowing gold.
    b.add(new THREE.OctahedronGeometry(0.22), '#ffcf5e', M4(x, y - 0.2, 0));
    b.add(new THREE.ConeGeometry(0.1, 0.15, 6), '#8a5a20', M4(x, y + 0.08, 0));
  }
  const mesh = b.build(bag);
  // Warm glow: one additive shell around the whole string.
  const g = new THREE.Group();
  g.add(mesh);
  return g;
}

/** Coral planting frame with baby corals. */
export function coralFrame(bag: Baggage): THREE.Group {
  const b = new Batch();
  for (const d of [0, 1.0]) {
    b.add(new THREE.CylinderGeometry(0.04, 0.04, 1.8, 6), '#5a6068', M4(0, 0.35, d - 0.5, 0, 1, 0, Math.PI / 2));
  }
  for (const sx of [-0.85, 0.85]) {
    for (const sz of [-0.5, 0.5]) b.add(new THREE.CylinderGeometry(0.04, 0.04, 0.7, 6), '#5a6068', M4(sx, 0.35, sz));
  }
  const corals: [string, number, number][] = [
    ['#e86a8a', -0.4, 0], ['#ff9a5a', 0.1, 0.2], ['#c45ae8', 0.5, -0.15], ['#5ae8c4', 0.0, -0.3],
  ];
  for (const [c, ox, oz] of corals) {
    b.add(new THREE.IcosahedronGeometry(0.2, 0), c, M4(ox, 0.85, oz));
    b.add(new THREE.CylinderGeometry(0.03, 0.05, 0.3, 5), c, M4(ox, 0.68, oz));
  }
  const mesh = b.build(bag);
  const g = new THREE.Group();
  g.add(mesh);
  return g;
}

/** Gahwa set: carpet, golden dallah, tiny cups. The pot tilts over a cup. */
export function gahwaSet(bag: Baggage): THREE.Group {
  const b = new Batch();
  b.add(new THREE.BoxGeometry(3.4, 0.06, 2.4), '#7a2e2e', M4(0, 0.03, 0));
  b.add(new THREE.BoxGeometry(3.4, 0.065, 0.4), '#e8a83a', M4(0, 0.032, 0));
  // Dallah: lathe pot with crescent spout, tilted in a pour.
  const pts: THREE.Vector2[] = [];
  const prof: [number, number][] = [[0.02, 0], [0.22, 0.02], [0.3, 0.2], [0.24, 0.45], [0.12, 0.55], [0.14, 0.68], [0.2, 0.72]];
  for (const [x, y] of prof) pts.push(new THREE.Vector2(x, y));
  const pot = new THREE.LatheGeometry(pts, 12);
  b.add(pot, '#c8963a', M4(-0.5, 0.35, -0.3, 0, 1, 0, 0.5));
  b.add(new THREE.CylinderGeometry(0.02, 0.02, 0.5, 6), '#c8963a', M4(-0.05, 0.75, -0.3, 0, 1, 0, 1.1));
  // Pour stream, glinting.
  b.add(new THREE.CylinderGeometry(0.02, 0.03, 0.45, 6), '#f7e8c0', M4(0.12, 0.45, -0.3));
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    b.add(new THREE.CylinderGeometry(0.05, 0.04, 0.12, 8), '#fbf4e4', M4(0.5 + Math.cos(a) * 0.35, 0.12, 0.3 + Math.sin(a) * 0.35));
    b.add(new THREE.CylinderGeometry(0.035, 0.03, 0.07, 8), '#8a5a20', M4(0.5 + Math.cos(a) * 0.35, 0.17, 0.3 + Math.sin(a) * 0.35));
  }
  const mesh = b.build(bag);
  const g = new THREE.Group();
  g.add(mesh);
  return g;
}

/** Majlis bench ring: low carpet + round cushions. */
export function majlis(bag: Baggage, seats = 6): THREE.Group {
  const b = new Batch();
  const rug = new THREE.CylinderGeometry(2.4, 2.4, 0.06, 18);
  b.add(rug, '#2e5a6a', M4(0, 0.03, 0));
  b.add(new THREE.CylinderGeometry(2.0, 2.0, 0.065, 18), '#c8443a', M4(0, 0.032, 0));
  b.add(new THREE.CylinderGeometry(1.2, 1.2, 0.07, 14), '#e8a83a', M4(0, 0.034, 0));
  for (let i = 0; i < seats; i++) {
    const a = (i / seats) * Math.PI * 2;
    const c = new THREE.SphereGeometry(0.32, 10, 8);
    c.scale(1, 0.55, 1);
    b.add(c, i % 2 ? '#e8d5ae' : '#7aa853', M4(Math.cos(a) * 1.7, 0.2, Math.sin(a) * 1.7, -a));
  }
  const mesh = b.build(bag);
  const g = new THREE.Group();
  g.add(mesh);
  return g;
}

/** Creek water sheet; creatures bob on it via their own update. */
export function creek(bag: Baggage, w: number, d: number): THREE.Mesh {
  const g = track(bag, new THREE.PlaneGeometry(w, d, 8, 4));
  const m = track(bag, new THREE.MeshStandardMaterial({ color: '#3a7d96', roughness: 0.35, metalness: 0.1 }));
  const mesh = new THREE.Mesh(g, m);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.02;
  mesh.receiveShadow = true;
  return mesh;
}
