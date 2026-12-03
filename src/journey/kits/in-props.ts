// Hand-made clay props for the India kit. Static parts are baked into one
// mesh per colour; animated, transparent, textured or glowing parts stay live.
import * as THREE from 'three';
import { bakeInto, clay, part } from './in-util.ts';

export interface Prop { g: THREE.Group; update(t: number, dt: number): void }

function latheMesh(S: THREE.Mesh[], pts: [number, number][], color: string, x: number, y: number, z: number, seg = 12): THREE.Mesh {
  const v = pts.map(([a, b]) => new THREE.Vector2(a, b));
  const m = part(new THREE.LatheGeometry(v, seg), color, x, y, z);
  m.updateMatrix(); S.push(m);
  return m;
}

/** Row of lit diyas: cups + flames, 2 draw calls however many lamps. */
export function diyaRow(n: number, spacing = 0.9): Prop {
  const g = new THREE.Group();
  const cupG = new THREE.LatheGeometry(
    [[0.01, 0], [0.16, 0.02], [0.22, 0.1], [0.24, 0.14]].map(([x, y]) => new THREE.Vector2(x, y)), 10,
  );
  const cups = new THREE.InstancedMesh(cupG, clay('#a8542e'), n);
  const flameG = new THREE.SphereGeometry(0.06, 8, 6);
  flameG.scale(1, 1.7, 1);
  const flames = new THREE.InstancedMesh(flameG, clay('#ffb62e', '#ff7a1a', 1.6), n);
  const m = new THREE.Matrix4();
  for (let i = 0; i < n; i++) {
    m.makeTranslation((i - (n - 1) / 2) * spacing, 0, 0);
    cups.setMatrixAt(i, m);
    m.makeTranslation((i - (n - 1) / 2) * spacing, 0.24, 0);
    flames.setMatrixAt(i, m);
  }
  cups.instanceMatrix.needsUpdate = true;
  flames.instanceMatrix.needsUpdate = true;
  cups.castShadow = true;
  g.add(cups, flames);
  const s = flames.scale;
  return {
    g,
    update(t: number) {
      s.set(1, 1 + Math.sin(t * 9) * 0.12, 1);
    },
  };
}

/** Marigold arch: bent pole + instanced pom-pom blooms, 2 draw calls. */
export function marigoldArch(w = 5, h = 3.4): Prop {
  const g = new THREE.Group();
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-w / 2, 0, 0), new THREE.Vector3(-w / 2, h * 0.7, 0),
    new THREE.Vector3(0, h, 0),
    new THREE.Vector3(w / 2, h * 0.7, 0), new THREE.Vector3(w / 2, 0, 0),
  ]);
  const S: THREE.Mesh[] = [part(new THREE.TubeGeometry(curve, 20, 0.12, 6), '#5a6e35')];
  S[0].updateMatrix();
  bakeInto(g, S);
  const n = 26;
  const blooms = new THREE.InstancedMesh(new THREE.SphereGeometry(0.16, 8, 6), clay('#ffffff'), n);
  const m = new THREE.Matrix4();
  const c = new THREE.Color();
  const cols = [new THREE.Color('#f2a33a'), new THREE.Color('#e8642e'), new THREE.Color('#f2d134')];
  for (let i = 0; i < n; i++) {
    const p = curve.getPoint(i / (n - 1));
    m.makeTranslation(p.x, p.y - 0.14, 0.1);
    blooms.setMatrixAt(i, m);
    blooms.setColorAt(i, c.copy(cols[i % cols.length]));
  }
  blooms.instanceMatrix.needsUpdate = true;
  if (blooms.instanceColor) blooms.instanceColor.needsUpdate = true;
  g.add(blooms);
  return { g, update() { /* static */ } };
}

