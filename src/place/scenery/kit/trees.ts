import * as THREE from 'three';
import { KitScope, KitHandle, mergeGeos } from './scope.ts';
import { leafClusterTex, frondTex, barkBump, barkColorTex } from './textures.ts';
import { makeWind } from './wind.ts';

export type Species =
  'peepal' | 'banyan' | 'khejri' | 'eucalyptus' | 'figRubber'
  | 'betelPalm' | 'treeFern' | 'bamboo' | 'mango';

export interface Placement { x: number; z: number; y?: number; s?: number; ry?: number }

interface Spec {
  h: number; r: number; depth: number; kids: [number, number];
  spread: number; lenDecay: number; radDecay: number;
  bark: string; leaf: [string, string]; leafSize: number;
  perTip: [number, number]; canopyR: number; flatTop?: boolean;
}

const SPECS: Record<Species, Spec> = {
  peepal: { h: 4.6, r: 0.34, depth: 4, kids: [2, 3], spread: 0.62, lenDecay: 0.68, radDecay: 0.62, bark: '#6b4a30', leaf: ['#3f7a3a', '#69a84f'], leafSize: 0.85, perTip: [20, 26], canopyR: 0.36 },
  banyan: { h: 3.6, r: 0.42, depth: 4, kids: [2, 3], spread: 0.78, lenDecay: 0.7, radDecay: 0.64, bark: '#6e5138', leaf: ['#2f6e35', '#5da24e'], leafSize: 0.9, perTip: [22, 28], canopyR: 0.38 },
  khejri: { h: 3.4, r: 0.26, depth: 4, kids: [2, 3], spread: 0.85, lenDecay: 0.66, radDecay: 0.6, bark: '#5a4230', leaf: ['#5a7a3a', '#8aa653'], leafSize: 0.5, perTip: [18, 24], canopyR: 0.34, flatTop: true },
  eucalyptus: { h: 7.2, r: 0.3, depth: 3, kids: [2, 3], spread: 0.42, lenDecay: 0.62, radDecay: 0.6, bark: '#a8977f', leaf: ['#4a7a5a', '#7aa683'], leafSize: 0.6, perTip: [16, 22], canopyR: 0.4 },
  figRubber: { h: 4.2, r: 0.4, depth: 4, kids: [2, 3], spread: 0.66, lenDecay: 0.68, radDecay: 0.62, bark: '#5f4632', leaf: ['#3a8038', '#66b352'], leafSize: 1.35, perTip: [20, 26], canopyR: 0.38 },
  betelPalm: { h: 7.5, r: 0.16, depth: 0, kids: [0, 0], spread: 0, lenDecay: 0, radDecay: 0, bark: '#7a6a52', leaf: ['#3a7a3a', '#6aaa4f'], leafSize: 1, perTip: [0, 0], canopyR: 0 },
  treeFern: { h: 1.6, r: 0.14, depth: 0, kids: [0, 0], spread: 0, lenDecay: 0, radDecay: 0, bark: '#4e3a26', leaf: ['#3a7a3f', '#6cab55'], leafSize: 1, perTip: [0, 0], canopyR: 0 },
  bamboo: { h: 6.5, r: 0.07, depth: 0, kids: [0, 0], spread: 0, lenDecay: 0, radDecay: 0, bark: '#7aa04e', leaf: ['#4a8a3f', '#7cbf5a'], leafSize: 0.5, perTip: [10, 14], canopyR: 0.3 },
  mango: { h: 4.0, r: 0.32, depth: 4, kids: [2, 3], spread: 0.7, lenDecay: 0.68, radDecay: 0.62, bark: '#5c4530', leaf: ['#2c6b30', '#5da24e'], leafSize: 0.85, perTip: [22, 28], canopyR: 0.38 },
};

interface Tip { p: THREE.Vector3; dir: THREE.Vector3 }
interface Spot { p: THREE.Vector3; out: THREE.Vector3; shade: number }

function limb(from: THREE.Vector3, dir: THREE.Vector3, len: number, r0: number, r1: number): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r1, r0, len, 5, 1, true);
  g.translate(0, len / 2, 0);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize()));
  g.translate(from.x, from.y, from.z);
  return g;
}

