// Client art for the flag engine: Capture the Flag halves, waving cloth flags,
// jail rings, and the Benteng posts with freshness rings.
import * as THREE from 'three';
import type { GameView } from '../../shared/protocol';
import type { ArtCtx, GameArt, MakeArt } from './types';

interface Dust { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; max: number; r: number; g: number; b: number }

function strOpt(v: unknown, fb: string): string {
  return typeof v === 'string' && v.length > 0 ? v : fb;
}

export const make: MakeArt = (ctx: ArtCtx): GameArt => {
  const group = new THREE.Group();
  ctx.scene.add(group);
  const disposables: { dispose(): void }[] = [];
  const track = <T extends { dispose(): void }>(t: T): T => {
    disposables.push(t);
    return t;
  };
  const mat = (color: string, rough = 0.75): THREE.MeshStandardMaterial =>
    track(new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0 }));

  const opts = ctx.def.opts as Record<string, unknown>;
  const mode = opts.mode === 'base' ? 'base' : 'flag';
  const teamACol = strOpt(opts.teamA, '#c8443a');
  const teamBCol = strOpt(opts.teamB, '#23395d');
  const tagWord = strOpt(opts.tagWord, 'Pakda!');
  const takeWord = strOpt(opts.takeWord, 'Got it!');
  const captureWord = strOpt(opts.captureWord, mode === 'base' ? 'Benteng!' : 'Captured!');
  const freeWord = strOpt(opts.freeWord, 'Free!');

  // Territory tints + centre chalk.
  const tintA = new THREE.Mesh(
    track(new THREE.PlaneGeometry(20, 40)),
    track(new THREE.MeshBasicMaterial({ color: teamACol, transparent: true, opacity: 0.07, depthWrite: false })),
  );
  tintA.rotation.x = -Math.PI / 2;
  tintA.position.set(-10, 0.015, 0);
  (tintA.material as THREE.MeshBasicMaterial).opacity = 0.2;
  group.add(tintA);
  const tintB = tintA.clone();
  (tintB.material as THREE.MeshBasicMaterial).color.set(teamBCol);
  tintB.position.x = 10;
  (tintB.material as THREE.MeshBasicMaterial).opacity = 0.2;
  group.add(tintB);
  const chalk = new THREE.Mesh(track(new THREE.PlaneGeometry(0.22, 34)), mat('#fbf4e4', 0.9));
  chalk.rotation.x = -Math.PI / 2;
  chalk.position.y = 0.045;
  group.add(chalk);

  // Flag poles at the backs + waving cloth (cloth follows carriers). Flag mode only.
  const poleMat = mat('#7a4a2b', 0.7);
  interface Cloth { mesh: THREE.Mesh; base: Float32Array; geo: THREE.BufferGeometry; home: { x: number; z: number } }
  const cloths: Cloth[] = [];
  if (mode === 'flag') {
    for (const [x, c, home] of [[-15, teamACol, -15], [15, teamBCol, 15]] as const) {
      const pole = new THREE.Mesh(track(new THREE.CylinderGeometry(0.07, 0.1, 3.0, 10)), poleMat);
      pole.position.set(x, 1.5, 0);
      group.add(pole);
      const knob = new THREE.Mesh(track(new THREE.SphereGeometry(0.13, 10, 8)), mat(c, 0.5));
      knob.position.set(x, 3.05, 0);
      group.add(knob);
      // A full 2 m cloth that waves in the wind.
      const geo = track(new THREE.PlaneGeometry(2.0, 1.1, 8, 5));
      const mesh = new THREE.Mesh(geo, track(new THREE.MeshStandardMaterial({
        color: c, roughness: 0.6, metalness: 0, side: THREE.DoubleSide,
      })));
      group.add(mesh);
      cloths.push({ mesh, base: new Float32Array(geo.attributes.position.array), geo, home: { x: home, z: 0 } });
    }
  }

  // Jail rings + posts (flag mode) or team posts (base mode).
  const ringMat = mat('#fbf4e4', 0.9);
  const jailRings: THREE.Mesh[] = [];
  const jailAt = (x: number, z: number): void => {
    const ring = new THREE.Mesh(track(new THREE.RingGeometry(1.7, 2.05, 36)), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, 0.05, z);
    group.add(ring);
    jailRings.push(ring);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const px = x + Math.cos(a) * 1.9, pz = z + Math.sin(a) * 1.9;
      const post = new THREE.Mesh(track(new THREE.CylinderGeometry(0.07, 0.09, 1.7, 8)), poleMat);
      post.position.set(px, 0.85, pz);
      group.add(post);
      const cap = new THREE.Mesh(track(new THREE.SphereGeometry(0.12, 10, 8)), mat('#f2a33a', 0.5));
      cap.position.set(px, 1.75, pz);
      group.add(cap);
    }
  };
  if (mode === 'flag') {
    jailAt(-13, 8);
    jailAt(13, 8);
  } else {
    for (const [x, c] of [[-14, teamACol], [14, teamBCol]] as const) {
      const post = new THREE.Mesh(track(new THREE.CylinderGeometry(0.12, 0.16, 1.7, 10)), mat(c, 0.6));
      post.position.set(x, 0.85, 0);
      group.add(post);
      const ring = new THREE.Mesh(track(new THREE.RingGeometry(1.7, 2.0, 36)), ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(x, 0.05, 0);
      group.add(ring);
    }
  }

  // Freshness rings for empowered Benteng players (pooled).
  const freshGeo = track(new THREE.RingGeometry(0.62, 0.8, 32));
  const freshMat = track(new THREE.MeshBasicMaterial({ color: '#f2a33a', transparent: true, opacity: 0.9, depthWrite: false }));
  const freshRings = new Map<string, THREE.Mesh>();

  // Dust pool.
  const MAX = 160;
  const puffs = new THREE.InstancedMesh(
    track(new THREE.SphereGeometry(0.11, 6, 5)),
    track(new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.5, depthWrite: false })), MAX);
  puffs.frustumCulled = false;
  puffs.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  group.add(puffs);
  const dummy = new THREE.Object3D();
  const dust: Dust[] = [];
  const tint = new THREE.Color();
  const puffAt = (x: number, z: number, color: string, n: number, up = 1.6): void => {
    tint.set(color);
    for (let i = 0; i < n && dust.length < MAX; i++) {
      const a = Math.random() * Math.PI * 2;
      dust.push({
        x, y: 0.15, z,
        vx: Math.cos(a) * (0.6 + Math.random() * 1.4),
        vy: up + Math.random() * 1.6,
        vz: Math.sin(a) * (0.6 + Math.random() * 1.4),
        life: 0, max: 0.5 + Math.random() * 0.4,
        r: tint.r, g: tint.g, b: tint.b,
      });
    }
  };

  // No status pill: the round bar carries the score and timer.
  let last: GameView | null = null;
  let lastCount = -1;
  let dead = false;
  const haloed = new Set<string>();

  const teamOf = (v: GameView, id: string): string =>
    ((v.sides as Record<string, string> | undefined)?.[id] === 'B' ? teamBCol : teamACol);
  const at = (id: string): { x: number; y: number; z: number } => {
    const p = ctx.posOf(id);
    return p ? { x: p.x, y: p.y + 1.9, z: p.z } : { x: 0, y: 2, z: 0 };
  };
  const syncHalos = (v: GameView): void => {
    const seen = new Set<string>();
    for (const id of v.players) {
      seen.add(id);
      ctx.rigOf(id)?.setHalo(teamOf(v, id));
      haloed.add(id);
    }
    for (const id of haloed) {
      if (!seen.has(id)) {
        ctx.rigOf(id)?.setHalo(null);
        haloed.delete(id);
      }
    }
  };
  const capsOf = (v: GameView): { A: number; B: number } => {
    const d = (v.data ?? {}) as { caps?: { A?: number; B?: number } };
    if (d.caps) return { A: d.caps.A ?? 0, B: d.caps.B ?? 0 };
    const s = (v.score ?? {}) as Record<string, number>;
    return { A: s.A ?? 0, B: s.B ?? 0 };
  };

  const waveCloth = (c: Cloth, t: number, phase: number): void => {
    const pos = c.geo.attributes.position as THREE.BufferAttribute;
    const arr = pos.array as Float32Array;
    for (let i = 0; i < arr.length; i += 3) {
      const x = c.base[i] as number;
      arr[i + 2] = Math.sin(x * 3.2 - t * 7 + phase) * 0.12 * (x + 1.0);
    }
    pos.needsUpdate = true;
    c.geo.computeVertexNormals();
  };

  return {
    update(v: GameView, t: number, dt: number): void {
      if (dead) return;
      last = v;
      syncHalos(v);
      if (v.phase === 'countdown') {
        const n = Math.ceil(v.left);
        if (n !== lastCount && n > 0 && n <= 5) {
          lastCount = n;
          ctx.play('count');
          ctx.word(String(n), { x: 0, y: 2.4, z: 0 }, '#23395d');
        }
      } else {
        lastCount = -1;
      }
      // Cloth follows carriers, else flies at home poles.
      const d = (v.data ?? {}) as {
        flagA?: { x: number; z: number; carrier: string | null };
        flagB?: { x: number; z: number; carrier: string | null };
      };
      [d.flagA, d.flagB].forEach((f, k) => {
        const c = cloths[k];
        if (!c) return;
        if (f?.carrier) {
          const p = ctx.posOf(f.carrier);
          c.mesh.position.set(p ? p.x + 0.9 : f.x, p ? p.y + 1.9 : 1.8, p ? p.z : f.z);
        } else {
          c.mesh.position.set((f?.x ?? c.home.x) + 1.0, 2.35, f?.z ?? c.home.z);
        }
        waveCloth(c, t, k * 2.1);
      });
      // Freshness rings track empowered players.
      const fresh = ((v.data ?? {}) as { fresh?: Record<string, boolean> }).fresh ?? {};
      const seenFresh = new Set<string>();
      for (const id of Object.keys(fresh)) {
        if (!fresh[id]) continue;
        seenFresh.add(id);
        let ring = freshRings.get(id);
        if (!ring) {
          ring = new THREE.Mesh(freshGeo, freshMat);
          ring.rotation.x = -Math.PI / 2;
          group.add(ring);
          freshRings.set(id, ring);
        }
        const p = ctx.posOf(id);
        ring.visible = !!p;
        if (p) {
          ring.position.set(p.x, 0.06, p.z);
          const s = 1 + Math.sin(t * 5) * 0.08;
          ring.scale.setScalar(s);
        }
      }
      for (const [id, ring] of freshRings) {
        if (!seenFresh.has(id)) {
          group.remove(ring);
          freshRings.delete(id);
        }
      }
      // Dust physics.
      for (let i = dust.length - 1; i >= 0; i--) {
        const p = dust[i] as Dust;
        p.life += dt;
        if (p.life >= p.max) {
          dust.splice(i, 1);
          continue;
        }
        p.vy -= 4 * dt;
        p.x += p.vx * dt;
        p.y = Math.max(0.06, p.y + p.vy * dt);
        p.z += p.vz * dt;
      }
      for (let i = 0; i < MAX; i++) {
        const p = dust[i];
        if (p) {
          const k = 1 - p.life / p.max;
          dummy.position.set(p.x, p.y, p.z);
          dummy.scale.setScalar(0.5 + (1 - k) * 1.6);
          dummy.updateMatrix();
          puffs.setMatrixAt(i, dummy.matrix);
          tint.setRGB(p.r, p.g, p.b);
          puffs.setColorAt(i, tint);
        } else {
          dummy.position.set(0, -10, 0);
          dummy.scale.setScalar(0.001);
          dummy.updateMatrix();
          puffs.setMatrixAt(i, dummy.matrix);
        }
      }
      puffs.instanceMatrix.needsUpdate = true;
      if (puffs.instanceColor) puffs.instanceColor.needsUpdate = true;
    },

    event(ev): void {
      if (dead || !last) return;
      const me = ctx.myId();
      if (ev.e === 'tag' && ev.id) {
        const p = at(ev.id);
        puffAt(p.x, p.z, '#ffffff', 10);
        ctx.word(tagWord, p, ev.id === me ? '#c8443a' : undefined);
        ctx.play('tag');
        if (ev.id === me) ctx.shake(0.35);
      } else if (ev.e === 'free' && ev.id) {
        const p = at(ev.id);
        puffAt(p.x, p.z, '#fbf4e4', 8);
        ctx.word(freeWord, p, '#3d7a57');
        ctx.play('free');
      } else if (ev.e === 'fx') {
        const fx = ev as { name?: string; id?: string; n?: number; text?: string };
        if (fx.name === 'take' && fx.id) {
          ctx.word(takeWord, at(fx.id), teamOf(last, fx.id));
          ctx.play('click');
        } else if (fx.name === 'capture' && fx.id) {
          const p = at(fx.id);
          puffAt(p.x, p.z, teamOf(last, fx.id), 14, 2.4);
          ctx.word(`${captureWord}`, p, teamOf(last, fx.id));
          ctx.play('win');
          ctx.shake(0.25);
        } else if (fx.name === 'release' && fx.id) {
          ctx.word(freeWord, at(fx.id), '#3d7a57');
          ctx.play('free');
        }
      } else if (ev.e === 'start') {
        ctx.play('start');
      } else if (ev.e === 'over') {
        const won = me && last.winners.includes(me);
        ctx.play(won ? 'win' : 'over');
      }
    },

    hint(v: GameView): string {
      const me = ctx.myId();
      if (!me || !v.players.includes(me)) return 'Watching, press Play to join next round!';
      if (v.phase === 'countdown') return 'Get ready…';
      if (v.phase === 'over') return v.winners.includes(me) ? 'You win! Well played.' : 'Round over, again?';
      const d = (v.data ?? {}) as { mode?: string; flagA?: { carrier: string | null }; flagB?: { carrier: string | null } };
      const out = (v.out as string[]).includes(me);
      if (out) return 'Caught! A teammate touch or time sets you free.';
      if (d.mode === 'base') return 'Touch the enemy post! Fresh off your post beats stale.';
      if (d.flagA?.carrier === me || d.flagB?.carrier === me) return 'You have the flag, run it home!';
      return 'Sneak in, grab the enemy flag, run it home!';
    },

    scoreLine(v: GameView): string {
      const caps = capsOf(v);
      return `A ${caps.A} · B ${caps.B}`;
    },

    dispose(): void {
      dead = true;
      for (const id of haloed) ctx.rigOf(id)?.setHalo(null);
      haloed.clear();
      for (const [, ring] of freshRings) group.remove(ring);
      freshRings.clear();
      ctx.scene.remove(group);
      for (const x of disposables) x.dispose();
    },
  };
};
