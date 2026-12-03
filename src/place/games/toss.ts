// Toss client art: clay lane around one centre target, a live dotted preview
// from the shared sims, and drag-back to throw. Marble mode gets glass swirl
// marbles replaying the server paths; pins mode gets the gorodki town square.
import * as THREE from 'three';
import type { GameView } from '../../shared/protocol';
import type { GameArt, MakeArt } from './types';
import { arcPoints, MARBLE_R, MARBLE_RAD, PINS_FAR, predictLanding, simBoule, simPins } from '../../shared/games/tossphys.ts';
import { laneOf, targetOf, type TossMode } from '../../shared/games/toss.ts';
import { boulePreview, makeBouleKit, makeDots, makeMarbleKit, makePinsKit, marblePreview, startReplay, replayAt, type Replay } from './toss-shots.ts';

const CHEER: Record<TossMode, string[]> = {
  pitch: ['好！', '中了！'],
  bag: ['Nice!', 'In the hole!'],
  marble: ['Boa!', 'Dentro!'],
  pins: ['Точно!', 'Сбиты!'],
  petanque: ['Bien joué!', 'Carreau!'],
};

function clay(color: string, rough = 0.7): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0 });
}

// Glass marble and gorodki town kits live in toss-shots.ts; the review
// replay below steps the exact server paths from the shared sims.

interface TossData {
  order: string[]; turnIdx: number;
  turnLeft?: number; // seconds before the engine throws for an idle player
  totals: Record<string, number>;
  last: { by: string; yaw: number; power: number; pitch: number; score: number; lx: number; lz: number } | null;
  detail?: {
    marble?: {
      R: number; targets: { x: number; z: number; live: boolean }[];
      shooters: Record<string, { x: number; z: number }>;
      shots: number;
      lastPaths: {
        shooter: { x: number; z: number }[]; targets: { x: number; z: number }[][];
        order: number[];
      } | null;
      hits: { x: number; z: number }[];
    };
    boule?: {
      jack: { x: number; z: number } | null;
      boules: Record<string, { x: number; z: number }[]>;
      thrown: number;
      lastPath: { x: number; z: number }[] | null;
      hits: { x: number; z: number }[];
    };
    pins?: {
      half: number; figs: string[];
      each: Record<string, {
        fig: number; pins: { x: number; z: number; live: boolean }[];
        throws: number; cleared: number; line: string;
      }>;
      dist: number; lastBat: { x: number; z: number }[] | null;
      lastPins: { x: number; z: number }[][] | null; lastOrder: number[];
      hits: { x: number; z: number }[];
    };
  };
}

