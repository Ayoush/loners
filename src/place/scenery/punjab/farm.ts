import * as THREE from 'three';
import { mulberry32 } from '../../../noise.ts';
import type { Kit } from '../common.ts';
import { shadowed, thatchTex } from '../common.ts';
import { Batch } from './merge.ts';
import { mat4 } from './layout.ts';
import type { Height } from './fields.ts';

// Farm courtyard: whitewashed house with arched verandah, blue door,
// parapet, roof stairs, chilli strings, tandoor, cattle shed, hay kups,
// truck-art water tank, slate corner, tractor with trolley.

function archPanel(w: number, h: number, t: number, arches: number): THREE.BufferGeometry {
  // Wall panel with arched openings: shape with holes, extruded.
  const wall = new THREE.Shape();
  wall.moveTo(-w / 2, 0); wall.lineTo(w / 2, 0); wall.lineTo(w / 2, h); wall.lineTo(-w / 2, h); wall.closePath();
  const aw = w / arches;
  for (let i = 0; i < arches; i++) {
    const cx = -w / 2 + aw * (i + 0.5);
    const r = aw * 0.32;
    const spring = h * 0.42;
    const hole = new THREE.Path();
    hole.moveTo(cx - r, 0); hole.lineTo(cx - r, spring);
    hole.absarc(cx, spring, r, Math.PI, 0, true);
    hole.lineTo(cx + r, 0); hole.closePath();
    wall.holes.push(hole);
  }
  const g = new THREE.ExtrudeGeometry(wall, { depth: t, bevelEnabled: false });
  g.translate(0, 0, -t / 2);
  return g;
}

