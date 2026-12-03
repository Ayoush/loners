// Clay-toy race boards: square ludo, feixingqi and snakes & ladders on one
// carved table. Taps and keyboard drive the engine; the server owns the rules.
import * as THREE from 'three';
import type { GameEvent, GameView } from '../../shared/protocol.ts';
import type { ArtCtx, GameArt, MakeArt } from './types.ts';
import {
  TOP_Y, SEAT_COLORS, paintBoard, pipTexture, TokenKit, buildSnakesAndLadders,
  raceCellPos as cellPos,
} from './race-board.ts';

interface RaceData {
  track: 'ludo' | 'feixing' | 'snakes' | 'senet';
  order: string[];
  tokens: Record<string, number[]>;
  die: number;
  legal: number[];
  last: { from: number; to: number; die: number; word: string } | null;
  ladders: { from: number; to: number; word: string }[];
  snakes: { from: number; to: number; word: string }[];
}

const PAPER = '#fbf4e4', INK = '#17212b';
const reduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

function dataOf(v: GameView): RaceData {
  return v.data as unknown as RaceData;
}
function seatOf(d: RaceData, id: string): number {
  return Math.max(0, d.order.indexOf(id));
}

export const make: MakeArt = (ctx: ArtCtx): GameArt => {
  const opt = ctx.def.opts.track;
  const kind: RaceData['track'] = opt === 'feixing' || opt === 'snakes' || opt === 'senet' ? opt : 'ludo';
  const root = new THREE.Group();
  ctx.scene.add(root);
  const disposables: { dispose(): void }[] = [];
  const track = <T extends { dispose(): void }>(x: T): T => { disposables.push(x); return x; };

  // Low carved wooden table, cloth mat, square board slab with painted top.
  const wood = track(new THREE.MeshStandardMaterial({ color: '#8a5a33', roughness: 0.7, metalness: 0 }));
  const darkWood = track(new THREE.MeshStandardMaterial({ color: '#5d3a1e', roughness: 0.65, metalness: 0 }));
  const table = new THREE.Mesh(track(new THREE.BoxGeometry(7.4, 0.4, 7.4)), wood);
  table.position.y = -0.2;
  table.receiveShadow = true;
  root.add(table);
  for (const [lx, lz] of [[-3.3, -3.3], [3.3, -3.3], [-3.3, 3.3], [3.3, 3.3]]) {
    const leg = new THREE.Mesh(track(new THREE.CylinderGeometry(0.22, 0.3, 0.5, 10)), darkWood);
    leg.position.set(lx, -0.6, lz);
    root.add(leg);
  }
  const cloth = new THREE.Mesh(
    track(new THREE.BoxGeometry(6.9, 0.08, 6.9)),
    track(new THREE.MeshStandardMaterial({ color: kind === 'feixing' ? '#2e3a5c' : kind === 'snakes' ? '#3d5c33' : '#7a2e2e', roughness: 0.85, metalness: 0 })),
  );
  cloth.position.y = 0.04;
  cloth.receiveShadow = true;
  root.add(cloth);
  const tex = track(paintBoard(kind));
  const slabSide = track(new THREE.MeshStandardMaterial({ color: '#c9a06a', roughness: 0.7, metalness: 0 }));
  const slabTop = track(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8, metalness: 0 }));
  const slab = new THREE.Mesh(track(new THREE.BoxGeometry(6.3, 0.3, 6.3)), [slabSide, slabSide, slabTop, slabSide, slabSide, slabSide]);
  slab.position.y = 0.23;
  slab.receiveShadow = true;
  root.add(slab);
  // Clay rim around the slab.
  const rimG = track(new THREE.BoxGeometry(6.7, 0.34, 0.2));
  for (const [x, z, ry] of [[0, 3.25, 0], [0, -3.25, 0], [3.25, 0, Math.PI / 2], [-3.25, 0, Math.PI / 2]] as const) {
    const rim = new THREE.Mesh(rimG, darkWood);
    rim.position.set(x, 0.21, z);
    rim.rotation.y = ry;
    root.add(rim);
  }

  // Tokens: chunky clay pawns (ludo, snakes) or winged planes (feixingqi).
  const seatMat = (seat: number) => track(new THREE.MeshStandardMaterial({ color: SEAT_COLORS[seat % 4], roughness: 0.55, metalness: 0 }));
  const mats = [seatMat(0), seatMat(1), seatMat(2), seatMat(3)];
  const kit = new TokenKit();
  disposables.push(kit);
  function tokenMesh(seat: number): THREE.Group {
    const g = kit.token(kind, mats[seat % 4] as THREE.Material);
    pickMeshes.push(g.children[g.children.length - 1] as THREE.Mesh);
    return g;
  }
  // Glowing seat marker: a marigold ring that sits under the corner whose turn it is.
  const seatMark = new THREE.Mesh(
    track(new THREE.RingGeometry(0.55, 0.78, 40)),
    track(new THREE.MeshBasicMaterial({ color: '#f2a33a', transparent: true, opacity: 0, side: THREE.DoubleSide })),
  );
  seatMark.rotation.x = -Math.PI / 2;
  seatMark.position.set(0, -5, 0);
  root.add(seatMark);
  const seatDot = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.16, 12, 10)),
    track(new THREE.MeshBasicMaterial({ color: '#f2a33a', transparent: true, opacity: 0 })),
  );
  root.add(seatDot);
  const tokens = new Map<string, { g: THREE.Group; pick: THREE.Mesh; cur: THREE.Vector3; path: THREE.Vector3[]; yaw: number; yawTgt: number }>();
  const pickMeshes: THREE.Mesh[] = [];
  const rings = new Map<string, THREE.Mesh>();
  function ringMesh(): THREE.Mesh {
    const m = new THREE.Mesh(
      track(new THREE.RingGeometry(0.2, 0.3, 24)),
      track(new THREE.MeshBasicMaterial({ color: '#fff3c4', transparent: true, opacity: 0.9, side: THREE.DoubleSide })),
    );
    m.rotation.x = -Math.PI / 2;
    m.position.y = 0.03;
    return m;
  }

  // Last-move trail: small glowing clay dots that shrink away.
  const TRAIL_N = 10;
  const trail = new THREE.InstancedMesh(
    track(new THREE.CylinderGeometry(0.09, 0.11, 0.04, 12)),
    track(new THREE.MeshBasicMaterial({ color: '#fff3c4', transparent: true, opacity: 0.95 })), TRAIL_N,
  );
  trail.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  trail.frustumCulled = false;
  root.add(trail);
  const dummy = new THREE.Object3D();
  let trailPts: THREE.Vector3[] = [];
  let trailAge = 99;

  // Big 3D die resting on the cloth by the board, camera side, with a fat
  // invisible hitbox so fingers land it first try.
  const dieFaces = [1, 2, 3, 4, 5, 6].map((n) => track(pipTexture(n)));
  const die = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.62, 0.62, 0.62)),
    dieFaces.map((t) => track(new THREE.MeshStandardMaterial({ map: t, roughness: 0.5, metalness: 0 }))),
  );
  const dieHome = new THREE.Vector3(2.45, 0.31, 2.95);
  die.position.copy(dieHome);
  die.castShadow = true;
  root.add(die);
  const dieHit = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.85, 8, 6)),
    track(new THREE.MeshBasicMaterial({ visible: false })),
  );
  dieHit.position.copy(dieHome);
  root.add(dieHit);
  const dieRing = new THREE.Mesh(
    track(new THREE.RingGeometry(0.55, 0.72, 32)),
    track(new THREE.MeshBasicMaterial({ color: '#f2a33a', transparent: true, opacity: 0, side: THREE.DoubleSide })),
  );
  dieRing.rotation.x = -Math.PI / 2;
  dieRing.position.set(dieHome.x, 0.06, dieHome.z);
  root.add(dieRing);
  let shownDie = 0, tumble = 0;
  const TUMBLE_SECS = 1.1;
  const DIE_EULER = [
    [0, 0, 0], [0, Math.PI, 0], [0, -Math.PI / 2, 0],
    [0, Math.PI / 2, 0], [-Math.PI / 2, 0, 0], [Math.PI / 2, 0, 0],
  ];
  function setDieFace(n: number): void {
    const e = DIE_EULER[(n - 1 + 6) % 6] as [number, number, number];
    die.rotation.set(e[0], e[1], e[2]);
  }
  setDieFace(1);

  // 3D snakes and ladders, built once from the first view.
  let dressing = false;
  function dressSnakes(d: RaceData): void {
    if (dressing || kind !== 'snakes') return;
    dressing = true;
    for (const o of buildSnakesAndLadders(root, d, TOP_Y)) disposables.push(o);
  }

  // Overlay: large Roll button bottom centre above the chat, plus name chips.
  const bar = document.createElement('div');
  bar.style.cssText = `position:absolute;left:50%;bottom:calc(64px + env(safe-area-inset-bottom));transform:translateX(-50%);display:none;pointer-events:none;`;
  const rollBtn = document.createElement('button');
  rollBtn.textContent = kind === 'senet' ? 'Cast' : 'Roll';
  rollBtn.style.cssText = `pointer-events:auto;min-width:168px;min-height:56px;font-size:22px;font-weight:700;background:${PAPER};color:${INK};border:2px solid rgba(23,33,43,.2);border-radius:18px;box-shadow:0 4px 14px rgba(0,0,0,.3);cursor:pointer;`;
  rollBtn.onclick = () => { ctx.play('click'); ctx.act({ a: 'roll' }); };
  bar.appendChild(rollBtn);
  ctx.overlay.appendChild(bar);
  const chipBox = document.createElement('div');
  chipBox.style.cssText = `position:absolute;inset:0;pointer-events:none;overflow:hidden;`;
  ctx.overlay.appendChild(chipBox);
  // Roll prompt: an unmissable "Tap the die to roll" bubble over the die.
  const rollPrompt = document.createElement('div');
  rollPrompt.style.cssText = `position:absolute;transform:translate(-50%,-130%);display:none;background:${PAPER};color:${INK};border:2px solid #f2a33a;border-radius:999px;padding:10px 18px;font-size:17px;font-weight:700;white-space:nowrap;box-shadow:0 4px 14px rgba(0,0,0,.35);pointer-events:none;`;
  rollPrompt.textContent = kind === 'senet' ? 'Tap the sticks to cast' : 'Tap the die to roll';
  ctx.overlay.appendChild(rollPrompt);
  // Countdown ring: time left before the server auto-moves for you.
  const clock = document.createElement('div');
  clock.style.cssText = `position:absolute;left:50%;bottom:calc(134px + env(safe-area-inset-bottom));transform:translateX(-50%);display:none;align-items:center;gap:8px;pointer-events:none;background:rgba(23,33,43,.78);color:#fbf4e4;border-radius:999px;padding:6px 14px 6px 6px;font-size:14px;font-weight:700;`;
  const clockRing = document.createElement('span');
  clockRing.style.cssText = `width:26px;height:26px;border-radius:999px;display:inline-block;`;
  const clockText = document.createElement('span');
  clock.append(clockRing, clockText);
  ctx.overlay.appendChild(clock);
  const TURN_SECS = 15;
  const chipEls = new Map<string, HTMLElement>();
  function chipsFor(d: RaceData): void {
    for (const [id, el] of chipEls) if (!d.order.includes(id)) { el.remove(); chipEls.delete(id); }
    for (let seat = 0; seat < d.order.length; seat++) {
      const id = d.order[seat] as string;
      if (chipEls.has(id)) continue;
      const el = document.createElement('div');
      el.className = 'pl-chip';
      el.style.cssText = `position:absolute;transform:translate(-50%,-50%);background:${PAPER};color:${INK};border:1px solid rgba(23,33,43,.15);border-radius:999px;padding:3px 10px 3px 6px;font-size:13px;font-weight:600;display:flex;align-items:center;gap:6px;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,.25);`;
      const dot = document.createElement('span');
      dot.style.cssText = `width:12px;height:12px;border-radius:999px;background:${SEAT_COLORS[seat % 4]};display:inline-block;`;
      el.appendChild(dot);
      el.appendChild(document.createTextNode(ctx.nameOf(id)));
      chipBox.appendChild(el);
      chipEls.set(id, el);
    }
  }
  const chipAnchor = (seat: number): THREE.Vector3 => {
    const sx = seat === 0 || seat === 3 ? -1 : 1;
    const sz = seat < 2 ? -1 : 1;
    return new THREE.Vector3(sx * 3.55, 0.35, sz * 3.55);
  };
  const projV = new THREE.Vector3();
  // The runtime eases its own camera between poses, so chips and prompts
  // project through a private camera kept on this art's cam() pose: it is
  // always in sync with what the player sees.
  const projCam = new THREE.PerspectiveCamera(52, 1, 0.1, 200);
  function syncProjCam(): void {
    const c = cam();
    if (!c) return;
    const w = ctx.canvas.clientWidth || 1, h = ctx.canvas.clientHeight || 1;
    projCam.aspect = w / h;
    projCam.fov = c.fov ?? 52;
    projCam.position.copy(c.pos);
    projCam.lookAt(c.look);
    projCam.updateProjectionMatrix();
    projCam.updateMatrixWorld();
  }
  function placeChips(d: RaceData, t: number): void {
    syncProjCam();
    chipsFor(d);
    const w = ctx.overlay.clientWidth, h = ctx.overlay.clientHeight;
    for (let seat = 0; seat < d.order.length; seat++) {
      const el = chipEls.get(d.order[seat] as string);
      if (!el) continue;
      projV.copy(chipAnchor(seat)).project(projCam);
      const behind = projV.z > 1;
      el.style.display = behind ? 'none' : 'flex';
      if (behind) continue;
      const lx = Math.min(Math.max((projV.x * 0.5 + 0.5) * w, 52), w - 52);
      // On phones the live card spans the full top width: keep chips below it.
      const topMin = w < 560 ? 202 : h * 0.25 + 12;
      const ly = Math.min(Math.max((-projV.y * 0.5 + 0.5) * h, topMin), h - 12);
      el.style.left = `${lx.toFixed(1)}px`;
      el.style.top = `${ly.toFixed(1)}px`;
      // The current turn's chip pulses so a newcomer sees whose go it is at once.
      const turn = d.order[seat] === lastView?.turn;
      el.style.outline = turn ? '3px solid #f2a33a' : 'none';
      if (turn && !reduced()) {
        const s = 1 + 0.07 * Math.sin(t * 5);
        el.style.transform = `translate(-50%,-50%) scale(${s.toFixed(3)})`;
        el.style.boxShadow = '0 0 0 5px rgba(242,163,58,.35), 0 2px 6px rgba(0,0,0,.25)';
      } else {
        el.style.transform = 'translate(-50%,-50%)';
        el.style.boxShadow = '0 2px 6px rgba(0,0,0,.25)';
      }
    }
  }

  const ray = new THREE.Raycaster();
  const ptr = new THREE.Vector2();
  let sel = 0;
  function myTurn(v: GameView): boolean {
    const d = dataOf(v);
    return !!ctx.myId() && v.turn === ctx.myId() && !!d.order.includes(ctx.myId() as string);
  }
  function doToken(i: number): void {
    ctx.play('click');
    ctx.act({ a: 'move', n: i });
  }
  function onTap(e: PointerEvent): void {
    if (!lastView || !myTurn(lastView)) return;
    const d = dataOf(lastView);
    const rect = ctx.canvas.getBoundingClientRect();
    ptr.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    ray.setFromCamera(ptr, ctx.camera);
    const hits = ray.intersectObjects([...pickMeshes, die, dieHit], false);
    if (hits.length === 0) return;
    const hit = hits[0] as THREE.Intersection;
    if (hit.object === die || hit.object === dieHit) {
      if (d.die === 0) { ctx.play('click'); ctx.act({ a: 'roll' }); }
      return;
    }
    const key = (hit.object.userData.key ?? '') as string;
    const idx = Number(key.split(':')[1] ?? -1);
    if (d.legal.includes(idx)) doToken(idx);
  }
  ctx.canvas.addEventListener('pointerdown', onTap);
  function onKey(e: KeyboardEvent): void {
    if (!lastView || !myTurn(lastView)) return;
    const t = e.target as HTMLElement | null;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
    const d = dataOf(lastView);
    if (e.key === 'Tab') {
      e.preventDefault();
      if (d.legal.length === 0) return;
      sel = (sel + 1) % d.legal.length;
      ctx.play('click');
    } else if (e.key === 'Enter') {
      if (d.die === 0) { ctx.play('click'); ctx.act({ a: 'roll' }); }
      else if (d.legal.length > 0) doToken(d.legal[sel % d.legal.length] as number);
    } else if (e.key === 'r' || e.key === 'R') {
      if (d.die === 0) { ctx.play('click'); ctx.act({ a: 'roll' }); }
    }
  }
  window.addEventListener('keydown', onKey);

  let lastView: GameView | null = null;
  let lastTrailSig = '';
  let prevTurn: string | null = null;
  let clockSig = '';
  let clockT0 = 0;

  // Dust and celebration particles, one instanced mesh.
  const PMAX = 120;
  const puff = new THREE.InstancedMesh(
    track(new THREE.TetrahedronGeometry(0.07)), track(new THREE.MeshBasicMaterial({ color: '#ffffff' })), PMAX,
  );
  puff.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  puff.frustumCulled = false;
  root.add(puff);
  const parts: { p: THREE.Vector3; v: THREE.Vector3; life: number; max: number; c: THREE.Color }[] = [];
  const dummy2 = new THREE.Object3D();
  function burst(at: THREE.Vector3, color: string, n: number, up = 2.2): void {
    if (reduced()) return;
    for (let i = 0; i < n && parts.length < PMAX; i++) {
      parts.push({
        p: at.clone(),
        v: new THREE.Vector3((Math.random() - 0.5) * 3, Math.random() * up + 1, (Math.random() - 0.5) * 3),
        life: 0, max: 0.7 + Math.random() * 0.5, c: new THREE.Color(color),
      });
    }
  }
  function syncTokens(d: RaceData): void {
    for (let seat = 0; seat < d.order.length; seat++) {
      const arr = d.tokens[d.order[seat] as string] ?? [];
      for (let i = 0; i < arr.length; i++) {
        const k = `${seat}:${i}`;
        let t = tokens.get(k);
        if (!t) {
          const g = tokenMesh(seat);
          const pick = g.children[g.children.length - 1] as THREE.Mesh;
          pick.userData.key = k;
          const dest = cellPos(kind, d, seat, arr[i] as number, i);
          g.position.copy(dest);
          root.add(g);
          t = { g, pick, cur: dest.clone(), path: [], yaw: 0, yawTgt: 0 };
          tokens.set(k, t);
        }
        const dest = cellPos(kind, d, seat, arr[i] as number, i);
        if (kind === 'feixing' && t.path.length === 0 && t.cur.distanceTo(dest) > 0.05) {
          const dx = dest.x - t.cur.x, dz = dest.z - t.cur.z;
          if (dx * dx + dz * dz > 1e-4) t.yawTgt = Math.atan2(dx, dz);
        }
        if (t.cur.distanceTo(dest) > 1e-3 && t.path.length === 0) {
          const last = d.last;
          const span = last ? Math.abs(last.to - last.from) : 99;
          if (last && kind !== 'snakes' && last.from >= 0 && span > 0 && span <= 6) {
            t.path = [];
            for (let p = last.from + 1; p <= last.to; p++) t.path.push(cellPos(kind, d, seat, p, i));
          } else {
            t.path = [dest.clone()];
          }
          if (last && last.word === 'capture') burst(dest, '#c8443a', 24, 3.2);
        }
      }
    }
    const sig = d.order.join(',') + JSON.stringify(d.last);
    if (sig !== lastTrailSig) {
      lastTrailSig = sig;
      trailPts = [];
      trailAge = 0;
      if (d.last) {
        // The mover is whoever held the turn before it advanced.
        let mover = prevTurn && d.order.includes(prevTurn) ? d.order.indexOf(prevTurn) : -1;
        if (mover < 0 && lastView) mover = seatOf(d, lastView.turn ?? '');
        mover = Math.max(0, mover);
        if (kind === 'snakes') {
          const a = cellPos(kind, d, mover, d.last.from, 0);
          const b = cellPos(kind, d, mover, d.last.to, 0);
          trailPts = [a, a.clone().add(b).multiplyScalar(0.5).setY(TOP_Y + 0.4), b];
        } else if (d.last.from >= 0) {
          for (let p = d.last.from + 1; p <= d.last.to && trailPts.length < TRAIL_N; p++) {
            trailPts.push(cellPos(kind, d, mover, p, 0));
          }
        }
      }
    }
  }

  let turnId: string | null = null;
  function update(v: GameView, t: number, dt: number): void {
    prevTurn = lastView?.turn ?? prevTurn;
    lastView = v;
    const d = dataOf(v);
    if (kind === 'snakes' && !dressing) dressSnakes(d);
    syncTokens(d);
    if (v.turn !== turnId) {
      turnId = v.turn;
      sel = 0;
      if (myTurn(v)) ctx.play('click');
    }
    if (d.die !== 0 && d.die !== shownDie) {
      shownDie = d.die;
      tumble = reduced() ? 0 : TUMBLE_SECS;
      if (reduced()) setDieFace(shownDie);
      ctx.play('count');
    }
    if (tumble > 0) {
      // A real roll: fast spin that decays, two bounces, then the face lands up.
      tumble -= dt;
      const k = Math.max(0, tumble / TUMBLE_SECS);
      die.rotation.x += dt * (4 + 11 * k);
      die.rotation.y += dt * (3 + 13 * k);
      die.position.y = dieHome.y + Math.abs(Math.sin(tumble * 8)) * 0.55 * k + 0.25 * k;
      dieHit.position.copy(die.position);
      if (tumble <= 0) {
        die.position.copy(dieHome);
        dieHit.position.copy(dieHome);
        setDieFace(shownDie);
        ctx.play('step');
        burst(dieHome, '#fff3c4', 10, 1.2);
      }
    }
    const mine = myTurn(v);
    bar.style.display = mine && d.die === 0 ? 'block' : 'none';
    placeChips(d, t);
    // Seat marker follows the turn; the die ring throbs only while I must roll.
    const turnSeat = v.turn ? seatOf(d, v.turn) : -1;
    if (turnSeat >= 0 && v.phase !== 'over') {
      const a = chipAnchor(turnSeat);
      seatMark.position.set(a.x, 0.06, a.z);
      seatDot.position.set(a.x, 0.75 + (reduced() ? 0 : Math.sin(t * 4) * 0.12), a.z);
      const pulse = reduced() ? 0.75 : 0.6 + 0.35 * Math.sin(t * 5);
      (seatMark.material as THREE.MeshBasicMaterial).opacity = pulse;
      (seatDot.material as THREE.MeshBasicMaterial).opacity = 0.95;
      const s = reduced() ? 1 : 1 + 0.08 * Math.sin(t * 5);
      seatMark.scale.set(s, s, 1);
    } else {
      (seatMark.material as THREE.MeshBasicMaterial).opacity = 0;
      (seatDot.material as THREE.MeshBasicMaterial).opacity = 0;
    }
    const mustRoll = mine && d.die === 0 && v.phase === 'play';
    (dieRing.material as THREE.MeshBasicMaterial).opacity = mustRoll && !reduced()
      ? 0.55 + 0.4 * Math.sin(t * 6)
      : mustRoll ? 0.8 : 0;
    // Roll prompt floats over the die; the clock counts my auto-move window.
    if (mustRoll) {
      projV.copy(die.position).project(projCam);
      if (projV.z < 1) {
        const w = ctx.overlay.clientWidth, h = ctx.overlay.clientHeight;
        rollPrompt.style.display = 'block';
        rollPrompt.style.left = `${((projV.x * 0.5 + 0.5) * w).toFixed(1)}px`;
        rollPrompt.style.top = `${((-projV.y * 0.5 + 0.5) * h).toFixed(1)}px`;
      } else rollPrompt.style.display = 'none';
    } else rollPrompt.style.display = 'none';
    if (mine && v.phase === 'play') {
      const sig = `${v.turn}|${d.die}|${JSON.stringify(d.last)}`;
      if (sig !== clockSig) { clockSig = sig; clockT0 = performance.now(); }
      const left = Math.max(0, TURN_SECS - (performance.now() - clockT0) / 1000);
      clock.style.display = 'flex';
      clockText.textContent = d.die === 0
        ? `Your roll: auto in ${Math.ceil(left)}s`
        : d.legal.length > 0 ? `Your move: auto in ${Math.ceil(left)}s` : 'Passing.';
      const frac = left / TURN_SECS;
      clockRing.style.background = `conic-gradient(#f2a33a ${Math.round(frac * 360)}deg, rgba(251,244,228,.25) 0deg)`;
    } else {
      clock.style.display = 'none';
      clockSig = '';
    }
    const legalSet = new Set(mine ? d.legal : []);
    const mySeat = mine ? seatOf(d, ctx.myId() as string) : -1;
    for (const [k, tk] of tokens) {
      const seat = Number(k.split(':')[0]);
      const idx = Number(k.split(':')[1]);
      let ring = rings.get(k);
      const want = legalSet.has(idx) && seat === mySeat;
      if (want && !ring) { ring = ringMesh(); tk.g.add(ring); rings.set(k, ring); }
      if (!want && ring) { tk.g.remove(ring); rings.delete(k); }
      if (ring) (ring.material as THREE.MeshBasicMaterial).opacity = 0.55 + 0.4 * Math.sin(t * 6);
      // Legal tokens glow and bounce.
      const bouncing = want && !reduced();
      tk.g.position.y = 0;
      if (tk.path.length > 0) {
        const next = tk.path[0] as THREE.Vector3;
        const dist = tk.cur.distanceTo(next);
        const sp = Math.max(2.2, dist * 5) * dt;
        if (dist <= sp) {
          tk.cur.copy(next);
          tk.path.shift();
          ctx.play('step');
          burst(next, '#e8d9b0', 5, 1.2);
        } else {
          tk.cur.lerp(next, sp / dist);
          tk.cur.y = TOP_Y + Math.sin(Math.min(1, dist) * Math.PI) * 0.35 + 0.15;
        }
        tk.g.position.copy(tk.cur);
      } else {
        tk.g.position.copy(tk.cur);
        if (bouncing) tk.g.position.y += Math.abs(Math.sin(t * 5 + idx)) * 0.12;
      }
      if (kind === 'feixing') {
        let dy = tk.yawTgt - tk.yaw;
        while (dy > Math.PI) dy -= Math.PI * 2;
        while (dy < -Math.PI) dy += Math.PI * 2;
        tk.yaw += dy * Math.min(1, dt * 8);
        tk.g.rotation.y = tk.yaw;
      }
    }
    // Trail dots shrink away over a few seconds.
    trailAge += dt;
    for (let i = 0; i < TRAIL_N; i++) {
      const p = trailPts[i];
      if (p && trailAge < 4) {
        dummy.position.copy(p).setY(TOP_Y + 0.06);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(Math.max(0.05, 1 - trailAge / 4));
      } else {
        dummy.position.set(0, -10, 0);
        dummy.scale.setScalar(0.001);
      }
      dummy.updateMatrix();
      trail.setMatrixAt(i, dummy.matrix);
    }
    trail.instanceMatrix.needsUpdate = true;
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i] as { p: THREE.Vector3; v: THREE.Vector3; life: number; max: number };
      p.life += dt;
      if (p.life >= p.max) { parts.splice(i, 1); continue; }
      p.v.y -= 6 * dt;
      p.p.addScaledVector(p.v, dt);
      if (p.p.y < TOP_Y) { p.p.y = TOP_Y; p.v.y *= -0.3; }
    }
    for (let i = 0; i < PMAX; i++) {
      const p = parts[i];
      if (p) {
        dummy2.position.copy(p.p);
        dummy2.scale.setScalar(Math.max(0.01, 1 - p.life / p.max));
        dummy2.updateMatrix();
        puff.setMatrixAt(i, dummy2.matrix);
        puff.setColorAt(i, p.c);
      } else {
        dummy2.position.set(0, -10, 0);
        dummy2.scale.setScalar(0.001);
        dummy2.updateMatrix();
        puff.setMatrixAt(i, dummy2.matrix);
      }
    }
    puff.instanceMatrix.needsUpdate = true;
    if (puff.instanceColor) puff.instanceColor.needsUpdate = true;
  }

  function event(ev: GameEvent): void {
    if (ev.e === 'over') {
      const won = lastView?.winners?.includes(ctx.myId() as string);
      ctx.play(won ? 'win' : 'lose');
      burst(new THREE.Vector3(0, 1.5, 0), won ? '#f2a33a' : '#9db3c4', 60, 4);
      ctx.shake(0.35);
      const word = kind === 'ludo' ? 'Jeet!' : kind === 'feixing' ? 'Shengli!' : kind === 'senet' ? 'Nefer!' : 'Moksha!';
      ctx.word(won ? word : 'Khel khatm!', { x: 0, y: 2, z: 0 }, won ? '#c8443a' : '#23395d');
      return;
    }
    if (ev.e !== 'fx') return;
    const at = { x: 0, y: 1.6, z: 0 };
    const say = (w: string, color = INK) => ctx.word(w, at, color);
    const fx = ev as { e: 'fx'; name: string; id?: string; n?: number; text?: string };
    switch (fx.name) {
      case 'waters': say('Waters! Back to 15.', '#4d7fa3'); ctx.play('step'); ctx.shake(0.25); break;
      case 'rest': say('Rest.', '#3d7a57'); ctx.play('step'); break;
      case 'six': say(fx.text ?? 'Chhakka!', '#c8443a'); ctx.play('count'); ctx.shake(0.12); break;
      case 'capture': say(fx.text ?? 'Pakda!', '#c8443a'); ctx.play('smash'); ctx.shake(0.3); break;
      case 'ladder': say(fx.text ?? 'Up!', '#3d7a57'); ctx.play('step'); break;
      case 'snake': say(fx.text ?? 'Down!', '#c8443a'); ctx.play('step'); ctx.shake(0.2); break;
      case 'flight': say('Udaan!', '#3f6fb5'); ctx.play('whoosh'); break;
      case 'jump': say('+4!', '#3f6fb5'); ctx.play('step'); break;
      case 'home': say('Home!', '#3d7a57'); ctx.play('step'); break;
      case 'bounce': say('Aah!', INK); ctx.play('click'); break;
      case 'forfeit': say('Three sixes!', INK); ctx.play('click'); break;
      case 'step': ctx.play('step'); break;
      default: if (fx.text) say(fx.text); break;
    }
  }

  function hint(v: GameView): string {
    const d = dataOf(v);
    if (v.phase === 'over') return 'Round over. Well played.';
    if (v.phase === 'countdown') return 'Take your seat around the board.';
    const name = v.turn ? ctx.nameOf(v.turn) : 'Someone';
    if (!myTurn(v)) return v.turn ? `Waiting on ${name}.` : 'Waiting for players.';
    if (kind === 'snakes') return 'Your roll. Tap the die, press R, or hit Roll.';
    if (kind === 'senet' && d.die === 0) return 'Your cast. Tap the sticks, press R, or hit Cast.';
    if (d.die !== 0) return d.legal.length > 0 ? 'Tap a glowing piece to move it.' : 'No moves. Passing.';
    return 'Your roll. Tap the die, press R, or hit Roll.';
  }
  function scoreLine(v: GameView): string {
    const d = dataOf(v);
    return d.order.map((id) => {
      const arr = d.tokens[id] ?? [];
      if (kind === 'snakes') return `${ctx.nameOf(id)} ${arr[0] ?? 0}`;
      if (kind === 'senet') {
        const done = arr.filter((p) => p === 31).length;
        return `${ctx.nameOf(id)} ${done}/${arr.length}`;
      }
      const done = arr.filter((p) => p === 57).length;
      return `${ctx.nameOf(id)} ${done}/${arr.length}`;
    }).join(' · ');
  }
  function cam(): { pos: THREE.Vector3; look: THREE.Vector3; fov?: number } | null {
    // Narrow screens get a farther pose so the whole board stays in frame.
    // The look point nudges a touch toward the seat whose turn it is.
    const narrow = (ctx.canvas.clientWidth || 1) < (ctx.canvas.clientHeight || 1);
    let nx = 0;
    if (lastView?.turn) {
      const seat = seatOf(dataOf(lastView), lastView.turn);
      nx = (seat === 0 || seat === 3 ? -1 : 1) * 0.45;
    }
    return narrow
      ? { pos: new THREE.Vector3(nx * 0.5, 14.5, 11.5), look: new THREE.Vector3(nx, 0, 1.0), fov: 52 }
      : { pos: new THREE.Vector3(nx * 0.5, 10.6, 8.8), look: new THREE.Vector3(nx, 0, 1.0), fov: 52 };
  }
  function capture(v: GameView): boolean {
    return v.phase === 'play' || v.phase === 'break' || v.phase === 'countdown';
  }
  function dispose(): void {
    ctx.canvas.removeEventListener('pointerdown', onTap);
    window.removeEventListener('keydown', onKey);
    bar.remove();
    chipBox.remove();
    rollPrompt.remove();
    clock.remove();
    ctx.scene.remove(root);
    for (const d of disposables) d.dispose();
    tokens.clear();
    rings.clear();
  }
  return { update, event, hint, scoreLine, cam, capture, dispose };
};