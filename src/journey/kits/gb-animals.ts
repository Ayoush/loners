// GB clay animals: Herdwick sheep, gull, swan, beaver. Rounded lathe bodies,
// tapered (never sausage) legs with walk cycles, family groups where natural.
// Bodies are merged to 1 mesh per colour (head bobs stay separate); legs pivot
// at the hip. Geometries cached; only tiny pivots are per-animal.
import * as THREE from 'three';
import { clay } from './gb-shared.ts';

export interface Animal {
  group: THREE.Group;
  update(t: number, dt: number, moving: boolean): void;
}

function lathe(pts: [number, number][], seg = 12): THREE.BufferGeometry {
  return new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg);
}

/** Merge transformed geometries into one (all converted non-indexed). */
function fuse(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  for (const g of parts) {
    const n = g.index ? g.toNonIndexed() : g;
    pos.push(...(n.attributes.position!.array as Float32Array));
    nor.push(...(n.attributes.normal!.array as Float32Array));
    uv.push(...(n.attributes.uv!.array as Float32Array));
    if (n !== g) n.dispose();
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  out.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nor), 3));
  out.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uv), 2));
  return out;
}

function xf(geo: THREE.BufferGeometry, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1, ry = 0): THREE.BufferGeometry {
  geo.applyMatrix4(new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)),
    new THREE.Vector3(sx, sy, sz)));
  return geo;
}

// Woolly sheep body: a lumpy horizontal loaf (lathe turned on its side).
let sheepWoolGeo: THREE.BufferGeometry | null = null;
function woolGeo(): THREE.BufferGeometry {
  if (!sheepWoolGeo) {
    sheepWoolGeo = lathe([[0.01, -0.42], [0.3, -0.38], [0.42, -0.15], [0.44, 0.1], [0.34, 0.32], [0.12, 0.42], [0.01, 0.43]], 12);
    sheepWoolGeo.rotateX(Math.PI / 2); // long axis -> Z
    const p = sheepWoolGeo.attributes.position as THREE.BufferAttribute;
    const vv = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      vv.fromBufferAttribute(p, i);
      const k = 1 + 0.09 * Math.sin(vv.x * 14.7) * Math.sin(vv.z * 11.3 + 1.2);
      p.setXYZ(i, vv.x * k, vv.y * k, vv.z);
    }
    sheepWoolGeo.computeVertexNormals();
  }
  return sheepWoolGeo;
}

let sheepHeadGeo: THREE.BufferGeometry | null = null;
/** Dark head + ears + eyes fused into one mesh (bobs while grazing). */
function headGeo(): THREE.BufferGeometry {
  if (!sheepHeadGeo) {
    const head = xf(new THREE.SphereGeometry(0.14, 10, 8), 0, -0.04, 0.14, 1, 1.05, 1.25);
    const parts = [head];
    for (const sx of [-1, 1]) {
      parts.push(xf(new THREE.SphereGeometry(0.05, 7, 6), sx * 0.11, 0.05, 0.08, 1, 0.7, 1.6));
      parts.push(xf(new THREE.SphereGeometry(0.022, 6, 5), sx * 0.06, 0.0, 0.26)); // eyes
    }
    sheepHeadGeo = fuse(parts);
  }
  return sheepHeadGeo;
}

let sheepLegGeo: THREE.BufferGeometry | null = null;
/** One side's pair of tapered legs fused, origin at the hip for swinging. */
function legsGeo(): THREE.BufferGeometry {
  if (!sheepLegGeo) {
    const mk = (z: number): THREE.BufferGeometry => {
      const g = new THREE.CapsuleGeometry(0.055, 0.3, 3, 8);
      g.translate(0.14, -0.22, z);
      return g;
    };
    sheepLegGeo = fuse([mk(0.24), mk(-0.24)]);
  }
  return sheepLegGeo;
}

