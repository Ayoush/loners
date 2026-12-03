// CN land for the CountryKit contract: morning sky over bamboo green,
// warm clay road, flora that dresses a 200 m road stretch thickly
// (bamboo forest, tea rows, plum blossom, karst teeth), plus far silhouettes.
import * as THREE from 'three';
import { Static, boxGeo, clay } from './cn-shared.ts';

export interface CnFlora {
  (root: THREE.Group, x0: number, x1: number, rng: () => number, heightAt: (x: number, z: number) => number): void;
}

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _s = new THREE.Vector3();
const _p = new THREE.Vector3();
const _c = new THREE.Color();

function scatter(
  root: THREE.Group, geo: THREE.BufferGeometry, mat: THREE.Material,
  count: number, rng: () => number, place: (i: number) => { x: number; y: number; z: number; s: number; sy?: number; ry: number; tint?: THREE.Color },
): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  for (let i = 0; i < count; i++) {
    const p = place(i);
    _e.set(0, p.ry, 0);
    _q.setFromEuler(_e);
    _p.set(p.x, p.y, p.z);
    _s.set(p.s, p.s * (p.sy ?? 1), p.s);
    _m.compose(_p, _q, _s);
    mesh.setMatrixAt(i, _m);
    mesh.setColorAt(i, p.tint ?? _c.set('#ffffff'));
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  root.add(mesh);
  return mesh;
}

const stemGeo = (): THREE.BufferGeometry => {
  const g = new THREE.CylinderGeometry(0.09, 0.14, 1, 7);
  g.translate(0, 0.5, 0);
  return g;
};
const puffGeo = (): THREE.BufferGeometry => {
  const g = new THREE.IcosahedronGeometry(1, 1);
  g.scale(1, 0.62, 1);
  return g;
};
const tuftGeo = (): THREE.BufferGeometry => new THREE.ConeGeometry(0.16, 0.7, 5);
const karstGeo = (): THREE.BufferGeometry => {
  const g = new THREE.CylinderGeometry(0.32, 1, 1, 9, 3);
  const pos = g.attributes.position as THREE.BufferAttribute;
  const vv = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    vv.fromBufferAttribute(pos, i);
    const k = 1 + 0.16 * Math.sin(vv.y * 9 + vv.x * 5) * Math.cos(vv.z * 7);
    pos.setXYZ(i, vv.x * k, vv.y, vv.z * k);
  }
  g.computeVertexNormals();
  g.translate(0, 0.5, 0);
  return g;
};

