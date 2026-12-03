import * as THREE from 'three';
import { mulberry32 } from '../../../noise.ts';
import type { Kit } from '../common.ts';
import { shadowed } from '../common.ts';
import { Batch } from './merge.ts';
import type { Height } from './fields.ts';

// Carved wood post + engraved plaque + real paper lantern (ribbed mesh,
// translucent paper, low warm emissive). No white ball, no halo disc.

function ringY(r: number, tube: number, x: number, y: number, z: number): THREE.BufferGeometry {
  const g = new THREE.TorusGeometry(r, tube, 6, 14);
  g.rotateX(Math.PI / 2); // encircle the Y axis
  g.translate(x, y, z);
  return g;
}

function plaqueTexture(title: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 128;
  const g = c.getContext('2d')!;
  const rnd = mulberry32(title.length * 131 + 7);
  g.fillStyle = '#5a3a1c'; g.fillRect(0, 0, 256, 128);
  for (let i = 0; i < 40; i++) {
    g.strokeStyle = `rgba(30,16,6,${0.15 + rnd() * 0.2})`;
    g.lineWidth = 1 + rnd() * 2;
    const y = rnd() * 128;
    g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(80, y + 4, 170, y - 4, 256, y); g.stroke();
  }
  g.strokeStyle = '#2e1c0a'; g.lineWidth = 8; g.strokeRect(4, 4, 248, 120);
  g.strokeStyle = 'rgba(230,190,120,0.5)'; g.lineWidth = 2; g.strokeRect(10, 10, 236, 108);
  // Engraved look: dark cut + light lip.
  g.textAlign = 'center'; g.textBaseline = 'middle';
  const words = title.split(' ');
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    if ((cur + ' ' + w).trim().length > 16 && cur) { lines.push(cur.trim()); cur = w; }
    else cur += ' ' + w;
  }
  lines.push(cur.trim());
  g.font = '600 24px serif';
  lines.slice(0, 3).forEach((ln, i) => {
    const y = 64 + (i - (lines.length - 1) / 2) * 30;
    g.fillStyle = 'rgba(20,10,4,0.9)'; g.fillText(ln, 128, y + 2);
    g.fillStyle = '#e8c88a'; g.fillText(ln, 128, y);
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function buildLantern(kit: Kit, x: number, z: number, storyIndex: number, title: string, height: Height): void {
  const gy = height(x, z);
  const face = Math.atan2(-x, -z);
  const g = new THREE.Group();
  const wood = kit.std('#6b4423', 0.65);
  const dark = kit.std('#3d2410', 0.75);

  // Post with carved ring grooves + pointed cap.
  const post = new THREE.Mesh(kit.track(new THREE.CylinderGeometry(0.09, 0.13, 2.0, 10)), wood);
  post.position.y = 1.0; g.add(post);
  const rings = new Batch();
  for (const ry of [0.5, 0.62, 1.7, 1.82]) rings.add(ringY(0.105, 0.022, 0, ry, 0));
  g.add(new THREE.Mesh(kit.track(rings.build()), dark));
  const cap = new THREE.Mesh(kit.track(new THREE.ConeGeometry(0.17, 0.24, 8)), dark);
  cap.position.y = 2.1; g.add(cap);

  // Engraved plaque facing the arena.
  const board = new THREE.Mesh(kit.track(new THREE.BoxGeometry(0.95, 0.5, 0.07)),
    kit.track(new THREE.MeshStandardMaterial({ map: kit.track(plaqueTexture(title)), roughness: 0.7 })));
  board.position.y = 1.42;
  board.rotation.y = face;
  g.add(board);

  // Curved arm toward the arena side.
  const armCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 1.95, 0),
    new THREE.Vector3(Math.sin(face) * 0.35, 2.12, Math.cos(face) * 0.35),
    new THREE.Vector3(Math.sin(face) * 0.62, 2.02, Math.cos(face) * 0.62),
  ]);
  g.add(new THREE.Mesh(kit.track(new THREE.TubeGeometry(armCurve, 8, 0.045, 6)), wood));

  // Paper lantern: ribbed cylinder, translucent warm paper, dark caps.
  const lx = Math.sin(face) * 0.62, lz = Math.cos(face) * 0.62;
  const paper = new THREE.Mesh(kit.track(new THREE.CylinderGeometry(0.17, 0.17, 0.3, 12, 1, true)),
    kit.track(new THREE.MeshStandardMaterial({
      color: '#ffd9a0', emissive: '#c46a28', emissiveIntensity: 0.9,
      transparent: true, opacity: 0.92, side: THREE.DoubleSide, roughness: 0.9,
    })));
  paper.position.set(lx, 1.82, lz);
  g.add(paper);
  const ribBatch = new Batch();
  for (const ry of [-0.11, 0, 0.11]) ribBatch.add(ringY(0.172, 0.012, lx, 1.82 + ry, lz));
  const capT = new THREE.CylinderGeometry(0.1, 0.13, 0.06, 10);
  capT.translate(lx, 2.0, lz); ribBatch.add(capT);
  const capB = new THREE.CylinderGeometry(0.13, 0.1, 0.06, 10);
  capB.translate(lx, 1.64, lz); ribBatch.add(capB);
  const ribs = new THREE.Mesh(kit.track(ribBatch.build()), dark);
  g.add(ribs);
  const cord = new THREE.Mesh(kit.track(new THREE.CylinderGeometry(0.012, 0.012, 0.08, 5)), dark);
  cord.position.set(lx, 2.04, lz);
  g.add(cord);

  // Faint warm breath, no halo disc.
  const gc = document.createElement('canvas');
  gc.width = gc.height = 64;
  const gg = gc.getContext('2d')!;
  const grad = gg.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, 'rgba(255,190,120,0.35)');
  grad.addColorStop(1, 'rgba(255,190,120,0)');
  gg.fillStyle = grad; gg.fillRect(0, 0, 64, 64);
  const glow = new THREE.Sprite(kit.track(new THREE.SpriteMaterial({
    map: kit.track(new THREE.CanvasTexture(gc)), transparent: true, depthWrite: false, opacity: 0.5,
  })));
  glow.scale.set(0.9, 0.9, 1);
  glow.position.set(lx, 1.82, lz);
  g.add(glow);

  g.position.set(x, gy, z);
  kit.add(shadowed(g));
  kit.onUpdate((t) => {
    const sway = Math.sin(t * 1.1 + storyIndex * 1.7) * 0.05;
    paper.position.x = lx + sway;
    ribs.position.x = sway;
    glow.position.x = lx + sway;
  });
  kit.stories.push({ x, z, y: gy + 1.4, storyIndex });
}
