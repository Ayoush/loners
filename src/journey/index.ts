// mountJourney: the arrival walk. One road segment per country-film chapter,
// kit scenes staged in clearings beside the road as their narration plays,
// then the kit border post and the stamp.
import * as THREE from 'three';
import { WALK } from '../shared/protocol.ts';
import { PLACES, type PlaceId } from '../shared/world.ts';
import type { CharacterRig } from '../contract.ts';
import type { Look } from '../shared/protocol.ts';
import * as Characters from '../place/characters.ts';
import { KitScope } from '../place/scenery/kit/scope.ts';
import { sky } from '../place/scenery/kit/sky.ts';
import { lights } from '../place/scenery/kit/lights.ts';
import { audio } from '../audio.ts';
import './journey.css';
import { createHud } from './hud.ts';
import { ROAD_HALF, createCorridor, type Corridor } from './corridor.ts';
import { createNarration, loadCountryFilm, type Narration } from './narrate.ts';
import { kitFor, landFromKit, placeHorizon } from './kits.ts';
import { createStage, type SceneStage } from './scenes.ts';
import type { JourneyOpts, LandDef, Mounted } from './types.ts';

type MakeCharacter = (look: Look) => CharacterRig;
function resolveMakeCharacter(): MakeCharacter {
  const mod = Characters as unknown as { makeCharacter?: MakeCharacter };
  if (typeof mod.makeCharacter !== 'function') {
    throw new Error('[journey] makeCharacter is not available yet');
  }
  return mod.makeCharacter;
}

