// createMoments: plays self-contained clay vignettes (FILM cue ids) in view of
// the player, at most 2 at once, then disposes them. Unknown cue -> no-op.
// The journey can stage a moment at a chosen spot: play(cue, {x, z, rotY}).
import * as THREE from 'three';
import { audio } from '../../audio.ts';
import type { CharacterRig } from '../../contract.ts';
import type { Look } from '../../shared/protocol.ts';
import type { CueFn } from './clay.ts';
import { QUAD, type Built } from './quad.ts';
import { WING } from './wing.ts';
import { PEOPLE } from './people.ts';
import { PEOPLE2 } from './people2.ts';
import { PEOPLE3 } from './people3.ts';
import { NATURE } from './nature.ts';

export interface MomentsCtx {
  scene: THREE.Scene;
  camera: THREE.Camera;
  heightAt: (x: number, z: number) => number;
  blockers: Array<{ x: number; z: number; r: number }>;
  focus: () => THREE.Vector3;
  makeCharacter: (look: Look) => CharacterRig;
  phrase?: string; // the journey's local phrase, said in the people-moment bubble
}

/** Staged spot from the journey: a world position (+ facing) on the road side. */
export interface StageSpot { x: number; z: number; rotY?: number }

const CUES: Record<string, CueFn<Built>> = { ...QUAD, ...WING, ...PEOPLE, ...PEOPLE2, ...PEOPLE3, ...NATURE };
/** Every playable cue id (bagpipes_no is reserved and absent by design). */
export const MOMENT_IDS: string[] = Object.keys(CUES).sort();

interface Live {
  b: Built; age: number; out: number;
  sx: number; sz: number; ex: number; ez: number;
}

