// Uluru seen from afar: one long, smooth red sandstone dome, fluted with
// vertical gullies and dark water-stain streaks. Nothing is built on it.
import * as THREE from 'three';
import type { BuildCtx } from '../kit/theme.ts';

export function uluruRock(ctx: BuildCtx): void {
  const H = 10, A = 17, Bz = 8;
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= 22; i++) {
    const t = i / 22; // t = 0 is the flared, buried foot
    pts.push(new THREE.Vector2(t === 0 ? 1.12 : Math.pow(Math.max(0, 1 - Math.pow(t, 2.7)), 0.42) * (1 + 0.1 * Math.pow(1 - t, 6)), -1.5 + (H + 1.5) * t));
  }
  const g = new THREE.LatheGeometry(pts, 72);
  const p = g.attributes.position as THREE.BufferAttribute;
  const col = new Float32Array(p.count * 3);
  const base = new THREE.Color('#bb5a2e'), top = new THREE.Color('#d27442'), dark = new THREE.Color('#8a3b20'), foot = new THREE.Color('#9a5a3c'), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), ang = Math.atan2(z, x), h = Math.max(0, y) / H;
    const flute = 1 + 0.035 * Math.sin(ang * 23 + y * 0.35) + 0.05 * Math.sin(ang * 7 + 1.3) * h + 0.03 * Math.sin(y * 0.9 + ang * 3);
    p.setXYZ(i, x * A * flute, y, z * Bz * flute);
    const stripe = Math.max(0, Math.sin(ang * 23 + y * 0.35)) * (0.25 + 0.55 * (1 - h));
    c.copy(base).lerp(top, h * 0.8).lerp(dark, stripe * 0.55);
    if (y < 1.2) c.lerp(foot, Math.min(1, (1.2 - y) / 2));
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  ctx.clay.push(g);
  ctx.block(0, 0, 20);
}