/** Low feast table with steel thalis, bowls and rice mounds. */
export function thaliTable(scale = 1): Prop {
  const g = new THREE.Group();
  const S: THREE.Mesh[] = [];
  const top = part(new THREE.CylinderGeometry(1.5, 1.5, 0.12, 14), '#7a4a28', 0, 0.45, 0);
  top.updateMatrix(); S.push(top);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.4;
    const l = part(new THREE.CylinderGeometry(0.09, 0.09, 0.45, 6), '#5a3a20', Math.cos(a) * 1.1, 0.22, Math.sin(a) * 1.1);
    l.updateMatrix(); S.push(l);
  }
  const bowls = ['#e8a13a', '#3d7a57', '#c22f4a'];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const x = Math.cos(a) * 0.75, z = Math.sin(a) * 0.75;
    latheMesh(S, [[0.01, 0], [0.3, 0.01], [0.34, 0.05]], '#b9c2c9', x, 0.51, z, 10);
    latheMesh(S, [[0.01, 0], [0.1, 0.01], [0.12, 0.09]], bowls[i % bowls.length], x, 0.55, z, 8);
  }
  const rice = part(new THREE.SphereGeometry(0.22, 10, 8), '#fbf4e4', 0, 0.58, 0);
  rice.scale.y = 0.6; rice.updateMatrix(); S.push(rice);
  bakeInto(g, S);
  g.scale.setScalar(scale);
  return { g, update() { /* static */ } };
}

/** Toy night train: three cars on a track, windows glowing. Wheels are baked:
// at toy scale the rolling motion reads from the sliding train, not the spin. */
export function toyTrain(): Prop {
  const g = new THREE.Group();
  const S: THREE.Mesh[] = [];
  const car = (x: number, color: string, engine: boolean) => {
    const put = (geo: THREE.BufferGeometry, col: string, dx: number, dy: number, dz: number) => {
      const m = part(geo, col, x + dx, dy, dz);
      m.updateMatrix();
      S.push(m);
    };
    put(new THREE.BoxGeometry(2.2, 1.0, 1.1), color, 0, 0.95, 0);
    put(new THREE.BoxGeometry(2.3, 0.18, 1.2), '#3a2c1c', 0, 0.4, 0);
    if (engine) {
      put(new THREE.BoxGeometry(0.9, 0.9, 1.0), color, 1.2, 1.8, 0);
      put(new THREE.CylinderGeometry(0.16, 0.22, 0.7, 8), '#3a2c1c', 1.2, 2.6, 0);
      put(new THREE.BoxGeometry(0.94, 0.25, 1.04), '#c9442f', 1.2, 1.35, 0);
    }
    for (const dx of [-0.7, 0.7]) for (const dz of [-0.6, 0.6]) {
      const w = part(new THREE.CylinderGeometry(0.28, 0.28, 0.12, 10), '#2b2b30', x + dx, 0.28, dz);
      w.rotation.x = Math.PI / 2; w.updateMatrix(); S.push(w);
    }
  };
  car(0, '#2f6fb2', true); car(-2.9, '#c9442f', false); car(-5.8, '#3d7a57', false);
  const track = part(new THREE.BoxGeometry(16, 0.1, 1.6), '#5e4637', -2.5, 0.02, 0);
  track.updateMatrix(); S.push(track);
  const S2: THREE.Mesh[] = [];
  for (let i = 0; i < 12; i++) {
    const s = part(new THREE.BoxGeometry(0.3, 0.12, 2.0), '#7a5a3a', -9 + i * 1.2, 0.05, 0);
    s.updateMatrix(); S2.push(s);
  }
  bakeInto(g, S);
  bakeInto(g, S2);
  // Glowing windows + headlamp stay live (emissive).
  const lampM = part(new THREE.SphereGeometry(0.14, 8, 6), '#ffe9a8', 2.35, 1.1, 0);
  lampM.material = clay('#ffe9a8', '#ff9a2e', 2);
  g.add(lampM);
  const winMat = clay('#ffe9a8', '#ff9a2e', 1.4);
  winMat.side = THREE.DoubleSide;
  for (let i = -1; i <= 1; i++) for (const cx of [-2.9, -5.8]) {
    const w = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.3), winMat);
    w.position.set(cx + i * 0.6, 1.0, 0.56);
    g.add(w);
    const w2 = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.3), winMat);
    w2.rotation.y = Math.PI;
    w2.position.set(cx + i * 0.6, 1.0, -0.56);
    g.add(w2);
  }
  // Engine cab windows on both flanks.
  for (const sx of [0.75, 1.65]) for (const sz of [0.51, -0.51]) {
    const w = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.35), winMat);
    w.position.set(sx, 1.9, sz);
    if (sz < 0) w.rotation.y = Math.PI;
    g.add(w);
  }
  return { g, update() { /* the scene slides the whole train */ } };
}

