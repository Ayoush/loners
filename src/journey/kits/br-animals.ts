// Brazil clay animals: rounded LatheGeometry/sphere builds with correct
// silhouettes and walk cycles. Bodies are module-level shared merged
// geometries (1 draw call each); scenes never dispose them.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { paint, paintMat, xform, ball } from './br-flora.ts';

export interface Critter { g: THREE.Group; update(t: number, dt: number): void }

function body(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const g = mergeGeometries(parts.map((p) => (p.index ? p.toNonIndexed() : p)), false)!;
  parts.forEach((p) => p.dispose());
  return g;
}

const geoCache = new Map<string, THREE.BufferGeometry>();
function cached(key: string, build: () => THREE.BufferGeometry): THREE.BufferGeometry {
  let g = geoCache.get(key);
  if (!g) { g = build(); geoCache.set(key, g); }
  return g;
}

function meshOf(geo: THREE.BufferGeometry, shadow = false): THREE.Mesh {
  const m = new THREE.Mesh(geo, paintMat('br-critter'));
  m.castShadow = shadow;
  m.receiveShadow = true;
  return m;
}

// ---------- toco toucan: black teardrop, white bib, huge orange beak ----------
function toucanGeo(): THREE.BufferGeometry {
  return cached('toucan', () => body([
    paint(xform(ball(0.30, 14, 10), 0, 0.42, 0, 1, 1.25, 0.95), '#2b2b33'),
    paint(xform(ball(0.20, 10, 8), 0, 0.48, 0.20, 1, 1.1, 0.6), '#fbf4e4'), // bib
    paint(xform(new THREE.ConeGeometry(0.13, 0.5, 10), 0, 0.62, 0.42, 1, 1, 1, 0, { rx: Math.PI / 2 - 0.15 }), '#f28a1e'), // beak
    paint(xform(new THREE.ConeGeometry(0.07, 0.16, 8), 0, 0.60, 0.66, 1, 1, 1, 0, { rx: Math.PI / 2 - 0.15 }), '#2b2b33'), // beak tip
    paint(xform(new THREE.BoxGeometry(0.16, 0.06, 0.5), 0, 0.30, -0.38, 1, 1, 1), '#2b2b33'), // tail
    paint(xform(ball(0.045, 8, 6), 0.10, 0.72, 0.24), '#fbf4e4'), // eye ring R
    paint(xform(ball(0.045, 8, 6), -0.10, 0.72, 0.24), '#fbf4e4'), // eye ring L
  ]));
}

export function makeToucan(o: { wings?: boolean; phase?: number } = {}): Critter {
  const g = new THREE.Group();
  const b = meshOf(toucanGeo());
  g.add(b);
  let wingL: THREE.Mesh | null = null, wingR: THREE.Mesh | null = null;
  if (o.wings) {
    const wg = cached('toucan-wing', () => body([
      paint(xform(new THREE.SphereGeometry(0.30, 8, 6), 0.30, 0, 0, 1, 0.25, 1.4), '#2b2b33'),
    ]));
    wingL = meshOf(wg); wingL.position.set(0.12, 0.5, 0);
    wingR = meshOf(wg); wingR.position.set(-0.12, 0.5, 0); wingR.scale.x = -1;
    g.add(wingL, wingR);
  }
  const ph = o.phase ?? Math.random() * 6;
  return {
    g,
    update(t: number) {
      b.position.y = Math.sin(t * 2.2 + ph) * 0.03;
      b.rotation.y = Math.sin(t * 0.6 + ph) * 0.35;
      if (wingL && wingR) {
        const f = Math.sin(t * 9 + ph) * 0.7;
        wingL.rotation.z = 0.25 + f;
        wingR.rotation.z = -0.25 - f;
      }
    },
  };
}

