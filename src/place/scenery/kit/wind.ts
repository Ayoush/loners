import * as THREE from 'three';

/** Shared wind uniforms; call .tick via KitScope.onUpdate. */
export interface Wind {
  uniforms: { uTime: { value: number }; uWind: { value: number } };
  tick(t: number): void;
}

export function makeWind(strength: number): Wind {
  const uniforms = { uTime: { value: 0 }, uWind: { value: strength } };
  return { uniforms, tick: (t) => { uniforms.uTime.value = t; } };
}

/**
 * Adds sway to a standard material. Bend weight comes from uv.y (0 root, 1 tip).
 * Phase varies per instance from world position so neighbours do not move in sync.
 */
export function addWind(
  mat: THREE.MeshStandardMaterial,
  wind: Wind,
  sway: number,
  key: string,
): void {
  const u = wind.uniforms;
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = u.uTime;
    sh.uniforms.uWind = u.uWind;
    sh.vertexShader = `uniform float uTime;uniform float uWind;\n` + sh.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      {
        vec4 wp0 = instanceMatrix * vec4(0.0,0.0,0.0,1.0);
        float ph = wp0.x * 1.7 + wp0.z * 2.3;
        float bw = uv.y * uv.y;
        transformed.x += (sin(uTime * 2.1 + ph) + 0.5 * sin(uTime * 3.7 + ph * 1.3)) * ${sway.toFixed(3)} * uWind * bw;
        transformed.z += (cos(uTime * 1.6 + ph * 0.8)) * ${(sway * 0.6).toFixed(3)} * uWind * bw;
      }`,
    );
  };
  mat.customProgramCacheKey = () => `wind-${key}`;
}