/** Herdwick sheep: cream wool, grey face and legs. Faces +Z, ~0.9 m. */
export function makeSheep(scale = 1): Animal {
  const group = new THREE.Group();
  const body = new THREE.Mesh(fuse([xf(woolGeo().clone(), 0, 0.52, 0), xf(woolGeo().clone(), 0, 0.6, -0.44, 0.35, 0.35, 0.4)]), clay('#e8e0cc'));
  body.castShadow = true;
  group.add(body);
  const headG = new THREE.Group();
  headG.position.set(0, 0.62, 0.42);
  const head = new THREE.Mesh(headGeo(), clay('#6a655c'));
  head.castShadow = true;
  headG.add(head);
  group.add(headG);
  const legs: THREE.Group[] = [];
  for (const sx of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(sx * 0.14, 0.42, 0);
    const mesh = new THREE.Mesh(legsGeo(), clay('#6a655c'));
    mesh.castShadow = true;
    pivot.add(mesh);
    group.add(pivot);
    legs.push(pivot);
  }
  group.scale.setScalar(scale);
  const phase = Math.random() * 6;
  let graze = Math.random() * 6;
  return {
    group,
    update(t: number, dt: number, moving: boolean) {
      const w = moving ? 1 : 0;
      legs[0].rotation.x = Math.sin(t * 7 + phase) * 0.55 * w;
      legs[1].rotation.x = Math.sin(t * 7 + phase + Math.PI) * 0.55 * w;
      body.position.y = Math.abs(Math.sin(t * 7 + phase)) * 0.03 * w;
      graze += dt * (moving ? -2 : 0.5);
      const dip = moving ? 0 : Math.max(0, Math.sin(graze * 0.7)) * 0.5;
      headG.rotation.x = dip;
      headG.position.y = 0.62 - dip * 0.3;
    },
  };
}

let gullBodyGeo: THREE.BufferGeometry | null = null;
let gullBeak: THREE.BufferGeometry | null = null;
function gullBeakGeo(): THREE.BufferGeometry {
  if (!gullBeak) {
    gullBeak = new THREE.ConeGeometry(0.035, 0.14, 8);
    gullBeak.rotateX(Math.PI / 2);
  }
  return gullBeak;
}
let gullWingGeo: THREE.BufferGeometry | null = null;
function gullWing(): THREE.BufferGeometry {
  if (!gullWingGeo) {
    const g = new THREE.BoxGeometry(0.55, 0.03, 0.22, 3, 1, 1);
    const p = g.attributes.position as THREE.BufferAttribute;
    const vv = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      vv.fromBufferAttribute(p, i);
      const k = (vv.x + 0.275) / 0.55;
      p.setXYZ(i, vv.x, vv.y + Math.sin(k * 2.2) * 0.05, vv.z * (1 - k * 0.55));
    }
    g.computeVertexNormals();
    g.translate(0.275, 0, 0);
    gullWingGeo = g;
  }
  return gullWingGeo;
}
/** Grey-and-white gull; wings flap in bursts, glide between. Faces +Z. */
export function makeGull(scale = 1): Animal {
  if (!gullBodyGeo) {
    const body = lathe([[0.01, -0.26], [0.11, -0.2], [0.13, 0], [0.09, 0.18], [0.03, 0.26]], 10);
    body.rotateX(Math.PI / 2);
    const head = lathe([[0.01, -0.1], [0.07, -0.06], [0.08, 0.05], [0.03, 0.12]], 8);
    head.rotateX(Math.PI / 2);
    gullBodyGeo = fuse([xf(body, 0, 0, 0), xf(head, 0, 0.1, 0.24, 1, 1, 1)]);
  }
  const group = new THREE.Group();
  const body = new THREE.Mesh(gullBodyGeo, clay('#f7f7f2'));
  body.castShadow = true;
  group.add(body);
  const beak = new THREE.Mesh(gullBeakGeo(), clay('#e8a13c'));
  beak.position.set(0, 0.09, 0.38);
  group.add(beak);
  const wings: THREE.Mesh[] = [];
  for (const sx of [-1, 1]) {
    const wing = new THREE.Mesh(gullWing(), clay('#b8bcc0'));
    wing.scale.x = sx;
    wing.position.set(sx * 0.06, 0.08, 0);
    group.add(wing);
    wings.push(wing);
  }
  group.scale.setScalar(scale);
  const phase = Math.random() * 6;
  return {
    group,
    update(t: number, dt: number, moving: boolean) {
      void dt;
      const burst = Math.sin(t * 0.6 + phase) > -0.2;
      const flap = burst || moving ? Math.sin(t * 10 + phase) * 0.7 : 0.15;
      wings[0].rotation.z = flap;
      wings[1].rotation.z = -flap;
    },
  };
}