/** Giant chess board with standing pieces; move() lifts the current mover. */
export function chessBoard(): Prop & { move(m: number): void } {
  const g = new THREE.Group();
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const p2 = c.getContext('2d')!;
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
    p2.fillStyle = (x + y) % 2 ? '#7a4a28' : '#f3e6cf';
    p2.fillRect(x * 32, y * 32, 32, 32);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const board = new THREE.Mesh(
    new THREE.BoxGeometry(4.4, 0.18, 4.4),
    new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 }),
  );
  board.position.y = 0.09; board.receiveShadow = true;
  g.add(board);
  // Pawn-to-king lathe with a ball head: reads as chess, not vases.
  const piece = (x: number, z: number, color: string, tall: boolean) => {
    const top = tall ? 0.62 : 0.42;
    const pts: [number, number][] = [
      [0.01, 0], [0.16, 0.01], [0.16, 0.04], [0.07, 0.08],
      [0.06, top - 0.18], [0.1, top - 0.14], [0.05, top - 0.1], [0.01, top - 0.08],
    ];
    const p = new THREE.Group();
    const m = part(new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), 10), color);
    m.position.set((x - 3.5) * 0.55, 0.18, (z - 3.5) * 0.55);
    const head = part(new THREE.SphereGeometry(tall ? 0.09 : 0.07, 10, 8), color,
      (x - 3.5) * 0.55, 0.18 + top - 0.04, (z - 3.5) * 0.55);
    p.add(m, head);
    g.add(p);
    return p;
  };
  const movers = [
    piece(3, 1, '#c9442f', true), piece(4, 6, '#23395d', true),
    piece(2, 3, '#c9442f', false), piece(5, 4, '#23395d', false),
    piece(1, 2, '#c9442f', false), piece(6, 5, '#23395d', true),
  ];
  return {
    g,
    update() { /* stepped by move() */ },
    move(m: number) {
      const k = ((m % movers.length) + movers.length) % movers.length;
      movers.forEach((x, i) => { x.position.y = i === k ? 0.28 : 0; });
    },
  };
}

/** Chai stall: cart, kettle, cups and rising steam wisps. */
export function chaiStall(): Prop {
  const g = new THREE.Group();
  const S: THREE.Mesh[] = [];
  const put = (geo: THREE.BufferGeometry, color: string, x: number, y: number, z: number) => {
    const m = part(geo, color, x, y, z);
    m.updateMatrix(); S.push(m);
  };
  put(new THREE.BoxGeometry(1.8, 0.9, 1.0), '#2f6fb2', 0, 0.65, 0);
  put(new THREE.BoxGeometry(2.0, 0.1, 1.2), '#7a4a28', 0, 1.15, 0);
  put(new THREE.CylinderGeometry(0.02, 0.5, 0.5, 4), '#c9442f', 0, 1.7, 0);
  for (const [x, z] of [[-0.7, 0.55], [0.7, 0.55], [-0.7, -0.55], [0.7, -0.55]] as const) {
    const w = part(new THREE.CylinderGeometry(0.3, 0.3, 0.1, 10), '#2b2b30', x, 0.3, z);
    w.rotation.x = Math.PI / 2; w.updateMatrix(); S.push(w);
  }
  bakeInto(g, S);
  const S2: THREE.Mesh[] = [];
  latheMesh(S2, [[0.01, 0], [0.2, 0.02], [0.26, 0.25], [0.12, 0.4]], '#b9c2c9', -0.4, 1.2, 0, 10);
  for (let i = 0; i < 4; i++) latheMesh(S2, [[0.01, 0], [0.07, 0.01], [0.08, 0.1]], '#e8642e', 0.2 + i * 0.2, 1.2, 0.2, 8);
  bakeInto(g, S2);
  const steamM = new THREE.MeshStandardMaterial({
    color: '#ffffff', transparent: true, opacity: 0.35, roughness: 1, depthWrite: false,
  });
  const wisps: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const w = new THREE.Mesh(new THREE.PlaneGeometry(0.25, 0.7), steamM);
    w.position.set(-0.4 + i * 0.15, 1.9, 0);
    wisps.push(w); g.add(w);
  }
  return {
    g,
    update(t: number) {
      wisps.forEach((w, i) => {
        const k = (t * 0.5 + i * 0.33) % 1;
        w.position.y = 1.9 + k * 0.9;
        w.rotation.y = t * 1.5 + i;
        steamM.opacity = 0.35 * (1 - k);
      });
    },
  };
}

