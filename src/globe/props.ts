import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { equirectUV, latLonToVec3, loadImage, sampleImage, sampleRed, sampleRGB } from './geo.ts';
import { fbm3, mulberry32, valueNoise3 } from '../noise.ts';
import { COUNTRIES, PLACES } from '../shared/world.ts';
import type { EarthData } from './earth.ts';

// Dense clay props everywhere on Earth: ~9k tree clumps coloured by region,
// ~500 chunky peaks on the real ranges, dunes, houses, boats, whales,
// icebergs, puffy drifting clouds. Six shared materials, static matrices.

const dummy = new THREE.Object3D();
const UP = new THREE.Vector3(0, 1, 0);
const tmpN = new THREE.Vector3();

function clay(color: number, rough = 0.85): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0 });
}

function wobble(geo: THREE.BufferGeometry, amt: number, seed: number): void {
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const w = 1 + (valueNoise3(v.x * 9 + seed, v.y * 9, v.z * 9) - 0.5) * 2 * amt;
    pos.setXYZ(i, v.x * w, v.y * w, v.z * w);
  }
  geo.computeVertexNormals();
}

function orientAt(lat: number, lon: number, r: number, yaw: number, sx: number, sy: number, sz: number): void {
  latLonToVec3(lat, lon, r, tmpN);
  dummy.position.copy(tmpN);
  dummy.quaternion.setFromUnitVectors(UP, tmpN.clone().normalize());
  dummy.rotateY(yaw);
  dummy.scale.set(sx, sy, sz);
  dummy.updateMatrix();
}

const RANGES: [number, number, number, number, number, boolean, number][] = [
  // lon0, lat0, lon1, lat1, count, snowy, size
  [72, 36.2, 76.5, 34.2, 40, true, 1.5], [76.5, 34.2, 80, 30.6, 34, true, 1.5], [80, 30.6, 85, 28.4, 36, true, 1.5], [85, 28.4, 92, 28, 44, true, 1.5], [92, 28, 96.5, 29.2, 30, true, 1.5], // Karakoram + Himalaya arc
  [-78, 5, -72, -15, 30, true, 1.4], [-72, -15, -68, -30, 30, true, 1.4], [-68, -30, -73, -52, 30, true, 1.4], // Andes in three bites so the line follows the real cordillera
  [-125, 38, -108, 55, 60, true, 1.3], // Rockies
  [4, 46, 16, 47, 30, true, 1.3], // Alps
  [35, 6, 43, 14, 30, false, 1.1], // Ethiopian highlands
  [-9, 30, 3, 35, 25, false, 1.2], // Atlas
  [55, 50, 62, 66, 25, false, 1.0], // Urals
  [145, -38, 152, -25, 25, false, 1.0], // Great Dividing
  [137, 34, 142, 44, 25, true, 1.2], // Japan
  [36, -4, 38, -3, 8, true, 1.3], // Kilimanjaro
  [-103, 18, -99, 20, 12, true, 1.2], // Trans-Mexican belt
  [37, 44, 48, 41, 25, true, 1.3], // Caucasus
  [42, 13, 47, 18, 20, false, 1.0], // S Arabian highlands
  [72, -41, 74, -37, 15, true, 1.3], // S Alps (NZ)
];

const DUNES: [number, number, number, number][] = [
  [-15, 16, 30, 28], [42, 16, 56, 28], [69, 24, 75, 30],
  [95, 38, 115, 45], [20, -28, 26, -22], [122, -28, 135, -22],
  [76, 36, 106, 44], // Gobi + Taklamakan
];

const CITIES: [number, number][] = [
  [77, 28.6], [72.8, 19], [88.3, 22.5], [80.2, 13], [-0.1, 51.5], [2.3, 48.8],
  [-74, 40.7], [-118, 34], [139.7, 35.7], [116.4, 39.9], [121.5, 31.2],
  [37.6, 55.7], [31.2, 30], [3.4, 6.5], [36.8, -1.3], [28, -26.2],
  [-43.2, -22.9], [-46.6, -23.5], [151.2, -33.9], [106.8, -6.2], [121, 14.6],
  [100.5, 13.7], [67, 24.9], [90.4, 23.8], [29, 41], [13.4, 52.5],
  [-3.7, 40.4], [-99.1, 19.4], [-79.4, 43.7], [-77, -12],
];

