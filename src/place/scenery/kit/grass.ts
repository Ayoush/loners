import * as THREE from 'three';
import { KitScope, KitHandle } from './scope.ts';
import { makeWind } from './wind.ts';
import { petalTex } from './textures.ts';

export type GrassKind = 'lawn' | 'wheat' | 'mustard' | 'dry' | 'fern';

export interface GrassOpts {
  count: number;
  seed?: number;
  kind?: GrassKind;
  area: (x: number, z: number) => number; // 0..1 density
  heightAt: (x: number, z: number) => number;
  colors: [string, string][]; // [base, tip] pairs, one picked per blade
  height?: number;
  wind?: number;
  spread?: number; // placement radius
}

/** Curved 3-segment tapered blade, uv.y 0 at root, normals bent up for soft light. */
function bladeGeo(bend: number, width: number, arch = 0): THREE.BufferGeometry {
  const rows = [0, 0.36, 0.7, 1];
  const pos: number[] = [], nor: number[] = [], uvA: number[] = [], idx: number[] = [];
  for (let i = 0; i < rows.length; i++) {
    const f = rows[i]!;
    const w = width * (1 - f * 0.92) * 0.5;
    const z = bend * f * f + arch * Math.sin(f * Math.PI) * 0.3;
    pos.push(-w, f, z, w, f, z);
    // normals tilt from up at root to outward at tip: cheap translucency-friendly light
    nor.push(0, 1 - f * 0.45, 0.35 * f, 0, 1 - f * 0.45, 0.35 * f);
    uvA.push(0, f, 1, f);
  }
  for (let i = 0; i < 3; i++) {
    const a = i * 2;
    idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvA, 2));
  g.setIndex(idx);
  return g;
}