export function buildFarm(kit: Kit, height: Height): void {
  const rnd = mulberry32(5150);
  const fx = 30, fz = -16, fy = height(fx, fz);
  const face = Math.atan2(-fx, -fz); // courtyard opens toward the arena
  const F = (lx: number, y: number, lz: number) => {
    const c = Math.cos(face), s = Math.sin(face);
    return new THREE.Vector3(fx + lx * c + lz * s, y, fz - lx * s + lz * c);
  };

  const wash = new Batch(); // whitewash
  const trim = new Batch(); // blue painted wood
  const red = new Batch(); // parapet + accents
  const darkW = new Batch(); // dark wood beams

  // Main house 7 x 3.4 x 5.
  const p0 = F(0, fy, 0);
  wash.add(new THREE.BoxGeometry(7, 3.4, 5), mat4(p0.x, p0.y + 1.7, p0.z, face));
  // Verandah: arched front panel + roof slab on pillars.
  const vp = F(0, fy, 3.6);
  const arch = archPanel(7, 2.6, 0.3, 3);
  arch.applyMatrix4(new THREE.Matrix4().compose(vp.clone().add(new THREE.Vector3(0, 0, 0)),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(0, face, 0)), new THREE.Vector3(1, 1, 1)));
  wash.add(arch);
  const vr = F(0, fy + 2.75, 2.9);
  wash.add(new THREE.BoxGeometry(7.4, 0.22, 2.2), mat4(vr.x, vr.y, vr.z, face));
  for (const px of [-3.2, 0, 3.2]) {
    const pp = F(px, fy, 4.4);
    trim.add(new THREE.CylinderGeometry(0.11, 0.13, 2.7, 8),
      mat4(pp.x, pp.y + 1.35, pp.z));
  }
  // Roof slab + red parapet.
  const rp = F(0, fy + 3.5, 0);
  wash.add(new THREE.BoxGeometry(7.2, 0.18, 5.2), mat4(rp.x, rp.y, rp.z, face));
  const rimY = fy + 3.85;
  const mkRim = (w: number, d: number, lx: number, lz: number) => {
    const q = F(lx, rimY, lz);
    red.add(new THREE.BoxGeometry(w, 0.55, d), mat4(q.x, q.y, q.z, face));
  };
  mkRim(7.4, 0.25, 0, 2.6); mkRim(7.4, 0.25, 0, -2.6);
  mkRim(0.25, 5.4, 3.6, 0); mkRim(0.25, 5.4, -3.6, 0);
  // Stairs to the roof along the east wall.
  for (let i = 0; i < 6; i++) {
    const sp = F(4.3, fy + 0.3 + i * 0.55, -2.2 + i * 0.75);
    wash.add(new THREE.BoxGeometry(1.1, 0.28, 0.8), mat4(sp.x, sp.y, sp.z, face));
  }
  // Blue door + windows on the verandah back wall.
  const dp = F(-1.6, fy + 1.05, 2.55);
  trim.add(new THREE.BoxGeometry(1.2, 2.1, 0.14), mat4(dp.x, dp.y, dp.z, face));
  // White frames + arch caps + sills so openings read with depth.
  const frames = new Batch();
  const framed = (lx: number, y: number, w: number, h: number): void => {
    const back = F(lx, y, 2.52);
    frames.add(new THREE.BoxGeometry(w + 0.26, h + 0.26, 0.1), mat4(back.x, back.y, back.z, face));
    const arch = new THREE.TorusGeometry(w / 2 + 0.1, 0.1, 8, 12, Math.PI);
    arch.rotateY(face);
    const top = F(lx, y + h / 2 + 0.04, 2.55);
    arch.translate(top.x, top.y, top.z);
    frames.add(arch);
    const sill = F(lx, y - h / 2 - 0.16, 2.62);
    wash.add(new THREE.BoxGeometry(w + 0.3, 0.12, 0.24), mat4(sill.x, sill.y, sill.z, face));
  };
  framed(-1.6, fy + 1.05, 1.2, 2.1);
  for (const wx of [0.4, 1.8]) {
    const wp = F(wx, fy + 1.8, 2.55);
    trim.add(new THREE.BoxGeometry(0.95, 0.95, 0.14), mat4(wp.x, wp.y, wp.z, face));
    framed(wx, fy + 1.8, 0.95, 0.95);
  }
  // Courtyard side walls with an opening toward the arena, red coping on top.
  for (const [lx, lz, w] of [[-4.4, 5.6, 2.4], [4.4, 5.6, 2.4], [-5.4, 2.4, 0.35]] as const) {
    const q = F(lx, fy + 0.55, lz);
    wash.add(new THREE.BoxGeometry(w, 1.1, 0.35), mat4(q.x, q.y, q.z, face));
    const c2 = F(lx, fy + 1.16, lz);
    red.add(new THREE.BoxGeometry(w + 0.1, 0.14, 0.45), mat4(c2.x, c2.y, c2.z, face));
  }
  // Roof beams.
  for (let i = -3; i <= 3; i++) {
    const bp = F(i, fy + 3.3, 2.9);
    darkW.add(new THREE.BoxGeometry(0.14, 0.14, 2.2), mat4(bp.x, bp.y, bp.z, face));
  }

  kit.add(shadowed(new THREE.Mesh(kit.track(wash.build()), kit.std('#f6f0e0', 0.85))));
  kit.add(shadowed(new THREE.Mesh(kit.track(trim.build()), kit.std('#274e86', 0.55))));
  kit.add(shadowed(new THREE.Mesh(kit.track(frames.build()), kit.std('#f8f3e6', 0.8))));
  kit.add(shadowed(new THREE.Mesh(kit.track(red.build()), kit.std('#b03a2e', 0.85))));
  kit.add(shadowed(new THREE.Mesh(kit.track(darkW.build()), kit.std('#5a3a1c', 0.8))));
  kit.block(fx, fz, 4.6);

  // Drying red chillies: strings under the verandah roof.
  {
    const cmats: THREE.Matrix4[] = [];
    for (let s = 0; s < 7; s++) {
      const sp = F(-2.8 + s * 0.55, fy + 2.6, 3.9);
      for (let k = 0; k < 6; k++) {
        cmats.push(mat4(sp.x, sp.y - k * 0.13, sp.z, rnd() * 0.6,
          0.8 + rnd() * 0.4, 0.8 + rnd() * 0.4));
      }
    }
    const cg = kit.track(new THREE.ConeGeometry(0.045, 0.22, 6));
    cg.rotateX(Math.PI); // hang tip-down
    const ch = kit.instanced(cg, kit.std('#c22e1f', 0.6), cmats);
    ch.castShadow = false;
  }

  // Clay tandoor: domed oven with a dark mouth.
  {
    const tp = F(-4.6, fy, 1.2);
    const clay = new Batch();
    const domeT = new THREE.CylinderGeometry(0.55, 0.7, 0.9, 12);
    domeT.translate(tp.x, tp.y + 0.45, tp.z); clay.add(domeT);
    kit.add(shadowed(new THREE.Mesh(kit.track(clay.build()), kit.std('#a06844', 0.9))));
    const mouth = new THREE.Mesh(kit.track(new THREE.CircleGeometry(0.3, 12)), kit.std('#1f140c', 0.95));
    const mp = F(-4.6, fy + 0.62, 1.2);
    mouth.position.copy(mp);
    mouth.rotation.y = face + Math.PI / 2;
    mouth.translateZ(0.62);
    kit.add(mouth);
    kit.block(tp.x, tp.z, 0.9);
  }

  // Cattle shed: thatch roof on posts, open sides, manger.
  {
    const sx = 36.5, sz = -21, sy = height(sx, sz);
    const sry = 0.5;
    const posts = new Batch();
    for (const [ox, oz] of [[-2.4, -1.4], [2.4, -1.4], [-2.4, 1.4], [2.4, 1.4], [0, -1.4], [0, 1.4]] as const) {
      posts.add(new THREE.CylinderGeometry(0.1, 0.12, 2.4, 7),
        mat4(sx + ox, sy + 1.2, sz + oz, sry));
    }
    kit.add(shadowed(new THREE.Mesh(kit.track(posts.build()), kit.std('#6b4423', 0.8))));
    const roof = new THREE.Mesh(kit.track(new THREE.ConeGeometry(4.2, 1.5, 4)),
      kit.track(new THREE.MeshStandardMaterial({ map: kit.track(thatchTex()), roughness: 0.95 })));
    roof.position.set(sx, sy + 3.0, sz); roof.rotation.y = Math.PI / 4 + sry;
    roof.scale.set(1, 1, 0.72);
    roof.castShadow = true; roof.receiveShadow = true;
    kit.add(roof);
    const man = new Batch();
    man.add(new THREE.BoxGeometry(2.6, 0.45, 0.5), mat4(sx, sy + 0.22, sz + 0.9, sry));
    kit.add(shadowed(new THREE.Mesh(kit.track(man.build()), kit.std('#7a5228', 0.85))));
    kit.block(sx, sz, 2.6);
  }

  // Hay kups: woven domes with thatch caps (no loose stacks).
  {
    const kupTex = kit.track(new THREE.CanvasTexture((() => {
      const c = document.createElement('canvas');
      c.width = c.height = 128;
      const g = c.getContext('2d')!;
      g.fillStyle = '#c99b4e'; g.fillRect(0, 0, 128, 128);
      const r2 = mulberry32(9);
      for (let i = 0; i < 500; i++) {
        g.strokeStyle = r2() < 0.5 ? 'rgba(120,80,30,0.6)' : 'rgba(240,205,140,0.6)';
        g.lineWidth = 1;
        const x = r2() * 128, y = r2() * 128;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x + 2, y + 8 + r2() * 8); g.stroke();
      }
      return c;
    })()));
    kupTex.wrapS = kupTex.wrapT = THREE.RepeatWrapping;
    kupTex.colorSpace = THREE.SRGBColorSpace;
    const kupMat = kit.track(new THREE.MeshStandardMaterial({ map: kupTex, roughness: 0.95 }));
    const kups: THREE.Matrix4[] = [];
    for (const [kx, kz, ks] of [[26, -22, 1.15], [28.6, -23.2, 0.95], [24.2, -20.2, 0.8]] as const) {
      kups.push(mat4(kx, height(kx, kz), kz, rnd() * Math.PI, ks));
      kit.block(kx, kz, 1.9 * ks);
    }
    const kg = kit.track(new THREE.SphereGeometry(1.7, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2));
    kg.translate(0, 0.1, 0);
    const ki = kit.instanced(kg, kupMat, kups);
    ki.castShadow = true;
    const caps = new Batch();
    for (const [kx, kz, ks] of [[26, -22, 1.15], [28.6, -23.2, 0.95], [24.2, -20.2, 0.8]] as const) {
      const capG = new THREE.ConeGeometry(1.85 * ks, 0.7 * ks, 12);
      capG.translate(kx, height(kx, kz) + (1.7 * ks + 0.1) * 1.0 + 0.2 * ks, kz);
      caps.add(capG);
    }
    kit.add(shadowed(new THREE.Mesh(kit.track(caps.build()),
      kit.track(new THREE.MeshStandardMaterial({ map: kit.track(thatchTex()), roughness: 0.95 })))));
  }

  // Truck-art water tank: striped, flowered drum on brick piers.
  {
    const tc = document.createElement('canvas');
    tc.width = 256; tc.height = 128;
    const tg = tc.getContext('2d')!;
    tg.fillStyle = '#1f6f78'; tg.fillRect(0, 0, 256, 128);
    tg.fillStyle = '#e8a13c'; tg.fillRect(0, 8, 256, 14); tg.fillRect(0, 106, 256, 14);
    tg.fillStyle = '#c8443a';
    for (let x = 0; x < 256; x += 32) { tg.fillRect(x, 30, 16, 68); }
    tg.fillStyle = '#fbf4e4';
    const r3 = mulberry32(3);
    for (let i = 0; i < 12; i++) {
      const x = 8 + r3() * 240, y = 36 + r3() * 56;
      for (let p = 0; p < 6; p++) {
        const a = (p / 6) * Math.PI * 2;
        tg.beginPath(); tg.arc(x + Math.cos(a) * 6, y + Math.sin(a) * 6, 3.4, 0, Math.PI * 2); tg.fill();
      }
      tg.fillStyle = '#f2a13a';
      tg.beginPath(); tg.arc(x, y, 3, 0, Math.PI * 2); tg.fill();
      tg.fillStyle = '#fbf4e4';
    }
    const tankTex = kit.track(new THREE.CanvasTexture(tc));
    tankTex.colorSpace = THREE.SRGBColorSpace;
    const tx = 33.5, tz = -13, ty = height(tx, tz);
    const piers = new Batch();
    for (const ox of [-0.8, 0.8]) {
      piers.add(new THREE.BoxGeometry(0.5, 1.1, 1.6), mat4(tx + ox, ty + 0.55, tz));
    }
    kit.add(shadowed(new THREE.Mesh(kit.track(piers.build()), kit.std('#9c4a34', 0.9))));
    const drum = new THREE.Mesh(kit.track(new THREE.CylinderGeometry(1.05, 1.05, 2.6, 16)),
      kit.track(new THREE.MeshStandardMaterial({ map: tankTex, roughness: 0.6 })));
    drum.rotation.z = Math.PI / 2;
    drum.position.set(tx, ty + 1.75, tz);
    drum.castShadow = true;
    kit.add(drum);
    kit.block(tx, tz, 1.7);
  }

  // Slate corner (story 2: zero, written down): bench + chalk number board.
  {
    const sx = 24.5, sz = -13, sy = height(sx, sz);
    const wb = new Batch();
    wb.add(new THREE.BoxGeometry(1.6, 0.12, 0.45), mat4(sx, sy + 0.45, sz + 0.9, 0.4));
    for (const ox of [-0.65, 0.65]) {
      wb.add(new THREE.BoxGeometry(0.12, 0.45, 0.4), mat4(sx + ox, sy + 0.22, sz + 0.9, 0.4));
    }
    for (const ox of [-0.5, 0.5]) {
      wb.add(new THREE.CylinderGeometry(0.06, 0.07, 1.5, 7), mat4(sx + ox, sy + 0.75, sz, 0.4));
    }
    kit.add(shadowed(new THREE.Mesh(kit.track(wb.build()), kit.std('#6b4423', 0.75))));
    const sc = document.createElement('canvas');
    sc.width = 256; sc.height = 128;
    const sg = sc.getContext('2d')!;
    sg.fillStyle = '#2e3436'; sg.fillRect(0, 0, 256, 128);
    sg.strokeStyle = '#8a6a3a'; sg.lineWidth = 10; sg.strokeRect(5, 5, 246, 118);
    sg.fillStyle = '#f0ead8'; sg.textAlign = 'center'; sg.textBaseline = 'middle';
    sg.font = '600 64px serif';
    sg.fillText('० १ २ ३', 128, 66);
    const slate = new THREE.Mesh(kit.track(new THREE.BoxGeometry(1.3, 0.7, 0.06)),
      kit.track(new THREE.MeshStandardMaterial({ map: kit.track(new THREE.CanvasTexture(sc)), roughness: 0.85 })));
    // CanvasTexture colorSpace: set after creation via material map? keep simple.
    (slate.material as THREE.MeshStandardMaterial).map!.colorSpace = THREE.SRGBColorSpace;
    slate.position.set(sx, sy + 1.35, sz);
    slate.rotation.y = 0.4;
    slate.castShadow = true;
    kit.add(slate);
    kit.block(sx, sz, 1.0);
  }

  // Tractor with trolley: bonnet, cab frame, exhaust, big rear wheels.
  {
    const tx = 31, tz = -19.5, ty = height(tx, tz);
    const blue = new Batch();
    blue.add(new THREE.BoxGeometry(2.0, 0.65, 1.05), mat4(0, 0.95, 0));
    blue.add(new THREE.BoxGeometry(1.0, 0.6, 0.9), mat4(0.85, 1.5, 0));
    blue.add(new THREE.BoxGeometry(0.9, 0.55, 1.0), mat4(-0.75, 1.45, 0));
    for (const pz of [-0.5, 0.5]) {
      blue.add(new THREE.BoxGeometry(0.08, 1.1, 0.08), mat4(-1.15, 1.9, pz));
      blue.add(new THREE.BoxGeometry(0.08, 1.1, 0.08), mat4(-0.35, 1.9, pz));
    }
    blue.add(new THREE.BoxGeometry(0.95, 0.1, 1.05), mat4(-0.75, 2.45, 0));
    const blueMesh = new THREE.Mesh(kit.track(blue.build()), kit.std('#2a5fa8', 0.55));
    const darkB = new Batch();
    const wheel = (wx: number, r: number, w: number, zo: number) => {
      const t = new THREE.CylinderGeometry(r, r, w, 14);
      t.rotateX(Math.PI / 2); t.translate(wx, r, zo); darkB.add(t);
    };
    wheel(-0.7, 0.72, 0.42, 0.68); wheel(-0.7, 0.72, 0.42, -0.68);
    wheel(1.0, 0.45, 0.3, 0.6); wheel(1.0, 0.45, 0.3, -0.6);
    const hub = new Batch();
    const hubAt = (wx: number, r: number, w: number, zo: number) => {
      const hh = new THREE.CylinderGeometry(r * 0.45, r * 0.45, w + 0.04, 10);
      hh.rotateX(Math.PI / 2); hh.translate(wx, r, zo); hub.add(hh);
    };
    hubAt(-0.7, 0.72, 0.42, 0.68); hubAt(-0.7, 0.72, 0.42, -0.68);
    hubAt(1.0, 0.45, 0.3, 0.6); hubAt(1.0, 0.45, 0.3, -0.6);
    const pipe = new THREE.CylinderGeometry(0.07, 0.07, 1.2, 8);
    pipe.translate(0.95, 2.2, 0.25); darkB.add(pipe);
    const darkMesh = new THREE.Mesh(kit.track(darkB.build()), kit.std('#2b2b2b', 0.9));
    const hubMesh = new THREE.Mesh(kit.track(hub.build()), kit.std('#c8443a', 0.65));
    // Trolley: high-sided bed on two wheels, hitched behind.
    const bed = new Batch();
    bed.add(new THREE.BoxGeometry(2.4, 0.15, 1.4), mat4(0, 0.85, 0));
    bed.add(new THREE.BoxGeometry(2.4, 0.7, 0.12), mat4(0, 1.25, 0.64));
    bed.add(new THREE.BoxGeometry(2.4, 0.7, 0.12), mat4(0, 1.25, -0.64));
    bed.add(new THREE.BoxGeometry(0.12, 0.7, 1.4), mat4(1.14, 1.25, 0));
    const bedMesh = new THREE.Mesh(kit.track(bed.build()), kit.std('#3d7a57', 0.7));
    const tw = new Batch();
    for (const zo of [0.8, -0.8]) {
      const t = new THREE.CylinderGeometry(0.5, 0.5, 0.25, 12);
      t.rotateX(Math.PI / 2); t.translate(0, 0.5, zo); tw.add(t);
    }
    const twMesh = new THREE.Mesh(kit.track(tw.build()), kit.std('#2b2b2b', 0.9));
    const rig = new THREE.Group();
    rig.add(shadowed(blueMesh), shadowed(darkMesh), shadowed(hubMesh));
    const trailer = new THREE.Group();
    trailer.add(shadowed(bedMesh), shadowed(twMesh));
    trailer.position.set(-3.1, 0, 0.3);
    rig.add(trailer);
    rig.position.set(tx, ty, tz);
    rig.rotation.y = 0.7;
    kit.add(rig);
    kit.block(tx, tz, 2.2);
    kit.block(tx - 2.2, tz + 0.4, 1.6);
  }
}
