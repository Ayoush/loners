// The barricade: a low colourful wooden fence ring at ARENA_R with bunting
// and a small gate. The gate bar shows while a round runs (closed) and
// hides between rounds (open). Players in a running round cannot leave;
// spectators cannot enter; both collide softly at the fence line.
import * as THREE from 'three';
import { ARENA_R } from '../shared/protocol.ts';

export interface EdgeFx {
  setRound(on: boolean): void; // closed gate while a round runs
  bump(): void;                // someone knocked the fence: toast, throttled
  update(t: number): void;
  dispose(): void;
}

const GATE_A = 0.5; // gate azimuth, radians
const GATE_HALF = 1.15; // half gap width, metres
const POST_STEP = 1.7;
const FLAG_COLORS = ['#f2a33a', '#23395d', '#3d7a57', '#c8443a', '#fbf4e4'];

export function createEdgeFx(overlay: HTMLElement, scene: THREE.Scene): EdgeFx {
  const toast = document.createElement('div');
  toast.className = 'pl-fence-toast';
  toast.style.display = 'none';
  toast.setAttribute('role', 'status');
  overlay.appendChild(toast);

  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: '#8b5a34', roughness: 0.7, metalness: 0 });
  const woodDark = new THREE.MeshStandardMaterial({ color: '#6e4527', roughness: 0.75, metalness: 0 });

  // Post ring, skipping the gate gap.
  const gapA = GATE_HALF / ARENA_R;
  const positions: number[] = [];
  for (let a = 0; a < Math.PI * 2; a += POST_STEP / ARENA_R) {
    let d = (a - GATE_A) % (Math.PI * 2);
    if (d > Math.PI) d -= Math.PI * 2;
    if (d < -Math.PI) d += Math.PI * 2;
    if (Math.abs(d) < gapA) continue;
    positions.push(a);
  }
  const n = positions.length;
  const postGeo = new THREE.CylinderGeometry(0.09, 0.11, 0.95, 8);
  const posts = new THREE.InstancedMesh(postGeo, wood, Math.max(1, n));
  const knobGeo = new THREE.SphereGeometry(0.11, 8, 6);
  const knobMat = new THREE.MeshStandardMaterial({ roughness: 0.6, metalness: 0 });
  const knobs = new THREE.InstancedMesh(knobGeo, knobMat, Math.max(1, n));
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const a = positions[i] ?? 0;
    const x = Math.sin(a) * ARENA_R;
    const z = Math.cos(a) * ARENA_R;
    dummy.position.set(x, 0.475, z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    posts.setMatrixAt(i, dummy.matrix);
    dummy.position.set(x, 1.0, z);
    dummy.updateMatrix();
    knobs.setMatrixAt(i, dummy.matrix);
    knobs.setColorAt(i, col.set(FLAG_COLORS[i % FLAG_COLORS.length] ?? '#f2a33a'));
  }
  posts.instanceMatrix.needsUpdate = true;
  knobs.instanceMatrix.needsUpdate = true;
  if (knobs.instanceColor) knobs.instanceColor.needsUpdate = true;
  posts.castShadow = true;
  g.add(posts, knobs);

  // Two rails per span, as chord beams between neighbouring posts.
  const railGeo = new THREE.BoxGeometry(1, 0.07, 0.07);
  const spans: Array<[number, number]> = [];
  for (let i = 0; i < n; i++) {
    const a = positions[i] ?? 0;
    const b = positions[(i + 1) % n] ?? 0;
    let d = b - a;
    if (d < 0) d += Math.PI * 2;
    if (d > POST_STEP / ARENA_R * 1.8) continue; // the gate span: no rails
    spans.push([a, b]);
  }
  const rails = new THREE.InstancedMesh(railGeo, woodDark, Math.max(1, spans.length * 2));
  let ri = 0;
  for (const [a, b] of spans) {
    const ax = Math.sin(a) * ARENA_R, az = Math.cos(a) * ARENA_R;
    const bx = Math.sin(b) * ARENA_R, bz = Math.cos(b) * ARENA_R;
    for (const h of [0.42, 0.72]) {
      dummy.position.set((ax + bx) / 2, h, (az + bz) / 2);
      dummy.rotation.set(0, Math.atan2(bx - ax, bz - az) + Math.PI / 2, 0);
      dummy.scale.set(Math.hypot(bx - ax, bz - az) + 0.1, 1, 1);
      dummy.updateMatrix();
      rails.setMatrixAt(ri++, dummy.matrix);
    }
  }
  rails.count = ri;
  rails.instanceMatrix.needsUpdate = true;
  g.add(rails);

  // Bunting: one small triangle flag per span, sagging mid-span.
  const tri = new THREE.Shape();
  tri.moveTo(-0.14, 0); tri.lineTo(0.14, 0); tri.lineTo(0, -0.3); tri.closePath();
  const flagGeo = new THREE.ShapeGeometry(tri);
  const flagMat = new THREE.MeshStandardMaterial({ roughness: 0.8, metalness: 0, side: THREE.DoubleSide });
  const flags = new THREE.InstancedMesh(flagGeo, flagMat, Math.max(1, spans.length));
  let fi = 0;
  for (const [a, b] of spans) {
    const m = (a + b) / 2;
    const x = Math.sin(m) * ARENA_R;
    const z = Math.cos(m) * ARENA_R;
    dummy.position.set(x, 0.86, z);
    dummy.rotation.set(0, m, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    flags.setMatrixAt(fi, dummy.matrix);
    flags.setColorAt(fi, col.set(FLAG_COLORS[fi % FLAG_COLORS.length] ?? '#f2a33a'));
    fi++;
  }
  flags.count = fi;
  flags.instanceMatrix.needsUpdate = true;
  if (flags.instanceColor) flags.instanceColor.needsUpdate = true;
  g.add(flags);

  // Gate: two taller posts plus a crossbar that shows while a round runs.
  const gatePosts = new THREE.Group();
  for (const s of [-1, 1]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 1.35, 8), wood);
    p.position.set(Math.sin(GATE_A + s * gapA) * ARENA_R, 0.675, Math.cos(GATE_A + s * gapA) * ARENA_R);
    p.castShadow = true;
    gatePosts.add(p);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 6), new THREE.MeshStandardMaterial({ color: '#c8443a', roughness: 0.6, metalness: 0 }));
    cap.position.set(p.position.x, 1.42, p.position.z);
    gatePosts.add(cap);
  }
  g.add(gatePosts);
  const barGeo = new THREE.BoxGeometry(GATE_HALF * 2 + 0.2, 0.09, 0.09);
  const bar = new THREE.Mesh(barGeo, new THREE.MeshStandardMaterial({ color: '#c8443a', roughness: 0.65, metalness: 0 }));
  bar.position.set(Math.sin(GATE_A) * ARENA_R, 0.82, Math.cos(GATE_A) * ARENA_R);
  bar.rotation.y = GATE_A + Math.PI / 2;
  bar.visible = false;
  g.add(bar);
  // A small pennant on the left gate post, bobbing in update().
  const penn = new THREE.Mesh(
    new THREE.PlaneGeometry(0.4, 0.22),
    new THREE.MeshStandardMaterial({ color: '#f2a33a', roughness: 0.8, metalness: 0, side: THREE.DoubleSide }),
  );
  const gateLx = Math.sin(GATE_A - gapA) * ARENA_R;
  const gateLz = Math.cos(GATE_A - gapA) * ARENA_R;
  penn.position.set(gateLx, 1.62, gateLz);
  g.add(penn);
  scene.add(g);

  let dead = false;
  let toastUntil = 0;
  let toastTimer = 0;

  return {
    setRound(on: boolean): void {
      if (dead) return;
      bar.visible = on; // closed during a round, open between rounds
    },
    bump(): void {
      if (dead) return;
      const now = performance.now();
      if (now < toastUntil) return;
      toastUntil = now + 3000;
      toast.textContent = 'The round is on, watch from the fence';
      toast.style.display = '';
      if (toastTimer !== 0) window.clearTimeout(toastTimer);
      toastTimer = window.setTimeout(() => {
        if (dead) return;
        toast.style.display = 'none';
      }, 2500);
    },
    update(t: number): void {
      if (dead) return;
      penn.rotation.y = Math.sin(t * 1.8) * 0.5 + GATE_A;
      penn.position.y = 1.62 + Math.sin(t * 2.3) * 0.03;
    },
    dispose(): void {
      if (dead) return;
      dead = true;
      if (toastTimer !== 0) window.clearTimeout(toastTimer);
      toast.remove();
      scene.remove(g);
      g.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m instanceof THREE.Mesh) {
          m.geometry.dispose();
          const mt = m.material as THREE.Material | THREE.Material[];
          if (Array.isArray(mt)) mt.forEach((x) => x.dispose());
          else mt.dispose();
        }
      });
    },
  };
}
