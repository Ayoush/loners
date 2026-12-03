import * as THREE from 'three';
import { mulberry32 } from '../../../noise.ts';
import type { Kit } from '../common.ts';
import { shadowed, stripeTex } from '../common.ts';
import { Batch } from './merge.ts';
import { CANAL, BRIDGE, mat4 } from './layout.ts';
import type { Height } from './fields.ts';

// Tubewell hut, pipe gushing particle water into a tank, a running channel
// to the fields, and the brick-lined canal with bridge and reeds.

export function buildWater(kit: Kit, height: Height): void {
  const rnd = mulberry32(31337);

  // ---- Tubewell hut + gushing pipe + tank + field channel.
  {
    const hx = -9, hz = -31, hy = height(hx, hz);
    const hut = new Batch();
    hut.add(new THREE.BoxGeometry(2.2, 2.1, 2.0), mat4(hx, hy + 1.05, hz, 0.2));
    kit.add(shadowed(new THREE.Mesh(kit.track(hut.build()), kit.std('#e4d6b8', 0.9))));
    const roofB = new Batch();
    roofB.add(new THREE.BoxGeometry(2.5, 0.22, 2.3), mat4(hx, hy + 2.21, hz, 0.2));
    kit.add(shadowed(new THREE.Mesh(kit.track(roofB.build()), kit.std('#8a4a34', 0.85))));
    const pipeMat = kit.std('#4f87a8', 0.45, { metalness: 0.4 });
    const mouth = new THREE.Vector3(-6.0, hy + 1.15, -30.0);
    const pipe = new THREE.Mesh(kit.track(new THREE.CylinderGeometry(0.14, 0.14, 1.8, 10)), pipeMat);
    pipe.rotation.z = Math.PI / 2; // horizontal spout out of the hut wall
    pipe.position.set(mouth.x - 0.9, mouth.y, mouth.z);
    pipe.castShadow = true; kit.add(pipe);

    // Open tank with animated surface.
    const tx = -5.2, tz = -29.2, ty = height(tx, tz);
    const conc = kit.std('#b9b4a4', 0.9);
    const walls = new Batch();
    walls.add(new THREE.BoxGeometry(3.0, 0.9, 0.25), mat4(tx, ty + 0.45, tz - 1.0));
    walls.add(new THREE.BoxGeometry(3.0, 0.9, 0.25), mat4(tx, ty + 0.45, tz + 1.0));
    walls.add(new THREE.BoxGeometry(0.25, 0.9, 2.0), mat4(tx - 1.5, ty + 0.45, tz));
    walls.add(new THREE.BoxGeometry(0.25, 0.9, 2.0), mat4(tx + 1.5, ty + 0.45, tz));
    kit.add(shadowed(new THREE.Mesh(kit.track(walls.build()), conc)));
    const tankW = new THREE.Mesh(kit.track(new THREE.PlaneGeometry(2.7, 1.7)),
      kit.track(new THREE.MeshStandardMaterial({
        color: '#4f9aa8', roughness: 0.15, transparent: true, opacity: 0.94,
        emissive: '#1e4a54', emissiveIntensity: 0.35,
      })));
    tankW.rotation.x = -Math.PI / 2; tankW.position.set(tx, ty + 0.72, tz);
    kit.add(tankW);

    // Solid arc + spray: pipe mouth -> tank.
    const arc = new THREE.CatmullRomCurve3([
      mouth.clone(),
      new THREE.Vector3(-5.3, hy + 0.45, -29.55),
      new THREE.Vector3(-4.8, ty + 0.8, -29.3),
    ]);
    const streamMesh = new THREE.Mesh(kit.track(new THREE.TubeGeometry(arc, 10, 0.075, 8)),
      kit.track(new THREE.MeshStandardMaterial({
        color: '#cfeef4', transparent: true, opacity: 0.8, roughness: 0.1,
      })));
    kit.add(streamMesh);
    const N = 240;
    const pg = kit.track(new THREE.BufferGeometry());
    const pp = new Float32Array(N * 3);
    pg.setAttribute('position', new THREE.BufferAttribute(pp, 3));
    const pmat = kit.track(new THREE.PointsMaterial({
      color: '#dff4f8', size: 0.22, transparent: true, opacity: 1,
      depthWrite: false, sizeAttenuation: true,
    }));
    const pts = new THREE.Points(pg, pmat);
    pts.frustumCulled = false;
    kit.add(pts);
    kit.onUpdate((t) => {
      const arr = pg.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < N; i++) {
        const f = ((t * 0.9 + i / N) % 1);
        const spread = (i % 7) * 0.02;
        const px = mouth.x + f * 1.5;
        const py = mouth.y + f * 0.5 - f * f * 2.1 + spread;
        const pz = mouth.z + Math.sin(i * 7.3) * 0.09 * f + spread * 0.5;
        arr.setXYZ(i, px, Math.max(py, ty + 0.72), pz);
      }
      arr.needsUpdate = true;
    });

    // Running channel from the tank toward the south fields.
    const chX = -3.2;
    const chl = 9;
    const chTex = kit.track(stripeTex('rgba(255,255,255,0.4)'));
    chTex.repeat.set(1, 6);
    const chW = new THREE.Mesh(kit.track(new THREE.PlaneGeometry(0.8, chl)),
      kit.track(new THREE.MeshStandardMaterial({ color: '#5f9aa8', roughness: 0.15, map: chTex })));
    kit.onUpdate((t, dt) => { chTex.offset.y = (t * 0.15) % 1; void dt; });
    chW.rotation.x = -Math.PI / 2;
    chW.position.set(chX, height(chX, -24) + 0.06, -24);
    kit.add(chW);
    const chB = new Batch();
    for (const s of [-1, 1]) {
      chB.add(new THREE.BoxGeometry(0.22, 0.3, chl), mat4(chX + s * 0.5, height(chX, -24) + 0.1, -24));
    }
    kit.add(shadowed(new THREE.Mesh(kit.track(chB.build()), conc)));

    kit.block(hx, hz, 1.7);
    kit.block(tx, tz, 2.0);
  }

  // ---- Canal: brick sides, animated water, brick bridge with curbs.
  {
    const brick = kit.std('#a8583c', 0.9);
    const len = CANAL.x1 - CANAL.x0;
    const cx = (CANAL.x0 + CANAL.x1) / 2;
    const walls = new Batch();
    for (const s of [-1, 1]) {
      walls.add(new THREE.BoxGeometry(len, 0.6, 0.4),
        mat4(cx, height(cx, CANAL.z + s * 2.1) + 0.05, CANAL.z + s * 2.1));
    }
    kit.add(shadowed(new THREE.Mesh(kit.track(walls.build()), brick)));
    const wtex = kit.track(stripeTex('rgba(255,255,255,0.35)'));
    wtex.repeat.set(8, 1);
    const water = new THREE.Mesh(kit.track(new THREE.PlaneGeometry(len, 2.8)),
      kit.track(new THREE.MeshStandardMaterial({ color: '#4f8a96', roughness: 0.12, map: wtex, transparent: true, opacity: 0.96 })));
    water.rotation.x = -Math.PI / 2;
    water.position.set(cx, height(cx, CANAL.z) + 0.42, CANAL.z);
    kit.add(water);
    kit.onUpdate((t, dt) => { wtex.offset.x = (t * 0.05) % 1; void dt; });

    const bw = BRIDGE.x1 - BRIDGE.x0;
    const bcx = (BRIDGE.x0 + BRIDGE.x1) / 2;
    const deck = new Batch();
    deck.add(new THREE.BoxGeometry(bw + 1, 0.22, 5.6), mat4(bcx, 0.28, CANAL.z));
    for (const s of [-1, 1]) {
      deck.add(new THREE.BoxGeometry(bw + 1, 0.4, 0.25), mat4(bcx, 0.5, CANAL.z + s * 2.65));
    }
    // Brick arch face under the deck.
    const archFace = archBridge(bw + 1, 1.1, 5.2);
    archFace.translate(bcx, -0.85, CANAL.z);
    deck.add(archFace);
    kit.add(shadowed(new THREE.Mesh(kit.track(deck.build()), kit.std('#cfc4a8', 0.9))));
    for (let x = CANAL.x0 + 1; x < CANAL.x1; x += 2.6) {
      if (x > BRIDGE.x0 - 1.6 && x < BRIDGE.x1 + 1.6) continue;
      for (const s of [-1, 1]) kit.block(x, CANAL.z + s * 2.1, 1.5);
    }
  }

  // ---- Reeds along both canal banks.
  {
    const c = document.createElement('canvas');
    c.width = 32; c.height = 64;
    const g = c.getContext('2d')!;
    g.clearRect(0, 0, 32, 64);
    g.strokeStyle = '#4a7a3a'; g.lineWidth = 3;
    for (const rx of [10, 16, 22]) {
      g.beginPath(); g.moveTo(rx, 64); g.quadraticCurveTo(rx - 3, 34, rx + 2, 10); g.stroke();
      g.fillStyle = '#6b4a2a';
      g.beginPath(); g.ellipse(rx + 2, 12, 3, 7, 0.2, 0, Math.PI * 2); g.fill();
    }
    const rtex = kit.track(new THREE.CanvasTexture(c));
    rtex.colorSpace = THREE.SRGBColorSpace;
    const rmats: THREE.Matrix4[] = [];
    for (let x = CANAL.x0 + 0.5; x < CANAL.x1; x += 0.9) {
      if (x > BRIDGE.x0 - 1.2 && x < BRIDGE.x1 + 1.2) continue;
      if (rnd() < 0.3) continue;
      for (const s of [-1, 1]) {
        const z = CANAL.z + s * (2.4 + rnd() * 0.7);
        rmats.push(mat4(x + (rnd() - 0.5) * 0.6, height(x, z), z, rnd() * Math.PI, 0.9 + rnd() * 0.8));
      }
    }
    const rgeo = kit.track(new THREE.PlaneGeometry(0.5, 1.1));
    rgeo.translate(0, 0.55, 0);
    const reeds = kit.instanced(rgeo, kit.track(new THREE.MeshStandardMaterial({
      map: rtex, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.9,
    })), rmats);
    reeds.castShadow = false;
  }
}

/** Flat wall pierced by a semicircular arch (bridge face). */
function archBridge(w: number, h: number, _span: number): THREE.BufferGeometry {
  void _span;
  const wall = new THREE.Shape();
  wall.moveTo(-w / 2, 0); wall.lineTo(w / 2, 0); wall.lineTo(w / 2, h); wall.lineTo(-w / 2, h); wall.closePath();
  const hole = new THREE.Path();
  hole.moveTo(-0.9, 0); hole.lineTo(-0.9, 0.5);
  hole.absarc(0, 0.5, 0.9, Math.PI, 0, true);
  hole.lineTo(0.9, 0); hole.closePath();
  wall.holes.push(hole);
  const g = new THREE.ExtrudeGeometry(wall, { depth: 0.5, bevelEnabled: false });
  g.translate(0, 0, -0.25);
  return g;
}
