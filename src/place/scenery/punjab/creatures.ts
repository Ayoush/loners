import * as THREE from 'three';
import { mulberry32 } from '../../../noise.ts';
import type { Kit } from '../common.ts';
import { shadowed } from '../common.ts';
import { Batch } from './merge.ts';
import type { Height } from './fields.ts';

// Buffaloes with smooth barrel bodies, curved horns and swinging tails;
// walking egrets; swallows circling the fields.

// Smooth body per animal: barrel, hump, legs, ears, horned head, tail.
function buffaloBody(kit: Kit, hide: THREE.Material): { body: THREE.Mesh; head: THREE.Group; tail: THREE.Mesh } {
  const b = new Batch();
  const barrel = new THREE.SphereGeometry(0.62, 20, 14);
  barrel.scale(1.45, 1, 1); barrel.translate(0, 1.0, 0); b.add(barrel);
  const hump = new THREE.SphereGeometry(0.4, 12, 10);
  hump.translate(0.55, 1.35, 0); b.add(hump);
  for (const [lx, lz] of [[-0.62, -0.3], [0.62, -0.3], [-0.62, 0.3], [0.62, 0.3]] as const) {
    const leg = new THREE.CylinderGeometry(0.11, 0.085, 0.75, 8);
    leg.translate(lx, 0.37, lz); b.add(leg);
    const hoof = new THREE.CylinderGeometry(0.1, 0.11, 0.12, 8);
    hoof.translate(lx, 0.06, lz); b.add(hoof);
  }
  for (const s of [-1, 1]) {
    const ear = new THREE.SphereGeometry(0.12, 8, 6);
    ear.scale(1.4, 0.6, 0.8); ear.translate(0.75, 1.35, s * 0.32); b.add(ear);
  }
  const body = new THREE.Mesh(kit.track(b.build()), hide);

  const hg = new THREE.Group();
  const hb = new Batch();
  const skull = new THREE.SphereGeometry(0.3, 14, 12);
  skull.scale(1.25, 1, 0.9); skull.translate(0.2, 0, 0); hb.add(skull);
  const muzzle = new THREE.SphereGeometry(0.19, 12, 10);
  muzzle.scale(1.1, 0.9, 0.85); muzzle.translate(0.55, -0.14, 0); hb.add(muzzle);
  hg.add(new THREE.Mesh(kit.track(hb.build()), hide));
  // Curved pale horns sweeping back and out.
  const hnb = new Batch();
  for (const s of [-1, 1]) {
    const horn = new THREE.TorusGeometry(0.26, 0.055, 8, 14, Math.PI * 1.2);
    horn.rotateY(s * 0.5); horn.rotateZ(-0.5);
    horn.translate(0.05, 0.26, s * 0.2); hnb.add(horn);
  }
  hg.add(new THREE.Mesh(kit.track(hnb.build()), kit.std('#cfc0a0', 0.6)));
  hg.position.set(0.95, 1.15, 0);

  const tailGeo = kit.track(new THREE.CylinderGeometry(0.035, 0.02, 0.9, 6));
  tailGeo.translate(0, -0.45, 0);
  const tail = new THREE.Mesh(tailGeo, kit.std('#5a524a', 0.9));
  tail.position.set(-0.92, 1.25, 0);
  const tuft = new THREE.Mesh(kit.track(new THREE.SphereGeometry(0.07, 8, 6)), kit.std('#3a342c', 1));
  tuft.position.y = -0.9;
  tail.add(tuft);
  return { body, head: hg, tail };
}