export function createMoments(ctx: MomentsCtx): {
  play(cue: string, at?: StageSpot): void; update(t: number, dt: number): void; dispose(): void;
} {
  const live: Live[] = [];
  const queue: string[] = [];
  const staged: Array<StageSpot | undefined> = [];
  const tmp = new THREE.Vector3();

  const clear = (x: number, z: number, m: number): boolean =>
    ctx.blockers.every((b) => Math.hypot(x - b.x, z - b.z) > b.r + m);

  function pick(): { sx: number; sz: number; ex: number; ez: number } | null {
    const f = ctx.focus();
    ctx.camera.getWorldDirection(tmp);
    tmp.y = 0;
    if (tmp.lengthSq() < 1e-4) tmp.set(1, 0, 0);
    tmp.normalize();
    for (let a = 0; a < 12; a++) {
      const strict = a < 9;
      const ang = ((Math.random() * 120 - 60) * Math.PI) / 180;
      const ca = Math.cos(ang), sa = Math.sin(ang);
      const dx = tmp.x * ca - tmp.z * sa, dz = tmp.x * sa + tmp.z * ca;
      const d = 25 + Math.random() * 20;
      let px = f.x + dx * d, pz = f.z + dz * d;
      const r0 = Math.hypot(px, pz); // pull far spots back inside the world disc
      if (r0 > 44) { px *= 43 / r0; pz *= 43 / r0; }
      const r = Math.hypot(px, pz);
      if (strict && r < 19) continue;
      if (!strict && r < 13) continue;
      if (strict && !clear(px, pz, 2.5)) continue;
      // end: swing around the player so the walk crosses the view
      const swing = ((18 + Math.random() * 17) * Math.PI) / 180 * (Math.random() < 0.5 ? 1 : -1);
      const cs = Math.cos(swing), ss = Math.sin(swing);
      const ox = px - f.x, oz = pz - f.z;
      let ex = f.x + ox * cs - oz * ss, ez = f.z + ox * ss + oz * cs;
      const er = Math.hypot(ex, ez);
      if (er > 44 || er < 13 || !clear(ex, ez, 1.5)) {
        ex = f.x - ox * 0.4;
        ez = f.z - oz * 0.4;
      }
      return { sx: px, sz: pz, ex, ez };
    }
    return null;
  }

  function start(cue: string, at?: StageSpot): void {
    const make = CUES[cue];
    if (!make) return;
    const b = make(ctx.makeCharacter, { phrase: ctx.phrase });
    const g = b.g;
    let spot: { sx: number; sz: number; ex: number; ez: number };
    if (at) {
      // staged by the journey: play exactly there, facing rotY (or the player)
      const f = ctx.focus();
      const face = at.rotY ?? Math.atan2(f.x - at.x, f.z - at.z);
      g.rotation.y = face;
      spot = { sx: at.x, sz: at.z, ex: at.x, ez: at.z };
      if (b.path === 'walk') { // walkers stroll a short way along their facing
        const len = 8;
        spot = { sx: at.x, sz: at.z, ex: at.x + Math.sin(face) * len, ez: at.z + Math.cos(face) * len };
      }
    } else {
      const p = pick();
      if (!p) return;
      spot = p;
    }
    const y = ctx.heightAt(spot.sx, spot.sz);
    g.position.set(spot.sx, y, spot.sz);
    if (!at && b.path !== 'walk') {
      const f = ctx.focus();
      g.rotation.y = Math.atan2(f.x - spot.sx, f.z - spot.sz);
    }
    g.scale.setScalar(0.01);
    ctx.scene.add(g);
    if (b.sfx) {
      try { audio.play(b.sfx); } catch { /* sfx must never break the film */ }
    }
    live.push({ b, age: 0, out: 0, ...spot });
  }

  function stop(l: Live): void {
    ctx.scene.remove(l.b.g);
    try { l.b.dispose?.(); } catch { /* ignore */ }
  }

  return {
    play(cue: string, at?: StageSpot) {
      if (!CUES[cue]) return; // unknown cue -> no-op (incl. bagpipes_no)
      if (live.length < 2) start(cue, at);
      else {
        queue.push(cue);
        staged.push(at);
        if (queue.length > 4) { queue.shift(); staged.shift(); }
      }
    },
    update(t: number, dt: number) {
      const step = Math.min(dt, 0.05);
      for (let i = live.length - 1; i >= 0; i--) {
        const l = live[i]!;
        l.age += step;
        const k = Math.min(1, l.age / l.b.dur);
        const g = l.b.g;
        if (l.age >= l.b.dur) {
          // outro: drift off and shrink for 1.2 s, then dispose
          l.out += step;
          const q = Math.min(1, l.out / 1.2);
          if (l.b.path === 'walk') {
            const dx = l.ex - l.sx, dz = l.ez - l.sz;
            g.position.x += dx * step * 0.4;
            g.position.z += dz * step * 0.4;
          } else {
            g.position.y += step * 3;
          }
          g.scale.setScalar(Math.max(0.01, 1 - q));
          l.b.tick(l.age, step);
          if (q >= 1) {
            stop(l);
            live.splice(i, 1);
          }
          continue;
        }
        // enter: grow in over the first 0.8 s with a little rise
        const grow = Math.min(1, 0.01 + (l.age / 0.8) * 0.99);
        g.scale.setScalar(grow);
        if (l.b.path === 'walk') {
          const x = l.sx + (l.ex - l.sx) * k, z = l.sz + (l.ez - l.sz) * k;
          g.position.set(x, ctx.heightAt(x, z), z);
          g.rotation.y = Math.atan2(l.ex - l.sx, l.ez - l.sz);
        } else {
          g.position.y = l.b.path === 'fly' ? ctx.heightAt(g.position.x, g.position.z) : g.position.y;
        }
        l.b.tick(l.age, step);
      }
      while (live.length < 2 && queue.length) start(queue.shift()!, staged.shift());
      void t;
    },
    dispose() {
      live.forEach(stop);
      live.length = 0;
      queue.length = 0;
      staged.length = 0;
    },
  };
}
