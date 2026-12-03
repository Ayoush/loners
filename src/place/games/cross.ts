// Client art for the cross engine: Gobak Sodor / Dariabandha line court and the
// Sharks shores variant. Chalk court, clay pennants, team halos, chalk dust.
import * as THREE from 'three';
import type { GameView } from '../../shared/protocol';
import type { ArtCtx, GameArt, MakeArt } from './types';

const TEAM_A = '#c8443a';
const TEAM_B = '#23395d';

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
  const sharks = opts.roamers === true;
  const chalkCol = strOpt(opts.chalk, '#fbf4e4');
  const courtCol = strOpt(opts.court, '#cf9a62');
  const tagWord = strOpt(opts.tagWord, sharks ? 'Got you!' : 'Pakda!');
  const scoreWord = strOpt(opts.scoreWord, sharks ? 'Across!' : 'Vapsi!');
  const callWord = strOpt(opts.callWord, 'Minnows, cross!');
  const teamACol = strOpt(opts.teamA, TEAM_A);
  const teamBCol = strOpt(opts.teamB, TEAM_B);

  // Clay court slab.
  const slab = new THREE.Mesh(track(new THREE.PlaneGeometry(15.4, 25.4)), mat(courtCol, 0.85));
  slab.rotation.x = -Math.PI / 2;
  slab.position.y = 0.02;
  slab.receiveShadow = true;
  group.add(slab);

  // Chalk lines.
  const chalkMat = mat(chalkCol, 0.9);
  const strip = (w: number, l: number, x: number, z: number): void => {
    const m = new THREE.Mesh(track(new THREE.PlaneGeometry(w, l)), chalkMat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, 0.045, z);
    group.add(m);
  };
  strip(14.4, 0.22, 0, -12);
  strip(14.4, 0.22, 0, 12);
  strip(0.22, 24.2, -7, 0);
  strip(0.22, 24.2, 7, 0);
  strip(14, 0.16, 0, 0);
  if (!sharks) {
    for (const lz of [-9, -3, 3, 9]) strip(13.6, 0.14, 0, lz);
  } else {
    strip(13.6, 0.2, 0, -9);
    strip(13.6, 0.2, 0, 9);
  }
  // Toy lagoon for the sharks variant: soft matte water with foam lines
  // that drift, plus little wooden safe piers at both shores.
  const foam: THREE.Mesh[] = [];
  const water: THREE.Mesh[] = [];
  if (sharks) {
    const waterMat = track(new THREE.MeshStandardMaterial({
      color: '#5aa3bd', roughness: 0.8, metalness: 0, transparent: true, opacity: 0.9,
    }));
    const foamMat = track(new THREE.MeshBasicMaterial({ color: 0xfbf4e4, transparent: true, opacity: 0.85 }));
    for (const s of [-1, 1]) {
      const w = new THREE.Mesh(track(new THREE.PlaneGeometry(14.6, 3.4)), waterMat);
      w.rotation.x = -Math.PI / 2;
      w.position.set(0, 0.035, s * 10.8);
      group.add(w);
      water.push(w);
      for (const fz of [s * 9.4, s * 10.8, s * 12.2]) {
        const f = new THREE.Mesh(track(new THREE.PlaneGeometry(13.8, 0.14)), foamMat);
        f.rotation.x = -Math.PI / 2;
        f.position.set(0, 0.05, fz);
        group.add(f);
        foam.push(f);
      }
    }
    const pierWood = mat('#7a4a2b', 0.7);
    const pierTop = mat('#a5713f', 0.8);
    for (const s of [-1, 1]) {
      for (const px of [-4.5, 0, 4.5]) {
        const deck = new THREE.Mesh(track(new THREE.CylinderGeometry(0.9, 0.9, 0.14, 14)), pierTop);
        deck.position.set(px, 0.32, s * 12.6);
        group.add(deck);
        for (const [ox, oz] of [[-0.6, 0], [0.6, 0], [0, 0.5], [0, -0.5]] as const) {
          const leg = new THREE.Mesh(track(new THREE.CylinderGeometry(0.07, 0.07, 0.32, 8)), pierWood);
          leg.position.set(px + ox, 0.16, s * 12.6 + oz);
          group.add(leg);
        }
      }
    }
  }

  // Corner pennants: little clay posts with triangle flags.
  const poleMat = mat('#7a4a2b', 0.7);
  const penMatA = mat(teamACol, 0.6);
  const penMatB = mat(teamBCol, 0.6);
  [[-7, -12, penMatA], [7, -12, penMatB], [-7, 12, penMatB], [7, 12, penMatA]].forEach(([x, z, pm]) => {
    const pole = new THREE.Mesh(track(new THREE.CylinderGeometry(0.05, 0.07, 1.5, 8)), poleMat);
    pole.position.set(x as number, 0.75, z as number);
    group.add(pole);
    const shape = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(0.55, 0.16), new THREE.Vector2(0, 0.34)]);
    const pen = new THREE.Mesh(track(new THREE.ShapeGeometry(shape)), pm as THREE.Material);
    pen.position.set((x as number) + 0.05, 1.05, z as number);
    pen.rotation.y = Math.PI / 2;
    group.add(pen);
  });

  // A tiny fin rides on every shark's head.
  const FIN_N = 16;
  const finGeo = track(new THREE.ConeGeometry(0.16, 0.42, 6));
  const finMat = mat('#3a4a5a', 0.6);
  const fins: THREE.Mesh[] = [];
  for (let i = 0; i < FIN_N; i++) {
    const f = new THREE.Mesh(finGeo, finMat);
    f.visible = false;
    group.add(f);
    fins.push(f);
  }

  // Chalk dust pool (one instanced mesh, capped).
  const MAX = 160;
  const puffGeo = track(new THREE.SphereGeometry(0.11, 6, 5));
  const puffMat = track(new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.5, depthWrite: false }));
  const puffs = new THREE.InstancedMesh(puffGeo, puffMat, MAX);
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
  const prevPos = new Map<string, { x: number; z: number }>();

  const teamOf = (v: GameView, id: string): string => {
    const s = (v.sides as Record<string, string> | undefined)?.[id];
    return s === 'B' ? teamBCol : teamACol;
  };
  const at = (id: string): { x: number; y: number; z: number } => {
    const p = ctx.posOf(id);
    return p ? { x: p.x, y: p.y + 1.9, z: p.z } : { x: 0, y: 2, z: 0 };
  };
  const pop = (text: string, id: string | null, color?: string): void => {
    ctx.word(text, id ? at(id) : { x: 0, y: 2.4, z: 0 }, color);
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

  const scoreLine = (v: GameView): string => {
    const sc = (v.score ?? {}) as Record<string, number>;
    let best: string | null = null;
    let bestN = -Infinity;
    for (const id of v.players) {
      const n = sc[id] ?? 0;
      if (n > bestN) { bestN = n; best = id; }
    }
    const me = ctx.myId();
    const mine = me ? (sc[me] ?? 0) : 0;
    if (!best || bestN <= 0) return ctx.def.localName ?? ctx.def.name;
    const label = best === me ? 'You' : ctx.nameOf(best);
    return me && me !== best ? `${label} ${bestN} · You ${mine}` : `${label} ${bestN}`;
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
          pop(String(n), null, '#23395d');
        }
      } else {
        lastCount = -1;
      }
      // Chalk puffs where attackers cross a guard line.
      if (v.phase === 'play') {
        const data = (v.data ?? {}) as { variant?: string; dir?: Record<string, number> };
        for (const id of v.players) {
          const p = ctx.posOf(id);
          if (!p) continue;
          const prev = prevPos.get(id);
          prevPos.set(id, { x: p.x, z: p.z });
          if (!prev) continue;
          const lines = data.variant === 'sharks' ? [-9, 9, -11.5, 11.5] : [-9, -3, 0, 3, 9];
          for (const lz of lines) {
            if ((prev.z - lz) * (p.z - lz) < 0) {
              puffAt(p.x, lz, '#ffffff', 3, 0.8);
              break;
            }
          }
        }
      }
      // Dust physics.
      for (let i = dust.length - 1; i >= 0; i--) {
        const d = dust[i] as Dust;
        d.life += dt;
        if (d.life >= d.max) {
          dust.splice(i, 1);
          continue;
        }
        d.vy -= 4 * dt;
        d.x += d.vx * dt;
        d.y = Math.max(0.06, d.y + d.vy * dt);
        d.z += d.vz * dt;
      }
      for (let i = 0; i < MAX; i++) {
        const d = dust[i];
        if (d) {
          const k = 1 - d.life / d.max;
          dummy.position.set(d.x, d.y, d.z);
          dummy.scale.setScalar(0.5 + (1 - k) * 1.6);
          dummy.updateMatrix();
          puffs.setMatrixAt(i, dummy.matrix);
          tint.setRGB(d.r * k + 0.2 * (1 - k), d.g * k + 0.2 * (1 - k), d.b * k + 0.2 * (1 - k));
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
      // Toy water: foam lines drift and the surface gently breathes.
      foam.forEach((f, i) => {
        f.position.x = Math.sin(t * 0.9 + i * 1.7) * 0.5;
        (f.material as THREE.MeshBasicMaterial).opacity = 0.65 + Math.sin(t * 1.4 + i) * 0.2;
      });
      water.forEach((w, i) => {
        (w.material as THREE.MeshStandardMaterial).opacity = 0.85 + Math.sin(t * 1.1 + i * 2.1) * 0.05;
      });
      // Fins follow the sharks.
      const data = (last.data ?? {}) as { variant?: string; sharks?: string[] };
      const sharkIds = (data.variant ?? (sharks ? 'sharks' : 'lines')) === 'sharks'
        ? (data.sharks ?? (last.it as string[]))
        : [];
      fins.forEach((f, i) => {
        const id = sharkIds[i];
        const p = id ? ctx.posOf(id) : null;
        if (!p) { f.visible = false; return; }
        f.visible = true;
        const rig = ctx.rigOf(id as string);
        const top = p.y + (rig?.headHeight ?? 1.5) + 0.35;
        f.position.set(p.x, top + Math.sin(t * 3 + i) * 0.04, p.z);
        f.rotation.y = Math.sin(t * 2 + i) * 0.3;
      });
    },

    event(ev): void {
      if (dead || !last) return;
      const me = ctx.myId();
      if (ev.e === 'tag' && ev.id) {
        puffAt(at(ev.id).x, at(ev.id).z, '#ffffff', 10);
        pop(tagWord, ev.id, ev.id === me ? '#c8443a' : undefined);
        ctx.play('tag');
        if (ev.id === me) ctx.shake(0.35);
      } else if (ev.e === 'fx') {
        const name = (ev as { name?: string }).name;
        if (name === 'score' && ev.id) {
          puffAt(at(ev.id).x, at(ev.id).z, '#f2a33a', 8);
          pop(`${scoreWord}`, ev.id, '#3d7a57');
          ctx.play('place');
          if (ev.id === me) ctx.shake(0.2);
        } else if (name === 'call') {
          pop((ev as { text?: string }).text ?? callWord, null, '#23395d');
          ctx.play('count');
        } else if (name === 'turn' && ev.id) {
          puffAt(at(ev.id).x, at(ev.id).z, '#ffffff', 4, 1);
          ctx.play('whoosh');
        } else if (name === 'half') {
          pop((ev as { text?: string }).text ?? 'Swap sides!', null, '#23395d');
          ctx.play('whoosh');
          ctx.shake(0.15);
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
      if (v.phase === 'over') {
        return v.winners.includes(me) ? 'You win! Well played.' : 'Round over, again?';
      }
      const data = (v.data ?? {}) as { variant?: string; sharks?: string[] };
      if ((data.variant ?? (sharks ? 'sharks' : 'lines')) === 'sharks') {
        const isShark = (data.sharks ?? (v.it as string[])).includes(me);
        return isShark ? 'Tag the minnows!' : 'Cross when called, reach the far shore!';
      }
      if ((v.out as string[]).includes(me)) return 'Out this half, cheer your side on!';
      const guards = (v.it as string[]).includes(me);
      return guards ? 'Hold your line, touch runners who cross!' : 'Run to the far end and back!';
    },

    scoreLine(v: GameView): string {
      return scoreLine(v);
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
