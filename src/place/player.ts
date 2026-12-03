// Local traveller: keyboard + click/tap-to-walk + touch joystick movement,
// collisions, jumping, and third/first-person cameras. makeCharacter() is
// owned by ./characters; resolved through the contract so a missing export
// fails with a clear message instead of a deep stack.
import * as THREE from 'three';
import { ARENA_R, RUN, WALK, WORLD_R } from '../shared/protocol.ts';
import type { Emote, Look } from '../shared/protocol.ts';
import type { CharacterRig } from '../contract.ts';
import * as Characters from './characters.ts';

type MakeCharacter = (look: Look) => CharacterRig;
function resolveMakeCharacter(): MakeCharacter {
  const mod = Characters as unknown as { makeCharacter?: MakeCharacter };
  if (typeof mod.makeCharacter !== 'function') {
    throw new Error('[player] makeCharacter is not available yet (owned by the characters worker)');
  }
  return mod.makeCharacter;
}

export type CamMode = 'third' | 'first';

export interface Player {
  rig: CharacterRig;
  state(): { x: number; z: number; yaw: number; speed: number };
  update(t: number, dt: number): void;
  emote(e: Emote): void;
  teleport(x: number, z: number): void;
  setInput(on: boolean): void; // arrival swoop and exit lock everything until set
  faceCentre(): void;
  camMode(): CamMode;
  toggleCam(): void;
  camYaw(): number;
  camPose(): { pos: THREE.Vector3; look: THREE.Vector3 }; // exact gameplay pose, no smoothing
  dispose(): void;
}

const PLAYER_R = 0.45;
const BOUND = WORLD_R - 1;
const CAM_DIST_MIN = 2.5;
const CAM_DIST_MAX = 14;
const CAM_DIST0 = 4.2;
const CAM_HR = 1.9 / CAM_DIST0; // height scales with zoom: 1.9 m at default
const LOOK_Y = 0.85;
const ORBIT_SPEED = 0.0052;
const PITCH_SPEED = 0.004;
const TAP_SLOP_PX = 10;
const JUMP_V = 3.4;
const JUMP_G = 9.8;
const EYE = 0.95;
const CAM_KEY = 'loners:cam';
const STICK_R = 48;

const FWD = new Set(['KeyW', 'ArrowUp']);
const BACK = new Set(['KeyS', 'ArrowDown']);
const LEFT = new Set(['KeyA', 'ArrowLeft']);
const RIGHT = new Set(['KeyD', 'ArrowRight']);
const ARROWS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);

function clampNum(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}

function dampAngle(a: number, b: number, lambda: number, dt: number): number {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * (1 - Math.exp(-lambda * dt));
}

