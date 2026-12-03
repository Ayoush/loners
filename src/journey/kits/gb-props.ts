// GB static props: dry-stone walls, phone box, bunting, maypole, bonfire,
// steam loco, lifeboat, pond, tea table, carts, stone circle, tape arch and
// the border booth. Every builder returns a group of 1-4 meshes; repeated
// small parts are merged, so a whole dressing rarely costs over 6 calls.
import * as THREE from 'three';
import { Static, clay } from './gb-shared.ts';

function mesh(geo: THREE.BufferGeometry, color: string, x = 0, y = 0, z = 0): THREE.Mesh {
  const m = new THREE.Mesh(geo, clay(color));
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

/** A dry-stone wall run: two staggered courses of rounded stones, merged. */
export function dryStoneWall(len: number, h = 1.0): THREE.Group {
  const g = new THREE.Group();
  const s = new Static();
  const n = Math.max(2, Math.round(len / 0.55));
  for (let i = 0; i < n; i++) {
    const x = -len / 2 + (i + 0.5) * (len / n);
    for (let c = 0; c < 2; c++) {
      const r = 0.26 - c * 0.04;
      s.ball(c % 2 ? '#9a9a90' : '#8a8a80', [x + (c ? 0.14 : -0.1), r * 0.9 + c * 0.42, (i % 2 ? 0.06 : -0.06)], [r * 1.25, r, r * 0.9], 0);
    }
  }
  // Capstones tilted along the top.
  for (let i = 0; i < n; i += 2) {
    const x = -len / 2 + (i + 0.5) * (len / n);
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(x, h + 0.08, 0),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0.5, 0, 0.2)),
      new THREE.Vector3(0.3, 0.42, 0.12));
    s.put(new THREE.SphereGeometry(1, 8, 6), '#7a7a70', m);
  }
  s.build(g);
  return g;
}

/** The red phone box: glowing panes, domed sign. */
export function phoneBox(): THREE.Group {
  const g = new THREE.Group();
  const s = new Static();
  s.box('#c8102e', [0, 1.2, 0], [1, 2.4, 1]);
  s.ball('#c8102e', [0, 2.7, 0], [0.52, 0.3, 0.52], 1); // domed cap
  s.box('#fbf4e4', [0, 2.55, 0], [1.05, 0.3, 1.05]); // sign band
  s.build(g);
  const panes = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.6, 0.8),
    clay('#ffe9a8', { emissive: '#f2a33a', emissiveIntensity: 0.55 }));
  panes.position.set(0, 1.35, 0);
  g.add(panes);
  return g;
}

/** Red pillar post box with black cap and slot. */
export function postBox(): THREE.Group {
  const g = new THREE.Group();
  const body = mesh(new THREE.CylinderGeometry(0.32, 0.34, 1.3, 12), '#c8102e', 0, 0.65, 0);
  g.add(body);
  g.add(mesh(new THREE.SphereGeometry(0.32, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), '#c8102e', 0, 1.3, 0));
  g.add(mesh(new THREE.BoxGeometry(0.4, 0.05, 0.06), '#2b2b26', 0, 1.05, 0.3));
  return g;
}

/** Sagging bunting line between two poles, bright clay flags. */
export function bunting(len = 10, h = 3.2): THREE.Group {
  const g = new THREE.Group();
  const s = new Static();
  const cols = ['#c8102e', '#fbf4e4'];
  const n = Math.max(3, Math.round(len / 0.9));
  for (let i = 0; i < n; i++) {
    const k = i / (n - 1);
    const x = -len / 2 + k * len;
    const sag = Math.sin(k * Math.PI) * -0.5;
    // Rope bit + small flag diamond.
    s.box('#6b4a30', [x, h + sag, 0], [0.9, 0.025, 0.025]);
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(x, h + sag - 0.13, 0),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, Math.PI / 4)),
      new THREE.Vector3(0.17, 0.17, 0.02));
    s.put(new THREE.BoxGeometry(1, 1, 1), cols[i % cols.length]!, m);
  }
  for (const sx of [-1, 1]) s.cyl('#6b4a30', [(sx * len) / 2, h / 2, 0], 0.05, 0.07, h, 7);
  s.build(g);
  return g;
}

