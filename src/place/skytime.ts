// Real sun + weather for one place: kit sky/lights, night glows, rain/snow, puddles, rain bed.
import * as THREE from 'three';
import { ARENA_R } from '../shared/protocol.ts';
import type { Place } from '../shared/world.ts';
import { sunAt, localTime } from '../shared/sun.ts';
import { skyDrive } from './scenery/kit/sky.ts';
import { lightDrive } from './scenery/kit/lights.ts';
import type { SkyFrame } from './scenery/kit/sky.ts';
import type { LightFrame } from './scenery/kit/lights.ts';
import { kindOf, labelOf, parseWall, wallInstant, fetchSky } from './skyweather.ts';
import type { WeatherKind, SkyReport } from './skyweather.ts';
import { audio } from '../audio.ts';

export interface SkyLabel { text: string; isDay: boolean }

const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

const NIGHT_SUN = '#93a7dd';
const DUSK_SUN = '#ff9a5a';
const NIGHT_HEMI_SKY = '#33406e';
const NIGHT_HEMI_GND = '#1d2233';
const NIGHT_FOG = '#141c38';
const FOG_DAY = '#dfe2da';

function sunDir(el: number, az: number): THREE.Vector3 {
  const e = el * Math.PI / 180, a = az * Math.PI / 180;
  return new THREE.Vector3(
    Math.cos(e) * Math.sin(a), Math.sin(e), -Math.cos(e) * Math.cos(a),
  );
}

export interface Skytime {
  update(t: number, dt: number, camPos: THREE.Vector3): void;
  label(): SkyLabel;
  dispose(): void;
}

