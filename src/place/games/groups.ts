// Groups client art: a clay drum pulsing the running beat, the called
// number painted big on the ground, and glowing blobs under each huddle
// with a live "2/3" count.
import * as THREE from 'three';
import type { GameEvent, GameView } from '../../shared/protocol';
import type { GameArt, MakeArt } from './types';

type Data = { mode: 'run' | 'gather'; n: number; tLeft: number; groups: string[][]; alive: string[]; out: string[] };

function clay(color: string, rough = 0.7): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0 });
}

function groupCenter(ids: string[], posOf: (id: string) => { x: number; z: number } | null): { x: number; z: number } {
  let x = 0, z = 0, k = 0;
  for (const id of ids) {
    const p = posOf(id);
    if (p) { x += p.x; z += p.z; k++; }
  }
  return k > 0 ? { x: x / k, z: z / k } : { x: 0, z: 0 };
}

export const make: MakeArt = (ctx): GameArt => {
  const g = new THREE.Group();
  ctx.scene.add(g);
  const disposables: { dispose(): void }[] = [];
  const track = <T extends { dispose(): void }>(t: T): T => (disposables.push(t), t);
  const dummy = new THREE.Object3D();
  const posOf2d = (id: string): { x: number; z: number } | null => {
    const p = ctx.posOf(id);
    return p ? { x: p.x, z: p.z } : null;
  };

  // Clay drum at the centre, 1.2 m tall, + beat rings.
  const drum = new THREE.Group();
  const shell = new THREE.Mesh(track(new THREE.CylinderGeometry(0.9, 0.9, 1.2, 18)), clay('#a5713f', 0.6));
  shell.position.y = 0.6; shell.castShadow = true; drum.add(shell);
  const skinMat = clay('#f3e6c8', 0.8);
  for (const s of [1, -1]) {
    const skin = new THREE.Mesh(track(new THREE.CylinderGeometry(0.92, 0.92, 0.06, 18)), skinMat);
    skin.position.y = 0.6 + s * 0.6; drum.add(skin);
  }
  g.add(drum);
  const rings: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const r = new THREE.Mesh(
      track(new THREE.RingGeometry(0.95, 1.1, 40)),
      track(new THREE.MeshBasicMaterial({ color: 0xf2a33a, transparent: true, opacity: 0, side: THREE.DoubleSide })),
    );
    r.rotation.x = -Math.PI / 2; r.position.y = 0.05; r.visible = false;
    g.add(r); rings.push(r);
  }
  let ringT = 99;

  // Big painted number on the ground. It follows the biggest huddle so the
  // call is always read where the action is.
  const numCanvas = document.createElement('canvas');
  numCanvas.width = 256; numCanvas.height = 256;
  const numTex = track(new THREE.CanvasTexture(numCanvas));
  numTex.colorSpace = THREE.SRGBColorSpace;
  numTex.anisotropy = 4;
  const numPlane = new THREE.Mesh(
    track(new THREE.PlaneGeometry(9, 9)),
    track(new THREE.MeshBasicMaterial({ map: numTex, transparent: true, opacity: 0.95, depthWrite: false })),
  );
  numPlane.rotation.x = -Math.PI / 2; numPlane.position.set(0, 0.05, 0); numPlane.visible = false;
  numPlane.renderOrder = 3;
  g.add(numPlane);
  // The same number pops above the drum so it reads from anywhere.
  const numPop = new THREE.Sprite(track(new THREE.SpriteMaterial({ map: numTex, transparent: true, depthTest: false, opacity: 0.95 })));
  numPop.scale.set(3, 3, 1);
  numPop.position.set(0, 3.4, 0);
  numPop.visible = false;
  g.add(numPop);
  let shownN = -1;
  let shownRun = false;
  function paintDisc(text: string, sub: string): void {
    const c = numCanvas.getContext('2d')!;
    c.clearRect(0, 0, 256, 256);
    c.fillStyle = 'rgba(35,57,93,0.92)';
    c.beginPath(); c.arc(128, 128, 112, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#fbf4e4'; c.lineWidth = 6;
    c.beginPath(); c.arc(128, 128, 100, 0, Math.PI * 2); c.stroke();
    c.fillStyle = '#fbf4e4';
    c.font = '700 120px "Baloo 2", system-ui, sans-serif';
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(text, 128, sub ? 108 : 132);
    if (sub) {
      c.font = '600 34px "Baloo 2", system-ui, sans-serif';
      c.fillText(sub, 128, 184);
    }
    numTex.needsUpdate = true;
  }

  // Group blobs: pooled clay discs + count tags.
  const BLOBS = 10;
  const blobMeshes: THREE.Mesh[] = [];
  const blobTags: THREE.Sprite[] = [];
  const tagCanvas: HTMLCanvasElement[] = [];
  const tagTex: THREE.CanvasTexture[] = [];
  for (let i = 0; i < BLOBS; i++) {
    const m = new THREE.Mesh(
      track(new THREE.CircleGeometry(1.5, 28)),
      track(new THREE.MeshBasicMaterial({ color: 0xf2a33a, transparent: true, opacity: 0.35, side: THREE.DoubleSide })),
    );
    m.rotation.x = -Math.PI / 2; m.position.y = 0.03; m.visible = false;
    g.add(m); blobMeshes.push(m);
    const cv = document.createElement('canvas');
    cv.width = 128; cv.height = 64;
    tagCanvas.push(cv);
    const tx = track(new THREE.CanvasTexture(cv));
    tagTex.push(tx);
    const sp = new THREE.Sprite(track(new THREE.SpriteMaterial({ map: tx, transparent: true, depthTest: false })));
    sp.scale.set(1.8, 0.9, 1); sp.visible = false;
    g.add(sp); blobTags.push(sp);
  }
  function paintTag(i: number, ok: boolean, count: number, n: number): void {
    const c = tagCanvas[i]!.getContext('2d')!;
    c.clearRect(0, 0, 128, 64);
    c.fillStyle = ok ? 'rgba(61,122,87,0.95)' : 'rgba(200,68,58,0.95)';
    c.beginPath();
    const r = 26;
    c.roundRect(14, 6, 100, 52, r);
    c.fill();
    c.fillStyle = '#fbf4e4';
    c.font = '700 32px "Baloo 2", system-ui, sans-serif';
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(`${count}/${n}`, 64, 34);
    tagTex[i]!.needsUpdate = true;
  }

  // Dust.
  const P = 120;
  const puffs = new THREE.InstancedMesh(track(new THREE.SphereGeometry(0.09, 6, 6)), track(new THREE.MeshBasicMaterial({ color: 0xd9c9a8, transparent: true, opacity: 0.8 })), P);
  puffs.count = 0; puffs.frustumCulled = false; g.add(puffs);
  const vel: THREE.Vector3[] = [];
  const life: number[] = [];

  let beatT = 0;
  let lastWinners = '';
  let countTick = -1;
  let lastTLeft = 99;
  let dead = false;
  const dataOf = (v: GameView): Data => v.data as Data;

  return {
    update(v: GameView, t: number, dt: number): void {
      if (dead) return;
      const d = dataOf(v);
      // Drum beat while running; countdown ticks while gathering.
      beatT -= dt;
      if (d.mode === 'run' && v.phase !== 'over') {
        if (beatT <= 0) {
          beatT = 0.6;
          ringT = 0;
          drum.scale.set(1.08, 0.92, 1.08);
          ctx.play('count');
        }
      } else if (d.mode === 'gather') {
        const sec = Math.ceil(d.tLeft);
        if (sec !== countTick) { countTick = sec; if (sec <= 3 && sec > 0) ctx.play('count'); }
      }
      drum.scale.lerp(dummy.scale.set(1, 1, 1), Math.min(1, dt * 8));
      // Beat rings expand.
      ringT += dt;
      rings.forEach((r, i) => {
        const lt = ringT - i * 0.2;
        if (lt < 0 || lt > 1 || d.mode !== 'run') { r.visible = false; return; }
        r.visible = true;
        const s = 1 + lt * 6;
        r.scale.set(s, s, 1);
        (r.material as THREE.MeshBasicMaterial).opacity = 0.5 * (1 - lt);
      });
      // Number disc follows the biggest huddle; the run call sits centre.
      if (d.mode === 'gather' && d.n > 0) {
        numPlane.visible = true;
        numPop.visible = true;
        numPop.position.y = 3.4 + Math.sin(t * 4) * 0.12;
        if (d.n !== shownN) { shownN = d.n; shownRun = false; paintDisc(String(d.n), `${Math.ceil(d.tLeft)}`); }
        if (Math.ceil(d.tLeft) !== Math.ceil(lastTLeft)) paintDisc(String(d.n), `${Math.ceil(d.tLeft)}`);
        lastTLeft = d.tLeft;
        const groups = d.groups;
        let big = groups[0];
        for (const gr of groups) if (gr.length > (big?.length ?? 0)) big = gr;
        const c = big && big.length > 0 ? groupCenter(big, posOf2d) : { x: 0, z: 0 };
        numPlane.position.set(c.x, 0.05, c.z);
        numPlane.scale.setScalar(1 + Math.sin(t * 5) * 0.04);
      } else if (v.phase !== 'over') {
        numPlane.visible = true;
        if (!shownRun) { shownRun = true; shownN = -1; paintDisc('Run!', ''); }
        numPop.visible = true;
        lastTLeft = 99;
        numPlane.position.set(0, 0.05, 0);
        numPlane.scale.setScalar(1);
      } else { numPlane.visible = false; numPop.visible = false; }
      // Blobs under each huddle with a live count.
      const groups = d.groups.slice(0, BLOBS);
      blobMeshes.forEach((m, i) => {
        const grp = groups[i];
        if (!grp || d.mode !== 'gather') { m.visible = false; blobTags[i]!.visible = false; return; }
        const c = groupCenter(grp, posOf2d);
        const ok = grp.length === d.n;
        m.visible = true;
        m.position.set(c.x, 0.03, c.z);
        const want = Math.max(0.6, Math.sqrt(grp.length) * 1.1);
        m.scale.setScalar(m.scale.x + (want - m.scale.x) * Math.min(1, dt * 6));
        (m.material as THREE.MeshBasicMaterial).color.set(ok ? 0x3d7a57 : 0xf2a33a);
        const tag = blobTags[i]!;
        tag.visible = true;
        tag.position.set(c.x, 1.6, c.z);
        paintTag(i, ok, grp.length, d.n);
      });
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
      }
    },
    event(ev: GameEvent): void {
      if (dead) return;
      if (ev.e === 'start') {
        lastWinners = ''; countTick = -1; shownRun = false; shownN = -1;
        ctx.play('start');
      } else if (ev.e === 'fx' && ev.name === 'number') {
        ctx.play('throw');
        ctx.shake(0.2);
        if (typeof ev.n === 'number') ctx.word(`Fire! Make ${ev.n}!`, { x: 0, y: 3, z: 5.5 }, '#c8443a');
      } else if (ev.e === 'over') ctx.play('over');
    },
    hint(v: GameView): string {
      const d = dataOf(v);
      if (v.phase === 'over') {
        const w = v.winners ?? [];
        return w.length > 0 ? `Last ones dancing: ${w.map((id) => ctx.nameOf(id)).join(', ')}.` : 'The mountain got everyone.';
      }
      const me = ctx.myId();
      if (me && !(v.players ?? []).includes(me)) return 'You are watching. Feel the drum.';
      if (d.mode === 'gather') return `Make a group of exactly ${d.n}. Stand close.`;
      return 'Fire on the mountain! Run run run!';
    },
    scoreLine(v: GameView): string {
      const d = dataOf(v);
      const left = d.alive.length;
      return d.mode === 'gather' ? `Make ${d.n} · ${left} still in` : `${left} running`;
    },
    dispose(): void {
      dead = true;
      ctx.scene.remove(g);
      for (const d of disposables) d.dispose();
    },
  };
};
