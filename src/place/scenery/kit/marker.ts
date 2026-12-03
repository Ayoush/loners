// Story signpost + paper lantern, kept from the old simien habitat (removed) because themes share it.
import * as THREE from 'three';
import { fbm3 } from '../../../noise.ts';
import type { KitScope } from '../kit/scope.ts';
import { mergeGeos } from '../kit/scope.ts';

export type Height = (x: number, z: number) => number;
export type Block = (x: number, z: number, r: number) => void;

/** Paint a geometry a flat clay colour (vertex colours, linear via THREE.Color). */
export function C(geo: THREE.BufferGeometry, hex: string): THREE.BufferGeometry {
  const col = new THREE.Color(hex);
  const n = geo.attributes.position!.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) arr.set([col.r, col.g, col.b], i * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return geo;
}

function flatMesh(scope: KitScope, geos: THREE.BufferGeometry[], rough = 0.75): THREE.Mesh {
  const mesh = new THREE.Mesh(
    scope.track(mergeGeos(geos)),
    scope.track(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough, metalness: 0 })),
  );
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  scope.add(mesh);
  return mesh;
}

/** Carved post + engraved board + floating paper lantern, facing the arena. */
export function buildMarker(scope: KitScope, x: number, z: number, storyIndex: number, height: Height, wood: THREE.BufferGeometry[]): void {
  const gy = height(x, z);
  const face = Math.atan2(-x, -z);
  const post = new THREE.CylinderGeometry(0.09, 0.13, 2.0, 8);
  post.translate(0, 1.0, 0); post.rotateY(face); post.translate(x, gy, z);
  wood.push(C(post, '#6b4423'));
  const board = new THREE.BoxGeometry(0.95, 0.5, 0.07);
  board.translate(0, 1.42, 0); board.rotateY(face); board.translate(x, gy, z);
  wood.push(C(board, '#7a4f28'));
  const lx = x + Math.sin(face) * 0.62, lz = z + Math.cos(face) * 0.62;
  const arm = new THREE.CylinderGeometry(0.035, 0.035, 0.66, 6); // arm joins post to lantern
  arm.rotateZ(Math.PI / 2); arm.rotateY(-face);
  arm.translate((x + lx) / 2, gy + 1.95, (z + lz) / 2);
  wood.push(C(arm, '#4a2d15'));
  const paper = new THREE.Mesh(
    scope.track(new THREE.CylinderGeometry(0.17, 0.17, 0.3, 10, 1, true)),
    scope.track(new THREE.MeshStandardMaterial({
      color: '#ffd9a0', emissive: '#c46a28', emissiveIntensity: 0.9,
      transparent: true, opacity: 0.92, side: THREE.DoubleSide, roughness: 0.9,
    })),
  );
  paper.position.set(lx, gy + 1.82, lz);
  scope.add(paper);
  const glowC = document.createElement('canvas');
  glowC.width = glowC.height = 64;
  const gg = glowC.getContext('2d')!;
  const grad = gg.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, 'rgba(255,190,120,0.4)');
  grad.addColorStop(1, 'rgba(255,190,120,0)');
  gg.fillStyle = grad; gg.fillRect(0, 0, 64, 64);
  const glow = new THREE.Sprite(scope.track(new THREE.SpriteMaterial({
    map: scope.track(new THREE.CanvasTexture(glowC)), transparent: true, depthWrite: false, opacity: 0.55,
  })));
  glow.scale.set(0.9, 0.9, 1);
  glow.position.copy(paper.position);
  scope.add(glow);
  scope.onUpdate((t) => {
    const sway = Math.sin(t * 1.1 + storyIndex * 1.7) * 0.05;
    paper.position.x = lx + sway;
    glow.position.x = lx + sway;
  });
}

/** Flat-topped ambas: hand-wobbled tapered drums, green cap melting into basalt. */
