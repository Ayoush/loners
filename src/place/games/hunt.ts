// Bagh Bandi on a carved 5x5 alquerque board: two clay tigers, twenty goats,
// jump captures with a comic bonk and a trap that ends the round.
import * as THREE from 'three';
import type { GameEvent, GameView } from '../../shared/protocol.ts';
import type { ArtCtx, GameArt, MakeArt } from './types.ts';

interface HuntMove { from: number; to: number }
interface HuntData {
  order: string[]; board: string[]; phase: 'place' | 'move'; toPlace: number;
  chain: number; captured: number; legal: HuntMove[]; last: { from: number; to: number } | null;
}

const PAPER = '#fbf4e4', INK = '#17212b';
const TOP_Y = 0.38;
const reduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
function dataOf(v: GameView): HuntData {
  return v.data as unknown as HuntData;
}
const cellXZ = (i: number): [number, number] => [(i % 5 - 2) * 1.3, (Math.floor(i / 5) - 2) * 1.3];

export const make: MakeArt = (ctx: ArtCtx): GameArt => {
  const root = new THREE.Group();
  ctx.scene.add(root);
  const disposables: { dispose(): void }[] = [];
  const track = <T extends { dispose(): void }>(x: T): T => { disposables.push(x); return x; };

  // Low carved table, cloth mat, square board slab with the line grid.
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
    track(new THREE.MeshStandardMaterial({ color: '#7a2e2e', roughness: 0.85, metalness: 0 })),
  );
  cloth.position.y = 0.04;
  cloth.receiveShadow = true;
  root.add(cloth);
  const slabSide = track(new THREE.MeshStandardMaterial({ color: '#c9a06a', roughness: 0.7, metalness: 0 }));
  const slabTop = track(new THREE.MeshStandardMaterial({ map: track(paintAlquerque()), roughness: 0.7, metalness: 0 }));
  const slab = new THREE.Mesh(track(new THREE.BoxGeometry(6.0, 0.3, 6.0)), [slabSide, slabSide, slabTop, slabSide, slabSide, slabSide]);
  slab.position.y = 0.23;
  slab.receiveShadow = true;
  root.add(slab);
  const rimG = track(new THREE.BoxGeometry(6.4, 0.34, 0.2));
  for (const [x, z, ry] of [[0, 3.1, 0], [0, -3.1, 0], [3.1, 0, Math.PI / 2], [-3.1, 0, Math.PI / 2]] as const) {
    const rim = new THREE.Mesh(rimG, darkWood);
    rim.position.set(x, 0.21, z);
    rim.rotation.y = ry;
    root.add(rim);
  }

  const dummy = new THREE.Object3D();
  // Goats: one InstancedMesh per body part, all facing the camera side.
  const GMAX = 24;
  const creamM = track(new THREE.MeshStandardMaterial({ color: '#f0e4c8', roughness: 0.6, metalness: 0 }));
  const darkM = track(new THREE.MeshStandardMaterial({ color: '#4a2410', roughness: 0.7, metalness: 0 }));
  function inst(geo: THREE.BufferGeometry, m: THREE.Material, n: number): THREE.InstancedMesh {
    const im = new THREE.InstancedMesh(track(geo), m, n);
    im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    im.frustumCulled = false;
    im.castShadow = true;
    root.add(im);
    disposables.push(im);
    return im;
  }
  const gBody = inst(new THREE.SphereGeometry(0.19, 14, 10), creamM, GMAX);
  const gHead = inst(new THREE.SphereGeometry(0.12, 12, 10), creamM, GMAX);
  const gSnout = inst(new THREE.SphereGeometry(0.06, 8, 6), creamM, GMAX);
  const gHorn = inst(new THREE.ConeGeometry(0.032, 0.15, 6), darkM, GMAX * 2);
  const gEar = inst(new THREE.ConeGeometry(0.045, 0.1, 6), creamM, GMAX * 2);
  const gEyeW = inst(new THREE.SphereGeometry(0.042, 8, 6), track(new THREE.MeshBasicMaterial({ color: '#fffdf4' })), GMAX * 2);
  const gEyeP = inst(new THREE.SphereGeometry(0.02, 6, 5), track(new THREE.MeshBasicMaterial({ color: INK })), GMAX * 2);
  const hideIM = (im: THREE.InstancedMesh, i: number): void => {
    dummy.position.set(0, -10, 0);
    dummy.scale.setScalar(0.001);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    im.setMatrixAt(i, dummy.matrix);
  };
  const goatAnim = new Map<number, { cur: THREE.Vector3; squash: number }>();
  const dying: { x: number; z: number; k: number }[] = [];
  const _q = new THREE.Quaternion();
  const _m = new THREE.Matrix4();
  const _v = new THREE.Vector3();
  function put(im: THREE.InstancedMesh, i: number, x: number, y: number, z: number, s: number, sx = s, sy = s, sz = s): void {
    _q.identity();
    _m.compose(_v.set(x, y, z), _q, new THREE.Vector3(sx, sy, sz));
    im.setMatrixAt(i, _m);
  }
  function writeGoat(slot: number, x: number, y: number, z: number, s: number): void {
    put(gBody, slot, x, y, z, s, s, s * 0.9, s * 1.2);
    put(gHead, slot, x, y + 0.24 * s, z + 0.22 * s, s);
    put(gSnout, slot, x, y + 0.18 * s, z + 0.32 * s, s);
    for (const e of [0, 1]) {
      const sg = e === 0 ? -1 : 1;
      _q.setFromEuler(new THREE.Euler(0, 0, sg * -0.35));
      _m.compose(_v.set(x + sg * 0.07 * s, y + 0.38 * s, z + 0.18 * s), _q, new THREE.Vector3(s, s, s));
      gHorn.setMatrixAt(slot * 2 + e, _m);
      _q.setFromEuler(new THREE.Euler(0, 0, sg * 1.25));
      _m.compose(_v.set(x + sg * 0.13 * s, y + 0.3 * s, z + 0.2 * s), _q, new THREE.Vector3(s, s, s));
      gEar.setMatrixAt(slot * 2 + e, _m);
      put(gEyeW, slot * 2 + e, x + sg * 0.05 * s, y + 0.28 * s, z + 0.31 * s, s);
      put(gEyeP, slot * 2 + e, x + sg * 0.05 * s, y + 0.28 * s, z + 0.345 * s, s);
    }
  }
  function hideGoat(slot: number): void {
    hideIM(gBody, slot); hideIM(gHead, slot); hideIM(gSnout, slot);
    for (const e of [0, 1]) {
      hideIM(gHorn, slot * 2 + e); hideIM(gEar, slot * 2 + e);
      hideIM(gEyeW, slot * 2 + e); hideIM(gEyeP, slot * 2 + e);
    }
  }

  // Tigers: two clay cats with stripes, muzzles, ears and eyes.
  const orange = track(new THREE.MeshStandardMaterial({ color: '#d97b2b', roughness: 0.55, metalness: 0 }));
  function tigerMesh(): THREE.Group {
    const g = new THREE.Group();
    const add = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number): THREE.Mesh => {
      const o = new THREE.Mesh(track(geo), m);
      o.position.set(x, y, z);
      o.castShadow = true;
      g.add(o);
      return o;
    };
    const body = add(new THREE.SphereGeometry(0.26, 16, 12), orange, 0, 0.3, 0);
    body.scale.set(1, 0.85, 1.25);
    add(new THREE.SphereGeometry(0.17, 14, 10), orange, 0, 0.52, 0.3);
    add(new THREE.SphereGeometry(0.08, 10, 8), creamM, 0, 0.46, 0.43);
    const eW = track(new THREE.MeshBasicMaterial({ color: '#fffdf4' }));
    const eP = track(new THREE.MeshBasicMaterial({ color: INK }));
    for (const s of [-1, 1]) {
      add(new THREE.SphereGeometry(0.045, 8, 6), eW, s * 0.07, 0.58, 0.42);
      add(new THREE.SphereGeometry(0.02, 6, 5), eP, s * 0.07, 0.58, 0.46);
      add(new THREE.ConeGeometry(0.06, 0.12, 8), orange, s * 0.1, 0.66, 0.26);
    }
    for (let k = 0; k < 3; k++) add(new THREE.BoxGeometry(0.5, 0.05, 0.07), darkM, 0, 0.42, -0.1 + k * 0.14);
    const tail = add(new THREE.CylinderGeometry(0.035, 0.05, 0.4, 8), orange, 0, 0.32, -0.36);
    tail.rotation.x = 0.9;
    return g;
  }
  const tigers = new Map<number, { g: THREE.Group; cur: THREE.Vector3; squash: number }>();
  const tigerCells = new Set<number>();

  const hits: THREE.Mesh[] = [];
  for (let i = 0; i < 25; i++) { // fat invisible hit discs for fingers
    const h = new THREE.Mesh(track(new THREE.CylinderGeometry(0.5, 0.5, 0.4, 8)), track(new THREE.MeshBasicMaterial({ visible: false })));
    const [x, z] = cellXZ(i);
    h.position.set(x, TOP_Y, z);
    h.userData.cell = i;
    root.add(h);
    hits.push(h);
  }
  const MARKS = 28;
  const marks = new THREE.InstancedMesh(
    track(new THREE.RingGeometry(0.22, 0.34, 24)), track(new THREE.MeshBasicMaterial({ color: '#fff3c4', transparent: true, opacity: 0.9, side: THREE.DoubleSide })), MARKS);
  marks.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  marks.frustumCulled = false;
  root.add(marks);
  disposables.push(marks);
  const pile = new THREE.InstancedMesh(track(new THREE.SphereGeometry(0.14, 12, 10)), creamM, 20);
  pile.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  pile.frustumCulled = false;
  pile.castShadow = true;
  root.add(pile);
  disposables.push(pile);
  function syncPile(n: number): void {
    for (let k = 0; k < 20; k++) {
      if (k < n) {
        dummy.position.set(k % 4 < 2 ? -3.45 : 3.45, TOP_Y + 0.1 + Math.floor(k / 4) * 0.24, k % 2 === 0 ? -3.45 : 3.45);
        dummy.scale.setScalar(1);
      } else {
        dummy.position.set(0, -10, 0);
        dummy.scale.setScalar(0.001);
      }
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      pile.setMatrixAt(k, dummy.matrix);
    }
    pile.instanceMatrix.needsUpdate = true;
  }
  const PMAX = 120;
  const puff = new THREE.InstancedMesh(
    track(new THREE.TetrahedronGeometry(0.07)), track(new THREE.MeshBasicMaterial({ color: '#ffffff' })), PMAX);
  puff.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  puff.frustumCulled = false;
  root.add(puff);
  disposables.push(puff);
  const parts: { p: THREE.Vector3; v: THREE.Vector3; life: number; max: number; c: THREE.Color }[] = [];
  function burst(at: THREE.Vector3, color: string, n: number, up = 2.4): void {
    if (reduced()) return;
    for (let i = 0; i < n && parts.length < PMAX; i++) {
      parts.push({
        p: at.clone(), life: 0, max: 0.7 + Math.random() * 0.5, c: new THREE.Color(color),
        v: new THREE.Vector3((Math.random() - 0.5) * 3, Math.random() * up + 1, (Math.random() - 0.5) * 3),
      });
    }
  }

  // Countdown pill: time left before the server moves for you.
  const clock = document.createElement('div');
  clock.style.cssText = `position:absolute;left:50%;bottom:calc(134px + env(safe-area-inset-bottom));transform:translateX(-50%);display:none;align-items:center;gap:8px;pointer-events:none;background:rgba(23,33,43,.78);color:#fbf4e4;border-radius:999px;padding:6px 14px 6px 6px;font-size:14px;font-weight:700;`;
  const clockRing = document.createElement('span');
  clockRing.style.cssText = `width:26px;height:26px;border-radius:999px;display:inline-block;`;
  const clockText = document.createElement('span');
  clock.append(clockRing, clockText);
  ctx.overlay.appendChild(clock);
  const TURN_SECS = 15;
  let clockSig = '';
  let clockT0 = 0;
  // Turn bead: an orange bead for the tigers, cream for the goats, bobbing
  // over the board edge while that side thinks.
  const turnBead = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.2, 14, 10)),
    track(new THREE.MeshBasicMaterial({ color: '#d97b2b', transparent: true, opacity: 0 })),
  );
  root.add(turnBead);

  const ray = new THREE.Raycaster();
  const ptr = new THREE.Vector2();
  let lastView: GameView | null = null;
  let sel = -1;
  let selTarget = 0;
  function mySide(v: GameView): 0 | 1 | -1 {
    if (!ctx.myId()) return -1;
    const i = dataOf(v).order.indexOf(ctx.myId() as string);
    return i === 0 || i === 1 ? (i as 0 | 1) : -1;
  }
  const targetsFor = (d: HuntData, from: number): HuntMove[] => d.legal.filter((m) => m.from === from);
  function onTap(e: PointerEvent): void {
    if (!lastView || lastView.turn !== ctx.myId()) return;
    const d = dataOf(lastView);
    const rect = ctx.canvas.getBoundingClientRect();
    ptr.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    ray.setFromCamera(ptr, ctx.camera);
    const found = ray.intersectObjects(hits, false)[0] as THREE.Intersection | undefined;
    if (!found) return;
    const cell = found.object.userData.cell as number;
    const side = mySide(lastView);
    if (d.phase === 'place') {
      if (side === 1 && d.board[cell] === '') { ctx.play('click'); ctx.act({ a: 'place', n: cell }); }
      return;
    }
    const me = side === 0 ? 'T' : 'G';
    if (d.chain >= 0) {
      if (d.legal.some((m) => m.to === cell) && d.board[d.chain] === me) {
        ctx.play('click'); ctx.act({ a: 'move', n: d.chain, m: cell });
      }
      return;
    }
    if (d.board[cell] === me && d.legal.some((m) => m.from === cell)) {
      sel = sel === cell ? -1 : cell;
      selTarget = 0;
      ctx.play('click');
    } else if (sel >= 0 && targetsFor(d, sel).some((m) => m.to === cell)) {
      ctx.play('click');
      ctx.act({ a: 'move', n: sel, m: cell });
      sel = -1;
    } else sel = d.board[cell] === me ? cell : -1;
  }
  ctx.canvas.addEventListener('pointerdown', onTap);
  function onKey(e: KeyboardEvent): void {
    if (!lastView || lastView.turn !== ctx.myId()) return;
    const t = e.target as HTMLElement | null;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
    const d = dataOf(lastView);
    if (e.key === 'Tab') {
      e.preventDefault();
      if (d.legal.length === 0) return;
      selTarget = (selTarget + 1) % d.legal.length;
      sel = (d.legal[selTarget] as HuntMove).from;
      ctx.play('click');
    } else if (e.key === 'Enter' && d.legal.length > 0) {
      const m = d.legal[selTarget % d.legal.length] as HuntMove;
      ctx.play('click');
      if (m.from === -1) ctx.act({ a: 'place', n: m.to });
      else ctx.act({ a: 'move', n: m.from, m: m.to });
    }
  }
  window.addEventListener('keydown', onKey);

  let turnId: string | null = null;
  function update(v: GameView, t: number, dt: number): void {
    lastView = v;
    const d = dataOf(v);
    if (v.turn !== turnId) { turnId = v.turn; sel = -1; selTarget = 0; if (v.turn === ctx.myId()) ctx.play('click'); }
    // Turn bead tracks whose move it is; the clock counts my auto-move window.
    const beadSide = v.turn ? d.order.indexOf(v.turn) : -1;
    if ((beadSide === 0 || beadSide === 1) && v.phase !== 'over') {
      (turnBead.material as THREE.MeshBasicMaterial).color.set(beadSide === 0 ? '#d97b2b' : '#f0e4c8');
      turnBead.position.set(beadSide === 0 ? -3.6 : 3.6, TOP_Y + 0.9 + (reduced() ? 0 : Math.sin(t * 4) * 0.12), -3.6);
      (turnBead.material as THREE.MeshBasicMaterial).opacity = reduced() ? 0.9 : 0.65 + 0.3 * Math.sin(t * 5);
    } else {
      (turnBead.material as THREE.MeshBasicMaterial).opacity = 0;
    }
    if (v.turn === ctx.myId() && v.phase === 'play') {
      const sig = `${v.turn}|${d.board.join(',')}|${d.phase}`;
      if (sig !== clockSig) { clockSig = sig; clockT0 = performance.now(); }
      const left = Math.max(0, TURN_SECS - (performance.now() - clockT0) / 1000);
      clock.style.display = 'flex';
      clockText.textContent = d.phase === 'place' ? `Place goats: auto in ${Math.ceil(left)}s` : `Your move: auto in ${Math.ceil(left)}s`;
      clockRing.style.background = `conic-gradient(#f2a33a ${Math.round((left / TURN_SECS) * 360)}deg, rgba(251,244,228,.25) 0deg)`;
    } else {
      clock.style.display = 'none';
      clockSig = '';
    }
    syncPile(d.phase === 'place' ? d.toPlace : 0);
    for (const cell of [...tigerCells]) {
      if (d.board[cell] === 'T') continue;
      tigerCells.delete(cell);
      const tg = tigers.get(cell);
      if (tg) { root.remove(tg.g); tigers.delete(cell); }
    }
    for (let i = 0; i < 25; i++) {
      if (d.board[i] !== 'T' || tigerCells.has(i)) continue;
      tigerCells.add(i);
      const g = tigerMesh();
      const [x, z] = cellXZ(i);
      g.position.set(x, TOP_Y, z);
      root.add(g);
      tigers.set(i, { g, cur: new THREE.Vector3(x, TOP_Y, z), squash: 0.3 });
    }
    let slot = 0;
    const seen = new Set<number>();
    for (let i = 0; i < 25; i++) {
      if (d.board[i] !== 'G') continue;
      seen.add(i);
      let a = goatAnim.get(i);
      const [x, z] = cellXZ(i);
      if (!a) { a = { cur: new THREE.Vector3(x, TOP_Y, z), squash: 0.3 }; goatAnim.set(i, a); }
      const dest = new THREE.Vector3(x, TOP_Y, z);
      const dist = a.cur.distanceTo(dest);
      if (dist > 1e-3) a.cur.lerp(dest, Math.min(1, Math.max(2.5, dist * 6) * dt / dist));
      let s = 1;
      if (a.squash > 0) { a.squash -= dt; s = a.squash > 0 ? 1 - 0.35 * (a.squash / 0.3) : 1; }
      const hopping = Math.min(1, dist * 2);
      const bounce = d.chain === i ? Math.abs(Math.sin(t * 8)) * 0.15 : 0;
      writeGoat(slot, a.cur.x, TOP_Y + hopping * 0.4 + bounce, a.cur.z, Math.max(0.01, s));
      slot++;
    }
    for (const [i] of [...goatAnim]) {
      if (seen.has(i)) continue;
      goatAnim.delete(i);
      const [x, z] = cellXZ(i);
      dying.push({ x, z, k: 0 });
      burst(new THREE.Vector3(x, TOP_Y + 0.4, z), '#f0e4c8', 14, 3);
      ctx.play('smash');
    }
    for (let di = dying.length - 1; di >= 0; di--) {
      const dg = dying[di] as { x: number; z: number; k: number };
      dg.k += dt * 2.2;
      if (dg.k >= 1 || slot >= GMAX) { dying.splice(di, 1); continue; }
      writeGoat(slot, dg.x, TOP_Y + dg.k * 2, dg.z, Math.max(0.01, 1 - dg.k));
      slot++;
    }
    for (let s = slot; s < GMAX; s++) hideGoat(s);
    for (const im of [gBody, gHead, gSnout, gHorn, gEar, gEyeW, gEyeP]) im.instanceMatrix.needsUpdate = true;
    for (const [i, tg] of tigers) {
      const [x, z] = cellXZ(i);
      const dest = new THREE.Vector3(x, TOP_Y, z);
      const dist = tg.cur.distanceTo(dest);
      if (dist > 1e-3) tg.cur.lerp(dest, Math.min(1, Math.max(2.5, dist * 6) * dt / dist));
      const hopping = Math.min(1, dist * 2);
      const bounce = d.chain === i ? Math.abs(Math.sin(t * 8)) * 0.15 : 0;
      tg.g.position.set(tg.cur.x, TOP_Y + hopping * 0.5 + bounce, tg.cur.z);
      if (tg.squash > 0) {
        tg.squash -= dt;
        const s = tg.squash > 0 ? 1 - 0.35 * (tg.squash / 0.3) : 1;
        tg.g.scale.set(1 + (1 - s), s, 1 + (1 - s));
        if (tg.squash <= 0) tg.g.scale.set(1, 1, 1);
      }
    }
    const myGo = v.turn === ctx.myId();
    const want = new Map<number, number>();
    if (myGo) {
      const side = mySide(v);
      if (d.phase === 'place' && side === 1) for (const m of d.legal) want.set(m.to, 5);
      else if (d.chain >= 0) for (const m of d.legal) want.set(m.to, 9);
      else if (sel >= 0) { for (const m of targetsFor(d, sel)) want.set(m.to, 7); want.set(sel, 3); }
      else {
        const m = d.legal[selTarget % Math.max(1, d.legal.length)];
        if (m && m.from >= 0) want.set(m.from, 4);
      }
    }
    for (let i = 0; i < MARKS; i++) {
      const cells = [...want.keys()];
      if (i < cells.length) {
        const cell = cells[i] as number;
        const [x, z] = cellXZ(cell);
        dummy.position.set(x, TOP_Y + 0.03, z);
        dummy.rotation.set(-Math.PI / 2, 0, 0);
        const s = 1 + 0.18 * Math.sin(t * (want.get(cell) as number));
        dummy.scale.set(s, s, 1);
      } else {
        dummy.position.set(0, -10, 0);
        dummy.scale.setScalar(0.001);
      }
      dummy.updateMatrix();
      marks.setMatrixAt(i, dummy.matrix);
    }
    marks.instanceMatrix.needsUpdate = true;
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i] as { p: THREE.Vector3; v: THREE.Vector3; life: number; max: number };
      p.life += dt;
      if (p.life >= p.max) { parts.splice(i, 1); continue; }
      p.v.y -= 6 * dt;
      p.p.addScaledVector(p.v, dt);
    }
    for (let i = 0; i < PMAX; i++) {
      const p = parts[i];
      if (p) {
        dummy.position.copy(p.p);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(1 - p.life / p.max);
      } else {
        dummy.position.set(0, -10, 0);
        dummy.scale.setScalar(0.001);
      }
      dummy.updateMatrix();
      puff.setMatrixAt(i, dummy.matrix);
      if (p) puff.setColorAt(i, p.c);
    }
    puff.instanceMatrix.needsUpdate = true;
    if (puff.instanceColor) puff.instanceColor.needsUpdate = true;
  }

  function event(ev: GameEvent): void {
    if (ev.e === 'over') {
      const won = lastView?.winners?.includes(ctx.myId() as string);
      ctx.play(won ? 'win' : 'lose');
      burst(new THREE.Vector3(0, 1.5, 0), won ? '#f2a33a' : '#9db3c4', 55, 4);
      ctx.shake(0.35);
      const side = lastView ? mySide(lastView) : -1;
      ctx.word(won ? (side === 0 ? 'Bagh!' : side === 1 ? 'Atka!' : 'Khel khatm!') : 'Khel khatm!', { x: 0, y: 2, z: 0 }, won ? '#d97b2b' : '#23395d');
      return;
    }
    if (ev.e !== 'fx') return;
    const fx = ev as { e: 'fx'; name: string; text?: string };
    if (fx.name === 'capture') {
      ctx.shake(0.3);
      ctx.word(fx.text ?? 'Dharo!', { x: 0, y: 1.6, z: 0 }, '#d97b2b');
    } else if (fx.name === 'trap') {
      ctx.play('win');
      ctx.word(fx.text ?? 'Atka!', { x: 0, y: 1.6, z: 0 }, '#3d7a57');
    }
  }
  function hint(v: GameView): string {
    if (v.phase === 'over') return 'Round over. Well played.';
    if (v.phase === 'countdown') return 'Take your seat at the board.';
    const d = dataOf(v);
    if (v.turn !== ctx.myId()) {
      const nm = v.turn ? ctx.nameOf(v.turn) : 'Someone';
      return d.phase === 'place' ? `${nm} places two goats.` : `Waiting on ${nm}.`;
    }
    if (d.phase === 'place') {
      return mySide(v) === 1 ? 'Your goats. Tap two empty crossings.' : 'Prowl while the goats line up. Tap a tiger, then a glowing crossing.';
    }
    if (d.chain >= 0) return 'Keep jumping with the same tiger.';
    return 'Your move. Tap a piece, then a glowing crossing.';
  }
  function scoreLine(v: GameView): string {
    const d = dataOf(v);
    const goats = d.board.filter((c) => c === 'G').length + (d.phase === 'place' ? d.toPlace : 0);
    return `${ctx.nameOf(d.order[0] as string)} ${d.captured} catches · ${ctx.nameOf(d.order[1] as string)} ${goats} goats`;
  }
  function cam(): { pos: THREE.Vector3; look: THREE.Vector3; fov?: number } | null {
    // Narrow screens get a farther pose so the whole board stays in frame.
    const narrow = (ctx.canvas.clientWidth || 1) < (ctx.canvas.clientHeight || 1);
    return narrow
      ? { pos: new THREE.Vector3(0, 14.5, 11.5), look: new THREE.Vector3(0, 0, 1.0), fov: 52 }
      : { pos: new THREE.Vector3(0, 10.6, 8.8), look: new THREE.Vector3(0, 0, 1.0), fov: 52 };
  }
  function capture(v: GameView): boolean {
    return v.phase === 'play' || v.phase === 'break' || v.phase === 'countdown';
  }
  function dispose(): void {
    ctx.canvas.removeEventListener('pointerdown', onTap);
    window.removeEventListener('keydown', onKey);
    clock.remove();
    ctx.scene.remove(root);
    for (const d of disposables) d.dispose();
    goatAnim.clear();
    dying.length = 0;
  }
  return { update, event, hint, scoreLine, cam, capture, dispose };
};