/** Maypole with eight ribbons for the dancers to weave. */
export function maypole(): { group: THREE.Group; top: THREE.Group } {
  const group = new THREE.Group();
  const top = new THREE.Group();
  top.position.y = 4.6;
  group.add(top);
  const s = new Static();
  s.cyl('#e8e0cc', [0, 2.3, 0], 0.09, 0.12, 4.6, 8);
  s.build(group);
  const cols = ['#c8102e', '#fbf4e4'];
  const ribbons = new Static();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    // Hang from the crown down to dancer hands (~2 m of ribbon).
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(Math.cos(a) * 0.6, -1.4, Math.sin(a) * 0.6),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0.5, a, 0)),
      new THREE.Vector3(0.12, 2.8, 0.02));
    ribbons.put(new THREE.BoxGeometry(1, 1, 1), cols[i % cols.length]!, m);
  }
  ribbons.build(top);
  const crown = mesh(new THREE.SphereGeometry(0.22, 10, 8), '#f2a33a', 0, 0.15, 0);
  top.add(crown);
  const knob = mesh(new THREE.SphereGeometry(0.14, 8, 6), '#c8102e', 0, 4.85, 0);
  group.add(knob);
  return { group, top };
}

/** Bonfire: log teepee, stone ring, layered flame + spark points. */
export function bonfire(): { group: THREE.Group; flame: THREE.Mesh; sparks: THREE.Points; mat: THREE.PointsMaterial } {
  const group = new THREE.Group();
  const s = new Static();
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(Math.cos(a) * 0.5, 0.55, Math.sin(a) * 0.5),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.cos(a) * 0.6, 0, Math.sin(a) * 0.6)),
      new THREE.Vector3(0.16, 1.4, 0.16));
    s.put(new THREE.CylinderGeometry(1, 1, 1, 7), '#4a3220', m);
  }
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    s.ball('#8a8a80', [Math.cos(a) * 1.4, 0.12, Math.sin(a) * 1.4], [0.24, 0.18, 0.24], 0);
  }
  s.build(group);
  const flame = new THREE.Mesh(
    new THREE.ConeGeometry(0.55, 1.6, 10),
    clay('#e8551a', { emissive: '#c23a08', emissiveIntensity: 1.6 }));
  flame.position.y = 1.4;
  group.add(flame);
  const core = new THREE.Mesh(
    new THREE.ConeGeometry(0.2, 0.65, 8),
    clay('#ffd257', { emissive: '#ffb03a', emissiveIntensity: 2.4 }));
  core.position.y = 1.0;
  group.add(core);
  const n = 40;
  const pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, r = Math.random() * 0.5;
    pos[i * 3] = Math.cos(a) * r;
    pos[i * 3 + 1] = Math.random() * 2;
    pos[i * 3 + 2] = Math.sin(a) * r;
  }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({ color: '#ffcf5a', size: 0.09, transparent: true, opacity: 0.9, depthWrite: false });
  const sparks = new THREE.Points(sg, mat);
  sparks.position.y = 1.2;
  group.add(sparks);
  return { group, flame, sparks, mat };
}

/** Spinning Catherine wheel on a post: gold spokes, spark ring. */
export function catherineWheel(): { group: THREE.Group; wheel: THREE.Group } {
  const group = new THREE.Group();
  const post = mesh(new THREE.CylinderGeometry(0.07, 0.09, 1.8, 7), '#4a3220', 0, 0.9, 0);
  group.add(post);
  const wheel = new THREE.Group();
  wheel.position.set(0, 1.9, 0.12);
  const s = new Static();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(Math.cos(a) * 0.3, Math.sin(a) * 0.3, 0),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, a)),
      new THREE.Vector3(0.6, 0.09, 0.05));
    s.put(new THREE.BoxGeometry(1, 1, 1), '#e8a13c', m);
  }
  s.build(wheel);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.05, 6, 18),
    clay('#ffe89a', { emissive: '#ff9a3a', emissiveIntensity: 1.2 }));
  wheel.add(rim);
  group.add(wheel);
  return { group, wheel };
}

