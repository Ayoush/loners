// Mancala: a long carved wooden boat board. Congklak gets stores and pale
// cowrie seeds; ayo dark wood and seeds; gebeta warm wood and red seeds.
import * as THREE from 'three';
import type { GameEvent, GameView } from '../../shared/protocol.ts';
import type { ArtCtx, GameArt, MakeArt } from './types.ts';

interface MancData {
  rule: 'congklak' | 'ayo' | 'gebeta';
  pits: number;
  board: number[];
  order: string[];
  captured: [number, number];
  legal: number[];
  lastPath: number[];
  lastGain: number;
}

const PAPER = '#fbf4e4', INK = '#17212b';
const TOP_Y = 0.44;
const reduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

function dataOf(v: GameView): MancData {
  return v.data as unknown as MancData;
}

const WOOD: Record<MancData['rule'], { hull: string; deck: string; carve: string }> = {
  congklak: { hull: '#9a5a2e', deck: '#c08a4a', carve: '#5d3a1e' },
  ayo: { hull: '#5d3a1e', deck: '#7a4a26', carve: '#e8d9b0' },
  gebeta: { hull: '#8a5a33', deck: '#b07a3e', carve: '#4a2410' },
};

export const make: MakeArt = (ctx: ArtCtx): GameArt => {
  const opt = ctx.def.opts.rule;
  const rule: MancData['rule'] = opt === 'ayo' || opt === 'gebeta' ? opt : 'congklak';
  const pal = WOOD[rule];
  const root = new THREE.Group();
  ctx.scene.add(root);
  const disposables: { dispose(): void }[] = [];
  const track = <T extends { dispose(): void }>(x: T): T => { disposables.push(x); return x; };

  // Boat hull: pointed-oval outline extruded, deck with carved rings on top.
  function boatOutline(s: number): THREE.Shape {
    const sh = new THREE.Shape();
    const L = 3.7 * s, W = 1.3 * s;
    sh.moveTo(-L, 0);
    sh.quadraticCurveTo(-L * 0.72, W, -L * 0.3, W);
    sh.lineTo(L * 0.3, W);
    sh.quadraticCurveTo(L * 0.72, W, L, 0);
    sh.quadraticCurveTo(L * 0.72, -W, L * 0.3, -W);
    sh.lineTo(-L * 0.3, -W);
    sh.quadraticCurveTo(-L * 0.72, -W, -L, 0);
    return sh;
  }
  const hullGeo = track(new THREE.ExtrudeGeometry(boatOutline(1), {
    depth: 0.34, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.06, bevelSegments: 2,
  }));
  hullGeo.rotateX(-Math.PI / 2);
  const hull = new THREE.Mesh(hullGeo, track(new THREE.MeshStandardMaterial({ color: pal.hull, roughness: 0.6, metalness: 0 })));
  hull.position.y = 0.06;
  hull.castShadow = true;
  hull.receiveShadow = true;
  root.add(hull);
  // Raised prow knobs on both ends.
  const knobGeo = track(new THREE.SphereGeometry(0.22, 12, 10));
  const knobMat = track(new THREE.MeshStandardMaterial({ color: pal.carve, roughness: 0.55, metalness: 0 }));
  for (const s of [-1, 1]) {
    const knob = new THREE.Mesh(knobGeo, knobMat);
    knob.position.set(s * 3.7, 0.5, 0);
    knob.castShadow = true;
    root.add(knob);
  }
  // Cloth mat under the boat.
  const mat = new THREE.Mesh(
    track(new THREE.BoxGeometry(8.2, 0.08, 3.6)),
    track(new THREE.MeshStandardMaterial({ color: rule === 'ayo' ? '#23395d' : '#7a2e2e', roughness: 0.9, metalness: 0 })),
  );
  mat.position.y = -0.02;
  mat.receiveShadow = true;
  root.add(mat);

  let spacing = 0.8;
  const rowZ = 0.72;
  const pitPos = (i: number, n: number): THREE.Vector3 => {
    if (rule === 'congklak') {
      if (i === n) return new THREE.Vector3(-(n * spacing) / 2 - 0.7, TOP_Y, 0);
      if (i === 2 * n + 1) return new THREE.Vector3((n * spacing) / 2 + 0.7, TOP_Y, 0);
      const side = i < n ? 0 : 1;
      const k = side === 0 ? i : i - (n + 1);
      const x = side === 0 ? -((n - 1) * spacing) / 2 + k * spacing : ((n - 1) * spacing) / 2 - k * spacing;
      return new THREE.Vector3(x, TOP_Y, side === 0 ? rowZ : -rowZ);
    }
    const side = i < n ? 0 : 1;
    const k = side === 0 ? i : i - n;
    const x = side === 0 ? -((n - 1) * spacing) / 2 + k * spacing : ((n - 1) * spacing) / 2 - k * spacing;
    return new THREE.Vector3(x, TOP_Y, side === 0 ? rowZ : -rowZ);
  };

  // Deck painting: carved rings around pits, rule motifs along the edge.
  const deckCanvas = document.createElement('canvas');
  deckCanvas.width = 1024; deckCanvas.height = 384;
  const deckTex = track(new THREE.CanvasTexture(deckCanvas));
  deckTex.colorSpace = THREE.SRGBColorSpace;
  deckTex.anisotropy = 4;
  let deckMesh: THREE.Mesh | null = null;
  function paintDeck(n: number): void {
    const g = deckCanvas.getContext('2d') as CanvasRenderingContext2D;
    g.fillStyle = pal.deck;
    g.fillRect(0, 0, 1024, 384);
    const px = (x: number): number => ((x / 8.2) + 0.5) * 1024;
    const pz = (z: number): number => ((z / 3.6) + 0.5) * 384;
    g.strokeStyle = pal.carve;
    g.globalAlpha = 0.8;
    g.lineWidth = 5;
    // Edge motif: waves for congklak, dots for ayo, cross-hatch for gebeta.
    for (let x = 30; x < 1024; x += 46) {
      g.beginPath();
      if (rule === 'congklak') {
        g.arc(x, 26, 12, Math.PI, 0);
        g.stroke();
        g.beginPath();
        g.arc(x, 358, 12, 0, Math.PI);
        g.stroke();
      } else if (rule === 'ayo') {
        g.fillStyle = pal.carve;
        g.beginPath(); g.arc(x, 26, 6, 0, Math.PI * 2); g.fill();
        g.beginPath(); g.arc(x, 358, 6, 0, Math.PI * 2); g.fill();
      } else {
        g.beginPath(); g.moveTo(x - 9, 17); g.lineTo(x + 9, 35); g.stroke();
        g.beginPath(); g.moveTo(x - 9, 349); g.lineTo(x + 9, 367); g.stroke();
      }
    }
    g.globalAlpha = 1;
    const count = rule === 'congklak' ? 2 * n + 2 : 2 * n;
    for (let i = 0; i < count; i++) {
      const c = pitPos(i, n);
      const isStore = rule === 'congklak' && (i === n || i === 2 * n + 1);
      const r = (isStore ? 0.46 : 0.32) / 8.2 * 1024;
      g.lineWidth = isStore ? 7 : 5;
      g.strokeStyle = pal.carve;
      for (const rr of [r, r * 0.72]) {
        g.beginPath();
        g.arc(px(c.x), pz(c.z), rr, 0, Math.PI * 2);
        g.stroke();
      }
    }
    deckTex.needsUpdate = true;
  }
  function buildDeck(): void {
    if (deckMesh) { root.remove(deckMesh); }
    const geo = track(new THREE.ShapeGeometry(boatOutline(0.94)));
    geo.rotateX(-Math.PI / 2);
    deckMesh = new THREE.Mesh(geo, track(new THREE.MeshStandardMaterial({ map: deckTex, roughness: 0.75, metalness: 0 })));
    deckMesh.position.y = TOP_Y - 0.02;
    deckMesh.receiveShadow = true;
    root.add(deckMesh);
  }

  const hitMeshes: THREE.Mesh[] = [];
  const rings: THREE.Mesh[] = [];
  const bowls: THREE.Mesh[] = [];
  function buildPits(n: number): void {
    spacing = n === 7 ? 0.8 : 0.95;
    for (const m of [...hitMeshes, ...bowls, ...rings]) root.remove(m);
    hitMeshes.length = 0; bowls.length = 0; rings.length = 0;
    paintDeck(n);
    buildDeck();
    const count = rule === 'congklak' ? 2 * n + 2 : 2 * n;
    const bowlMat = track(new THREE.MeshStandardMaterial({ color: '#2e1c0e', roughness: 0.9, metalness: 0 }));
    const lipMat = track(new THREE.MeshStandardMaterial({ color: pal.carve, roughness: 0.55, metalness: 0 }));
    for (let i = 0; i < count; i++) {
      const c = pitPos(i, n);
      const isStore = rule === 'congklak' && (i === n || i === 2 * n + 1);
      const r = isStore ? 0.4 : 0.28;
      const bowl = new THREE.Mesh(track(new THREE.CylinderGeometry(r, r * 0.65, 0.18, 20)), bowlMat);
      bowl.position.copy(c).add(new THREE.Vector3(0, -0.1, 0));
      root.add(bowl);
      bowls.push(bowl);
      const lip = new THREE.Mesh(track(new THREE.TorusGeometry(r, 0.05, 10, 24)), lipMat);
      lip.rotation.x = Math.PI / 2;
      lip.position.copy(c).add(new THREE.Vector3(0, 0.0, 0));
      root.add(lip);
      bowls.push(lip);
      const hit = new THREE.Mesh(track(new THREE.CylinderGeometry(r + 0.2, r + 0.2, 0.34, 8)), track(new THREE.MeshBasicMaterial({ visible: false })));
      hit.position.copy(c);
      hit.userData.pit = i;
      root.add(hit);
      hitMeshes.push(hit);
      const ring = new THREE.Mesh(
        track(new THREE.RingGeometry(r + 0.06, r + 0.17, 28)),
        track(new THREE.MeshBasicMaterial({ color: '#fff3c4', transparent: true, opacity: 0, side: THREE.DoubleSide })),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.copy(c).add(new THREE.Vector3(0, 0.03, 0));
      root.add(ring);
      rings.push(ring);
    }
  }

  // Big count labels above every pit.
  const labels: { spr: THREE.Sprite; last: number }[] = [];
  function buildLabels(n: number): void {
    for (const l of labels) root.remove(l.spr);
    labels.length = 0;
    const count = rule === 'congklak' ? 2 * n + 2 : 2 * n;
    for (let i = 0; i < count; i++) {
      const cv = document.createElement('canvas');
      cv.width = 128; cv.height = 64;
      const tex = track(new THREE.CanvasTexture(cv));
      tex.colorSpace = THREE.SRGBColorSpace;
      const spr = new THREE.Sprite(track(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false })));
      spr.scale.set(0.95, 0.47, 1);
      const c = pitPos(i, n);
      spr.position.set(c.x, c.y + 0.62, c.z);
      root.add(spr);
      labels.push({ spr, last: -1 });
      drawLabel(cv, tex, 0);
    }
  }
  function drawLabel(cv: HTMLCanvasElement, tex: THREE.CanvasTexture, n: number): void {
    const g = cv.getContext('2d') as CanvasRenderingContext2D;
    g.clearRect(0, 0, cv.width, cv.height);
    g.fillStyle = PAPER;
    g.beginPath();
    g.roundRect(18, 4, 92, 56, 16);
    g.fill();
    g.lineWidth = 3;
    g.strokeStyle = INK;
    g.globalAlpha = 0.25;
    g.stroke();
    g.globalAlpha = 1;
    g.fillStyle = INK;
    g.font = 'bold 38px Mukta, sans-serif';
    g.textAlign = 'center';
    g.fillText(String(n), 64, 46);
    tex.needsUpdate = true;
  }

  // Seeds: one instanced mesh per rule look. Each seed eases towards its slot.
  const PMAX = 160;
  const seedGeo = rule === 'congklak'
    ? track(new THREE.SphereGeometry(0.085, 10, 8))
    : track(new THREE.SphereGeometry(rule === 'gebeta' ? 0.088 : 0.075, 10, 8));
  const seeds = new THREE.InstancedMesh(
    seedGeo,
    track(new THREE.MeshStandardMaterial({
      color: rule === 'congklak' ? '#f0e4c8' : rule === 'gebeta' ? '#a04a2a' : '#d9b06a',
      roughness: rule === 'congklak' ? 0.35 : 0.5, metalness: 0,
    })), PMAX);
  seeds.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  seeds.frustumCulled = false;
  seeds.castShadow = true;
  root.add(seeds);
  const seedPos: THREE.Vector3[] = Array.from({ length: PMAX }, () => new THREE.Vector3(0, -5, 0));
  const seedTgt: THREE.Vector3[] = Array.from({ length: PMAX }, () => new THREE.Vector3(0, -5, 0));
  const dummy = new THREE.Object3D();
  for (let i = 0; i < PMAX; i++) {
    dummy.position.copy(seedPos[i] as THREE.Vector3);
    dummy.scale.set(1, rule === 'congklak' ? 0.55 : 0.9, 1);
    dummy.updateMatrix();
    seeds.setMatrixAt(i, dummy.matrix);
  }
  const squishY = rule === 'congklak' ? 0.55 : 0.9;
  function slotPos(pit: THREE.Vector3, k: number, big: boolean): THREE.Vector3 {
    const r = big ? 0.26 : 0.17;
    const a = k * 2.4;
    const rr = r * Math.sqrt((k % 8) / 8);
    return new THREE.Vector3(pit.x + Math.cos(a) * rr, pit.y + 0.08 + (k > 7 ? 0.1 : 0), pit.z + Math.sin(a) * rr);
  }
  let lastSig = '';
  let lastPathSig = '';
  let ripple = -1;
  let rippleT = 0;
  function syncSeeds(d: MancData): void {
    const sig = d.board.join(',') + '|' + d.captured.join(',');
    if (sig === lastSig) return;
    lastSig = sig;
    const perPit = 8;
    let si = 0;
    d.board.forEach((count, i) => {
      const c = pitPos(i, d.pits);
      const big = rule === 'congklak' && (i === d.pits || i === 2 * d.pits + 1);
      const show = Math.min(count, perPit);
      for (let k = 0; k < show && si < PMAX; k++, si++) seedTgt[si]?.copy(slotPos(c, k, big));
    });
    if (rule !== 'congklak') {
      d.captured.forEach((count, side) => {
        const cx = side === 0 ? -3.4 : 3.4;
        const show = Math.min(count, 14);
        for (let k = 0; k < show && si < PMAX; k++, si++) {
          seedTgt[si]?.set(cx + (k % 4) * 0.15 - 0.22, TOP_Y + 0.1 + Math.floor(k / 8) * 0.12, (side === 0 ? 1.0 : -1.0) + Math.floor((k % 8) / 4) * 0.15);
        }
      });
    }
    for (let i = si; i < PMAX; i++) seedTgt[i]?.set(0, -5, 0);
  }

  // Countdown pill: time left before the server sows for you.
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
  // Turn marker: a marigold bar that lights the side about to sow.
  const sideMark = new THREE.Mesh(
    track(new THREE.BoxGeometry(3.4, 0.06, 0.18)),
    track(new THREE.MeshBasicMaterial({ color: '#f2a33a', transparent: true, opacity: 0 })),
  );
  root.add(sideMark);

  const ray = new THREE.Raycaster();
  const ptr = new THREE.Vector2();
  let sel = 0;
  let lastView: GameView | null = null;
  function myTurn(v: GameView): boolean {
    return !!ctx.myId() && v.turn === ctx.myId();
  }
  function onTap(e: PointerEvent): void {
    if (!lastView || !myTurn(lastView)) return;
    const d = dataOf(lastView);
    const rect = ctx.canvas.getBoundingClientRect();
    ptr.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    ray.setFromCamera(ptr, ctx.camera);
    const hits = ray.intersectObjects(hitMeshes, false);
    if (hits.length === 0) return;
    const pit = (hits[0] as THREE.Intersection).object.userData.pit as number;
    if (d.legal.includes(pit)) { ctx.play('click'); ctx.act({ a: 'sow', n: pit }); }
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
      if (d.legal.length > 0) { ctx.play('click'); ctx.act({ a: 'sow', n: d.legal[sel % d.legal.length] }); }
    }
  }
  window.addEventListener('keydown', onKey);

  // Particles for captures and relays.
  const parts: { p: THREE.Vector3; v: THREE.Vector3; life: number; max: number; c: THREE.Color }[] = [];
  const puff = new THREE.InstancedMesh(
    track(new THREE.TetrahedronGeometry(0.06)), track(new THREE.MeshBasicMaterial({ color: '#ffffff' })), 120);
  puff.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  puff.frustumCulled = false;
  root.add(puff);
  function burst(at: THREE.Vector3, color: string, n: number, up = 2.4): void {
    if (reduced()) return;
    for (let i = 0; i < n && parts.length < 120; i++) {
      parts.push({
        p: at.clone(),
        v: new THREE.Vector3((Math.random() - 0.5) * 2, Math.random() * 2 + 0.8, (Math.random() - 0.5) * 2),
        life: 0, max: 0.6 + Math.random() * 0.4, c: new THREE.Color(color),
      });
    }
  }

  let built = 0;
  let turnId: string | null = null;
  function update(v: GameView, t: number, dt: number): void {
    lastView = v;
    const d = dataOf(v);
    // Turn marker hugs the side about to sow and breathes while they think.
    const turnIdx = v.turn ? d.order.indexOf(v.turn) : -1;
    if (turnIdx === 0 || turnIdx === 1) {
      const z = turnIdx === 0 ? rowZ + 0.52 : -rowZ - 0.52;
      sideMark.position.set(0, TOP_Y + 0.02, z);
      (sideMark.material as THREE.MeshBasicMaterial).opacity = v.phase === 'over'
        ? 0 : reduced() ? 0.85 : 0.6 + 0.35 * Math.sin(t * 5);
    } else {
      (sideMark.material as THREE.MeshBasicMaterial).opacity = 0;
    }
    if (myTurn(v) && v.phase === 'play') {
      const sig = `${v.turn}|${d.board.join(',')}`;
      if (sig !== clockSig) { clockSig = sig; clockT0 = performance.now(); }
      const left = Math.max(0, TURN_SECS - (performance.now() - clockT0) / 1000);
      clock.style.display = 'flex';
      clockText.textContent = `Your sowing: auto in ${Math.ceil(left)}s`;
      clockRing.style.background = `conic-gradient(#f2a33a ${Math.round((left / TURN_SECS) * 360)}deg, rgba(251,244,228,.25) 0deg)`;
    } else {
      clock.style.display = 'none';
      clockSig = '';
    }
    if (d.pits !== built) {
      built = d.pits;
      buildPits(d.pits);
      buildLabels(d.pits);
      lastSig = '';
    }
    // Your side sits nearest the camera.
    const mySide = ctx.myId() ? d.order.indexOf(ctx.myId() as string) : -1;
    root.rotation.y += ((mySide === 1 ? Math.PI : 0) - root.rotation.y) * Math.min(1, dt * 3);
    syncSeeds(d);
    if (v.turn !== turnId) { turnId = v.turn; sel = 0; if (myTurn(v)) ctx.play('click'); }
    const legalSet = new Set(myTurn(v) ? d.legal : []);
    // Every legal pit glows the same; the single Tab-selected pit only stands
    // out while the choice is narrow, never when the whole side is playable.
    const solo = d.legal.length < Math.max(1, d.pits);
    rings.forEach((ring, i) => {
      const m = ring.material as THREE.MeshBasicMaterial;
      const on = legalSet.has(i);
      const selOn = on && solo && d.legal[sel % Math.max(1, d.legal.length)] === i;
      m.opacity += ((on ? (selOn ? 1 : 0.78 + 0.22 * Math.sin(t * 6)) : 0) - m.opacity) * Math.min(1, dt * 10);
      ring.scale.setScalar(selOn ? 1.15 : 1);
    });
    d.board.forEach((count, i) => {
      const l = labels[i];
      if (l && l.last !== count) {
        l.last = count;
        const tex = (l.spr.material as THREE.SpriteMaterial).map as THREE.CanvasTexture;
        const cv = tex.image as HTMLCanvasElement;
        drawLabel(cv, tex, count);
      }
    });
    // Ripple along the last sow path with staggered knocks.
    const pathSig = d.lastPath.join(',');
    if (pathSig !== lastPathSig) {
      lastPathSig = pathSig;
      ripple = d.lastPath.length > 0 ? 0 : -1;
      rippleT = 0;
    }
    if (ripple >= 0 && d.lastPath.length > 0) {
      rippleT += dt;
      const idx = Math.floor(rippleT * 7);
      if (idx >= d.lastPath.length) ripple = -1;
      else if (idx !== ripple) {
        ripple = idx;
        const pit = d.lastPath[idx] as number;
        burst(pitPos(pit, d.pits), '#e8d9b0', 4);
        if (idx % 2 === 0) ctx.play('step');
      }
    }
    const f = reduced() ? 1 : Math.min(1, dt * 7);
    for (let i = 0; i < PMAX; i++) {
      const p = seedPos[i] as THREE.Vector3, q = seedTgt[i] as THREE.Vector3;
      p.lerp(q, f);
      dummy.position.copy(p);
      dummy.rotation.set(0, i * 1.7, 0);
      dummy.scale.set(1, squishY, 1.1);
      dummy.updateMatrix();
      seeds.setMatrixAt(i, dummy.matrix);
    }
    seeds.instanceMatrix.needsUpdate = true;
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i] as { p: THREE.Vector3; v: THREE.Vector3; life: number; max: number };
      p.life += dt;
      if (p.life >= p.max) { parts.splice(i, 1); continue; }
      p.v.y -= 5 * dt;
      p.p.addScaledVector(p.v, dt);
    }
    for (let i = 0; i < 120; i++) {
      const p = parts[i];
      if (p) {
        dummy.position.copy(p.p);
        dummy.scale.setScalar(1 - p.life / p.max);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        puff.setMatrixAt(i, dummy.matrix);
        puff.setColorAt(i, p.c);
      } else {
        dummy.position.set(0, -10, 0);
        dummy.scale.setScalar(0.001);
        dummy.updateMatrix();
        puff.setMatrixAt(i, dummy.matrix);
      }
    }
    puff.instanceMatrix.needsUpdate = true;
    if (puff.instanceColor) puff.instanceColor.needsUpdate = true;
  }

  function event(ev: GameEvent): void {
    if (ev.e === 'over') {
      const won = lastView?.winners?.includes(ctx.myId() as string);
      ctx.play(won ? 'win' : 'lose');
      burst(new THREE.Vector3(0, 1.5, 0), won ? '#f2a33a' : '#9db3c4', 50, 3);
      ctx.shake(0.3);
      const word = rule === 'congklak' ? 'Menang!' : rule === 'ayo' ? 'Ayo!' : 'Beteley!';
      ctx.word(won ? word : 'Khel khatm!', { x: 0, y: 2, z: 0 }, won ? '#c8443a' : '#23395d');
      return;
    }
    if (ev.e !== 'fx') return;
    const fx = ev as { e: 'fx'; name: string; text?: string; n?: number };
    if (fx.name === 'capture') {
      ctx.play('smash');
      ctx.shake(0.28);
      burst(new THREE.Vector3(0, 1, 0), '#f2a33a', 22);
      ctx.word(fx.text ?? 'Panen!', { x: 0, y: 1.6, z: 0 }, '#c8443a');
    } else if (fx.name === 'again') {
      ctx.play('count');
      ctx.word(fx.text ?? 'Again!', { x: 0, y: 1.6, z: 0 }, '#3d7a57');
    } else if (fx.text) {
      ctx.word(fx.text, { x: 0, y: 1.6, z: 0 });
    }
  }
  function hint(v: GameView): string {
    if (v.phase === 'over') return 'Round over. Well played.';
    if (v.phase === 'countdown') return 'Take your seat at the board.';
    if (!myTurn(v)) return v.turn ? `Waiting on ${ctx.nameOf(v.turn)}.` : 'Waiting for players.';
    const d = dataOf(v);
    return d.legal.length > 0 ? 'Your sowing. Tap a glowing pit, or Tab then Enter.' : 'No pits to sow. Passing.';
  }
  function scoreLine(v: GameView): string {
    const d = dataOf(v);
    return d.order.map((id, i) => {
      const s = rule === 'congklak'
        ? d.board[i === 0 ? d.pits : 2 * d.pits + 1] as number
        : d.captured[i as 0 | 1] as number;
      return `${ctx.nameOf(id)} ${s}`;
    }).join(' · ');
  }
  function cam(): { pos: THREE.Vector3; look: THREE.Vector3; fov?: number } | null {
    // The boat is 8.2 m long: stand back so the whole hull, both knobs and
    // every count label fit with air around them.
    // Narrow screens get a farther pose so the whole board stays in frame.
    const narrow = (ctx.canvas.clientWidth || 1) < (ctx.canvas.clientHeight || 1);
    return narrow
      ? { pos: new THREE.Vector3(0, 11.5, 9.5), look: new THREE.Vector3(0, 0, 0.3), fov: 52 }
      : { pos: new THREE.Vector3(0, 9.0, 5.2), look: new THREE.Vector3(0, 0, 0), fov: 52 };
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
  }
  return { update, event, hint, scoreLine, cam, capture, dispose };
};
