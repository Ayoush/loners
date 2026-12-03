// Brazil crowd + props: an instanced samba dancer troupe (2 draw calls for
// the whole crowd) and one-call merged props. Crowd geometry is a shared
// cache; per-scene InstancedMeshes are disposed by the scene.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { paint, paintMat, xform, ball, clayMat } from './br-flora.ts';

function partsMesh(parts: THREE.BufferGeometry[], mat: THREE.Material): THREE.Mesh {
  const g = mergeGeometries(parts.map((p) => (p.index ? p.toNonIndexed() : p)), false)!;
  parts.forEach((p) => p.dispose());
  const m = new THREE.Mesh(g, mat);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

// ---------- instanced dancer troupe ----------

export interface Troupe {
  group: THREE.Group;
  update(t: number): void;
  dispose(): void;
}

let suitGeo: THREE.BufferGeometry | null = null;
let skinGeo: THREE.BufferGeometry | null = null;
function dancerGeos(): { suit: THREE.BufferGeometry; skin: THREE.BufferGeometry } {
  if (!suitGeo) {
    suitGeo = mergeGeometries([
      paint(xform(new THREE.ConeGeometry(0.42, 0.9, 10), 0, 0.55, 0), '#ffffff'), // skirt
      paint(xform(ball(0.24, 10, 8), 0, 1.15, 0, 1, 1.2, 0.9), '#ffffff'), // torso
      paint(xform(new THREE.ConeGeometry(0.34, 0.55, 9), 0, 1.85, -0.12, 1, 1, 0.45, 0, { rx: -0.35 }), '#ffffff'), // feather fan
      paint(xform(ball(0.13, 8, 6), 0.22, 1.98, -0.20), '#ffffff'), // fan puff R
      paint(xform(ball(0.13, 8, 6), -0.22, 1.98, -0.20), '#ffffff'), // fan puff L
    ].map((p) => (p.index ? p.toNonIndexed() : p)), false)!;
  }
  if (!skinGeo) {
    skinGeo = mergeGeometries([
      paint(xform(ball(0.19, 10, 8), 0, 1.52, 0), '#8a5a3a'), // head
      paint(xform(new THREE.CapsuleGeometry(0.07, 0.42, 4, 8), 0.30, 1.35, 0, 1, 1, 1, 0, { rz: -0.7 }), '#8a5a3a'), // arm R up
      paint(xform(new THREE.CapsuleGeometry(0.07, 0.42, 4, 8), -0.30, 1.35, 0, 1, 1, 1, 0, { rz: 0.7 }), '#8a5a3a'), // arm L up
      paint(xform(new THREE.CapsuleGeometry(0.07, 0.30, 4, 8), 0.10, 0.12, 0, 1, 1, 1), '#6e452c'), // leg R
      paint(xform(new THREE.CapsuleGeometry(0.07, 0.30, 4, 8), -0.10, 0.12, 0, 1, 1, 1), '#6e452c'), // leg L
    ].map((p) => (p.index ? p.toNonIndexed() : p)), false)!;
  }
  return { suit: suitGeo, skin: skinGeo };
}

/** N dancers in a ring/line, bouncing and swaying; suits glow in parade colours. */
export function makeTroupe(o: {
  count: number; radius?: number; colors?: string[]; phase?: number; spin?: boolean;
  positions?: Array<[number, number, number]>;
}): Troupe {
  const { suit, skin } = dancerGeos();
  const group = new THREE.Group();
  const n = o.count;
  const suitM = new THREE.InstancedMesh(suit, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }), n);
  const skinM = new THREE.InstancedMesh(skin, paintMat('br-skin'), n);
  suitM.castShadow = false;
  skinM.castShadow = false;
  suitM.receiveShadow = true;
  const palette = o.colors ?? ['#009b3a', '#ffdf00', '#e8642e', '#d86a8a', '#5a8ac4', '#fbf4e4'];
  const c = new THREE.Color();
  const base: Array<{ x: number; y: number; z: number; ph: number }> = [];
  for (let i = 0; i < n; i++) {
    let x = 0, y = 0, z = 0;
    if (o.positions) {
      [x, y, z] = o.positions[i % o.positions.length]!;
    } else {
      const a = (i / n) * Math.PI * 2;
      x = Math.cos(a) * (o.radius ?? 4);
      z = Math.sin(a) * (o.radius ?? 4);
    }
    base.push({ x, y, z, ph: (o.phase ?? 0) + i * 0.9 });
    suitM.setColorAt(i, c.set(palette[i % palette.length]!));
  }
  suitM.instanceColor!.needsUpdate = true;
  group.add(suitM, skinM);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const v = new THREE.Vector3(), s = new THREE.Vector3(1, 1, 1);
  const upd = (t: number): void => {
    for (let i = 0; i < n; i++) {
      const b = base[i]!;
      const hop = Math.abs(Math.sin(t * 4.2 + b.ph)) * 0.22;
      e.set(Math.sin(t * 4.2 + b.ph) * 0.08, (o.spin ? t * 0.9 + b.ph : b.ph) % (Math.PI * 2), Math.sin(t * 2.1 + b.ph) * 0.12);
      q.setFromEuler(e);
      v.set(b.x, b.y + hop, b.z);
      m.compose(v, q, s);
      suitM.setMatrixAt(i, m);
      skinM.setMatrixAt(i, m);
    }
    suitM.instanceMatrix.needsUpdate = true;
    skinM.instanceMatrix.needsUpdate = true;
  };
  upd(0);
  return {
    group,
    update: upd,
    dispose(): void {
      suitM.dispose();
      skinM.dispose();
      (suitM.material as THREE.Material).dispose();
    },
  };
}