function grow(
  rnd: () => number, p: THREE.Vector3, dir: THREE.Vector3, len: number, r: number,
  depth: number, spec: Spec, wood: THREE.BufferGeometry[], tips: Tip[], anchors: Tip[], gnarl: number,
): void {
  // Slight mid-jitter so limbs are not laser straight (khejri twists hardest).
  const side = new THREE.Vector3(rnd() - 0.5, (rnd() - 0.5) * 0.4, rnd() - 0.5).multiplyScalar(gnarl);
  const mid = p.clone().addScaledVector(dir, len * 0.5).addScaledVector(side, len * 0.12);
  const end = p.clone().addScaledVector(dir, len).addScaledVector(side, len * 0.2);
  const d1 = mid.clone().sub(p).normalize(), d2 = end.clone().sub(mid).normalize();
  wood.push(limb(p, d1, len * 0.52, r, r * 0.8));
  wood.push(limb(mid, d2, len * 0.52, r * 0.8, r * spec.radDecay));
  // Every segment end is a branch tip foliage may anchor to: canopy then clothes
  // the limbs instead of floating past their ends.
  anchors.push({ p: mid, dir: d1 }, { p: end, dir: d2 });
  if (depth <= 0 || r < 0.015) { tips.push({ p: end, dir: d2 }); return; }
  const n = spec.kids[0] + Math.floor(rnd() * (spec.kids[1] - spec.kids[0] + 1));
  for (let i = 0; i < n; i++) {
    const ax = new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).cross(d2);
    if (ax.lengthSq() < 1e-4) ax.set(1, 0, 0);
    ax.normalize();
    const nd = d2.clone().applyAxisAngle(ax, spec.spread * (0.5 + rnd() * 0.7));
    nd.y = Math.abs(nd.y) * 0.9 + 0.12; // buds reach up
    nd.normalize();
    grow(rnd, end, nd, len * spec.lenDecay * (0.85 + rnd() * 0.3), r * spec.radDecay, depth - 1, spec, wood, tips, anchors, gnarl);
  }
}

function spotsAround(
  rnd: () => number, tips: Tip[], anchors: Tip[], spec: Spec, center: THREE.Vector3, maxR: number,
): { spots: Spot[]; maxGap: number } {
  const spots: Spot[] = [];
  let maxGap = 0;
  const pushSpot = (p: THREE.Vector3, anchorDist: number): void => {
    maxGap = Math.max(maxGap, anchorDist);
    const out = p.clone().sub(center);
    if (out.lengthSq() < 1e-6) out.set(0, 1, 0);
    out.normalize();
    const depthShade = 0.55 + 0.45 * Math.min(1, anchorDist / maxR); // darker core
    const underShade = 0.62 + 0.38 * (out.y * 0.5 + 0.5); // darker underside
    spots.push({ p, out, shade: depthShade * underShade });
  };
  for (const t of tips) {
    const n = spec.perTip[0] + Math.floor(rnd() * (spec.perTip[1] - spec.perTip[0] + 1));
    for (let i = 0; i < n; i++) {
      // Every quad stays inside canopyR of its own tip: the 0.4 m anchor rule holds by construction.
      const off = new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5);
      if (off.lengthSq() > 0.25) off.setLength(0.5);
      off.setLength(rnd() * maxR);
      if (spec.flatTop) off.y *= 0.4;
      pushSpot(t.p.clone().add(off), off.length());
    }
    // Inner fill: a smaller cluster tucked back along the branch so the canopy
    // joins the limb instead of floating past it. Still within 0.4 m of the tip.
    const inner = t.p.clone().addScaledVector(t.dir, -0.15);
    const m = Math.floor(n / 2);
    for (let i = 0; i < m; i++) {
      const off = new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5);
      if (off.lengthSq() > 0.25) off.setLength(0.5);
      off.setLength(rnd() * maxR * 0.65);
      if (spec.flatTop) off.y *= 0.4;
      pushSpot(inner.clone().add(off), 0.15 + off.length());
    }
  }
  // Mid-limb dressing: sparse small clusters at interior segment ends so long
  // limbs are clothed, not bare. Radius keeps every quad within 0.4 m of its anchor.
  for (const a of anchors) {
    if (tips.some((t) => t.p.distanceToSquared(a.p) < 0.0025)) continue;
    // Low anchors face the ground (canopy centre is above them): dressing them
    // makes thin floating streaks on the trunk. Only dress the upper tree.
    if (a.p.y < spec.h * 0.35) continue;
    if (rnd() < 0.45) continue;
    const n = 4 + Math.floor(rnd() * 4);
    for (let i = 0; i < n; i++) {
      const off = new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5);
      if (off.lengthSq() > 0.25) off.setLength(0.5);
      off.setLength(rnd() * maxR * 0.7);
      if (spec.flatTop) off.y *= 0.4;
      pushSpot(a.p.clone().add(off), off.length());
    }
  }
  return { spots, maxGap };
}