export function grass(scope: KitScope, o: GrassOpts): KitHandle {
  const rnd = scope.rng((o.seed ?? 1) * 131 + 7);
  const kind: GrassKind = o.kind ?? 'lawn';
  const H = o.height ?? (kind === 'wheat' ? 0.85 : kind === 'mustard' ? 0.9 : kind === 'fern' ? 0.5 : 0.42);
  const spread = o.spread ?? 46;
  const geo = bladeGeo(
    kind === 'fern' ? 0.1 : 0.22,
    kind === 'fern' ? 0.11 : 0.085,
    kind === 'fern' ? 1 : 0,
  );
  const wind = makeWind(o.wind ?? 1);
  // Root-to-tip gradient in shader (uv.y) times per-instance tint.
  const base = new THREE.Color();
  const pairs = o.colors.map(([b, t]) => [new THREE.Color(b), new THREE.Color(t)] as const);

  // 4 chunks so far patches thin with distance: chunk i holds every 4th blade.
  const chunks = 4;
  const perChunk: THREE.Matrix4[][] = [[], [], [], []];
  const perTint: THREE.Color[][] = [[], [], [], []];
  let placed = 0, guard = 0;
  while (placed < o.count && guard++ < o.count * 30) {
    const x = (rnd() - 0.5) * 2 * spread;
    const z = (rnd() - 0.5) * 2 * spread;
    if (rnd() > o.area(x, z)) continue;
    const h = H * (0.7 + rnd() * 0.6);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(
      (rnd() - 0.5) * 0.25, rnd() * Math.PI * 2, (rnd() - 0.5) * 0.25));
    m.compose(
      new THREE.Vector3(x, o.heightAt(x, z) - 0.02, z),
      q, new THREE.Vector3(0.8 + rnd() * 0.5, h, 1));
    const ci = placed % chunks;
    perChunk[ci]!.push(m);
    const p = pairs[Math.floor(rnd() * pairs.length)]!;
    // per-instance tint: mix base->tip handled in shader via vColor? use tip color with
    // gradient baked by blending base at root in shader; here tint = pair selector mix.
    base.copy(p[0]).lerp(p[1], rnd() * 0.3);
    perTint[ci]!.push(base.clone());
    placed++;
  }

  // Gradient + wind via onBeforeCompile on a cloned material per mesh is wasteful;
  // share one material: gradient from uv.y, tint from instanceColor.
  const gradMat = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.85, metalness: 0 });
  gradMat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = wind.uniforms.uTime;
    sh.uniforms.uWind = wind.uniforms.uWind;
    sh.vertexShader = `uniform float uTime;uniform float uWind;varying float vH;\n` + sh.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      vH = uv.y;
      {
        vec4 wp0 = instanceMatrix * vec4(0.0,0.0,0.0,1.0);
        float ph = wp0.x * 1.7 + wp0.z * 2.3;
        float bw = uv.y * uv.y;
        transformed.x += (sin(uTime * 2.1 + ph) + 0.5 * sin(uTime * 3.7 + ph * 1.3)) * 0.06 * uWind * bw;
        transformed.z += cos(uTime * 1.6 + ph * 0.8) * 0.036 * uWind * bw;
      }`,
    );
    sh.fragmentShader = `varying float vH;\n` + sh.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      diffuseColor.rgb *= mix(0.62, 1.3, vH);`,
    ).replace(
      '#include <normal_fragment_begin>',
      // Blades are double-sided: light them as ground-facing so the back side is not black.
      `#include <normal_fragment_begin>
      normal = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);`,
    );
  };
  gradMat.customProgramCacheKey = () => 'grass-wind-grad';
  scope.track(gradMat);

  const group = new THREE.Group();
  const meshes: THREE.InstancedMesh[] = [];
  const centers: THREE.Vector3[] = [];
  for (let c = 0; c < chunks; c++) {
    const list = perChunk[c]!;
    if (!list.length) continue;
    const im = new THREE.InstancedMesh(geo, gradMat, list.length);
    list.forEach((m, i) => { im.setMatrixAt(i, m); im.setColorAt(i, perTint[c]![i]!); });
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    im.frustumCulled = false;
    group.add(im);
    meshes.push(im);
    const ctr = new THREE.Vector3();
    list.forEach((m) => ctr.add(new THREE.Vector3().setFromMatrixPosition(m)));
    ctr.divideScalar(list.length);
    centers.push(ctr);
  }
  scope.track(geo);
  scope.add(group);

  // Seed heads for wheat (ear) and mustard (yellow 4-petal cluster) as second instanced quads.
  if (kind === 'wheat' || kind === 'mustard') {
    const headGeo = new THREE.PlaneGeometry(kind === 'wheat' ? 0.09 : 0.16, kind === 'wheat' ? 0.22 : 0.16);
    headGeo.translate(0, 0.11, 0);
    const headTex = kind === 'mustard' ? petalTex() : null;
    if (headTex) scope.track(headTex);
    const headMat = new THREE.MeshStandardMaterial({
      map: headTex,
      color: kind === 'wheat' ? '#d9b96a' : '#f2c21b',
      alphaTest: kind === 'mustard' ? 0.4 : 0,
      side: THREE.DoubleSide, roughness: 0.8,
    });
    scope.track(headMat);
    if (headMat.map) scope.track(headMat.map);
    scope.track(headGeo);
    const hm: THREE.Matrix4[] = [];
    const hc: THREE.Color[] = [];
    const c = new THREE.Color();
    for (const list of perChunk) {
      for (let i = 0; i < list.length; i += 3) {
        const p = new THREE.Vector3().setFromMatrixPosition(list[i]!);
        const hq = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rnd() * Math.PI * 2, 0));
        hm.push(new THREE.Matrix4().compose(
          new THREE.Vector3(p.x, p.y + H * 0.85, p.z), hq, new THREE.Vector3(1, 1, 1)));
        hc.push(c.set(kind === 'wheat' ? '#d9b96a' : '#f2c21b').clone().offsetHSL(0, 0, (rnd() - 0.5) * 0.08));
      }
    }
    if (hm.length) {
      const him = new THREE.InstancedMesh(headGeo, headMat, hm.length);
      hm.forEach((m, i) => { him.setMatrixAt(i, m); him.setColorAt(i, hc[i]!); });
      him.instanceMatrix.needsUpdate = true;
      if (him.instanceColor) him.instanceColor.needsUpdate = true;
      him.frustumCulled = false;
      group.add(him);
      meshes.push(him);
    }
  }

  const full: number[] = meshes.map((m) => m.count);
  scope.onUpdate((_t, _dt, focus) => {
    wind.tick(_t);
    // Distance thinning: far chunks draw fewer instances (mesh.count is a cheap prefix cut;
    // blades were interleaved so a prefix is a fair sparse sample).
    for (let i = 0; i < meshes.length; i++) {
      const d = focus.distanceTo(centers[i] ?? focus);
      const f = d > 55 ? 0.25 : d > 38 ? 0.5 : d > 24 ? 0.75 : 1;
      meshes[i]!.count = Math.max(1, Math.floor(full[i]! * f));
    }
  });

  const tris = Math.round(placed * 6 + (kind === 'wheat' || kind === 'mustard' ? placed / 3 * 2 : 0));
  return {
    object: group,
    dispose: () => { scope.scene.remove(group); },
    stats: { instances: placed, tris, calls: meshes.length },
  };
}
