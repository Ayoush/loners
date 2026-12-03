import * as THREE from 'three';
import type { MountGlobe } from '../contract.ts';
import { COUNTRIES, PLACES, type Place } from '../shared/world.ts';
import type { Crowd } from '../shared/protocol.ts';
import { latLonToVec3, vec3ToLatLon } from './geo.ts';
import { gameById } from '../shared/games/catalog.ts';
import { buildEarth, SUN, type EarthData } from './earth.ts';
import { Borders, loadCountries } from './borders.ts';
import { GlobeProps } from './props.ts';
import { FOCUS_SIZE, LandmarkMarkers, type MarkerEntry } from './markers.ts';
import { GlobeWalkers } from './travellers.ts';
import { CardLayer, type LabelItem } from './cards.ts';
import { fitDistForCountry, nearestCountryIso, spreadForAnchors } from './focus.ts';
import { localTime } from '../shared/sun.ts';
import { buildSkyFx } from './sky.ts';
import { audio } from '../audio.ts';
import './globe.css';

type BeforeDive = (p: Place) => Promise<boolean>;

const OPEN = new Set(COUNTRIES.map((c) => c.iso));
const MIN_D = 1.08, MAX_D = 7;
const clamp = (v: number, a: number, b: number): number => Math.min(b, Math.max(a, v));

const easeInOut = (t: number): number => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const sstep = (a: number, b: number, x: number): number => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

interface Flight {
  y0: number; p0: number; d0: number; y1: number; p1: number; d1: number;
  t0: number; dur: number; dive?: Place; done?: () => void;
}