const AUTUMN = ['#e8742a', '#c8402e', '#f2b134'];
const GREENS = ['#4a9d3f', '#3d8a44', '#57a047', '#2f8a3f'];

const D2R = Math.PI / 180;
// Every landmark (places + country seats + country centres): props keep a
// 1.5-degree clearing around all of them, so nothing ever crowds a landmark.
const NOTES: Array<[number, number]> = [
  ...PLACES.map((p): [number, number] => [p.lat, p.lon]),
  ...COUNTRIES.map((c): [number, number] => [c.landmarkLat, c.landmarkLon]),
  ...COUNTRIES.map((c): [number, number] => [c.lat, c.lon]),
];
function nearNote(lat: number, lon: number, deg: number): boolean {
  const cosLa = Math.max(0.3, Math.cos(lat * D2R));
  for (const [nLa, nLo] of NOTES) {
    const dLa = Math.abs(lat - nLa);
    if (dLa > deg) continue;
    let dLo = Math.abs(lon - nLo) % 360;
    if (dLo > 180) dLo = 360 - dLo;
    if (Math.hypot(dLa, dLo * cosLa) < deg) return true;
  }
  return false;
}

export class GlobeProps {
  readonly group = new THREE.Group();
  private cloudOrbit = new THREE.Group();
  private disposers: Array<() => void> = [];
  private mats: THREE.Material[] = [];
  private swayU = { value: 0 };
  // Global prop-size compensation: world size grows with camera distance so
  // a clump stays ~6-14 px at every zoom instead of ballooning up close.
  private propU = { value: 1 };

