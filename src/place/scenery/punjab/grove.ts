import * as THREE from 'three';
import { mulberry32 } from '../../../noise.ts';
import type { Kit } from '../common.ts';
import { shadowed, weaveTex } from '../common.ts';
import type { KitScope } from '../kit/scope.ts';
import { tree } from '../kit/trees.ts';
import { backdrop } from '../kit/backdrop.ts';
import { Batch } from './merge.ts';
import { mat4 } from './layout.ts';
import type { Height } from './fields.ts';

// Hero peepal + chabutra, charpais, hand pump, orchard, eucalyptus row,
// north rest nook, far tree line, and the white gurdwara with langar kitchen.
// All foliage comes from kit tree(): no blob cards here.

export function buildGrove(kit: Kit, scope: KitScope, height: Height): void {
  const rnd = mulberry32(9001);

  // ---- Hero peepal at (-29,-8): kit tree at scale 1.8 over the chabutra.
  // Trunk and limbs stay visible; the canopy starts ~3.5 m up.
  {
    const tx = -29, tz = -8, gy = height(tx, tz);
    tree(scope, 'peepal', [{ x: tx, z: tz, y: gy, s: 1.8 }]);

    // Round brick chabutra with whitewashed rim.
    const brick = kit.std('#9c4a34', 0.9);
    const plat = new THREE.Mesh(kit.track(new THREE.CylinderGeometry(2.5, 2.6, 0.55, 20)), brick);
    plat.position.set(tx, gy + 0.27, tz);
    plat.receiveShadow = true; plat.castShadow = true; kit.add(plat);
    const rimB = new Batch();
    const rim = new THREE.TorusGeometry(2.5, 0.15, 8, 24);
    rim.rotateX(Math.PI / 2); rim.translate(tx, gy + 0.6, tz); rimB.add(rim);
    kit.add(new THREE.Mesh(kit.track(rimB.build()), kit.std('#efe8d4', 0.8)));
    kit.block(tx, tz, 2.9);
  }

  // ---- Two charpais + hand pump on the peepal clearing.
  const cot = (x: number, z: number, ry: number): void => {
    const woodB = new Batch();
    const weaveB = new Batch();
    const y = height(x, z);
    const base = mat4(x, y, z, ry);
    const slab = new THREE.BoxGeometry(1.9, 0.1, 0.95);
    slab.translate(0, 0.5, 0); slab.applyMatrix4(base); weaveB.add(slab);
    for (const [ox, oz] of [[-0.85, -0.4], [0.85, -0.4], [-0.85, 0.4], [0.85, 0.4]] as const) {
      const leg = new THREE.BoxGeometry(0.1, 0.5, 0.1);
      leg.translate(ox, 0.25, oz); leg.applyMatrix4(base); woodB.add(leg);
    }
    kit.add(shadowed(new THREE.Mesh(kit.track(woodB.build()), kit.std('#7a5228', 0.8))));
    const weaveMat = kit.track(new THREE.MeshStandardMaterial({ map: kit.track(weaveTex()), roughness: 0.9 }));
    kit.add(shadowed(new THREE.Mesh(kit.track(weaveB.build()), weaveMat)));
    kit.block(x, z, 1.25);
  };
  cot(-25.5, -11.5, 0.5);
  cot(-24, -9.5, -0.25);
  {
    const hx = -26.5, hz = -4.5, hy = height(hx, hz);
    const iron = new Batch();
    const body = new THREE.CylinderGeometry(0.11, 0.13, 1.1, 10);
    body.translate(hx, hy + 0.55, hz); iron.add(body);
    const spout = new THREE.CylinderGeometry(0.06, 0.06, 0.7, 8);
    spout.rotateZ(Math.PI / 2 - 0.15); spout.translate(hx + 0.32, hy + 0.95, hz); iron.add(spout);
    const handle = new THREE.CylinderGeometry(0.04, 0.04, 0.7, 6);
    handle.rotateZ(0.9); handle.translate(hx - 0.45, hy + 1.25, hz); iron.add(handle);
    const trough = new THREE.BoxGeometry(0.9, 0.3, 0.5);
    trough.translate(hx + 0.55, hy + 0.15, hz); iron.add(trough);
    const pump = new THREE.Mesh(kit.track(iron.build()), kit.std('#5a6a7c', 0.5, { metalness: 0.4 }));
    kit.add(shadowed(pump));
    kit.block(hx, hz, 0.8);
  }

  // ---- Mango orchard + slender see-through eucalyptus row.
  // Near and far (50-58 m) mangoes share one tree() call: one leaf draw.
  const farMango: [number, number, number][] = [
    [52, 6, 1.2], [-51, 18, 1.1], [28, -50, 1.25], [-48, -30, 1.15],
  ];
  {
    const mangoAt: [number, number][] = [
      [19, -15], [17, -19], [21, -22], [20, -25.5],
      [4, 30], [10.5, 27.5], // north rest nook shade
    ];
    const near = mangoAt.map(([x, z]) => ({ x, z, y: height(x, z), s: 0.9 + rnd() * 0.3 }));
    const far = farMango.map(([x, z, s]) => ({ x, z, y: height(x, z), s }));
    tree(scope, 'mango', near.concat(far));
    for (const [x, z] of mangoAt) kit.block(x, z, 0.7);
    const euca: [number, number][] = [];
    euca.push([18, 16], [14, 24], [17, 32], [22, 38]);
    tree(scope, 'eucalyptus', euca.map(([x, z]) => ({ x, z, y: height(x, z), s: 0.9 + rnd() * 0.25 })));
    for (const [x, z] of euca) kit.block(x, z, 0.5);
  }

  // ---- North rest nook: a charpai under the nook mangoes, a subject for +z views.
  cot(7, 31.5, 2.6);

  // ---- Far tree line: kit backdrop 'plain' with a tree line.
  // (The far kit trees at 50-58 m ride in the mango tree() call above.)
  backdrop(scope, {
    kind: 'plain', seed: 11,
    colors: ['#7fa065', '#a4bd7f', '#c6cfa0'],
    treeLine: true,
  });

  // ---- Distant white gurdwara + langar kitchen annex.
  {
    const gx = 48, gz = 4, gy = height(gx, gz);
    const white = new Batch(); // bright whitewash
    const hall = new THREE.BoxGeometry(8, 4, 6);
    hall.translate(gx, gy + 2, gz); white.add(hall);
    const par = new THREE.BoxGeometry(8.4, 0.7, 6.4);
    par.translate(gx, gy + 4.3, gz); white.add(par);
    for (const [ox, oz] of [[-3.6, -2.6], [3.6, -2.6], [-3.6, 2.6], [3.6, 2.6]] as const) {
      const k = new THREE.BoxGeometry(0.9, 1.6, 0.9);
      k.translate(gx + ox, gy + 5.2, gz + oz); white.add(k);
    }
    const annex = new THREE.BoxGeometry(5.5, 2.8, 4.5);
    annex.translate(gx - 6.2, gy + 1.4, gz + 3.4); white.add(annex);
    const gate = new THREE.BoxGeometry(1.6, 2.6, 0.6);
    gate.translate(gx - 4.05, gy + 1.3, gz); white.add(gate);
    kit.add(shadowed(new THREE.Mesh(kit.track(white.build()), kit.std('#f8f3e6', 0.85))));

    // Framed windows: white architrave, recessed blue pane, sill, arch cap.
    // All face -x toward the arena.
    const frames = new Batch();
    const panes = new Batch();
    const win = (x: number, y: number, z: number, w: number, h: number): void => {
      frames.add(new THREE.BoxGeometry(0.1, h + 0.34, w + 0.34), mat4(x, y, z));
      panes.add(new THREE.BoxGeometry(0.14, h, w), mat4(x - 0.015, y, z));
      frames.add(new THREE.BoxGeometry(0.26, 0.12, w + 0.5), mat4(x - 0.04, y - h / 2 - 0.22, z));
      const arch = new THREE.TorusGeometry(w / 2 + 0.08, 0.09, 8, 12, Math.PI);
      arch.rotateY(Math.PI / 2);
      arch.translate(x, y + h / 2 + 0.06, z);
      frames.add(arch);
    };
    // Hall west face + annex front.
    win(gx - 4.02, gy + 2.3, gz - 1.6, 1.1, 1.2);
    win(gx - 4.02, gy + 2.3, gz + 1.6, 1.1, 1.2);
    const ax = gx - 6.2, az = gz + 3.4;
    win(ax - 2.78, gy + 1.9, az - 1.2, 0.9, 1.0);
    win(ax - 2.78, gy + 1.9, az + 1.2, 0.9, 1.0);
    // Blue door with white surround + arch.
    frames.add(new THREE.BoxGeometry(0.1, 2.5, 1.7), mat4(ax - 2.78, gy + 1.15, az));
    panes.add(new THREE.BoxGeometry(0.14, 2.15, 1.25), mat4(ax - 2.8, gy + 1.05, az));
    const darch = new THREE.TorusGeometry(0.72, 0.1, 8, 12, Math.PI);
    darch.rotateY(Math.PI / 2);
    darch.translate(ax - 2.78, gy + 2.3, az);
    frames.add(darch);
    kit.add(shadowed(new THREE.Mesh(kit.track(frames.build()), kit.std('#f8f3e6', 0.8))));
    kit.add(new THREE.Mesh(kit.track(panes.build()), kit.std('#274e86', 0.5)));

    // Red base trim to break the white mass.
    const trimB = new Batch();
    trimB.add(new THREE.BoxGeometry(8.3, 0.5, 6.3), mat4(gx, gy + 0.25, gz));
    trimB.add(new THREE.BoxGeometry(5.8, 0.5, 4.8), mat4(gx - 6.2, gy + 0.25, gz + 3.4));
    kit.add(new THREE.Mesh(kit.track(trimB.build()), kit.std('#b03a2e', 0.85)));

    const gold = new Batch();
    const dome = new THREE.SphereGeometry(2.4, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2);
    dome.translate(gx, gy + 4.6, gz); gold.add(dome);
    for (const [ox, oz] of [[-3.6, -2.6], [3.6, -2.6], [-3.6, 2.6], [3.6, 2.6]] as const) {
      const d2 = new THREE.SphereGeometry(0.65, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2);
      d2.translate(gx + ox, gy + 6.0, gz + oz); gold.add(d2);
    }
    const fin = new THREE.CylinderGeometry(0.06, 0.06, 1.2, 6);
    fin.translate(gx, gy + 7.4, gz); gold.add(fin);
    kit.add(shadowed(new THREE.Mesh(kit.track(gold.build()),
      kit.std('#e2a63e', 0.32, { metalness: 0.25, emissive: '#5a3a08', emissiveIntensity: 0.35 }))));

    // Nishan Sahib: tall pole with saffron flag.
    const pole = new THREE.Mesh(kit.track(new THREE.CylinderGeometry(0.07, 0.09, 9, 8)), kit.std('#8a6a3a', 0.7));
    pole.position.set(gx - 5.5, gy + 4.5, gz - 4.5);
    pole.castShadow = true; kit.add(pole);
    const flagMat = kit.track(new THREE.MeshStandardMaterial({ color: '#e07b1f', side: THREE.DoubleSide, roughness: 0.85 }));
    const flag = new THREE.Mesh(kit.track(new THREE.PlaneGeometry(1.7, 1.1, 6, 1)), flagMat);
    flag.position.set(gx - 4.6, gy + 8.2, gz - 4.5);
    kit.add(flag);
    kit.onUpdate((t) => {
      const p = flag.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < p.count; i++) {
        const fx = p.getX(i);
        p.setZ(i, Math.sin(t * 5 + fx * 3) * 0.12 * (fx + 0.85));
      }
      p.needsUpdate = true;
    });

    // Langar deg pots on stands beside the annex.
    const darkB = new Batch();
    for (const [ox, oz] of [[-7.5, 1.5], [-6.2, 1.2]] as const) {
      const pot = new THREE.SphereGeometry(0.55, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.62);
      pot.translate(gx + ox, gy + 0.75, gz + oz); darkB.add(pot);
      const stand = new THREE.CylinderGeometry(0.4, 0.45, 0.4, 10);
      stand.translate(gx + ox, gy + 0.2, gz + oz); darkB.add(stand);
    }
    kit.add(shadowed(new THREE.Mesh(kit.track(darkB.build()), kit.std('#3a3a3a', 0.7))));
    kit.block(gx, gz, 7);
  }
}