/** Dress a 200 m road stretch (road along X at z=0): fill |z| 4..60. */
export const cnFlora: CnFlora = (root, x0, x1, rng, heightAt) => {
  const rr = (a: number, b: number): number => a + (b - a) * rng();
  const side = (): number => (rng() < 0.5 ? -1 : 1);
  const clearZ = (): number => side() * rr(4.5, 60);
  const tint2 = (a: string, b: string): THREE.Color =>
    new THREE.Color(a).lerp(new THREE.Color(b), rng());

  const n = Math.max(8, Math.floor((x1 - x0) / 1.1));
  // bamboo stems: thick green canes leaning every which way
  scatter(root, stemGeo(), clay('#4f8a3f'), n, rng, () => {
    const x = rr(x0, x1), z = clearZ();
    return { x, y: heightAt(x, z) - 0.1, z, s: rr(1.1, 1.8), sy: rr(4, 6.5), ry: rng() * 6.28, tint: tint2('#5a9a44', '#3a7030') };
  });
  // bamboo canopy: big leafy puffs low on the canes, a real forest roof
  const canopy = scatter(root, puffGeo(), clay('#ffffff', { roughness: 0.9 }), n, rng, () => {
    const x = rr(x0, x1), z = clearZ();
    return { x, y: heightAt(x, z) + rr(2.6, 4.8), z, s: rr(1.7, 3.0), sy: rr(0.55, 0.85), ry: rng() * 6.28, tint: tint2('#2f7a2e', '#5fa84e') };
  });
  canopy.castShadow = false;
  // tea rows: neat dark-green mounds marching near the road
  const rows = 4;
  scatter(root, puffGeo(), clay('#ffffff', { roughness: 0.95 }), rows * 44, rng, (i) => {
    const row = Math.floor(i / 44);
    const x = x0 + ((i % 44) / 44) * (x1 - x0) + rr(-2, 2);
    const z = side() * (6.5 + row * 3.0 + rr(-0.5, 0.5));
    return { x, y: heightAt(x, z) + 0.2, z, s: rr(1.2, 1.7), sy: 0.55, ry: rng() * 6.28, tint: tint2('#2f6b33', '#4f9a44') };
  });
  // plum blossom trees: dark trunks with pink snow caps
  const pt = 10;
  const trunkM = scatter(root, stemGeo(), clay('#5a4030'), pt, rng, () => {
    const x = rr(x0, x1), z = clearZ();
    return { x, y: heightAt(x, z) - 0.1, z, s: rr(1.4, 2), sy: rr(1.6, 2.4), ry: rng() * 6.28, tint: tint2('#5a4030', '#7a5a42') };
  });
  void trunkM;
  scatter(root, puffGeo(), clay('#ffffff', { roughness: 0.9 }), pt, rng, () => {
    const x = rr(x0, x1), z = clearZ();
    return { x, y: heightAt(x, z) + rr(2.6, 3.6), z, s: rr(1.2, 2), sy: rr(0.6, 0.9), ry: rng() * 6.28, tint: tint2('#f2b8d0', '#e87fa8') };
  });
  // karst teeth pushing through the bamboo on the far sides, kept slim and back
  scatter(root, karstGeo(), clay('#93a894', { roughness: 0.95 }), 7, rng, () => {
    const x = rr(x0, x1), z = side() * rr(52, 68);
    return { x, y: heightAt(x, z) - 1, z, s: rr(2.5, 5), sy: rr(10, 16), ry: rng() * 6.28, tint: tint2('#93a894', '#b8c8b0') };
  });
  // grass tufts tickling the road edge
  scatter(root, tuftGeo(), clay('#ffffff', { roughness: 0.95 }), 220, rng, () => {
    const x = rr(x0, x1), z = side() * rr(3.2, 14);
    return { x, y: heightAt(x, z) + 0.35, z, s: rr(1.2, 2.2), sy: rr(0.9, 1.6), ry: rng() * 6.28, tint: tint2('#3d7a3a', '#a6d95a') };
  });
};

export const cnLand: {
  sky: { top: string; horizon: string; sun: string; hour: 'morning' };
  ground: [string, string];
  road: string;
  flora: CnFlora;
  horizon(root: THREE.Group): void;
} = {
  sky: {
    top: '#3d8fd4',
    horizon: '#f2ddb0',
    sun: '#ffedc8',
    hour: 'morning',
  },
  ground: ['#5d9a48', '#3f7a38'],
  road: '#c9a06a',
  flora: cnFlora,
  horizon(root: THREE.Group): void {
    // far karst range: blue-green teeth fading into the haze, all around,
    // plus the old stone wall snaking over the northern ridge
    const st = new Static();
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2;
      const dist = 260 + (i % 4) * 60;
      const h = 60 + ((i * 37) % 70);
      const w = 22 + ((i * 53) % 26);
      st.put(
        karstGeo(),
        i % 2 ? '#7a9a9c' : '#8aa8a4',
        new THREE.Matrix4().compose(
          new THREE.Vector3(Math.cos(a) * dist, -4, Math.sin(a) * dist - 60),
          new THREE.Quaternion().setFromEuler(new THREE.Euler(0, i, 0)),
          new THREE.Vector3(w, h, w)));
    }
    let px = -320, pz = -260;
    for (let i = 0; i < 30; i++) {
      st.put(
        boxGeo(),
        '#9a8a76',
        new THREE.Matrix4().compose(
          new THREE.Vector3(px, 40 + Math.sin(i * 0.7) * 14, pz),
          new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0.5 + Math.sin(i * 0.5) * 0.4, 0)),
          new THREE.Vector3(26, 7, 8)));
      px += 22; pz += Math.cos(i * 0.7) * 12;
    }
    st.build(root, false);
  },
};
