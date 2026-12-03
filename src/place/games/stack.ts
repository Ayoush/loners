// Stack (pittu) client art: clay tower, slingshot aiming with an exact arc,
// smash slow-mo, bursting stones, dust, head-carried stones, guide arrow.
import * as THREE from 'three';
import type { GameView } from '../../shared/protocol';
import type { ArtCtx, GameArt } from './types';
import { arcPoints, landing } from '../../shared/games/ballistics';

const ARC_N = 24;
const DUST_N = 120;

interface StoneD {
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  burst: boolean; burstT: number;
}

function smashWordOf(v: GameView): string {
  const d = v.data as { smashWord?: unknown } | null;
  const w = typeof d?.smashWord === 'string' && d.smashWord ? d.smashWord : 'Pittu';
  return `${w}!`;
}

export const make = (ctx: ArtCtx): GameArt => {
  const g = new THREE.Group();
  ctx.scene.add(g);
  const disposables: { dispose(): void }[] = [];
  const track = <T extends { dispose(): void }>(o: T): T => (disposables.push(o), o);

  const clay = (c: string, r = 0.7): THREE.MeshStandardMaterial =>
    track(new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: 0 }));
  const stoneCols = ['#d9c6a5', '#c9b088', '#e4d4b4', '#cbb28e', '#dcc9a4', '#c4a87e', '#e0cda6'];

  // Chalk ring around the stack spot.
  const ringGeo = track(new THREE.RingGeometry(1.15, 1.32, 48));
  ringGeo.rotateX(-Math.PI / 2);
  const chalk = new THREE.Mesh(ringGeo, track(new THREE.MeshBasicMaterial({ color: '#fbf4e4', transparent: true, opacity: 0.75, depthWrite: false })));
  chalk.position.y = 0.02;
  chalk.renderOrder = 2;
  g.add(chalk);

  // Seven flat clay stones, biggest at the bottom.
  const stones: THREE.Mesh[] = [];
  for (let i = 0; i < 7; i++) {
    const r = 0.45 - i * 0.035;
    const m = new THREE.Mesh(track(new THREE.CylinderGeometry(r, r * 1.06, 0.15, 18)), clay(stoneCols[i % stoneCols.length] as string, 0.8));
    m.position.y = 0.08 + i * 0.15;
    m.castShadow = true;
    g.add(m);
    stones.push(m);
  }
  const sd: StoneD[] = stones.map(() => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, burst: false, burstT: 0 }));

  // The ball + its trail.
  const ball = new THREE.Mesh(track(new THREE.SphereGeometry(0.13, 18, 12)), clay('#c8443a', 0.5));
  ball.castShadow = true;
  g.add(ball);
  const trailPts = new Float32Array(40 * 3);
  const trailGeo = track(new THREE.BufferGeometry());
  trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPts, 3));
  const trail = new THREE.Line(trailGeo, track(new THREE.LineBasicMaterial({ color: '#c8443a', transparent: true, opacity: 0.55 })));
  trail.frustumCulled = false;
  g.add(trail);
  let trailN = 0;

  // Aiming arc + landing ring.
  const arcArr = new Float32Array(ARC_N * 3);
  const arcGeo = track(new THREE.BufferGeometry());
  arcGeo.setAttribute('position', new THREE.BufferAttribute(arcArr, 3));
  const arcLine = new THREE.Line(arcGeo, track(new THREE.LineDashedMaterial({ color: '#23395d', dashSize: 0.18, gapSize: 0.13, transparent: true, opacity: 0.95 })));
  arcLine.frustumCulled = false;
  arcLine.visible = false;
  g.add(arcLine);
  const landGeo = track(new THREE.RingGeometry(0.4, 0.55, 32));
  landGeo.rotateX(-Math.PI / 2);
  const landMat = track(new THREE.MeshBasicMaterial({ color: '#fbf4e4', transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide }));
  const landRing = new THREE.Mesh(landGeo, landMat);
  landRing.visible = false;
  landRing.renderOrder = 3;
  g.add(landRing);

  // Guide arrow for runners + shrinking target ring.
  const arrow = new THREE.Mesh(track(new THREE.ConeGeometry(0.22, 0.7, 12)), track(new THREE.MeshBasicMaterial({ color: '#f2a33a' })));
  arrow.rotation.x = Math.PI / 2;
  arrow.visible = false;
  g.add(arrow);
  // Gold ring under whoever must act: the thrower at the break, the ball
  // holder in the rebuild. Everyone sees whose go it is.
  const turnRing = new THREE.Mesh(track(new THREE.RingGeometry(0.55, 0.72, 32)), track(new THREE.MeshBasicMaterial({ color: '#f2a33a', transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide })));
  turnRing.rotation.x = -Math.PI / 2;
  turnRing.position.y = 0.035;
  turnRing.renderOrder = 3;
  turnRing.visible = false;
  g.add(turnRing);
  let prevTurn: string | null = null;
  let prevHolder: string | null = null;
  const ballTgt = new THREE.Vector3();
  const tgtGeo = track(new THREE.RingGeometry(0.9, 1.05, 40));
  tgtGeo.rotateX(-Math.PI / 2);
  const tgtRing = new THREE.Mesh(tgtGeo, track(new THREE.MeshBasicMaterial({ color: '#f2a33a', transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide })));
  tgtRing.position.y = 0.03;
  tgtRing.renderOrder = 3;
  g.add(tgtRing);

  // Dust puffs.
  const dustGeo = track(new THREE.SphereGeometry(0.09, 6, 5));
  const dustMat = track(new THREE.MeshBasicMaterial({ color: '#d9c6a5', transparent: true, opacity: 0.85 }));
  const dust = new THREE.InstancedMesh(dustGeo, dustMat, DUST_N);
  dust.frustumCulled = false;
  dust.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  g.add(dust);
  const dummy = new THREE.Object3D();
  const puff: { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number }[] = [];
  const spawnDust = (x: number, y: number, z: number, n: number, spread: number): void => {
    for (let i = 0; i < n && puff.length < DUST_N; i++) {
      const a = Math.random() * Math.PI * 2;
      puff.push({ x, y, z, vx: Math.cos(a) * spread * (0.4 + Math.random() * 0.6), vy: 1 + Math.random() * 2, vz: Math.sin(a) * spread * (0.4 + Math.random() * 0.6), life: 0.5 + Math.random() * 0.4 });
    }
  };

  // Head stones for carriers (one marker per stone, parked on heads).
  const carryMesh: THREE.Mesh[] = [];
  for (let i = 0; i < 7; i++) {
    const m = new THREE.Mesh(track(new THREE.CylinderGeometry(0.3, 0.32, 0.1, 12)), clay(stoneCols[i % stoneCols.length] as string, 0.8));
    m.visible = false;
    g.add(m);
    carryMesh.push(m);
  }

  // Dock: centred above the chat like the other games, so touch and
  // keyboard users share one Throw button, power meter, nudges and Pass.
  // The round bar carries the throws count; nothing lives at the edge.
  const dock = document.createElement('div');
  dock.className = 'stack-dock';
  dock.style.cssText = 'position:absolute;left:50%;transform:translateX(-50%);bottom:calc(84px + env(safe-area-inset-bottom, 0px));width:min(460px,calc(100% - 24px));display:none;flex-direction:column;gap:8px;pointer-events:none;';
  const dockMedia = document.createElement('style');
  dockMedia.textContent = '@media (max-width:720px){.stack-dock{bottom:140px !important;}}';
  document.head.appendChild(dockMedia);
  const meter = document.createElement('div');
  meter.style.cssText = 'height:14px;border-radius:7px;background:rgba(23,33,43,.35);position:relative;overflow:hidden;';
  const meterFill = document.createElement('div');
  meterFill.style.cssText = 'position:absolute;inset:0;background:linear-gradient(to right,#3d7a57,#f2a33a 60%,#c8443a);transform-origin:left;transform:scaleX(0);';
  meter.appendChild(meterFill);
  const row = document.createElement('div');
  row.style.cssText = 'display:flex;gap:10px;';
  function dockBtn(text: string): HTMLButtonElement {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = text;
    b.style.cssText = 'min-height:52px;min-width:52px;border-radius:14px;border:1px solid rgba(23,33,43,.12);background:#fbf4e4;color:#17212b;font-size:22px;font-weight:700;pointer-events:auto;';
    row.appendChild(b);
    return b;
  }
  const nudgeL = dockBtn('◀');
  nudgeL.setAttribute('aria-label', 'Aim left');
  const throwBtn = dockBtn('Throw');
  throwBtn.style.cssText += 'flex:1;background:#c8443a;color:#fbf4e4;font-size:19px;';
  throwBtn.setAttribute('aria-label', 'Hold to charge the throw, let go to throw');
  const nudgeR = dockBtn('▶');
  nudgeR.setAttribute('aria-label', 'Aim right');
  const passBtn = dockBtn('Pass');
  passBtn.style.cssText += 'font-size:15px;';
  dock.append(meter, row);
  ctx.overlay.appendChild(dock);
  let heldL = false;
  let heldR = false;

  let view: GameView | null = null;
  let dead = false;
  let slowT = 0;
  let wobT = 0;

  // Aiming state.
  let dragging = false;
  let sx = 0;
  let sy = 0;
  let dxPx = 0;
  let dyPx = 0;
  let spaceCharge = false;
  let chargeT = 0;
  let chargeDir = 1;
  let aimOff = 0;
  let downT = 0;
  const keys = new Set<string>();

  const myId = (): string | null => ctx.myId();
  const myPos = (): { x: number; z: number } | null => {
    const id = myId();
    if (!id) return null;
    const p = ctx.posOf(id);
    return p ? { x: p.x, z: p.z } : null;
  };
  const isMyBreakThrow = (v: GameView | null): boolean =>
    !!v && v.phase === 'break' && v.thrower !== null && v.thrower === myId();
  const isMyGuardThrow = (v: GameView | null): boolean =>
    !!v && v.phase === 'play' && !!myId() && v.ball?.holder === myId();
  const aiming = (): boolean => {
    if (!view || !myPos()) return false;
    return (isMyBreakThrow(view) || isMyGuardThrow(view)) && (dragging || spaceCharge);
  };

  const baseYaw = (): number => {
    const me = myPos();
    if (!me) return ctx.camYaw();
    if (view && view.phase === 'break') return Math.atan2(0 - me.x, 0 - me.z);
    return ctx.camYaw();
  };
  const aim = (): { yaw: number; power: number; pitch: number } => {
    const yaw = baseYaw() + dxPx * 0.004 + aimOff;
    const power = spaceCharge ? chargeT : Math.min(1, Math.hypot(dxPx, dyPx) / 220);
    const pitch = Math.min(0.95, Math.max(0.08, 0.3 + -dyPx * 0.003 + (spaceCharge ? chargeT * 0.1 : 0)));
    return { yaw, power: Math.max(0.08, power), pitch };
  };

  const throwNow = (): void => {
    const me = myPos();
    if (!view || !me) return;
    if (!isMyBreakThrow(view) && !isMyGuardThrow(view)) return;
    const a = aim();
    ctx.act({ a: 'throw', yaw: a.yaw, power: a.power, n: a.pitch });
  };

  const onPointerDown = (e: PointerEvent): void => {
    if (!view || !myPos()) return;
    if (!isMyBreakThrow(view) && !isMyGuardThrow(view)) return;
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
    const quick = performance.now() - downT < 260 && Math.hypot(e.clientX - sx, e.clientY - sy) < 14;
    if (quick && view && isMyGuardThrow(view)) {
      const tap = quickTarget(e.clientX, e.clientY);
      if (tap) {
        ctx.act({ a: 'throw', yaw: tap.yaw, power: tap.power, n: 0.15 });
        dxPx = 0; dyPx = 0;
        return;
      }
    }
    if (Math.hypot(dxPx, dyPx) > 18) throwNow();
    dxPx = 0; dyPx = 0;
  };
  const projV = new THREE.Vector3();
  // A quick tap on a runner lobs at them with a lead, like the engine's own aim.
  function quickTarget(cx: number, cy: number): { yaw: number; power: number } | null {
    const me = myPos();
    if (!me || !view) return null;
    const r = ctx.canvas.getBoundingClientRect();
    let bestId: string | null = null;
    let bestPx = 60;
    for (const [id, role] of Object.entries(view.team ?? {})) {
      if (id === myId() || role !== 'break' || (view.out ?? []).includes(id)) continue;
      const p = ctx.posOf(id);
      if (!p) continue;
      projV.set(p.x, 1.2, p.z).project(ctx.camera);
      if (projV.z > 1) continue;
      const px = (projV.x * 0.5 + 0.5) * r.width + r.left;
      const py = (-projV.y * 0.5 + 0.5) * r.height + r.top;
      const d = Math.hypot(px - cx, py - cy);
      if (d < bestPx) { bestPx = d; bestId = id; }
    }
    if (!bestId) return null;
    const p = ctx.posOf(bestId);
    if (!p) return null;
    const d = Math.hypot(p.x - me.x, p.z - me.z);
    const power = Math.min(0.8, Math.max(0.2, (d - 1.5) / 14));
    // The server snaps near-aims onto the runner with a lead; straight at them is enough.
    return { yaw: Math.atan2(p.x - me.x, p.z - me.z), power };
  }
  const onKeyDown = (e: KeyboardEvent): void => {
    const tag = (document.activeElement?.tagName ?? '').toLowerCase();
    if (tag === 'input' || tag === 'textarea') return;
    if (e.code === 'Space' && !e.repeat && !spaceCharge) {
      if (!view || (!isMyBreakThrow(view) && !isMyGuardThrow(view))) return;
      e.preventDefault();
      spaceCharge = true;
      chargeT = 0;
      chargeDir = 1;
    }
    if (e.code === 'KeyA' || e.code === 'KeyD' || e.code === 'ArrowLeft' || e.code === 'ArrowRight') keys.add(e.code);
  };
  const onKeyUp = (e: KeyboardEvent): void => {
    if (e.code === 'Space' && spaceCharge) {
      spaceCharge = false;
      throwNow();
    }
    keys.delete(e.code);
  };
  const onPass = (): void => {
    if (view && isMyGuardThrow(view)) ctx.play('click');
    if (view && isMyGuardThrow(view)) ctx.act({ a: 'pass' });
  };
  // The dock Throw button charges exactly like holding Space; the nudge
  // buttons turn like A/D for touch users.
  const onThrowDown = (e: PointerEvent): void => {
    e.preventDefault();
    if (spaceCharge || !view || (!isMyBreakThrow(view) && !isMyGuardThrow(view)) || !myPos()) return;
    spaceCharge = true;
    chargeT = 0;
    chargeDir = 1;
  };
  const onThrowUp = (): void => {
    if (!spaceCharge) return;
    spaceCharge = false;
    throwNow();
  };
  throwBtn.addEventListener('pointerdown', onThrowDown);
  throwBtn.addEventListener('pointerup', onThrowUp);
  throwBtn.addEventListener('pointercancel', onThrowUp);
  nudgeL.addEventListener('pointerdown', () => { heldL = true; });
  nudgeL.addEventListener('pointerup', () => { heldL = false; });
  nudgeL.addEventListener('pointercancel', () => { heldL = false; });
  nudgeL.addEventListener('pointerleave', () => { heldL = false; });
  nudgeR.addEventListener('pointerdown', () => { heldR = true; });
  nudgeR.addEventListener('pointerup', () => { heldR = false; });
  nudgeR.addEventListener('pointercancel', () => { heldR = false; });
  nudgeR.addEventListener('pointerleave', () => { heldR = false; });
  ctx.canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  passBtn.addEventListener('click', onPass);

  function event(ev: import('../../shared/protocol').GameEvent): void {
    if (ev.e === 'throw') {
      trailN = 0;
      try { ctx.play('throw'); } catch { /* sound must not break the scene */ }
      return;
    }
    if (ev.e === 'smash') {
      slowT = 0.35;
      for (let i = 0; i < stones.length; i++) {
        const d = sd[i];
        if (!d) continue;
        const a = Math.random() * Math.PI * 2;
        d.burst = true;
        d.burstT = 0;
        d.x = stones[i]?.position.x ?? 0;
        d.y = stones[i]?.position.y ?? 0.5;
        d.z = stones[i]?.position.z ?? 0;
        d.vx = Math.cos(a) * (2 + Math.random() * 3);
        d.vy = 3 + Math.random() * 3.5;
        d.vz = Math.sin(a) * (2 + Math.random() * 3);
      }
      spawnDust(0, 0.3, 0, 40, 3);
      try { ctx.play('smash'); ctx.shake(0.55); } catch { /* ignore */ }
      ctx.word(smashWordOf(view as GameView), { x: 0, y: 2.6, z: 0 }, '#c8443a');
      return;
    }
    if (ev.e === 'fx' && ev.name === 'near') {
      wobT = 0.6;
      try { ctx.play('whoosh'); } catch { /* ignore */ }
      ctx.word('Aah!', { x: 0, y: 2, z: 0 }, '#23395d');
      return;
    }
    if (ev.e === 'fx' && ev.name === 'miss') {
      ctx.word('Miss', { x: 0, y: 1.6, z: 0 }, '#23395d');
      return;
    }
    if (ev.e === 'place') {
      try { ctx.play('place'); } catch { /* ignore */ }
      spawnDust(0, 0.4, 0, 8, 1);
      return;
    }
    if (ev.e === 'pittu') {
      try { ctx.play('pittu'); ctx.shake(0.35); } catch { /* ignore */ }
      ctx.word(smashWordOf(view as GameView), { x: 0, y: 3, z: 0 }, '#c8443a');
      spawnDust(0, 1, 0, 50, 3.5);
      return;
    }
    if (ev.e === 'hit') {
      try { ctx.play('hit'); ctx.shake(0.3); } catch { /* ignore */ }
      const p = ev.id ? ctx.posOf(ev.id) : null;
      ctx.word('Out!', p ? { x: p.x, y: 2, z: p.z } : { x: 0, y: 2, z: 0 }, '#c8443a');
      return;
    }
    if (ev.e === 'fx' && ev.name === 'pass') {
      try { ctx.play('click'); } catch { /* ignore */ }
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
      ctx.word(won ? 'You win!' : 'Good game!', { x: 0, y: 3, z: 0 }, won ? '#3d7a57' : '#23395d');
    } else if (v.phase !== 'over') overShown = false;
    if (keys.has('KeyA') || keys.has('ArrowLeft') || heldL) aimOff -= dt * 1.1;
    if (keys.has('KeyD') || keys.has('ArrowRight') || heldR) aimOff += dt * 1.1;
    if (spaceCharge) {
      chargeT += chargeDir * dt * 1.4;
      if (chargeT > 1) { chargeT = 1; chargeDir = -1; }
      if (chargeT < 0) { chargeT = 0; chargeDir = 1; }
    }
    if (slowT > 0) slowT -= dt;
    if (wobT > 0) wobT -= dt;

    // Stones: stacked, scattered, or bursting.
    const data = v.data as { sub?: string } | null;
    const scattered = data?.sub === 'rebuild' || v.phase === 'play';
    for (let i = 0; i < stones.length; i++) {
      const m = stones[i];
      const d = sd[i];
      if (!m || !d) continue;
      if (d.burst) {
        d.burstT += dt;
        d.vy -= 9.8 * dt;
        d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt;
        if (d.y < 0.1) { d.y = 0.1; d.vy = -d.vy * 0.4; d.vx *= 0.7; d.vz *= 0.7; }
        m.position.set(d.x, d.y, d.z);
        m.rotation.x += dt * 4;
        m.rotation.z += dt * 3;
        if (d.burstT > 1.3) { d.burst = false; m.rotation.set(0, i * 0.7, 0); }
        continue;
      }
      const st = v.stones?.[i];
      if (!st) { m.visible = false; continue; }
      m.visible = true;
      if (st.by) { m.visible = false; continue; }
      if (st.placed && !scattered) {
        const sc = 1 - i * 0.06;
        m.position.set(0, 0.08 + i * 0.15, 0);
        m.scale.set(sc, 1, sc);
      } else if (!st.placed) {
        const sc = 1 - i * 0.06;
        const dx = st.x - m.position.x;
        const dz = st.z - m.position.z;
        m.position.x += dx * Math.min(1, dt * 6);
        m.position.z += dz * Math.min(1, dt * 6);
        m.position.y = 0.08;
        m.scale.set(sc, 1, sc);
      } else {
        const placed = v.stones?.filter((s) => s.placed) ?? [];
        const k = placed.indexOf(st);
        m.position.set(0, 0.08 + Math.max(0, k) * 0.15, 0);
        m.scale.set(1 - i * 0.06, 1, 1 - i * 0.06);
      }
    }
    g.rotation.z = wobT > 0 ? Math.sin(t * 28) * 0.05 * (wobT / 0.6) : 0;

    // Ball follows the view; trail while it flies. Held balls rest in the
    // carrier's hand, off to the side, never balanced on the head. Loose and
    // flying balls ease toward the 10 Hz server snapshots instead of jumping.
    if (v.ball) {
      ball.visible = true;
      if (v.ball.holder) {
        const hp = ctx.posOf(v.ball.holder);
        if (hp) ball.position.set(hp.x + 0.38, hp.y + 1.02, hp.z + 0.08);
        else ball.position.set(v.ball.x, Math.max(0.13, v.ball.y), v.ball.z);
      } else {
        ballTgt.set(v.ball.x, Math.max(0.13, v.ball.y), v.ball.z);
        if (ball.position.distanceToSquared(ballTgt) > 16) ball.position.copy(ballTgt);
        else ball.position.lerp(ballTgt, Math.min(1, dt * 10));
      }
      if (!v.ball.holder) {
        if (trailN < 40) {
          trailPts[trailN * 3] = v.ball.x;
          trailPts[trailN * 3 + 1] = Math.max(0.15, v.ball.y);
          trailPts[trailN * 3 + 2] = v.ball.z;
          trailN++;
        } else {
          trailPts.copyWithin(0, 3);
          trailPts[39 * 3] = v.ball.x;
          trailPts[39 * 3 + 1] = Math.max(0.15, v.ball.y);
          trailPts[39 * 3 + 2] = v.ball.z;
        }
        trailGeo.setDrawRange(0, trailN);
        trailGeo.attributes.position.needsUpdate = true;
        trail.visible = trailN > 1;
      } else {
        trail.visible = false;
        trailN = 0;
      }
    } else ball.visible = false;

    // Live arc + landing ring while aiming.
    if (aiming()) {
      const me = myPos() as { x: number; z: number };
      const a = aim();
      arcPoints(me.x, me.z, a.yaw, a.pitch, a.power, arcArr);
      arcGeo.attributes.position.needsUpdate = true;
      arcLine.visible = true;
      try { arcLine.computeLineDistances(); } catch { /* ignore */ }
      const land = landing(me.x, me.z, a.yaw, a.pitch, a.power);
      landRing.visible = true;
      landRing.position.set(land.x, 0.04, land.z);
      landMat.color.set(land.hitStack ? '#3d7a57' : '#fbf4e4');
      const s = 1 + 0.08 * Math.sin(t * 6);
      landRing.scale.set(s, 1, s);
      // Aim readout for scripted checks: whether the ring is green now.
      dock.dataset.aim = land.hitStack ? 'hit' : 'miss';
    } else {
      arcLine.visible = false;
      landRing.visible = false;
      dock.removeAttribute('data-aim');
    }

    // Carried stones ride on heads.
    for (let i = 0; i < carryMesh.length; i++) {
      const cm = carryMesh[i];
      const st = v.stones?.[i];
      if (!cm) continue;
      if (st && st.by) {
        const p = ctx.posOf(st.by);
        if (p) {
          cm.visible = true;
          cm.position.set(p.x, 2.05 + Math.sin(t * 2 + i) * 0.03, p.z);
          continue;
        }
      }
      cm.visible = false;
    }

    // Runner arrow: nearest free stone, then the stack.
    const me = myPos();
    const meId = myId();
    const iBreak = !!meId && (v.team?.[meId] === 'break') && v.phase === 'play' && !(v.out ?? []).includes(meId);
    if (iBreak && me) {
      const carried = (v.stones ?? []).some((s) => s.by === meId);
      let tx = 0;
      let tz = 0;
      if (!carried) {
        let bd = Infinity;
        for (const s of v.stones ?? []) {
          if (s.placed || s.by) continue;
          const d = Math.hypot(s.x - me.x, s.z - me.z);
          if (d < bd) { bd = d; tx = s.x; tz = s.z; }
        }
        if (bd === Infinity) { tx = 0; tz = 0; }
      }
      arrow.visible = true;
      const dx = tx - me.x;
      const dz = tz - me.z;
      const d = Math.max(0.01, Math.hypot(dx, dz));
      arrow.position.set(me.x + (dx / d) * 1.1, 0.25 + 0.08 * Math.sin(t * 5), me.z + (dz / d) * 1.1);
      arrow.rotation.z = -Math.atan2(dx, dz);
    } else arrow.visible = false;

    // Target ring shrinks as stones land.
    const placed = (v.stones ?? []).filter((s) => s.placed).length;
    tgtRing.visible = v.phase === 'play';
    const tr = 0.4 + 1.3 * (1 - placed / 7);
    tgtRing.scale.set(tr, 1, tr);

    // Dust.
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
        const s = Math.max(0.01, p.life * 1.4);
        dummy.scale.set(s, s, s);
      } else {
        dummy.position.set(0, -5, 0);
        dummy.scale.set(0.001, 0.001, 0.001);
      }
      dummy.updateMatrix();
      dust.setMatrixAt(i, dummy.matrix);
    }
    dust.instanceMatrix.needsUpdate = true;

    // Dock for my throws; Pass only while I hold the ball as a guard.
    const myThrow = isMyBreakThrow(v) || isMyGuardThrow(v);
    dock.style.display = myThrow ? 'flex' : 'none';
    passBtn.style.display = isMyGuardThrow(v) ? '' : 'none';
    const pw = spaceCharge ? chargeT : Math.min(1, Math.hypot(dxPx, dyPx) / 220);
    meterFill.style.transform = `scaleX(${pw.toFixed(3)})`;

    // Turn ring under whoever must act, and a click when that becomes me.
    const acte = v.phase === 'break' ? v.turn : (v.ball?.holder ?? null);
    const holder = v.ball?.holder ?? null;
    if (acte !== prevTurn || holder !== prevHolder) {
      if (acte !== null && acte === myId() && (v.phase === 'break' || v.phase === 'play')) {
        try { ctx.play('click'); } catch { /* ignore */ }
      }
      prevTurn = acte;
      prevHolder = holder;
    }
    const ap = acte && (v.phase === 'break' || v.phase === 'play') && !(v.out ?? []).includes(acte) ? ctx.posOf(acte) : null;
    if (ap) {
      turnRing.visible = true;
      turnRing.position.set(ap.x, 0.035, ap.z);
      const as = 1 + 0.12 * Math.sin(t * 5);
      turnRing.scale.set(as, 1, as);
    } else turnRing.visible = false;

    // Team halos.
    for (const [id, role] of Object.entries(v.team ?? {})) {
      try { ctx.rigOf(id)?.setHalo(role === 'break' ? '#f2a33a' : '#23395d'); } catch { /* ignore */ }
    }
  }

  function hint(v: GameView): string {
    const id = myId();
    if (!id) return 'Watch the game';
    if (v.phase === 'over') return (v.winners ?? []).includes(id) ? 'You win! Play again?' : 'Good game! Play again?';
    if (v.thrower === id && v.phase === 'break') return 'Drag back to aim, let go to throw. Green ring means it hits!';
    if (v.ball?.holder === id) return 'Drag to throw at a runner, tap them to lob, or Pass';
    if (v.phase === 'break') return 'Watch the throw…';
    if ((v.team?.[id] === 'break')) return (v.out ?? []).includes(id) ? 'You are out. Cheer your team!' : 'Carry stones to the pile. Dodge the ball!';
    return 'Grab the ball and hit a runner!';
  }

  function scoreLine(v: GameView): string {
    const d = v.data as { mini?: number } | null;
    const mini = typeof d?.mini === 'number' ? Math.min(d.mini + 1, 4) : v.round;
    const teams = `A ${v.score?.['A'] ?? 0} – B ${v.score?.['B'] ?? 0}`;
    // Throws live in the bar as three ball icons; nothing at the edge.
    if (v.phase === 'break') {
      const t = Math.max(0, Math.min(3, v.tries));
      return `${teams} · Throws: ${'●'.repeat(t)}${'○'.repeat(3 - t)}`;
    }
    return `Rd ${mini}/4 · ${teams}`;
  }

  // Over the shoulder while I throw: 0.9 m right, 1.5 m up, 2.4 m back.
  function cam(v: GameView): { pos: THREE.Vector3; look: THREE.Vector3; fov?: number } | null {
    if (!isMyBreakThrow(v)) return null;
    const me = myPos();
    if (!me) return null;
    const yaw = Math.atan2(0 - me.x, 0 - me.z);
    const fx = Math.sin(yaw), fz = Math.cos(yaw);
    const rx = -fz, rz = fx;
    const zoom = slowT > 0 ? 0.5 : 0;
    return {
      pos: new THREE.Vector3(me.x - fx * (2.4 - zoom) + rx * 0.9, 1.5 - zoom * 0.3, me.z - fz * (2.4 - zoom) + rz * 0.9),
      look: new THREE.Vector3(0, 0.9, 0),
      fov: 48 - (slowT > 0 ? 8 : 0),
    };
  }

  function capture(v: GameView): boolean {
    return aiming() && !!(v.phase === 'break' || v.phase === 'play');
  }

  function dispose(): void {
    dead = true;
    ctx.canvas.removeEventListener('pointerdown', onPointerDown);
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerup', onPointerUp);
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    throwBtn.removeEventListener('pointerdown', onThrowDown);
    throwBtn.removeEventListener('pointerup', onThrowUp);
    throwBtn.removeEventListener('pointercancel', onThrowUp);
    passBtn.removeEventListener('click', onPass);
    dock.remove();
    dockMedia.remove();
    if (view) {
      for (const id of Object.keys(view.team ?? {})) {
        try { ctx.rigOf(id)?.setHalo(null); } catch { /* ignore */ }
      }
    }
    ctx.scene.remove(g);
    for (const d of disposables) {
      try { d.dispose(); } catch { /* ignore */ }
    }
  }

  return { update, event, hint, scoreLine, cam, capture, aiming: (v: GameView) => isMyBreakThrow(v) || aiming(), dispose };
};