/** Soft round sprite so snowflakes and lantern dots never render as squares. */
function softDot(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.5, 'rgba(255,255,255,0.9)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

export function createSkytime(o: {
  scene: THREE.Scene;
  place: Place;
  stories: Array<{ x: number; y: number; z: number }>;
  heightAt(x: number, z: number): number;
}): Skytime {
  const { scene, place } = o;
  const sky = skyDrive();
  const lights = lightDrive();
  const params = new URLSearchParams(location.search);
  const wallOverride = parseWall(params.get('time'));
  const weatherOverride = (params.get('weather') ?? '').toLowerCase() as WeatherKind | '';
  const forced = weatherOverride && (
    ['clear', 'partly', 'overcast', 'fog', 'drizzle', 'rain', 'snow', 'storm'] as string[]
  ).includes(weatherOverride)
    ? weatherOverride as WeatherKind
    : null;

  let report: SkyReport | null = null;
  let reportAt = 0;
  let lastFetch = 0;
  // First call fetches at once; later calls are throttled to one per 10 min.
  async function fetchSkyThrottled(first = false): Promise<void> {
    if (forced) return;
    const now = performance.now();
    if (!first && now - lastFetch < 10 * 60 * 1000) return;
    lastFetch = now;
    const j = await fetchSky(place);
    if (j) { report = j; reportAt = performance.now(); }
  }
  void fetchSkyThrottled(true);

  // Warm emissive materials (lantern glass, windows, bunting bulbs): tree and
  // grass fills use green emissive and are left alone.
  const glowMats: Array<{ m: THREE.MeshStandardMaterial; base: number }> = [];
  scene.traverse((ob) => {
    const mesh = ob as THREE.Mesh;
    if (!mesh.isMesh) return;
    const mt = mesh.material as THREE.MeshStandardMaterial | undefined;
    if (!mt || !(mt as THREE.MeshStandardMaterial).isMeshStandardMaterial) return;
    if (mt.emissiveIntensity < 0.3) return;
    const e = mt.emissive;
    if (e.r > 0.4 && e.r >= e.g && e.g >= e.b) glowMats.push({ m: mt, base: mt.emissiveIntensity });
  });
  let glowRestored = true;

  // One additive Points cloud: story-post lanterns plus fence bunting.
  const glowPos: number[] = [];
  for (const s of o.stories) glowPos.push(s.x, s.y + 0.45, s.z);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const x = Math.cos(a) * (ARENA_R + 0.5), z = Math.sin(a) * (ARENA_R + 0.5);
    glowPos.push(x, o.heightAt(x, z) + 1.35, z);
  }
  const glowGeo = new THREE.BufferGeometry();
  glowGeo.setAttribute('position', new THREE.Float32BufferAttribute(glowPos, 3));
  const dotTex = softDot();
  const glowMat = new THREE.PointsMaterial({
    color: '#ffbe78', size: 0.55, transparent: true, opacity: 0, map: dotTex,
    blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true,
  });
  const glowPts = new THREE.Points(glowGeo, glowMat);
  glowPts.frustumCulled = false;
  scene.add(glowPts);

  // Rain streaks: one LineSegments, drops recycled around the camera.
  const DROPS = 600;
  const rainGeo = new THREE.BufferGeometry();
  const rainPos = new Float32Array(DROPS * 2 * 3);
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rainMat = new THREE.LineBasicMaterial({ color: '#7d94a8', transparent: true, opacity: 0.6 });
  const rain = new THREE.LineSegments(rainGeo, rainMat);
  rain.frustumCulled = false;
  rain.visible = false;
  scene.add(rain);
  const dropSeed = new Float32Array(DROPS * 3);
  for (let i = 0; i < DROPS * 3; i++) dropSeed[i] = Math.random();

  // Snow: soft points drifting down.
  const FLAKES = 700;
  const snowGeo = new THREE.BufferGeometry();
  const snowPos = new Float32Array(FLAKES * 3);
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
  const snowMat = new THREE.PointsMaterial({
    color: '#ffffff', size: 0.2, transparent: true, opacity: 0.95, map: dotTex, depthWrite: false,
  });
  const snow = new THREE.Points(snowGeo, snowMat);
  snow.frustumCulled = false;
  snow.visible = false;
  scene.add(snow);
  const flakeSeed = new Float32Array(FLAKES * 3);
  for (let i = 0; i < FLAKES * 3; i++) flakeSeed[i] = Math.random();

  // Light snow cover on the play disc, and glossy puddles when it rains.
  const snowDisc = new THREE.Mesh(
    new THREE.CircleGeometry(ARENA_R + 4, 40),
    new THREE.MeshStandardMaterial({
      color: '#eef2f8', roughness: 0.9, transparent: true, opacity: 0, depthWrite: false,
    }),
  );
  snowDisc.rotation.x = -Math.PI / 2;
  snowDisc.position.y = 0.08;
  snowDisc.visible = false;
  scene.add(snowDisc);
  const puddleGeo = new THREE.BufferGeometry();
  {
    const discs: THREE.BufferGeometry[] = [];
    const spots: Array<[number, number, number]> = [
      [8, -6, 2.2], [-11, 4, 1.6], [4, 12, 1.9], [-5, -13, 1.4], [14, 7, 1.5], [-15, -9, 1.8],
    ];
    for (const [x, z, r] of spots) {
      const g2 = new THREE.CircleGeometry(r, 20);
      g2.rotateX(-Math.PI / 2);
      g2.translate(x, 0.06, z);
      discs.push(g2);
    }
    // Merge by hand: identical attributes, small counts.
    let total = 0;
    for (const d of discs) total += d.attributes.position!.count;
    const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), uv = new Float32Array(total * 2);
    let off = 0;
    for (const d of discs) {
      const n = d.attributes.position!.count;
      pos.set(d.attributes.position!.array as Float32Array, off * 3);
      nor.set(d.attributes.normal!.array as Float32Array, off * 3);
      uv.set(d.attributes.uv!.array as Float32Array, off * 2);
      off += n;
      d.dispose();
    }
    puddleGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    puddleGeo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    puddleGeo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  }
  const puddleMat = new THREE.MeshStandardMaterial({
    color: '#9fb6c8', roughness: 0.06, metalness: 0.15, transparent: true, opacity: 0, depthWrite: false,
  });
  const puddles = new THREE.Mesh(puddleGeo, puddleMat);
  puddles.visible = false;
  scene.add(puddles);

  // Rain bed + thunder: own tiny WebAudio, follows the mute switch.
  let actx: AudioContext | null = null;
  let rainGain: GainNode | null = null;
  function ensureAudio(): void {
    if (actx || typeof AudioContext === 'undefined') return;
    try {
      actx = new AudioContext();
      const len = actx.sampleRate * 2;
      const buf = actx.createBuffer(1, len, actx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const src = actx.createBufferSource();
      src.buffer = buf; src.loop = true;
      const f = actx.createBiquadFilter();
      f.type = 'lowpass'; f.frequency.value = 1400;
      rainGain = actx.createGain();
      rainGain.gain.value = 0;
      src.connect(f); f.connect(rainGain); rainGain.connect(actx.destination);
      src.start();
    } catch { actx = null; rainGain = null; }
  }
  // Thunder follows its flash by a beat: light first, sound after.
  let thunderAt = -1;
  function thunder(): void {
    if (!actx || audio.muted) return;
    try {
      const c = actx, tt = c.currentTime + 0.05;
      const src = c.createBufferSource();
      const len = c.sampleRate;
      const buf = c.createBuffer(1, len, c.sampleRate);
      const dd = buf.getChannelData(0);
      for (let i = 0; i < dd.length; i++) dd[i] = (Math.random() * 2 - 1) * (1 - i / len);
      src.buffer = buf;
      const f = c.createBiquadFilter();
      f.type = 'lowpass'; f.frequency.value = 160;
      const gg = c.createGain();
      gg.gain.setValueAtTime(0.5, tt);
      gg.gain.exponentialRampToValueAtTime(0.001, tt + 1.2);
      src.connect(f); f.connect(gg); gg.connect(c.destination);
      src.start(tt);
    } catch { /* decorative */ }
  }

  const nowOf = (): Date => {
    if (!wallOverride) return new Date();
    return wallInstant(place.tz, wallOverride.h, wallOverride.m);
  };

  let lastMinute = -1;
  let el = 20, az = 180;
  let night = 0, dusk = 0;
  let kind: WeatherKind = 'clear';
  let condLabel = '';
  let tempC: number | null = null;
  let flash = 0;
  let dead = false;

  function recompute(): void {
    const now = nowOf();
    const s = sunAt(place.lat, place.lon, now);
    el = s.elevation; az = s.azimuth;
    night = clamp01((2 - el) / 6);
    dusk = clamp01(1 - Math.abs(el) / 7);
    const rep = report && performance.now() - reportAt < 20 * 60 * 1000 ? report : null;
    if (forced) {
      kind = forced;
      condLabel = labelOf(forced);
      tempC = rep ? Math.round(rep.temp) : null;
    } else if (rep) {
      const k = kindOf(rep.code);
      kind = k.kind; condLabel = k.label; tempC = Math.round(rep.temp);
    } else {
      kind = 'clear'; condLabel = ''; tempC = null;
    }
    const minute = Math.floor(now.getTime() / 60000);
    if (minute !== lastMinute) { lastMinute = minute; void fetchSkyThrottled(); }
  }

  const sunV = new THREE.Vector3();
  const moonV = new THREE.Vector3();
  const dirV = new THREE.Vector3();
  const skyF: SkyFrame = {
    sunDir: new THREE.Vector3(0, 1, 0),
    night: 0, dusk: 0, grey: 0, fog: 0, flash: 0, cover: 0.3,
  };
  const lightF: LightFrame = {
    dir: new THREE.Vector3(0, 1, 0), sun: '#fff', sunI: 2,
    hemiSky: '#fff', hemiGround: '#fff', hemiI: 0.6,
    fogColor: '#fff', fogNear: 60, fogFar: 200, envI: 0.4,
  };
  const tmpC = new THREE.Color();
  const baseHemi = { sky: '#bcd6f5', ground: '#8a6f4d', i: 0.55 };
  const baseSun = { color: '#ffdf9e', i: 2.0 };
  const baseFog = { color: '#e8e4d0', near: 60, far: 200, env: 0.35 };
  if (lights) {
    const b = lights.base();
    baseSun.color = b.sun; baseSun.i = b.sunI;
    baseHemi.sky = b.hemiSky; baseHemi.ground = b.hemiGround; baseHemi.i = b.hemiI;
    baseFog.color = b.fogColor; baseFog.near = b.fogNear; baseFog.far = b.fogFar;
    baseFog.env = b.envI;
  } else if (scene.fog instanceof THREE.Fog) {
    baseFog.color = `#${scene.fog.color.getHexString()}`;
    baseFog.near = scene.fog.near; baseFog.far = scene.fog.far;
  }
  recompute();

  function targets(): void {
    sunV.copy(sunDir(el, az));
    moonV.copy(sunV).negate();
    dirV.copy(sunV).lerp(moonV, night).normalize();

    const grey = kind === 'overcast' ? 0.85 : kind === 'storm' ? 0.8
      : kind === 'rain' ? 0.7 : kind === 'snow' ? 0.65
      : kind === 'drizzle' ? 0.6 : kind === 'fog' ? 0.3
      : kind === 'partly' ? 0.25 : 0;
    const fogF = kind === 'fog' ? 1 : kind === 'rain' ? 0.5
      : kind === 'storm' ? 0.5 : kind === 'snow' ? 0.15 : 0;
    const cover = kind === 'clear' ? 0.25 : kind === 'partly' ? 0.45
      : kind === 'overcast' ? 0.8 : kind === 'storm' ? 0.85
      : kind === 'rain' ? 0.75 : kind === 'snow' ? 0.7
      : kind === 'fog' ? 0.5 : 0.6;

    skyF.sunDir.copy(sunV);
    skyF.night = night; skyF.dusk = dusk;
    skyF.grey = grey; skyF.fog = fogF; skyF.flash = flash; skyF.cover = cover;

    let sunI = lerp(baseSun.i, 0.55, night);
    sunI = lerp(sunI, baseSun.i * 0.9, dusk * (1 - night));
    if (kind === 'overcast') sunI *= 0.4;
    else if (kind === 'storm' || kind === 'rain') sunI *= 0.35;
    else if (kind === 'fog') sunI *= 0.5;
    else if (kind === 'snow' || kind === 'drizzle') sunI *= 0.55;
    tmpC.set(baseSun.color).lerp(new THREE.Color(DUSK_SUN), dusk * (1 - night * 0.5));
    tmpC.lerp(new THREE.Color(NIGHT_SUN), night);
    if (grey > 0) tmpC.lerp(new THREE.Color('#c8ccd2'), grey * 0.5);
    lightF.dir.copy(dirV);
    lightF.sun = `#${tmpC.getHexString()}`;
    lightF.sunI = sunI;

    tmpC.set(baseHemi.sky).lerp(new THREE.Color(NIGHT_HEMI_SKY), night);
    if (grey > 0) tmpC.lerp(new THREE.Color('#9aa2ac'), grey * 0.6);
    lightF.hemiSky = `#${tmpC.getHexString()}`;
    tmpC.set(baseHemi.ground).lerp(new THREE.Color(NIGHT_HEMI_GND), night);
    lightF.hemiGround = `#${tmpC.getHexString()}`;
    lightF.hemiI = Math.max(baseHemi.i, lerp(baseHemi.i, 0.75, night) + grey * 0.15);

    if (kind === 'fog') {
      lightF.fogColor = el > -6 ? FOG_DAY : NIGHT_FOG;
      lightF.fogNear = 8; lightF.fogFar = 55;
    } else {
      tmpC.set(baseFog.color).lerp(new THREE.Color(NIGHT_FOG), night);
      lightF.fogColor = `#${tmpC.getHexString()}`;
      lightF.fogNear = baseFog.near; lightF.fogFar = baseFog.far;
    }
    lightF.envI = kind === 'rain' || kind === 'storm' || kind === 'drizzle'
      ? Math.max(baseFog.env, 0.75)
      : Math.max(baseFog.env, lerp(baseFog.env, 0.4, night));
  }

  // Current applied values: eased towards targets, never popping.
  const cur = { night: -1, dusk: 0, grey: 0, fog: 0, sunI: 2, flash: 0 };
  let nextRecompute = 0;

  function placePrecip(cam: THREE.Vector3, rainy: boolean): void {
    if (rainy) {
      rain.visible = true;
      const p = rainPos;
      for (let i = 0; i < DROPS; i++) {
        const sx = dropSeed[i * 3]!, sy = dropSeed[i * 3 + 1]!, sz = dropSeed[i * 3 + 2]!;
        const fall = ((sy + tNow * 1.4) % 1) * 18;
        const x = cam.x + (sx - 0.5) * 30;
        const y = cam.y + 10 - fall;
        const z = cam.z + (sz - 0.5) * 30;
        p[i * 6] = x; p[i * 6 + 1] = y; p[i * 6 + 2] = z;
        p[i * 6 + 3] = x + 0.18; p[i * 6 + 4] = y - 1.4; p[i * 6 + 5] = z + 0.08;
      }
      rainGeo.attributes.position!.needsUpdate = true;
    } else {
      rain.visible = false;
    }
  }

  function placeSnow(cam: THREE.Vector3, snowy: boolean): void {
    snow.visible = snowy;
    snowDisc.visible = snowy;
    if (!snowy) return;
    const p = snowPos;
    for (let i = 0; i < FLAKES; i++) {
      const sx = flakeSeed[i * 3]!, sy = flakeSeed[i * 3 + 1]!, sz = flakeSeed[i * 3 + 2]!;
      const fall = ((sy + tNow * 0.06) % 1) * 20;
      const sway = Math.sin(tNow * 0.9 + sx * 20) * 1.2;
      p[i * 3] = cam.x + (sx - 0.5) * 40 + sway;
      p[i * 3 + 1] = cam.y + 11 - fall;
      p[i * 3 + 2] = cam.z + (sz - 0.5) * 40;
    }
    snowGeo.attributes.position!.needsUpdate = true;
    const m = snowDisc.material as THREE.MeshStandardMaterial;
    m.opacity += ((kind === 'snow' ? 0.65 : 0) - m.opacity) * 0.05;
  }

  let tNow = 0;

  return {
    update(t: number, dt: number, camPos: THREE.Vector3): void {
      if (dead) return;
      tNow = t;
      if (t >= nextRecompute) {
        nextRecompute = t + 60; // the real sun moves slowly; re-solve each minute
        recompute();
      }
      targets();
      // Ease: quick to settle on entry, then invisible minute-to-minute drift.
      const k = 1 - Math.exp(-dt / 2.5);
      if (cur.night < 0) {
        cur.night = night; cur.dusk = dusk; cur.sunI = lightF.sunI;
        cur.grey = skyF.grey; cur.fog = skyF.fog;
      }
      cur.night += (night - cur.night) * k;
      cur.dusk += (dusk - cur.dusk) * k;
      cur.grey += (skyF.grey - cur.grey) * k;
      cur.fog += (skyF.fog - cur.fog) * k;
      cur.sunI += (lightF.sunI - cur.sunI) * k;

      if (kind === 'storm' && Math.random() < dt / 7) {
        flash = 1;
        thunderAt = t + 0.5 + Math.random() * 1.8;
      }
      if (thunderAt > 0 && t >= thunderAt) {
        thunderAt = -1;
        thunder();
      }
      flash *= Math.exp(-6 * dt);

      skyF.night = cur.night; skyF.dusk = cur.dusk;
      skyF.grey = cur.grey; skyF.fog = cur.fog; skyF.flash = flash;
      lightF.sunI = cur.sunI;
      try { sky?.set(skyF); } catch { /* scenery owns its dome */ }
      try {
        if (lights) lights.set(lightF);
        else if (scene.fog instanceof THREE.Fog) {
          scene.fog.color.set(lightF.fogColor);
          scene.fog.near = lightF.fogNear;
          scene.fog.far = lightF.fogFar;
        }
      } catch { /* scenery owns its rig */ }

      // Night glow: lanterns and windows warm up, sprites fade in.
      // Capped so an already-bright pane never clips to flat yellow.
      if (cur.night > 0.02 || cur.dusk > 0.02) {
        glowRestored = false;
        for (const g of glowMats) {
          g.m.emissiveIntensity = Math.min(
            g.base * (1 + cur.night * 0.9 + cur.dusk * 0.25), g.base + 1.0,
          );
        }
      } else if (!glowRestored) {
        glowRestored = true;
        for (const g of glowMats) g.m.emissiveIntensity = g.base;
      }
      glowMat.opacity = clamp01(cur.night * 0.95 + cur.dusk * 0.35);

      const rainy = kind === 'rain' || kind === 'drizzle' || kind === 'storm';
      const snowy = kind === 'snow';
      placePrecip(camPos, rainy);
      placeSnow(camPos, snowy);
      const wantPuddle = rainy ? 0.55 : 0;
      puddleMat.opacity += (wantPuddle - puddleMat.opacity) * k;
      puddles.visible = puddleMat.opacity > 0.02;

      // Rain bed follows the weather and the mute switch.
      if (rainy || kind === 'storm') ensureAudio();
      if (actx && rainGain) {
        try {
          if (actx.state === 'suspended') void actx.resume();
          const target = (rainy || kind === 'storm') && !audio.muted
            ? (kind === 'storm' ? 0.09 : 0.055) : 0;
          rainGain.gain.setTargetAtTime(target, actx.currentTime, 0.8);
        } catch { /* decorative */ }
      }
    },
    label(): SkyLabel {
      const now = nowOf();
      const time = localTime(place.tz, now);
      const isDay = el > -6;
      const text = condLabel && tempC !== null
        ? `${time} · ${condLabel} · ${tempC}°C`
        : condLabel ? `${time} · ${condLabel}` : time;
      return { text, isDay };
    },
    dispose(): void {
      dead = true;
      scene.remove(glowPts, rain, snow, snowDisc, puddles);
      glowGeo.dispose(); glowMat.dispose(); dotTex.dispose();
      rainGeo.dispose(); rainMat.dispose();
      snowGeo.dispose(); snowMat.dispose();
      (snowDisc.geometry as THREE.BufferGeometry).dispose();
      (snowDisc.material as THREE.Material).dispose();
      puddleGeo.dispose(); puddleMat.dispose();
      if (!glowRestored) for (const g of glowMats) {
        try { g.m.emissiveIntensity = g.base; } catch { /* gone */ }
      }
      try { actx?.close(); } catch { /* ignore */ }
      actx = null; rainGain = null;
    },
  };
}

