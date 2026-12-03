// Statues client art: a big carved caller at the far edge who chants with
// its back turned and spins round with a creak, chalk start line, clay dust,
// and a growing chant banner. No input beyond moving (owned by the runtime).
import * as THREE from 'three';
import type { GameEvent, GameView } from '../../shared/protocol';
import type { GameArt, MakeArt } from './types';

type Data = {
  mode: 'chant' | 'watch' | 'chase'; facing: boolean; syll: number; totalSyll: number;
  phrase: string; back: string[]; done: string[]; caller: [number, number]; startZ: number;
  wolf?: { x: number; z: number }; wolfName?: string | null; chased?: string[];
};

const INK = '#17212b';
const PAPER = '#fbf4e4';

function clay(color: string, rough = 0.7): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0 });
}

function words(def: { id: string; opts: Record<string, unknown> }): { chant: string; freeze: string; back: string; touch: string } {
  const call = typeof def.opts['call'] === 'string' && def.opts['call'] ? def.opts['call'] as string : 'Red light, green light!';
  const local = typeof def.opts['local'] === 'string' && def.opts['local'] ? def.opts['local'] as string : call;
  if (def.id === 'mutouren') return { chant: local, freeze: '定！', back: '回去！', touch: '抓到！' };
  if (def.id === 'batatinha') return { chant: local, freeze: 'Congelou!', back: 'Volta!', touch: 'Pegou!' };
  if (def.id === 'mrwolf') return { chant: call, freeze: 'Dinner time!', back: 'Back to the start!', touch: 'Got you!' };
  if (def.id === 'soleil') return { chant: local, freeze: 'Soleil!', back: 'Retour!', touch: 'Touché!' };
  if (def.id === 'dagmaluach') return { chant: call, freeze: 'Freeze!', back: 'Back!', touch: 'Caught!' };
  return { chant: call, freeze: 'Freeze!', back: 'Back!', touch: 'Touched!' };
}