export const make: MakeArt = (ctx): GameArt => {
  const g = new THREE.Group();
  ctx.scene.add(g);
  const disposables: { dispose(): void }[] = [];
  const track = <T extends { dispose(): void }>(t: T): T => (disposables.push(t), t);

  // Chalk ring + lane pads.
  const ringGeo = track(new THREE.RingGeometry(11.4, 11.7, 64));
  const ring = new THREE.Mesh(ringGeo, track(new THREE.MeshBasicMaterial({ color: 0xfbf4e4, transparent: true, opacity: 0.55, side: THREE.DoubleSide })));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.02;
  g.add(ring);

  const mode = ((ctx.def.opts as Record<string, unknown>).mode as TossMode) || 'pitch';
  const target = targetOf();
  if (mode === 'pitch') {
    const vase = new THREE.Group();
    const body = new THREE.Mesh(track(new THREE.CylinderGeometry(0.32, 0.2, 0.9, 18)), clay('#8a5a3b'));
    body.position.y = 0.45; vase.add(body);
    const mouth = new THREE.Mesh(track(new THREE.TorusGeometry(0.3, 0.06, 10, 20)), track(new THREE.MeshStandardMaterial({ color: 0xb08d57, roughness: 0.35, metalness: 0.7 })));
    mouth.rotation.x = Math.PI / 2; mouth.position.y = 0.92; vase.add(mouth);
    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(track(new THREE.TorusGeometry(0.12, 0.035, 8, 14, Math.PI)), track(new THREE.MeshStandardMaterial({ color: 0xb08d57, roughness: 0.35, metalness: 0.7 })));
      ear.position.set(s * 0.36, 0.62, 0); ear.rotation.z = s * -Math.PI / 2; vase.add(ear);
    }
    vase.position.set(target.x, 0, target.z);
    g.add(vase);
  } else if (mode === 'bag') {
    const board = new THREE.Mesh(track(new THREE.BoxGeometry(1.6, 0.12, 2.6)), clay('#a5713f'));
    board.position.set(target.x, 0.35, target.z - 0.4); board.rotation.x = -0.22;
    g.add(board);
    const hole = new THREE.Mesh(track(new THREE.RingGeometry(0.22, 0.3, 20)), track(new THREE.MeshBasicMaterial({ color: 0x2b1d12, side: THREE.DoubleSide })));
    hole.position.set(target.x, 0.62, target.z - 1.1); hole.rotation.x = -Math.PI / 2 + 0.22;
    g.add(hole);
  } else if (mode === 'marble') {
    const ringM = new THREE.Mesh(track(new THREE.RingGeometry(MARBLE_R - 0.045, MARBLE_R + 0.045, 64)), clay('#fbf4e4', 0.9));
    ringM.rotation.x = -Math.PI / 2; ringM.position.set(target.x, 0.02, target.z);
    g.add(ringM);
  } else if (mode === 'petanque') {
    // The boule kit builds the gravel court itself below.
  } else {
    const mkBar = (w: number, d: number, x: number, z: number): void => {
      const bar = new THREE.Mesh(track(new THREE.BoxGeometry(w, 0.06, d)), clay('#fbf4e4', 0.85));
      bar.position.set(x, 0.03, z);
      g.add(bar);
    };
    mkBar(2.2, 0.1, 0, -1.05); mkBar(2.2, 0.1, 0, 1.05);
    mkBar(0.1, 2.2, -1.05, 0); mkBar(0.1, 2.2, 1.05, 0);
  }

  // Glass marbles (7 targets + one shooter per seat) and the gorodki town
  // (5 pins + the tumbling bat) for their modes.
  const marbleKit = mode === 'marble' ? makeMarbleKit(g, track) : null;
  const marbleMeshes = marbleKit?.targets ?? [];
  const shooterMesh = (id: string): THREE.Mesh | null => marbleKit?.shooter(id) ?? null;
  const bouleKit = mode === 'petanque' ? makeBouleKit(g, track, clay) : null;
  const pinsKit = mode === 'pins' ? makePinsKit(g, track, clay) : null;
  const pinMeshes = pinsKit?.pins ?? [];
  const batMesh = pinsKit?.bat ?? null;

  // Dotted preview + landing ring + flying projectile (pitch/bag).
  const dotField = makeDots(g, track);
  const dots = dotField.dots;
  const landRing = new THREE.Mesh(track(new THREE.RingGeometry(0.3, 0.42, 24)), track(new THREE.MeshBasicMaterial({ color: 0x3d7a57, transparent: true, opacity: 0.9, side: THREE.DoubleSide })));
  landRing.rotation.x = -Math.PI / 2; landRing.position.y = 0.03; landRing.visible = false;
  g.add(landRing);
  const ball = new THREE.Mesh(track(new THREE.SphereGeometry(0.13, 14, 14)), clay('#c8443a', 0.5));
  ball.visible = mode === 'pitch' || mode === 'bag';
  g.add(ball);

  // Dust puffs (one instanced set, capped).
  const P = 120;
  const puffGeo = track(new THREE.SphereGeometry(0.09, 6, 6));
  const puffMat = track(new THREE.MeshBasicMaterial({ color: 0xd9c9a8, transparent: true, opacity: 0.85 }));
  const puffs = new THREE.InstancedMesh(puffGeo, puffMat, P);
  puffs.count = 0; puffs.frustumCulled = false;
  g.add(puffs);
  const puffVel: THREE.Vector3[] = [];
  const puffLife: number[] = [];
  const dummy = new THREE.Object3D();
  function burst(x: number, y: number, z: number, n = 14, spread = 2.2): void {
    for (let i = 0; i < n; i++) {
      const k = (puffs.count) % P;
      dummy.position.set(x, y, z);
      dummy.updateMatrix();
      puffs.setMatrixAt(k, dummy.matrix);
      puffVel[k] = new THREE.Vector3((Math.random() - 0.5) * spread, Math.random() * 2.4, (Math.random() - 0.5) * spread);
      puffLife[k] = 0.7;
      puffs.count = Math.min(P, puffs.count + 1);
    }
    puffs.instanceMatrix.needsUpdate = true;
  }

  // Exact server-path replays live in toss-shots.ts; `replay` is the live one.
  let replay: Replay | null = null;
  // Pitch/bag flight: the ball flies the exact scored arc, then settles with
  // two small hops. Every client replays the same server path, so all see one throw.
  let flight: { pts: { x: number; y: number; z: number }[]; t: number; dur: number; lx: number; lz: number; score: number } | null = null;
  const reducedMotion = (): boolean => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  // Gold ring under the current thrower: the turn, pointed at for everyone.
  const turnRing = new THREE.Mesh(track(new THREE.RingGeometry(0.55, 0.72, 32)), track(new THREE.MeshBasicMaterial({ color: 0xf2a33a, transparent: true, opacity: 0.9, side: THREE.DoubleSide })));
  turnRing.rotation.x = -Math.PI / 2;
  turnRing.position.y = 0.035;
  turnRing.visible = false;
  g.add(turnRing);
  let prevTurn: string | null = null;

  // Slingshot state. Petanque starts softer: the jack must rest 3-10 m
  // out, and full power rolls it past the mark on the gravel.
  let aimYaw = 0, aimPower = mode === 'petanque' ? 0.3 : 0.5, aimPitch = 0.5, aiming = false;
  let dragging = false, sx = 0, sy = 0;
  const myId = (): string | null => ctx.myId();
  const dataOf = (v: GameView): TossData => (v.data as never) as TossData;
  const myTurn = (v: GameView): boolean => v.turn === myId() && v.phase === 'play';

  // Dock: centred above the chat like the other games, with a power meter
  // and nudge buttons, so touch and keyboard users share one control.
  const pad = document.createElement('div');
  pad.style.cssText = 'position:absolute;left:50%;transform:translateX(-50%);bottom:calc(84px + env(safe-area-inset-bottom, 0px));width:min(460px,calc(100% - 24px));display:none;flex-direction:column;gap:8px;pointer-events:none;';
  const tossMedia = document.createElement('style');
  tossMedia.textContent = '@media (max-width:720px){.toss-dock{bottom:140px !important;}}';
  document.head.appendChild(tossMedia);
  pad.classList.add('toss-dock');
  const meter = document.createElement('div');
  meter.style.cssText = 'height:14px;border-radius:7px;background:rgba(23,33,43,.35);position:relative;overflow:hidden;';
  const meterFill = document.createElement('div');
  meterFill.style.cssText = 'position:absolute;inset:0;background:linear-gradient(to right,#3d7a57,#f2a33a 60%,#c8443a);transform-origin:left;transform:scaleX(0);';
  meter.appendChild(meterFill);
  const tossRow = document.createElement('div');
  tossRow.style.cssText = 'display:flex;gap:10px;';
  function tossBtn(text: string): HTMLButtonElement {
    const b = document.createElement('button');
    b.textContent = text;
    b.style.cssText = 'min-height:52px;min-width:52px;border-radius:14px;border:1px solid rgba(23,33,43,.12);background:#fbf4e4;color:#17212b;font-size:22px;font-weight:700;pointer-events:auto;';
    tossRow.appendChild(b);
    return b;
  }
  const nudgeL = tossBtn('◀');
  nudgeL.setAttribute('aria-label', 'Aim left');
  const throwBtn = tossBtn(mode === 'marble' ? 'Flick' : mode === 'petanque' ? 'Toss' : 'Throw');
  throwBtn.style.cssText += 'flex:1;background:#f2a33a;font-size:19px;';
  throwBtn.setAttribute('aria-label', mode === 'marble' ? 'Flick the marble' : mode === 'petanque' ? 'Toss the boule' : 'Throw');
  const nudgeR = tossBtn('▶');
  nudgeR.setAttribute('aria-label', 'Aim right');
  pad.append(meter, tossRow);
  ctx.overlay.appendChild(pad);
  let lastV: GameView | null = null;
  let heldL = false;
  let heldR = false;

  function sendThrow(): void {
    const me = myId();
    if (!me || !lastV || !myTurn(lastV)) return;
    ctx.act({ a: 'throw', yaw: aimYaw, power: aimPower, n: aimPitch });
    ctx.play('throw');
  }

  function yawFor(id: string): number {
    if (mode === 'petanque') {
      const bd = lastData?.detail?.boule;
      const j = bd?.jack ?? target;
      const p = ctx.posOf(id);
      const lx = p ? p.x : laneOf(lastData?.order ?? [id], id).x;
      const lz = p ? p.z : laneOf(lastData?.order ?? [id], id).z;
      return Math.atan2(j.x - lx, j.z - lz);
    }
    if (mode === 'marble') {
      const s = lastData?.detail?.marble?.shooters[id] ?? { x: 0, z: -MARBLE_R };
      return Math.atan2(target.x - s.x, target.z - s.z);
    }
    if (mode === 'pins') return 0;
    const p = ctx.posOf(id);
    if (!p) return 0;
    return Math.atan2(target.x - p.x, target.z - p.z);
  }
  function baseYaw(): number {
    const me = myId();
    return me ? yawFor(me) : 0;
  }
  let lastData: TossData | null = null;
  const onDown = (e: PointerEvent): void => {
    if (!myId()) return;
    dragging = true; sx = e.clientX; sy = e.clientY;
  };
  const onMove = (e: PointerEvent): void => {
    if (!dragging || !myId()) return;
    const dx = e.clientX - sx, dy = e.clientY - sy;
    aimPower = Math.min(1, Math.max(0.1, Math.hypot(dx, dy) / 280));
    aimPitch = Math.min(1.1, Math.max(0.15, 0.5 - dy * 0.002));
    const base = baseYaw();
    aimYaw = base - dx * 0.004;
    aiming = true;
  };
  const onUp = (): void => {
    if (dragging && aiming) { sendThrow(); aiming = false; }
    dragging = false;
  };
  const onKey = (e: KeyboardEvent): void => {
    if (!myId()) return;
    const tgt = e.target as HTMLElement | null;
    if (tgt && (tgt.tagName === 'INPUT' || tgt.tagName === 'TEXTAREA')) return;
    if (e.key === 'ArrowLeft') aimYaw -= 0.05;
    else if (e.key === 'ArrowRight') aimYaw += 0.05;
    else if (e.key === 'ArrowUp') aimPitch = Math.min(1.1, aimPitch + 0.03);
    else if (e.key === 'ArrowDown') aimPitch = Math.max(0.15, aimPitch - 0.03);
    else if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); sendThrow(); }
    else return;
    aiming = true;
  };
  throwBtn.addEventListener('click', () => { sendThrow(); });
  nudgeL.addEventListener('pointerdown', () => { heldL = true; });
  nudgeL.addEventListener('pointerup', () => { heldL = false; });
  nudgeL.addEventListener('pointercancel', () => { heldL = false; });
  nudgeL.addEventListener('pointerleave', () => { heldL = false; });
  nudgeR.addEventListener('pointerdown', () => { heldR = true; });
  nudgeR.addEventListener('pointerup', () => { heldR = false; });
  nudgeR.addEventListener('pointercancel', () => { heldR = false; });
  nudgeR.addEventListener('pointerleave', () => { heldR = false; });
  ctx.canvas.addEventListener('pointerdown', onDown);
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  window.addEventListener('keydown', onKey);

  let lastKey = '';
  const art: GameArt = {
    update(v: GameView, t: number, dt: number): void {
      const d = dataOf(v);
      lastData = d;
      lastV = v;
      if (heldL) aimYaw -= dt * 1.2;
      if (heldR) aimYaw += dt * 1.2;
      pad.style.display = myTurn(v) ? 'flex' : 'none';
      meterFill.style.transform = `scaleX(${Math.min(1, Math.max(0, aimPower)).toFixed(3)})`;
      const me = myId();
      if (me && d.order.includes(me) && !aiming) aimYaw = baseYaw();
      const turn = v.turn;

      if (mode === 'marble') {
        const md = d.detail?.marble;
        if (md) {
          for (let i = 0; i < marbleMeshes.length; i++) {
            const tg = md.targets[i];
            const m = marbleMeshes[i] as THREE.Mesh;
            m.visible = !!tg?.live;
            if (tg && replayDone()) m.position.set(tg.x, MARBLE_RAD, tg.z);
          }
          for (const id of d.order) {
            const s = md.shooters[id];
            if (!s) continue;
            const m = shooterMesh(id);
            if (!m) continue;
            m.visible = true;
            if (replayDone() || id !== replayThrower()) m.position.set(s.x, MARBLE_RAD, s.z);
          }
          // Start an exact replay when a new throw lands.
          const key = d.last ? `${d.last.by}:${d.last.lx.toFixed(3)},${d.last.lz.toFixed(3)}` : '';
          if (md.lastPaths && key && key !== lastKey) {
            lastKey = key;
            replay = startReplay(
              key, [md.lastPaths.shooter, ...md.lastPaths.targets],
              [-1, ...md.lastPaths.order], md.hits, 0.05,
            );
          }
        }
        if (replayActive()) {
          const r = replay as Replay;
          const at = replayAt(r);
          r.t += replayScaled(dt);
          fireClicks(r);
          const sm = shooterMesh(replayThrower() ?? '');
          if (sm) sm.position.set(at[0]?.x ?? 0, MARBLE_RAD, at[0]?.z ?? 0);
          for (let k = 1; k < at.length; k++) {
            const mi = r.order[k] ?? -2;
            if (mi >= 0 && mi < marbleMeshes.length) {
              (marbleMeshes[mi] as THREE.Mesh).position.set(at[k]?.x ?? 0, MARBLE_RAD, at[k]?.z ?? 0);
            }
          }
          if (r.t >= r.dur) { replay = null; }
          dots.count = 0;
          landRing.visible = false;
        } else if (turn && v.phase === 'play' && md) {
          // Dotted line for the first contact only, from the shared sim.
          const s = (me && turn === me ? md.shooters[me] : md.shooters[turn]) ?? { x: 0, z: -MARBLE_R };
          const yaw = turn === me ? aimYaw : Math.atan2(target.x - s.x, target.z - s.z);
          const power = turn === me ? aimPower : 0.6;
          dotField.draw(marblePreview(s.x, s.z, yaw, power, md.targets), () => MARBLE_RAD + 0.02);
          landRing.visible = false;
        } else {
          dots.count = 0;
        }
      } else if (mode === 'petanque') {
        const bd = d.detail?.boule;
        const lying: { x: number; z: number }[] = [];
        if (bd) for (const id of d.order) for (const b of bd.boules[id] ?? []) lying.push({ ...b });
        if (bd && bouleKit) {
          bouleKit.jack.visible = !!bd.jack;
          if (bd.jack) bouleKit.jack.position.set(bd.jack.x, 0.035, bd.jack.z);
          for (const id of d.order) {
            const arr = bd.boules[id] ?? [];
            for (let i = 0; i < 2; i++) {
              const m = bouleKit.boule(id, i);
              const b = arr[i];
              m.visible = !!b;
              if (b) m.position.set(b.x, 0.05, b.z);
            }
          }
        }
        if (turn && v.phase === 'play' && bd) {
          const lane = laneOf(d.order, turn);
          const mine = turn === me;
          const yaw = mine ? aimYaw : yawFor(turn);
          const pitch = mine ? aimPitch : 0.5;
          const power = mine ? aimPower : 0.55;
          dotField.draw(boulePreview(lane.x, lane.z, yaw, pitch, power, lying, bd.jack), () => 0.35);
          const rest = simBoule(lane.x, lane.z, yaw, pitch, power, lying, bd.jack ?? { x: 1e6, z: 1e6 }).ends[0];
          landRing.visible = mine && !!rest;
          if (rest) landRing.position.set(rest.x, 0.03, rest.z);
        } else {
          dots.count = 0;
          landRing.visible = false;
        }
        if (d.last) {
          const k = `${d.last.lx},${d.last.lz},${d.last.score}`;
          if (k !== lastKey) {
            lastKey = k;
            burst(d.last.lx, 0.2, d.last.lz, d.last.score >= 1 ? 16 : 8);
          }
        }
      } else if (mode === 'pins') {
        const pd = d.detail?.pins;
        const lane = (turn && pd?.each[turn]) ?? null;
        if (pd && lane) {
          const key = d.last ? `${d.last.by}:${d.last.lx.toFixed(2)},${d.last.lz.toFixed(2)}` : '';
          if (pd.lastBat && key && key !== lastKey) {
            lastKey = key;
            replay = startReplay(
              key, [pd.lastBat, ...(pd.lastPins ?? [])],
              [-1, ...(pd.lastOrder ?? [])], pd.hits, 1 / 30,
            );
          }
          for (let i = 0; i < pinMeshes.length; i++) {
            const p = lane.pins[i];
            const m = pinMeshes[i] as THREE.Mesh;
            m.visible = !!p?.live;
            if (p && replayDone()) m.position.set(p.x, 0.25, p.z);
          }
          if (batMesh) {
            if (replayActive()) {
              const r = replay as Replay;
              const at = replayAt(r);
              r.t += replayScaled(dt);
              fireClicks(r);
              dots.count = 0;
              batMesh.position.set(at[0]?.x ?? 0, 0.3, at[0]?.z ?? 0);
              batMesh.rotation.x += dt * 9;
              for (let k = 1; k < at.length; k++) {
                const mi = r.order[k] ?? -2;
                if (mi >= 0 && mi < pinMeshes.length) {
                  (pinMeshes[mi] as THREE.Mesh).position.set(at[k]?.x ?? 0, 0.25, at[k]?.z ?? 0);
                }
              }
              if (r.t >= r.dur) replay = null;
            } else {
              // The bat rests lying across the throw line until it is hurled.
              batMesh.position.set(0, 0.08, -(pd.dist || PINS_FAR));
              batMesh.rotation.set(0, 0.3, Math.PI / 2);
            }
          }
          if (!replayActive() && turn === me) {
            // Preview the throw the server will score: the real bat sim,
            // strided down to the dot budget, cut after first contact.
            const dist = pd.dist || PINS_FAR;
            const live = lane.pins.filter((p) => p.live).map((p) => ({ x: p.x, z: p.z }));
            const line = simPins(aimYaw, aimPower, live, dist, pd.half).bat;
            let cut = line.length;
            for (let i = 0; i < line.length; i++) {
              const p = line[i] as { x: number; z: number };
              if (Math.abs(p.x) <= pd.half + 0.13 && Math.abs(p.z) <= pd.half + 0.13) { cut = i + 1; break; }
            }
            const stride = Math.max(1, Math.ceil(cut / 24));
            const shown: { x: number; z: number }[] = [];
            for (let i = 0; i < cut; i += stride) shown.push(line[i] as { x: number; z: number });
            dotField.draw(shown, () => 0.35);
          } else if (!replayActive()) {
            dots.count = 0;
          }
        }
      } else {
        // Pitch and bag: dotted ballistic arc, an exact landing ring, and a
        // flown replay of every scored throw: tumble, bounce, settle.
        if (d.last) {
          const k = `${d.last.by}:${d.last.lx.toFixed(2)},${d.last.lz.toFixed(2)}`;
          if (k !== lastKey) {
            lastKey = k;
            const lane = laneOf(d.order, d.last.by);
            if (reducedMotion()) {
              flight = null;
              ball.visible = true;
              ball.position.set(d.last.lx, 0.15, d.last.lz);
              burst(d.last.lx, 0.2, d.last.lz, d.last.score >= 3 ? 22 : 10);
            } else {
              const pts = arcPoints(lane.x, 1.2, lane.z, d.last.yaw, d.last.pitch, d.last.power, 30);
              const dist = Math.hypot(d.last.lx - lane.x, d.last.lz - lane.z);
              flight = { pts, t: 0, dur: Math.min(1.2, Math.max(0.55, dist / 9)), lx: d.last.lx, lz: d.last.lz, score: d.last.score };
            }
          }
        }
        if (flight) {
          const f = flight;
          f.t += dt;
          const fly = Math.min(1, f.t / f.dur);
          const fi = fly * (f.pts.length - 1);
          const i0 = Math.min(f.pts.length - 2, Math.max(0, Math.floor(fi)));
          const fr = fi - i0;
          const a = f.pts[i0] as { x: number; y: number; z: number };
          const b = f.pts[Math.min(f.pts.length - 1, i0 + 1)] as { x: number; y: number; z: number };
          ball.visible = true;
          if (fly < 1) {
            ball.position.set(a.x + (b.x - a.x) * fr, Math.max(0.13, a.y + (b.y - a.y) * fr), a.z + (b.z - a.z) * fr);
          } else {
            // Settle: two small decaying hops where the server scored it.
            const st = f.t - f.dur;
            const hop = Math.abs(Math.sin(st * 14)) * Math.max(0, 0.22 - st * 0.55);
            ball.position.set(f.lx, 0.13 + hop, f.lz);
          }
          dots.count = 0;
          landRing.visible = false;
          if (f.t >= f.dur + 0.4) {
            ball.position.set(f.lx, 0.13, f.lz);
            burst(f.lx, 0.2, f.lz, f.score >= 3 ? 22 : 10);
            flight = null;
          }
        } else if (turn && v.phase === 'play') {
          const lane = laneOf(d.order, turn);
          const mine = turn === me;
          const yaw = mine ? aimYaw : yawFor(turn);
          const pitch = mine ? aimPitch : 0.5;
          const power = mine ? aimPower : 0.6;
          const pts = arcPoints(lane.x, 1.2, lane.z, yaw, pitch, power);
          dotField.draw(pts, (i) => (pts[i] as { y: number }).y);
          // The ring sits where the server scores it, not where the dots end.
          const land = predictLanding(lane.x, 1.2, lane.z, yaw, pitch, power);
          landRing.visible = mine;
          landRing.position.set(land.x, 0.03, land.z);
        } else {
          dots.count = 0;
          landRing.visible = false;
        }
      }

      // Turn ring under the thrower, and a click when the turn becomes mine.
      if (v.turn !== prevTurn) {
        prevTurn = v.turn;
        if (v.turn && v.turn === me) { try { ctx.play('click'); } catch { /* ignore */ } }
      }
      const tp = v.turn && v.phase === 'play' ? ctx.posOf(v.turn) : null;
      if (tp) {
        turnRing.visible = true;
        turnRing.position.set(tp.x, 0.035, tp.z);
        const ts = 1 + 0.12 * Math.sin(t * 5);
        turnRing.scale.set(ts, 1, ts);
      } else turnRing.visible = false;

      // Puff drift.
      if (puffs.count > 0) {
        const m = new THREE.Matrix4();
        for (let i = 0; i < puffs.count; i++) {
          puffs.getMatrixAt(i, m);
          const px = m.elements[12] as number, py = m.elements[13] as number, pz = m.elements[14] as number;
          const vv = puffVel[i];
          if (vv && (puffLife[i] ?? 0) > 0) {
            puffLife[i] = (puffLife[i] ?? 0) - dt;
            dummy.position.set(px + vv.x * dt, Math.max(0.05, py + vv.y * dt), pz + vv.z * dt);
            dummy.scale.setScalar(Math.max(0.1, puffLife[i] ?? 0));
            dummy.updateMatrix();
            puffs.setMatrixAt(i, dummy.matrix);
          }
        }
        dummy.scale.setScalar(1);
        puffs.instanceMatrix.needsUpdate = true;
      }
      void t;
    },
    event(ev): void {
      if (ev.e === 'throw') {
        const p = ev.id ? ctx.posOf(ev.id) : null;
        if (p) burst(p.x, 1.1, p.z, 6, 1.2);
        ctx.play('throw');
      } else if (ev.e === 'fx' && ev.name === 'hurry') {
        // The engine warns before it throws for an idle player.
        if (ev.id === myId()) {
          ctx.word('Your throw — hurry!', { x: 0, y: 1.8, z: 0 }, '#c8443a');
          try { ctx.play('count'); } catch { /* ignore */ }
        }
      } else if (ev.e === 'fx' && (ev.name === 'clack' || ev.name === 'score' || ev.name === 'bull' || ev.name === 'figure' || ev.name === 'jack' || ev.name === 'short' || ev.name === 'long')) {
        if (ev.name === 'jack') {
          ctx.play('throw');
          burst(ev.x ?? 0, 0.2, ev.z ?? 0, 14);
          ctx.word('Jack!', { x: ev.x ?? 0, y: 1.2, z: ev.z ?? 0 }, '#3d7a57');
          return;
        }
        if (ev.name === 'short' || ev.name === 'long') {
          ctx.play('click');
          ctx.word(ev.name === 'short' ? 'Too short.' : 'Too long.', { x: 0, y: 1.6, z: 0 }, '#c8443a');
          return;
        }
        if (ev.name === 'clack') {
          ctx.play('click');
          burst(ev.x ?? 0, 0.15, ev.z ?? 0, 4, 0.8);
          return;
        }
        const words = CHEER[mode];
        const w = ev.text && ev.name === 'figure'
          ? ev.text
          : words[Math.floor(Math.random() * words.length)] as string;
        ctx.word(w, { x: ev.x ?? 0, y: 1.6, z: ev.z ?? 0 }, '#c8443a');
        ctx.shake(ev.name === 'bull' ? 0.5 : 0.25);
        ctx.play(ev.name === 'bull' ? 'win' : 'hit');
        burst(ev.x ?? 0, 0.3, ev.z ?? 0, ev.name === 'bull' ? 26 : 12);
      } else if (ev.e === 'over') {
        ctx.play('win');
      }
    },
    hint(v: GameView): string {
      if (v.phase === 'over') return 'Round over, well played, everyone.';
      // The engine throws for an idle player; count the last seconds down.
      const tl = dataOf(v).turnLeft ?? 99;
      const rush = v.turn === myId() && tl < 12 ? ` Auto-throw in ${Math.max(1, tl)}s.` : '';
      if (mode === 'petanque') {
        const bd = dataOf(v).detail?.boule;
        if (v.turn === myId()) return (!bd?.jack ? 'Toss the little wooden jack, 3 to 10 metres out.' : `Boules left this turn: ${2 - (bd?.thrown ?? 0)}. Closest to the jack scores.`) + rush;
        return v.turn ? `${ctx.nameOf(v.turn)} is tossing, watch the jack.` : 'Take your lane when it is your turn.';
      }
      if (mode === 'marble') {
        if (v.turn === myId()) return `Flick: drag back and let go. Knock a marble clean out to shoot again.${rush}`;
        return v.turn ? `${ctx.nameOf(v.turn)} is flicking — watch the ring.` : 'Take your place round the ring.';
      }
      if (mode === 'pins') {
        if (v.turn === myId()) return `Hurl the bat: drag back and let go. Clear every pin past the square.${rush}`;
        return v.turn ? `${ctx.nameOf(v.turn)} throws at the town — watch the square.` : 'Take your lane for gorodki.';
      }
      if (v.turn === myId()) return `Drag back to aim, release to throw. Arrows fine-tune, Space throws.${rush}`;
      if (v.turn) return `${ctx.nameOf(v.turn)} is throwing — watch and cheer.`;
      return 'Take your lane when it is your turn.';
    },
    scoreLine(v: GameView): string {
      const d = dataOf(v);
      const me = myId();
      // Crowded rounds show only the leader plus your own entry.
      const short = (items: { id: string; text: string; n: number }[]): string => {
        if (items.length <= 2) return items.map((i) => i.text).join(' · ');
        let best = items[0] as { id: string; text: string; n: number };
        for (const i of items) if (i.n > best.n) best = i;
        const mine = me ? items.find((i) => i.id === me) : undefined;
        if (!mine || mine.id === best.id) return best.text;
        return `${best.text} · ${mine.text}`;
      };
      if (mode === 'petanque') {
        const items = d.order.map((id) => ({ id, text: `${ctx.nameOf(id)} ${d.totals[id] ?? 0}`, n: d.totals[id] ?? 0 }));
        return `Round ${Math.min(3, (v.round || 1))}/3 — ${short(items)}`;
      }
      if (mode === 'pins' && d.detail?.pins) {
        const pd = d.detail.pins;
        const items = d.order.map((id) => {
          const lane = pd.each[id];
          const fig = pd.figs[lane?.fig ?? 0] ?? '';
          return { id, text: `${ctx.nameOf(id)} ${fig} ${lane?.cleared ?? 0} (${lane?.throws ?? 0})`, n: lane?.cleared ?? 0 };
        });
        return short(items);
      }
      const items = d.order.map((id) => ({ id, text: `${ctx.nameOf(id)} ${d.totals[id] ?? 0}`, n: d.totals[id] ?? 0 }));
      return `Round ${Math.min(3, (v.round || 1))}/3 — ${short(items)}`;
    },
    // Over the shoulder while I aim: 0.9 m right, 1.5 m up, 2.4 m back.
    aiming(v: GameView): boolean {
      return myTurn(v);
    },
    cam(v: GameView): { pos: THREE.Vector3; look: THREE.Vector3; fov?: number } | null {
      const turn = v.turn;
      if (!turn || v.phase !== 'play') return null;
      if (turn === myId()) {
        // Marbles: a higher, closer look-down so the ring sits centred in the
        // frame, clear of the chat bar, instead of low near the bottom edge.
        if (mode === 'marble') {
          const s = dataOf(v).detail?.marble?.shooters[turn] ?? { x: 0, z: -MARBLE_R };
          const dx = target.x - s.x, dz = target.z - s.z;
          const dl = Math.hypot(dx, dz) || 1;
          const fx = dx / dl, fz = dz / dl;
          const rx = -fz, rz = fx;
          return {
            pos: new THREE.Vector3(s.x - fx * 3.0 + rx * 1.0, MARBLE_RAD + 2.2, s.z - fz * 3.0 + rz * 1.0),
            look: new THREE.Vector3(s.x + fx * 1.6, 0, s.z + fz * 1.6),
            fov: 52,
          };
        }
        const base = mode === 'pins'
          ? { x: 0, z: -(dataOf(v).detail?.pins?.dist || PINS_FAR) }
          : ctx.posOf(turn) ?? { x: 0, z: -11.5 };
        const bx = base.x, bz = base.z;
        const dx = target.x - bx, dz = target.z - bz;
        const dl = Math.hypot(dx, dz) || 1;
        const fx = dx / dl, fz = dz / dl;
        const rx = -fz, rz = fx;
        return {
          pos: new THREE.Vector3(bx - fx * 2.4 + rx * 0.9, 1.5, bz - fz * 2.4 + rz * 0.9),
          look: new THREE.Vector3(bx + fx * 3, 0.8, bz + fz * 3),
          fov: 50,
        };
      }
      if (mode === 'marble') {
        const s = dataOf(v).detail?.marble?.shooters[turn] ?? { x: 0, z: -MARBLE_R };
        const dl = Math.hypot(s.x - target.x, s.z - target.z) || 1;
        const nx = s.x + ((s.x - target.x) / dl) * 2.3;
        const nz = s.z + ((s.z - target.z) / dl) * 2.3;
        return {
          pos: new THREE.Vector3(nx, 2.0, nz),
          look: new THREE.Vector3((s.x + target.x) / 2, 0, (s.z + target.z) / 2),
          fov: 52,
        };
      }
      if (mode === 'pins') {
        const dist = dataOf(v).detail?.pins?.dist || PINS_FAR;
        return {
          pos: new THREE.Vector3(0, 2.1, -dist - 3.2),
          look: new THREE.Vector3(0, 0.3, 1.5),
          fov: 50,
        };
      }
      const p = ctx.posOf(turn);
      if (!p) return null;
      const bx = p.x, bz = p.z;
      const dx = target.x - bx, dz = target.z - bz;
      const dl = Math.hypot(dx, dz) || 1;
      const nx = bx - (dx / dl) * 2.2, nz = bz - (dz / dl) * 2.2;
      return {
        pos: new THREE.Vector3(nx, 1.5 + (p.y || 0), nz),
        look: new THREE.Vector3((bx + target.x) / 2, 0.8, (bz + target.z) / 2),
        fov: 48,
      };
    },
    capture(v: GameView): boolean {
      return myTurn(v);
    },
    dispose(): void {
      ctx.canvas.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('keydown', onKey);
      tossMedia.remove();
      pad.remove();
      ctx.scene.remove(g);
      for (const dt2 of disposables) dt2.dispose();
    },
  };

  function replayActive(): boolean {
    return replay !== null && replay.t < replay.dur;
  }
  function replayDone(): boolean {
    return replay === null;
  }
  function replayThrower(): string | null {
    if (!replay) return null;
    return replay.key.split(':')[0] ?? null;
  }
  function replayScaled(dt: number): number {
    return (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false) ? dt * 3 : dt;
  }
  function fireClicks(r: Replay): void {
    const cur = Math.floor(r.t / r.step);
    const fired = (r as unknown as { fired?: number[] }).fired ?? [];
    for (let h = 0; h < r.hitIdx.length; h++) {
      const idx = r.hitIdx[h] as number;
      if (idx <= cur && !fired.includes(h)) {
        fired.push(h);
        (r as unknown as { fired?: number[] }).fired = fired;
        const line = r.paths[0] ?? [];
        const p = line[Math.min(idx, line.length - 1)] as { x: number; z: number };
        ctx.play('click');
        if (p) burst(p.x, 0.12, p.z, 3, 0.6);
      }
    }
  }
  return art;
};