/** Stephenson-style loco on a short straight track. Faces +X. */
export function loco(): { group: THREE.Group; wheels: THREE.Mesh[]; funnel: THREE.Group } {
  const group = new THREE.Group();
  const wheels: THREE.Mesh[] = [];
  const green = clay('#2f6b4f'), dark = clay('#2b2b26'), brass = clay('#e8a13c');
  const boiler = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.8, 12), green);
  boiler.rotation.z = Math.PI / 2;
  boiler.position.set(0, 0.75, 0);
  boiler.castShadow = true;
  group.add(boiler);
  const cab = mesh(new THREE.BoxGeometry(0.8, 1.0, 0.9), '#6b4a30', -1.2, 1.0, 0);
  group.add(cab);
  const funnelG = new THREE.Group();
  funnelG.position.set(0.65, 1.35, 0);
  const funnel = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.12, 0.5, 10), dark);
  funnel.castShadow = true;
  funnelG.add(funnel);
  const lip = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.24, 0.12, 10), brass);
  lip.position.y = 0.28;
  funnelG.add(lip);
  group.add(funnelG);
  for (const [wx, wz] of [[0.6, 0.45], [0.6, -0.45], [-0.5, 0.45], [-0.5, -0.45], [-1.2, 0.45], [-1.2, -0.45]]) {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.1, 12), dark);
    wheel.rotation.x = Math.PI / 2;
    wheel.position.set(wx, 0.3, wz);
    wheel.castShadow = true;
    group.add(wheel);
    wheels.push(wheel);
  }
  // Track: two rails + sleepers, merged into one mesh.
  const t = new Static();
  for (const sz of [-0.55, 0.55]) t.box('#8a8a80', [0, 0.08, sz], [7, 0.1, 0.12]);
  for (let i = 0; i < 9; i++) t.box('#5a4632', [-3 + i * 0.75, 0.03, 0], [0.3, 0.06, 1.5]);
  t.build(group);
  return { group, wheels, funnel: funnelG };
}

/** Orange-and-blue lifeboat on a slipway carriage. Faces +Z. */
export function lifeboat(): THREE.Group {
  const g = new THREE.Group();
  const hullGeo = new THREE.LatheGeometry([
    new THREE.Vector2(0.01, 0), new THREE.Vector2(0.9, 0.05),
    new THREE.Vector2(1.05, 0.45), new THREE.Vector2(0.95, 0.8),
  ], 14);
  const hull = new THREE.Mesh(hullGeo, clay('#e8641e'));
  hull.scale.set(0.85, 1, 2.0); // solid rounded hull, long axis along Z
  hull.position.y = 0.45;
  hull.castShadow = true;
  g.add(hull);
  const s = new Static();
  s.box('#fbf4e4', [0, 1.22, 0], [1.5, 0.08, 3.3]); // deck plate
  s.box('#012169', [0, 1.6, -1.0], [1.1, 0.5, 0.5]); // wheelhouse
  for (let i = 0; i < 2; i++) s.box('#7a4a3a', [0, 1.45, 0.1 + i * 0.7], [1.3, 0.25, 0.25]); // thwarts
  s.box('#5a4632', [0, 1.95, -1.0], [0.5, 0.18, 0.2]); // cabin roof
  s.box('#5a4632', [-0.7, 0.25, 0], [0.2, 0.5, 3.6]);
  s.box('#5a4632', [0.7, 0.25, 0], [0.2, 0.5, 3.6]);
  s.build(g);
  return g;
}

/** Round tea table with cloth, pot and cups. */
export function teaTable(): THREE.Group {
  const g = new THREE.Group();
  const s = new Static();
  s.cyl('#6b4a30', [0, 0.45, 0], 0.08, 0.1, 0.9, 8);
  s.build(g);
  const cloth = mesh(new THREE.CylinderGeometry(0.85, 0.95, 0.25, 12), '#fbf4e4', 0, 0.95, 0);
  g.add(cloth);
  const top = mesh(new THREE.CylinderGeometry(0.8, 0.8, 0.06, 12), '#e8d9b8', 0, 1.1, 0);
  g.add(top);
  const pot = mesh(new THREE.SphereGeometry(0.18, 10, 8), '#c8102e', -0.25, 1.28, 0.1);
  pot.scale.set(1, 0.85, 1);
  g.add(pot);
  const c = new Static();
  const cupSpots: [number, number][] = [[0.3, 0.2], [0.45, -0.25], [-0.05, -0.4]];
  for (const [cx, cz] of cupSpots) {
    c.cyl('#012169', [cx, 1.2, cz], 0.07, 0.055, 0.12, 8);
  }
  c.box('#f2a33a', [0.1, 1.16, 0.35], [0.3, 0.06, 0.2]); // biscuit plate
  c.build(g);
  return g;
}

