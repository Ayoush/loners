// Cinematic guardrails for staged shots: every shot keeps its subjects in
// the middle third, never clips into the set, and never goes buried or bird.
// Kit authors keep full control of the move; this only dollys and nudges.
import * as THREE from 'three';
import type { CharacterRig } from '../contract.ts';

export interface FrameSphere { c: THREE.Vector3; r: number }

const _dir = new THREE.Vector3();
const _head = new THREE.Vector3();
const _view = new THREE.Vector3();
// Scratch projector (16:9): the rule-of-thirds fit is approximate on phones.
const _cam = new THREE.PerspectiveCamera(42, 16 / 9, 0.1, 200);

function projectHeads(
  pos: THREE.Vector3, look: THREE.Vector3, fov: number,
  heads: THREE.Vector3[],
): { x: number; y: number }[] {
  _cam.position.copy(pos);
  _cam.fov = fov;
  _cam.updateProjectionMatrix();
  _cam.lookAt(look);
  _cam.updateMatrixWorld(true);
  const out: { x: number; y: number }[] = [];
  for (const h of heads) {
    _head.copy(h).applyMatrix4(_cam.matrixWorldInverse);
    if (_head.z >= -0.1) continue; // behind the eye: not our subject now
    _head.applyMatrix4(_cam.projectionMatrix);
    if (Number.isFinite(_head.x) && Number.isFinite(_head.y)) out.push({ x: _head.x, y: _head.y });
  }
  return out;
}

/** Last framing decision (DEV only): which subjects drove the dolly. */
export const frameDbg: { n: number; skewed: number; dist: number } = { n: 0, skewed: 1, dist: 0 };
if (import.meta.env.DEV) {
  (window as unknown as { __jyFrameDbg?: unknown }).__jyFrameDbg = frameDbg;
}

/** Nudge and dolly an authored (pos, look) in place. Mutates both vectors. */
export function frameShot(
  pos: THREE.Vector3, look: THREE.Vector3, fov: number,
  rigs: CharacterRig[], groundY: number, spheres: FrameSphere[],
): void {
  _dir.copy(pos).sub(look);
  let dist = _dir.length();
  if (dist < 1e-4) _dir.set(0, 0.35, 1);
  _dir.normalize();
  // Eye-level: no buried cameras, no lofty bird views; the look stays near
  // head height unless the author aims past 25 m (a landmark establishing).
  pos.y = THREE.MathUtils.clamp(pos.y, groundY + 0.9, groundY + 7);
  const far = pos.distanceTo(look) > 25;
  look.y = THREE.MathUtils.clamp(look.y, groundY + 0.3, far ? groundY + 16 : groundY + 4);
  // Subject heads in world space (rig roots live under the staged set, so
  // read the world matrix, never the local position); villagers only read
  // when ahead of the eye.
  const heads: THREE.Vector3[] = [];
  _view.copy(look).sub(pos).normalize();
  for (const r of rigs) {
    r.root.updateWorldMatrix(true, false);
    const h = new THREE.Vector3().setFromMatrixPosition(r.root.matrixWorld);
    h.y += r.headHeight * 0.92;
    if (h.clone().sub(pos).normalize().dot(_view) > 0.12) heads.push(h);
  }
  if (heads.length) {
    // Correct only when the cast actually leaves the middle band: authored
    // landmark framings stand untouched when everyone already reads.
    const skewed = (ndc: { x: number; y: number }[]): number => {
      let worst = 1;
      for (const p of ndc) {
        worst = Math.max(worst, Math.abs(p.x) / 0.62, p.y / 0.72, -p.y / 0.62);
      }
      if (import.meta.env.DEV) {
        frameDbg.n = ndc.length;
        frameDbg.skewed = worst;
        frameDbg.dist = dist;
      }
      return worst;
    };
    if (!far && skewed(projectHeads(pos, look, fov, heads)) > 1.02) {
      const centroid = new THREE.Vector3();
      for (const h of heads) centroid.add(h);
      centroid.multiplyScalar(1 / heads.length);
      look.lerp(centroid, 0.22);
    }
    // Dolly until every face sits inside the middle band (at most ~1.5x out).
    for (let pass = 0; pass < 3; pass++) {
      const ndc = projectHeads(pos, look, fov, heads);
      if (!ndc.length) break;
      const worst = skewed(ndc);
      if (worst <= 1.02) break;
      dist = Math.min(30, dist * Math.min(1.5, worst));
      pos.copy(look).addScaledVector(_dir, dist);
      pos.y = THREE.MathUtils.clamp(pos.y, groundY + 0.9, groundY + 7);
      if (dist >= 30) break;
    }
  }
  // Final polish: out of the ground and out of the set dressing.
  pos.y = Math.max(pos.y, groundY + 0.9);
  for (let pass = 0; pass < 3; pass++) {
    let pushed = false;
    for (const s of spheres) {
      const need = s.r + 1.0 - pos.distanceTo(s.c);
      if (need > 0 && dist < 30) {
        pos.addScaledVector(_dir, need);
        dist += need;
        pushed = true;
      }
    }
    if (!pushed) break;
  }
}
