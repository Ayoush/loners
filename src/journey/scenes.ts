// Kit scene staging: clearings beside the road, one scene at a time,
// shots with letterbox, fork paths past the border. The player walks on.
import * as THREE from 'three';
import type { CharacterRig } from '../contract.ts';
import type { Look } from '../shared/protocol.ts';
import type { Place } from '../shared/world.ts';
import type { Corridor } from './corridor.ts';
import type { CountryKit, SceneBuilder, SceneCtx, StagedScene } from './kit-types.ts';
import { audio } from '../audio.ts';
import { identity } from '../ui/identity.ts';
import { bubble } from '../place/moments/people.ts';
import { dressClearing } from './props.ts';
import { frameShot } from './scenes-frame.ts';
import { CHUNK_LEN } from './corridor.ts';
import { chunkObstacles } from './kits.ts';
import { createFork, type Fork, type ForkHandle } from './fork.ts';

const RADIUS = 14; // clearing radius: clear of the road, inside the corridor

function mulberry(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Active {
  staged: StagedScene;
  key: string;
  root: THREE.Group;
  rigs: CharacterRig[];
  bubbles: Array<{ spr: THREE.Sprite; tick: (t: number, dt: number) => void; dispose(): void; until: number }>;
  t: number;
  isBorder: boolean;
  stamped: boolean;
  /** world-space obstacle spheres, for the near-plane push-out. */
  spheres: Array<{ c: THREE.Vector3; r: number }>;
  /** smooth speaker turns: rig -> target yaw (local). */
  turns: Map<CharacterRig, number>;
  dressDispose: (() => void) | null;
}

const _v = new THREE.Vector3();
const _d = new THREE.Vector3();
const _camLocal = new THREE.Vector3();

function ease(k: number): number {
  const c = THREE.MathUtils.clamp(k, 0, 1);
  return c * c * (3 - 2 * c);
}

export interface SceneStage {
  queueChapter(chapterId: string, ordinal: number): void;
  flushChapter(chapterId: string): void;
  queueBorder(onFork: () => void): void;
  fork: Fork | null;
  buildFork(places: Place[]): void;
  update(t: number, dt: number, followEye: THREE.Vector3, followLook: THREE.Vector3): { pos: THREE.Vector3; look: THREE.Vector3; fov: number } | null;
  activeLabel(): string;
  highlight(chapterId: string, idx: number): number;
  timing(chapterId: string, idx: number): { hl: number; dur: number };
  stageNow(chapterId: string, idx: number): boolean;
  ff(t: number): void;
  sceneCount(chapterId: string): number;
  dispose(): void;
}

export function createStage(o: {
  scene: THREE.Scene;
  kit: CountryKit;
  iso: string;
  corridor: () => Corridor;
  playerS: () => number;
  makeCharacter: (look: Look) => CharacterRig;
  phrase: () => { local: string; latin: string };
  countryName: string;
  onBars(on: boolean): void;
}): SceneStage {
  const started: Record<string, number> = {};
  const queue: Array<{ key: string; builder: SceneBuilder }> = [];
  let active: Active | null = null;
  const forks: ForkHandle = createFork({ scene: o.scene, corridor: o.corridor });
  let borderQueued = false;
  let borderDone = false;
  let borderCb: (() => void) | null = null;
  let side = 1;

  // Deterministic per scene: previews, captures and narration all build the
  // same layout for the same chapter and index.
  function seedFor(key: string): () => number {
    let h = 2166136261;
    const s = `${o.iso}:${key}`;
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return mulberry(h >>> 0);
  }

  function makeCtx(root: THREE.Group, key: string): { ctx: SceneCtx; rigs: CharacterRig[]; bubbles: Active['bubbles'] } {
    const rigs: CharacterRig[] = [];
    const bubbles: Active['bubbles'] = [];
    const rng = seedFor(key);
    const ctx: SceneCtx = {
      root,
      heightAt(x, z) {
        root.updateMatrixWorld(true);
        _v.set(x, 0, z).applyMatrix4(root.matrixWorld);
        return o.corridor().heightAt(_v.x, _v.z) - root.position.y;
      },
      makeCharacter(look) {
        const rig = o.makeCharacter(look);
        rigs.push(rig);
        root.add(rig.root);
        return rig;
      },
      phrase: o.phrase(),
      say(rig, text, seconds = 4) {
        try {
          const b = bubble(text);
          // High and small so the bubble never covers the speaker's face;
          // side-staggered so two speakers never ink over each other.
          const n = bubbles.length;
          b.spr.position.set((n % 2 ? 1.9 : -1.9), rig.headHeight + 1.6 + Math.floor(n / 2) * 1.0, 0);
          b.spr.scale.multiplyScalar(0.7);
          // Speech must read over posts and crowds, never hide behind them.
          b.spr.renderOrder = 999;
          b.spr.material.depthTest = false;
          rig.root.add(b.spr);
          bubbles.push({ spr: b.spr, tick: b.tick, dispose: b.dispose, until: performance.now() / 1000 + seconds });
          // Face the walker: mark the speaker; the live shot resolves the
          // camera-facing yaw every frame (and snaps it in ff captures).
          // (Preview builds share this ctx shape: only steer the live scene.)
          if (active && active.rigs.includes(rig)) active.turns.set(rig, 0);
        } catch { /* decorative */ }
      },
      sound(name) {
        try { (audio.play as (n: string) => void)(name); } catch { /* decorative */ }
      },
      rng,
      radius: RADIUS,
    };
    return { ctx, rigs, bubbles };
  }

  // Clearing centre ahead of the player, off the road; local +Z faces the road.
  // Candidates are scored against the flora obstacle survey so clearings do
  // not land inside tree crowns: the roomiest spot wins.
  function place(root: THREE.Group, wantS: number, lats = [13, 16, 19, 22, 25], faceEnd = false): { s: number; lat: number } {
    const corridor = o.corridor();
    const obs = new Map<number, { x: number; z: number; r: number }[]>();
    const near = (k: number): { x: number; z: number; r: number }[] => {
      let list = obs.get(k);
      if (!list) {
        list = chunkObstacles(o.iso, k);
        obs.set(k, list);
      }
      return list;
    };
    // Two passes: rugged candidates are vetoed first (a bump inside the
    // disc reads as a wall in the shots), then the roomiest flat spot wins.
    const cands: Array<{ s: number; lat: number; score: number; flat: number }> = [];
    const px = new THREE.Vector3(), pd = new THREE.Vector3();
    for (let ds = 40; ds <= 70; ds += 5) {
      const hi = faceEnd ? corridor.path.total + 30 : corridor.path.total - 4;
      const s = THREE.MathUtils.clamp(wantS - 55 + ds, 30, hi);
      corridor.path.posAt(s, px);
      corridor.path.dirAt(s, pd);
      for (const lat of lats) {
        for (const sgn of lat === 0 ? [1] : [side, -side]) {
          const x = px.x + -pd.z * sgn * lat, z = px.z + pd.x * sgn * lat;
          const k0 = Math.floor(s / CHUNK_LEN);
          let score = Infinity;
          for (let k = k0 - 1; k <= k0 + 1; k++) {
            for (const ob of near(k)) {
              const d = Math.hypot(x - ob.x, z - ob.z) - ob.r;
              if (d < score) score = d;
              if (score < -3) break;
            }
            if (score < -3) break;
          }
          // Ring check: the shot cameras roam ~8 m around the centre.
          if (score > -3) {
            for (let a = 0; a < 4; a++) {
              const rx = x + Math.cos(a * Math.PI * 0.5 + 0.78) * 8;
              const rz = z + Math.sin(a * Math.PI * 0.5 + 0.78) * 8;
              for (let k = k0 - 1; k <= k0 + 1; k++) {
                for (const ob of near(k)) {
                  const d = Math.hypot(rx - ob.x, rz - ob.z) - ob.r;
                  if (d < score) score = d;
                }
              }
            }
            // Sightline check: cameras sit road-side of the centre, so a
            // spire between the road and the set fills the frame.
            const fx = px.x - x, fz = px.z - z;
            const fl = Math.hypot(fx, fz) || 1;
            for (const dd of [4, 7, 10, 13]) {
              const qx = x + (fx / fl) * dd, qz = z + (fz / fl) * dd;
              for (let k = k0 - 1; k <= k0 + 1; k++) {
                for (const ob of near(k)) {
                  const d = Math.hypot(qx - ob.x, qz - ob.z) - ob.r;
                  if (d < score) score = d;
                }
              }
            }
          }
          // Flatness over the disc in path frame (no projection per sample).
          let lo = Infinity, hix = -Infinity;
          for (let a = 0; a < 8; a++) {
            for (const rr of [0, 3, 6, 9, 12, 15]) {
              const wx = x + Math.cos(a * 0.785) * rr;
              const wz = z + Math.sin(a * 0.785) * rr;
              const ax = wx - px.x, az = wz - px.z;
              const gy = corridor.groundY(s + ax * pd.x + az * pd.z, ax * -pd.z + az * pd.x);
              if (gy < lo) lo = gy;
              if (gy > hix) hix = gy;
            }
          }
          cands.push({ s, lat: sgn * lat, score, flat: hix - lo });
        }
      }
    }
    const level = cands.filter((c) => c.flat <= 2.5);
    const pool = level.length ? level : cands;
    let best = { s: wantS, lat: side * 17, score: -Infinity };
    for (const c of pool) {
      const total = c.score - c.flat * 1.5;
      if (total > best.score) best = { s: c.s, lat: c.lat, score: total };
    }
    if (import.meta.env.DEV) {
      console.log(`[journey] place s=${best.s.toFixed(0)} lat=${best.lat.toFixed(0)} score=${best.score.toFixed(1)} cands=${cands.length} flat-pool=${pool.length}`);
    }
    corridor.path.posAt(best.s, _v);
    corridor.path.dirAt(best.s, _d);
    const x = _v.x + -_d.z * best.lat, z = _v.z + _d.x * best.lat;
    root.position.set(x, corridor.groundY(best.s, best.lat), z);
    // The border faces the incoming walker; chapter scenes face the road.
    const yaw = faceEnd
      ? Math.atan2(-_d.x, -_d.z)
      : Math.atan2(_v.x - x, _v.z - z);
    root.rotation.set(0, yaw, 0);
    o.scene.add(root);
    root.updateMatrixWorld(true);
    // The kits stage on flat ground: pin a flat disc here (chunks rebuild
    // around it on the next frames) before the builder measures heights.
    corridor.setFlat(best.s, best.lat, RADIUS + 6);
    return { s: best.s, lat: best.lat };
  }

  function startBuilder(key: string, builder: SceneBuilder, isBorder: boolean): boolean {
    const root = new THREE.Group();
    const corridor = o.corridor();
    if (isBorder) {
      // The plaza past the road end still grows kit flora: survey the
      // clearest spot near the end instead of a fixed point in the dunes.
      place(root, corridor.path.total + 8, [0, 3, -3, 6, -6], true);
    } else {
      side = -side;
      place(root, Math.min(corridor.path.total - 4, o.playerS() + 55));
    }
    const built = makeCtx(root, key);
    let staged: StagedScene;
    try {
      staged = builder(built.ctx);
    } catch (err) {
      if (import.meta.env.DEV) console.warn('[journey] scene builder failed', err);
      o.scene.remove(root);
      return false;
    }
    active = { staged, key, root, rigs: built.rigs, bubbles: built.bubbles, t: 0, isBorder, stamped: false, spheres: [], turns: new Map(), dressDispose: null };
    try {
      cacheSpheres(active);
    } catch { /* decorative */ }
    try {
      // The set always lands on dressed clay: mottled ground, a path to the
      // road, grass and flowers around the action (kit scenes stay untouched).
      const g = o.kit.land.ground;
      active.dressDispose = dressClearing(root, built.ctx.rng, RADIUS, { ground: [g[0], g[1]], road: o.kit.land.road });
    } catch (err) {
      if (import.meta.env.DEV) console.warn('[journey] dress failed', err);
    }
    try {
      staged.start();
    } catch (err) {
      if (import.meta.env.DEV) console.warn('[journey] scene start failed', err);
    }
    o.onBars(true);
    return true;
  }

  function endActive(): void {
    if (!active) return;
    const a = active;
    active = null;
    try { a.dressDispose?.(); } catch { /* ignore */ }
    try { a.staged.dispose(); } catch { /* ignore */ }
    for (const r of a.rigs) {
      try {
        r.root.parent?.remove(r.root);
        r.dispose();
      } catch { /* ignore */ }
    }
    for (const b of a.bubbles) {
      try { b.spr.parent?.remove(b.spr); b.dispose(); } catch { /* ignore */ }
    }
    o.scene.remove(a.root);
    if (a.isBorder) {
      borderDone = true;
      try { borderCb?.(); } catch { /* ignore */ }
    }
    if (queue.length === 0 && !borderQueued) o.onBars(false);
  }

  function shotPose(a: Active, t: number): { pos: THREE.Vector3; look: THREE.Vector3; fov: number } {
    const shots = [...a.staged.shots].sort((x, y) => x.from - y.from);
    const first = shots[0]!, last = shots[shots.length - 1]!;
    const st = t < first.from ? first : (shots.find((s) => t >= s.from && t < s.to) ?? last);
    const tt = THREE.MathUtils.clamp(t, st.from, Math.max(st.to, st.from + 0.001));
    let c: { pos: THREE.Vector3; look: THREE.Vector3; fov?: number };
    try {
      c = st.cam(tt);
    } catch {
      c = { pos: new THREE.Vector3(0, 3, 10), look: new THREE.Vector3() };
    }
    a.root.updateMatrixWorld(true);
    const pos = c.pos.clone().applyMatrix4(a.root.matrixWorld);
    const look = c.look.clone().applyMatrix4(a.root.matrixWorld);
    // 35-55 mm feel: clamp every authored fov into 35-50.
    const fov = THREE.MathUtils.clamp(c.fov ?? 42, 35, 50);
    // Keep the subject in the room: a minimum eye-to-target distance so the
    // camera never sits inside a face, and a push-out so bamboo, posts and
    // walls never slice the frame (near-plane check against the set).
    const dir = pos.clone().sub(look);
    let dist = dir.length();
    if (dist < 1e-4) dir.set(0, 0.4, 1);
    dir.normalize();
    if (dist < 3.5) {
      dist = 3.5;
      pos.copy(look).addScaledVector(dir, dist);
    }
    for (let pass = 0; pass < 3 && dist < 30; pass++) {
      let pushed = false;
      for (const s of a.spheres) {
        const need = s.r + 1.0 - pos.distanceTo(s.c);
        if (need > 0) {
          pos.addScaledVector(dir, need);
          dist += need;
          pushed = true;
        }
      }
      if (!pushed) break;
    }
    // Cinematic guardrails: eye-level, middle-third subjects, no clipping.
    try {
      frameShot(pos, look, fov, a.rigs, a.root.position.y, a.spheres);
    } catch { /* authored framing stands */ }
    // Speakers address the walker: resolve their yaw from this fresh eye.
    try {
      a.root.updateMatrixWorld(true);
      for (const r of a.turns.keys()) {
        _camLocal.copy(pos);
        a.root.worldToLocal(_camLocal);
        a.turns.set(r, Math.atan2(
          _camLocal.x - r.root.position.x, _camLocal.z - r.root.position.z));
      }
    } catch { /* authored facing stands */ }
    return { pos, look, fov };
  }

  /** World-space obstacle spheres of the staged set (tall things only). */
  function cacheSpheres(a: Active): void {
    a.spheres.length = 0;
    a.root.updateMatrixWorld(true);
    const c = new THREE.Vector3(), s = new THREE.Vector3(), q = new THREE.Quaternion();
    const m = new THREE.Matrix4();
    let n = 0;
    a.root.traverse((o) => {
      if (n > 80) return;
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh || (o as unknown as { isSprite?: boolean }).isSprite) return;
      const geo = mesh.geometry as THREE.BufferGeometry;
      if (!geo) return;
      try {
        if (!geo.boundingSphere) geo.computeBoundingSphere();
      } catch { return; }
      const bs = geo.boundingSphere;
      if (!bs) return;
      const im = o as unknown as THREE.InstancedMesh;
      if (im.isInstancedMesh) {
        for (let i = 0; i < im.count && n < 80; i++) {
          im.getMatrixAt(i, m);
          m.decompose(c, q, s);
          const sc = Math.max(s.x, s.y, s.z);
          if (bs.radius * sc < 0.45) continue;
          const w = bs.center.clone().applyMatrix4(m).applyMatrix4(a.root.matrixWorld);
          a.spheres.push({ c: new THREE.Vector3(w.x, w.y, w.z), r: bs.radius * sc });
          n++;
        }
      } else {
        mesh.matrixWorld.decompose(c, q, s);
        const sc = Math.max(s.x, s.y, s.z);
        if (bs.radius * sc < 0.45) return;
        const w = bs.center.clone().applyMatrix4(mesh.matrixWorld);
        a.spheres.push({ c: w, r: bs.radius * sc });
        n++;
      }
    });
  }

  return {
    get fork() { return forks.fork; },

    queueChapter(chapterId: string, ordinal: number) {
      const builders = o.kit.scenes[chapterId] ?? [];
      const n = started[chapterId] ?? 0;
      if (ordinal < n) return;
      const b = builders[ordinal];
      if (!b) return;
      started[chapterId] = ordinal + 1;
      queue.push({ key: `${chapterId}:${ordinal}`, builder: b });
    },

    flushChapter(chapterId: string) {
      const builders = o.kit.scenes[chapterId] ?? [];
      const n = started[chapterId] ?? 0;
      for (let i = n; i < builders.length; i++) queue.push({ key: `${chapterId}:${i}`, builder: builders[i]! });
      started[chapterId] = builders.length;
    },

    queueBorder(onFork) {
      borderCb = onFork;
      borderQueued = true;
      queue.push({ key: 'border', builder: o.kit.border });
    },

    buildFork(places: Place[]) {
      forks.build(places);
    },

    update(_t, dt, followEye, followLook) {
      if (!active) {
        const next = queue.shift();
        if (next) {
          const isB = borderQueued && queue.length === 0 && next.key === 'border';
          if (isB) borderQueued = false;
          if (!startBuilder(next.key, next.builder, isB)) return null;
        } else return null;
      }
      const a = active!;
      a.t += dt;
      try { a.staged.update(a.t, dt); } catch (err) {
        if (import.meta.env.DEV) console.warn('[journey] scene update failed', err);
      }
      for (const r of a.rigs) {
        try { r.update(a.t, dt, 0); } catch { /* decorative */ }
      }
      // Speakers ease toward their listener; listeners hold their pose.
      if (a.turns.size) {
        const k = Math.min(1, dt * 3.5);
        for (const [r, yaw] of a.turns) {
          try {
            let d = yaw - r.root.rotation.y;
            while (d > Math.PI) d -= Math.PI * 2;
            while (d < -Math.PI) d += Math.PI * 2;
            r.root.rotation.y += d * k;
            if (Math.abs(d) < 0.02) a.turns.delete(r);
          } catch { a.turns.delete(r); }
        }
      }
      const nowS = performance.now() / 1000;
      for (let i = a.bubbles.length - 1; i >= 0; i--) {
        const b = a.bubbles[i]!;
        try { b.tick(a.t, dt); } catch { /* decorative */ }
        if (nowS > b.until) {
          try { b.spr.parent?.remove(b.spr); b.dispose(); } catch { /* ignore */ }
          a.bubbles.splice(i, 1);
        }
      }
      if (a.isBorder && !a.stamped && a.t >= 6) {
        a.stamped = true;
        try { void identity.addStamp(o.iso); } catch { /* ignore */ }
      }
      const dur = Math.max(1, a.staged.duration);
      if (a.t >= dur) {
        endActive();
        return null;
      }
      const pose = shotPose(a, a.t);
      const pin = ease(a.t / 1.4);
      pose.pos.lerpVectors(followEye, pose.pos, pin);
      pose.look.lerpVectors(followLook, pose.look, pin);
      if (a.t > dur - 1.2) {
        const k = ease((a.t - (dur - 1.2)) / 1.2);
        pose.pos.lerp(followEye, k);
        pose.look.lerp(followLook, k);
      }
      return pose;
    },

    activeLabel() {
      if (!active) return queue.length ? `queued:${queue.length}` : 'idle';
      return `${active.key} t=${active.t.toFixed(1)}${active.isBorder ? ':border' : ''} q=${queue.length}`;
    },

    highlight(chapterId, idx) {
      return this.timing(chapterId, idx).hl;
    },

    // Preview timing without staging: the mid of the longest shot plus the
    // full duration (borders capture at 45% to sit on the stamp, not a dive).
    timing(chapterId: string, idx: number): { hl: number; dur: number } {
      const b = chapterId === 'border' ? o.kit.border : (o.kit.scenes[chapterId] ?? [])[idx];
      if (!b) return { hl: 0, dur: 0 };
      const root = new THREE.Group();
      const built = makeCtx(root, chapterId === 'border' ? 'border' : `${chapterId}:${idx}`);
      let out = { hl: 0, dur: 0 };
      try {
        const st = b(built.ctx);
        const shots = [...st.shots].sort((x, y) => (y.to - y.from) - (x.to - x.from));
        const longest = shots[0];
        out = {
          hl: longest ? (longest.from + longest.to) / 2 : st.duration / 2,
          dur: st.duration,
        };
        try { st.dispose(); } catch { /* ignore */ }
      } catch { out = { hl: 0, dur: 0 }; }
      for (const r of built.rigs) { try { r.dispose(); } catch { /* ignore */ } }
      return out;
    },

    stageNow(chapterId, idx) {
      const isB = chapterId === 'border';
      const b = isB ? o.kit.border : (o.kit.scenes[chapterId] ?? [])[idx];
      if (!b) return false;
      if (active) endActive();
      queue.length = 0;
      borderQueued = false;
      o.onBars(true);
      return startBuilder(isB ? 'border' : `${chapterId}:${idx}`, b, isB);
    },

    // Fast-forward the active scene (DEV captures): steps update() in small
    // increments so timed cues fire as they would in real time.
    ff(t) {
      if (!active) return;
      const dur = Math.max(1, active.staged.duration);
      const target = Math.min(t, dur - 0.6);
      let guard = 0;
      while (active && active.t < target && guard++ < 400) {
        active.t = Math.min(target, active.t + 0.5);
        try { active.staged.update(active.t, 0.5); } catch { /* ignore */ }
        for (const r of active.rigs) {
          try { r.update(active.t, 0.5, 0); } catch { /* decorative */ }
        }
      }
      // Snap speakers to their camera-facing yaw: the still shows the
      // converged pose, exactly as the live ease ends up a second later.
      try {
        for (const [r, yaw] of active.turns) r.root.rotation.y = yaw;
        active.turns.clear();
      } catch { /* decorative */ }
    },

    sceneCount(chapterId) {
      return (o.kit.scenes[chapterId] ?? []).length;
    },

    dispose() {
      queue.length = 0;
      if (active) {
        const a = active;
        active = null;
        try { a.staged.dispose(); } catch { /* ignore */ }
        for (const r of a.rigs) { try { r.dispose(); } catch { /* ignore */ } }
      }
      forks.dispose();
    },
  };
}