/** Striped-canopy market cart (chippy / ice cream / bakery by colours). */
export function cart(canopyA: string, canopyB: string): THREE.Group {
  const g = new THREE.Group();
  const s = new Static();
  s.box('#8a6a42', [0, 0.6, 0], [1.8, 0.7, 1.0]);
  for (const sx of [-0.8, 0.8]) {
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(sx, 1.5, 0), new THREE.Quaternion(),
      new THREE.Vector3(0.08, 1.1, 0.08));
    s.put(new THREE.CylinderGeometry(1, 1, 1, 6), '#4a3220', m);
  }
  s.build(g);
  // Striped canopy: alternating coloured boxes, merged (two meshes).
  const ca = new Static(), cb = new Static();
  for (let i = 0; i < 6; i++) {
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(-0.85 + i * 0.34, 2.1, 0),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, 0.12)),
      new THREE.Vector3(0.34, 0.08, 1.3));
    (i % 2 ? cb : ca).put(new THREE.BoxGeometry(1, 1, 1), i % 2 ? canopyB : canopyA, m);
  }
  ca.build(g); cb.build(g);
  return g;
}

/** Mini stone circle: seven sarsens, two lintels; sunrise frames through. */
export function stoneCircle(r = 5): THREE.Group {
  const g = new THREE.Group();
  const s = new Static();
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    const h = 2.6 + (i % 3) * 0.35;
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(x, h / 2 - 0.15, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -a, (i % 2 ? 0.04 : -0.03))),
      new THREE.Vector3(1.1, h, 0.7));
    s.put(new THREE.BoxGeometry(1, 1, 1), i % 2 ? '#a8a89c' : '#8f8f85', m);
  }
  for (const a of [0.45, Math.PI + 0.45]) {
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    s.box('#b8b8ac', [x, 3.15, z], [2.0, 0.45, 0.8]);
  }
  s.build(g);
  return g;
}

/** Parkrun tape arch: two posts, banner, finish tape. */
export function tapeArch(label: string): { group: THREE.Group; tape: THREE.Mesh } {
  const group = new THREE.Group();
  const tex = archTexture(label);
  const s = new Static();
  for (const sx of [-1.8, 1.8]) {
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(sx, 1.1, 0), new THREE.Quaternion(),
      new THREE.Vector3(0.12, 2.2, 0.12));
    s.put(new THREE.CylinderGeometry(1, 1, 1, 7), '#012169', m);
  }
  s.build(group);
  const bannerMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 });
  const banner = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 0.55), bannerMat);
  banner.position.set(0, 2.1, 0);
  group.add(banner);
  const bannerBack = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 0.55), bannerMat);
  bannerBack.position.set(0, 2.1, -0.01);
  bannerBack.rotation.y = Math.PI;
  group.add(bannerBack);
  const tape = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 0.15),
    clay('#fbf4e4', { side: THREE.DoubleSide }));
  tape.position.set(0, 1.0, 0);
  group.add(tape);
  return { group, tape };
}

function archTexture(label: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 80;
  const g2 = c.getContext('2d')!;
  g2.fillStyle = '#012169';
  g2.fillRect(0, 0, 512, 80);
  g2.fillStyle = '#fbf4e4';
  g2.font = '700 44px "Baloo 2", "Mukta", sans-serif';
  g2.textAlign = 'center';
  g2.textBaseline = 'middle';
  g2.fillText(label.toUpperCase().slice(0, 20), 256, 42);
  const t2 = new THREE.CanvasTexture(c);
  t2.colorSpace = THREE.SRGBColorSpace;
  return t2;
}