// ---------- blue macaw: cobalt body, long tail, gliding wings ----------
function macawGeo(): THREE.BufferGeometry {
  return cached('macaw', () => body([
    paint(xform(ball(0.22, 12, 9), 0, 0.45, 0, 0.85, 1.2, 0.9), '#2b5fc4'),
    paint(xform(ball(0.16, 10, 8), 0, 0.62, 0.10), '#2b5fc4'), // head
    paint(xform(new THREE.ConeGeometry(0.08, 0.22, 8), 0, 0.58, 0.28, 1, 1, 1, 0, { rx: Math.PI / 2 }), '#3a3a42'), // beak
    paint(xform(new THREE.ConeGeometry(0.09, 0.85, 7), 0, 0.30, -0.45, 1, 1, 1, 0, { rx: -Math.PI / 2 + 0.5 }), '#2b5fc4'), // tail
    paint(xform(new THREE.BoxGeometry(0.10, 0.06, 0.42), 0.20, 0.45, -0.02, 1, 1, 1), '#3a7de0'), // folded wing R
    paint(xform(new THREE.BoxGeometry(0.10, 0.06, 0.42), -0.20, 0.45, -0.02, 1, 1, 1), '#3a7de0'), // folded wing L
  ]));
}

export function makeMacaw(o: { phase?: number } = {}): Critter {
  const g = new THREE.Group();
  const b = meshOf(macawGeo());
  g.add(b);
  const ph = o.phase ?? Math.random() * 6;
  return {
    g,
    update(t: number) {
      b.position.y = Math.sin(t * 1.8 + ph) * 0.08;
      b.rotation.z = Math.sin(t * 1.1 + ph) * 0.18;
      b.rotation.y = Math.sin(t * 0.4 + ph) * 0.2;
    },
  };
}

// ---------- capybara: barrel body, blunt head, ambles in file ----------
function capybaraGeo(): THREE.BufferGeometry {
  return cached('capy', () => body([
    paint(xform(ball(0.42, 14, 10), 0, 0.48, -0.10, 1.35, 0.95, 1), '#7a5a34'),
    paint(xform(ball(0.26, 12, 9), 0, 0.62, 0.52), '#7a5a34'), // head
    paint(xform(ball(0.16, 10, 8), 0, 0.52, 0.66, 1.1, 0.8, 0.9), '#8a6a40'), // muzzle
    paint(xform(ball(0.05, 8, 6), 0.12, 0.80, 0.55), '#3a2c1c'), // ear R
    paint(xform(ball(0.05, 8, 6), -0.12, 0.80, 0.55), '#3a2c1c'), // ear L
    paint(xform(ball(0.035, 8, 6), 0.07, 0.58, 0.78), '#2c2016'), // nose
  ]));
}

export function makeCapybara(o: { phase?: number; scale?: number } = {}): Critter {
  const g = new THREE.Group();
  const b = meshOf(capybaraGeo(), true);
  b.scale.setScalar(o.scale ?? 1);
  g.add(b);
  const ph = o.phase ?? Math.random() * 6;
  return {
    g,
    update(t: number) {
      // amble: gentle two-beat bob, never a gallop
      b.position.y = Math.abs(Math.sin(t * 2.4 + ph)) * 0.05;
      b.rotation.x = Math.sin(t * 2.4 + ph) * 0.03;
    },
  };
}

// ---------- golden mico monkey: tiny body, long curled tail ----------
function monkeyGeo(): THREE.BufferGeometry {
  return cached('monkey', () => body([
    paint(xform(ball(0.20, 12, 9), 0, 0.32, 0, 1, 1.3, 0.9), '#d98a2e'),
    paint(xform(ball(0.15, 12, 9), 0, 0.62, 0.06), '#d98a2e'), // head
    paint(xform(ball(0.10, 10, 8), 0, 0.58, 0.14, 1, 0.9, 0.6), '#f3e6cf'), // face mask
    paint(xform(ball(0.16, 10, 8), 0.14, 0.72, -0.02, 1, 1.2, 0.7), '#f3e6cf'), // ear tuft R
    paint(xform(ball(0.16, 10, 8), -0.14, 0.72, -0.02, 1, 1.2, 0.7), '#f3e6cf'), // ear tuft L
  ]));
}
function monkeyTailGeo(): THREE.BufferGeometry {
  return cached('monkey-tail', () => body([
    paint(new THREE.TorusGeometry(0.22, 0.045, 7, 14, Math.PI * 1.4), '#b56a1e'),
  ]));
}