  async build(earth: EarthData): Promise<void> {
    const rnd = mulberry32(20261125);
    const worldS = sampleImage(await loadImage('/data/clay.jpg'));
    const hAt = earth.heightAt, wAt = earth.waterAt;
    const isLand = (lat: number, lon: number) => wAt(lat, lon) < 0.5;
    const coast = (lat: number, lon: number): boolean => {
      if (!isLand(lat, lon)) return false;
      return !isLand(lat + 1.2, lon) || !isLand(lat - 1.2, lon) || !isLand(lat, lon + 1.2) || !isLand(lat, lon - 1.2);
    };
    const px = (lat: number, lon: number): [number, number, number] => {
      const { u, v } = equirectUV(lat, lon);
      return sampleRGB(worldS, u, v);
    };

    const leaf = clay(0xffffff); this.mats.push(leaf);
    const wood = clay(0xffffff, 0.9); this.mats.push(wood);
    const white = clay(0xffffff, 0.9); this.mats.push(white);
    const sand = clay(0xffffff, 0.9); this.mats.push(sand);
    const accent = clay(0xffffff, 0.7); this.mats.push(accent);
    const mats = { leaf, wood, white, sand, accent };
    // Distance-compensated size for every ground prop (clouds excluded):
    // the whole prop layer breathes with the camera instead of looming.
    const propU = this.propU;
    const scaleMat = (m: THREE.MeshStandardMaterial, key: string): void => {
      m.onBeforeCompile = (sh) => {
        sh.uniforms.uPropScale = propU as unknown as THREE.IUniform;
        sh.vertexShader = 'uniform float uPropScale;\n' + sh.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\ntransformed *= uPropScale;',
        );
      };
      m.customProgramCacheKey = () => `globe-prop-${key}`;
    };
    scaleMat(wood, 'wood'); scaleMat(white, 'white');
    scaleMat(sand, 'sand'); scaleMat(accent, 'accent');
    // Canopy sways AND breathes with distance: both injections in one shader.
    {
      const swayU = this.swayU;
      (leaf as THREE.MeshStandardMaterial).onBeforeCompile = (sh) => {
        sh.uniforms.uPropScale = propU as unknown as THREE.IUniform;
        sh.uniforms.uTime = swayU as unknown as THREE.IUniform;
        sh.vertexShader = 'uniform float uPropScale;\nuniform float uTime;\n' + sh.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
transformed *= uPropScale;
#ifdef USE_INSTANCING
{ float ph = dot(instanceMatrix[3].xz, vec2(17.3, 29.7)); float k = max(position.y - 0.3, 0.0) * 0.05;
  transformed.x += sin(uTime * 1.8 + ph) * k; transformed.z += cos(uTime * 1.4 + ph * 1.3) * k * 0.7; }
#endif`,
        );
      };
      (leaf as THREE.MeshStandardMaterial).customProgramCacheKey = () => 'globe-prop-leaf';
    }

    const put = (mesh: THREE.InstancedMesh, i: number, lat: number, lon: number, lift: number,
      s: number, sy = 1, yaw = 0, tint?: THREE.Color, sz = 1): void => {
      orientAt(lat, lon, earth.radiusAt(lat, lon) + lift, yaw, s, s * sy, s * sz);
      mesh.setMatrixAt(i, dummy.matrix);
      if (tint) mesh.setColorAt(i, tint);
    };

    // ---- chunky canopy blobs (one wobbled icosahedron, gradient-baked) + trunk stubs ----
    // One 20-tri blob keeps 9k trees inside the triangle budget; per-instance
    // non-uniform scale gives the varied chunky look. Size reads ~10-16 px in
    // a country view, ~5-8 px far.
    const canopyGeo = new THREE.IcosahedronGeometry(0.5, 0).toNonIndexed();
    wobble(canopyGeo, 0.16, 1.7);
    canopyGeo.scale(1, 0.85, 1);
    canopyGeo.computeVertexNormals();
    { // dark-green bottom -> light warm top so clumps read round, like demo finish()
      canopyGeo.computeBoundingBox();
      const bb = canopyGeo.boundingBox!;
      const pp = canopyGeo.attributes.position as THREE.BufferAttribute;
      const grad = new Float32Array(pp.count * 3);
      for (let i = 0; i < pp.count; i++) {
        const t = THREE.MathUtils.smoothstep((pp.getY(i) - bb.min.y) / (bb.max.y - bb.min.y), 0.05, 0.95);
        grad[i * 3] = 0.62 + 0.54 * t; grad[i * 3 + 1] = 0.68 + 0.48 * t; grad[i * 3 + 2] = 0.58 + 0.42 * t;
      }
      canopyGeo.setAttribute('color', new THREE.BufferAttribute(grad, 3));
    }
    (mats.leaf as THREE.MeshStandardMaterial).vertexColors = true;
    const trunkGeo = new THREE.CylinderGeometry(0.09, 0.13, 0.5, 4, 1, true);
    trunkGeo.translate(0, 0.25, 0);
    // A dense carpet where the map is deep green, groves elsewhere, autumn
    // patches in the temperate bands.
    const NT = 9000;
    const trees = new THREE.InstancedMesh(canopyGeo, mats.leaf, NT);
    const trunks = new THREE.InstancedMesh(trunkGeo, mats.wood, NT);
    const tint = new THREE.Color();
    let ti = 0;
    for (let g = 0; g < NT * 60 && ti < NT; g++) {
      const u = rnd() * 2 - 1, a = rnd() * Math.PI * 2, sq = Math.sqrt(1 - u * u);
      const x = sq * Math.cos(a), y = u, z = sq * Math.sin(a);
      const lat = (Math.asin(Math.max(-1, Math.min(1, y))) * 180) / Math.PI;
      const lon = (Math.atan2(-z, x) * 180) / Math.PI;
      if (Math.abs(lat) > 69) continue;
      if (nearNote(lat, lon, 1.5)) continue; // landmarks keep a clearing
      // The painted map decides: deep green = forest carpet, light green = groves, gold = lone trees.
      const [r, gg, b] = px(lat, lon);
      const green = gg - r;
      if (b > gg || hAt(lat, lon) > 0.4) continue;
      const patch = fbm3(x * 6 + 9, y * 6, z * 6, 3);
      const forest = green > 0.22;
      if (rnd() > (forest ? (patch > 0.4 ? 1 : 0.75) : green > 0.02 ? (patch > 0.56 ? 0.75 : 0.15) : 0.05)) continue;
      let sy = 0.95 + rnd() * 0.35;
      const s = (forest ? 0.0082 : 0.007) + rnd() * 0.003;
      const sz = 0.8 + rnd() * 0.5;
      tint.setRGB(r, gg, b, THREE.SRGBColorSpace).offsetHSL((rnd() - 0.5) * 0.03, 0.05, (rnd() - 0.45) * 0.09);
      if (lat > 50) sy = 1.5;
      else if (!forest && green < 0.02) { tint.set('#8a9a3c'); sy = 0.5; }
      else if (Math.abs(lat) > 25 && Math.abs(lat) < 60 && patch > 0.52 && rnd() < 0.8) tint.set(AUTUMN[Math.floor(rnd() * 3)]!);
      put(trees, ti, lat, lon, -0.0008, s, sy, rnd() * Math.PI * 2, tint, sz);
      put(trunks, ti, lat, lon, -0.0008, s, sy, 0, tint.set('#8b5a34').offsetHSL(0, 0, (rnd() - 0.5) * 0.06));
      ti++;
    }
    trees.count = trunks.count = ti;
    trees.instanceMatrix.needsUpdate = true;
    trunks.instanceMatrix.needsUpdate = true;
    if (trees.instanceColor) trees.instanceColor.needsUpdate = true;
    if (trunks.instanceColor) trunks.instanceColor.needsUpdate = true;
    trees.castShadow = true;
    trees.frustumCulled = trunks.frustumCulled = false;
    trees.matrixAutoUpdate = trunks.matrixAutoUpdate = false;
    this.group.add(trees, trunks);
    this.disposers.push(() => { canopyGeo.dispose(); trunkGeo.dispose(); });

    // ---- small peaks hugging the real ridgelines: rock cone + snow cap ----
    // Demo scale: 0.01-0.02 tall, tight along the range line, never near a landmark.
    const rockGeo = new THREE.ConeGeometry(0.005, 0.012, 7, 1, true);
    wobble(rockGeo, 0.14, 3.1);
    rockGeo.translate(0, 0.006, 0);
    const capGeo = new THREE.ConeGeometry(0.0024, 0.005, 7, 1, true);
    capGeo.translate(0, 0.0095, 0);
    const spots: { lat: number; lon: number; s: number; cap: boolean }[] = [];
    // Per-range quota (kept <= n): without it the Himalaya hogs the whole
    // budget and the Andes, Alps, Caucasus and the rest get nothing.
    for (const [lo0, la0, lo1, la1, n, snowy, size] of RANGES) {
      let kept = 0;
      for (let i = 0; i < n * 4 && kept < Math.ceil(n * 0.6) && spots.length < 600; i++) {
        const t = rnd();
        const lon = lo0 + (lo1 - lo0) * t + (rnd() - 0.5) * 0.6;
        const lat = la0 + (la1 - la0) * t + (rnd() - 0.5) * 0.4;
        if (Math.abs(lat) > 88) continue;
        if (!isLand(lat, lon)) continue;
        if (nearNote(lat, lon, 1.5)) continue; // never on top of a landmark
        // Trust the range line itself: low relief texture must not erase
        // real cordilleras (e.g. Patagonia). Only minor ranges need height.
        const h = hAt(lat, lon);
        if (!snowy && h < 0.12) continue;
        // Clamp world height to ~0.008-0.016 (brief: 0.01-0.02 tall).
        spots.push({ lat, lon, s: Math.min(1.3, (0.7 + rnd() * 0.5) * size), cap: snowy || h > 0.3 || Math.abs(lat) > 55 });
        kept++;
      }
    }
    const rocks = new THREE.InstancedMesh(rockGeo, mats.wood, Math.max(1, spots.length));
    const caps = new THREE.InstancedMesh(capGeo, mats.white, Math.max(1, spots.length));
    spots.forEach((sp, i) => {
      tint.set('#8a6a52').offsetHSL(0, 0, (rnd() - 0.5) * 0.1);
      put(rocks, i, sp.lat, sp.lon, -0.001, sp.s, 1, rnd() * Math.PI, tint);
      if (sp.cap) put(caps, i, sp.lat, sp.lon, -0.001, sp.s, 1, rnd() * Math.PI, tint.set('#f7f7f2'));
      else { orientAt(sp.lat, sp.lon, -10, 0, 0.001, 0.001, 0.001); caps.setMatrixAt(i, dummy.matrix); }
    });
    rocks.count = caps.count = spots.length;
    rocks.instanceMatrix.needsUpdate = true;
    caps.instanceMatrix.needsUpdate = true;
    if (rocks.instanceColor) rocks.instanceColor.needsUpdate = true;
    rocks.castShadow = true;
    rocks.frustumCulled = caps.frustumCulled = false;
    rocks.matrixAutoUpdate = caps.matrixAutoUpdate = false;
    this.group.add(rocks, caps);
    this.disposers.push(() => { rockGeo.dispose(); capGeo.dispose(); });

    // ---- dunes in the sandy belts ----
    const duneGeo = new THREE.SphereGeometry(0.004, 7, 5);
    duneGeo.scale(1.7, 0.22, 0.7);
    const dunes: { lat: number; lon: number }[] = [];
    for (const [lo0, la0, lo1, la1] of DUNES) {
      for (let i = 0; i < 240 && dunes.length < 240; i++) {
        const lon = lo0 + rnd() * (lo1 - lo0), lat = la0 + rnd() * (la1 - la0);
        if (!isLand(lat, lon)) continue;
        if (nearNote(lat, lon, 1.5)) continue;
        const [r, gg, b] = px(lat, lon);
        if (!(r > 0.45 && r >= gg && gg > b) && rnd() < 0.7) continue;
        dunes.push({ lat, lon });
      }
    }
    const duneM = new THREE.InstancedMesh(duneGeo, mats.sand, Math.max(1, dunes.length));
    dunes.forEach((d, i) => {
      put(duneM, i, d.lat, d.lon, 0.0004, 0.7 + rnd() * 0.9, 1, rnd() * Math.PI,
        tint.set('#e3bd7d').offsetHSL(0, 0, (rnd() - 0.5) * 0.05));
    });
    duneM.count = dunes.length;
    duneM.instanceMatrix.needsUpdate = true;
    if (duneM.instanceColor) duneM.instanceColor.needsUpdate = true;
    duneM.frustumCulled = false;
    duneM.matrixAutoUpdate = false;
    this.group.add(duneM);
    this.disposers.push(() => duneGeo.dispose());

    // ---- tiny houses near big cities: sand walls + marigold roofs ----
    const wallGeo = new THREE.BoxGeometry(0.0035, 0.0028, 0.003);
    wallGeo.translate(0, 0.0014, 0);
    const roofGeo = new THREE.ConeGeometry(0.0032, 0.0022, 4);
    roofGeo.translate(0, 0.0038, 0);
    roofGeo.rotateY(Math.PI / 4);
    const NH = CITIES.length * 8;
    const walls = new THREE.InstancedMesh(wallGeo, mats.sand, NH);
    const roofs = new THREE.InstancedMesh(roofGeo, mats.accent, NH);
    let hi = 0;
    for (const [clon, clat] of CITIES) {
      for (let k = 0; k < 8; k++) {
        const lon = clon + (rnd() - 0.5) * 1.6, lat = clat + (rnd() - 0.5) * 1.6;
        if (!isLand(lat, lon)) continue;
        if (nearNote(lat, lon, 1.5)) continue;
        const yaw = rnd() * Math.PI * 2, s = 0.45 + rnd() * 0.4;
        put(walls, hi, lat, lon, 0, s, 1, yaw, tint.set('#f3e6cf').offsetHSL(0, 0, (rnd() - 0.5) * 0.05));
        put(roofs, hi, lat, lon, 0, s, 1, yaw, tint.set('#c8443a').offsetHSL(0, 0, (rnd() - 0.5) * 0.05));
        hi++;
      }
    }
    walls.count = roofs.count = hi;
    walls.instanceMatrix.needsUpdate = roofs.instanceMatrix.needsUpdate = true;
    if (walls.instanceColor) walls.instanceColor.needsUpdate = true;
    if (roofs.instanceColor) roofs.instanceColor.needsUpdate = true;
    walls.castShadow = true;
    walls.frustumCulled = roofs.frustumCulled = false;
    walls.matrixAutoUpdate = roofs.matrixAutoUpdate = false;
    this.group.add(walls, roofs);
    this.disposers.push(() => { wallGeo.dispose(); roofGeo.dispose(); });

    // ---- sailboats + whales on the water ----
    const hullGeo = new THREE.BoxGeometry(0.009, 0.0026, 0.0032);
    const sailGeo = new THREE.ConeGeometry(0.0034, 0.007, 3);
    sailGeo.translate(0, 0.0048, 0);
    const boats: { lat: number; lon: number; yaw: number }[] = [];
    for (let i = 0; i < 3000 && boats.length < 70; i++) {
      const u = rnd() * 2 - 1, a = rnd() * Math.PI * 2, sq = Math.sqrt(1 - u * u);
      const lat = (Math.asin(u) * 180) / Math.PI;
      const lon = (Math.atan2(-sq * Math.sin(a), sq * Math.cos(a)) * 180) / Math.PI;
      if (isLand(lat, lon) || Math.abs(lat) > 58) continue;
      boats.push({ lat, lon, yaw: rnd() * Math.PI * 2 });
    }
    const hulls = new THREE.InstancedMesh(hullGeo, mats.wood, Math.max(1, boats.length));
    const sails = new THREE.InstancedMesh(sailGeo, mats.white, Math.max(1, boats.length));
    boats.forEach((b, i) => {
      put(hulls, i, b.lat, b.lon, 0.0012, 1, 1, b.yaw, tint.set('#7a4a28'));
      put(sails, i, b.lat, b.lon, 0.0012, 1, 1, b.yaw, tint.set('#fbf4e4'));
    });
    hulls.count = sails.count = boats.length;
    hulls.instanceMatrix.needsUpdate = sails.instanceMatrix.needsUpdate = true;
    if (hulls.instanceColor) hulls.instanceColor.needsUpdate = true;
    if (sails.instanceColor) sails.instanceColor.needsUpdate = true;
    hulls.frustumCulled = sails.frustumCulled = false;
    hulls.matrixAutoUpdate = sails.matrixAutoUpdate = false;
    this.group.add(hulls, sails);
    this.disposers.push(() => { hullGeo.dispose(); sailGeo.dispose(); });

    const whaleGeo = new THREE.IcosahedronGeometry(0.006, 1);
    whaleGeo.scale(1.6, 0.55, 0.6);
    const whales: { lat: number; lon: number; yaw: number }[] = [];
    for (let i = 0; i < 2000 && whales.length < 14; i++) {
      const u = rnd() * 2 - 1, a = rnd() * Math.PI * 2, sq = Math.sqrt(1 - u * u);
      const lat = (Math.asin(u) * 180) / Math.PI;
      const lon = (Math.atan2(-sq * Math.sin(a), sq * Math.cos(a)) * 180) / Math.PI;
      if (isLand(lat, lon) || Math.abs(lat) > 60) continue;
      whales.push({ lat, lon, yaw: rnd() * Math.PI * 2 });
    }
    const whaleM = new THREE.InstancedMesh(whaleGeo, mats.accent, Math.max(1, whales.length));
    whales.forEach((w, i) => put(whaleM, i, w.lat, w.lon, 0.0008, 1, 1, w.yaw, tint.set('#3a6b8a')));
    whaleM.count = whales.length;
    whaleM.instanceMatrix.needsUpdate = true;
    if (whaleM.instanceColor) whaleM.instanceColor.needsUpdate = true;
    whaleM.frustumCulled = false;
    whaleM.matrixAutoUpdate = false;
    this.group.add(whaleM);
    this.disposers.push(() => whaleGeo.dispose());

    // ---- icebergs at the poles ----
    const bergGeo = new THREE.IcosahedronGeometry(0.005, 1);
    wobble(bergGeo, 0.3, 9.4);
    const bergs: { lat: number; lon: number }[] = [];
    for (let i = 0; i < 3000 && bergs.length < 50; i++) {
      const lat = (rnd() < 0.5 ? -1 : 1) * (68 + rnd() * 18);
      const lon = rnd() * 360 - 180;
      if (isLand(lat, lon)) continue;
      bergs.push({ lat, lon });
    }
    const bergM = new THREE.InstancedMesh(bergGeo, mats.white, Math.max(1, bergs.length));
    bergs.forEach((b, i) => put(bergM, i, b.lat, b.lon, 0.0006, 0.6 + rnd() * 1.4, 0.8, rnd() * Math.PI,
      tint.set('#eef4fa').offsetHSL(0, 0, (rnd() - 0.5) * 0.03)));
    bergM.count = bergs.length;
    bergM.instanceMatrix.needsUpdate = true;
    if (bergM.instanceColor) bergM.instanceColor.needsUpdate = true;
    bergM.frustumCulled = false;
    bergM.matrixAutoUpdate = false;
    this.group.add(bergM);
    this.disposers.push(() => bergGeo.dispose());

    // ---- small soft puffy clay clouds: many little banks hugging the surface ----
    // Own transparent material (no depth write) so clouds never hide markers.
    // Each stays well under country size and rides low so none sticks out
    // past the globe's edge.
    const cloudMat = clay(0xffffff, 1);
    cloudMat.transparent = true;
    cloudMat.opacity = 1;
    cloudMat.depthWrite = false;
    cloudMat.emissive = new THREE.Color(0x8fa0c8);
    cloudMat.emissiveIntensity = 0.12;
    this.mats.push(cloudMat);
    const lumps: Array<[number, number, number, number]> = [
      [0, 0.02, 0, 1.15], [0.065, 0, 0.012, 0.85], [-0.065, 0, -0.01, 0.9],
      [0.03, 0.035, -0.03, 0.8], [-0.03, 0.03, 0.03, 0.75],
      [0.11, -0.005, -0.01, 0.6], [-0.11, -0.005, 0.012, 0.6], [0.0, 0.0, 0.05, 0.6],
    ];
    const puffGeo = mergeGeometries(lumps.map(([x, y, z, r]) => {
      const g = new THREE.IcosahedronGeometry(0.05 * r, 1);
      g.scale(1, 0.85, 1);
      g.translate(x, y, z);
      return g.toNonIndexed();
    }))!;
    const CLOUDS = 26;
    const cloudM = new THREE.InstancedMesh(puffGeo, cloudMat, CLOUDS);
    for (let c = 0; c < CLOUDS; c++) {
      const u = rnd() * 1.6 - 0.8;
      const a = rnd() * Math.PI * 2;
      const sq = Math.sqrt(Math.max(0.05, 1 - u * u));
      dummy.position.set(sq * Math.cos(a), u, sq * Math.sin(a)).normalize().multiplyScalar(1.035);
      dummy.quaternion.setFromUnitVectors(UP, dummy.position.clone().normalize());
      dummy.rotateY(rnd() * Math.PI * 2);
      const s = 0.32 + rnd() * 0.28;
      dummy.scale.set(s, s * 0.9, s * (0.8 + rnd() * 0.3));
      dummy.updateMatrix();
      cloudM.setMatrixAt(c, dummy.matrix);
      cloudM.setColorAt(c, tint.set('#ffffff').offsetHSL(0, 0, -rnd() * 0.04));
    }
    cloudM.count = CLOUDS;
    cloudM.instanceMatrix.needsUpdate = true;
    if (cloudM.instanceColor) cloudM.instanceColor.needsUpdate = true;
    cloudM.frustumCulled = false;
    cloudM.matrixAutoUpdate = false;
    this.cloudOrbit.add(cloudM);
    this.group.add(this.cloudOrbit);
    this.disposers.push(() => puffGeo.dispose());
    for (const m of this.mats) this.disposers.push(() => m.dispose());
  }

  /** Slow cloud drift + canopy sway; everything else is static. No allocations. */
  update(t: number, dist = 2.4): void {
    this.cloudOrbit.rotation.y = t * 0.006;
    this.swayU.value = t;
    // World size tracks the camera so props hold ~6-14 px at every zoom.
    this.propU.value = Math.min(1.35, Math.max(0.45, dist / 2.4));
  }

  dispose(): void {
    this.group.traverse((o) => {
      if (o instanceof THREE.InstancedMesh) o.dispose();
    });
    for (const d of this.disposers) d();
    this.group.clear();
  }
}