export function tree(scope: KitScope, species: Species, placements: Placement[]): KitHandle {
  const spec = SPECS[species];
  const group = new THREE.Group();
  const rnd = scope.rng(species.length * 977 + 13);
  const wind = makeWind(0.7);
  const leafTex = leafClusterTex(species.length * 31 + 5);
  scope.track(leafTex);
  const barkBumpTex = barkBump();
  scope.track(barkBumpTex);

  interface Variant { wood: THREE.BufferGeometry[]; spots: Spot[]; tips: Tip[]; anchors: Tip[]; maxGap: number }
  const variants: Variant[] = [];
  // Two seeded variants per species: same spec, different dice.
  for (let v = 0; v < 2; v++) {
    const vrnd = scope.rng(species.length * 131 + v * 7919 + 1);
    const wood: THREE.BufferGeometry[] = [];
    const tips: Tip[] = [];
    const anchors: Tip[] = [];
    const gnarl = species === 'khejri' ? 1.6 : 0.7;
    if (spec.depth > 0) {
      // Flared root collar on every recursive tree.
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + vrnd();
        const f = new THREE.ConeGeometry(spec.r * 0.55, spec.r * 3.2, 4);
        f.translate(0, spec.r * 1.6, 0);
        f.applyQuaternion(new THREE.Quaternion().setFromEuler(new THREE.Euler(0.5, 0, 0)));
        f.applyQuaternion(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, a, 0)));
        wood.push(f);
      }
      // First limb is a trunk stub (~1/3 of height): branches start low so the
      // canopy clothes the tree instead of perching on a bare pole.
      const stub = spec.h * (spec.depth >= 4 ? 0.3 : 0.42) * (0.9 + vrnd() * 0.2);
      grow(vrnd, new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 1, 0),
        stub, spec.r, spec.depth, spec, wood, tips, anchors, gnarl);
      if (species === 'banyan') {
        // Aerial prop roots: thin drops from mid limbs to the ground.
        for (let i = 2; i < wood.length && i < 14; i += 2) {
          const wp = (wood[i]!.attributes.position as THREE.BufferAttribute);
          const bx = (wp.getX(0) + wp.getX(wp.count - 1)) / 2;
          const by = Math.max(1.2, (wp.getY(0) + wp.getY(wp.count - 1)) / 2);
          const bz = (wp.getZ(0) + wp.getZ(wp.count - 1)) / 2;
          if (by < 1.4) continue;
          const root = new THREE.CylinderGeometry(0.03, 0.05, by, 4, 1, true);
          root.translate(bx, by / 2, bz);
          wood.push(root);
        }
      }
      if (species === 'figRubber') {
        // Buttress fins: thin tall triangles radiating from the base.
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * Math.PI * 2 + vrnd() * 0.5;
          const fin = new THREE.BoxGeometry(0.1, spec.r * 4, spec.r * 2.2, 1, 4, 1);
          fin.translate(0, spec.r * 2, spec.r * 1.1);
          const fp = fin.attributes.position as THREE.BufferAttribute;
          for (let k = 0; k < fp.count; k++) fp.setZ(k, fp.getZ(k) * (1 - fp.getY(k) / (spec.r * 4)) ** 1.8);
          fin.applyQuaternion(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, a, 0)));
          wood.push(fin);
        }
      }
    }
    const center = new THREE.Vector3();
    for (const t of tips) center.add(t.p);
    if (tips.length) center.divideScalar(tips.length);
    const built = spec.depth > 0
      ? spotsAround(vrnd, tips, anchors, spec, center, Math.min(0.38, spec.canopyR))
      : { spots: [] as Spot[], maxGap: 0 };
    variants.push({ wood, spots: built.spots, tips, anchors, maxGap: built.maxGap });
  }

  const barkMap = barkColorTex(spec.bark, species.length * 17 + 3);
  barkMap.repeat.set(3, 2);
  scope.track(barkMap);
  const barkMat = new THREE.MeshStandardMaterial({
    color: '#ffffff', roughness: 0.9, metalness: 0,
    map: barkMap, bumpMap: barkBumpTex, bumpScale: 0.6,
  });
  scope.track(barkMat);
  // Eucalyptus sheds in plates: pale trunk, no dark crevices.
  if (species === 'eucalyptus') { barkMat.bumpScale = 0.15; barkMat.roughness = 0.6; }

  const leafMat = new THREE.MeshStandardMaterial({
    map: leafTex, alphaTest: 0.42, side: THREE.DoubleSide,
    roughness: species === 'figRubber' ? 0.45 : 0.8, metalness: 0,
    emissive: '#33431f', emissiveMap: leafTex, emissiveIntensity: 0.55,
  });
  leafMat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = wind.uniforms.uTime;
    sh.uniforms.uWind = wind.uniforms.uWind;
    sh.vertexShader = `uniform float uTime;uniform float uWind;\n` + sh.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      {
        vec4 wp0 = instanceMatrix * vec4(0.0,0.0,0.0,1.0);
        float ph = wp0.x * 2.1 + wp0.z * 1.3 + wp0.y;
        transformed.x += sin(uTime * 1.8 + ph) * 0.05 * uWind;
        transformed.z += cos(uTime * 1.4 + ph * 1.2) * 0.04 * uWind;
        transformed.y += sin(uTime * 2.3 + ph * 0.7) * 0.02 * uWind;
      }`,
    );
    // Light translucency: leaves facing away from the sun pass some light through.
    sh.fragmentShader = `uniform vec3 uSunDir;\n` + sh.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
      {
        vec3 nrm = normalize(vNormal);
        float back = clamp(dot(nrm, -normalize(uSunDir)) * 0.5 + 0.5, 0.0, 1.0);
        totalEmissiveRadiance *= (0.55 + 0.9 * back);
      }`,
    );
    sh.uniforms.uSunDir = { value: new THREE.Vector3(-0.5, 0.35, 0.25) };
  };
  leafMat.customProgramCacheKey = () => `leaf-${species}`;
  scope.track(leafMat);

  const quad = new THREE.PlaneGeometry(1, 1);
  scope.track(quad);
  let calls = 0, tris = 0, maxGap = 0;
  const cA = new THREE.Color(spec.leaf[0]), cB = new THREE.Color(spec.leaf[1]);

  // Crown-form species skip recursion: fronds and culms instead.
  if (spec.depth === 0) {
    buildCrown(scope, group, species, placements, leafTex, barkBumpTex, wind, (c: number) => { calls += c; }, (t: number) => { tris += t; });
  } else {
    const perVariant: Placement[][] = [[], []];
    placements.forEach((p, i) => perVariant[i % 2]!.push(p));
    const toMatrix = (p: Placement): THREE.Matrix4 =>
      new THREE.Matrix4().compose(
        new THREE.Vector3(p.x, p.y ?? 0, p.z),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(0, p.ry ?? rnd() * Math.PI * 2, 0)),
        new THREE.Vector3(p.s ?? 1, (p.s ?? 1) * (0.92 + rnd() * 0.16), p.s ?? 1));
    for (let v = 0; v < 2; v++) {
      const list = perVariant[v]!;
      const geo = mergeGeos(variants[v]!.wood.map((g) => g.clone()));
      scope.track(geo);
      if (list.length) {
        const im = new THREE.InstancedMesh(geo, barkMat, Math.max(1, list.length));
        im.count = list.length;
        list.forEach((p, i) => im.setMatrixAt(i, toMatrix(p)));
        im.instanceMatrix.needsUpdate = true;
        im.castShadow = true; im.receiveShadow = true;
        group.add(im); calls++;
        tris += Math.round((geo.index ? geo.index.count : geo.attributes.position!.count) / 3 * list.length);
      }
    }
    // One leaf InstancedMesh per species across both variants.
    const mats: THREE.Matrix4[] = [];
    const cols: THREE.Color[] = [];
    const zAxis = new THREE.Vector3(0, 0, 1);
    placements.forEach((p, pi) => {
      const M = toMatrix(p);
      const spots = variants[pi % 2]!.spots;
      maxGap = Math.max(maxGap, variants[pi % 2]!.maxGap);
      for (const s of spots) {
        const wp = s.p.clone().applyMatrix4(M);
        const wo = s.out.clone().transformDirection(M);
        const q = new THREE.Quaternion().setFromUnitVectors(zAxis, wo);
        q.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, rnd() * Math.PI * 2)));
        const sc = spec.leafSize * (0.7 + rnd() * 0.6);
        // Eucalyptus leaves hang: tip the quad downward.
        if (species === 'eucalyptus') q.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0.7, 0, 0)));
        mats.push(new THREE.Matrix4().compose(wp, q, new THREE.Vector3(sc, sc, sc)));
        cols.push(cA.clone().lerp(cB, rnd()).multiplyScalar(s.shade * 1.25));
      }
    });
    if (mats.length) {
      const im = new THREE.InstancedMesh(quad, leafMat, mats.length);
      mats.forEach((m, i) => { im.setMatrixAt(i, m); im.setColorAt(i, cols[i]!); });
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      group.add(im); calls++;
      tris += mats.length * 2;
    }
  }

  scope.add(group);
  scope.onUpdate((t) => wind.tick(t));
  return {
    object: group, dispose: () => { scope.scene.remove(group); },
    stats: { calls, tris, maxGap: Math.round(maxGap * 1000) / 1000, instances: placements.length },
  };
}

