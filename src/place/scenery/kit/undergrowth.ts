import * as THREE from 'three';
import { KitScope, KitHandle } from './scope.ts';
import { leafClusterTex, petalTex, grainBump } from './textures.ts';
import { makeWind } from './wind.ts';
import { fbm3 } from '../../../noise.ts';

export interface ScatterOpts {
  count: number;
  seed?: number;
  heightAt: (x: number, z: number) => number;
  spread?: number;
  area?: (x: number, z: number) => number;
}

function scatterPos(
  scope: KitScope, o: ScatterOpts, salt: number,
): { p: THREE.Vector3; s: number; ry: number }[] {
  const rnd = scope.rng((o.seed ?? 1) * 17 + salt);
  const out: { p: THREE.Vector3; s: number; ry: number }[] = [];
  let guard = 0;
  const spread = o.spread ?? 44;
  while (out.length < o.count && guard++ < o.count * 30) {
    const x = (rnd() - 0.5) * 2 * spread;
    const z = (rnd() - 0.5) * 2 * spread;
    if (o.area && rnd() > o.area(x, z)) continue;
    out.push({ p: new THREE.Vector3(x, o.heightAt(x, z), z), s: 0.7 + rnd() * 0.7, ry: rnd() * Math.PI * 2 });
  }
  return out;
}