// ---------- one-call props (caller disposes geometry) ----------

export function propMesh(parts: THREE.BufferGeometry[]): THREE.Mesh {
  return partsMesh(parts, paintMat('br-prop'));
}

export function makeDrum(accent = '#ffdf00'): THREE.Mesh {
  return propMesh([
    paint(xform(new THREE.CylinderGeometry(0.32, 0.32, 0.55, 12), 0, 0.55, 0), '#c9442f'),
    paint(xform(new THREE.CylinderGeometry(0.33, 0.33, 0.06, 12), 0, 0.85, 0), '#fbf4e4'),
    paint(xform(new THREE.CylinderGeometry(0.33, 0.33, 0.06, 12), 0, 0.25, 0), '#fbf4e4'),
    paint(xform(new THREE.TorusGeometry(0.32, 0.03, 6, 16), 0, 0.85, 0, 1, 1, 1, 0, { rx: Math.PI / 2 }), accent),
  ]);
}

export function makeBall(): THREE.Mesh {
  const parts: THREE.BufferGeometry[] = [paint(ball(0.22, 12, 9), '#fbf4e4')];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    parts.push(paint(xform(ball(0.07, 7, 5),
      Math.cos(a) * 0.17, 0.10 + (i % 2) * 0.08, Math.sin(a) * 0.17), '#2b2b33'));
  }
  return propMesh(parts);
}

export function makeBoat(): THREE.Mesh {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = -2; i <= 2; i++) {
    parts.push(paint(xform(new THREE.CylinderGeometry(0.09, 0.09, 4.2, 7),
      i * 0.22, 0.15, 0, 1, 1, 1, 0, { rx: Math.PI / 2 }), '#7a5230'));
  }
  parts.push(paint(xform(new THREE.CylinderGeometry(0.05, 0.06, 3.4, 7), 0, 1.8, 0), '#5e4637'));
  parts.push(paint(xform(new THREE.BoxGeometry(1.8, 1.4, 0.06), 0.55, 2.0, 0, 1, 1, 1, 0.15), '#fbf4e4'));
  parts.push(paint(xform(new THREE.BoxGeometry(0.5, 0.3, 2.2), -0.4, 0.4, -0.6), '#8a6a45')); // fish crate
  parts.push(paint(xform(ball(0.16, 8, 6), -0.4, 0.62, -0.6), '#c0c8d0')); // catch
  return propMesh(parts);
}

