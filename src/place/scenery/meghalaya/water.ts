import * as THREE from 'three';
import { mulberry32 } from '../../../noise.ts';
import { water } from '../kit/water.ts';
import { rocks } from '../kit/undergrowth.ts';
import type { MegaCtx } from '../meghalaya.ts';

// Stream ribbon, mossy boulders, rain, splash rings and dots, leaf drips,
// and smooth reflective puddle patches with thin expanding rings.
export function buildWater(ctx: MegaCtx): void {
  const { scope, height, streamZ, clear } = ctx;
  const rnd = mulberry32(3004);

  // ---- Stream: kit water ribbon following the ravine, plus a cascade face.
  {
    const pts: [number, number][] = [];
    for (let i = 0; i <= 24; i++) {
      const x = -46 + (92 * i) / 24;
      pts.push([x, streamZ(x)]);
    }
    const y = height(0, streamZ(0));
    water(scope, { kind: 'ribbon', points: pts, width: 2.4, y: y + 0.62 },
      { sky: '#cfdcd8', deep: '#2e4438', flow: [1, 0.25], speed: 0.6 });
    // Cascade face + foam collar where the bed steps down.
    const foamMat = scope.track(new THREE.MeshBasicMaterial({
      color: '#eef4f2', transparent: true, opacity: 0.7, depthWrite: false,
    }));
    const cz = streamZ(10);
    const face = new THREE.Mesh(scope.track(new THREE.PlaneGeometry(2.2, 0.7)), foamMat);
    face.position.set(10, height(10, cz) + 0.6, cz);
    face.rotation.y = Math.PI / 2;
    scope.add(face);
    const collar = new THREE.Mesh(scope.track(new THREE.PlaneGeometry(2.6, 1.4)), foamMat);
    collar.rotation.x = -Math.PI / 2;
    collar.position.set(11.2, height(11.2, streamZ(11.2)) + 0.66, streamZ(11.2));
    scope.add(collar);
    scope.onUpdate((t) => { foamMat.opacity = 0.55 + Math.sin(t * 3.1) * 0.15; });
  }

  // Mossy boulders along the banks via the kit.
  rocks(scope, {
    count: 40, seed: 61, heightAt: height, spread: 46,
    area: (x, z) => {
      const d = Math.abs(z - streamZ(x));
      if (d < 1.6 || d > 4.5 || Math.hypot(x, z) < 20.6 || !clear(x, z)) return 0;
      return 0.8;
    },
    moss: true, tint: '#7a7a62',
  });

  // ---- Puddles: smooth reflective patches; rings appear only where drops land.
  {
    const spots: [number, number, number][] = [];
    for (let i = 0; i < 8 && spots.length < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + rnd() * 0.5, d = 4 + rnd() * 14;
      const x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (Math.abs(z - streamZ(x)) < 3) continue;
      spots.push([x, z, 0.5 + rnd() * 0.5]);
    }
    for (const [x, z, r] of spots) {
      const pts: [number, number][] = [];
      const n = 10;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const rr = r * (0.75 + rnd() * 0.4);
        pts.push([x + Math.cos(a) * rr, z + Math.sin(a) * rr * 0.8]);
      }
      water(scope, { kind: 'poly', points: pts, y: 0.045 },
        { sky: '#e8eeea', deep: '#75856c', speed: 0.25 });
    }
  }

  // ---- Rain: thin streaks, denser near the player, with splash dots.
  {
    const N = 800;
    const seeds = Array.from({ length: N }, () => ({
      x: (rnd() - 0.5) * 26, y: rnd() * 13, z: (rnd() - 0.5) * 26,
      v: 8 + rnd() * 6, len: 0.3 + rnd() * rnd() * 1.1,
    }));
    const geo = scope.track(new THREE.BufferGeometry());
    const pos = new Float32Array(N * 6);
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const lines = new THREE.LineSegments(geo,
      scope.track(new THREE.LineBasicMaterial({ color: '#c3d2da', transparent: true, opacity: 0.2 })));
    lines.frustumCulled = false;
    scope.add(lines);
    scope.onUpdate((_t, dt, focus) => {
      const d = Math.min(dt, 0.05);
      const p = geo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < N; i++) {
        const s = seeds[i]!;
        s.y -= s.v * d;
        if (s.y < 0) { s.y = 11 + rnd() * 3; s.x = (rnd() - 0.5) * 26; s.z = (rnd() - 0.5) * 26; }
        p.setXYZ(i * 2, focus.x + s.x, s.y, focus.z + s.z);
        p.setXYZ(i * 2 + 1, focus.x + s.x + 0.05, s.y + s.len, focus.z + s.z);
      }
      p.needsUpdate = true;
    });
  }
  // ---- Splash rings: single thin rings expanding where drops land.
  {
    const ringGeo = scope.track(new THREE.RingGeometry(0.09, 0.11, 14));
    ringGeo.rotateX(-Math.PI / 2);
    const M = 110;
    const spots = Array.from({ length: M }, () => ({
      x: (rnd() - 0.5) * 34, z: (rnd() - 0.5) * 34, ph: rnd(), sp: 0.7 + rnd() * 0.8,
    }));
    const mat = scope.track(new THREE.MeshBasicMaterial({
      color: '#e2eef2', transparent: true, opacity: 0.4, depthWrite: false, side: THREE.DoubleSide,
    }));
    const inst = new THREE.InstancedMesh(ringGeo, mat, M);
    spots.forEach((_, i) => inst.setMatrixAt(i, new THREE.Matrix4()));
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    scope.add(inst);
    scope.track(inst);
    // Splash dots: bright specks flashing at the ring centres.
    const dotGeo = scope.track(new THREE.PlaneGeometry(0.05, 0.05));
    dotGeo.rotateX(-Math.PI / 2);
    const dotMat = scope.track(new THREE.MeshBasicMaterial({
      color: '#f2f7f5', transparent: true, opacity: 0.7, depthWrite: false,
    }));
    const dots = new THREE.InstancedMesh(dotGeo, dotMat, M);
    spots.forEach((_, i) => dots.setMatrixAt(i, new THREE.Matrix4()));
    dots.instanceMatrix.needsUpdate = true;
    dots.frustumCulled = false;
    scope.add(dots);
    scope.track(dots);
    const m4 = new THREE.Matrix4(), q0 = new THREE.Quaternion(), vv = new THREE.Vector3(), ss = new THREE.Vector3();
    scope.onUpdate((t, _dt, focus) => {
      for (let i = 0; i < M; i++) {
        const s = spots[i]!;
        const f = (t * s.sp + s.ph) % 1;
        const wx = focus.x + s.x, wz = focus.z + s.z;
        vv.set(wx, Math.max(0.03, height(wx, wz)) + 0.035, wz);
        const sc = 0.5 + f * 1.8;
        ss.set(sc, 1, sc);
        m4.compose(vv, q0, ss);
        inst.setMatrixAt(i, m4);
        vv.y += 0.008;
        const ds = 1 - f * 0.5;
        ss.set(ds, 1, ds);
        m4.compose(vv, q0, ss);
        dots.setMatrixAt(i, m4);
      }
      inst.instanceMatrix.needsUpdate = true;
      dots.instanceMatrix.needsUpdate = true;
    });
  }
  // ---- Drips falling from leaves near the bridge and shrine.
  {
    const K = 50;
    const seeds = Array.from({ length: K }, () => {
      const bx = -4 + rnd() * 8, bz = -38 + rnd() * 20;
      return { x: bx, top: height(bx, bz) + 2.5 + rnd() * 3, z: bz, v: 5 + rnd() * 3, ph: rnd() * 6 };
    });
    const geo = scope.track(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(K * 6), 3));
    const lines = new THREE.LineSegments(geo,
      scope.track(new THREE.LineBasicMaterial({ color: '#d8ecf2', transparent: true, opacity: 0.4 })));
    lines.frustumCulled = false;
    scope.add(lines);
    scope.onUpdate((t) => {
      const p = geo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < K; i++) {
        const s = seeds[i]!;
        const fall = ((t * s.v + s.ph * 8) % (s.top + 1));
        const y = s.top - fall;
        p.setXYZ(i * 2, s.x, y, s.z);
        p.setXYZ(i * 2 + 1, s.x, y + 0.35, s.z);
      }
      p.needsUpdate = true;
    });
  }
}