/** Rounded shrubs: squashed icosahedron core + instanced leaf quads anchored on its shell. */
export function bush(scope: KitScope, o: ScatterOpts & { tint?: [string, string]; size?: number }): KitHandle {
  const rnd = scope.rng((o.seed ?? 2) * 31 + 101);
  const group = new THREE.Group();
  const spots = scatterPos(scope, o, 5);
  const wind = makeWind(0.8);
  const leafTex = leafClusterTex(77);
  scope.track(leafTex);

  const coreGeo = new THREE.IcosahedronGeometry(0.55, 1);
  {
    const pp = coreGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pp.count; i++) {
      const n = 1 + (fbm3(pp.getX(i) * 2, pp.getY(i) * 2, pp.getZ(i) * 2, 2) - 0.5) * 0.5;
      pp.setXYZ(i, pp.getX(i) * n, pp.getY(i) * n * 0.72, pp.getZ(i) * n);
    }
    coreGeo.computeVertexNormals();
  }
  scope.track(coreGeo);
  const coreMat = new THREE.MeshStandardMaterial({ color: '#2f5b2e', roughness: 0.95 });
  scope.track(coreMat);
  const size = o.size ?? 1;
  const coreM = spots.map((s) => new THREE.Matrix4().compose(
    s.p.clone().add(new THREE.Vector3(0, 0.28 * size * s.s, 0)),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(0, s.ry, 0)),
    new THREE.Vector3(size * s.s, size * s.s, size * s.s)));
  const cores = new THREE.InstancedMesh(coreGeo, coreMat, Math.max(1, coreM.length));
  cores.count = coreM.length;
  coreM.forEach((m, i) => cores.setMatrixAt(i, m));
  cores.instanceMatrix.needsUpdate = true;
  cores.castShadow = true; cores.receiveShadow = true;
  group.add(cores);

  const quad = new THREE.PlaneGeometry(1, 1);
  scope.track(quad);
  const leafMat = new THREE.MeshStandardMaterial({
    map: leafTex, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.85,
    emissive: '#2c3d1c', emissiveMap: leafTex, emissiveIntensity: 0.5,
  });
  leafMat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = wind.uniforms.uTime;
    sh.uniforms.uWind = wind.uniforms.uWind;
    sh.vertexShader = `uniform float uTime;uniform float uWind;\n` + sh.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      { vec4 wp0 = instanceMatrix * vec4(0.0,0.0,0.0,1.0);
        float ph = wp0.x * 2.3 + wp0.z * 1.9;
        transformed.x += sin(uTime * 2.0 + ph) * 0.03 * uWind;
        transformed.z += cos(uTime * 1.7 + ph) * 0.03 * uWind; }`,
    );
  };
  leafMat.customProgramCacheKey = () => 'bush-leaf';
  scope.track(leafMat);
  const cA = new THREE.Color(o.tint?.[0] ?? '#35703a'), cB = new THREE.Color(o.tint?.[1] ?? '#6fae5a');
  const lm: THREE.Matrix4[] = [], lc: THREE.Color[] = [];
  const zAxis = new THREE.Vector3(0, 0, 1);
  for (const s of spots) {
    const n = 26;
    for (let i = 0; i < n; i++) {
      const th = rnd() * Math.PI * 2, ph2 = Math.acos(2 * rnd() - 1);
      const rr = 0.55 * size * s.s * (0.85 + rnd() * 0.3);
      const off = new THREE.Vector3(Math.sin(ph2) * Math.cos(th), Math.abs(Math.cos(ph2)) * 0.72, Math.sin(ph2) * Math.sin(th)).multiplyScalar(rr);
      const wp = s.p.clone().add(new THREE.Vector3(0, 0.3 * size * s.s, 0)).add(off);
      const out = off.clone().normalize();
      const q = new THREE.Quaternion().setFromUnitVectors(zAxis, out);
      q.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, rnd() * Math.PI * 2)));
      const sc = 0.32 * (0.7 + rnd() * 0.7) * size * s.s;
      lm.push(new THREE.Matrix4().compose(wp, q, new THREE.Vector3(sc, sc, sc)));
      lc.push(cA.clone().lerp(cB, rnd()).multiplyScalar(0.7 + 0.5 * (out.y * 0.5 + 0.5)));
    }
  }
  const leaves = new THREE.InstancedMesh(quad, leafMat, lm.length);
  lm.forEach((m, i) => { leaves.setMatrixAt(i, m); leaves.setColorAt(i, lc[i]!); });
  leaves.instanceMatrix.needsUpdate = true;
  if (leaves.instanceColor) leaves.instanceColor.needsUpdate = true;
  group.add(leaves);
  scope.add(group);
  scope.onUpdate((t) => wind.tick(t));
  return {
    object: group, dispose: () => { scope.scene.remove(group); },
    stats: { calls: 2, tris: coreM.length * 80 + lm.length * 2, instances: spots.length },
  };
}

/** Low drifts of small blossoms: stem-cross quads with petal heads. */
export function flowers(scope: KitScope, o: ScatterOpts & { colors?: string[] }): KitHandle {
  const rnd = scope.rng((o.seed ?? 3) * 41 + 7);
  const group = new THREE.Group();
  const spots = scatterPos(scope, o, 9);
  const petals = petalTex();
  scope.track(petals);
  const stemMat = new THREE.MeshStandardMaterial({ color: '#3e6b2f', roughness: 0.9 });
  scope.track(stemMat);
  const stemGeo = new THREE.PlaneGeometry(0.05, 0.3);
  stemGeo.translate(0, 0.15, 0);
  scope.track(stemGeo);
  const headGeo = new THREE.PlaneGeometry(0.14, 0.14);
  headGeo.translate(0, 0.32, 0);
  scope.track(headGeo);
  const headMat = new THREE.MeshStandardMaterial({ map: petals, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.7, emissive: '#5a4a10', emissiveMap: petals, emissiveIntensity: 0.4 });
  scope.track(headMat);
  const cols = (o.colors ?? ['#e84a5f', '#f2a33a', '#f5f0e1', '#c8443a']).map((c) => new THREE.Color(c));
  const sm: THREE.Matrix4[] = [], hm: THREE.Matrix4[] = [], hc: THREE.Color[] = [];
  for (const s of spots) {
    for (let i = 0; i < 5; i++) {
      const px = s.p.x + (rnd() - 0.5) * 0.8 * s.s;
      const pz = s.p.z + (rnd() - 0.5) * 0.8 * s.s;
      const py = o.heightAt(px, pz);
      const h = 0.22 + rnd() * 0.2;
      const ry = rnd() * Math.PI;
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0));
      sm.push(new THREE.Matrix4().compose(new THREE.Vector3(px, py, pz), q, new THREE.Vector3(1, h / 0.3, 1)));
      const hq = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.3 + rnd() * 0.6, ry, 0));
      hm.push(new THREE.Matrix4().compose(new THREE.Vector3(px, py, pz), hq, new THREE.Vector3(1, 1, 1).multiplyScalar(0.7 + rnd() * 0.7)));
      hc.push(cols[Math.floor(rnd() * cols.length)]!);
    }
  }
  const si = new THREE.InstancedMesh(stemGeo, stemMat, sm.length);
  sm.forEach((m, i) => si.setMatrixAt(i, m));
  si.instanceMatrix.needsUpdate = true;
  group.add(si);
  const hi = new THREE.InstancedMesh(headGeo, headMat, hm.length);
  hm.forEach((m, i) => { hi.setMatrixAt(i, m); hi.setColorAt(i, hc[i]!); });
  hi.instanceMatrix.needsUpdate = true;
  if (hi.instanceColor) hi.instanceColor.needsUpdate = true;
  group.add(hi);
  scope.add(group);
  return {
    object: group, dispose: () => { scope.scene.remove(group); },
    stats: { calls: 2, tris: sm.length * 2 + hm.length * 2, instances: hm.length },
  };
}

/** Noise-displaced boulders; moss option tints upward faces green. */
export function rocks(scope: KitScope, o: ScatterOpts & { moss?: boolean; tint?: string }): KitHandle {
  const rnd = scope.rng((o.seed ?? 4) * 53 + 3);
  const group = new THREE.Group();
  const spots = scatterPos(scope, o, 13);
  const bump = grainBump(15, 128, 90);
  scope.track(bump);
  // 3 seeded variants share one InstancedMesh each.
  const geos: THREE.BufferGeometry[] = [];
  for (let v = 0; v < 3; v++) {
    const g = new THREE.IcosahedronGeometry(0.6, 1);
    const pp = g.attributes.position as THREE.BufferAttribute;
    const jx = rnd() * 9, jy = rnd() * 9;
    const colArr = new Float32Array(pp.count * 3);
    const c = new THREE.Color();
    for (let i = 0; i < pp.count; i++) {
      const x = pp.getX(i), y = pp.getY(i), z = pp.getZ(i);
      const n = 1 + (fbm3(x * 1.8 + jx, y * 1.8 + jy, z * 1.8, 3) - 0.5) * 0.7;
      pp.setXYZ(i, x * n, y * n * 0.62, z * n);
      const up = Math.max(0, y / 0.6);
      if (o.moss) c.set(o.tint ?? '#8a7a66').lerp(new THREE.Color('#4a6b35'), up * up * 0.75);
      else c.set(o.tint ?? '#8a7a66').multiplyScalar(0.9 + (n - 1) * 0.8);
      colArr[i * 3] = c.r; colArr[i * 3 + 1] = c.g; colArr[i * 3 + 2] = c.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(colArr, 3));
    g.computeVertexNormals();
    scope.track(g);
    geos.push(g);
  }
  const rockMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, bumpMap: bump, bumpScale: 0.5 });
  scope.track(rockMat);
  const buckets: THREE.Matrix4[][] = [[], [], []];
  spots.forEach((s, i) => {
    buckets[i % 3]!.push(new THREE.Matrix4().compose(
      s.p.clone().add(new THREE.Vector3(0, -0.08, 0)),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0, s.ry, 0)),
      new THREE.Vector3(s.s * (0.5 + rnd()), s.s * (0.4 + rnd() * 0.7), s.s * (0.5 + rnd()))));
  });
  let tris = 0;
  buckets.forEach((list, v) => {
    if (!list.length) return;
    const im = new THREE.InstancedMesh(geos[v]!, rockMat, list.length);
    list.forEach((m, i) => im.setMatrixAt(i, m));
    im.instanceMatrix.needsUpdate = true;
    im.castShadow = true; im.receiveShadow = true;
    group.add(im);
    tris += list.length * 80;
  });
  scope.add(group);
  return {
    object: group, dispose: () => { scope.scene.remove(group); },
    stats: { calls: 3, tris, instances: spots.length },
  };
}

/** Tall thin reeds for water edges: tapered blades with seed heads, swaying. */
export function reeds(scope: KitScope, o: ScatterOpts & { tint?: [string, string] }): KitHandle {
  const rnd = scope.rng((o.seed ?? 5) * 61 + 11);
  const group = new THREE.Group();
  const spots = scatterPos(scope, o, 17);
  const wind = makeWind(1.2);
  const blade = new THREE.PlaneGeometry(0.07, 1.3, 1, 3);
  {
    const pp = blade.attributes.position as THREE.BufferAttribute;
    const uvA = blade.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < pp.count; i++) {
      const f = uvA.getY(i);
      pp.setZ(i, f * f * 0.3);
    }
    blade.computeVertexNormals();
  }
  scope.track(blade);
  const mat = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.85 });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = wind.uniforms.uTime;
    sh.uniforms.uWind = wind.uniforms.uWind;
    sh.vertexShader = `uniform float uTime;uniform float uWind;varying float vH;\n` + sh.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      vH = uv.y;
      { vec4 wp0 = instanceMatrix * vec4(0.0,0.0,0.0,1.0);
        float ph = wp0.x * 1.9 + wp0.z * 2.1;
        float bw = uv.y * uv.y;
        transformed.x += sin(uTime * 1.9 + ph) * 0.1 * uWind * bw;
        transformed.z += cos(uTime * 1.5 + ph) * 0.06 * uWind * bw; }`,
    );
    sh.fragmentShader = `varying float vH;\n` + sh.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      diffuseColor.rgb *= mix(0.5, 1.3, vH);`,
    );
  };
  mat.customProgramCacheKey = () => 'reed-wind';
  scope.track(mat);
  const headGeo = new THREE.CapsuleGeometry(0.035, 0.22, 3, 6);
  scope.track(headGeo);
  const headMat = new THREE.MeshStandardMaterial({ color: '#6b4a2a', roughness: 0.95 });
  scope.track(headMat);
  const cA = new THREE.Color(o.tint?.[0] ?? '#3f7038'), cB = new THREE.Color(o.tint?.[1] ?? '#7aa653');
  const bm: THREE.Matrix4[] = [], bc: THREE.Color[] = [], hm: THREE.Matrix4[] = [];
  for (const s of spots) {
    for (let i = 0; i < 4; i++) {
      const px = s.p.x + (rnd() - 0.5) * 0.7, pz = s.p.z + (rnd() - 0.5) * 0.7;
      const py = o.heightAt(px, pz);
      const h = 0.9 + rnd() * 0.6;
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler((rnd() - 0.5) * 0.14, rnd() * Math.PI, (rnd() - 0.5) * 0.14));
      bm.push(new THREE.Matrix4().compose(new THREE.Vector3(px, py + h / 2 - 0.05, pz), q, new THREE.Vector3(1.4, h / 1.3, 1)));
      bc.push(cA.clone().lerp(cB, rnd()));
      hm.push(new THREE.Matrix4().compose(new THREE.Vector3(px, py + h - 0.12, pz), q, new THREE.Vector3(1, 1, 1)));
    }
  }
  const bi = new THREE.InstancedMesh(blade, mat, bm.length);
  bm.forEach((m, i) => { bi.setMatrixAt(i, m); bi.setColorAt(i, bc[i]!); });
  bi.instanceMatrix.needsUpdate = true;
  if (bi.instanceColor) bi.instanceColor.needsUpdate = true;
  group.add(bi);
  const hi = new THREE.InstancedMesh(headGeo, headMat, hm.length);
  hm.forEach((m, i) => hi.setMatrixAt(i, m));
  hi.instanceMatrix.needsUpdate = true;
  group.add(hi);
  scope.add(group);
  scope.onUpdate((t) => wind.tick(t));
  return {
    object: group, dispose: () => { scope.scene.remove(group); },
    stats: { calls: 2, tris: bm.length * 6 + hm.length * 36, instances: bm.length },
  };
}