/** Still pond disc with a soft rim of pebbles. */
export function pond(r = 4): THREE.Group {
  const g = new THREE.Group();
  const disc = new THREE.Mesh(new THREE.CircleGeometry(r, 24),
    clay('#9fc8d4', { roughness: 0.25, metalness: 0.05 }));
  disc.rotation.x = -Math.PI / 2;
  disc.position.y = 0.02;
  disc.receiveShadow = true;
  g.add(disc);
  const s = new Static();
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    s.ball('#b8b4a4', [Math.cos(a) * (r + 0.2), 0.05, Math.sin(a) * (r + 0.2)], [0.22, 0.14, 0.22], 0);
  }
  s.build(g);
  return g;
}

/** Steel drum on a stand, sticks resting on top. */
export function steelDrum(color = '#f2a33a'): THREE.Group {
  const g = new THREE.Group();
  const bowl = mesh(new THREE.LatheGeometry([
    new THREE.Vector2(0.01, 0), new THREE.Vector2(0.32, 0),
    new THREE.Vector2(0.36, 0.25), new THREE.Vector2(0.34, 0.5),
  ], 14), color, 0, 0.55, 0);
  g.add(bowl);
  const s = new Static();
  for (const sx of [-0.25, 0.25]) s.cyl('#4a3220', [sx, 0.28, 0], 0.04, 0.05, 0.55, 6);
  s.build(g);
  return g;
}

/** The border booth: navy booth, red roof, white trims, barrier arm. */
export function booth(): { group: THREE.Group; arm: THREE.Group } {
  const group = new THREE.Group();
  const s = new Static();
  s.box('#f3e6cf', [0, 1.3, 0], [2.4, 2.6, 2.0]); // booth
  s.box('#c8102e', [0, 2.85, 0], [2.8, 0.4, 2.4]); // roof slab
  s.box('#012169', [0, 3.15, 0], [1.2, 0.3, 1.0]); // roof cap
  s.box('#2b3a4a', [-0.7, 1.5, 1.01], [0.8, 0.9, 0.06]); // window
  s.box('#2b3a4a', [0.7, 1.5, 1.01], [0.8, 0.9, 0.06]);
  s.box('#6b4a30', [0, 0.9, 1.01], [0.7, 1.8, 0.08]); // door
  s.build(group);
  const arm = new THREE.Group();
  arm.position.set(1.8, 1.1, 1.6);
  const bar = mesh(new THREE.BoxGeometry(3.4, 0.12, 0.12), '#fbf4e4', 1.7, 0, 0);
  arm.add(bar);
  for (let i = 0; i < 4; i++) {
    const stripe = mesh(new THREE.BoxGeometry(0.4, 0.13, 0.13), '#c8102e', 0.4 + i * 0.85, 0, 0);
    arm.add(stripe);
  }
  group.add(arm);
  const post = mesh(new THREE.BoxGeometry(0.25, 1.2, 0.25), '#8a8a80', 0, 0.6, 1.6);
  group.add(post);
  return { group, arm };
}

/** Big friendly passport + rubber stamp for the stamp moment. */
export function passport(): THREE.Group {
  const g = new THREE.Group();
  const book = mesh(new THREE.BoxGeometry(1.1, 0.12, 1.5), '#012169', 0, 0.06, 0);
  g.add(book);
  const pages = mesh(new THREE.BoxGeometry(0.95, 0.06, 1.35), '#fbf4e4', 0, 0.14, 0);
  g.add(pages);
  const lion = mesh(new THREE.SphereGeometry(0.2, 10, 8), '#e8a13c', 0, 0.2, 0);
  lion.scale.set(1, 0.4, 1);
  g.add(lion);
  return g;
}

export function stampProp(): { group: THREE.Group; head: THREE.Group } {
  const group = new THREE.Group();
  const head = new THREE.Group();
  const handle = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), clay('#6b4a30'));
  handle.position.y = 0.55;
  handle.castShadow = true;
  head.add(handle);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 0.3, 8), clay('#8a8a80'));
  neck.position.y = 0.28;
  head.add(neck);
  const face = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.34, 0.18, 12), clay('#c8102e'));
  face.position.y = 0.09;
  face.castShadow = true;
  head.add(face);
  group.add(head);
  return { group, head };
}
