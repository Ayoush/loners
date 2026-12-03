// Hop client art: chalk grids ring the arena, one per player, with canvas
// label textures, a hopping clay marker, the thrown stone, and big foot
// buttons plus a timing meter for the stone toss.
import * as THREE from 'three';
import type { GameView } from '../../shared/protocol';
import type { GameArt, MakeArt } from './types';
import { gridOf, type HopCell } from '../../shared/games/hop.ts';

const CHEER: Record<string, string[]> = {
  engklek: ['Asyik!', 'Hore!'],
  amarelinha: ['Céu!', 'Boa!'],
  suwe: ['Wani!', 'Maju!'],
  segno: ['ቆንጆ!', 'አሪፍ!'],
  klassiki: ['Здорово!', 'Давай!'],
};

interface PState { cell: number; stone: number; goal: number; dir: string; stage: string; done: boolean; faults: number; cleared: number[] }

function clay(color: string): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.7, metalness: 0 });
}

export const make: MakeArt = (ctx): GameArt => {
  const g = new THREE.Group();
  ctx.scene.add(g);
  const disposables: { dispose(): void }[] = [];
  const track = <T extends { dispose(): void }>(t: T): T => (disposables.push(t), t);

  const kind = String((ctx.def.opts as Record<string, unknown>).cells ?? 'engklek');
  const words = CHEER[kind] ?? CHEER.engklek as string[];

  // Label textures, shared by every grid.
  const labelCache = new Map<string, THREE.CanvasTexture>();
  function labelTex(text: string): THREE.CanvasTexture {
    let t = labelCache.get(text);
    if (!t) {
      const c = document.createElement('canvas');
      c.width = 256; c.height = 128;
      const cx = c.getContext('2d') as CanvasRenderingContext2D;
      cx.fillStyle = 'rgba(0,0,0,0)';
      cx.clearRect(0, 0, 256, 128);
      cx.font = '700 76px Mukta, sans-serif';
      cx.textAlign = 'center'; cx.textBaseline = 'middle';
      cx.lineWidth = 10;
      cx.strokeStyle = '#17212b';
      cx.strokeText(text.slice(0, 10), 128, 68);
      cx.fillStyle = '#fbf4e4';
      cx.fillText(text.slice(0, 10), 128, 68);
      t = new THREE.CanvasTexture(c);
      labelCache.set(text, t);
      disposables.push(t);
    }
    return t;
  }

  // Shared unit geometries: every cell scales the same quad, and each grid
  // draws all of its chalk borders in one LineSegments call, so a full
  // six-grid table stays inside the scene draw budget.
  const fillGeo = track(new THREE.PlaneGeometry(1, 1));
  const labelGeo = track(new THREE.PlaneGeometry(1, 1));
  const markerGeo = track(new THREE.SphereGeometry(0.14, 14, 14));
  const stoneGeo = track(new THREE.CylinderGeometry(0.12, 0.12, 0.035, 14));
  const edgeMat = track(new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 1 }));
  const markerMat = track(clay('#e8a13c'));
  const stoneMat = track(clay('#3a3f4a'));

  // Per-player grid groups, rebuilt when the order changes.
  let builtFor = '';
  const grids = new Map<string, THREE.Group>();
  const markers = new Map<string, THREE.Mesh>();
  const stones = new Map<string, THREE.Mesh>();
  const cellMeshes = new Map<string, THREE.Mesh[]>();

  // The view can arrive late, partial, or for a spectator, so every access
  // below falls back to an empty table instead of throwing on a missing key.
  function dataOf(v: GameView): { layout: HopCell[]; order: string[]; players: Record<string, PState> } {
    const d = (v.data ?? {}) as { layout?: HopCell[]; order?: string[]; players?: Record<string, PState> };
    return {
      layout: Array.isArray(d.layout) ? d.layout : [],
      order: Array.isArray(d.order) ? d.order : [],
      players: d.players ?? {},
    };
  }

  function build(v: GameView): void {
    const d = dataOf(v);
    const key = d.order.join(',');
    if (key === builtFor) return;
    builtFor = key;
    for (const [, grp] of grids) g.remove(grp);
    grids.clear(); markers.clear(); stones.clear(); cellMeshes.clear();
    for (const id of d.order) {
      const gp = gridOf(d.order, id);
      const grp = new THREE.Group();
      grp.position.set(gp.x, 0.02, gp.z);
      grp.rotation.y = gp.yaw;
      g.add(grp);
      grids.set(id, grp);
      const cells: THREE.Mesh[] = [];
      const edgePts: number[] = [];
      d.layout.forEach((cell, i) => {
        const w = cell.feet === 2 ? 1.7 : 0.9;
        const m = new THREE.Mesh(
          fillGeo,
          track(new THREE.MeshBasicMaterial({ color: 0xfbf4e4, transparent: true, opacity: 0.55, side: THREE.DoubleSide })),
        );
        m.rotation.x = -Math.PI / 2;
        m.scale.set(w, 0.9, 1);
        m.position.set(0, 0.01, (i + 1) * 1.05); // columns run toward the arena centre
        grp.add(m);
        cells.push(m);
        const cz = (i + 1) * 1.05;
        const x0 = -w / 2, x1 = w / 2, z0 = cz - 0.45, z1 = cz + 0.45;
        edgePts.push(x0, 0.015, z0, x1, 0.015, z0, x1, 0.015, z0, x1, 0.015, z1,
          x1, 0.015, z1, x0, 0.015, z1, x0, 0.015, z1, x0, 0.015, z0);
        const lab = new THREE.Mesh(
          labelGeo,
          track(new THREE.MeshBasicMaterial({ map: labelTex(cell.label), transparent: true, depthWrite: false })),
        );
        lab.rotation.x = -Math.PI / 2;
        lab.scale.set(Math.min(w * 0.95, 1.5), 0.45, 1);
        lab.position.set(0, 0.02, (i + 1) * 1.05 + 0.28);
        grp.add(lab);
      });
      const edgeGeo = track(new THREE.BufferGeometry());
      edgeGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(edgePts), 3));
      grp.add(new THREE.LineSegments(edgeGeo, edgeMat));
      cellMeshes.set(id, cells);
      const marker = new THREE.Mesh(markerGeo, markerMat);
      grp.add(marker);
      markers.set(id, marker);
      // Flat clay pebble, 0.12 m across, the size of a real hopscotch stone.
      const stone = new THREE.Mesh(stoneGeo, stoneMat);
      grp.add(stone);
      stones.set(id, stone);
    }
  }

  // Controls: one centred dock above the chat and emotes. The dock itself
  // ignores touches; only the buttons take them.
  const pad = document.createElement('div');
  pad.style.cssText = 'position:absolute;left:50%;transform:translateX(-50%);bottom:calc(84px + env(safe-area-inset-bottom));width:min(460px,calc(100% - 24px));display:none;flex-direction:column;gap:8px;pointer-events:none;';
  const dockMedia = document.createElement('style');
  dockMedia.textContent = '@media (max-width:720px){.hop-dock{bottom:140px !important;}}';
  document.head.appendChild(dockMedia);
  pad.classList.add('hop-dock');
  const meter = document.createElement('div');
  meter.style.cssText = 'height:14px;border-radius:7px;background:rgba(23,33,43,.35);position:relative;overflow:hidden;';
  const needle = document.createElement('div');
  needle.style.cssText = 'position:absolute;top:0;bottom:0;width:6px;background:#f2a33a;border-radius:3px;';
  meter.appendChild(needle);
  const row = document.createElement('div');
  row.style.cssText = 'display:flex;gap:10px;';
  function bigBtn(text: string): HTMLButtonElement {
    const b = document.createElement('button');
    b.textContent = text;
    b.style.cssText = 'flex:1;min-height:52px;border-radius:14px;border:1px solid rgba(23,33,43,.12);background:#fbf4e4;color:#17212b;font-size:17px;font-weight:700;pointer-events:auto;';
    row.appendChild(b);
    return b;
  }
  const tossBtn = bigBtn('Toss stone');
  const leftBtn = bigBtn('Left foot');
  const rightBtn = bigBtn('Right foot');
  const bothBtn = bigBtn('Both feet');
  pad.appendChild(meter);
  pad.appendChild(row);
  ctx.overlay.appendChild(pad);

  let meterT = 0;
  function myState(v: GameView): PState | null {
    const me = ctx.myId();
    if (!me) return null;
    return dataOf(v).players[me] ?? null;
  }
  function sendStone(v: GameView): void {
    const d = dataOf(v);
    const me = ctx.myId();
    const p = (me ? d.players[me] : null) ?? null;
    if (!me || !p || p.stage !== 'throw' || v.phase !== 'play') return;
    const cleared = Array.isArray(p.cleared) ? p.cleared : [];
    const open = d.layout.map((_, i) => i).filter((i) => !cleared.includes(i));
    if (open.length === 0) return;
    const n = open[Math.floor(meterT * open.length) % open.length] as number;
    ctx.act({ a: 'stone', n });
    ctx.play('throw');
  }
  let wantCell = -99;
  function sendHopAt(n: number, m: 1 | 2): void {
    ctx.act({ a: 'hop', n, m });
    ctx.play('step');
  }
  tossBtn.onclick = () => sendStone(lastV as GameView);
  leftBtn.onclick = () => sendHopAt(wantCell, 1);
  rightBtn.onclick = () => sendHopAt(wantCell, 1);
  bothBtn.onclick = () => sendHopAt(wantCell, 2);
  let lastV: GameView | null = null;

  const onKey = (e: KeyboardEvent): void => {
    if (!lastV || !ctx.myId()) return;
    const tgt = e.target as HTMLElement | null;
    if (tgt && (tgt.tagName === 'INPUT' || tgt.tagName === 'TEXTAREA')) return;
    if (e.key === 't' || e.key === 'T' || (e.key === ' ' && myState(lastV)?.stage === 'throw')) {
      e.preventDefault(); sendStone(lastV);
    } else if (e.key === 'ArrowLeft') sendHopAt(wantCell, 1);
    else if (e.key === 'ArrowRight') sendHopAt(wantCell, 1);
    else if (e.key === 'ArrowUp') sendHopAt(wantCell, 2);
  };
  window.addEventListener('keydown', onKey);

  const art: GameArt = {
    update(v: GameView, t: number, dt: number): void {
      lastV = v;
      build(v);
      const d = dataOf(v);
      meterT = (t * 0.7) % 1;
      needle.style.left = `calc(${(meterT * 100).toFixed(1)}% - 3px)`;
      const me = ctx.myId();
      const mine = (me ? d.players[me] : null) ?? null;
      const playing = !!me && !!mine && !mine.done && v.phase === 'play';
      pad.style.display = playing ? 'flex' : 'none';
      const showFeet = !!mine && mine.stage === 'hop';
      tossBtn.style.display = mine && mine.stage === 'throw' ? '' : 'none';
      for (const b of [leftBtn, rightBtn, bothBtn]) b.style.display = showFeet ? '' : 'none';
      meter.style.display = mine && mine.stage === 'throw' ? '' : 'none';
      if (mine && mine.stage === 'hop') {
        // The cell the server expects next (mirrors the engine rule).
        wantCell = wantNext(d.layout, mine);
      }
      for (const id of d.order) {
        const grp = grids.get(id);
        const mk = markers.get(id);
        const st = stones.get(id);
        const p = d.players[id];
        if (!grp || !mk || !st || !p) continue;
        const cleared = Array.isArray(p.cleared) ? p.cleared : [];
        const cells = cellMeshes.get(id) ?? [];
        cells.forEach((cm, i) => {
          const mat = cm.material as THREE.MeshBasicMaterial;
          if (cleared.includes(i)) { mat.color.set('#3d7a57'); mat.opacity = 0.55; }
          else if (i === p.stone) { mat.color.set('#c8443a'); mat.opacity = 0.6; }
          else if (i === wantCell && id === me && p.stage === 'hop') { mat.color.set('#f2a33a'); mat.opacity = 0.6; }
          else { mat.color.set('#fbf4e4'); mat.opacity = 0.35; }
        });
        const bounce = p.stage === 'hop' ? Math.abs(Math.sin(t * 7)) * 0.25 : 0;
        const cz = p.cell < 0 ? -0.3 : (p.cell + 1) * 1.05;
        mk.position.set(0, 0.25 + bounce, cz);
        const squash = 1 - bounce * 0.5;
        mk.scale.set(1 + bounce * 0.4, squash, 1 + bounce * 0.4);
        st.visible = p.stone >= 0;
        if (p.stone >= 0) st.position.set(0.25, 0.03, (p.stone + 1) * 1.05);
        const rig = ctx.rigOf(id);
        rig?.setHalo(p.done ? '#3d7a57' : id === v.turn ? '#f2a33a' : null);
        void rig;
      }
      void dt;
    },
    event(ev): void {
      if (ev.e === 'fx' && ev.name === 'hop') {
        ctx.play('step');
      } else if (ev.e === 'fx' && ev.name === 'fault' && ev.id) {
        const p = ctx.posOf(ev.id);
        if (p) ctx.word(ev.text === 'wobble' ? 'Whoa!' : 'Oops!', { x: p.x, y: 1.8, z: p.z }, '#c8443a');
        if (ev.id === ctx.myId()) ctx.shake(0.4);
        ctx.play('lose');
      } else if (ev.e === 'fx' && (ev.name === 'clear' || ev.name === 'finish') && ev.id) {
        const p = ctx.posOf(ev.id);
        const w = words[Math.floor(Math.random() * words.length)] as string;
        if (p) ctx.word(ev.name === 'finish' ? `${w} ★` : w, { x: p.x, y: 1.9, z: p.z }, '#3d7a57');
        ctx.play(ev.name === 'finish' ? 'win' : 'place');
        if (ev.name === 'finish' && ev.id === ctx.myId()) ctx.shake(0.3);
      } else if (ev.e === 'fx' && ev.name === 'toss') {
        ctx.play('throw');
      } else if (ev.e === 'over' && lastV) {
        const won = !!ctx.myId() && (lastV.winners ?? []).includes(ctx.myId() as string);
        const w = (lastV.winners ?? [])[0];
        if (w) ctx.word(won ? 'You cleared every cell!' : `${ctx.nameOf(w)} cleared every cell!`, { x: 0, y: 2.4, z: 0 }, won ? '#3d7a57' : '#23395d');
        ctx.play(won ? 'win' : 'over');
        if (won) ctx.shake(0.25);
      }
    },
    hint(v: GameView): string {
      const mine = myState(v);
      if (v.phase === 'over') {
        const w = (v.winners ?? [])[0];
        if (!w) return 'Round over, lovely hopping.';
        return w === ctx.myId() ? 'You cleared every cell first. Lovely hopping.' : `${ctx.nameOf(w)} cleared every cell first.`;
      }
      if (!mine || mine.done) return 'Watch the grids, first to clear every cell wins.';
      if (mine.stage === 'throw') return 'Tap Toss stone to throw at the highlighted cell.';
      return 'Hop to the lit cell: one foot, or both feet together on wide cells.';
    },
    scoreLine(v: GameView): string {
      const d = dataOf(v);
      const me = ctx.myId();
      const items = d.order.map((id) => {
        const p = d.players[id];
        const n = p && Array.isArray(p.cleared) ? p.cleared.length : 0;
        return { id, text: `${ctx.nameOf(id)} ${n}/${d.layout.length}`, n };
      });
      // Crowded grids show only the leader plus your own entry.
      if (items.length <= 2) return items.map((i) => i.text).join(' · ');
      let best = items[0] as { id: string; text: string; n: number };
      for (const i of items) if (i.n > best.n) best = i;
      const mine = me ? items.find((i) => i.id === me) : undefined;
      if (!mine || mine.id === best.id) return best.text;
      return `${best.text} · ${mine.text}`;
    },
    cam(v: GameView): { pos: THREE.Vector3; look: THREE.Vector3; fov?: number } | null {
      const d = dataOf(v);
      if (d.order.length === 0 || d.layout.length === 0) return null;
      const focusId = (ctx.myId() && d.order.includes(ctx.myId() as string) ? ctx.myId() : d.order[0]) as string | null;
      if (!focusId || v.phase === 'over') return null;
      const gp = gridOf(d.order, focusId);
      // Own grid rides the vertical middle with the traveller clear of the
      // dock: look just past the start line, the numbered cells above it.
      const ol = Math.hypot(gp.x, gp.z) || 1;
      const ox = gp.x / ol, oz = gp.z / ol;
      const sx = -oz * 1.3, sz = ox * 1.3;
      return {
        pos: new THREE.Vector3(gp.x + ox * 4.4 + sx, 4.0, gp.z + oz * 4.4 + sz),
        look: new THREE.Vector3(gp.x - ox * 2.2, 0.3, gp.z - oz * 2.2),
        fov: 52,
      };
    },
    capture(v: GameView): boolean {
      const mine = myState(v);
      return !!mine && !mine.done && v.phase === 'play';
    },
    dispose(): void {
      window.removeEventListener('keydown', onKey);
      pad.remove();
      dockMedia.remove();
      ctx.scene.remove(g);
      for (const t2 of disposables) t2.dispose();
    },
  };
  return art;
};

// Client mirror of the engine's expected-cell rule (for the highlight only;
// the server is the source of truth and rejects mistakes).
function wantNext(layout: HopCell[], p: PState): number {
  const top = layout.length - 1;
  if (p.stage !== 'hop') return -99;
  if (p.dir === 'out') {
    let next = p.cell + 1;
    if (next === p.stone && next !== top) next += 1;
    if (next > top) return p.cell - 1;
    return next;
  }
  return p.cell - 1;
}