export function createPlayer(opts: {
  camera: THREE.PerspectiveCamera;
  dom: HTMLElement;
  look: Look;
  start: { x: number; z: number; yaw: number };
  blockers: { x: number; z: number; r: number }[];
  camBlockers: { x: number; z: number; r: number; h: number }[];
  heightAt: (x: number, z: number) => number;
  isTyping: () => boolean;
  locked: () => boolean;            // frozen or throwing: no translation, aiming still works
  speedCap: () => number | null;    // e.g. WALK while holding the ball
  arena: () => { running: boolean; playing: boolean }; // fence: who is confined where
  onFence: () => void;              // knocked the closed fence (bump toast, throttled here)
  aimActive: () => boolean;         // left press charges a throw: no click-walk, no jump
  onCamChange?: (m: CamMode) => void;
}): Player {
  const { camera, dom, heightAt } = opts;
  const rig = resolveMakeCharacter()(opts.look);

  let px = opts.start.x;
  let pz = opts.start.z;
  let yaw = opts.start.yaw;
  const vel = new THREE.Vector2(0, 0);
  rig.root.position.set(px, heightAt(px, pz), pz);
  rig.root.rotation.y = yaw;

  let mode: CamMode = 'third';
  try {
    if (window.localStorage.getItem(CAM_KEY) === 'first') mode = 'first';
  } catch { /* private mode */ }
  let camYaw = opts.start.yaw + Math.PI;
  let pitch = 0.12;
  let camDist = CAM_DIST0;
  const camPos = new THREE.Vector3();
  let camInit = false;
  const desired = new THREE.Vector3();
  const lookAt = new THREE.Vector3();
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let bobPhase = 0;

  // Emote showcase: the camera eases round to a front three-quarter view for
  // the emote's length, then eases back. Movement input cancels at once.
  let swing = -1; // seconds since the swing started, -1 = off
  let swingDur = 0; // hold length; Infinity for sit (holds until you move)
  let swingFrom = 0; // camYaw before the swing, eased back to afterwards
  let swingTo = 0; // front three-quarter target
  let swingOut = false; // easing back
  const SWING_IN = 0.45;
  const SWING_OUT = 0.6;
  function swingTarget(): number {
    // Front three-quarter, whichever side is the shorter swing.
    const a = yaw + 0.55;
    const b = yaw - 0.55;
    const da = Math.abs(((a - camYaw) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI);
    const db = Math.abs(((b - camYaw) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI);
    return da <= db ? a : b;
  }

  let jumpY = 0;
  let jumpV = 0;

  let clickTarget: { x: number; z: number } | null = null;

  const markerGeo = new THREE.RingGeometry(0.32, 0.45, 40);
  const markerMat = new THREE.MeshBasicMaterial({
    color: 0xfbf4e4, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false,
  });
  const marker = new THREE.Mesh(markerGeo, markerMat);
  marker.rotation.x = -Math.PI / 2;
  marker.visible = false;
  marker.renderOrder = 5;
  let markerOpacity = 0;

  const keys = new Set<string>();
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  let dead = false;
  let inputOn = true;

  // Touch joystick (left half) DOM.
  const stickBase = document.createElement('div');
  stickBase.className = 'pl-stick';
  stickBase.hidden = true;
  const stickKnob = document.createElement('div');
  stickKnob.className = 'pl-stick-knob';
  stickBase.appendChild(stickKnob);
  (dom.parentElement ?? document.body).appendChild(stickBase);
  const stick = { id: -1, ox: 0, oy: 0, dx: 0, dy: 0 };

  const orbiters = new Map<number, { x: number; y: number }>();
  const taps = new Map<number, { x: number; y: number; moved: boolean }>();
  const touches = new Map<number, { x: number; y: number }>();
  let pinchD = 0;

  function groundPoint(clientX: number, clientY: number): { x: number; z: number } | null {
    const rect = dom.getBoundingClientRect();
    if (rect.width < 1 || rect.height < 1) return null;
    ndc.set(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    );
    raycaster.setFromCamera(ndc, camera);
    const o = raycaster.ray.origin;
    const d = raycaster.ray.direction;
    if (d.y >= -1e-4) return null;
    let prevT = 0;
    for (let t = 0.5; t < 500; t += 0.75) {
      const hx = o.x + d.x * t;
      const hy = o.y + d.y * t;
      const hz = o.z + d.z * t;
      if (hy <= heightAt(hx, hz)) {
        let lo = prevT;
        let hi = t;
        for (let i = 0; i < 24; i++) {
          const mid = (lo + hi) / 2;
          if (o.y + d.y * mid <= heightAt(o.x + d.x * mid, o.z + d.z * mid)) hi = mid;
          else lo = mid;
        }
        const th = (lo + hi) / 2;
        return { x: o.x + d.x * th, z: o.z + d.z * th };
      }
      prevT = t;
    }
    return null;
  }

  function clampDisc(x: number, z: number): { x: number; z: number } {
    const d = Math.hypot(x, z);
    if (d <= BOUND) return { x, z };
    const k = BOUND / (d || 1);
    return { x: x * k, z: z * k };
  }

  function pushOut(x: number, z: number, pad: number): { x: number; z: number } {
    for (const b of opts.blockers) {
      const ox = x - b.x;
      const oz = z - b.z;
      const min = b.r + pad;
      const d2 = ox * ox + oz * oz;
      if (d2 >= min * min) continue;
      if (d2 > 1e-8) {
        const d = Math.sqrt(d2);
        x = b.x + (ox / d) * min;
        z = b.z + (oz / d) * min;
      } else {
        x = b.x + min;
      }
    }
    return { x, z };
  }

  // The fence is one-way: players in a running round cannot leave and
  // spectators cannot enter, but anyone on the wrong side may walk out or
  // in through the open gate side. Knocks are throttled to one toast.
  let lastBump = 0;
  function bump(): void {
    const now = performance.now();
    if (now - lastBump < 3000) return;
    lastBump = now;
    try { opts.onFence(); } catch { /* toast is decorative */ }
  }

  const F_IN = ARENA_R - 0.5; // players stay inside this
  const F_OUT = ARENA_R + 0.5; // spectators stay outside this

  function tryMove(dx: number, dz: number): void {
    let nx = px + dx;
    let nz = pz + dz;
    const c = clampDisc(nx, nz);
    nx = c.x; nz = c.z;
    const p = pushOut(nx, nz, PLAYER_R);
    nx = p.x; nz = p.z;
    const a = opts.arena();
    if (a.running) {
      // Slew-limited hard caps, never a one-way test: an exact-boundary
      // float rounds either way, so the crossing frame must converge from
      // whichever side it lands on. The slew (2x this frame's stride)
      // always covers a frame's overshoot, and glides rare teleports in.
      const step = Math.max(0.01, 2 * Math.hypot(dx, dz));
      const pd = Math.hypot(px, pz);
      const nd = Math.hypot(nx, nz);
      if (a.playing) {
        // Players stay inside. No toast: the round bar says they are playing.
        if (nd > F_IN) {
          const k = (nd - Math.min(nd - F_IN, step)) / (nd || 1);
          nx *= k; nz *= k;
        }
      } else if (nd < F_OUT && pd >= F_OUT - 0.5) {
        // Spectators stay outside. Deep inside (a leftover from before the
        // round) may walk out freely; the fence zone always pushes back out.
        const k = (nd + Math.min(F_OUT - nd, step)) / (nd || 1);
        nx *= k; nz *= k;
        bump();
      }
    }
    px = nx; pz = nz;
  }

  function applyMode(): void {
    rig.root.visible = mode !== 'first';
    marker.visible = false;
    markerOpacity = 0;
    try { window.localStorage.setItem(CAM_KEY, mode); } catch { /* private mode */ }
    opts.onCamChange?.(mode);
  }

  function toggleCam(): void {
    mode = mode === 'third' ? 'first' : 'third';
    if (mode === 'first') {
      // Look where the body faces; keep the horizon level.
      camYaw = Math.atan2(-Math.sin(yaw), -Math.cos(yaw));
      pitch = 0.05;
    }
    applyMode();
  }

  const onKeyDown = (e: KeyboardEvent): void => {
    if (!inputOn) return;
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') { keys.add(e.code); return; }
    if (opts.isTyping()) return;
    if (e.code === 'KeyV' && !e.repeat) { toggleCam(); return; }
    if (e.code === 'Space') {
      if (opts.aimActive()) return; // gameview owns Space while aiming
      e.preventDefault();
      if (!e.repeat && !opts.locked() && jumpV === 0 && jumpY === 0) jumpV = JUMP_V;
      return;
    }
    if (FWD.has(e.code) || BACK.has(e.code) || LEFT.has(e.code) || RIGHT.has(e.code)) {
      keys.add(e.code);
      clickTarget = null;
      if (ARROWS.has(e.code)) e.preventDefault();
    }
  };
  const onKeyUp = (e: KeyboardEvent): void => { keys.delete(e.code); };
  const onBlur = (): void => { keys.clear(); };

  const onPointerDown = (e: PointerEvent): void => {
    if (dead || !inputOn) return;
    if (e.pointerType === 'touch') {
      touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (touches.size === 2) {
        // Pinch takes over: drop joystick + orbit until fingers lift.
        const [a, b] = [...touches.values()];
        pinchD = Math.hypot(a.x - b.x, a.y - b.y);
        stick.id = -1;
        stickBase.hidden = true;
        orbiters.clear();
        taps.clear();
        return;
      }
      if (touches.size > 2) return;
      const rect = dom.getBoundingClientRect();
      if (e.clientX < rect.left + rect.width / 2 && stick.id === -1) {
        stick.id = e.pointerId;
        stick.ox = e.clientX; stick.oy = e.clientY;
        stick.dx = 0; stick.dy = 0;
        const host = dom.getBoundingClientRect();
        stickBase.style.left = `${e.clientX - host.left}px`;
        stickBase.style.top = `${e.clientY - host.top}px`;
        stickKnob.style.transform = 'translate(-50%,-50%)';
        stickBase.hidden = false;
      } else {
        orbiters.set(e.pointerId, { x: e.clientX, y: e.clientY });
      }
      return;
    }
    if (e.button === 2) {
      orbiters.set(e.pointerId, { x: e.clientX, y: e.clientY });
      try { dom.setPointerCapture(e.pointerId); } catch { /* no capture */ }
    } else if (e.button === 0) {
      taps.set(e.pointerId, { x: e.clientX, y: e.clientY, moved: false });
    }
  };

  const onPointerMove = (e: PointerEvent): void => {
    if (dead || !inputOn) return;
    const tp = touches.get(e.pointerId);
    if (tp) {
      tp.x = e.clientX; tp.y = e.clientY;
      if (touches.size === 2) {
        const [a, b] = [...touches.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinchD > 0) camDist = clampNum(camDist * (pinchD / Math.max(d, 1)), CAM_DIST_MIN, CAM_DIST_MAX);
        pinchD = d;
        return;
      }
    }
    if (e.pointerId === stick.id) {
      let dx = e.clientX - stick.ox;
      let dy = e.clientY - stick.oy;
      const len = Math.hypot(dx, dy);
      if (len > STICK_R) { dx = (dx / len) * STICK_R; dy = (dy / len) * STICK_R; }
      stick.dx = dx; stick.dy = dy;
      stickKnob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
      return;
    }
    const orb = orbiters.get(e.pointerId);
    if (orb) {
      const dx = e.clientX - orb.x;
      const dy = e.clientY - orb.y;
      orb.x = e.clientX; orb.y = e.clientY;
      camYaw -= dx * ORBIT_SPEED;
      if (mode === 'first') pitch = clampNum(pitch - dy * PITCH_SPEED, -1.2, 1.2);
      return;
    }
    const tap = taps.get(e.pointerId);
    if (tap && e.pointerType !== 'touch') {
      if (!tap.moved && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) > TAP_SLOP_PX) {
        tap.moved = true;
      }
      if (tap.moved && !opts.aimActive()) {
        // Left-drag orbits; the press is no longer a click-to-walk tap.
        camYaw -= e.movementX * ORBIT_SPEED;
      }
    }
  };

  const endPointer = (e: PointerEvent): void => {
    touches.delete(e.pointerId);
    if (touches.size < 2) pinchD = 0;
    if (e.pointerId === stick.id) {
      stick.id = -1;
      stick.dx = 0; stick.dy = 0;
      stickBase.hidden = true;
      return;
    }
    orbiters.delete(e.pointerId);
    const tap = taps.get(e.pointerId);
    taps.delete(e.pointerId);
    if (!tap || tap.moved) return;
    if (opts.aimActive() || opts.isTyping()) return;
    const hit = groundPoint(e.clientX, e.clientY);
    if (!hit) return;
    const c = clampDisc(hit.x, hit.z);
    clickTarget = c;
  };

  const onWheel = (e: WheelEvent): void => {
    if (!inputOn) return;
    e.preventDefault();
    const step = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
    camDist = clampNum(camDist * Math.exp(step * 0.001), CAM_DIST_MIN, CAM_DIST_MAX);
  };
  const onContextMenu = (e: Event): void => { e.preventDefault(); };

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  dom.addEventListener('pointerdown', onPointerDown);
  dom.addEventListener('pointermove', onPointerMove);
  dom.addEventListener('pointerup', endPointer);
  dom.addEventListener('pointercancel', endPointer);
  dom.addEventListener('wheel', onWheel, { passive: false });
  dom.addEventListener('contextmenu', onContextMenu);
  const prevTouchAction = dom.style.touchAction;
  dom.style.touchAction = 'none';

  rig.root.visible = mode !== 'first';

  // Camera pull-in: shrink the eye-to-camera segment past any blocker
  // cylinder (with height) in the way, so lanterns and posts never cover
  // the player. Returns the allowed fraction, 0..1.
  function pullIn(ex: number, ey: number, ez: number, dx: number, dy: number, dz: number): number {
    let tmin = 1;
    const ddx = dx - ex;
    const ddz = dz - ez;
    const a = ddx * ddx + ddz * ddz;
    if (a < 1e-8) return 1;
    for (const b of opts.camBlockers) {
      const R = b.r + 0.35; // spherecast radius
      const ox = ex - b.x;
      const oz = ez - b.z;
      const bb = ox * ddx + oz * ddz;
      const c = ox * ox + oz * oz - R * R;
      if (c < 0) continue; // eye inside: the player never stands in one
      const disc = bb * bb - a * c;
      if (disc < 0) continue;
      const t = (-bb - Math.sqrt(disc)) / a;
      if (t > 0.02 && t < tmin) {
        const y = ey + (dy - ey) * t;
        if (y < b.h) tmin = t;
      }
    }
    return tmin;
  }

  const _pose = { pos: new THREE.Vector3(), look: new THREE.Vector3() };
  function thirdPose(): { pos: THREE.Vector3; look: THREE.Vector3 } {
    const py = heightAt(px, pz);
    const ex = px;
    const ey = py + 1.1 + jumpY;
    const ez = pz;
    let dx = px + Math.sin(camYaw) * camDist;
    let dy = py + camDist * CAM_HR + jumpY;
    let dz = pz + Math.cos(camYaw) * camDist;
    const t = pullIn(ex, ey, ez, dx, dy, dz);
    if (t < 1) {
      const back = Math.max(0.12, t - 0.28 / Math.max(1, camDist));
      dx = ex + (dx - ex) * back;
      dy = ey + (dy - ey) * back;
      dz = ez + (dz - ez) * back;
    }
    // The camera itself stays inside the world and above the soil.
    const dl = Math.hypot(dx, dz);
    if (dl > BOUND) {
      const k = BOUND / dl;
      dx *= k; dz *= k;
    }
    dy = Math.max(dy, heightAt(dx, dz) + 0.5);
    _pose.pos.set(dx, dy, dz);
    _pose.look.set(px, py + LOOK_Y + jumpY, pz);
    return _pose;
  }

  // Landing + footstep dust: one small instanced pool, added to the scene
  // (the rig's parent) on the first frame it exists.
  const DUST_N = 48;
  const dustGeo = new THREE.SphereGeometry(0.08, 6, 5);
  const dustMat = new THREE.MeshBasicMaterial({ color: 0xd9c6a5, transparent: true, opacity: 0.8, depthWrite: false });
  const dust = new THREE.InstancedMesh(dustGeo, dustMat, DUST_N);
  dust.frustumCulled = false;
  dust.count = 0;
  const dustP: { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number }[] = [];
  let dustInScene = false;
  const dustDummy = new THREE.Object3D();
  function spawnDust(x: number, y: number, z: number, n: number, spread: number): void {
    for (let i = 0; i < n; i++) {
      if (dustP.length >= DUST_N) dustP.shift();
      const a = Math.random() * Math.PI * 2;
      dustP.push({
        x, y: y + 0.05, z,
        vx: Math.cos(a) * spread * (0.4 + Math.random() * 0.6),
        vy: 0.8 + Math.random() * 1.4,
        vz: Math.sin(a) * spread * (0.4 + Math.random() * 0.6),
        life: 0.45 + Math.random() * 0.25,
      });
    }
  }
  let stepDustAcc = 0;
  let wasAirborne = false;

  // Rig fade while aiming: the big head must not block the throw. Character
  // materials are shared across rigs, so the local rig gets private clones
  // while faded and hands them back afterwards.
  let fadeOn = false;
  const rigOrig = new Map<THREE.Mesh, THREE.Material | THREE.Material[]>();
  function setRigFade(on: boolean): void {
    if (on === fadeOn) return;
    fadeOn = on;
    rig.root.traverse((o) => {
      const mesh = o as THREE.Mesh;
      const m = mesh.material as THREE.Material | THREE.Material[] | undefined;
      if (!m) return;
      if (on) {
        let cur = m;
        if (!rigOrig.has(mesh)) {
          const clone = Array.isArray(m) ? m.map((x) => x.clone()) : m.clone();
          rigOrig.set(mesh, m);
          mesh.material = clone as THREE.Material | THREE.Material[];
          cur = mesh.material as THREE.Material | THREE.Material[];
        }
        const mats = Array.isArray(cur) ? cur : [cur];
        for (const mm of mats) {
          if (!mm || !('opacity' in mm)) continue;
          mm.transparent = true;
          (mm as THREE.MeshStandardMaterial).opacity = 0.35;
          mm.depthWrite = false;
        }
      } else {
        const orig = rigOrig.get(mesh);
        if (orig !== undefined) {
          const cur2 = mesh.material as THREE.Material | THREE.Material[] | undefined;
          const clones = Array.isArray(cur2) ? cur2 : cur2 ? [cur2] : [];
          mesh.material = orig;
          rigOrig.delete(mesh);
          for (const mm of clones) {
            try { mm.dispose(); } catch { /* shared art must not break the loop */ }
          }
        }
      }
    });
  }

  function update(t: number, dt: number): void {
    if (dead || dt <= 0) return;
    if (opts.isTyping()) keys.clear();

    if (!marker.parent && rig.root.parent) rig.root.parent.add(marker);

    const locked = opts.locked();
    if (locked) clickTarget = null;

    const cap = opts.speedCap();
    const maxSpeed = cap === null ? RUN : Math.min(RUN, cap);
    const fx = -Math.sin(camYaw);
    const fz = -Math.cos(camYaw);
    const rx = -fz;
    const rz = fx;

    let wantX = 0;
    let wantZ = 0;
    let targetSpeed = 0;
    const run = keys.has('ShiftLeft') || keys.has('ShiftRight');
    const ix = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
    const iz = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
    if (!locked && (ix !== 0 || iz !== 0)) {
      const dx = fx * iz + rx * ix;
      const dz = fz * iz + rz * ix;
      const dl = Math.hypot(dx, dz) || 1;
      targetSpeed = Math.min(run ? RUN : WALK, maxSpeed);
      wantX = (dx / dl) * targetSpeed;
      wantZ = (dz / dl) * targetSpeed;
    }
    if (!locked && targetSpeed === 0 && stick.id !== -1) {
      const len = Math.hypot(stick.dx, stick.dy);
      if (len > 6) {
        // Screen-space stick: up on the pad walks away from the camera.
        const nx = stick.dx / STICK_R;
        const ny = stick.dy / STICK_R;
        const dx = fx * -ny + rx * nx;
        const dz = fz * -ny + rz * nx;
        const dl = Math.hypot(dx, dz) || 1;
        targetSpeed = len > STICK_R * 0.85 ? Math.min(RUN, maxSpeed) : Math.min(WALK, maxSpeed);
        wantX = (dx / dl) * targetSpeed;
        wantZ = (dz / dl) * targetSpeed;
      }
    } else if (!locked && targetSpeed === 0 && clickTarget) {
      const tx = clickTarget.x - px;
      const tz = clickTarget.z - pz;
      const dist = Math.hypot(tx, tz);
      if (dist < 0.25) {
        clickTarget = null;
      } else {
        targetSpeed = Math.min(run ? RUN : WALK, maxSpeed);
        const sp = Math.min(targetSpeed, Math.max(0.6, dist * 3));
        wantX = (tx / dist) * sp;
        wantZ = (tz / dist) * sp;
      }
    }

    const k = 1 - Math.exp(-8 * dt);
    vel.x += (wantX - vel.x) * k;
    vel.y += (wantZ - vel.y) * k;
    const speed = Math.hypot(vel.x, vel.y);
    if (speed > 1e-4) tryMove(vel.x * dt, vel.y * dt);

    if (speed > 0.4) yaw = dampAngle(yaw, Math.atan2(vel.x, vel.y), 10, dt);
    else if (mode === 'first') yaw = dampAngle(yaw, camYaw + Math.PI, 10, dt);

    if (jumpV !== 0 || jumpY > 0) {
      jumpY += jumpV * dt;
      jumpV -= JUMP_G * dt;
      if (jumpY <= 0) { jumpY = 0; jumpV = 0; }
    }

    const py = heightAt(px, pz);
    rig.root.position.set(px, py + jumpY, pz);
    rig.root.rotation.y = yaw;
    rig.update(t, dt, speed);

    if (clickTarget && mode === 'third') {
      marker.visible = true;
      marker.position.set(clickTarget.x, heightAt(clickTarget.x, clickTarget.z) + 0.06, clickTarget.z);
      markerOpacity = Math.min(0.9, markerOpacity + dt * 3);
      const s = 1 + 0.08 * Math.sin(t * 4);
      marker.scale.set(s, s, 1);
    } else {
      markerOpacity = Math.max(0, markerOpacity - dt * 2.5);
      if (markerOpacity <= 0) marker.visible = false;
    }
    markerMat.opacity = markerOpacity;

    // Emote showcase owns camYaw: in, hold for the emote, out again.
    // Any movement input hands control straight back at once.
    const stickHeld = stick.id !== -1 && Math.hypot(stick.dx, stick.dy) > 6;
    const moveInput = ix !== 0 || iz !== 0 || stickHeld || clickTarget !== null;
    if (swing >= 0) {
      if (moveInput) {
        swing = -1;
        swingOut = false;
      } else {
        swing += dt;
        if (!swingOut && swing >= SWING_IN + swingDur) swingOut = true;
        if (swingOut) {
          camYaw = dampAngle(camYaw, swingFrom, 5, dt);
          let dd = (swingFrom - camYaw) % (Math.PI * 2);
          if (dd > Math.PI) dd -= Math.PI * 2;
          if (dd < -Math.PI) dd += Math.PI * 2;
          if (Math.abs(dd) < 0.03) { swing = -1; swingOut = false; }
        } else {
          camYaw = dampAngle(camYaw, swingTo, 7, dt);
        }
      }
    }

    if (mode === 'first' && swing < 0) {
      if (speed > 0.5 && !reducedMotion) bobPhase += dt * speed * 2.4;
      const bob = reducedMotion ? 0 : Math.sin(bobPhase) * 0.03 * Math.min(1, speed / WALK);
      camera.position.set(px, py + EYE + bob + jumpY, pz);
      const cp = Math.cos(pitch);
      lookAt.set(px - Math.sin(camYaw) * cp, py + EYE + bob + Math.sin(pitch) + jumpY, pz - Math.cos(camYaw) * cp);
      camera.lookAt(lookAt);
      camPos.copy(camera.position);
      camInit = true;
    } else {
      const pose = thirdPose();
      desired.copy(pose.pos);
      if (!camInit) { camPos.copy(desired); camInit = true; }
      else {
        camPos.lerp(desired, 1 - Math.exp(-6 * dt));
        const cp = pushOut(camPos.x, camPos.z, 0.5);
        camPos.x = cp.x; camPos.z = cp.z;
        camPos.y = Math.max(camPos.y, heightAt(camPos.x, camPos.z) + 0.5);
      }
      camera.position.copy(camPos);
      if (!reducedMotion) {
        // A breath of sway, off with reduced motion.
        camera.position.x += Math.cos(t * 0.7) * 0.045;
        camera.position.y += Math.sin(t * 0.9) * 0.04;
      }
      lookAt.set(px, py + LOOK_Y + jumpY, pz);
      camera.lookAt(lookAt);
    }

    // Rig fades to 35% while aiming; dust on landing and on run footsteps.
    setRigFade(mode === 'third' && opts.aimActive());
    if (jumpY === 0 && jumpV === 0) {
      if (wasAirborne) {
        wasAirborne = false;
        const py = heightAt(px, pz);
        spawnDust(px, py, pz, 10, 1.6);
      }
    } else {
      wasAirborne = true;
    }
    if (speed > WALK + 0.4) {
      stepDustAcc += speed * dt;
      if (stepDustAcc > 2.2) {
        stepDustAcc = 0;
        spawnDust(px, heightAt(px, pz), pz, 3, 0.9);
      }
    } else {
      stepDustAcc = 0;
    }
    if (!dustInScene && rig.root.parent) {
      rig.root.parent.add(dust);
      dustInScene = true;
    }
    if (dustInScene) {
      for (let i = dustP.length - 1; i >= 0; i--) {
        const p = dustP[i];
        if (!p) continue;
        p.life -= dt;
        if (p.life <= 0) { dustP.splice(i, 1); continue; }
        p.vy -= 3.5 * dt;
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        if (p.y < 0.04) p.y = 0.04;
      }
      for (let i = 0; i < DUST_N; i++) {
        const p = dustP[i];
        if (p) {
          dustDummy.position.set(p.x, p.y, p.z);
          const s = Math.max(0.05, p.life * 1.5);
          dustDummy.scale.setScalar(s);
        } else {
          dustDummy.position.set(0, -5, 0);
          dustDummy.scale.setScalar(0.001);
        }
        dustDummy.updateMatrix();
        dust.setMatrixAt(i, dustDummy.matrix);
      }
      dust.count = DUST_N;
      dust.instanceMatrix.needsUpdate = true;
    }
  }

  function dispose(): void {
    if (dead) return;
    dead = true;
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('blur', onBlur);
    dom.removeEventListener('pointerdown', onPointerDown);
    dom.removeEventListener('pointermove', onPointerMove);
    dom.removeEventListener('pointerup', endPointer);
    dom.removeEventListener('pointercancel', endPointer);
    dom.removeEventListener('wheel', onWheel);
    dom.removeEventListener('contextmenu', onContextMenu);
    dom.style.touchAction = prevTouchAction;
    stickBase.remove();
    marker.removeFromParent();
    markerGeo.dispose();
    markerMat.dispose();
    setRigFade(false);
    dust.removeFromParent();
    dustGeo.dispose();
    dustMat.dispose();
    orbiters.clear();
    taps.clear();
    touches.clear();
    clickTarget = null;
    keys.clear();
    rig.dispose();
  }

  return {
    rig,
    state: () => ({ x: px, z: pz, yaw, speed: Math.hypot(vel.x, vel.y) }),
    update,
    emote: (e: Emote) => {
      if (!inputOn) return;
      rig.playEmote(e);
      // Showcase the emote only standing still and out of capture/aim.
      if (reducedMotion || Math.hypot(vel.x, vel.y) > 0.5) return;
      if (opts.aimActive() || opts.locked()) return;
      swing = 0;
      swingOut = false;
      swingDur = Characters.EMOTE_SECONDS[e];
      swingFrom = camYaw;
      swingTo = swingTarget();
    },
    setInput: (on: boolean) => {
      inputOn = on;
      if (!on) { keys.clear(); clickTarget = null; }
    },
    teleport: (x: number, z: number) => {
      const c = clampDisc(x, z);
      px = c.x; pz = c.z;
      vel.set(0, 0);
      clickTarget = null;
      jumpY = 0; jumpV = 0;
    },
    faceCentre: () => { yaw = Math.atan2(-px, -pz); camYaw = yaw + Math.PI; pitch = 0.05; },
    camMode: () => mode,
    toggleCam,
    camYaw: () => camYaw,
    camPose: () => {
      if (mode === 'first') {
        const py = heightAt(px, pz);
        const cp = Math.cos(pitch);
        return {
          pos: new THREE.Vector3(px, py + EYE + jumpY, pz),
          look: new THREE.Vector3(px - Math.sin(camYaw) * cp, py + EYE + Math.sin(pitch) + jumpY, pz - Math.cos(camYaw) * cp),
        };
      }
      const pose = thirdPose();
      return { pos: pose.pos.clone(), look: pose.look.clone() };
    },
    dispose,
  };
}