/** Mini Taj: platform, dome, 4 minarets, still pool. */
export function tajMini(): Prop {
  const g = new THREE.Group();
  const marble: THREE.Mesh[] = [];
  const trim: THREE.Mesh[] = [];
  const put = (list: THREE.Mesh[], geo: THREE.BufferGeometry, x: number, y: number, z: number) => {
    const m = part(geo, list === marble ? '#f3e9dc' : '#d9c9b4', x, y, z);
    m.updateMatrix(); list.push(m);
  };
  put(trim, new THREE.BoxGeometry(7, 0.5, 5), 0, 0.25, 0);
  put(marble, new THREE.BoxGeometry(3.4, 1.6, 3.4), 0, 1.3, -0.4);
  put(marble, new THREE.SphereGeometry(1.2, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), 0, 2.1, -0.4);
  for (const [x, z] of [[-3, -2.2], [3, -2.2], [-3, 1.4], [3, 1.4]] as const) {
    put(marble, new THREE.CylinderGeometry(0.16, 0.2, 3.2, 8), x, 1.6, z);
    put(marble, new THREE.SphereGeometry(0.24, 8, 6), x, 3.3, z);
  }
  bakeInto(g, marble);
  bakeInto(g, trim);
  g.add(part(new THREE.CylinderGeometry(0.05, 0.05, 0.7, 6), '#c9a13a', 0, 3.4, -0.4));
  const pool = new THREE.Mesh(
    new THREE.PlaneGeometry(6, 1.6),
    new THREE.MeshStandardMaterial({ color: '#7fc6d6', roughness: 0.3, metalness: 0.1 }),
  );
  pool.rotation.x = -Math.PI / 2; pool.position.set(0, 0.52, 2.2);
  g.add(pool);
  return { g, update() { /* dawn light is animated by the scene */ } };
}