export function mountJourney(el: HTMLElement, o: JourneyOpts): Mounted {
  const iso = o.country.iso.toUpperCase();
  const kit = kitFor(iso);
  const land: LandDef = landFromKit(kit);
  let dead = false;
  const params = new URLSearchParams(location.search);
  const speed = Math.max(1, Math.min(16, Number(params.get('speed') ?? '1') || 1));

  if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
  const prevOverflow = el.style.overflow;
  el.style.overflow = 'hidden';

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.domElement.className = 'jy-canvas';
  el.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(land.sky.fog[0]);
  scene.fog = new THREE.Fog(new THREE.Color(land.sky.fog[0]), land.sky.fog[1], land.sky.fog[2]);
  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 900);

  const staticScope = new KitScope(scene, 7);
  staticScope.renderer = renderer;
  const sunDir = new THREE.Vector3(...land.sky.sunDir).normalize();
  sky(staticScope, {
    top: land.sky.top, horizon: land.sky.horizon, sunDir, sunColor: land.sky.sunColor,
    hour: land.sky.palette ?? 'morning',
  });
  // The sky dome and its clouds sit at the origin with a ~420 m radius, but
  // the road walks a kilometre: recenter them on the player every frame.
  const skyFollow = [...staticScope.group.children];
  lights(staticScope, {
    sunDir, fog: land.sky.fog,
    sky: land.sky.hemiSky, ground: land.sky.hemiGround, shadowSize: 40,
    sun: land.sky.sunColor ?? '#ffdf9e',
    sunIntensity: land.sky.sunIntensity ?? 2.2,
    hemiIntensity: land.sky.hemiIntensity ?? 0.6,
    envIntensity: land.sky.envIntensity ?? 0.5,
  });

  let auto = true;
  let ccOn = false;
  let lastSub = '';
  const hud = createHud(el, (a) => {
    try { audio.unlock(); } catch { /* decorative */ }
    if (a === 'snd') {
      audio.muted = !audio.muted;
      hud.setMuted(audio.muted);
      try { audio.play('click'); } catch { /* decorative */ }
    } else if (a === 'cc') {
      ccOn = !ccOn;
      hud.setCc(ccOn);
      hud.setSub(ccOn ? lastSub || null : null);
    } else if (a === 'skip') {
      narr?.skipChapter();
      try { audio.play('click'); } catch { /* decorative */ }
    } else if (a === 'walk') {
      auto = !auto;
      hud.setWalk(auto);
    }
  });

  let corridor: Corridor | null = null;
  let narr: Narration | null = null;
  let stage: SceneStage | null = null;
  let horizon: THREE.Group | null = null;
  let rig: CharacterRig | null = null;
  const state = {
    s: 0, lat: 0, chapter: 0, chaptersDone: 0,
    stamped: false, done: false, picked: false, total: 0,
    perf: { calls: 0, tris: 0, ms: 0 },
  };
  (window as unknown as { __lonersJourney?: unknown }).__lonersJourney = state;

  const keys = new Set<string>();
  const onKey = (down: boolean) => (e: KeyboardEvent) => {
    if (down) {
      keys.add(e.code);
      if (e.code === 'Escape') o.onExit();
    } else keys.delete(e.code);
  };
  const kd = onKey(true), ku = onKey(false);
  window.addEventListener('keydown', kd);
  window.addEventListener('keyup', ku);

  let camYaw = 0, camDist = 3.2;
  let dragging = false, lx = 0, downX = 0, downY = 0;
  const dom = renderer.domElement;
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const onDown = (e: PointerEvent) => {
    dragging = true; lx = e.clientX; downX = e.clientX; downY = e.clientY;
    dom.setPointerCapture(e.pointerId);
  };
  const onMove = (e: PointerEvent) => { if (dragging) { camYaw -= (e.clientX - lx) * 0.005; lx = e.clientX; } };
  const onUp = (e: PointerEvent) => {
    dragging = false;
    // A tap (not a drag) on a fork sign dives to that place.
    if (Math.hypot(e.clientX - downX, e.clientY - downY) < 6) tapSign(e.clientX, e.clientY);
  };
  function tapSign(cx: number, cy: number): void {
    if (!stage?.fork || !state.done || state.picked) return;
    const r = dom.getBoundingClientRect();
    ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObjects(stage.fork.signMeshes, false)[0];
    const id = (hit?.object.userData as { placeId?: PlaceId }).placeId;
    if (id) {
      state.picked = true;
      o.onDone(id);
    }
  }
  const onWheel = (e: WheelEvent) => { camDist = THREE.MathUtils.clamp(camDist + e.deltaY * 0.01, 2.6, 5.5); };
  dom.addEventListener('pointerdown', onDown);
  dom.addEventListener('pointermove', onMove);
  dom.addEventListener('pointerup', onUp);
  dom.addEventListener('wheel', onWheel, { passive: true });

  const rigPos = new THREE.Vector3();
  const rigDir = new THREE.Vector3(0, 0, 1);
  const lookAt = new THREE.Vector3();

  function finish(s: number, lat: number): void {
    if (!corridor) return;
    const p = corridor.path.posAt(s, new THREE.Vector3());
    const d = corridor.path.dirAt(s, new THREE.Vector3());
    rigPos.set(p.x + -d.z * lat, corridor.groundY(s, lat), p.z + d.x * lat);
  }

  let raf = 0;
  let last = performance.now();
  let frame = 0;
  let frameMs = 0;
  let frameN = 0;
  let snapped = false;
  let cueOrd = 0;
  let fovNow = 45;
  const clock = { t: 0 };

  function resize(): void {
    const w = el.clientWidth || 1, h = el.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  resize();

  async function start(): Promise<void> {
    const film = await loadCountryFilm(iso);
    if (dead) return;
    const chapters = film.chapters.length ? film.chapters : [
      { id: 'walk', title: land.iso, lines: [{ text: 'Walk with me.' }] },
    ];
    state.total = 0;
    corridor = createCorridor(scene, renderer, land, chapters, 99);
    state.total = corridor.path.total;

    horizon = placeHorizon(
      scene, kit, corridor.path.total,
      (s, out) => corridor!.path.posAt(s, out),
      (x, z) => corridor!.heightAt(x, z),
    );

    const makeCharacter = resolveMakeCharacter();
    rig = makeCharacter(o.look);
    scene.add(rig.root);
    finish(0, 0);
    rig.root.position.copy(rigPos);
    corridor.path.dirAt(0, rigDir);
    camYaw = Math.atan2(rigDir.x, rigDir.z); // camera behind the walk
    snapped = false;

    stage = createStage({
      scene,
      kit,
      iso,
      corridor: () => corridor!,
      playerS: () => state.s,
      makeCharacter,
      phrase: () => film.phrase ?? { local: o.country.greeting, latin: o.country.greetingLatin },
      countryName: o.country.name,
      onBars: (on) => hud.setBars(on),
    });

    narr = createNarration({
      iso,
      speed,
      muted: () => audio.muted,
      duck: () => { /* ambience duck lands with the audio worker */ },
      ev: {
        onChapter(i, _c) {
          state.chapter = i;
          cueOrd = 0;
          const gates = corridor!.gateMeshes();
          gates.forEach((gt, gi) => { gt.visible = gi === i; });
        },
        onLine(n) {
          lastSub = n.line.text;
          hud.setSub(ccOn ? lastSub : null);
          try { stage?.queueChapter(narr!.chapters[n.chapter]?.id ?? '', cueOrd++); } catch { /* ignore */ }
        },
        onChapterDone(i, c) {
          state.chaptersDone = Math.max(state.chaptersDone, i + 1);
          try { stage?.flushChapter(c.id); } catch { /* ignore */ }
        },
        onEnd() {
          lastSub = '';
          hud.setSub(null);
          corridor!.gateMeshes().forEach((gt) => { gt.visible = false; });
        },
      },
    });

    last = performance.now();
    const loop = (): void => {
      if (dead) return;
      raf = requestAnimationFrame(loop);
      const now = performance.now();
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      clock.t += dt;
      step(dt);
    };
    loop();
    if (import.meta.env.DEV) {
      (window as unknown as { __jscene?: unknown }).__jscene = scene;
      (window as unknown as { __jyStage?: unknown }).__jyStage = stage;
      const info = renderer.info;
      console.log(`[journey] start calls=${info.render.calls} tris=${info.render.triangles}`);
    }
  }

  function step(dt: number): void {
    if (!corridor || !rig || !stage || !narr) return;
    const total = corridor.path.total;
    // Input heading from keys (camera-relative) or the road itself.
    let ix = 0, iz = 0;
    if (keys.has('KeyW') || keys.has('ArrowUp')) iz += 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) iz -= 1;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) ix -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) ix += 1;
    const manual = ix !== 0 || iz !== 0;
    if (manual && auto) {
      auto = false;
      hud.setWalk(false);
    }
    const run = keys.has('ShiftLeft') || keys.has('ShiftRight');
    const spd = (run ? 5.5 : WALK) * speed * (auto ? 1.25 / WALK : 1);
    // The player keeps walking while scenes play: no slow-down, no gates
    // beyond the chapter holds below.
    const autoSpd = 1.25 * speed;
    // Past the stamp the grounds open up: stroll on to the forked paths.
    const sCap = state.stamped ? total + 36 : total + 10;
    let moving = false;
    if (auto && !manual) {
      state.s = Math.min(sCap, state.s + autoSpd * dt);
      state.lat += (0 - state.lat) * Math.min(1, dt * 2);
      corridor.path.dirAt(Math.min(total, state.s), rigDir);
      moving = true;
    } else if (manual) {
      const l = Math.hypot(ix, iz) || 1;
      const wx = (Math.sin(camYaw) * iz - Math.cos(camYaw) * ix) / l;
      const wz = (Math.cos(camYaw) * iz + Math.sin(camYaw) * ix) / l;
      corridor.path.dirAt(Math.min(total, state.s), rigDir);
      const fx = rigDir.x, fz = rigDir.z;
      state.s += (wx * fx + wz * fz) * spd * dt;
      state.lat += (wx * -fz + wz * fx) * spd * dt;
      state.s = THREE.MathUtils.clamp(state.s, 0, sCap);
      rigDir.set(wx, 0, wz).normalize();
      moving = true;
    }
    // Soft fence + chapter gates: never a hard wall, just a held line.
    // The fence opens past the border so the fork can be walked.
    const latCap = state.s > total - 6 ? 18 : ROAD_HALF;
    state.lat = THREE.MathUtils.clamp(state.lat, -latCap, latCap);
    const ch = narr.chapterIndex();
    const gateAt = corridor.bounds[Math.min(ch + 1, corridor.bounds.length - 1)]!;
    // The last bound is the border post itself, never a gate.
    if (gateAt < total - 1 && state.chaptersDone <= ch && state.s > gateAt - 4) {
      state.s = gateAt - 4;
    }
    finish(state.s, state.lat);
    rig.root.position.copy(rigPos);
    if (moving) rig.root.rotation.y = Math.atan2(rigDir.x, rigDir.z);
    corridor.update(state.s);
    // Chapter signposts only cost draws near the walker.
    for (const sg of corridor.signs) sg.node.visible = Math.abs(sg.s - state.s) < 120;
    // The fork waits at the plaza: stop the stroll, tap a sign or walk on.
    if (state.done && auto && state.s >= total + 31) {
      auto = false;
      hud.setWalk(false);
    }
    if (state.done && !state.picked && stage.fork) {
      for (const f of stage.fork.signs) {
        const dx = rigPos.x - f.pos.x, dz = rigPos.z - f.pos.z;
        if (dx * dx + dz * dz < 25) {
          state.picked = true;
          o.onDone(f.placeId);
          break;
        }
      }
    }
    // Third-person: 3.2 m behind, 1.6 m above, looking 10 m ahead along the road.
    const cd = camDist, chh = 1.6 * (camDist / 3.2);
    const followEye = new THREE.Vector3(
      rigPos.x - Math.sin(camYaw) * cd,
      rigPos.y + chh,
      rigPos.z - Math.cos(camYaw) * cd,
    );
    const followLook = new THREE.Vector3(
      rigPos.x + rigDir.x * 10, rigPos.y + 1.1, rigPos.z + rigDir.z * 10);
    const pose = stage.update(clock.t, dt, followEye, followLook);
    // A degenerate shot (eye at the look target) would snap or NaN the
    // camera: hold the last frame until the move recovers.
    if (pose && pose.pos.distanceToSquared(pose.look) > 0.16) {
      camera.position.copy(pose.pos);
      camera.lookAt(pose.look);
      lookAt.copy(pose.look);
      if (Math.abs(pose.fov - fovNow) > 0.01) {
        fovNow = pose.fov;
        camera.fov = pose.fov;
        camera.updateProjectionMatrix();
      }
      if (!snapped) snapped = true;
    } else if (!pose) {
      if (Math.abs(45 - fovNow) > 0.01) {
        fovNow = 45;
        camera.fov = 45;
        camera.updateProjectionMatrix();
      }
      if (!snapped) { camera.position.copy(followEye); snapped = true; }
      else camera.position.lerp(followEye, Math.min(1, dt * 5));
      camera.lookAt(followLook);
      lookAt.copy(followLook);
    }
    if (auto && !manual) camYaw = dampBehind(camYaw, Math.atan2(rigDir.x, rigDir.z), dt);
    staticScope.update(clock.t, dt, rigPos);
    for (const n of skyFollow) n.position.copy(rigPos);
    try { rig.update(clock.t, dt, moving ? WALK : 0); } catch { /* decorative */ }
    let ms = 0;
    if (import.meta.env.DEV) {
      const t0 = performance.now();
      renderer.render(scene, camera);
      ms = performance.now() - t0;
      frameMs += ms;
      frameN++;
    } else {
      renderer.render(scene, camera);
    }
    frame++;
    if (import.meta.env.DEV && frame % 60 === 0) {
      const info = renderer.info;
      state.perf = { calls: info.render.calls, tris: info.render.triangles, ms: frameN ? frameMs / frameN : 0 };
      console.log(`[journey] s=${state.s.toFixed(0)} calls=${info.render.calls} tris=${info.render.triangles} ms=${state.perf.ms.toFixed(1)} ${stage.activeLabel()}`);
      frameMs = 0;
      frameN = 0;
    }
    if (import.meta.env.DEV) {
      (window as unknown as { __jyCam?: unknown }).__jyCam = {
        x: camera.position.x, y: camera.position.y, z: camera.position.z,
        lx: lookAt.x, ly: lookAt.y, lz: lookAt.z, fov: camera.fov,
        label: stage.activeLabel(),
      };
    }
    // Arrival: walk into the post and the kit border scene plays.
    if (!state.stamped && state.s >= total - 1 && state.chaptersDone >= (narr?.chapters.length ?? 999)) {
      state.stamped = true;
      try { stage.buildFork(PLACES.filter((p) => p.iso === iso)); } catch { /* ignore */ }
      try {
        stage.queueBorder(() => {
          if (dead) return;
          state.done = true;
        });
      } catch { /* ignore */ }
    }
  }

  function dampBehind(a: number, b: number, dt: number): number {
    let d = (b - a) % (Math.PI * 2);
    if (d > Math.PI) d -= Math.PI * 2;
    if (d < -Math.PI) d += Math.PI * 2;
    return a + d * Math.min(1, dt * 1.5);
  }

  void start();

  if (import.meta.env.DEV) {
    // Synchronous teleport + stage (no races with the autoplay timer).
    (window as unknown as { __jyKitScene?: unknown }).__jyKitScene = (chapterId: string, idx: number, sAt?: number) => {
      if (dead || !corridor || !rig || !stage) return false;
      if (typeof sAt === 'number') {
        state.s = Math.min(corridor.path.total - 30, Math.max(0, sAt));
        state.lat = 0;
        state.chaptersDone = 99;
        finish(state.s, 0);
        rig.root.position.copy(rigPos);
        corridor.path.dirAt(Math.min(state.s, corridor.path.total), rigDir);
        rig.root.rotation.y = Math.atan2(rigDir.x, rigDir.z);
        camYaw = Math.atan2(rigDir.x, rigDir.z);
        camera.position.set(
          rigPos.x - Math.sin(camYaw) * camDist,
          rigPos.y + 1.6 * (camDist / 3.2),
          rigPos.z - Math.cos(camYaw) * camDist,
        );
        camera.lookAt(rigPos.x + rigDir.x * 10, rigPos.y + 1.1, rigPos.z + rigDir.z * 10);
        snapped = true;
        corridor.update(state.s);
      }
      return stage.stageNow(chapterId, idx);
    };
    (window as unknown as { __jyKitHighlight?: unknown }).__jyKitHighlight = (chapterId: string, idx: number) => {
      if (!stage) return 0;
      return stage.highlight(chapterId, idx);
    };
    (window as unknown as { __jyKitTiming?: unknown }).__jyKitTiming = (chapterId: string, idx: number) => {
      if (!stage) return { hl: 0, dur: 0 };
      return stage.timing(chapterId, idx);
    };
    (window as unknown as { __jyKitCount?: unknown }).__jyKitCount = (chapterId: string) => {
      if (!stage) return 0;
      return stage.sceneCount(chapterId);
    };
    (window as unknown as { __jyKitFF?: unknown }).__jyKitFF = (t: number) => {
      if (!stage) return;
      stage.ff(t);
    };
  }

  return {
    dispose() {
      dead = true;
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', kd);
      window.removeEventListener('keyup', ku);
      window.removeEventListener('resize', resize);
      dom.removeEventListener('pointerdown', onDown);
      dom.removeEventListener('pointermove', onMove);
      dom.removeEventListener('pointerup', onUp);
      dom.removeEventListener('wheel', onWheel);
      try { narr?.dispose(); } catch { /* ignore */ }
      try { stage?.dispose(); } catch { /* ignore */ }
      try { corridor?.dispose(); } catch { /* ignore */ }
      if (horizon) {
        scene.remove(horizon);
        horizon.traverse((m) => {
          const mesh = m as THREE.Mesh;
          if (mesh.isMesh) mesh.geometry.dispose();
        });
        horizon = null;
      }
      try { staticScope.dispose(); } catch { /* ignore */ }
      try { rig?.dispose(); } catch { /* ignore */ }
      scene.traverse((m) => {
        const mesh = m as THREE.Mesh;
        if (mesh.isMesh) mesh.geometry.dispose();
      });
      renderer.dispose();
      hud.dispose();
      el.style.overflow = prevOverflow;
      if ((window as unknown as { __lonersJourney?: unknown }).__lonersJourney === state) {
        (window as unknown as { __lonersJourney?: unknown }).__lonersJourney = undefined;
      }
    },
  };
}
