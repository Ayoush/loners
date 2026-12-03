// Gena hockey art: two clay goals with rope nets, a wooden ball with a dust
// trail, team halos, and an aim-and-strike overlay (tap to nudge, big button
// or Space to swing).
import * as THREE from 'three';
import type { GameView } from '../../shared/protocol';
import type { GameArt, MakeArt } from './types';
import { GOAL_Z, GOAL_HALF } from '../../shared/games/hockey.ts';

function clay(color: string): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.7, metalness: 0 });
}

export const make: MakeArt = (ctx): GameArt => {
  const g = new THREE.Group();
  ctx.scene.add(g);
  const disposables: { dispose(): void }[] = [];
  const track = <T extends { dispose(): void }>(t: T): T => (disposables.push(t), t);

  // Low kerb ring marks the arena edge without blocking any view.
  const kerb = new THREE.Mesh(
    track(new THREE.TorusGeometry(19.4, 0.08, 10, 96)),
    clay('#fbf4e4'),
  );
  kerb.rotation.x = Math.PI / 2;
  kerb.position.y = 0.075;
  g.add(kerb);

  // Goals: bright posts and crossbar with a light rope net behind each mouth.
  // Posts fade when they stand between the camera and the player.
  const nets: THREE.Mesh[] = [];
  const goalFade: { mats: THREE.MeshStandardMaterial[]; gz: number }[] = [];
  for (const s of [1, -1]) {
    const grp = new THREE.Group();
    const postG = track(new THREE.CylinderGeometry(0.16, 0.16, 2.4, 12));
    const postM = clay('#c8443a');
    postM.transparent = true;
    const barM = clay('#f2a33a');
    barM.transparent = true;
    const fadeMats: THREE.MeshStandardMaterial[] = [postM, barM];
    for (const x of [-GOAL_HALF, GOAL_HALF]) {
      const post = new THREE.Mesh(postG, postM);
      post.position.set(x, 1.2, s * GOAL_Z);
      grp.add(post);
      const capM = clay('#f2a33a');
      capM.transparent = true;
      fadeMats.push(capM);
      const cap = new THREE.Mesh(track(new THREE.SphereGeometry(0.22, 10, 8)), capM);
      cap.position.set(x, 2.5, s * GOAL_Z);
      grp.add(cap);
    }
    const bar = new THREE.Mesh(track(new THREE.CylinderGeometry(0.13, 0.13, GOAL_HALF * 2 + 0.3, 10)), barM);
    bar.rotation.z = Math.PI / 2;
    bar.position.set(0, 2.4, s * GOAL_Z);
    grp.add(bar);
    goalFade.push({ mats: fadeMats, gz: s * GOAL_Z });
    const net = new THREE.Mesh(
      track(new THREE.BoxGeometry(GOAL_HALF * 2, 1.6, 1.0)),
      track(new THREE.MeshBasicMaterial({ color: 0xfbf4e4, transparent: true, opacity: 0.1, depthWrite: false })),
    );
    net.position.set(0, 0.8, s * (GOAL_Z + 0.5));
    grp.add(net);
    nets.push(net);
    g.add(grp);
  }

  // Big bright wooden ball + ground aim arrow + dust.
  const ballMat = track(new THREE.MeshStandardMaterial({ color: 0xf2a33a, roughness: 0.5, metalness: 0, emissive: 0x7a4a00, emissiveIntensity: 0.35 }));
  const ball = new THREE.Mesh(track(new THREE.SphereGeometry(0.38, 18, 18)), ballMat);
  ball.position.y = 0.38;
  g.add(ball);
  const spot = new THREE.Mesh(
    track(new THREE.RingGeometry(0.55, 0.7, 32)),
    track(new THREE.MeshBasicMaterial({ color: 0xf2a33a, transparent: true, opacity: 0.8, side: THREE.DoubleSide })),
  );
  spot.rotation.x = -Math.PI / 2;
  spot.position.y = 0.02;
  g.add(spot);
  // Strike arrow lies flat on the ground from the striker's feet.
  const arrow = new THREE.Group();
  const arrowMat = track(new THREE.MeshBasicMaterial({ color: 0xc8443a, side: THREE.DoubleSide }));
  const shaft = new THREE.Mesh(track(new THREE.PlaneGeometry(0.22, 1.8)), arrowMat);
  shaft.rotation.x = -Math.PI / 2;
  shaft.position.z = 1.1;
  arrow.add(shaft);
  const headShape = new THREE.Shape([new THREE.Vector2(-0.3, 0), new THREE.Vector2(0.3, 0), new THREE.Vector2(0, 0.6)]);
  const head = new THREE.Mesh(track(new THREE.ShapeGeometry(headShape)), arrowMat);
  head.rotation.x = -Math.PI / 2;
  head.position.z = 2.0;
  arrow.add(head);
  arrow.position.y = 0.04;
  arrow.visible = false;
  g.add(arrow);

  const P = 120;
  const puffGeo = track(new THREE.SphereGeometry(0.09, 6, 6));
  const puffMat = track(new THREE.MeshBasicMaterial({ color: 0xd9c9a8, transparent: true, opacity: 0.85 }));
  const puffs = new THREE.InstancedMesh(puffGeo, puffMat, P);
  puffs.count = 0; puffs.frustumCulled = false;
  g.add(puffs);
  const dummy = new THREE.Object3D();
  let puffN = 0;
  function burst(x: number, z: number, n = 12, color?: number): void {
    if (color !== undefined) (puffMat as THREE.MeshBasicMaterial).color.set(color);
    for (let i = 0; i < n; i++) {
      const k = puffN % P; puffN++;
      dummy.position.set(x + (Math.random() - 0.5), 0.25 + Math.random() * 0.8, z + (Math.random() - 0.5));
      dummy.scale.setScalar(0.6 + Math.random() * 0.9);
      dummy.updateMatrix();
      puffs.setMatrixAt(k, dummy.matrix);
    }
    dummy.scale.setScalar(1);
    puffs.count = Math.min(P, Math.max(puffs.count, puffN));
    puffs.instanceMatrix.needsUpdate = true;
    if (color !== undefined) (puffMat as THREE.MeshBasicMaterial).color.set(0xd9c9a8);
  }

  // Overlay: one centred dock above the chat and emotes; only buttons take touches.
  let aimOff = 0;
  const pad = document.createElement('div');
  pad.style.cssText = 'position:absolute;left:50%;transform:translateX(-50%);bottom:calc(84px + env(safe-area-inset-bottom));width:min(460px,calc(100% - 24px));display:none;gap:10px;pointer-events:none;align-items:stretch;';
  const dockMedia = document.createElement('style');
  dockMedia.textContent = '@media (max-width:720px){.hockey-dock{bottom:140px !important;}}';
  document.head.appendChild(dockMedia);
  pad.classList.add('hockey-dock');
  function btn(text: string): HTMLButtonElement {
    const b = document.createElement('button');
    b.textContent = text;
    b.style.cssText = 'min-height:52px;min-width:52px;border-radius:14px;border:1px solid rgba(23,33,43,.12);background:#fbf4e4;color:#17212b;font-size:22px;font-weight:700;pointer-events:auto;';
    pad.appendChild(b);
    return b;
  }
  const leftB = btn('◀');
  const strikeB = btn('Strike!');
  strikeB.style.cssText += 'flex:1;background:#f2a33a;font-size:19px;';
  const rightB = btn('▶');
  pad.appendChild(leftB); pad.appendChild(strikeB); pad.appendChild(rightB);
  ctx.overlay.appendChild(pad);

  function aimYaw(): number {
    const me = ctx.myId();
    const p = me ? ctx.posOf(me) : null;
    const d = lastData;
    if (!p || !d) return ctx.camYaw();
    const gz = d.teams[me as string] === 'B' ? -GOAL_Z : GOAL_Z;
    return Math.atan2(0 - p.x, gz - p.z) + aimOff;
  }
  function strike(): void {
    ctx.act({ a: 'hit', yaw: aimYaw(), power: 0.75 });
    ctx.play('step');
  }
  strikeB.onclick = strike;
  let held: 0 | -1 | 1 = 0;
  leftB.onpointerdown = () => { held = -1; };
  leftB.onpointerup = () => { held = 0; };
  leftB.onpointerleave = () => { held = 0; };
  rightB.onpointerdown = () => { held = 1; };
  rightB.onpointerup = () => { held = 0; };
  rightB.onpointerleave = () => { held = 0; };
  const onKey = (e: KeyboardEvent): void => {
    if (pad.style.display === 'none') return;
    if (e.key === 'ArrowLeft' || e.key === 'a') aimOff -= 0.08;
    else if (e.key === 'ArrowRight' || e.key === 'd') aimOff += 0.08;
    else if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); strike(); }
  };
  window.addEventListener('keydown', onKey);

  interface D { ball: { x: number; z: number }; scoreA: number; scoreB: number; teams: Record<string, 'A' | 'B'>; target: number }
  let lastData: D | null = null;
  let lastWinners: string[] = [];

  const art: GameArt = {
    update(v: GameView, _t: number, dt: number): void {
      const d = (v.data as never) as D;
      lastData = d;
      lastWinners = [...(v.winners ?? [])];
      // Fade the posts standing between the camera and the player.
      const pp = ctx.myId() ? ctx.posOf(ctx.myId() as string) : null;
      for (const gf of goalFade) {
        const between = !!pp && ((ctx.camera.position.z - gf.gz) * (pp.z - gf.gz) < 0);
        const want = between ? 0.22 : 1;
        for (const m of gf.mats) m.opacity += (want - m.opacity) * Math.min(1, dt * 8);
      }
      if (d?.ball) {
        ball.position.set(d.ball.x, 0.38, d.ball.z);
        spot.position.set(d.ball.x, 0.02, d.ball.z);
      }
      const me = ctx.myId();
      const playing = !!me && v.phase === 'play' && d?.teams && d.teams[me] !== undefined;
      pad.style.display = playing ? 'flex' : 'none';
      if (held !== 0) aimOff += held * dt * 1.6;
      aimOff = Math.max(-0.6, Math.min(0.6, aimOff));
      // Aim arrow from my feet toward the nudged goal line.
      if (playing && me) {
        const p = ctx.posOf(me);
        if (p) {
          arrow.visible = true;
          arrow.position.set(p.x, 0.04, p.z);
          arrow.rotation.y = aimYaw();
        }
      } else {
        arrow.visible = false;
      }
      // Team halos so sides are obvious at a glance.
      for (const [id, tm] of Object.entries(d?.teams ?? {})) {
        ctx.rigOf(id)?.setHalo(tm === 'A' ? '#23395d' : '#f2a33a');
      }
    },
    event(ev): void {
      if (ev.e === 'hit') {
        const p = ev.id ? ctx.posOf(ev.id) : null;
        if (p) burst(p.x, p.z, 8);
        ctx.play('hit');
        if (ev.id === ctx.myId()) ctx.shake(0.2);
      } else if (ev.e === 'fx' && ev.name === 'goal') {
        ctx.word('ጎል!', { x: 0, y: 2.4, z: 0 }, '#3d7a57');
        burst(0, GOAL_Z, 26);
        burst(0, -GOAL_Z, 26);
        ctx.play('win');
        ctx.shake(0.5);
      } else if (ev.e === 'over') {
        const me = ctx.myId();
        ctx.play(!!me && lastWinners.includes(me) ? 'win' : 'over');
      }
    },
    hint(v: GameView): string {
      const d = (v.data as never) as D | null;
      if (v.phase === 'over') {
        if (!d) return 'Full time, sticks up, everyone.';
        const won = d.scoreA === d.scoreB ? null : d.scoreA > d.scoreB ? 'A' : 'B';
        if (!won) return 'Full time, an honourable draw.';
        const me = ctx.myId();
        const mine = me && d.teams[me] === won;
        return mine ? `Full time, Team ${won} takes it. Sticks up.` : `Full time, Team ${won} takes it.`;
      }
      if (d && ctx.myId() && d.teams[ctx.myId() as string] === undefined) return 'You are watching, enjoy the match.';
      return 'Walk into the ball to shove it, or aim with ◀ ▶ and Strike (Space). First to 5.';
    },
    scoreLine(v: GameView): string {
      const d = (v.data as never) as D | null;
      if (!d) return '';
      const teams = Object.values(d.teams ?? {});
      const aN = teams.filter((t) => t === 'A').length;
      const bN = teams.filter((t) => t === 'B').length;
      return `Team A ${d.scoreA} · Team B ${d.scoreB} · ${aN}v${bN}, first to ${d.target}`;
    },
    cam(v: GameView): { pos: THREE.Vector3; look: THREE.Vector3; fov?: number } | null {
      // Inside the arena and closer in, so the own goal stays behind the
      // camera instead of filling the bottom of the screen at the start.
      const d = (v.data as never) as D | null;
      if (v.phase === 'over' || !d?.ball) return null;
      const me = ctx.myId();
      const az = d.teams[me as string] === 'B' ? -1 : 1;
      const bx = d.ball.x, bz = d.ball.z;
      // Behind the ball from the attack goal, so ball and posts share the frame.
      let px = bx, pz = bz - az * 5.5;
      const pr = Math.hypot(px, pz);
      if (pr > 16 && pr > 1e-6) { px *= 16 / pr; pz *= 16 / pr; }
      return {
        pos: new THREE.Vector3(px, 5.2, pz),
        look: new THREE.Vector3(bx * 0.7, 0.5, bz + az * 4),
        fov: 52,
      };
    },
    capture(): boolean { return false; },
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