/** Rocket on a stand; launch() fires the smoke and the scene lifts it. */
export function rocketPad(): Prop & { launch(): void } {
  const g = new THREE.Group();
  const S: THREE.Mesh[] = [];
  const put = (geo: THREE.BufferGeometry, color: string, x: number, y: number, z: number) => {
    const m = part(geo, color, x, y, z);
    m.updateMatrix(); S.push(m);
  };
  put(new THREE.BoxGeometry(2.4, 0.4, 2.4), '#5e4637', 0, 0.2, 0);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const fin = part(new THREE.BoxGeometry(0.08, 0.7, 0.4), '#2f6fb2', Math.cos(a) * 0.45, 0.75, Math.sin(a) * 0.45);
    fin.rotation.y = -a; fin.updateMatrix(); S.push(fin);
  }
  bakeInto(g, S);
  const S2: THREE.Mesh[] = [];
  latheMesh(S2, [[0.01, 0], [0.4, 0.02], [0.4, 1.8], [0.28, 2.2], [0.01, 2.5]], '#f3e9dc', 0, 0.4, 0, 12);
  bakeInto(g, S2);
  g.add(part(new THREE.ConeGeometry(0.28, 0.5, 10), '#e8642e', 0, 3.1, 0));
  const smokeM = new THREE.MeshStandardMaterial({ color: '#ffffff', transparent: true, opacity: 0, roughness: 1, depthWrite: false });
  const smoke = new THREE.Mesh(new THREE.SphereGeometry(0.9, 10, 8), smokeM);
  smoke.position.y = 0.4; smoke.scale.set(0.5, 0.5, 0.5);
  g.add(smoke);
  let on = false;
  return {
    g,
    update(t: number, dt: number) {
      void t;
      if (!on) return;
      smoke.scale.setScalar(Math.min(2.2, smoke.scale.x + dt * 1.4));
      smokeM.opacity = Math.min(0.7, smokeM.opacity + dt * 0.8);
    },
    launch() { on = true; },
  };
}

/** Tilted solar panel row; panels breathe with the sun. */
export function solarRow(n = 6): Prop {
  const g = new THREE.Group();
  const S: THREE.Mesh[] = [];
  for (let i = 0; i < n; i++) {
    const p = part(new THREE.CylinderGeometry(0.08, 0.08, 1.0, 6), '#5e4637', i * 1.8, 0.5, 0);
    p.updateMatrix(); S.push(p);
  }
  bakeInto(g, S);
  const panels: THREE.Mesh[] = [];
  const panelMat = new THREE.MeshStandardMaterial({
    color: '#2f6fb2', emissive: '#123a7a', emissiveIntensity: 0.5, roughness: 0.4, metalness: 0.1,
  });
  for (let i = 0; i < n; i++) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.08, 1.1), panelMat);
    p.position.set(i * 1.8, 1.1, 0);
    p.castShadow = true;
    panels.push(p); g.add(p);
  }
  return {
    g,
    update(t: number) {
      panels.forEach((p) => { p.rotation.x = -0.5 + Math.sin(t * 0.1) * 0.15; });
    },
  };
}

/** Paper kites circling on the wind. */
export function kiteFlock(n = 4): Prop {
  const g = new THREE.Group();
  const kites: THREE.Group[] = [];
  const cols = ['#c22f4a', '#f2a33a', '#2f6fb2', '#3d7a57'];
  for (let i = 0; i < n; i++) {
    const k = new THREE.Group();
    const dg = new THREE.BufferGeometry();
    dg.setAttribute('position', new THREE.BufferAttribute(new Float32Array([
      0, 0.5, 0, 0.35, 0, 0, 0, -0.5, 0, -0.35, 0, 0,
    ]), 3));
    dg.computeVertexNormals();
    const km = new THREE.Mesh(dg, new THREE.MeshStandardMaterial({ color: cols[i % cols.length], side: THREE.DoubleSide, roughness: 0.85 }));
    km.castShadow = true;
    k.add(km);
    const tail = part(new THREE.CylinderGeometry(0.015, 0.015, 1.2, 5), '#f3e6cf', 0, -1.0, 0);
    k.add(tail);
    kites.push(k); g.add(k);
  }
  return {
    g,
    update(t: number) {
      kites.forEach((k, i) => {
        const a = t * 0.4 + (i / n) * Math.PI * 2;
        k.position.set(Math.cos(a) * 5, 6 + Math.sin(t * 0.9 + i * 2) * 1.2, Math.sin(a) * 4 - 2);
        // Banked toward the road so the coloured face catches the sun.
        k.rotation.set(0.6 + Math.sin(t + i) * 0.2, a + 0.5, 0.2);
        k.scale.setScalar(1.3);
      });
    },
  };
}

