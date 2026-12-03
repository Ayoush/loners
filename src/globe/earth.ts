import * as THREE from 'three';
import { equirectUV, latLonToVec3, loadImage, sampleImage, sampleRed } from './geo.ts';
import { mulberry32 } from '../noise.ts';
import { subsolar } from '../shared/sun.ts';

// Clay Earth. The painted map and relief are baked offline by scripts/bake-clay.py, so nothing heavy runs on the phone.

export interface EarthData {
  group: THREE.Group;
  heightAt(lat: number, lon: number): number; // smoothed, 0..1
  waterAt(lat: number, lon: number): number;
  radiusAt(lat: number, lon: number): number; // displaced surface radius
  setTime(t: number): void; // gentle sea shimmer
  updateSun(date: Date): void; // key light follows the real subsolar point
  dispose(): void;
}

// Big cities glow warm on the night side (lat/lon, approximate is fine).
const CITIES: Array<[number, number]> = [
  [51.5, -0.13], [48.85, 2.35], [40.7, -74], [19.4, -99.1], [-23.55, -46.6],
  [-22.9, -43.2], [-34.6, -58.4], [6.5, 3.4], [30, 31.2], [41, 28.9],
  [55.75, 37.6], [35.7, 51.4], [24.85, 67], [28.6, 77.2], [19.07, 72.87],
  [23.8, 90.4], [13.75, 100.5], [31.2, 121.5], [39.9, 116.4], [37.55, 127],
  [35.7, 139.7], [-6.2, 106.8], [-33.86, 151.2], [34, -118.2],
];

const LIFT = 0.095; // how far the highest relief stands out
const SUN = new THREE.Vector3(-2.7, 1.8, 2.0).normalize(); // warm sun, upper left

// Biome mask (R = true desert, G = rock, B = force-lush steppe): a tiny
// canvas painted from real-geography boxes with feathered edges, sampled in
// the land grade. One texture fetch replaces a per-pixel box loop.
function biomeMask(): THREE.CanvasTexture {
  const W = 360, H = 180, c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d')!;
  g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = 'lighter';
  try { g.filter = 'blur(2px)'; } catch { /* unfeathered boxes still work */ }
  const box = (la0: number, la1: number, lo0: number, lo1: number, col: string): void => {
    g.fillStyle = col;
    g.fillRect(lo0 + 180, 90 - la1, lo1 - lo0, la1 - la0);
  };
  const D = '#ff0000'; // Sahara, Arabia, Thar, Karakum, Taklamakan/Gobi,
  box(15, 32, -18, 32, D); box(12, 31, 35, 59, D); box(24, 30, 68, 75, D);
  box(35, 47, 55, 66, D); box(36, 46, 76, 106, D); box(30, 42, -120, -105, D);
  box(-30, -15, -72, -65, D); box(-32, -18, 12, 27, D); box(-32, -19, 117, 142, D);
  box(-8, 12, 38, 52, D); box(-52, -38, -72, -62, D);
  const R = '#00ff00'; // Tibet, Iranian plateau keep their baked rock
  box(27, 37, 76, 96, R); box(28, 38, 48, 62, R);
  const F = '#0000ff'; // beige steppe that must read lush, not desert
  box(44, 56, 60, 76, F); box(25, 32, 74, 83, F);
  box(46, 58, 28, 48, F); box(42, 52, 100, 122, F);
  try { g.filter = 'none'; } catch { /* ignore */ }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  return t;
}

function clayBump(): THREE.CanvasTexture {
  const s = 256, c = document.createElement('canvas');
  c.width = c.height = s;
  const g = c.getContext('2d')!, img = g.createImageData(s, s);
  const rnd = mulberry32(91);
  const grid = (n: number) => Array.from({ length: n * n }, () => rnd());
  const octs = [grid(8), grid(16), grid(32)].map((v, i) => ({ v, n: 8 << i, w: 1 / (1 << i) }));
  const sm = (t: number) => t * t * (3 - 2 * t);
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
    let val = 0, tot = 0;
    for (const o of octs) {
      const fx = (x / s) * o.n, fy = (y / s) * o.n, x0 = Math.floor(fx), y0 = Math.floor(fy);
      const at = (a: number, b: number) => o.v[((b % o.n) * o.n) + (a % o.n)]!;
      const tx = sm(fx - x0), ty = sm(fy - y0);
      const top = at(x0, y0) * (1 - tx) + at(x0 + 1, y0) * tx;
      const bot = at(x0, y0 + 1) * (1 - tx) + at(x0 + 1, y0 + 1) * tx;
      val += (top * (1 - ty) + bot * ty) * o.w;
      tot += o.w;
    }
    const v = Math.max(0, Math.min(255, Math.round((val / tot) * 255)));
    const i = (y * s + x) * 4;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(6, 3);
  return t;
}

