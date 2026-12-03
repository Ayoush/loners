import * as THREE from 'three';
import { KitScope, KitHandle } from './scope.ts';
import { grainBump } from './textures.ts';

function stained(
  scope: KitScope, color: string, seed: number, stain = 0.35,
): THREE.MeshStandardMaterial {
  const bump = grainBump(seed);
  scope.track(bump);
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0, bumpMap: bump, bumpScale: 0.3 });
  // Grime gradient near the ground: darker, warmer base without a second texture.
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = `varying vec3 vLp;\n` + sh.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\n vLp = position;');
    sh.fragmentShader = `varying vec3 vLp;\n` + sh.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      diffuseColor.rgb *= mix(vec3(1.0), vec3(0.72, 0.64, 0.55), (1.0 - smoothstep(0.0, 1.6, vLp.y)) * ${stain.toFixed(2)});`);
  };
  m.customProgramCacheKey = () => `stained-${seed}`;
  scope.track(m);
  return m;
}

export function plaster(scope: KitScope, color = '#e8d5ae'): THREE.MeshStandardMaterial {
  return stained(scope, color, 21);
}
export function mud(scope: KitScope, color = '#9a6b42'): THREE.MeshStandardMaterial {
  return stained(scope, color, 22, 0.45);
}
export function wood(scope: KitScope, color = '#6b4423'): THREE.MeshStandardMaterial {
  const m = stained(scope, color, 23, 0.2);
  m.roughness = 0.6; // satin lathe sheen
  return m;
}

function coursed(scope: KitScope, base: string, mortar: string, seed: number, bw: number, bh: number): THREE.MeshStandardMaterial {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = mortar; g.fillRect(0, 0, 256, 256);
  const rnd = scope.rng(seed);
  const shade = (hex: string, f: number): string => {
    const n = parseInt(hex.slice(1), 16);
    const f2 = (v: number): number => Math.min(255, Math.max(0, Math.round(v * f)));
    return `rgb(${f2((n >> 16) & 255)},${f2((n >> 8) & 255)},${f2(n & 255)})`;
  };
  for (let y = 0, row = 0; y < 256; y += bh, row++) {
    for (let x = (row % 2) * -bw / 2; x < 256; x += bw) {
      g.fillStyle = shade(base, 0.82 + rnd() * 0.2);
      g.fillRect(x + 2, y + 2, bw - 4, bh - 4);
      g.fillStyle = 'rgba(255,255,255,0.08)';
      g.fillRect(x + 2, y + 2, bw - 4, 3);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  scope.track(t);
  const bump = grainBump(seed + 1);
  scope.track(bump);
  const m = stained(scope, '#ffffff', seed + 2, 0.4);
  m.map = t;
  return m;
}

export function sandstone(scope: KitScope): THREE.MeshStandardMaterial {
  return coursed(scope, '#b28a58', '#6f5741', 31, 86, 52);
}
export function brick(scope: KitScope): THREE.MeshStandardMaterial {
  return coursed(scope, '#a34a33', '#d9c39a', 32, 32, 18);
}
export function thatch(scope: KitScope, color = '#b98f4e'): THREE.MeshStandardMaterial {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = color; g.fillRect(0, 0, 128, 128);
  const rnd = scope.rng(33);
  for (let i = 0; i < 700; i++) {
    const y = rnd() * 128, x = rnd() * 128;
    g.strokeStyle = rnd() < 0.5 ? 'rgba(90,60,25,0.5)' : 'rgba(230,195,130,0.5)';
    g.lineWidth = 1;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + 3, y + 7 + rnd() * 6); g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  scope.track(t);
  const m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.95 });
  scope.track(m);
  return m;
}

/** Box with rounded edges: extruded rounded rect, bevelled. */
export function bevelBox(scope: KitScope, w: number, h: number, d: number, mat: THREE.Material, r = 0.06): THREE.Mesh {
  const s = new THREE.Shape();
  const x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  const g = new THREE.ExtrudeGeometry(s, { depth: d - r * 2, bevelEnabled: true, bevelThickness: r, bevelSize: r, bevelSegments: 2, steps: 1 });
  g.center();
  scope.track(g);
  const m = new THREE.Mesh(g, mat);
  m.castShadow = true; m.receiveShadow = true;
  scope.add(m);
  return m;
}

/** Wall with an arched opening (doorway): shape with arch hole, extruded. */
export function archWall(scope: KitScope, w: number, h: number, t: number, aw: number, ah: number, mat: THREE.Material): THREE.Mesh {
  const wall = new THREE.Shape();
  wall.moveTo(-w / 2, 0); wall.lineTo(w / 2, 0); wall.lineTo(w / 2, h); wall.lineTo(-w / 2, h); wall.closePath();
  const hole = new THREE.Path();
  const r = aw / 2;
  hole.moveTo(-r, 0); hole.lineTo(-r, ah - r);
  hole.absarc(0, ah - r, r, Math.PI, 0, true);
  hole.lineTo(r, 0); hole.closePath();
  wall.holes.push(hole);
  const g = new THREE.ExtrudeGeometry(wall, { depth: t, bevelEnabled: false });
  g.translate(0, 0, -t / 2);
  scope.track(g);
  const m = new THREE.Mesh(g, mat);
  m.castShadow = true; m.receiveShadow = true;
  scope.add(m);
  return m;
}

/** Jharokha: small bay window unit — sill box, side pillars, dome cap. */
export function jharokha(scope: KitScope, mat: THREE.Material, trim: THREE.Material): KitHandle {
  const grp = new THREE.Group();
  const sill = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.16, 0.5), mat);
  sill.position.y = 0;
  const back = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.0, 0.12), mat);
  back.position.set(0, 0.58, -0.19);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.62, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), trim);
  dome.position.y = 1.12; dome.scale.set(1, 0.75, 0.55);
  grp.add(sill, back, dome);
  for (const sx of [-0.45, 0.45]) {
    const pil = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 1.0, 8), trim);
    pil.position.set(sx, 0.58, 0.14);
    grp.add(pil);
  }
  const shade = new THREE.Mesh(new THREE.ConeGeometry(0.85, 0.4, 4), trim);
  shade.position.y = 1.62; shade.rotation.y = Math.PI / 4; shade.scale.z = 0.6;
  grp.add(shade);
  grp.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (mesh.isMesh) {
      scope.track(mesh.geometry);
      mesh.castShadow = true; mesh.receiveShadow = true;
    }
  });
  scope.add(grp);
  return { object: grp, dispose: () => { scope.scene.remove(grp); }, stats: { calls: 6, tris: 700 } };
}

/** Dome profile revolved: stupa / chhatri cap. */
export function dome(scope: KitScope, radius: number, mat: THREE.Material, pinch = 1): THREE.Mesh {
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= 10; i++) {
    const a = (i / 10) * Math.PI / 2;
    pts.push(new THREE.Vector2(Math.cos(a) * radius * (1 - 0.15 * Math.sin(a * pinch)), Math.sin(a) * radius));
  }
  const g = new THREE.LatheGeometry(pts, 20);
  scope.track(g);
  const m = new THREE.Mesh(g, mat);
  m.castShadow = true; m.receiveShadow = true;
  scope.add(m);
  return m;
}

/** Turned pillar: lathe profile with rings. */
export function pillar(scope: KitScope, h: number, r: number, mat: THREE.Material): THREE.Mesh {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(r * 1.5, 0), new THREE.Vector2(r * 1.5, h * 0.06),
    new THREE.Vector2(r * 0.95, h * 0.12), new THREE.Vector2(r * 1.05, h * 0.4),
    new THREE.Vector2(r * 1.05, h * 0.6), new THREE.Vector2(r * 0.95, h * 0.7),
    new THREE.Vector2(r * 1.4, h * 0.85), new THREE.Vector2(r * 1.4, h * 0.92),
    new THREE.Vector2(r * 1.7, h), new THREE.Vector2(0.001, h),
  ];
  const g = new THREE.LatheGeometry(pts, 12);
  scope.track(g);
  const m = new THREE.Mesh(g, mat);
  m.castShadow = true; m.receiveShadow = true;
  scope.add(m);
  return m;
}