export function buildCreatures(kit: Kit, height: Height): void {
  const rnd = mulberry32(777);
  const hide = kit.std('#877b6d', 0.7);
  const hideDark = kit.std('#776b5e', 0.75);

  const buffalo = (x: number, z: number, ry: number, seed: number, s: number, mat: THREE.Material) => {
    const parts = buffaloBody(kit, mat);
    const g = new THREE.Group();
    g.add(shadowed(parts.body), shadowed(parts.head), parts.tail);
    parts.tail.castShadow = true;
    const gy = height(x, z);
    g.position.set(x, gy, z);
    g.rotation.y = ry;
    g.scale.setScalar(s);
    kit.add(g);
    kit.onUpdate((t) => {
      parts.head.rotation.z = -0.3 - (Math.sin(t * 0.45 + seed) * 0.5 + 0.5) * 0.35;
      parts.head.rotation.y = Math.sin(t * 0.3 + seed * 2) * 0.22;
      parts.tail.rotation.x = Math.sin(t * 2.2 + seed * 3.1) * 0.55;
      parts.tail.rotation.z = 0.25 + Math.sin(t * 1.3 + seed) * 0.15;
    });
    kit.block(x, z, 1.5 * s);
  };
  buffalo(36.2, -22.2, 2.4, 1, 1, hide);
  buffalo(38.0, -20.6, -0.7, 2, 0.95, hideDark);
  buffalo(37.1, -21.0, 1.2, 3, 0.55, hide); // calf

  // Egrets: white waders that stroll and stab at the ground.
  const white = kit.std('#f6f2e8', 0.7);
  const beakM = kit.std('#e8a13c', 0.7);
  const legM = kit.std('#3a3a3a', 0.8);
  const egretSpots: [number, number][] = [[-4, -27.5], [2, -29], [35.5, -23.5], [-22, 24.5], [8, -24], [30.5, -18.5]];
  egretSpots.forEach(([x, z], i) => {
    const g = new THREE.Group();
    const eb = new Batch();
    const bd = new THREE.SphereGeometry(0.16, 12, 10);
    bd.scale(1.5, 1, 1); bd.translate(0, 0.44, 0); eb.add(bd);
    const neck = new THREE.CylinderGeometry(0.035, 0.05, 0.42, 6);
    neck.rotateZ(-0.3); neck.translate(0.24, 0.72, 0); eb.add(neck);
    const headB = new THREE.SphereGeometry(0.07, 8, 6);
    headB.translate(0.32, 0.92, 0); eb.add(headB);
    const eg = new THREE.Mesh(kit.track(eb.build()), white);
    const bk = new THREE.Mesh(kit.track(new THREE.ConeGeometry(0.032, 0.2, 6)), beakM);
    bk.rotation.z = -Math.PI / 2 - 0.3;
    const legB = new Batch();
    for (const s of [-1, 1]) {
      const lg = new THREE.CylinderGeometry(0.014, 0.014, 0.46, 5);
      lg.translate(0, 0.23, s * 0.07);
      legB.add(lg);
    }
    const legsMesh = new THREE.Mesh(kit.track(legB.build()), legM);
    g.add(shadowed(eg), bk, legsMesh);
    bk.position.set(0.42, 0.9, 0);
    const y0 = height(x, z);
    const seed = i * 1.7 + 1;
    const dir = rnd() * Math.PI * 2;
    g.position.set(x, y0, z);
    kit.add(g);
    kit.onUpdate((t) => {
      // Slow stroll in a small loop, pause to peck.
      const px = x + Math.cos(t * 0.07 + seed) * 2.2;
      const pz = z + Math.sin(t * 0.09 + seed * 2) * 1.8;
      g.position.set(px, height(px, pz), pz);
      const peck = Math.max(0, Math.sin(t * 0.9 + seed * 3));
      eg.rotation.x = peck * peck * 0.5;
      legsMesh.rotation.x = -peck * peck * 0.5;
      g.rotation.y = dir + Math.sin(t * 0.2 + seed) * 0.9;
      g.position.y += Math.abs(Math.sin(t * 4 + seed)) * 0.015;
    });
  });

  // Patang kites: bright diamonds tugging on long strings over the fields.
  {
    const kiteCols = ['#f2a33a', '#c8443a', '#23395d', '#e07b1f'];
    const kites: { mesh: THREE.Mesh; anchor: THREE.Vector3; seed: number }[] = [];
    kiteCols.forEach((col, i) => {
      const s = new THREE.Shape();
      s.moveTo(0, 0.75); s.lineTo(0.5, 0); s.lineTo(0, -0.6); s.lineTo(-0.5, 0); s.closePath();
      const kg = kit.track(new THREE.ShapeGeometry(s));
      const km = new THREE.Mesh(kg, kit.track(new THREE.MeshStandardMaterial({
        color: col, side: THREE.DoubleSide, roughness: 0.7,
        emissive: col, emissiveIntensity: 0.25,
      })));
      const sc = 0.9 + (i % 3) * 0.25;
      km.scale.setScalar(sc);
      kit.add(km);
      const a = (i / kiteCols.length) * Math.PI * 2 + 0.7;
      kites.push({ mesh: km, anchor: new THREE.Vector3(Math.cos(a) * 14, 0, Math.sin(a) * 14), seed: i * 2.3 + 1 });
    });
    // One shared line strip for all four strings.
    const lg = kit.track(new THREE.BufferGeometry());
    lg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(kites.length * 6), 3));
    const strings = new THREE.LineSegments(lg, kit.track(new THREE.LineBasicMaterial({ color: '#cfc8b0', transparent: true, opacity: 0.15 })));
    strings.frustumCulled = false;
    kit.add(strings);
    kit.onUpdate((t) => {
      const arr = lg.attributes.position as THREE.BufferAttribute;
      kites.forEach((k, i) => {
        const px = k.anchor.x + Math.sin(t * 0.5 + k.seed) * 4;
        const pz = k.anchor.z + Math.cos(t * 0.35 + k.seed * 1.7) * 4;
        const py = 18 + (k.seed % 3) * 3 + Math.sin(t * 0.8 + k.seed * 2) * 1.6;
        k.mesh.position.set(px, py, pz);
        k.mesh.rotation.set(Math.sin(t * 0.9 + k.seed) * 0.3, t * 0.2 + k.seed, Math.sin(t * 1.1 + k.seed) * 0.35);
        arr.setXYZ(i * 2, k.anchor.x, height(k.anchor.x, k.anchor.z), k.anchor.z);
        arr.setXYZ(i * 2 + 1, px, py, pz);
      });
      arr.needsUpdate = true;
    });
  }

  // Swallows: dark fork-tailed darts circling over the crops.
  {
    const sg = new THREE.BufferGeometry();
    const v = new Float32Array([
      0, 0, 0.22, -0.42, 0.02, -0.1, -0.1, 0, -0.14, // left wing
      0, 0, 0.22, 0.1, 0, -0.14, 0.42, 0.02, -0.1, // right wing
      0, 0, 0.2, -0.05, 0, -0.3, 0.05, 0, -0.3, // tail fork
    ]);
    sg.setAttribute('position', new THREE.BufferAttribute(v, 3));
    sg.computeVertexNormals();
    const sm = kit.track(new THREE.MeshBasicMaterial({ color: '#232b38', side: THREE.DoubleSide }));
    const N = 8;
    const inst = new THREE.InstancedMesh(kit.track(sg), sm, N);
    inst.frustumCulled = false;
    kit.add(inst);
    const M = new THREE.Matrix4();
    const Q = new THREE.Quaternion();
    const E = new THREE.Euler();
    kit.onUpdate((t) => {
      for (let i = 0; i < N; i++) {
        const ph = (i / N) * Math.PI * 2;
        const r = 24 + (i % 3) * 7;
        const px = Math.cos(t * 0.22 + ph) * r;
        const pz = Math.sin(t * 0.26 + ph * 1.3) * r * 0.8 - 4;
        const py = 13 + Math.sin(t * 0.8 + ph * 3) * 2.5 + (i % 4);
        E.set(0, -t * 0.22 - ph + Math.PI / 2, Math.sin(t * 3 + ph) * 0.3, 'YXZ');
        Q.setFromEuler(E);
        M.compose(new THREE.Vector3(px, py, pz), Q, new THREE.Vector3(0.55, 0.55, 0.55));
        inst.setMatrixAt(i, M);
      }
      inst.instanceMatrix.needsUpdate = true;
    });
  }
}
