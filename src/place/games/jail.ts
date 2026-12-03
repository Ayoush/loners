// Client art for the jail engine: Kazaki-razboyniki. The Cossack camp with a
// little canopy, team halos, dust on tags and frees, and the robbers' shared
// secret word, popped for robbers only.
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
  const teamACol = strOpt(opts.teamA, '#c8443a');
  const teamBCol = strOpt(opts.teamB, '#23395d');
  const tagWord = strOpt(opts.tagWord, 'Pakda!');
  const freeWord = strOpt(opts.freeWord, 'Chhoot!');

  // The camp: chalk ring, wooden posts, a little striped canopy.
  const camp = new THREE.Group();
  camp.position.set(0, 0, -13);
  group.add(camp);
  const ring = new THREE.Mesh(track(new THREE.RingGeometry(3.0, 3.35, 48)), mat('#fbf4e4', 0.9));
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.05;
  camp.add(ring);
  const woodMat = mat('#7a4a2b', 0.7);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const px = Math.cos(a) * 3.2, pz = Math.sin(a) * 3.2;
    const post = new THREE.Mesh(track(new THREE.CylinderGeometry(0.08, 0.1, 1.8, 8)), woodMat);
    post.position.set(px, 0.9, pz);
    camp.add(post);
    const cap = new THREE.Mesh(track(new THREE.SphereGeometry(0.13, 10, 8)), mat('#f2a33a', 0.5));
    cap.position.set(px, 1.85, pz);
    camp.add(cap);
  }
  const canopyMat = track(new THREE.MeshStandardMaterial({
    color: '#c8443a', roughness: 0.7, metalness: 0, side: THREE.DoubleSide,
  }));
  const canopy = new THREE.Mesh(track(new THREE.ConeGeometry(2.2, 1.1, 8, 1, true)), canopyMat);
  canopy.position.y = 2.4;
  camp.add(canopy);
  for (const px of [-1.4, 1.4]) {
    const pole = new THREE.Mesh(track(new THREE.CylinderGeometry(0.05, 0.06, 2.4, 8)), woodMat);
    pole.position.set(px, 1.2, 1.4);
    camp.add(pole);
  }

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

  const sidesOf = (v: GameView): Record<string, string> => (v.sides ?? {}) as Record<string, string>;
  const isRobber = (v: GameView, id: string | null): boolean =>
    !!id && sidesOf(v)[id] === 'B';
  const at = (id: string): { x: number; y: number; z: number } => {
    const p = ctx.posOf(id);
    return p ? { x: p.x, y: p.y + 1.9, z: p.z } : { x: 0, y: 2, z: 0 };
  };
  const syncHalos = (v: GameView): void => {
    const seen = new Set<string>();
    for (const id of v.players) {
      seen.add(id);
      ctx.rigOf(id)?.setHalo(sidesOf(v)[id] === 'B' ? teamBCol : teamACol);
      haloed.add(id);
    }
    for (const id of haloed) {
      if (!seen.has(id)) {
        ctx.rigOf(id)?.setHalo(null);
        haloed.delete(id);
      }
    }
  };
  const wordOf = (v: GameView): string => {
    const d = (v.data ?? {}) as { word?: string };
    return typeof d.word === 'string' ? d.word : '';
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
          ctx.word(String(n), { x: 0, y: 2.4, z: -6 }, '#23395d');
        }
      } else {
        lastCount = -1;
      }
      // Canopy sway.
      canopy.rotation.y = Math.sin(t * 0.7) * 0.08;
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
        puffAt(p.x, p.z, '#fbf4e4', 10, 2.2);
        ctx.word(freeWord, p, '#3d7a57');
        ctx.play('free');
        if (ev.id === me) ctx.shake(0.15);
      } else if (ev.e === 'fx') {
        const fx = ev as { name?: string; text?: string };
        if (fx.name === 'word' && isRobber(last, me)) {
          const w = fx.text ?? wordOf(last);
          if (w) {
            const p = me ? at(me) : { x: 0, y: 2.2, z: -6 };
            ctx.word(`Shh… “${w}”`, p, '#23395d');
            ctx.play('chat');
          }
        }
      } else if (ev.e === 'start') {
        ctx.play('start');
        const w = wordOf(last);
        if (w && isRobber(last, me) && me) ctx.word(`Shh… “${w}”`, at(me), '#23395d');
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
      if (!isRobber(v, me)) {
        const free = v.players.filter((id) => !(v.out as string[]).includes(id) && isRobber(v, id));
        return free.length > 0 ? 'Catch the robbers, touch them!' : 'Round them all up!';
      }
      if ((v.out as string[]).includes(me)) return 'Caught! A free friend touching the camp sets you free.';
      return 'Stay free! Touch the camp to free your caught friends.';
    },

    scoreLine(v: GameView): string {
      const held = (v.out as string[]).length;
      return `Free ${v.players.length - held} · Caught ${held}`;
    },

    dispose(): void {
      dead = true;
      for (const id of haloed) ctx.rigOf(id)?.setHalo(null);
      haloed.clear();
      ctx.scene.remove(group);
      for (const d of disposables) d.dispose();
    },
  };
};