export async function buildEarth(): Promise<EarthData> {
  const [clayImg, reliefImg, waterImg] = await Promise.all([
    loadImage('/data/clay.jpg'), loadImage('/data/relief.png'), loadImage('/data/water.png'),
  ]);
  const reliefS = sampleImage(reliefImg);
  const waterS = sampleImage(waterImg);
  const heightAt = (lat: number, lon: number): number => {
    const { u, v } = equirectUV(lat, lon);
    return sampleRed(reliefS, u, v);
  };
  const waterAt = (lat: number, lon: number): number => {
    const { u, v } = equirectUV(lat, lon);
    return sampleRed(waterS, u, v);
  };
  const radiusAt = (lat: number, lon: number): number => 1 + heightAt(lat, lon) * LIFT;

  const map = new THREE.Texture(clayImg);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.anisotropy = 8;
  map.needsUpdate = true;

  const bump = clayBump();
  const waterTex = new THREE.CanvasTexture(waterImg);
  waterTex.wrapS = THREE.RepeatWrapping;
  const maskTex = biomeMask();

  const sunLocal = new THREE.Vector3(0, 1, 0);
  const cityUV = CITIES.map(([la, lo]) => {
    const { u, v } = equirectUV(la, lo);
    return new THREE.Vector2(u, v);
  });
  const uniforms: {
    uTime: { value: number }; uWater: { value: THREE.Texture };
    uMask: { value: THREE.Texture };
    uSunLocal: { value: THREE.Vector3 }; uCities: { value: THREE.Vector2[] };
  } = {
    uTime: { value: 0 }, uWater: { value: waterTex },
    uMask: { value: maskTex },
    uSunLocal: { value: sunLocal }, uCities: { value: cityUV },
  };
  const mat = new THREE.MeshStandardMaterial({
    map, roughness: 0.85, metalness: 0,
    bumpMap: bump, bumpScale: 0.6,
  });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = uniforms.uTime;
    sh.uniforms.uWater = uniforms.uWater;
    sh.uniforms.uMask = uniforms.uMask;
    sh.uniforms.uSunLocal = uniforms.uSunLocal;
    sh.uniforms.uCities = uniforms.uCities;
    sh.vertexShader = 'uniform vec3 uSunLocal;\nvarying float vNight;\n' + sh.vertexShader.replace(
      '#include <fog_vertex>',
      `#include <fog_vertex>
      vNight = smoothstep(-0.12, 0.28, dot(normalize(objectNormal), normalize(uSunLocal)));`,
    );
    sh.fragmentShader = 'uniform float uTime;\nuniform sampler2D uWater;\nuniform sampler2D uMask;\nuniform vec2 uCities[24];\nvarying float vNight;\n' + sh.fragmentShader
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
      { float seaM = texture2D(uWater, vMapUv).r;
        roughnessFactor = mix(roughnessFactor, 0.12, seaM); }`, // tight soft glint, land stays matte
      )
      .replace(
      '#include <map_fragment>',
      `#include <map_fragment>
      {
        // Toy-clay grade over the baked map: saturated land, punchy sea,
        // crisp white foam and snow. Palette leans on PALETTE sea/shallow.
        float sea = texture2D(uWater, vMapUv).r;
        vec3 tex = diffuseColor.rgb;
        vec3 flat_ = vec3(dot(tex, vec3(0.3333)));
        // Lush-green grade on LAND ONLY (sea pixels skip it entirely).
        float landM = 1.0 - step(0.5, sea);
        vec3 mask = texture2D(uMask, vMapUv).rgb;
        float lum = max(dot(tex, vec3(0.3333)), 1e-3);
        float snowM = smoothstep(0.80, 0.90, min(tex.r, min(tex.g, tex.b)));
        {
          vec3 gLo = vec3(0.045, 0.150, 0.020);
          vec3 gHi = vec3(0.330, 0.520, 0.075);
          float t = clamp(lum * 1.35, 0.0, 1.0);
          vec3 gm = mix(gLo, gHi, t);
          vec3 lush = gm * (lum / max(dot(gm, vec3(0.3333)), 1e-3));
          float sandPx = smoothstep(0.16, 0.30, tex.r - tex.b) * smoothstep(0.42, 0.58, lum);
          float desertM = max(mask.r, sandPx * 0.85) * (1.0 - mask.b) * landM;
          float lushM = (1.0 - desertM) * (1.0 - mask.g) * (1.0 - snowM) * landM;
          tex = mix(tex, lush, 0.66 * lushM);
          vec3 sand = vec3(0.640, 0.430, 0.200) * (lum / 0.42);
          tex = mix(tex, sand, 0.45 * desertM * (1.0 - snowM));
        }
        if (sea > 0.5) {
          tex = mix(flat_, tex, 1.45);
          tex *= vec3(0.94, 1.0, 1.06); // lean blue
          float foamPre = smoothstep(0.82, 0.94, min(tex.r, min(tex.g, tex.b)));
          tex *= 0.5; // tame the noon white-out from the 3.4 key
          float lum = dot(tex, vec3(0.3333));
          tex = mix(tex, vec3(0.23, 0.66, 0.88), (1.0 - smoothstep(0.0, 0.5, lum * 2.0)) * 0.4); // lift deep water
          tex *= 1.08;
          float rip = sin(vMapUv.x * 260.0 + uTime * 0.9) * sin(vMapUv.y * 210.0 - uTime * 0.7);
          float drift = sin((vMapUv.x + vMapUv.y) * 60.0 + uTime * 0.5) * 0.5 + 0.5;
          tex *= 1.0 + rip * 0.035 + drift * 0.03; // soft glint shimmer
          tex = mix(tex, vec3(0.97, 0.99, 1.0), foamPre); // white foam coastline
        } else {
          tex = mix(flat_, tex, 1.18);
          tex *= vec3(1.03, 1.0, 0.97); // warm clay kiss
          tex = mix(tex, vec3(0.97, 0.97, 0.95), snowM * 0.75); // snow-capped peaks
        }
        {
          // Moonlit night side: land still reads green/sand under a soft
          // wash, and big cities glow warm through it.
          float nightF = 1.0 - vNight;
          vec3 moonlit = tex * vec3(0.52, 0.57, 0.62) + vec3(0.045, 0.055, 0.080);
          tex = mix(moonlit, tex, vNight);
          for (int i = 0; i < 24; i++) {
            vec2 cuv = vMapUv - uCities[i];
            cuv.x -= floor(cuv.x + 0.5);
            vec2 q = vec2(cuv.x * 0.5, cuv.y);
            float d2 = dot(q, q);
            tex += vec3(1.0, 0.62, 0.30) * exp(-d2 * 2800.0) * nightF * 2.2;
            tex += vec3(1.0, 0.70, 0.40) * exp(-d2 * 700.0) * nightF * 0.5;
          }
        }
        diffuseColor.rgb = tex;
      }`,
    );
  };
  mat.customProgramCacheKey = () => 'loners-clay-earth-v2';

  // Displaced sphere; u wraps at the +-180 seam, poles share one latitude.
  const geo = new THREE.SphereGeometry(1, 224, 144);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).normalize();
    const latRaw = (Math.asin(Math.max(-1, Math.min(1, v.y))) * 180) / Math.PI;
    const lon = (Math.atan2(-v.z, v.x) * 180) / Math.PI;
    const lat = Math.max(-89.4, Math.min(89.4, latRaw));
    pos.setXYZ(i, v.x * radiusAt(lat, lon), v.y * radiusAt(lat, lon), v.z * radiusAt(lat, lon));
  }
  geo.computeVertexNormals();
  { // weld seam + pole normals
    const nrm = geo.attributes.normal as THREE.BufferAttribute;
    const acc = new Map<string, { x: number; y: number; z: number; idx: number[] }>();
    const p = new THREE.Vector3(), nr = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      p.fromBufferAttribute(pos, i);
      const key = `${p.x.toFixed(5)},${p.y.toFixed(5)},${p.z.toFixed(5)}`;
      let e = acc.get(key);
      if (!e) { e = { x: 0, y: 0, z: 0, idx: [] }; acc.set(key, e); }
      nr.fromBufferAttribute(nrm, i);
      e.x += nr.x; e.y += nr.y; e.z += nr.z; e.idx.push(i);
    }
    for (const e of acc.values()) {
      if (e.idx.length < 2) continue;
      const l = Math.hypot(e.x, e.y, e.z) || 1;
      for (const i of e.idx) nrm.setXYZ(i, e.x / l, e.y / l, e.z / l);
    }
    nrm.needsUpdate = true;
  }

  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  const group = new THREE.Group();
  group.add(mesh);

  const moon = new THREE.DirectionalLight(0x93b4ff, 0.8); // cool fill so night props read
  const key = new THREE.DirectionalLight(0xffe0b0, 3.4);
  // The key rides the real subsolar point (local frame: it turns with the
  // planet, so the day side always faces the real sun). Rotation unaffected.
  const subV = new THREE.Vector3();
  const placeSun = (date: Date): void => {
    const s = subsolar(date);
    sunLocal.copy(latLonToVec3(s.lat, s.lon, 1, subV));
    key.position.copy(sunLocal).multiplyScalar(10);
    moon.position.copy(sunLocal).multiplyScalar(-6); // opposite side, no shadows
  };
  placeSun(new Date());
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024); // 2048 costs a p95 hitch every shadow refresh on integrated GPUs
  key.shadow.camera.left = key.shadow.camera.bottom = -1.35;
  key.shadow.camera.right = key.shadow.camera.top = 1.35;
  key.shadow.camera.near = 6; key.shadow.camera.far = 14;
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.002;
  const fill = new THREE.HemisphereLight(0x8fb4ff, 0x6a5a7a, 1.35);
  group.add(key, moon, fill);

  return {
    group, heightAt, waterAt, radiusAt,
    setTime(t: number): void { uniforms.uTime.value = t; },
    updateSun(date: Date): void { placeSun(date); },
    dispose(): void {
      geo.dispose(); mat.dispose(); map.dispose(); bump.dispose(); waterTex.dispose(); maskTex.dispose();
    },
  };
}

export { SUN, latLonToVec3 };