export const mountGlobe: MountGlobe = (el, o) => {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const beforeDive = (o as unknown as { beforeDive?: BeforeDive }).beforeDive;
  el.style.overflow = 'hidden';
  el.style.background = '#05060d';

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false; // throttled below
  renderer.domElement.style.display = 'block';
  renderer.domElement.style.touchAction = 'none';
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  el.appendChild(renderer.domElement);
  const cvs = renderer.domElement;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#05060d');
  const camera = new THREE.PerspectiveCamera(38, 1, 0.01, 400);
  camera.position.set(0, 0, 3);

  const placeholder = new THREE.Mesh(
    new THREE.SphereGeometry(1, 48, 32),
    new THREE.MeshStandardMaterial({ color: 0x2f6b4f, roughness: 0.9 }),
  );
  const spinGroup = new THREE.Group();
  spinGroup.rotation.order = 'YXZ';
  spinGroup.add(placeholder);
  scene.add(spinGroup);

  const sky = buildSkyFx(scene, SUN);
  const glowTex = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d')!;
    const grad = g.createRadialGradient(64, 64, 2, 64, 64, 62);
    grad.addColorStop(0, 'rgba(255,250,230,1)');
    grad.addColorStop(0.25, 'rgba(255,230,170,0.55)');
    grad.addColorStop(1, 'rgba(255,220,150,0)');
    g.fillStyle = grad; g.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  const sunGlow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.9,
    color: 0xffb870, // warm orange-gold halo like the demo's sun
  }));
  // Sun glow upper-left and the small moon ride the camera, like the demo,
  // so they always sit at the screen edges whatever the spin.
  scene.add(camera);
  sunGlow.position.set(-9.5, 6.0, -18);
  sunGlow.scale.setScalar(11);
  camera.add(sunGlow);
  const sunCore = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.9,
    color: 0xffe8c0,
  }));
  sunCore.position.copy(sunGlow.position);
  sunCore.scale.setScalar(3.4);
  camera.add(sunCore);
  const moon = new THREE.Mesh(
    new THREE.SphereGeometry(0.5, 24, 18),
    new THREE.MeshBasicMaterial({ color: 0xe9e5da }),
  );
  moon.position.set(6.2, 3.9, -15);
  moon.scale.setScalar(0.55);
  camera.add(moon);

  // Place labels always dive; country labels focus that country. Canvas taps
  // (landmark, label area, or within 46 px) are handled in screen space below.
  const cards = new CardLayer(
    el,
    (p) => { void tryDive(p); },
    (iso) => countryTap(iso),
    PLACES,
    COUNTRIES.map((c) => c.iso),
    (iso) => COUNTRIES.find((c) => c.iso === iso)?.name ?? iso,
    (p) => selectPlace(p),
  );
  const upLocal = new THREE.Vector3();
  const invSpin = new THREE.Quaternion();
  const streaks = document.createElement('div');
  streaks.className = 'dive-streaks';
  el.appendChild(streaks);
  const white = document.createElement('div');
  white.className = 'dive-white';
  el.appendChild(white);

  // ---- pose: critically damped actual -> target ----
  const tmpV1 = new THREE.Vector3();
  const tmpV2 = new THREE.Vector3();
  const tmpV3 = new THREE.Vector3();
  const tmpNdc = new THREE.Vector2();
  const ray = new THREE.Raycaster();
  const faceYawPitch = (lat: number, lon: number): { yaw: number; pitch: number } => {
    const v = latLonToVec3(lat, lon, 1, tmpV1);
    let p = Math.atan2(v.y, v.z);
    if (p > Math.PI / 2) p -= Math.PI;
    else if (p < -Math.PI / 2) p += Math.PI;
    const z1 = v.y * Math.sin(p) + v.z * Math.cos(p);
    return { yaw: -Math.atan2(v.x, z1), pitch: p };
  };
  const india = faceYawPitch(22.5, 80);
  let yaw = india.yaw, pitch = india.pitch, dist = 3;
  let tYaw = yaw, tPitch = pitch, tDist = dist;
  let vYaw = 0, vPitch = 0; // inertia on release
  let flight: Flight | null = null;
  let diving: { p: Place; t0: number; dur: number } | null = null;
  let lastTouch = performance.now();

  let earth: EarthData | null = null;
  let borders: Borders | null = null;
  let props: GlobeProps | null = null;
  let markers: LandmarkMarkers | null = null;
  const walkers = new GlobeWalkers();
  spinGroup.add(walkers.group);
  let hoverEntry: MarkerEntry | null = null;
  let hoverCountry: string | null = null;
  // First tap on a landmark selects it (label + Go pill); the second dives.
  let selectedPlace: string | null = null;
  const selectPlace = (p: Place): void => {
    lastTouch = performance.now();
    selectedPlace = p.id;
    cards.setSelected(`p:${p.id}`);
  };
  const clearSelection = (): void => {
    if (selectedPlace === null) return;
    selectedPlace = null;
    cards.setSelected(null);
  };
  // Focus model: the tapped/searched country, else the open country nearest
  // the screen centre. Far (dist >= 2.4) nothing is focused. Once set, the
  // idle auto-rotation stays off.
  let explicitFocus: string | null = null;
  let focusNow: string | null = null;
  let spread = 1;
  const radAt = (la: number, lo: number): number => (earth ? earth.radiusAt(la, lo) : 1);
  const gameName = (p: Place): string => gameById(p.game)?.name ?? p.game;
  interface Anchor { entry: MarkerEntry; x: number; y: number; facing: number; px: number; kind: 'place' | 'country' | 'dot' }
  const anchorPool: Anchor[] = [];
  let anchorN = 0;
  const tmpA = new THREE.Vector3();
  const tmpB = new THREE.Vector3();
  /** Nearest displayed anchor within 46 px of a screen point (css px). */
  const pickScreen = (sx: number, sy: number): Anchor | null => {
    let best: Anchor | null = null, bd = 46;
    for (let i = 0; i < anchorN; i++) {
      const a = anchorPool[i]!;
      const d = Math.hypot(a.x - sx, a.y - sy);
      if (d < bd) { bd = d; best = a; }
    }
    return best;
  };
  let crowd: Record<string, Crowd> = {};
  let crowdKey = '';
  let disposed = false;
  let raf = 0;
  let running = true;
  let sunDate = new Date(); // refreshed each minute for the sun + label clocks
  let lastSun = -999;
  let rect = { x: 0, y: 0, w: 2, h: 2 };
  let shadowFrame = 0;
  let lastShadowYaw = 99, lastShadowPitch = 99;

  const startDist = (): number => {
    const aspect = Math.max(0.3, el.clientWidth / Math.max(1, el.clientHeight));
    const vfov = (camera.fov * Math.PI) / 360;
    const hfov = Math.atan(Math.tan(vfov) * aspect);
    const half = Math.max(0.1, Math.min(vfov, hfov));
    return Math.min(MAX_D, 1.09 / (Math.sin(half) * 0.77)); // planet ~70% of height
  };
  dist = startDist(); tDist = dist;

  const flyTo = (lat: number, lon: number, d: number, done?: () => void, dur = 1.6, dive?: Place): void => {
    cancelReturn();
    const t = faceYawPitch(lat, lon);
    let y1 = t.yaw;
    while (y1 - yaw > Math.PI) y1 -= Math.PI * 2;
    while (y1 - yaw < -Math.PI) y1 += Math.PI * 2;
    const d1 = clamp(d, MIN_D, MAX_D);
    tYaw = y1; tPitch = t.pitch; tDist = d1;
    if (reduced) {
      yaw = y1; pitch = t.pitch; dist = d1;
      cards.flash();
      try { done?.(); } catch { /* ignore */ }
      if (dive) startDive(dive);
      return;
    }
    flight = { y0: yaw, p0: pitch, d0: dist, y1, p1: t.pitch, d1, t0: performance.now(), dur: dur * 1000, dive, done };
  };

  function onPlaceTap(p: Place): void {
    lastTouch = performance.now();
    flyTo(p.lat, p.lon, 1.5, undefined, 1.1, p);
  }

  async function tryDive(p: Place): Promise<void> {
    if (diving || !earth) return;
    lastTouch = performance.now();
    if (beforeDive) {
      try {
        const ok = await beforeDive(p);
        if (!ok || disposed || diving) return;
      } catch { return; }
    }
    try { o.onDive?.(p); } catch { /* preload must not break the dive */ }
    onPlaceTap(p);
  }

  /** 2.4s movie dive: banks, spirals in, fov widens, streaks + white, then onEnter. */
  function startDive(p: Place): void {
    if (diving || disposed) return;
    try { audio.play('whoosh'); } catch { /* sound is decorative */ }
    if (reduced) {
      dist = 1.12; camera.fov = 70; camera.updateProjectionMatrix();
      white.style.opacity = '1';
      try { o.onEnter(p); } catch { /* ignore */ }
      return;
    }
    document.body.classList.add('flying');
    diving = { p, t0: performance.now(), dur: 2400 };
  }

  // ---- picking (preallocated temps, no per-frame allocs) ----
  const pickAt = (cx: number, cy: number): { lat: number; lon: number } | null => {
    tmpNdc.set(((cx - rect.x) / rect.w) * 2 - 1, -((cy - rect.y) / rect.h) * 2 + 1);
    ray.setFromCamera(tmpNdc, camera);
    const b = ray.ray.origin.dot(ray.ray.direction);
    const c = ray.ray.origin.lengthSq() - 1.05 * 1.05;
    const h = b * b - c;
    if (h < 0) return null;
    const t = -b - Math.sqrt(h);
    if (t < 0) return null;
    tmpV1.copy(ray.ray.origin).addScaledVector(ray.ray.direction, t);
    spinGroup.worldToLocal(tmpV1);
    return vec3ToLatLon(tmpV1.normalize());
  };
  const toScreen = (w: THREE.Vector3): { x: number; y: number; facing: number } => {
    tmpV3.copy(w).project(camera);
    tmpV1.copy(w).normalize();
    tmpV2.copy(camera.position).normalize();
    return { x: (tmpV3.x * 0.5 + 0.5) * rect.w, y: (-tmpV3.y * 0.5 + 0.5) * rect.h, facing: tmpV1.dot(tmpV2) };
  };

  // ---- controls: grab-the-globe (surface follows the finger) ----
  const ac = new AbortController();
  const sig = ac.signal;
  const pointers = new Map<number, { x: number; y: number }>();
  let downAt = 0, moved = 0, pinchD = 0, hoverQueued = false;
  let lastMoveT = 0;
  // Labels fade while the globe is dragged, back 250 ms after release.
  let dragTimer = 0;
  const setDragging = (on: boolean): void => {
    if (on) {
      cards.setDragging(true);
      if (dragTimer) { window.clearTimeout(dragTimer); dragTimer = 0; }
    } else if (!dragTimer) {
      dragTimer = window.setTimeout(() => { dragTimer = 0; cards.setDragging(false); }, 250);
    }
  };

  // Radians per pixel at the SURFACE (the globe bulges a full radius toward
  // the camera, so depth is dist - 1, not dist).
  const pxToRad = (): number => (2 * Math.max(0.2, dist - 1) * Math.tan((camera.fov * Math.PI) / 360)) / Math.max(1, rect.h);

  cvs.addEventListener('pointerdown', (e) => {
    cvs.setPointerCapture(e.pointerId);
    setDragging(true);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 1) {
      downAt = performance.now(); moved = 0;
      flight = null; cancelReturn(); vYaw = vPitch = 0; lastMoveT = 0;
    } else if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      pinchD = Math.hypot(a!.x - b!.x, a!.y - b!.y);
    }
    lastTouch = performance.now();
  }, { signal: sig });

  cvs.addEventListener('pointermove', (e) => {
    const p = pointers.get(e.pointerId);
    if (!p) {
      if (e.pointerType === 'mouse' && !hoverQueued) {
        hoverQueued = true;
        const hx = e.clientX, hy = e.clientY;
        requestAnimationFrame(() => {
          hoverQueued = false;
          if (disposed || !borders || !earth || diving) return;
          const hit = pickScreen(hx - rect.x, hy - rect.y);
          const entry = hit?.entry ?? null;
          if (entry !== hoverEntry) {
            hoverEntry = entry;
            markers?.setHover(entry);
          }
          const ll = pickAt(hx, hy);
          const c = ll && !hit ? borders.pick(ll.lat, ll.lon) : null;
          const iso = c ? c.iso : null;
          if (iso !== hoverCountry) {
            hoverCountry = iso;
            let stamped = false;
            try { stamped = o.stamped().has(c?.iso ?? ''); } catch { /* offline */ }
            borders.setHover(c, stamped);
          }
          cvs.style.cursor = hit || c ? 'pointer' : 'grab';
          if (hoverCountry) borders.moveLabel(hx - rect.x, hy - rect.y);
        });
      }
      return;
    }
    const evts = typeof e.getCoalescedEvents === 'function' ? e.getCoalescedEvents() : [e];
    if (pointers.size === 1) {
      setDragging(true);
      const k = pxToRad();
      const now = performance.now();
      const dtms = Math.max(1, now - (lastMoveT || now - 8));
      lastMoveT = now;
      for (const ce of evts) {
        const dx = (ce as PointerEvent).clientX - p.x, dy = (ce as PointerEvent).clientY - p.y;
        p.x = (ce as PointerEvent).clientX; p.y = (ce as PointerEvent).clientY;
        moved += Math.abs(dx) + Math.abs(dy);
        // Grab: the surface follows the finger (drag right/down -> surface right/down).
        tYaw += dx * k;
        tPitch = clamp(tPitch - dy * k, -1.2, 1.2);
        // Timestamped flick velocity, capped: batched events can't wind it up.
        const inst = k / (dtms / 1000) / Math.max(1, evts.length);
        vYaw = clamp(0.7 * vYaw + 0.3 * dx * inst, -2, 2);
        vPitch = clamp(0.7 * vPitch - 0.3 * dy * inst, -2, 2);
      }
      lastTouch = now;
    } else if (pointers.size === 2) {
      for (const ce of evts) {
        if ((ce as PointerEvent).pointerId === e.pointerId) { p.x = (ce as PointerEvent).clientX; p.y = (ce as PointerEvent).clientY; }
      }
      const [a, b] = [...pointers.values()];
      const d = Math.hypot(a!.x - b!.x, a!.y - b!.y);
      if (pinchD > 0 && d > 0) tDist = clamp(tDist * (pinchD / d), MIN_D, MAX_D);
      pinchD = d;
      lastTouch = performance.now();
    }
  }, { signal: sig });

  const endPointer = (e: PointerEvent): void => {
    pointers.delete(e.pointerId);
    setDragging(false);
    if (pointers.size === 0 && performance.now() - downAt < 450 && moved < 7 && !diving) {
      // One tap selects a landmark (label + Go); a second tap dives.
      // A dot or bare land focuses that country instead.
      const hit = pickScreen(e.clientX - rect.x, e.clientY - rect.y);
      if (hit) {
        if (hit.kind === 'place') {
          const p = hit.entry.place!;
          if (selectedPlace === p.id) { void tryDive(p); return; }
          selectPlace(p);
          return;
        }
        clearSelection();
        countryTap(hit.entry.iso);
        return;
      }
      const ll = pickAt(e.clientX, e.clientY);
      if (ll && borders) {
        const c = borders.pick(ll.lat, ll.lon);
        if (c) countryTap(c.iso);
      }
    }
  };
  const fitHere = (iso: string): number => {
    const aspect = Math.max(0.3, el.clientWidth / Math.max(1, el.clientHeight));
    // Cap below the far threshold so every country actually focuses:
    // otherwise wide countries sit at far view with no clickable places.
    return Math.min(2.3, fitDistForCountry(iso, aspect, camera.fov, radAt));
  };
  const countryTap = (iso: string): void => {
    lastTouch = performance.now();
    clearSelection();
    if (OPEN.has(iso)) {
      explicitFocus = iso;
      const inCountry = PLACES.filter((p) => p.iso === iso);
      if (inCountry.length === 1) { void tryDive(inCountry[0]!); return; }
      const ref = COUNTRIES.find((x) => x.iso === iso);
      const c = borders?.byIso(iso);
      flyTo(ref ? ref.lat : (c?.label[1] ?? 22.5), ref ? ref.lon : (c?.label[0] ?? 80), fitHere(iso), undefined, 1.6);
    } else {
      const c = borders?.byIso(iso);
      o.onClosedCountry(iso, c?.name ?? iso);
    }
  };
  cvs.addEventListener('pointerup', endPointer, { signal: sig });
  cvs.addEventListener('pointercancel', (e) => { pointers.delete(e.pointerId); setDragging(false); }, { signal: sig });

  cvs.addEventListener('wheel', (e) => {
    e.preventDefault();
    if (diving) return;
    flight = null;
    tDist = clamp(tDist * Math.exp(e.deltaY * 0.0011), MIN_D, MAX_D);
    lastTouch = performance.now();
  }, { signal: sig, passive: false });

  cvs.addEventListener('dblclick', (e) => {
    if (diving) return;
    const ll = pickAt(e.clientX, e.clientY);
    const d = Math.max(MIN_D, tDist * 0.62);
    if (ll) flyTo(ll.lat, ll.lon, d, undefined, 0.8);
    else { flight = null; tDist = d; }
    lastTouch = performance.now();
  }, { signal: sig });

  el.tabIndex = 0;
  cvs.addEventListener('pointerdown', () => {
    try { (document.activeElement as HTMLElement | null)?.blur?.(); } catch { /* ignore */ }
    el.focus({ preventScroll: true });
  }, { signal: sig });
  window.addEventListener('keydown', (e) => {
    const tag = (document.activeElement?.tagName ?? '').toLowerCase();
    if (tag === 'input' || tag === 'textarea' || document.querySelector('dialog[open]')) return;
    if (diving) return;
    const step = 0.12;
    // ArrowRight reveals the east: the surface slides left under the camera.
    // Vertical arrows match the grab (Up = surface up, like dragging up).
    if (e.key === 'ArrowLeft') tYaw += step;
    else if (e.key === 'ArrowRight') tYaw -= step;
    else if (e.key === 'ArrowUp') tPitch = clamp(tPitch + step, -1.2, 1.2);
    else if (e.key === 'ArrowDown') tPitch = clamp(tPitch - step, -1.2, 1.2);
    else if (e.key === '+' || e.key === '=') tDist = Math.max(MIN_D, tDist * 0.9);
    else if (e.key === '-' || e.key === '_') tDist = Math.min(MAX_D, tDist * 1.1);
    else return;
    e.preventDefault();
    flight = null;
    lastTouch = performance.now();
  }, { signal: sig });

  // ---- boot: texture/props/markers in parallel behind the placeholder ----
  const idle = (fn: () => void): void => {
    const w = window as unknown as { requestIdleCallback?: (f: () => void) => void };
    if (w.requestIdleCallback) w.requestIdleCallback(fn);
    else setTimeout(fn, 60);
  };
  const ready = (async (): Promise<void> => {
    const built = await buildEarth();
    if (disposed) { built.dispose(); return; }
    spinGroup.remove(placeholder);
    placeholder.geometry.dispose();
    (placeholder.material as THREE.Material).dispose();
    built.group.rotation.order = 'YXZ';
    scene.remove(built.group);
    spinGroup.add(built.group);
    earth = built;
    const gp = new GlobeProps();
    const [raw] = await Promise.all([loadCountries(), gp.build(built)]);
    if (disposed) { gp.dispose(); return; }
    props = gp;
    spinGroup.add(props.group);
    if (disposed) return;
    borders = new Borders(raw, built.radiusAt, el);
    spinGroup.add(borders.group);
    markers = new LandmarkMarkers();
    markers.group.rotation.order = 'YXZ';
    await markers.build(built);
    if (disposed) return;
    spinGroup.add(markers.group);
    walkers.rebalance(PLACES, crowd, built);
    idle(() => { if (!disposed) walkers.rebalance(PLACES, crowd, built); });
  })();
  ready.catch(() => { /* placeholder globe stays, still rotatable */ });

  // After backing out of a place we start close, then ease out to the
  // overview. Any new flight or grab cancels that return trip, so a quick
  // second dive is never clobbered by it.
  let focusReturn = 0;
  const cancelReturn = (): void => {
    if (focusReturn) { window.clearTimeout(focusReturn); focusReturn = 0; }
  };
  if (o.focus) {
    const p = PLACES.find((x) => x.id === o.focus);
    if (p) {
      const t = faceYawPitch(p.lat, p.lon);
      yaw = tYaw = t.yaw; pitch = tPitch = t.pitch; dist = tDist = 1.55;
      focusReturn = window.setTimeout(() => {
        focusReturn = 0;
        if (!disposed && !diving) flyTo(COUNTRIES[0]!.lat, COUNTRIES[0]!.lon, startDist(), undefined, 2.2);
      }, 900);
    }
  }

  const poll = window.setInterval(() => {
    try { crowd = o.online() ?? {}; } catch { crowd = {}; }
    try {
      const key = JSON.stringify(crowd);
      if (key !== crowdKey && earth) {
        crowdKey = key;
        walkers.rebalance(PLACES, crowd, earth);
      }
    } catch { /* keep the last walkers */ }
  }, 1000);
  try { crowd = o.online() ?? {}; } catch { crowd = {}; }

  const resize = (): void => {
    const w = el.clientWidth || 2, h = el.clientHeight || 2;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    const r = cvs.getBoundingClientRect();
    rect = { x: r.left, y: r.top, w: Math.max(1, r.width), h: Math.max(1, r.height) };
  };
  const ro = new ResizeObserver(resize);
  ro.observe(el);
  resize();

  document.addEventListener('visibilitychange', () => {
    running = !document.hidden;
    if (running && !disposed) loop();
  }, { signal: sig });

  // Frame-time ring for the perf report (p50/p95 over rotating + zooming).
  const times = new Float32Array(600);
  let timeN = 0;
  (window as unknown as { __lonersGlobePerf?: () => unknown }).__lonersGlobePerf = () => {
    const n = Math.min(timeN, times.length);
    const arr = Array.from(times.slice(0, n)).sort((a, b) => a - b);
    const q = (f: number): number => (arr.length ? arr[Math.min(arr.length - 1, Math.floor(arr.length * f))]! : 0);
    return {
      n, p50: +q(0.5).toFixed(2), p95: +q(0.95).toFixed(2),
      calls: renderer.info.render.calls, triangles: renderer.info.render.triangles,
    };
  };
  // Numeric hook for the grab-feel check: project a lat/lon to screen px.
  (window as unknown as { __lonersGlobePose?: () => unknown }).__lonersGlobePose = () => ({
    yaw, tYaw, pitch, tPitch, dist, tDist, fov: camera.fov, rectH: rect.h,
  });
  // (Temporary layer toggles lived here during debugging; removed to keep it lean.)
  (window as unknown as { __lonersGlobePick?: (x: number, y: number) => { lat: number; lon: number } | null }).__lonersGlobePick = (x, y) => {
    spinGroup.updateMatrixWorld();
    return pickAt(x, y);
  };
  (window as unknown as { __lonersGlobeProject?: (lat: number, lon: number) => { x: number; y: number } }).__lonersGlobeProject = (lat, lon) => {
    spinGroup.updateMatrixWorld();
    const w = earth
      ? latLonToVec3(lat, lon, earth.radiusAt(lat, lon), tmpV2).applyMatrix4(spinGroup.matrixWorld)
      : latLonToVec3(lat, lon, 1, tmpV2).applyMatrix4(spinGroup.matrixWorld);
    const s = toScreen(w);
    return { x: s.x, y: s.y };
  };
  // Test + debug hooks: current focus and every clickable anchor this frame.
  (window as unknown as { __lonersGlobeState?: () => unknown }).__lonersGlobeState = () => ({
    dist, focus: focusNow, explicit: explicitFocus, spread,
    anchors: anchorPool.slice(0, anchorN).map((a) => ({
      key: a.kind === 'country' ? a.entry.iso : a.entry.place!.id,
      kind: a.kind, x: Math.round(a.x * 10) / 10, y: Math.round(a.y * 10) / 10,
    })),
  });

  const clock = new THREE.Clock();
  let logged = false;
  let frames = 0;

  const loop = (): void => {
    if (disposed || !running) return;
    raf = requestAnimationFrame(loop);
    const dt = Math.min(0.05, clock.getDelta());
    const t = clock.elapsedTime;
    times[timeN % times.length] = dt * 1000;
    timeN++;

    if (diving && earth) {
      const k = clamp((performance.now() - diving.t0) / diving.dur, 0, 1);
      const e = Math.pow(k, 2.2); // starts slow, accelerates
      dist = 1.5 + (1.05 - 1.5) * e;
      tDist = dist;
      const aim = faceYawPitch(diving.p.lat, diving.p.lon); // the landmark stays dead centre
      while (aim.yaw - yaw > Math.PI) aim.yaw -= Math.PI * 2;
      while (aim.yaw - yaw < -Math.PI) aim.yaw += Math.PI * 2;
      const pull = 1 - Math.exp(-6 * dt);
      yaw += (aim.yaw - yaw) * pull; pitch += (aim.pitch - pitch) * pull;
      tYaw = yaw; tPitch = pitch;
      camera.fov = 45 + (70 - 45) * e;
      camera.updateProjectionMatrix();
      camera.up.set(Math.sin(k * 0.35), Math.cos(k * 0.35), 0);
      streaks.style.opacity = String(sstep(0.12, 0.65, k) * 0.9);
      white.style.opacity = String(sstep(0.72, 1, k));
      if (props) { props.update(t * (1 + k * 14), dist); }
      if (k >= 1) {
        const p = diving.p;
        diving = null;
        try { o.onEnter(p); } catch { /* main handles */ }
      }
    } else if (flight) {
      const k = clamp((performance.now() - flight.t0) / flight.dur, 0, 1);
      const e = easeInOut(k);
      yaw = flight.y0 + (flight.y1 - flight.y0) * e;
      pitch = flight.p0 + (flight.p1 - flight.p0) * e;
      dist = flight.d0 + (flight.d1 - flight.d0) * e;
      tYaw = yaw; tPitch = pitch; tDist = dist;
      vYaw = vPitch = 0;
      if (k >= 1) {
        const d = flight.dive, done = flight.done;
        flight = null;
        cards.flash();
        try { done?.(); } catch { /* ignore */ }
        if (d) startDive(d);
      }
    } else {
      // Idle drift stops once a country is focused, and never runs when close.
      if (!reduced && !explicitFocus && dist >= 2.4 && performance.now() - lastTouch > 5000 && pointers.size === 0) tYaw += dt * 0.03;
      else if (pointers.size === 0 && (Math.abs(vYaw) > 0.02 || Math.abs(vPitch) > 0.02)) {
        tYaw += vYaw * dt;
        tPitch = clamp(tPitch + vPitch * dt, -1.2, 1.2);
        const damp = Math.exp(-dt * 8);
        vYaw *= damp; vPitch *= damp;
      } else if (pointers.size === 0) {
        vYaw = vPitch = 0;
      }
      // Critically damped follow: no oscillation, no per-frame allocations.
      const ky = 1 - Math.exp(-dt * 14), kd = 1 - Math.exp(-dt * 7);
      yaw += (tYaw - yaw) * ky;
      pitch += (tPitch - pitch) * ky;
      dist += (tDist - dist) * kd;
    }

    spinGroup.rotation.y = yaw;
    spinGroup.rotation.x = pitch;
    camera.position.set(0, 0, dist);
    camera.lookAt(0, 0, 0);
    spinGroup.updateMatrixWorld();

    if (earth) earth.setTime(t);
    if (earth && t - lastSun > 60) {
      lastSun = t;
      sunDate = new Date();
      try { earth.updateSun(sunDate); } catch { /* the last sun stands */ }
    }
    if (props && !diving) props.update(t, dist);
    if (borders) {
      tmpV1.copy(camera.position);
      borders.setCam(tmpV1);
    }
    const zoomT = 1 - sstep(2.0, 3.2, dist);
    if (borders) borders.setZoom(zoomT);
    tmpV1.copy(camera.position).normalize();
    spinGroup.worldToLocal(tmpV2.copy(tmpV1));
    tmpV2.normalize();
    if (markers) {
      // Focus first: far shows one landmark per country; close shows the
      // focused country's full landmarks, other places as dots.
      const farNow = dist >= 2.4;
      focusNow = farNow ? null
        : (explicitFocus && OPEN.has(explicitFocus) ? explicitFocus
          : nearestCountryIso(yaw, pitch, dist, rect.w, rect.h, camera.fov, radAt));
      spread = farNow || !earth ? 1 : spreadForAnchors(spreadScratch);
      markers.setFocusMode(focusNow, spread);
      if (borders) borders.setFocusIso(focusNow);
      markers.sync(dist, tmpV2, upLocal.set(0, 1, 0).applyQuaternion(invSpin.copy(spinGroup.quaternion).invert()), dt);
      markers.update(t);
    }
    // Walkers cost ~8 calls each and are sub-pixel until close: hide them
    // above dist 2.0 so the country view stays inside the triangle budget.
    walkers.group.visible = dist < 2.0;
    if (earth && walkers.group.visible) walkers.update(t, dt, earth);

    if (sky) {
      (sky.starUniforms.uTime as THREE.IUniform).value = t;
      (sky.crossUniforms.uTime as THREE.IUniform).value = t;
      (sky.atmoUniforms.camPos as THREE.IUniform).value.copy(camera.position);
    }

    // Shadow map: refresh only when the sun-relative pose moved or every 4th frame.
    shadowFrame++;
    const dyaw = Math.abs(yaw - lastShadowYaw), dpit = Math.abs(pitch - lastShadowPitch);
    if (shadowFrame % 4 === 0 || dyaw > 0.03 || dpit > 0.03) {
      lastShadowYaw = yaw; lastShadowPitch = pitch;
      renderer.shadowMap.needsUpdate = true;
    }

    layoutCards();
    renderer.render(scene, camera);
    frames++;
    if (!logged) {
      logged = true;
      console.log(`[globe] calls=${renderer.info.render.calls} triangles=${renderer.info.render.triangles}`);
    }
    if (frames === 120) {
      console.log(`[globe-warm] calls=${renderer.info.render.calls} triangles=${renderer.info.render.triangles}`);
    }
  };

  // Anchors: every clickable screen point this frame (country / place / dot).
  const spreadScratch: Array<{ x: number; y: number; px: number }> = [];
  const labelItems: LabelItem[] = [];
  const pinScratch: Array<{ x: number; y: number }> = [];
  const layoutCards = (): void => {
    anchorN = 0;
    spreadScratch.length = 0;
    labelItems.length = 0;
    if (!earth || !markers) return;
    const aspect = Math.max(0.3, rect.w / Math.max(1, rect.h));
    const tanV = Math.tan(((camera.fov * Math.PI) / 360));
    const far = dist >= 2.4;
    for (const e of markers.entries) {
      const isCountry = e.place === null;
      if (far && !isCountry) continue; // far: one landmark per open country
      if (!far && isCountry) continue; // close: dots stand in for other countries
      const lat = isCountry
        ? COUNTRIES.find((c) => c.iso === e.iso)?.landmarkLat ?? e.lat
        : e.lat;
      const lon = isCountry
        ? COUNTRIES.find((c) => c.iso === e.iso)?.landmarkLon ?? e.lon
        : e.lon;
      latLonToVec3(lat, lon, radAt(lat, lon), tmpA).applyMatrix4(spinGroup.matrixWorld);
      tmpB.copy(tmpA).normalize();
      tmpV1.copy(camera.position).sub(tmpA).normalize();
      const facing = tmpB.dot(tmpV1);
      if (facing < 0.12) continue;
      const inv = -1 / ((tmpA.z - dist) * tanV); // camera at (0,0,dist), looking at origin
      if (!(inv > 0)) continue;
      const x = (tmpA.x * inv / aspect * 0.5 + 0.5) * rect.w;
      const y = (-tmpA.y * inv * 0.5 + 0.5) * rect.h;
      const depth = camera.position.distanceTo(tmpA);
      const px = FOCUS_SIZE * (rect.h * 0.5) / (tanV * Math.max(0.2, depth));
      const kind: Anchor['kind'] = far ? 'country' : (e.iso === focusNow ? 'place' : 'dot');
      let slot = anchorPool[anchorN];
      if (!slot) { slot = { entry: e, x: 0, y: 0, facing: 0, px: 0, kind }; anchorPool[anchorN] = slot; }
      slot.entry = e; slot.x = x; slot.y = y; slot.facing = facing; slot.px = px; slot.kind = kind;
      anchorN++;
      if (kind === 'place') {
        spreadScratch.push({ x, y, px });
        if (!diving && facing > 0.2 && x > -30 && x < rect.w + 30 && y > 56 && y < rect.h + 30) {
          const p = e.place!;
          const c = crowd[p.id];
          const g = (c?.game ? gameById(c.game)?.name : undefined) ?? gameName(p);
          const playing = c?.playing ?? 0;
          const here = playing + (c?.exploring ?? 0);
          let sub = here === 0 ? g
            : playing > 0 ? `${here} here · ${playing} playing ${g}` : `${here} here`;
          // The hovered place shows its own local time on its label.
          if (hoverEntry?.place === p) {
            try { sub += ` · ${localTime(p.tz, sunDate)}`; } catch { /* clock is decorative */ }
          }
          labelItems.push({
            key: `p:${p.id}`, title: p.name, sub, pinX: x, pinY: y,
          });
        }
      } else if (kind === 'country' && far) {
        if (!diving && facing > 0.2 && x > -30 && x < rect.w + 30 && y > 56 && y < rect.h + 30) {
          const c = COUNTRIES.find((q) => q.iso === e.iso);
          labelItems.push({ key: `c:${e.iso}`, title: c?.name ?? e.iso, sub: '', pinX: x, pinY: y });
        }
      }
    }
    pinScratch.length = 0;
    for (let i = 0; i < anchorN; i++) {
      const a = anchorPool[i]!;
      pinScratch.push({ x: a.x, y: a.y });
    }
    if (!diving) cards.layout(labelItems, rect.w, rect.h, pinScratch);
    else cards.layout([], rect.w, rect.h, pinScratch);
  };

  loop();

  return {
    flyToCountry(iso: string) {
      const c = borders?.byIso(iso);
      const ref = COUNTRIES.find((x) => x.iso === iso);
      lastTouch = performance.now();
      if (OPEN.has(iso)) explicitFocus = iso;
      flyTo(ref ? ref.lat : (c?.label[1] ?? 22.5), ref ? ref.lon : (c?.label[0] ?? 80), fitHere(iso), undefined, 1.6);
    },
    dispose() {
      disposed = true;
      cancelReturn();
      cancelAnimationFrame(raf);
      ro.disconnect();
      ac.abort();
      window.clearInterval(poll);
      cards.dispose();
      props?.dispose();
      borders?.dispose(el);
      markers?.dispose();
      spinGroup.remove(walkers.group);
      walkers.dispose();
      earth?.dispose();
      placeholder.geometry.dispose();
      (placeholder.material as THREE.Material).dispose();
      glowTex.dispose();
      (sunGlow.material as THREE.Material).dispose();
      (sunCore.material as THREE.Material).dispose();
      moon.geometry.dispose();
      (moon.material as THREE.Material).dispose();
      scene.remove(sky.stars, sky.atmo, sky.starPts);
      (sky.stars.geometry as THREE.BufferGeometry).dispose();
      (sky.stars.material as THREE.Material).dispose();
      (sky.atmo.geometry as THREE.BufferGeometry).dispose();
      (sky.atmo.material as THREE.Material).dispose();
      (sky.starPts.geometry as THREE.BufferGeometry).dispose();
      (sky.starPts.material as THREE.Material).dispose();
      (sky.crosses.geometry as THREE.BufferGeometry).dispose();
      (sky.crosses.material as THREE.Material).dispose();
      ((sky.crossUniforms.uMap as THREE.IUniform).value as THREE.Texture).dispose?.();
      streaks.remove();
      white.remove();
      renderer.dispose();
      cvs.remove();
      const w = window as unknown as { __lonersGlobePerf?: unknown; __lonersGlobeProject?: unknown; __lonersGlobePick?: unknown; __lonersGlobePose?: unknown; __lonersGlobeState?: unknown };
      delete w.__lonersGlobePerf;
      delete w.__lonersGlobeProject;
      delete w.__lonersGlobePick;
      delete w.__lonersGlobePose;
      delete w.__lonersGlobeState;
    },
  };
};
