// Arrival from the sky and exit back up. The camera starts high above the
// arena; on reveal() it swoops down a curved path and settles exactly into
// the live gameplay pose. Any key or tap skips. Reduced motion skips the
// swoop. Exit rises back up, then calls done.
import * as THREE from 'three';

const SWOOP_S = 2.6;
const EXIT_S = 0.9;

function easeInOutCubic(k: number): number {
  return k < 0.5 ? 4 * k * k * k : 1 - ((-2 * k + 2) ** 3) / 2;
}

export interface ArrivalCtl {
  update(dt: number): boolean; // true while it owns the camera
  reveal(): void;
  finish(): void; // skip to gameplay at once
  exit(done: () => void): void;
  dispose(): void;
}

export function createArrival(o: {
  camera: THREE.PerspectiveCamera;
  skyPos: THREE.Vector3;
  skyLook: THREE.Vector3;
  target: () => { pos: THREE.Vector3; look: THREE.Vector3 };
  reducedMotion: boolean;
  lockInput: (on: boolean) => void;
}): ArrivalCtl {
  const { camera } = o;
  let mode: 'sky' | 'swoop' | 'play' | 'exit' = 'sky';
  let k = 0;
  let exitCb: (() => void) | null = null;
  let dead = false;
  const fromPos = o.skyPos.clone();
  const fromLook = o.skyLook.clone();
  const tmpPos = new THREE.Vector3();
  const tmpLook = new THREE.Vector3();
  const startFov = 70;
  const endFov = 50;

  camera.position.copy(o.skyPos);
  camera.fov = o.reducedMotion ? endFov : startFov;
  camera.updateProjectionMatrix();
  camera.lookAt(o.skyLook);
  o.lockInput(false);

  function snapToGame(): void {
    const t = o.target();
    camera.position.copy(t.pos);
    camera.fov = endFov;
    camera.updateProjectionMatrix();
    camera.lookAt(t.look);
    mode = 'play';
    o.lockInput(true);
  }

  function skip(): void {
    if (dead || mode !== 'swoop') return;
    snapToGame();
  }

  const onKey = (): void => { skip(); };
  const onTap = (): void => { skip(); };
  window.addEventListener('keydown', onKey);
  window.addEventListener('pointerdown', onTap);

  return {
    update(dt: number): boolean {
      if (dead || dt <= 0) return false;
      if (mode === 'sky' || mode === 'play') {
        if (mode === 'sky') {
          camera.position.copy(o.skyPos);
          camera.lookAt(o.skyLook);
          return true;
        }
        return false;
      }
      if (mode === 'exit') {
        k += dt / EXIT_S;
        const e = Math.min(1, k);
        const t = o.target();
        tmpPos.copy(t.pos);
        tmpPos.y += 30 * e * e;
        tmpPos.x += (o.skyPos.x - t.pos.x) * e * 0.3;
        tmpPos.z += (o.skyPos.z - t.pos.z) * e * 0.3;
        camera.position.copy(tmpPos);
        tmpLook.copy(t.look).lerp(o.skyLook, e);
        camera.lookAt(tmpLook);
        if (e >= 1) {
          mode = 'sky';
          const cb = exitCb;
          exitCb = null;
          if (cb) cb();
        }
        return true;
      }
      // swoop
      k += dt / SWOOP_S;
      const e = easeInOutCubic(Math.min(1, k));
      const t = o.target();
      tmpPos.copy(fromPos).lerp(t.pos, e);
      tmpPos.y += Math.sin(e * Math.PI) * 6; // a curved path, not a straight dive
      tmpLook.copy(fromLook).lerp(t.look, e);
      camera.position.copy(tmpPos);
      camera.fov = startFov + (endFov - startFov) * e;
      camera.updateProjectionMatrix();
      camera.lookAt(tmpLook);
      camera.rotateZ(Math.sin(e * Math.PI) * 0.12); // banking roll under 8 degrees
      if (k >= 1) snapToGame();
      return true;
    },
    reveal(): void {
      if (dead || mode !== 'sky') return;
      if (o.reducedMotion) { snapToGame(); return; }
      fromPos.copy(camera.position);
      fromLook.copy(o.skyLook);
      mode = 'swoop';
      k = 0;
    },
    finish: skip,
    exit(done: () => void): void {
      if (dead) { done(); return; }
      o.lockInput(false);
      mode = 'exit';
      k = 0;
      exitCb = done;
    },
    dispose(): void {
      if (dead) return;
      dead = true;
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', onTap);
    },
  };
}
