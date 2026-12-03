import * as THREE from 'three';
import { setFogBase } from './lights.ts';
import { KitScope, KitHandle, mergeGeos } from './scope.ts';

export type SkyHour = 'morning' | 'noon' | 'golden' | 'dusk' | 'overcast' | 'mist';

export interface SkyOpts {
  top: string;
  horizon: string;
  sunDir: THREE.Vector3;
  sunColor?: string;
  hour?: SkyHour; // when set, the hour palette replaces top/horizon/sun
  clouds?: { cover: number; color: string; speed: number };
}

/** Factors the skytime controller drives (all 0..1 except sunDir/cover). */
export interface SkyFrame {
  sunDir: THREE.Vector3;
  night: number; // 1 = full night sky with stars and moon
  dusk: number; // 1 = warm orange-pink horizon band
  grey: number; // 1 = overcast grey
  fog: number; // 1 = fog white-out
  flash: number; // lightning flash, decays in a frame or two
  cover: number; // cloud cover 0..1
}

export interface SkyDrive { set(f: SkyFrame): void }

/** The live sky dome, if a place scene built one and has not disposed it. */
let active: SkyDrive | null = null;
export function skyDrive(): SkyDrive | null {
  return active;
}

/** Time-of-day sky palettes. Nothing here is orange by default: noon and
 *  overcast/mist are neutral, and warm hours keep the warmth on the horizon. */
export const HOURSKY: Record<SkyHour, { top: string; horizon: string; sun: string; cover: number }> = {
  morning: { top: '#4a9fe6', horizon: '#f6ead2', sun: '#fff0cc', cover: 0.4 },
  noon: { top: '#2f84dc', horizon: '#d6eaf4', sun: '#fff6e8', cover: 0.35 },
  golden: { top: '#4488dc', horizon: '#f7d6ae', sun: '#ffd48a', cover: 0.33 },
  dusk: { top: '#3a4a8a', horizon: '#e88a6a', sun: '#ff9a5a', cover: 0.3 },
  overcast: { top: '#7a8a9a', horizon: '#d8d8d0', sun: '#f2f2ea', cover: 0.62 },
  mist: { top: '#8aa0a8', horizon: '#e4e4dc', sun: '#f5f2e8', cover: 0.5 },
};

// Toy-bright: washed-out tops gain the most, vivid skies stay vivid, never grey-brown.
function toy(hex: string, boost = 1.65, lift = 0.02): THREE.Color {
  const c = new THREE.Color(hex);
  const hsl = { h: 0, s: 0, l: 0 };
  c.getHSL(hsl);
  c.setHSL(hsl.h, Math.min(0.85, hsl.s * boost + 0.05), Math.min(0.9, hsl.l + lift));
  return c;
}

// Fixed night/dusk/weather stops; day stops come from the builder's palette.
const NIGHT_TOP = new THREE.Color('#0a1128');
const NIGHT_HOR = new THREE.Color('#16224a');
const MOON = new THREE.Color('#dfe8ff');
const DUSK_HOR = new THREE.Color('#ff8a5a');
const DUSK_SUN = new THREE.Color('#ffb066');
const GREY_TOP = new THREE.Color('#7a8a9a');
const GREY_HOR = new THREE.Color('#cfcfc8');
const FOG_TOP = new THREE.Color('#b8c4c8');
const FOG_HOR = new THREE.Color('#e8e8e2');
const CLOUD_NIGHT = new THREE.Color('#1c2748');

