import * as THREE from 'three';
import { mulberry32 } from '../noise.ts';

// One shared clay material for every landmark: vertex colours carry the paint,
// a tiny noise bump gives the hand-made clay feel under a sunny key light.
let mat: THREE.MeshStandardMaterial | null = null;

function clayBump(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const rnd = mulberry32(77);
  g.fillStyle = '#808080';
  g.fillRect(0, 0, 64, 64);
  for (let i = 0; i < 900; i++) {
    const v = Math.floor(110 + rnd() * 60);
    g.fillStyle = `rgb(${v},${v},${v})`;
    g.fillRect(Math.floor(rnd() * 64), Math.floor(rnd() * 64), 2, 2);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.NoColorSpace;
  return t;
}

export function landmarkMaterial(): THREE.MeshStandardMaterial {
  if (!mat) {
    mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.85,
      metalness: 0,
      bumpMap: clayBump(),
      bumpScale: 0.4,
    });
  }
  return mat;
}