export function makeGoal(): THREE.Group {
  const g = new THREE.Group();
  const m = clayMat('#fbf4e4');
  const mk = (w: number, h: number, d: number, x: number, y: number, z: number): void => {
    const p = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    p.position.set(x, y, z);
    p.castShadow = true;
    g.add(p);
  };
  mk(0.12, 2.2, 0.12, -3, 1.1, 0);
  mk(0.12, 2.2, 0.12, 3, 1.1, 0);
  mk(6.1, 0.12, 0.12, 0, 2.2, 0);
  return g;
}

export function makeStall(awning = '#e8b53a'): THREE.Mesh {
  const parts: THREE.BufferGeometry[] = [];
  for (const [sx, sz] of [[-1, -0.7], [1, -0.7], [-1, 0.7], [1, 0.7]] as const) {
    parts.push(paint(xform(new THREE.CylinderGeometry(0.06, 0.07, 2.2, 7), sx * 1.1, 1.1, sz), '#6b4a30'));
  }
  parts.push(paint(xform(new THREE.BoxGeometry(2.6, 0.12, 1.8), 0, 0.95, 0), '#8a6a45'));
  parts.push(paint(xform(new THREE.BoxGeometry(2.9, 0.1, 2.1), 0, 2.25, 0, 1, 1, 1, 0, { rz: 0.06 }), awning));
  const fruits: Array<[number, number, number, string]> = [
    [-0.7, 1.1, 0, '#e8742a'], [-0.4, 1.1, 0.3, '#e8742a'], [0.5, 1.1, -0.2, '#7cc243'],
    [0.8, 1.1, 0.2, '#c8402e'], [0.1, 1.1, 0.4, '#f2b134'], [-0.1, 1.1, -0.4, '#e8b53a'],
  ];
  for (const [fx, fy, fz, fc] of fruits) parts.push(paint(xform(ball(0.14, 8, 6), fx, fy, fz), fc));
  return propMesh(parts);
}

export function makeFeastTable(): THREE.Mesh {
  const parts: THREE.BufferGeometry[] = [
    paint(xform(new THREE.BoxGeometry(6.4, 0.16, 1.6), 0, 0.95, 0), '#8a6a45'),
    paint(xform(new THREE.BoxGeometry(6.4, 0.5, 0.18), 0, 0.55, 0.7), '#6b4a30'),
    paint(xform(new THREE.BoxGeometry(6.4, 0.5, 0.18), 0, 0.55, -0.7), '#6b4a30'),
    paint(xform(new THREE.CylinderGeometry(0.55, 0.45, 0.5, 12), -1.6, 1.28, 0), '#3a3a42'), // feijoada pot
    paint(xform(new THREE.CylinderGeometry(0.48, 0.48, 0.08, 12), -1.6, 1.5, 0), '#2c2016'), // beans
    paint(xform(new THREE.CylinderGeometry(0.30, 0.22, 0.35, 10), 0.2, 1.2, 0.2), '#e8e0cc'), // rice bowl
    paint(xform(new THREE.CylinderGeometry(0.30, 0.30, 0.06, 10), 1.2, 1.06, -0.2), '#f2b134'), // farofa plate
    paint(xform(ball(0.12, 8, 6), 2.0, 1.1, 0.2), '#e8742a'), // orange slices
    paint(xform(ball(0.12, 8, 6), 2.3, 1.1, -0.1), '#e8742a'),
    paint(xform(new THREE.CylinderGeometry(0.16, 0.13, 0.25, 10), -0.6, 1.15, -0.3), '#fbf4e4'), // cafezinho cups
    paint(xform(new THREE.CylinderGeometry(0.16, 0.13, 0.25, 10), -0.2, 1.15, 0.35), '#fbf4e4'),
    paint(xform(new THREE.CylinderGeometry(0.42, 0.42, 0.1, 12), -2.5, 1.08, 0.1), '#fbf4e4'), // cheese bread plate
    paint(xform(ball(0.09, 7, 5), -2.5, 1.2, 0.1), '#e8b53a'),
    paint(xform(ball(0.09, 7, 5), -2.3, 1.2, 0.0), '#e8b53a'),
  ];
  return propMesh(parts);
}