/** Yoga mats in a row. */
export function yogaRow(n = 6): Prop {
  const g = new THREE.Group();
  const S: THREE.Mesh[] = [];
  const cols = ['#c22f4a', '#2f6fb2', '#3d7a57', '#e8a13a', '#8a4fb5', '#2fa39a'];
  for (let i = 0; i < n; i++) {
    const m = part(new THREE.BoxGeometry(0.7, 0.05, 1.8), cols[i % cols.length], (i - (n - 1) / 2) * 1.2, 0.03, 0);
    m.updateMatrix(); S.push(m);
  }
  bakeInto(g, S);
  return { g, update() { /* static */ } };
}

/** Sapling in a mound with a watering pour the scene animates. */
export function sapling(): Prop & { pour(k: number): void } {
  const g = new THREE.Group();
  const S: THREE.Mesh[] = [];
  const mound = part(new THREE.SphereGeometry(0.5, 10, 8), '#6b4a30', 0, 0.1, 0);
  mound.updateMatrix(); S.push(mound);
  const stem = part(new THREE.CylinderGeometry(0.04, 0.06, 0.9, 6), '#5a6e35', 0, 0.6, 0);
  stem.updateMatrix(); S.push(stem);
  const leafG = new THREE.SphereGeometry(0.16, 8, 6);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const l = part(leafG, '#3d7a57', Math.cos(a) * 0.2, 1.0 + (i % 2) * 0.12, Math.sin(a) * 0.2);
    l.updateMatrix(); S.push(l);
  }
  bakeInto(g, S);
  const stream = part(new THREE.CylinderGeometry(0.03, 0.03, 1.0, 6), '#7fc6d6', 0.5, 1.2, 0);
  stream.visible = false;
  g.add(stream);
  return {
    g,
    update() { /* pour() drives the stream */ },
    pour(k: number) {
      stream.visible = k > 0;
      stream.scale.y = Math.max(0.01, k);
    },
  };
}

/** Chalk board with a big friendly zero. */
export function zeroBoard(): Prop {
  const g = new THREE.Group();
  const S: THREE.Mesh[] = [];
  const board = part(new THREE.BoxGeometry(2.2, 1.4, 0.1), '#2b3a2e', 0, 1.4, 0);
  board.updateMatrix(); S.push(board);
  for (const x of [-0.9, 0.9]) {
    const l = part(new THREE.CylinderGeometry(0.05, 0.05, 1.0, 6), '#5a3a20', x, 0.4, -0.1);
    l.updateMatrix(); S.push(l);
  }
  bakeInto(g, S);
  const c = document.createElement('canvas');
  c.width = 256; c.height = 160;
  const p = c.getContext('2d')!;
  p.fillStyle = '#2b3a2e'; p.fillRect(0, 0, 256, 160);
  p.strokeStyle = '#fbf4e4'; p.lineWidth = 10;
  p.beginPath(); p.ellipse(128, 80, 44, 56, 0, 0, 7); p.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const face = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.3, 0.02),
    new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 }));
  face.position.set(0, 1.4, 0.06);
  g.add(face);
  return { g, update() { /* static */ } };
}

/** Tricolour flag on a pole; waves in update. */
export function flagPole(h = 4): Prop {
  const g = new THREE.Group();
  const pole = part(new THREE.CylinderGeometry(0.06, 0.08, h, 8), '#e8e0cc', 0, h / 2, 0);
  pole.updateMatrix();
  bakeInto(g, [pole]);
  const flag = new THREE.Group();
  const stripes = ['#ff9933', '#fbf4e4', '#138808'].map((col, i) => {
    const s = part(new THREE.BoxGeometry(1.5, 0.34, 0.03), col, 0.8, -i * 0.36, 0);
    flag.add(s);
    return s;
  });
  void stripes;
  flag.position.set(0, h - 0.3, 0);
  g.add(flag);
  return {
    g,
    update(t: number) {
      flag.rotation.y = Math.sin(t * 2) * 0.25;
      flag.children.forEach((s, i) => { s.position.y = -i * 0.36 + Math.sin(t * 3 + i) * 0.02; });
    },
  };
}