function paintAlquerque(): THREE.CanvasTexture {
  const S = 1024;
  const cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const g = cv.getContext('2d') as CanvasRenderingContext2D;
  g.fillStyle = '#e6c795';
  g.fillRect(0, 0, S, S);
  const px = (m: number): number => (m / 6 + 0.5) * S; // -3..3 m
  g.strokeStyle = '#5d3a1e';
  g.lineWidth = 8;
  g.lineCap = 'round';
  for (let i = 0; i < 5; i++) {
    const m = (i - 2) * 1.3;
    g.beginPath(); g.moveTo(px(-2.6), px(m)); g.lineTo(px(2.6), px(m)); g.stroke();
    g.beginPath(); g.moveTo(px(m), px(-2.6)); g.lineTo(px(m), px(2.6)); g.stroke();
  }
  for (let x = 0; x < 4; x++) {
    for (let y = 0; y < 4; y++) {
      if ((x + y) % 2 !== 0) continue;
      g.beginPath(); g.moveTo(px((x - 2) * 1.3), px((y - 2) * 1.3)); g.lineTo(px((x - 1) * 1.3), px((y - 1) * 1.3)); g.stroke();
      g.beginPath(); g.moveTo(px((x - 1) * 1.3), px((y - 2) * 1.3)); g.lineTo(px((x - 2) * 1.3), px((y - 1) * 1.3)); g.stroke();
    }
  }
  for (let i = 0; i < 25; i++) {
    const [x, z] = cellXZ(i);
    g.fillStyle = '#fffdf4';
    g.beginPath();
    g.arc(px(x), px(z), 15, 0, Math.PI * 2);
    g.fill();
    g.lineWidth = 3;
    g.strokeStyle = 'rgba(23,33,43,0.4)';
    g.stroke();
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