/** Gradient dome: horizon glow, sun disc, plus rounded puffy clay cloud clusters. */
export function sky(scope: KitScope, o: SkyOpts): KitHandle {
  // Themes without an hour get noon, or golden when their own horizon is warm: no orange-everywhere skies.
  const warm = new THREE.Color(o.horizon);
  const hour = o.hour ? HOURSKY[o.hour] : warm.r - warm.b > 0.3 ? HOURSKY.golden : HOURSKY.noon;
  const topHex = hour?.top ?? o.top;
  const horHex = hour?.horizon ?? o.horizon;
  const sunHex = hour?.sun ?? o.sunColor ?? '#fff2dc';
  const clouds = o.clouds ?? { cover: hour?.cover ?? 0.45, color: '#ffffff', speed: 0.008 };
  const top = toy(topHex), hor = hour ? new THREE.Color(horHex) : toy(horHex, 1.15, 0.03);
  // Cloud tint leans to warm white so dusk skies never render grey-brown.
  const cloudTint = new THREE.Color(clouds.color).lerp(new THREE.Color('#fff6e8'), 0.65);
  const hsl = { h: 0, s: 0, l: 0 };
  cloudTint.getHSL(hsl);
  if (hsl.l < 0.82) cloudTint.offsetHSL(0, -Math.min(0.08, hsl.s), 0.86 - hsl.l);
  if (hour) setFogBase(hor.getStyle());
  const uniforms = {
    uTop: { value: top },
    uHor: { value: hor },
    uSunDir: { value: o.sunDir.clone().normalize() },
    uSunCol: { value: new THREE.Color(sunHex) },
    uMoonDir: { value: o.sunDir.clone().normalize().negate() },
    uNight: { value: 0 },
    uFlash: { value: 0 },
    uTime: { value: 0 },
    uSpeed: { value: clouds.speed },
  };
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms,
    vertexShader: `varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `
      varying vec3 vDir;
      uniform vec3 uTop,uHor,uSunCol,uSunDir,uMoonDir;
      uniform float uTime,uSpeed,uNight,uFlash;
      void main(){
        vec3 d = normalize(vDir);
        float h = d.y;
        // Warm band hugs the horizon; the vivid top takes over quickly above it.
        // One smooth vertical blend (no bands): pale haze at the rim easing to the top colour.
        vec3 col = h >= 0.0 ? mix(uHor, uTop, pow(smoothstep(0.0, 0.8, h), 0.75)) : uHor;
        // Soft sun glow: wide faint bloom, tighter halo, small disc.
        float sunAmt = max(dot(d, normalize(uSunDir)), 0.0);
        col += uSunCol * (pow(sunAmt, 5.0) * 0.18 + pow(sunAmt, 40.0) * 0.22) * (1.0 - 0.5 * max(h, 0.0));
        col += uSunCol * (smoothstep(0.9992, 0.9996, sunAmt) * 2.5 + pow(sunAmt, 300.0) * 0.5);
        // Night: dark navy gradient, procedural stars with a twinkle, moon + halo.
        vec3 nightCol = h >= 0.0
          ? mix(vec3(0.055, 0.08, 0.17), vec3(0.016, 0.028, 0.085), smoothstep(0.02, 0.5, h))
          : vec3(0.04, 0.06, 0.13);
        col = mix(col, nightCol, uNight);
        if (uNight > 0.01 && h > 0.015) {
          vec3 cell = floor(d * 220.0);
          float hs = fract(sin(dot(cell, vec3(12.9898, 78.233, 45.164))) * 43758.5453);
          float star = smoothstep(0.9955, 1.0, hs);
          float tw = 0.7 + 0.3 * sin(uTime * 3.0 + hs * 40.0);
          col += vec3(0.95, 0.96, 1.0) * star * tw * uNight * 1.6 * smoothstep(0.015, 0.2, h);
          float mAmt = max(dot(d, normalize(uMoonDir)), 0.0);
          col += vec3(0.9, 0.94, 1.0)
            * (smoothstep(0.99955, 0.99985, mAmt) * 1.6 + pow(mAmt, 500.0) * 0.25) * uNight;
        }
        // Lightning: the whole dome blinks, never the geometry.
        col += vec3(0.85, 0.9, 1.0) * uFlash * 0.7;
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  scope.track(mat);
  const geo = new THREE.SphereGeometry(420, 28, 18);
  scope.track(geo);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  scope.add(mesh);
  scope.onUpdate((t) => { uniforms.uTime.value = t; });

  // Puffy clusters: one merged blobby geo, a few big drifting clay clouds.
  const group = new THREE.Group();
  const puff = cloudPuff(cloudTint);
  scope.track(puff);
  const count = Math.round(9 + clouds.cover * 10);
  const rnd = scope.rng(500 + Math.floor(clouds.cover * 100));
  const m = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, transparent: true, opacity: 0.92 });
  scope.track(m);
  const im = new THREE.InstancedMesh(puff, m, count);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), vv = new THREE.Vector3(), ss = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    const a = rnd() * Math.PI * 2;
    const el = 0.1 + rnd() * 0.5;
    const r = 200 + rnd() * 190; // different distances; farther ones are scaled up
    const k = r / 320;
    vv.set(Math.cos(a) * Math.cos(el) * r, Math.sin(el) * r, Math.sin(a) * Math.cos(el) * r);
    q.setFromEuler(new THREE.Euler(0, -a, 0));
    ss.set((2 + rnd() * 2) * k, (1.5 + rnd() * 0.9) * k, (1.5 + rnd() * 1.2) * k);
    m4.compose(vv, q, ss);
    im.setMatrixAt(i, m4);
  }
  im.instanceMatrix.needsUpdate = true;
  im.frustumCulled = false;
  group.add(im);
  scope.add(group);
  scope.onUpdate((t) => { group.rotation.y = t * clouds.speed * 0.6; });

  const puffTris = Math.round(puff.attributes.position!.count / 3) * count;

  // Day stops are this place's own palette; weather and night bend from them.
  const dayTop = top.clone(), dayHor = hor.clone(), daySun = new THREE.Color(sunHex);
  const dayCloud = cloudTint.clone();
  const tmpA = new THREE.Color(), tmpB = new THREE.Color();
  const ctl = {
    set(f: SkyFrame): void {
      tmpA.copy(dayTop).lerp(NIGHT_TOP, f.night).lerp(GREY_TOP, f.grey * 0.85).lerp(FOG_TOP, f.fog * 0.9);
      (uniforms.uTop.value as THREE.Color).copy(tmpA);
      tmpA.copy(dayHor).lerp(NIGHT_HOR, f.night);
      tmpB.copy(DUSK_HOR).lerp(tmpA, 1 - f.dusk * (1 - f.night * 0.4));
      tmpA.copy(tmpB).lerp(GREY_HOR, f.grey * 0.85).lerp(FOG_HOR, f.fog * 0.9);
      (uniforms.uHor.value as THREE.Color).copy(tmpA);
      tmpA.copy(daySun).lerp(DUSK_SUN, f.dusk).lerp(MOON, f.night * 0.9).lerp(GREY_TOP, f.grey * 0.5);
      (uniforms.uSunCol.value as THREE.Color).copy(tmpA);
      (uniforms.uSunDir.value as THREE.Vector3).copy(f.sunDir).normalize();
      (uniforms.uMoonDir.value as THREE.Vector3).copy(f.sunDir).normalize().negate();
      uniforms.uNight.value = f.night;
      uniforms.uFlash.value = f.flash;
      m.color.copy(dayCloud).lerp(CLOUD_NIGHT, f.night * 0.9).lerp(GREY_TOP, f.grey * 0.4);
      m.opacity = 0.92 - f.night * 0.35 - f.fog * 0.25;
      const want = Math.round(9 + f.cover * 10);
      im.count = Math.max(1, Math.min(count, want));
    },
  };
  active = ctl;
  const handle: KitHandle = {
    object: mesh,
    dispose: () => {
      if (active === ctl) active = null;
      scope.scene.remove(mesh); scope.scene.remove(group);
    },
    stats: { calls: 2, tris: 28 * 18 * 2 + puffTris },
  };
  return handle;
}

// 5 merged flattened spheres with a warm white belly: one clay cloud puff.
function cloudPuff(tint: THREE.Color): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const white = tint.clone().offsetHSL(0, 0, 0.06);
  const belly = tint.clone().lerp(new THREE.Color('#b9c8e0'), 0.55);
  const spots: [number, number, number, number][] = [
    [0, 0, 0, 10], [-9, -1.5, 2, 6.5], [9, -1.5, -1, 7], [-4, 2.5, -3, 5.5], [5, 2, 3, 6],
  ];
  for (const [x, y, z, r] of spots) {
    const g = new THREE.SphereGeometry(r, 12, 8);
    g.scale(1.1, 0.75, 1);
    g.translate(x, y, z);
    const p = g.attributes.position as THREE.BufferAttribute;
    const n = g.attributes.normal as THREE.BufferAttribute;
    const col = new Float32Array(p.count * 3);
    const c = new THREE.Color();
    for (let v = 0; v < p.count; v++) {
      c.copy(belly).lerp(white, Math.min(1, Math.max(0, n.getY(v) * 0.7 + 0.35)));
      col[v * 3] = c.r; col[v * 3 + 1] = c.g; col[v * 3 + 2] = c.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    parts.push(g);
  }
  return mergeGeos(parts);
}
