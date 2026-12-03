// Tenten client art: a clay drum at the centre keeps the beat, pairs face
// each other around it, and two big leg buttons answer each drum call.
import * as THREE from 'three';
import type { GameView } from '../../shared/protocol';
import type { GameArt, MakeArt } from './types';

function clay(color: string): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.7, metalness: 0 });
}

export const make: MakeArt = (ctx): GameArt => {
  const g = new THREE.Group();
  ctx.scene.add(g);
  const disposables: { dispose(): void }[] = [];
  const track = <T extends { dispose(): void }>(t: T): T => (disposables.push(t), t);

  // Centre drum: a tall 1.2 m clay drum with a skin top that pulses on the beat.
  const drum = new THREE.Group();
  const shell = new THREE.Mesh(track(new THREE.CylinderGeometry(0.6, 0.72, 1.2, 18)), clay('#a5713f'));
  shell.position.y = 0.6;
  drum.add(shell);
  const skin = new THREE.Mesh(track(new THREE.CircleGeometry(0.6, 18)), clay('#fbf4e4'));
  skin.rotation.x = -Math.PI / 2;
  skin.position.y = 1.21;
  drum.add(skin);
  g.add(drum);

  // Beat flash ring.
  const flash = new THREE.Mesh(
    track(new THREE.RingGeometry(0.9, 1.15, 40)),
    track(new THREE.MeshBasicMaterial({ color: 0xf2a33a, transparent: true, opacity: 0, side: THREE.DoubleSide })),
  );
  flash.rotation.x = -Math.PI / 2;
  flash.position.y = 0.03;
  g.add(flash);
  let flashT = 1;

  // Clap puffs, capped.
  const P = 120;
  const puffGeo = track(new THREE.SphereGeometry(0.05, 6, 6));
  const puffMat = track(new THREE.MeshBasicMaterial({ color: 0xfbf4e4, transparent: true, opacity: 0.9 }));
  const puffs = new THREE.InstancedMesh(puffGeo, puffMat, P);
  puffs.count = 0; puffs.frustumCulled = false;
  g.add(puffs);
  const dummy = new THREE.Object3D();
  let puffN = 0;
  function burst(x: number, z: number, n = 12): void {
    for (let i = 0; i < n; i++) {
      const k = puffN % P; puffN++;
      dummy.position.set(x + (Math.random() - 0.5), 1 + Math.random(), z + (Math.random() - 0.5));
      dummy.scale.setScalar(0.6 + Math.random() * 0.8);
      dummy.updateMatrix();
      puffs.setMatrixAt(k, dummy.matrix);
    }
    dummy.scale.setScalar(1);
    puffs.count = Math.min(P, Math.max(puffs.count, puffN));
    puffs.instanceMatrix.needsUpdate = true;
  }

  // Two leg buttons in one centred dock above the chat and emotes.
  const pad = document.createElement('div');
  pad.style.cssText = 'position:absolute;left:50%;transform:translateX(-50%);bottom:calc(84px + env(safe-area-inset-bottom));width:min(460px,calc(100% - 24px));display:none;gap:8px;pointer-events:none;';
  const dockMedia = document.createElement('style');
  dockMedia.textContent = '@media (max-width:720px){.tenten-dock{bottom:140px !important;}}';
  document.head.appendChild(dockMedia);
  pad.classList.add('tenten-dock');
  const winBar = document.createElement('div');
  winBar.style.cssText = 'height:10px;border-radius:5px;background:rgba(23,33,43,.35);overflow:hidden;pointer-events:none;';
  const winFill = document.createElement('div');
  winFill.style.cssText = 'height:100%;width:100%;background:#3d7a57;';
  winBar.appendChild(winFill);
  const row = document.createElement('div');
  row.style.cssText = 'display:flex;gap:10px;pointer-events:none;';
  function legBtn(text: string, n: 0 | 1): HTMLButtonElement {
    const b = document.createElement('button');
    b.textContent = text;
    b.style.cssText = 'flex:1;min-height:52px;border-radius:14px;border:1px solid rgba(23,33,43,.12);background:#fbf4e4;color:#17212b;font-size:19px;font-weight:700;pointer-events:auto;';
    b.onclick = () => {
      ctx.act({ a: 'leg', n });
      ctx.play('step');
    };
    row.appendChild(b);
    return b;
  }
  const leftB = legBtn('Left leg', 0);
  const rightB = legBtn('Right leg', 1);
  pad.appendChild(winBar);
  pad.appendChild(row);
  void leftB; void rightB;
  ctx.overlay.appendChild(pad);

  const onKey = (e: KeyboardEvent): void => {
    if (pad.style.display === 'none') return;
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') { e.preventDefault(); leftB.click(); }
    else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') { e.preventDefault(); rightB.click(); }
  };
  window.addEventListener('keydown', onKey);

  let lastBeat = -1;
  const art: GameArt = {
    update(v: GameView, _t: number, dt: number): void {
      const d = (v.data as never) as { pairs: { a: string; b: string }[]; resting: string | null; beat: number; interval: number; window: number; target: number };
      const me = ctx.myId();
      const playing = !!me && v.phase === 'play' && (v.score ?? {})[me] !== undefined && me !== d.resting;
      pad.style.display = playing ? 'flex' : 'none';
      pad.style.flexDirection = 'column';
      if (d.beat !== lastBeat) {
        lastBeat = d.beat;
        flashT = 0;
        if (v.phase === 'play') ctx.play('count');
      }
      // The beat ring starts wide and shrinks onto the drum with each beat.
      flashT = Math.min(1, flashT + dt * 2.2);
      (flash.material as THREE.MeshBasicMaterial).opacity = 0.25 + 0.6 * (1 - flashT);
      const fr = 3.4 - flashT * 2.4;
      flash.scale.set(fr, fr, 1);
      const pulse = 1 + (1 - flashT) * 0.12;
      skin.scale.set(pulse, pulse, 1);
      // Beat window bar drains as the window closes.
      const frac = Math.max(0, Math.min(1, d.window / Math.max(0.01, d.interval)));
      winFill.style.width = `${(frac * 100).toFixed(0)}%`;
      winFill.style.background = frac < 0.3 ? '#c8443a' : '#3d7a57';
      // Mark the pairs: rivals glow warm, the resting player dims.
      for (const pr of d.pairs) {
        ctx.rigOf(pr.a)?.setHalo(me === pr.a || me === pr.b ? '#f2a33a' : null);
        ctx.rigOf(pr.b)?.setHalo(me === pr.a || me === pr.b ? '#f2a33a' : null);
      }
      if (d.resting) ctx.rigOf(d.resting)?.setHalo(null);
    },
    event(ev): void {
      if (ev.e === 'fx' && ev.name === 'beat') {
        flashT = 0;
      } else if (ev.e === 'fx' && (ev.name === 'match' || ev.name === 'split' || ev.name === 'late') && ev.id) {
        const p = ctx.posOf(ev.id);
        const at = p ? { x: p.x, y: 1.9, z: p.z } : { x: 0, y: 1.9, z: 0 };
        const text = ev.text ?? (ev.name === 'match' ? 'Gbà!' : ev.name === 'split' ? 'Ewo!' : 'Late!');
        ctx.word(text, at, ev.name === 'late' ? '#c8443a' : '#3d7a57');
        if (p) burst(p.x, p.z, ev.name === 'late' ? 6 : 14);
        ctx.play(ev.name === 'match' ? 'tag' : ev.name === 'split' ? 'hit' : 'lose');
        if (ev.id === ctx.myId()) ctx.shake(ev.name === 'late' ? 0.35 : 0.2);
      } else if (ev.e === 'over') {
        ctx.play('win');
      }
    },
    hint(v: GameView): string {
      if (v.phase === 'over') return 'Tournament over, thank your pair.';
      const d = (v.data as never) as { resting: string | null };
      if (ctx.myId() && d.resting === ctx.myId()) return 'You are resting this round, clap along.';
      return 'Pick Left or Right leg on every drum beat. Match: leader scores. Split: follower scores.';
    },
    scoreLine(v: GameView): string {
      const d = (v.data as never) as { target: number };
      const rows = Object.entries(v.score ?? {}).map(([id, n]) => `${ctx.nameOf(id)} ${n}`).join(' · ');
      return `First to ${d.target}, ${rows}`;
    },
    cam(v: GameView): { pos: THREE.Vector3; look: THREE.Vector3; fov?: number } | null {
      if (v.phase === 'over') return null;
      const d = (v.data as never) as { pairs: { a: string; b: string }[] };
      const me = ctx.myId();
      const pr = d.pairs.find((p) => p.a === me || p.b === me) ?? d.pairs[0];
      if (!pr) return null;
      const a = ctx.posOf(pr.a), b = ctx.posOf(pr.b);
      if (!a || !b) return null;
      const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2;
      const dx = b.x - a.x, dz = b.z - a.z;
      const dl = Math.hypot(dx, dz) || 1;
      return {
        pos: new THREE.Vector3(mx - (-dz / dl) * 4.2, 2.2, mz - (dx / dl) * 4.2),
        look: new THREE.Vector3(mx, 0.9, mz),
        fov: 50,
      };
    },
    capture(v: GameView): boolean {
      const d = (v.data as never) as { resting: string | null };
      return v.phase === 'play' && !!ctx.myId() && ctx.myId() !== d.resting && (v.score ?? {})[ctx.myId() as string] !== undefined;
    },
    dispose(): void {
      window.removeEventListener('keydown', onKey);
      pad.remove();
      dockMedia.remove();
      ctx.scene.remove(g);
      for (const t of disposables) t.dispose();
    },
  };
  return art;
};