export function makeMonkey(o: { phase?: number } = {}): Critter {
  const g = new THREE.Group();
  const b = meshOf(monkeyGeo());
  const tail = meshOf(monkeyTailGeo());
  tail.position.set(0, 0.30, -0.20);
  tail.rotation.set(0.4, 0, 2.2);
  g.add(b, tail);
  const ph = o.phase ?? Math.random() * 6;
  return {
    g,
    update(t: number) {
      b.position.y = Math.abs(Math.sin(t * 3.1 + ph)) * 0.06;
      b.rotation.y = Math.sin(t * 0.9 + ph) * 0.5;
      tail.rotation.x = 0.4 + Math.sin(t * 2.0 + ph) * 0.25;
    },
  };
}

// ---------- boto: pink river dolphin, long beak, arcs out of the river ----------
function botoGeo(): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= 8; i++) {
    const t = i / 8;
    pts.push(new THREE.Vector2(Math.max(0.01, 0.26 * Math.sin(t * Math.PI * 0.92)), (t - 0.5) * 1.3));
  }
  return cached('boto', () => body([
    paint(xform(new THREE.LatheGeometry(pts, 12), 0, 0.2, 0, 1, 1, 1, 0, { rx: Math.PI / 2 }), '#e89aa8'),
    paint(xform(new THREE.ConeGeometry(0.07, 0.4, 8), 0, 0.16, 0.75, 1, 1, 1, 0, { rx: Math.PI / 2 }), '#e89aa8'), // beak
    paint(xform(new THREE.ConeGeometry(0.10, 0.30, 7), 0, 0.42, -0.15, 1, 1, 1), '#d97f92'), // dorsal
    paint(xform(new THREE.BoxGeometry(0.30, 0.05, 0.16), 0.22, 0.05, 0.15, 1, 1, 1), '#d97f92'), // flipper R
    paint(xform(new THREE.BoxGeometry(0.30, 0.05, 0.16), -0.22, 0.05, 0.15, 1, 1, 1), '#d97f92'), // flipper L
    paint(xform(new THREE.BoxGeometry(0.06, 0.22, 0.30), 0, 0.18, -0.72, 1, 1, 1), '#d97f92'), // fluke
  ]));
}

export function makeBoto(o: { phase?: number } = {}): Critter {
  const g = new THREE.Group();
  const b = meshOf(botoGeo());
  g.add(b);
  const ph = o.phase ?? Math.random() * 6;
  return {
    g,
    update(t: number) {
      // the arc itself is staged by the scene; here: porpoising roll + flex
      b.rotation.z = Math.sin(t * 1.4 + ph) * 0.12;
      b.rotation.x = Math.sin(t * 1.4 + ph + 0.7) * 0.15;
    },
  };
}

// ---------- coati: long body, stripy tail held high, snout down ----------
function coatiGeo(): THREE.BufferGeometry {
  return cached('coati', () => body([
    paint(xform(ball(0.26, 12, 9), 0, 0.34, 0, 1.5, 0.85, 0.9), '#9a6a3a'),
    paint(xform(ball(0.15, 10, 8), 0, 0.40, 0.42), '#9a6a3a'), // head
    paint(xform(new THREE.ConeGeometry(0.06, 0.25, 8), 0, 0.34, 0.58, 1, 1, 1, 0, { rx: Math.PI / 2 + 0.25 }), '#7a5230'), // snout
    paint(xform(new THREE.ConeGeometry(0.09, 0.55, 8), 0, 0.62, -0.42, 1, 1, 1, 0, { rx: -0.5 }), '#8a5a30'), // tail up
    paint(xform(new THREE.ConeGeometry(0.095, 0.12, 8), 0, 0.76, -0.47, 1, 1, 1, 0, { rx: -0.5 }), '#3a2c1c'), // tail tip
  ]));
}

