// Dodge (queimada) client art: chalk halves, soft cloth balls, quick
// tap-to-aim throws, a catch button, cemetery tints, incoming warning.
import * as THREE from 'three';
import type { GameEvent, GameView } from '../../shared/protocol';
import type { ArtCtx, GameArt } from './types';
import { arcPoints } from '../../shared/games/ballistics';

const ARC_N = 14;
const DUST_N = 120;

interface BallD { x: number; y: number; z: number; holder: string | null; flying: boolean; thrower?: string | null }

function ballsOf(v: GameView): BallD[] {
  const d = v.data as { balls?: BallD[] } | null;
  if (Array.isArray(d?.balls)) return d.balls as BallD[];
  return v.ball ? [{ x: v.ball.x, y: v.ball.y, z: v.ball.z, holder: v.ball.holder, flying: false }] : [];
}

export const make = (ctx: ArtCtx): GameArt => {
  const g = new THREE.Group();
  ctx.scene.add(g);
  const disposables: { dispose(): void }[] = [];
  const track = <T extends { dispose(): void }>(o: T): T => (disposables.push(o), o);
  const clay = (c: string, r = 0.75): THREE.MeshStandardMaterial =>
    track(new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: 0 }));

  // Chalk halfway line + centre circle.
  const lineMat = track(new THREE.MeshBasicMaterial({ color: '#fbf4e4', transparent: true, opacity: 0.8, depthWrite: false }));
  const half = new THREE.Mesh(track(new THREE.PlaneGeometry(30, 0.35)), lineMat);
  half.rotation.x = -Math.PI / 2;
  half.position.y = 0.02;
  half.renderOrder = 2;
  g.add(half);
  const circGeo = track(new THREE.RingGeometry(1.4, 1.6, 40));
  circGeo.rotateX(-Math.PI / 2);
  const circ = new THREE.Mesh(circGeo, lineMat);
  circ.position.y = 0.02;
  circ.renderOrder = 2;
  g.add(circ);

  // Cemetery tints behind each line.
  for (const z of [18.5, -18.5]) {
    const disc = new THREE.Mesh(
      track(new THREE.CircleGeometry(3, 28)),
      track(new THREE.MeshBasicMaterial({ color: z > 0 ? '#f2a33a' : '#23395d', transparent: true, opacity: 0.14, depthWrite: false })),
    );
    disc.rotation.x = -Math.PI / 2;
    disc.position.set(0, 0.015, z);
    disc.renderOrder = 1;
    g.add(disc);
  }

  // Two soft cloth balls with a seam.
  const ballCols = ['#c8443a', '#23395d'];
  const ballMesh: THREE.Mesh[] = [];
  for (let i = 0; i < 2; i++) {
    const b = new THREE.Mesh(track(new THREE.SphereGeometry(0.16, 18, 12)), clay(ballCols[i % 2] as string, 0.85));
    b.castShadow = true;
    g.add(b);
    ballMesh.push(b);
    const seam = new THREE.Mesh(track(new THREE.TorusGeometry(0.16, 0.015, 6, 24)), track(new THREE.MeshBasicMaterial({ color: '#fbf4e4' })));
    seam.rotation.x = Math.PI / 2.4;
    b.add(seam);
  }

  // Short dotted preview arc + target ring.
  const arcArr = new Float32Array(ARC_N * 3);
  const arcGeo = track(new THREE.BufferGeometry());
  arcGeo.setAttribute('position', new THREE.BufferAttribute(arcArr, 3));
  const arcLine = new THREE.Line(arcGeo, track(new THREE.LineDashedMaterial({ color: '#23395d', dashSize: 0.18, gapSize: 0.13, transparent: true, opacity: 0.95 })));
  arcLine.frustumCulled = false;
  arcLine.visible = false;
  g.add(arcLine);
  const tgtGeo = track(new THREE.RingGeometry(0.5, 0.68, 28));
  tgtGeo.rotateX(-Math.PI / 2);
  const tgtRing = new THREE.Mesh(tgtGeo, track(new THREE.MeshBasicMaterial({ color: '#c8443a', transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide })));
  tgtRing.visible = false;
  tgtRing.renderOrder = 3;
  g.add(tgtRing);

  // Warning ring under me when a ball is coming.
  const warnGeo = track(new THREE.RingGeometry(0.6, 0.85, 32));
  warnGeo.rotateX(-Math.PI / 2);
  const warn = new THREE.Mesh(warnGeo, track(new THREE.MeshBasicMaterial({ color: '#c8443a', transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide })));
  warn.visible = false;
  warn.renderOrder = 3;
  g.add(warn);
  let warned = false;

  // Gold rings under ball holders (they can throw), green pulse on the
  // nearest loose ball I can pick up. Everyone sees who must act.
  const holdRings: THREE.Mesh[] = [];
  for (let i = 0; i < 2; i++) {
    const r = new THREE.Mesh(track(new THREE.RingGeometry(0.5, 0.66, 28)), track(new THREE.MeshBasicMaterial({ color: '#f2a33a', transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide })));
    r.rotation.x = -Math.PI / 2;
    r.position.y = 0.035;
    r.renderOrder = 3;
    r.visible = false;
    g.add(r);
    holdRings.push(r);
  }
  const pickRing = new THREE.Mesh(track(new THREE.RingGeometry(0.3, 0.46, 24)), track(new THREE.MeshBasicMaterial({ color: '#3d7a57', transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide })));
  pickRing.rotation.x = -Math.PI / 2;
  pickRing.position.y = 0.035;
  pickRing.renderOrder = 3;
  pickRing.visible = false;
  g.add(pickRing);

  // Dust puffs.
  const dust = new THREE.InstancedMesh(track(new THREE.SphereGeometry(0.09, 6, 5)), track(new THREE.MeshBasicMaterial({ color: '#d9c6a5', transparent: true, opacity: 0.85 })), DUST_N);
  dust.frustumCulled = false;
  dust.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  g.add(dust);
  const dummy = new THREE.Object3D();
  const puff: { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number }[] = [];
  const spawnDust = (x: number, y: number, z: number, n: number): void => {
    for (let i = 0; i < n && puff.length < DUST_N; i++) {
      const a = Math.random() * Math.PI * 2;
      puff.push({ x, y, z, vx: Math.cos(a) * 2, vy: 1 + Math.random() * 2, vz: Math.sin(a) * 2, life: 0.5 });
    }
  };

  // Catch button.
  const catchBtn = document.createElement('button');
  catchBtn.type = 'button';
  catchBtn.className = 'dodge-catch';
  catchBtn.textContent = 'Catch!';
  catchBtn.style.cssText = 'position:absolute;right:calc(10px + env(safe-area-inset-right, 0px));bottom:calc(196px + env(safe-area-inset-bottom, 0px));pointer-events:auto;display:none;min-height:44px;border-radius:999px;border:none;background:#c8443a;color:#fbf4e4;font-size:15px;font-weight:700;padding:10px 20px;';
  ctx.overlay.appendChild(catchBtn);

  let view: GameView | null = null;
  let dead = false;
  let dragging = false;
  let sx = 0;
  let sy = 0;
  let dxPx = 0;
  let dyPx = 0;
  let downT = 0;
  let spaceHeld = false;
  const prevBalls: ({ x: number; z: number; t: number } | null)[] = [null, null];
  let warnHold = 0;

  const myId = (): string | null => ctx.myId();
  const myPos = (): { x: number; z: number } | null => {
    const id = myId();
    if (!id) return null;
    const p = ctx.posOf(id);
    return p ? { x: p.x, z: p.z } : null;
  };
  const myBall = (v: GameView | null): BallD | null => {
    const id = myId();
    if (!v || !id) return null;
    return ballsOf(v).find((b) => b.holder === id) ?? null;
  };
  const throwing = (v: GameView | null): boolean => !!v && !!myBall(v) && (dragging || spaceHeld);

  const aimYaw = (): number => ctx.camYaw() + dxPx * 0.005;
  const aimPower = (): number => Math.min(0.9, Math.max(0.25, Math.hypot(dxPx, dyPx) / 200));

  // Ground point under a screen tap, for quick throws at a direction.
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  function groundPoint(cx: number, cy: number): { x: number; z: number } | null {
    const me = myPos();
    if (!me) return null;
    const r = ctx.canvas.getBoundingClientRect();
    ndc.set(((cx - r.left) / Math.max(1, r.width)) * 2 - 1, -((cy - r.top) / Math.max(1, r.height)) * 2 + 1);
    ray.setFromCamera(ndc, ctx.camera);
    const o = ray.ray.origin;
    const d = ray.ray.direction;
    if (Math.abs(d.y) < 1e-4) return null;
    const t = -o.y / d.y;
    if (!(t > 0)) return null;
    return { x: o.x + d.x * t, z: o.z + d.z * t };
  }

  const throwNow = (yaw: number, power: number): void => {
    if (!view || !myBall(view)) return;
    ctx.act({ a: 'throw', yaw, power, n: 0 });
  };

  const onPointerDown = (e: PointerEvent): void => {
    if (!view || !myBall(view)) return;
    dragging = true;
    sx = e.clientX; sy = e.clientY;
    dxPx = 0; dyPx = 0;
    downT = performance.now();
  };
  const onPointerMove = (e: PointerEvent): void => {
    if (!dragging) return;
    dxPx = e.clientX - sx;
    dyPx = e.clientY - sy;
  };
  const onPointerUp = (e: PointerEvent): void => {
    if (!dragging) return;
    dragging = false;
    const me = myPos();
    const quick = performance.now() - downT < 260 && Math.hypot(e.clientX - sx, e.clientY - sy) < 14;
    if (quick && me) {
      const gp = groundPoint(e.clientX, e.clientY);
      if (gp) {
        throwNow(Math.atan2(gp.x - me.x, gp.z - me.z), 0.45);
        dxPx = 0; dyPx = 0;
        return;
      }
    }
    if (Math.hypot(dxPx, dyPx) > 18) throwNow(aimYaw(), aimPower());
    dxPx = 0; dyPx = 0;
  };
  const onKeyDown = (e: KeyboardEvent): void => {
    const tag = (document.activeElement?.tagName ?? '').toLowerCase();
    if (tag === 'input' || tag === 'textarea') return;
    if ((e.code === 'Space' || e.code === 'KeyC') && !e.repeat) {
      if (e.code === 'Space' && view && myBall(view)) {
        e.preventDefault();
        spaceHeld = true;
      }
      if (e.code === 'KeyC' && view) ctx.act({ a: 'catch' });
    }
  };
  const onKeyUp = (e: KeyboardEvent): void => {
    if (e.code === 'Space' && spaceHeld) {
      spaceHeld = false;
      throwNow(aimYaw(), 0.55);
    }
  };
  const onCatch = (): void => {
    if (view) ctx.act({ a: 'catch' });
  };
  ctx.canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  catchBtn.addEventListener('click', onCatch);

  const localWord = (): string => {
    const d = view?.data as { word?: unknown } | null;
    void d;
    return view?.engine === 'dodge' ? (ctx.def.localName || 'Queimada') : 'Queimada';
  };

  function event(ev: GameEvent): void {
    if (ev.e === 'throw') {
      try { ctx.play('throw'); } catch { /* sound must not break the scene */ }
      return;
    }
    if (ev.e === 'hit') {
      try { ctx.play('hit'); ctx.shake(0.3); } catch { /* ignore */ }
      const p = ev.id ? ctx.posOf(ev.id) : null;
      ctx.word('Out!', p ? { x: p.x, y: 2, z: p.z } : { x: 0, y: 2, z: 0 }, '#c8443a');
      if (p) spawnDust(p.x, 0.4, p.z, 10);
      return;
    }
    if (ev.e === 'fx' && ev.name === 'catch') {
      try { ctx.play('free'); ctx.shake(0.2); } catch { /* ignore */ }
      const p = ev.id ? ctx.posOf(ev.id) : null;
      ctx.word(`${localWord()}! Caught!`, p ? { x: p.x, y: 2.2, z: p.z } : { x: 0, y: 2.2, z: 0 }, '#3d7a57');
      return;
    }
  }

  let overShown = false;
  function update(v: GameView, t: number, dt: number): void {
    if (dead) return;
    view = v;
    dt = Math.min(dt, 0.1);
    if (v.phase === 'over' && !overShown) {
      overShown = true;
      const won = (v.winners ?? []).includes(myId() ?? '');
      try { ctx.play(won ? 'win' : 'lose'); } catch { /* ignore */ }
      ctx.word(won ? `${localWord()}! You win!` : 'Good game!', { x: 0, y: 3, z: 0 }, won ? '#3d7a57' : '#23395d');
    } else if (v.phase !== 'over') overShown = false;
    const bs = ballsOf(v);

    for (let i = 0; i < ballMesh.length; i++) {
      const m = ballMesh[i];
      if (!m) continue;
      const b = bs[i] ?? bs[0];
      if (!b) { m.visible = false; continue; }
      m.visible = true;
      m.position.set(b.x, Math.max(0.16, b.y), b.z);
      if (!b.holder) m.rotation.x += dt * 3;
    }

    // Preview arc while dragging.
    if (throwing(v)) {
      const me = myPos() as { x: number; z: number };
      arcPoints(me.x, me.z, aimYaw(), 0.18, aimPower(), arcArr);
      arcGeo.attributes.position.needsUpdate = true;
      arcLine.visible = true;
      try { arcLine.computeLineDistances(); } catch { /* ignore */ }
      tgtRing.visible = true;
      const lx = arcArr[(ARC_N - 1) * 3] ?? me.x;
      const lz = arcArr[(ARC_N - 1) * 3 + 2] ?? me.z;
      tgtRing.position.set(lx, 0.04, lz);
    } else {
      arcLine.visible = false;
      tgtRing.visible = false;
    }

    // Incoming warning + catch button, from ball velocity across distinct views.
    const me = myPos();
    const id = myId();
    const myTeam = id ? v.team?.[id] : undefined;
    let incoming = false;
    if (me && id && !(v.out ?? []).includes(id)) {
      for (let i = 0; i < bs.length; i++) {
        const b = bs[i];
        if (!b || b.holder || !b.flying) continue;
        if (b.thrower && myTeam && v.team?.[b.thrower] === myTeam) continue;
        const q = prevBalls[i];
        if (!q) continue;
        const dtq = t - q.t;
        if (!(dtq > 0.02)) continue;
        const vx = (b.x - q.x) / dtq;
        const vz = (b.z - q.z) / dtq;
        const sp = Math.hypot(vx, vz);
        if (sp < 2) continue;
        const dx = me.x - b.x;
        const dz = me.z - b.z;
        const tt = (dx * vx + dz * vz) / (sp * sp);
        if (!(tt > 0) || tt > 0.55) continue;
        if (Math.hypot(b.x + vx * tt - me.x, b.z + vz * tt - me.z) < 1.5) incoming = true;
      }
    }
    for (let i = 0; i < bs.length; i++) {
      const b = bs[i];
      const q = prevBalls[i];
      if (b && (!q || Math.hypot(b.x - q.x, b.z - q.z) > 0.005)) prevBalls[i] = { x: b.x, z: b.z, t };
      if (!b) prevBalls[i] = null;
    }
    const anyFlying = bs.some((b) => b && b.flying && !b.holder);
    if (!anyFlying) warnHold = 0;
    else if (incoming) warnHold = 1;
    else warnHold = Math.max(0, warnHold - dt);
    if ((incoming || warnHold > 0) && anyFlying && me) {
      warn.visible = true;
      warn.position.set(me.x, 0.04, me.z);
      const s = 1 + 0.15 * Math.sin(t * 10);
      warn.scale.set(s, 1, s);
      if (!warned) {
        warned = true;
        try { ctx.shake(0.15); ctx.play('count'); } catch { /* ignore */ }
      }
      catchBtn.style.display = 'block';
    } else {
      warn.visible = false;
      warned = false;
      catchBtn.style.display = 'none';
    }

    // Holder rings follow the balls people carry; the pick ring pulses on
    // the nearest loose ball I can reach while I hold nothing.
    for (let i = 0; i < holdRings.length; i++) {
      const ring = holdRings[i];
      if (!ring) continue;
      const b = bs[i];
      const hp = b?.holder ? ctx.posOf(b.holder) : null;
      if (hp && !(v.out ?? []).includes(b.holder as string)) {
        ring.visible = true;
        ring.position.set(hp.x, 0.035, hp.z);
        const hs = 1 + 0.12 * Math.sin(t * 5 + i);
        ring.scale.set(hs, 1, hs);
      } else ring.visible = false;
    }
    const iHold = id ? bs.some((b) => b?.holder === id) : false;
    const iOut = id ? (v.out ?? []).includes(id) : true;
    if (me && !iHold && !iOut) {
      let bx = 0;
      let bz = 0;
      let bd = 7;
      for (const b of bs) {
        if (!b || b.holder || b.flying) continue;
        const dd = Math.hypot(b.x - me.x, b.z - me.z);
        if (dd < bd) { bd = dd; bx = b.x; bz = b.z; }
      }
      if (bd < 7) {
        pickRing.visible = true;
        pickRing.position.set(bx, 0.035, bz);
        const ps = 1 + 0.2 * Math.sin(t * 6);
        pickRing.scale.set(ps, 1, ps);
      } else pickRing.visible = false;
    } else pickRing.visible = false;

    for (const [pid, role] of Object.entries(v.team ?? {})) {
      try { ctx.rigOf(pid)?.setHalo(role === 'break' ? '#f2a33a' : '#23395d'); } catch { /* ignore */ }
    }

    for (let i = puff.length - 1; i >= 0; i--) {
      const p = puff[i];
      if (!p) continue;
      p.life -= dt;
      if (p.life <= 0) { puff.splice(i, 1); continue; }
      p.vy -= 4 * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.y < 0.05) p.y = 0.05;
    }
    for (let i = 0; i < DUST_N; i++) {
      const p = puff[i];
      if (p) {
        dummy.position.set(p.x, p.y, p.z);
        const s = Math.max(0.01, p.life * 1.6);
        dummy.scale.set(s, s, s);
      } else {
        dummy.position.set(0, -5, 0);
        dummy.scale.set(0.001, 0.001, 0.001);
      }
      dummy.updateMatrix();
      dust.setMatrixAt(i, dummy.matrix);
    }
    dust.instanceMatrix.needsUpdate = true;
  }

  function hint(v: GameView): string {
    const id = myId();
    if (!id) return 'Watch the game';
    if (v.phase === 'over') return (v.winners ?? []).includes(id) ? 'You win! Play again?' : 'Good game! Play again?';
    if ((v.out ?? []).includes(id)) return 'Cemetery! Grab a loose ball and throw from here';
    if (myBall(v)) return 'Drag to aim, let go to throw. Catch button when one comes at you!';
    return 'Grab a loose ball, dodge the throws. Catch one to send the thrower out!';
  }

  function scoreLine(v: GameView): string {
    return `${ctx.def.localName || 'Queimada'} · A ${v.score?.['A'] ?? 0} – B ${v.score?.['B'] ?? 0}`;
  }

  function dispose(): void {
    dead = true;
    ctx.canvas.removeEventListener('pointerdown', onPointerDown);
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerup', onPointerUp);
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    catchBtn.removeEventListener('click', onCatch);
    catchBtn.remove();
    if (view) {
      for (const pid of Object.keys(view.team ?? {})) {
        try { ctx.rigOf(pid)?.setHalo(null); } catch { /* ignore */ }
      }
    }
    ctx.scene.remove(g);
    for (const d of disposables) {
      try { d.dispose(); } catch { /* ignore */ }
    }
  }

  return { update, event, hint, scoreLine, cam: () => null, capture: (v) => throwing(v), dispose };
};