export const make: MakeArt = (ctx): GameArt => {
  const g = new THREE.Group();
  ctx.scene.add(g);
  const disposables: { dispose(): void }[] = [];
  const track = <T extends { dispose(): void }>(t: T): T => (disposables.push(t), t);
  const W = words({ id: ctx.def.id, opts: ctx.def.opts as Record<string, unknown> });
  const dummy = new THREE.Object3D();

  // The caller: dark lacquered wood, big head, red/green lantern pair.
  const callerG = new THREE.Group();
  const bodyMat = clay(ctx.def.id === 'batatinha' ? '#a5713f' : '#5a3d2b', 0.6);
  const body = new THREE.Mesh(track(new THREE.CylinderGeometry(0.55, 0.9, 2.6, 14)), bodyMat);
  body.position.y = 1.3; body.castShadow = true; callerG.add(body);
  const headG = new THREE.Group();
  const head = new THREE.Mesh(track(new THREE.SphereGeometry(0.62, 18, 14)), clay('#7a4f30', 0.55));
  head.castShadow = true; headG.add(head);
  const eyeMat = track(new THREE.MeshBasicMaterial({ color: 0x2b1d12 }));
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(track(new THREE.SphereGeometry(0.09, 8, 8)), eyeMat);
    eye.position.set(s * 0.22, 0.08, 0.55); headG.add(eye);
  }
  headG.position.y = 3.0; callerG.add(headG);
  const greenMat = track(new THREE.MeshBasicMaterial({ color: 0x3d7a57 }));
  const redMat = track(new THREE.MeshBasicMaterial({ color: 0xc8443a }));
  const lampG = new THREE.Mesh(track(new THREE.SphereGeometry(0.22, 10, 10)), greenMat);
  lampG.position.set(1.3, 1.7, 0); callerG.add(lampG);
  const post = new THREE.Mesh(track(new THREE.CylinderGeometry(0.05, 0.07, 1.5, 8)), clay('#5a3d2b'));
  post.position.set(1.3, 0.85, 0); callerG.add(post);
  // Spread arms, mid-chant.
  for (const s of [-1, 1]) {
    const arm = new THREE.Mesh(track(new THREE.CylinderGeometry(0.14, 0.17, 1.5, 10)), bodyMat);
    arm.position.set(s * 0.95, 1.7, 0);
    arm.rotation.z = s * -1.25;
    callerG.add(arm);
  }
  const base = new THREE.Mesh(track(new THREE.CylinderGeometry(1.3, 1.5, 0.35, 18)), clay('#8a5a3b'));
  base.position.y = 0.17; callerG.add(base);
  callerG.position.set(0, 0, 16);
  g.add(callerG);

  // Chalk start line + finish flags.
  const line = new THREE.Mesh(
    track(new THREE.PlaneGeometry(22, 0.5)),
    track(new THREE.MeshBasicMaterial({ color: 0xfbf4e4, transparent: true, opacity: 0.8, side: THREE.DoubleSide })),
  );
  line.rotation.x = -Math.PI / 2; line.position.set(0, 0.03, -16); g.add(line);
  const flagMat = clay('#c8443a', 0.6);
  for (const s of [-1, 1]) {
    const pole = new THREE.Mesh(track(new THREE.CylinderGeometry(0.05, 0.05, 2.4, 8)), clay('#5a3d2b'));
    pole.position.set(s * 3, 1.2, 15); g.add(pole);
    const flag = new THREE.Mesh(track(new THREE.PlaneGeometry(0.9, 0.6)), track(flagMat.clone()));
    flag.position.set(s * 3 + 0.45, 2.0, 15); g.add(flag);
  }

  // Clay dust (one instanced set, capped).
  const P = 140;
  const puffs = new THREE.InstancedMesh(track(new THREE.SphereGeometry(0.1, 6, 6)), track(new THREE.MeshBasicMaterial({ color: 0xd9c9a8, transparent: true, opacity: 0.8 })), P);
  puffs.count = 0; puffs.frustumCulled = false; g.add(puffs);
  const vel: THREE.Vector3[] = [];
  const life: number[] = [];
  function burst(x: number, y: number, z: number, n = 12, spread = 2.4): void {
    for (let i = 0; i < n; i++) {
      const k = puffs.count % P;
      dummy.position.set(x, y, z); dummy.scale.setScalar(0.7 + Math.random() * 0.8); dummy.updateMatrix();
      puffs.setMatrixAt(k, dummy.matrix);
      vel[k] = new THREE.Vector3((Math.random() - 0.5) * spread, 1 + Math.random() * 2, (Math.random() - 0.5) * spread);
      life[k] = 0.7;
      puffs.count = Math.min(P, puffs.count + 1);
    }
    dummy.scale.setScalar(1);
    puffs.instanceMatrix.needsUpdate = true;
  }

  // No banner under the bar: the chant pops big in the world at the caller.
  let lastSyll = -1;
  let lastWinners = '';
  let lastChant = '';
  let facingShown = false;
  let dinnerShown = false;
  let dead = false;

  function dataOf(v: GameView): Data {
    return v.data as Data;
  }

  return {
    update(v: GameView, t: number, dt: number): void {
      if (dead) return;
      const d = dataOf(v);
      // The chant pops big in the world at the caller, never under the bar.
      const atCaller = { x: callerG.position.x, y: 4.6, z: callerG.position.z };
      if (d.mode === 'chase' && d.wolf) {
        callerG.position.set(d.wolf.x, 0, d.wolf.z);
        // One dinner pop per chase: without the dinnerShown guard this word
        // (and its whoosh) would fire every frame for the whole chase.
        if (!dinnerShown) {
          dinnerShown = true;
          facingShown = true;
          lastChant = '';
          ctx.word(W.freeze, { x: d.wolf.x, y: 4.6, z: d.wolf.z }, '#c8443a');
          ctx.play('whoosh');
          ctx.shake(0.3);
        }
      } else if (d.mode === 'chant' && dinnerShown) {
        dinnerShown = false;
        callerG.position.set(0, 0, 16);
      } else if (d.mode === 'watch') {
        dinnerShown = false;
      }
      if (!d.facing && d.mode !== 'chase') {
        facingShown = false;
        const wordsShown = d.phrase.split(/[\s,!?;]+/).filter((w) => w.length > 0);
        const k = Math.min(wordsShown.length, d.syll);
        const shown = wordsShown.slice(0, Math.max(1, k)).join(' ');
        if (shown !== lastChant) {
          lastChant = shown;
          ctx.word(shown, atCaller, INK);
        }
        if (d.syll !== lastSyll) { lastSyll = d.syll; ctx.play('count'); }
      } else if (d.mode !== 'chase' && !facingShown) {
        // The chase pops its own dinner word above; this is the watch turn.
        facingShown = true;
        lastChant = '';
        ctx.word(W.freeze, atCaller, '#c8443a');
        ctx.play('whoosh');
      }
      // Caller head: back turned while chanting, whips round on the turn.
      const targetYaw = d.facing ? Math.PI : 0;
      const wob = d.facing ? Math.sin(t * 30) * 0.05 : 0;
      headG.rotation.y += (targetYaw + wob - headG.rotation.y) * Math.min(1, dt * (d.facing ? 14 : 3));
      (lampG.material as THREE.MeshBasicMaterial).color.set(d.facing ? 0xc8443a : 0x3d7a57);
      // Dust drifts.
      for (let i = 0; i < puffs.count; i++) {
        if ((life[i] ?? 0) <= 0) continue;
        life[i] = (life[i] ?? 0) - dt;
        puffs.getMatrixAt(i, dummy.matrix);
        dummy.matrix.decompose(dummy.position, dummy.quaternion, dummy.scale);
        dummy.position.addScaledVector(vel[i] as THREE.Vector3, dt);
        (vel[i] as THREE.Vector3).y -= 4 * dt;
        const s = Math.max(0.01, dummy.scale.x - dt * 1.2);
        dummy.scale.setScalar(s); dummy.updateMatrix();
        puffs.setMatrixAt(i, dummy.matrix);
      }
      puffs.instanceMatrix.needsUpdate = true;
      // Finish ribbon + over moment.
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
      if (ev.e === 'start') { lastWinners = ''; dinnerShown = false; ctx.play('start'); }
      else if (ev.e === 'tag' && ev.id) {
        const p = ctx.posOf(ev.id);
        if (p) ctx.word(W.touch, { x: p.x, y: 2, z: p.z }, '#c8443a');
        ctx.play('tag');
        if (ev.id === ctx.myId()) ctx.shake(0.35);
      }
      else if (ev.e === 'fx' && ev.name === 'fake') ctx.play('click');
      else if (ev.e === 'fx' && ev.name === 'back' && ev.id) {
        const p = ctx.posOf(ev.id);
        if (p) { burst(p.x, 0.4, p.z, 10); ctx.word(W.back, { x: p.x, y: 1.6, z: p.z }, '#c8443a'); }
        if (ev.id === ctx.myId()) { ctx.play('lose'); ctx.shake(0.3); }
      } else if (ev.e === 'fx' && ev.name === 'finish' && ev.id) {
        const p = ctx.posOf(ev.id);
        if (p) { burst(p.x, 0.8, p.z, 18, 3); ctx.word(`${W.touch} ${ctx.nameOf(ev.id)}`, { x: p.x, y: 2, z: p.z }, '#3d7a57'); }
        ctx.play('win'); ctx.shake(0.25);
      } else if (ev.e === 'over') ctx.play('win');
    },
    hint(v: GameView): string {
      const d = dataOf(v);
      if (v.phase === 'over') {
        const w = (v.winners ?? [])[0];
        return w ? `${ctx.nameOf(w)} touched the caller first.` : 'Wide awake the whole way.';
      }
      const me = ctx.myId();
      if (me && !(v.players ?? []).includes(me)) return 'You are watching. The next round starts soon.';
      if (d.mode === 'chase') return (d.chased ?? []).includes(me ?? '') ? 'Caught! Watch the chase.' : 'Dinner time! Run home to the start line.';
      return d.facing ? `${W.freeze} Do not move.` : 'Run closer while the song lasts.';
    },
    scoreLine(v: GameView): string {
      const d = dataOf(v);
      if (d.mode === 'chase' && (d.chased ?? []).length > 0) {
        const names = (d.chased ?? []).map((id) => ctx.nameOf(id));
        return `Caught: ${names.join(', ')}`;
      }
      if (d.done.length === 0) return '';
      const names = d.done.map((id) => ctx.nameOf(id));
      return names.length <= 2 ? `Touched: ${names.join(', ')}` : `Touched ${d.done.length}`;
    },
    dispose(): void {
      dead = true;
      ctx.scene.remove(g);
      for (const d of disposables) d.dispose();
    },
  };
};
