// Hawk client art: clay beads tracing the chick chain, the hen's 1.4 m
// wingspan arc, role halos, dust and pop words on every tag.
import * as THREE from 'three';
import type { GameEvent, GameView } from '../../shared/protocol';
import type { GameArt, MakeArt } from './types';

type Data = { hawk: string; hen: string; chain: string[]; round: number; maxRounds: number };

function clay(color: string, rough = 0.65): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0 });
}

export const make: MakeArt = (ctx): GameArt => {
  const g = new THREE.Group();
  ctx.scene.add(g);
  const disposables: { dispose(): void }[] = [];
  const track = <T extends { dispose(): void }>(t: T): T => (disposables.push(t), t);
  const dummy = new THREE.Object3D();

  // Chalk centre ring + hen's block arc (1.4 m, re-aimed every frame).
  const ring = new THREE.Mesh(
    track(new THREE.RingGeometry(3.6, 3.85, 48)),
    track(new THREE.MeshBasicMaterial({ color: 0xfbf4e4, transparent: true, opacity: 0.4, side: THREE.DoubleSide })),
  );
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.02; g.add(ring);
  const arc = new THREE.Mesh(
    track(new THREE.RingGeometry(1.15, 1.4, 24, 1, -Math.PI / 3, (Math.PI * 2) / 3)),
    track(new THREE.MeshBasicMaterial({ color: 0x4d9a68, transparent: true, opacity: 0.8, side: THREE.DoubleSide })),
  );
  arc.rotation.x = -Math.PI / 2; arc.position.y = 0.04; g.add(arc);

  // Chain beads (one instanced set, sized for the biggest room).
  const BEADS = 24;
  const beads = new THREE.InstancedMesh(
    track(new THREE.SphereGeometry(0.16, 10, 8)),
    track(new THREE.MeshStandardMaterial({ color: 0xf2a33a, roughness: 0.55, metalness: 0 })),
    BEADS,
  );
  beads.count = 0; beads.frustumCulled = false; g.add(beads);

  // Dust.
  const P = 140;
  const puffs = new THREE.InstancedMesh(track(new THREE.SphereGeometry(0.1, 6, 6)), track(new THREE.MeshBasicMaterial({ color: 0xd9c9a8, transparent: true, opacity: 0.8 })), P);
  puffs.count = 0; puffs.frustumCulled = false; g.add(puffs);
  const vel: THREE.Vector3[] = [];
  const life: number[] = [];
  function burst(x: number, y: number, z: number, n = 14, spread = 2.6): void {
    for (let i = 0; i < n; i++) {
      const k = puffs.count % P;
      dummy.position.set(x, y, z); dummy.scale.setScalar(0.7 + Math.random() * 0.8); dummy.updateMatrix();
      puffs.setMatrixAt(k, dummy.matrix);
      vel[k] = new THREE.Vector3((Math.random() - 0.5) * spread, 1 + Math.random() * 2.2, (Math.random() - 0.5) * spread);
      life[k] = 0.7;
      puffs.count = Math.min(P, puffs.count + 1);
    }
    dummy.scale.setScalar(1);
    puffs.instanceMatrix.needsUpdate = true;
  }

  const haloed = new Map<string, string>();
  function setHalo(id: string, color: string | null): void {
    if (haloed.get(id) === (color ?? '')) return;
    if (color) haloed.set(id, color);
    else haloed.delete(id);
    try { ctx.rigOf(id)?.setHalo(color); } catch { /* rigs come and go */ }
  }
  function clearHalos(): void {
    for (const id of [...haloed.keys()]) setHalo(id, null);
  }

  let lastWinners = '';
  let dead = false;
  const dataOf = (v: GameView): Data => v.data as Data;

  return {
    update(v: GameView, _t: number, dt: number): void {
      if (dead) return;
      const d = dataOf(v);
      const hp = ctx.posOf(d.hawk);
      const hen = ctx.posOf(d.hen);
      // Halos follow the roles.
      for (const [id, want] of [[d.hawk, '#c8443a'], [d.hen, '#3d7a57'], ...d.chain.map((c) => [c, '#f2a33a'] as [string, string])]) {
        setHalo(id, want);
      }
      for (const id of [...haloed.keys()]) {
        if (id !== d.hawk && id !== d.hen && !d.chain.includes(id)) setHalo(id, null);
      }
      // Beads ride the midpoints of the rope so they show between bodies.
      const pts: { x: number; z: number }[] = [];
      const line: { x: number; z: number }[] = [];
      if (hen) line.push({ x: hen.x, z: hen.z });
      for (const id of d.chain) {
        const p = ctx.posOf(id);
        if (p) line.push({ x: p.x, z: p.z });
      }
      for (let i = 0; i + 1 < line.length; i++) {
        pts.push({ x: ((line[i] as { x: number }).x + (line[i + 1] as { x: number }).x) / 2, z: ((line[i] as { z: number }).z + (line[i + 1] as { z: number }).z) / 2 });
      }
      beads.count = Math.min(BEADS, pts.length);
      pts.slice(0, BEADS).forEach((p, i) => {
        dummy.position.set(p.x, 0.5 + Math.sin(_t * 3 + i) * 0.05, p.z);
        dummy.scale.setScalar(1); dummy.updateMatrix();
        beads.setMatrixAt(i, dummy.matrix);
      });
      beads.instanceMatrix.needsUpdate = true;
      // The block arc sits on the hen, open toward the hawk.
      if (hen && hp) {
        arc.visible = true;
        arc.position.set(hen.x, 0.05, hen.z);
        arc.rotation.z = Math.atan2(-(hp.z - hen.z), hp.x - hen.x);
      } else arc.visible = false;
      // Dust drifts.
      for (let i = 0; i < puffs.count; i++) {
        if ((life[i] ?? 0) <= 0) continue;
        life[i] = (life[i] ?? 0) - dt;
        puffs.getMatrixAt(i, dummy.matrix);
        dummy.matrix.decompose(dummy.position, dummy.quaternion, dummy.scale);
        dummy.position.addScaledVector(vel[i] as THREE.Vector3, dt);
        (vel[i] as THREE.Vector3).y -= 4 * dt;
        dummy.scale.setScalar(Math.max(0.01, dummy.scale.x - dt * 1.2));
        dummy.updateMatrix();
        puffs.setMatrixAt(i, dummy.matrix);
      }
      puffs.instanceMatrix.needsUpdate = true;
      const key = (v.winners ?? []).join(',');
      if (v.phase === 'over' && key !== lastWinners) {
        lastWinners = key;
        const mine = !!ctx.myId() && (v.winners ?? []).includes(ctx.myId() as string);
        ctx.play(mine ? 'win' : 'lose');
        ctx.shake(0.25);
      }
    },
    event(ev: GameEvent): void {
      if (dead) return;
      if (ev.e === 'start') { lastWinners = ''; clearHalos(); ctx.play('start'); }
      else if (ev.e === 'tag') {
        const p = ev.id ? ctx.posOf(ev.id) : null;
        if (p) {
          burst(p.x, 0.7, p.z, 20, 3.2);
          ctx.word(`Pakda! ${ctx.nameOf(ev.id as string)}`, { x: p.x, y: 2, z: p.z }, '#c8443a');
        }
        ctx.play('tag'); ctx.shake(0.4);
      } else if (ev.e === 'over') ctx.play('win');
    },
    hint(v: GameView): string {
      const d = dataOf(v);
      const me = ctx.myId();
      if (v.phase === 'over') {
        const w = (v.winners ?? [])[0];
        return w ? `${ctx.nameOf(w)} caught the most chicks.` : 'The eagle goes hungry.';
      }
      if (!me || !(v.players ?? []).includes(me)) return 'You are watching. The eagle circles.';
      if (me === d.hawk) return 'You are the eagle. Tag the last chick.';
      if (me === d.hen) return 'You are the hen. Keep between the eagle and your chicks.';
      return 'You are a chick. Stay tucked behind the one in front.';
    },
    scoreLine(v: GameView): string {
      const d = dataOf(v);
      const s = (v.score ?? {}) as Record<string, number>;
      const top = Object.entries(s).sort((a, b) => b[1] - a[1])[0];
      return `Round ${Math.min(d.round + 1, d.maxRounds)}/${d.maxRounds}` + (top ? ` · ${ctx.nameOf(top[0])} ${top[1]}` : '');
    },
    dispose(): void {
      dead = true;
      clearHalos();
      ctx.scene.remove(g);
      for (const d of disposables) d.dispose();
    },
  };
};