export function makeBerimbau(): THREE.Mesh {
  return propMesh([
    paint(xform(new THREE.TorusGeometry(0.75, 0.035, 6, 18, Math.PI), 0, 0.9, 0), '#7a5230'),
    paint(xform(new THREE.CylinderGeometry(0.012, 0.012, 1.5, 5), 0, 0.9, 0), '#d8cfae'), // string
    paint(xform(ball(0.22, 10, 8), 0, 0.30, 0, 1, 1.15, 1), '#a86a2a'), // gourd
  ]);
}

export function makeUmbrella(color = '#e8642e'): THREE.Mesh {
  return propMesh([
    paint(xform(new THREE.ConeGeometry(0.55, 0.35, 10), 0, 1.35, 0), color),
    paint(xform(new THREE.CylinderGeometry(0.03, 0.03, 1.5, 6), 0, 0.75, 0), '#6b4a30'),
    paint(xform(ball(0.06, 7, 5), 0, 1.56, 0), '#fbf4e4'),
  ]);
}

export function makePlane(): THREE.Mesh {
  return propMesh([
    paint(xform(new THREE.BoxGeometry(0.5, 0.5, 2.6), 0, 0.4, 0), '#e8d9a0'), // fuselage
    paint(xform(new THREE.BoxGeometry(3.4, 0.08, 0.7), 0, 0.65, 0.3), '#d9c48a'), // wings
    paint(xform(new THREE.BoxGeometry(1.2, 0.08, 0.5), 0, 0.55, -1.2), '#d9c48a'), // tail
    paint(xform(new THREE.CylinderGeometry(0.12, 0.12, 0.1, 8), 0, 0.4, 1.35, 1, 1, 1, 0, { rx: Math.PI / 2 }), '#5e4637'), // prop hub
  ]);
}

export function makeLantern(color = '#ffdf9e'): THREE.Mesh {
  return propMesh([
    paint(xform(ball(0.28, 10, 8), 0, 0, 0, 1, 1.15, 1), color),
    paint(xform(new THREE.CylinderGeometry(0.1, 0.1, 0.08, 8), 0, 0.33, 0), '#7a4a30'),
    paint(xform(new THREE.CylinderGeometry(0.1, 0.1, 0.08, 8), 0, -0.33, 0), '#7a4a30'),
  ]);
}

export function makeLanternString(n = 5, span = 8): THREE.Mesh {
  const parts: THREE.BufferGeometry[] = [
    paint(xform(new THREE.CylinderGeometry(0.02, 0.02, span, 5), 0, 3.1, 0, 1, 1, 1, 0, { rz: Math.PI / 2 }), '#4a3a28'),
  ];
  const cols = ['#ffdf9e', '#e8642e', '#ffdf00', '#d86a8a', '#7fc3d8'];
  for (let i = 0; i < n; i++) {
    const x = -span / 2 + (span * (i + 0.5)) / n;
    parts.push(paint(xform(ball(0.24, 9, 7), x, 2.7, 0, 1, 1.2, 1), cols[i % cols.length]!));
  }
  return propMesh(parts);
}

export function makeCafeTray(): THREE.Mesh {
  const parts: THREE.BufferGeometry[] = [
    paint(xform(new THREE.CylinderGeometry(0.4, 0.4, 0.05, 12), 0, 0.9, 0), '#8a6a45'),
  ];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    parts.push(paint(xform(new THREE.CylinderGeometry(0.06, 0.05, 0.12, 8),
      Math.cos(a) * 0.2, 1.0, Math.sin(a) * 0.2), '#fbf4e4'));
  }
  return propMesh(parts);
}
