import * as THREE from 'three';
import { KitScope, KitHandle } from './scope.ts';

export interface GroundOpts {
  heightAt: (x: number, z: number) => number;
  groundColor: (x: number, z: number) => [number, number, number];
  seed?: number;
  radius?: number;
  arenaR?: number;
  pathColor?: [number, number, number]; // worn path ring tint
  arenaColor?: [number, number, number]; // packed-earth arena tint
  ripples?: boolean; // dune ripple normal perturbation
  ripplesAmp?: number;
  puddles?: boolean; // wet low spots: darker + smoother
  detailScale?: number;
}

/** Radial grid to 60 m: dense centre, coarse rim, skirt drops below the backdrop seam. */
export function ground(scope: KitScope, o: GroundOpts): KitHandle {
  const R = o.radius ?? 60;
  const rings = 44, sectors = 96;
  const arenaR = o.arenaR ?? 20;
  const positions: number[] = [], colors: number[] = [], idx: number[] = [];
  const pathC = o.pathColor ?? [0.72, 0.55, 0.36];
  const arenaC = o.arenaColor ?? [0.8, 0.64, 0.42];
  for (let r = 0; r <= rings; r++) {
    const f = r / rings;
    const rad = R * Math.pow(f, 1.6); // dense centre
    for (let s = 0; s < sectors; s++) {
      const a = (s / sectors) * Math.PI * 2;
      const x = Math.cos(a) * rad, z = Math.sin(a) * rad;
      let y = o.heightAt(x, z);
      if (r === rings) y -= 2.5; // skirt: tucks under the backdrop, no white disc
      positions.push(x, y, z);
      let c = o.groundColor(x, z);
      const d = Math.hypot(x, z);
      // Arena mask: packed worn earth with a soft edge; ground detail shows through.
      const am = 1 - Math.min(1, Math.max(0, (d - (arenaR - 2.5)) / 5));
      c = [c[0] + (arenaC[0] - c[0]) * am * 0.55, c[1] + (arenaC[1] - c[1]) * am * 0.55, c[2] + (arenaC[2] - c[2]) * am * 0.55];
      // Path ring just outside the arena: trampled lighter band.
      const pm = Math.max(0, 1 - Math.abs(d - (arenaR + 3.5)) / 2.2);
      c = [c[0] + (pathC[0] - c[0]) * pm * 0.45, c[1] + (pathC[1] - c[1]) * pm * 0.45, c[2] + (pathC[2] - c[2]) * pm * 0.45];
      for (const k of c) colors.push(Math.pow(Math.max(0, k), 2.2)); // authored in sRGB, vertex colours are linear
    }
  }
  for (let r = 0; r < rings; r++) {
    for (let s = 0; s < sectors; s++) {
      const a = r * sectors + s, b = r * sectors + ((s + 1) % sectors);
      const c2 = (r + 1) * sectors + s, d2 = (r + 1) * sectors + ((s + 1) % sectors);
      idx.push(a, b, c2, b, d2, c2); // counter-clockwise from above
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  scope.track(geo);

  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.94, metalness: 0 });
  const ripAmp = o.ripples ? (o.ripplesAmp ?? 0.35) : 0;
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uRip = { value: ripAmp };
    sh.uniforms.uPud = { value: o.puddles ? 1 : 0 };
    sh.vertexShader = `varying vec3 vWp;\n` + sh.vertexShader.replace(
      '#include <worldpos_vertex>',
      `#include <worldpos_vertex>
      vWp = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
    );
    sh.fragmentShader = `varying vec3 vWp;\nuniform float uRip;\nuniform float uPud;
      float ghash(vec2 i) { return fract(sin(dot(i, vec2(12.9898, 78.233))) * 43758.5453); }
      float gvn(vec2 q) { vec2 i = floor(q), f = fract(q); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(ghash(i), ghash(i + vec2(1, 0)), f.x), mix(ghash(i + vec2(0, 1)), ghash(i + vec2(1, 1)), f.x), f.y); }
      ` + sh.fragmentShader
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        {
          // World-space multi-octave detail: cheap hash value noise, 3 layers.
          vec2 p = vWp.xz;
          float n1 = gvn(p * 1.7), n2 = gvn(p * 9.0), n3 = gvn(p * 0.22);
          diffuseColor.rgb *= 0.82 + n1 * 0.16 + n2 * 0.14 + (n3 - 0.5) * 0.22;
          ${o.ripples ? '' : '/* ripples off */'}
          if (uRip > 0.0) {
            float w = sin(dot(p, vec2(0.9, 0.35)) * 2.6 + n3 * 5.0);
            normal = normalize(normal + vec3(w * uRip * 0.12, 0.0, w * uRip * 0.07));
          }
          if (uPud > 0.5) {
            // A few large soft patches only: low-frequency mask, no sparkle.
            float low = smoothstep(0.45, -0.1, vWp.y);
            float pud = gvn(p * 0.16 + 7.3);
            float wet = low * smoothstep(0.58, 0.75, pud);
            diffuseColor.rgb *= 1.0 - wet * 0.3;
            roughnessFactor = mix(roughnessFactor, 0.5, wet);
          }
        }`,
      );
  };
  mat.customProgramCacheKey = () => `kit-ground-${o.ripples ? 'r' : 'f'}-${o.puddles ? 'p' : 'd'}`;
  scope.track(mat);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  scope.add(mesh);
  const tris = (geo.index!.count / 3);
  return {
    object: mesh, dispose: () => { scope.scene.remove(mesh); },
    stats: { calls: 1, tris },
  };
}