/** Palms, tree ferns and bamboo: shared frond/culm geos, instanced per placement. */
function buildCrown(
  scope: KitScope, group: THREE.Group, species: Species, placements: Placement[],
  leafTex: THREE.Texture, bump: THREE.Texture, wind: { uniforms: { uTime: { value: number }; uWind: { value: number } } },
  addCalls: (n: number) => void, addTris: (n: number) => void,
): void {
  const rnd = scope.rng(500 + species.length);
  const spec = SPECS[species];
  const barkMat = new THREE.MeshStandardMaterial({ color: spec.bark, roughness: 0.85, bumpMap: bump, bumpScale: 0.4 });
  scope.track(barkMat);

  if (species === 'bamboo') {
    // Clump of culms; leaf quads anchored at nodes along the top third (gap holds by construction).
    const culm = new THREE.CylinderGeometry(0.045, 0.07, spec.h, 6, 4, true);
    culm.translate(0, spec.h / 2, 0);
    scope.track(culm);
    const quad = new THREE.PlaneGeometry(1, 1);
    scope.track(quad);
    const leafMat = new THREE.MeshStandardMaterial({ map: leafTex, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.8, emissive: '#2c3d1c', emissiveMap: leafTex, emissiveIntensity: 0.5 });
    scope.track(leafMat);
    const culmM: THREE.Matrix4[] = [];
    const leafM: THREE.Matrix4[] = [];
    const leafC: THREE.Color[] = [];
    const cA = new THREE.Color(spec.leaf[0]), cB = new THREE.Color(spec.leaf[1]);
    for (const p of placements) {
      const n = 7 + Math.floor(rnd() * 4);
      for (let i = 0; i < n; i++) {
        const a = rnd() * Math.PI * 2, rr = rnd() * 0.7;
        const bx = p.x + Math.cos(a) * rr, bz = p.z + Math.sin(a) * rr;
        const s = (p.s ?? 1) * (0.8 + rnd() * 0.45);
        const lean = 0.04 + rnd() * 0.08;
        culmM.push(new THREE.Matrix4().compose(
          new THREE.Vector3(bx, p.y ?? 0, bz),
          new THREE.Quaternion().setFromEuler(new THREE.Euler(lean * (rnd() - 0.5) * 4, rnd() * Math.PI, lean * (rnd() - 0.5) * 4)),
          new THREE.Vector3(s, s, s)));
        const topY = (p.y ?? 0) + spec.h * s * 0.72;
        const nn = spec.perTip[0] + Math.floor(rnd() * 4);
        for (let k = 0; k < nn; k++) {
          const t = 0.68 + rnd() * 0.3;
          const lp = new THREE.Vector3(bx + (rnd() - 0.5) * 0.5, (p.y ?? 0) + spec.h * s * t, bz + (rnd() - 0.5) * 0.5);
          const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.5 - rnd() * 0.5, rnd() * Math.PI * 2, 0));
          const sc = spec.leafSize * (0.7 + rnd() * 0.6);
          leafM.push(new THREE.Matrix4().compose(lp, q, new THREE.Vector3(sc, sc, sc)));
          leafC.push(cA.clone().lerp(cB, rnd()));
          void topY;
        }
      }
    }
    const ci = new THREE.InstancedMesh(culm, barkMat, culmM.length);
    culmM.forEach((m, i) => ci.setMatrixAt(i, m));
    ci.instanceMatrix.needsUpdate = true;
    ci.castShadow = true;
    group.add(ci); addCalls(1);
    addTris(culmM.length * 48);
    const li = new THREE.InstancedMesh(quad, leafMat, leafM.length);
    leafM.forEach((m, i) => { li.setMatrixAt(i, m); li.setColorAt(i, leafC[i]!); });
    li.instanceMatrix.needsUpdate = true;
    if (li.instanceColor) li.instanceColor.needsUpdate = true;
    group.add(li); addCalls(1);
    addTris(leafM.length * 2);
    return;
  }

  // betelPalm + treeFern: ringed trunk + radiating arched fronds.
  const tall = species === 'betelPalm';
  const trunkH = tall ? spec.h : spec.h;
  const trunkGeo = new THREE.CylinderGeometry(tall ? 0.13 : 0.12, 0.17, trunkH, 7, 6, true);
  trunkGeo.translate(0, trunkH / 2, 0);
  scope.track(trunkGeo);
  const frondGeo = new THREE.PlaneGeometry(0.85, tall ? 2.6 : 1.8, 1, 6);
  {
    const pp = frondGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pp.count; i++) {
      const y = pp.getY(i);
      const f = (y + frondGeo.parameters.height / 2) / frondGeo.parameters.height; // 0 base, 1 tip
      pp.setZ(i, f * f * (tall ? 1.5 : 1.0)); // +z is outward and down once tilted: arch droop
      pp.setX(i, pp.getX(i) * (1 - f * 0.75)); // taper to tip
    }
    frondGeo.computeVertexNormals();
  }
  scope.track(frondGeo);
  const frondMat = new THREE.MeshStandardMaterial({
    map: frondTex(), alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.75,
    emissive: '#2f4219', emissiveMap: frondTex(), emissiveIntensity: 0.5,
  });
  if (frondMat.map) scope.track(frondMat.map);
  if (frondMat.emissiveMap) scope.track(frondMat.emissiveMap);
  frondMat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = wind.uniforms.uTime;
    sh.uniforms.uWind = wind.uniforms.uWind;
    sh.vertexShader = `uniform float uTime;uniform float uWind;\n` + sh.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      {
        vec4 wp0 = instanceMatrix * vec4(0.0,0.0,0.0,1.0);
        float ph = wp0.x * 2.0 + wp0.z * 1.6;
        float bw = uv.y * uv.y;
        transformed.x += sin(uTime * 1.7 + ph) * 0.07 * uWind * bw;
        transformed.y += cos(uTime * 2.2 + ph) * 0.03 * uWind * bw;
      }`,
    );
  };
  frondMat.customProgramCacheKey = () => 'frond-wind';
  scope.track(frondMat);
  const trunkM: THREE.Matrix4[] = [];
  const frondM: THREE.Matrix4[] = [];
  const frondC: THREE.Color[] = [];
  const cA = new THREE.Color(spec.leaf[0]), cB = new THREE.Color(spec.leaf[1]);
  const nutM: THREE.Matrix4[] = [];
  for (const p of placements) {
    const s = p.s ?? 1;
    const lean = new THREE.Quaternion().setFromEuler(new THREE.Euler((rnd() - 0.5) * 0.1, 0, (rnd() - 0.5) * 0.1));
    trunkM.push(new THREE.Matrix4().compose(
      new THREE.Vector3(p.x, p.y ?? 0, p.z), lean, new THREE.Vector3(s, s, s)));
    const top = new THREE.Vector3(p.x, (p.y ?? 0) + trunkH * s, p.z);
    const nf = tall ? 10 : 9;
    for (let i = 0; i < nf; i++) {
      const a = (i / nf) * Math.PI * 2 + rnd() * 0.4;
      const tilt = (tall ? 0.55 : 0.8) + rnd() * 0.45;
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt, a, 0, 'YXZ'));
      const L = (tall ? 2.6 : 1.8) * s * (0.85 + rnd() * 0.3);
      // Frond plane is authored along +Y; rotate so it points outward, base at crown.
      const dir = new THREE.Vector3(0, 1, 0).applyQuaternion(q);
      const base = top.clone().addScaledVector(dir, 0.1);
      const m = new THREE.Matrix4().compose(base, q, new THREE.Vector3(1, L / (tall ? 2.6 : 1.8), 1));
      // Offset geometry origin to frond base: geometry spans -h/2..h/2, translate along dir.
      m.multiply(new THREE.Matrix4().makeTranslation(0, (tall ? 2.6 : 1.8) / 2, 0));
      frondM.push(m);
      frondC.push(cA.clone().lerp(cB, rnd()));
    }
    if (tall) for (let i = 0; i < 3; i++) {
      nutM.push(new THREE.Matrix4().compose(
        top.clone().add(new THREE.Vector3((rnd() - 0.5) * 0.5, -0.25, (rnd() - 0.5) * 0.5)),
        new THREE.Quaternion(), new THREE.Vector3(s, s, s)));
    }
  }
  const ti = new THREE.InstancedMesh(trunkGeo, barkMat, trunkM.length);
  trunkM.forEach((m, i) => ti.setMatrixAt(i, m));
  ti.instanceMatrix.needsUpdate = true;
  ti.castShadow = true; ti.receiveShadow = true;
  group.add(ti); addCalls(1);
  addTris(trunkM.length * 84);
  const fi = new THREE.InstancedMesh(frondGeo, frondMat, frondM.length);
  frondM.forEach((m, i) => { fi.setMatrixAt(i, m); fi.setColorAt(i, frondC[i]!); });
  fi.instanceMatrix.needsUpdate = true;
  if (fi.instanceColor) fi.instanceColor.needsUpdate = true;
  group.add(fi); addCalls(1);
  addTris(frondM.length * 24);
  if (nutM.length) {
    const nutGeo = new THREE.IcosahedronGeometry(0.14, 1);
    scope.track(nutGeo);
    const nutMat = new THREE.MeshStandardMaterial({ color: '#6b4a22', roughness: 0.8 });
    scope.track(nutMat);
    const ni = new THREE.InstancedMesh(nutGeo, nutMat, nutM.length);
    nutM.forEach((m, i) => ni.setMatrixAt(i, m));
    ni.instanceMatrix.needsUpdate = true;
    group.add(ni); addCalls(1);
    addTris(nutM.length * 80);
  }
}
