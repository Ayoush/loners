import * as THREE from 'three';
import { KitScope, KitHandle } from './scope.ts';

export interface BlobShadows {
  handle: KitHandle;
  add(x: number, z: number, y: number, radius: number, opacity?: number): void;
  clear(): void;
}

/** One instanced draw of soft radial blob decals under trees, rocks and buildings. */
export function softShadows(scope: KitScope, max = 256): BlobShadows {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const gr = g.createRadialGradient(64, 64, 2, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,255,0.85)');
  gr.addColorStop(0.6, 'rgba(255,255,255,0.4)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  scope.track(tex);
  const geo = new THREE.PlaneGeometry(1, 1);
  geo.rotateX(-Math.PI / 2);
  scope.track(geo);
  const mat = new THREE.MeshBasicMaterial({
    map: tex, color: '#1a120a', transparent: true, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -2,
  });
  // Per-instance opacity: instance colour scales the sampled alpha.
  mat.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      #ifdef USE_INSTANCING_COLOR
        diffuseColor.a *= vColor.r * 2.0;
      #endif`,
    );
  };
  mat.customProgramCacheKey = () => 'blob-shadow';
  scope.track(mat);
  const im = new THREE.InstancedMesh(geo, mat, max);
  im.count = 0;
  im.renderOrder = 1;
  im.frustumCulled = false;
  scope.add(im);
  const M = new THREE.Matrix4();
  let n = 0;
  return {
    handle: { object: im, dispose: () => { scope.scene.remove(im); }, stats: { calls: 1, tris: 0 } },
    add(x, z, y, radius, opacity = 0.5) {
      if (n >= max) return;
      M.compose(
        new THREE.Vector3(x, y + 0.03, z),
        new THREE.Quaternion(),
        new THREE.Vector3(radius * 2, 1, radius * 2));
      im.setMatrixAt(n, M);
      im.setColorAt(n, new THREE.Color(opacity, opacity, opacity));
      n++;
      im.count = n;
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
    },
    clear() { n = 0; im.count = 0; },
  };
}
