// Blind client art: the seeker gets a soft dark fog with 2.2 m of sight
// plus screen-space footstep ripples; everyone else gets a big Poke button
// (tap, click or Space). Chant pops and shout words in the local phrase.
import * as THREE from 'three';
import type { GameEvent, GameView } from '../../shared/protocol';
import type { GameArt, MakeArt } from './types';

type Data = { seeker: string; target: number };

function shoutOf(def: { opts: Record<string, unknown> }): string {
  const c = def.opts['shout'];
  return typeof c === 'string' && c.length > 0 ? c : 'Kanamachi bho bho!';
}

export const make: MakeArt = (ctx): GameArt => {
  const g = new THREE.Group();
  ctx.scene.add(g);
  const disposables: { dispose(): void }[] = [];
  const track = <T extends { dispose(): void }>(t: T): T => (disposables.push(t), t);
  const dummy = new THREE.Object3D();
  const shout = shoutOf({ opts: ctx.def.opts as Record<string, unknown> });

  // Ground touch: chalk ear in the middle (the listening circle).
  const ear = new THREE.Mesh(
    track(new THREE.RingGeometry(2.0, 2.2, 48)),
    track(new THREE.MeshBasicMaterial({ color: 0xfbf4e4, transparent: true, opacity: 0.5, side: THREE.DoubleSide })),
  );
  ear.rotation.x = -Math.PI / 2; ear.position.y = 0.02; g.add(ear);

  // Soft dark fog for the seeker (screen space, pointer-events none).
  const fog = document.createElement('div');
  fog.style.cssText = 'position:absolute;inset:0;pointer-events:none;display:none;' +
    'background:radial-gradient(ellipse at center, rgba(10,12,20,0) 18%, rgba(10,12,20,0.55) 45%, rgba(10,12,20,0.92) 78%)';
  ctx.overlay.appendChild(fog);

  // Footstep ripples: pooled screen-space rings.
  const RIPPLES = 12;
  const ripples: HTMLDivElement[] = [];
  for (let i = 0; i < RIPPLES; i++) {
    const r = document.createElement('div');
    r.style.cssText = 'position:absolute;width:44px;height:44px;margin:-22px 0 0 -22px;border-radius:50%;' +
      'border:3px solid rgba(251,244,228,.9);pointer-events:none;display:none;transition:transform .8s ease-out,opacity .8s';
    ctx.overlay.appendChild(r);
    ripples.push(r);
  }
  let rip = 0;
  const projV = new THREE.Vector3();
  function ripple(x: number, z: number): void {
    const rect = ctx.canvas.getBoundingClientRect();
    projV.set(x, 1, z).project(ctx.camera);
    if (projV.z > 1) return; // behind the camera
    const sx = ((projV.x + 1) / 2) * rect.width;
    const sy = ((1 - projV.y) / 2) * rect.height;
    const el = ripples[rip]!;
    rip = (rip + 1) % RIPPLES;
    el.style.transition = 'none';
    el.style.display = 'block';
    el.style.left = `${Math.max(0, Math.min(rect.width, sx))}px`;
    el.style.top = `${Math.max(0, Math.min(rect.height, sy))}px`;
    el.style.transform = 'scale(.3)';
    el.style.opacity = '1';
    void el.offsetWidth;
    el.style.transition = 'transform .8s ease-out,opacity .8s';
    el.style.transform = 'scale(1.6)';
    el.style.opacity = '0';
    window.setTimeout(() => { el.style.display = 'none'; }, 850);
  }

  // Poke button in one centred dock above the chat and emotes.
  // Hidden for seekers/spectators. Tap, click or Space.
  const dock = document.createElement('div');
  dock.style.cssText = 'position:absolute;left:50%;transform:translateX(-50%);bottom:calc(84px + env(safe-area-inset-bottom));width:min(460px,calc(100% - 24px));display:none;pointer-events:none;';
  const dockMedia = document.createElement('style');
  dockMedia.textContent = '@media (max-width:720px){.blind-dock{bottom:140px !important;}}';
  document.head.appendChild(dockMedia);
  dock.classList.add('blind-dock');
  const poke = document.createElement('button');
  poke.textContent = 'Poke!';
  poke.style.cssText = 'width:100%;min-height:52px;border-radius:14px;' +
    'background:#f2a33a;color:#17212b;border:1px solid rgba(23,33,43,.12);font:700 19px "Baloo 2",system-ui;' +
    'box-shadow:0 4px 14px rgba(23,33,43,.25);pointer-events:auto;display:block;touch-action:manipulation';
  dock.appendChild(poke);
  ctx.overlay.appendChild(dock);
  const doPoke = (): void => {
    const v = lastView;
    if (!v || dead) return;
    const me = ctx.myId();
    const d = v.data as Data;
    if (!me || me === d.seeker || !(v.players ?? []).includes(me)) return;
    ctx.act({ a: 'poke' });
  };
  poke.addEventListener('click', doPoke);
  const onKey = (e: KeyboardEvent): void => {
    if (e.code !== 'Space' || e.repeat) return;
    const t = e.target as HTMLElement | null;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
    e.preventDefault();
    doPoke();
  };
  window.addEventListener('keydown', onKey);

  // Dust for catches.
  const P = 120;
  const puffs = new THREE.InstancedMesh(track(new THREE.SphereGeometry(0.09, 6, 6)), track(new THREE.MeshBasicMaterial({ color: 0xd9c9a8, transparent: true, opacity: 0.8 })), P);
  puffs.count = 0; puffs.frustumCulled = false; g.add(puffs);
  const vel: THREE.Vector3[] = [];
  const life: number[] = [];
  function burst(x: number, y: number, z: number, n = 16): void {
    for (let i = 0; i < n; i++) {
      const k = puffs.count % P;
      dummy.position.set(x, y, z); dummy.scale.setScalar(0.7 + Math.random() * 0.8); dummy.updateMatrix();
      puffs.setMatrixAt(k, dummy.matrix);
      vel[k] = new THREE.Vector3((Math.random() - 0.5) * 3, 1 + Math.random() * 2.4, (Math.random() - 0.5) * 3);
      life[k] = 0.7;
      puffs.count = Math.min(P, puffs.count + 1);
    }
    dummy.scale.setScalar(1);
    puffs.instanceMatrix.needsUpdate = true;
  }

  let lastView: GameView | null = null;
  let lastWinners = '';
  let chanted = false;
  let dead = false;
  const dataOf = (v: GameView): Data => v.data as Data;

  function syncChrome(v: GameView): void {
    const me = ctx.myId();
    const d = dataOf(v);
    const playing = !!me && (v.players ?? []).includes(me);
    fog.style.display = me === d.seeker && v.phase !== 'over' ? 'block' : 'none';
    dock.style.display = playing && me !== d.seeker && v.phase !== 'over' ? 'block' : 'none';
    try {
      for (const id of v.players ?? []) ctx.rigOf(id)?.setHalo(id === d.seeker ? '#23395d' : null);
    } catch { /* rigs come and go */ }
  }

  return {
    update(v: GameView, _t: number, dt: number): void {
      if (dead) return;
      lastView = v;
      if (!chanted && (v.phase === 'play' || v.phase === 'countdown')) {
        chanted = true;
        ctx.word(shout, { x: 0, y: 2.4, z: 0 }, '#f2a33a');
        ctx.play('start');
      }
      syncChrome(v);
      ear.rotation.z += dt * 0.3;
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
      void _t;
    },
    event(ev: GameEvent): void {
      if (dead) return;
      if (ev.e === 'start') { lastWinners = ''; chanted = false; ctx.play('start'); }
      else if (ev.e === 'fx' && ev.name === 'step' && typeof ev.x === 'number' && typeof ev.z === 'number') {
        // Only the seeker hears footsteps.
        const v = lastView;
        if (v && ctx.myId() === (v.data as Data).seeker) ripple(ev.x, ev.z);
      } else if (ev.e === 'fx' && ev.name === 'poke' && ev.id) {
        const p = ctx.posOf(ev.id);
        if (p) ctx.word(typeof ev.text === 'string' ? ev.text : shout, { x: p.x, y: 2, z: p.z }, '#f2a33a');
        if (ev.id === ctx.myId()) ctx.play('click');
      } else if (ev.e === 'tag') {
        const p = ev.id ? ctx.posOf(ev.id) : null;
        if (p) {
          burst(p.x, 0.7, p.z, 20);
          ctx.word(`Caught! ${ctx.nameOf(ev.id as string)}`, { x: p.x, y: 2, z: p.z }, '#c8443a');
        }
        ctx.play('tag'); ctx.shake(0.4);
      } else if (ev.e === 'over') ctx.play('over');
    },
    hint(v: GameView): string {
      const d = dataOf(v);
      if (v.phase === 'over') {
        const w = (v.winners ?? [])[0];
        return w ? `${ctx.nameOf(w)} poked the most.` : 'Nobody poked a thing.';
      }
      const me = ctx.myId();
      if (!me || !(v.players ?? []).includes(me)) return 'You are watching. Listen for the shouts.';
      if (me === d.seeker) return 'You are it. Follow the ripples and grab someone.';
      return 'Sneak close, poke, then run. Do not get grabbed.';
    },
    scoreLine(v: GameView): string {
      const d = dataOf(v);
      const s = (v.score ?? {}) as Record<string, number>;
      const top = Object.entries(s).sort((a, b) => b[1] - a[1])[0];
      return `It: ${ctx.nameOf(d.seeker)} · first to ${d.target}` + (top ? ` · ${ctx.nameOf(top[0])} ${top[1]}` : '');
    },
    dispose(): void {
      dead = true;
      window.removeEventListener('keydown', onKey);
      dock.remove();
      dockMedia.remove();
      fog.remove();
      for (const r of ripples) r.remove();
      try {
        for (const id of lastView?.players ?? []) ctx.rigOf(id)?.setHalo(null);
      } catch { /* gone already */ }
      ctx.scene.remove(g);
      for (const d of disposables) d.dispose();
    },
  };
};