let swanBodyGeo: THREE.BufferGeometry | null = null;
let swanKnob: THREE.BufferGeometry | null = null;
function swanKnobGeo(): THREE.BufferGeometry {
  if (!swanKnob) swanKnob = new THREE.SphereGeometry(0.05, 8, 6);
  return swanKnob;
}
/** Mute swan: white boat-body, S-neck, orange beak, folded wings. Glides. */
export function makeSwan(scale = 1): Animal {
  if (!swanBodyGeo) {
    const hull = lathe([[0.01, -0.3], [0.28, -0.26], [0.36, -0.05], [0.3, 0.18], [0.14, 0.3], [0.01, 0.32]], 12);
    hull.rotateX(Math.PI / 2);
    const parts = [xf(hull, 0, 0.18, 0)];
    // Neck: stacked balls curving up at the bow.
    const curve: [number, number][] = [[0, 0.35], [0.02, 0.55], [-0.03, 0.75], [-0.02, 0.92]];
    for (const [x, y] of curve) parts.push(xf(new THREE.SphereGeometry(0.085, 10, 8), x, y, 0.3));
    parts.push(xf(new THREE.SphereGeometry(0.085, 10, 8), -0.02, 0.95, 0.34, 1, 0.9, 1.1)); // head
    for (const sx of [-1, 1]) parts.push(xf(new THREE.SphereGeometry(0.3, 10, 8), sx * 0.3, 0.32, -0.05, 0.35, 0.5, 1.15, sx * -0.2)); // folded wings
    swanBodyGeo = fuse(parts);
  }
  const group = new THREE.Group();
  const body = new THREE.Mesh(swanBodyGeo, clay('#fbf8f0'));
  body.castShadow = true;
  group.add(body);
  const knob = new THREE.Mesh(swanKnobGeo(), clay('#2b2b26'));
  knob.position.set(-0.02, 0.99, 0.4);
  group.add(knob);
  const beak = new THREE.Mesh(swanKnobGeo(), clay('#e8742a'));
  beak.scale.set(1, 0.8, 1.8);
  beak.position.set(-0.02, 0.93, 0.48);
  group.add(beak);
  const wake = new THREE.Mesh(
    new THREE.TorusGeometry(0.5, 0.035, 6, 20),
    clay('#e8f2f0', { transparent: true, opacity: 0.6 }),
  );
  wake.rotation.x = Math.PI / 2;
  wake.position.y = 0.02;
  wake.scale.set(1.2, 0.8, 1);
  group.add(wake);
  group.scale.setScalar(scale);
  const phase = Math.random() * 6;
  return {
    group,
    update(t: number, dt: number, _moving: boolean) {
      void _moving; void dt;
      body.position.y = Math.sin(t * 1.7 + phase) * 0.015; // dipping while feeding
      body.rotation.x = Math.max(0, Math.sin(t * 0.4 + phase)) * 0.06;
    },
  };
}

let beaverBodyGeo: THREE.BufferGeometry | null = null;
/** Beaver kit: chestnut loaf body, dark nose, paddle tail that slaps. */
export function makeBeaver(scale = 1, onSlap?: () => void): Animal {
  if (!beaverBodyGeo) {
    const loaf = lathe([[0.01, -0.34], [0.24, -0.3], [0.3, -0.05], [0.24, 0.2], [0.1, 0.32], [0.01, 0.33]], 12);
    loaf.rotateX(Math.PI / 2);
    const head = lathe([[0.01, -0.16], [0.13, -0.13], [0.15, 0.05], [0.06, 0.16]], 10);
    head.rotateX(Math.PI / 2);
    beaverBodyGeo = fuse([xf(loaf, 0, 0.26, 0), xf(head, 0, 0.42, 0.28, 1, 1, 1)]);
  }
  const group = new THREE.Group();
  const body = new THREE.Mesh(beaverBodyGeo, clay('#6b4a30'));
  body.castShadow = true;
  group.add(body);
  const nose = new THREE.Mesh(swanKnobGeo(), clay('#2b2b26'));
  nose.scale.set(1.2, 0.9, 1);
  nose.position.set(0, 0.44, 0.47);
  group.add(nose);
  const tailG = new THREE.Group();
  tailG.position.set(0, 0.22, -0.32);
  const tail = new THREE.Mesh(beaverBodyGeo, clay('#4a3220'));
  tail.scale.set(0.32, 0.1, 0.75);
  tail.position.set(0, 0, -0.2);
  tailG.add(tail);
  tailG.rotation.x = 0.5;
  group.add(tailG);
  group.scale.setScalar(scale);
  const phase = Math.random() * 6;
  let lastSlap = -10;
  return {
    group,
    update(t: number, dt: number, _moving: boolean) {
      void _moving; void dt;
      const cyc = (t + phase) % 7;
      if (cyc < 0.5) {
        tailG.rotation.x = 0.5 - (cyc / 0.5) * 1.1;
      } else if (cyc < 0.8) {
        tailG.rotation.x = -0.6 + ((cyc - 0.5) / 0.3) * 1.1;
        if (lastSlap < t - 1) { lastSlap = t; onSlap?.(); }
      } else {
        tailG.rotation.x = 0.5;
      }
      body.position.y = Math.sin(t * 2 + phase) * 0.02;
    },
  };
}