export function makeCoati(o: { phase?: number } = {}): Critter {
  const g = new THREE.Group();
  const b = meshOf(coatiGeo());
  g.add(b);
  const ph = o.phase ?? Math.random() * 6;
  return {
    g,
    update(t: number) {
      // trotting triple-beat: quick nose-down bob
      b.position.y = Math.abs(Math.sin(t * 5 + ph)) * 0.06;
      b.rotation.x = Math.sin(t * 5 + ph) * 0.05;
      b.rotation.y = Math.sin(t * 0.7 + ph) * 0.25;
    },
  };
}

// ---------- jaguar resting: a drowsy loaf, rosettes, tail tip flicks ----------
function jaguarGeo(): THREE.BufferGeometry {
  const loaf = xform(ball(0.5, 14, 10), 0, 0.35, -0.15, 1.4, 0.75, 1);
  const head = xform(ball(0.30, 12, 9), 0, 0.55, 0.58);
  const muzzle = xform(ball(0.15, 10, 8), 0, 0.46, 0.84, 1.1, 0.8, 0.9);
  const earL = xform(ball(0.08, 8, 6), -0.19, 0.80, 0.50);
  const earR = xform(ball(0.08, 8, 6), 0.19, 0.80, 0.50);
  // dark rosettes scattered over the loaf and cheeks
  const spots: THREE.BufferGeometry[] = [];
  const spotPos: Array<[number, number, number, number]> = [
    [-0.35, 0.62, -0.35, 0.09], [0.1, 0.68, -0.4, 0.08], [0.45, 0.55, -0.2, 0.09],
    [-0.5, 0.45, 0.05, 0.08], [0.3, 0.62, 0.05, 0.07], [-0.1, 0.5, -0.55, 0.08],
    [0.55, 0.4, 0.15, 0.07], [-0.25, 0.72, 0.5, 0.06], [0.22, 0.66, 0.55, 0.06],
  ];
  for (const [sx, sy, sz, sr] of spotPos) {
    spots.push(paint(xform(ball(sr, 7, 5), sx, sy, sz, 1, 0.55, 1), '#4a2c14'));
  }
  return cached('jaguar', () => body([
    paint(loaf, '#d99a3a'), paint(head, '#d99a3a'), paint(muzzle, '#f3e6cf'),
    paint(earL, '#b57a28'), paint(earR, '#b57a28'),
    paint(xform(ball(0.05, 8, 6), 0.09, 0.58, 0.78), '#2c2016'), // nose
    ...spots,
  ]));
}

export function makeJaguar(o: { phase?: number } = {}): Critter {
  const g = new THREE.Group();
  const b = meshOf(jaguarGeo(), true);
  g.add(b);
  // tail: one curved piece, only the tip flicks (rotates as a whole, tiny arc)
  const tail = meshOf(cached('jaguar-tail', () => body([
    paint(new THREE.TorusGeometry(0.35, 0.06, 7, 12, Math.PI * 0.9), '#d99a3a'),
  ])));
  tail.position.set(0.45, 0.18, -0.35);
  tail.rotation.set(Math.PI / 2, 0, 1.2);
  g.add(tail);
  const ph = o.phase ?? Math.random() * 6;
  return {
    g,
    update(t: number) {
      const br = Math.sin(t * 0.9 + ph); // slow sleepy breathing
      b.scale.set(1 + br * 0.012, 1 + br * 0.02, 1 + br * 0.012);
      tail.rotation.z = 1.2 + Math.max(0, Math.sin(t * 1.7 + ph)) * 0.22;
    },
  };
}
