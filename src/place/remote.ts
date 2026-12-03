// Remote travellers: interpolated peer rigs, name tags, chat bubbles and a
// small per-person menu (Mute / Report). makeCharacter() is owned by
// ./characters; resolved through the contract. User text only ever reaches
// the DOM through textContent. Bubbles fade 6 s after they appear and no
// chat history is kept anywhere.
import * as THREE from 'three';
import type { Emote, Look, PlayerState, ServerMsg } from '../shared/protocol.ts';
import type { CharacterRig } from '../contract.ts';
import * as Characters from './characters.ts';

type MakeCharacter = (look: Look) => CharacterRig;
function resolveMakeCharacter(): MakeCharacter {
  const mod = Characters as unknown as { makeCharacter?: MakeCharacter };
  if (typeof mod.makeCharacter !== 'function') {
    throw new Error('[remote] makeCharacter is not available yet (owned by the characters worker)');
  }
  return mod.makeCharacter;
}

export interface Remotes {
  apply(m: ServerMsg): void;
  update(t: number, dt: number): void;
  count(): number;
  list(): Array<{ id: string; bot: boolean }>;
  nameOf(id: string): string | null;
  rigOf(id: string): CharacterRig | null;
  say(id: 'me', text: string): void;
  dispose(): void;
}

const INTERP_DELAY = 0.12;
const SNAP_DIST_SQ = 64;
const MAX_SAMPLES = 3;
const HIDE_DIST = 45;
const BUBBLE_MS = 6000;

interface Sample { t: number; x: number; z: number; yaw: number; speed: number }

interface Peer {
  id: string;
  bot: boolean;
  rig: CharacterRig;
  samples: Sample[];
  wrap: HTMLDivElement;
  bubbleEl: HTMLDivElement;
  bubbleTimer: number;
}

export function createRemotes(opts: {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  overlay: HTMLElement;
  heightAt: (x: number, z: number) => number;
  localId: () => string | null;
  localRig: () => CharacterRig | null;
  localName: string;
  camMode: () => 'third' | 'first';
  onReport: (id: string) => void;
}): Remotes {
  const { scene, camera, overlay, heightAt } = opts;
  const makeCharacter = resolveMakeCharacter();

  const now = () => performance.now() / 1000;
  const peers = new Map<string, Peer>();
  const names = new Map<string, string>();
  const muted = new Set<string>();
  let dead = false;

  const style = document.createElement('style');
  style.textContent = [
    '.rm-wrap{position:absolute;left:0;top:0;display:flex;flex-direction:column;align-items:center;gap:4px;pointer-events:none;will-change:transform;}',
    '.rm-bubble{position:relative;background:#fbf4e4;color:#17212b;font:600 13px Mukta,system-ui,sans-serif;max-width:220px;overflow-wrap:break-word;padding:6px 10px;border-radius:14px;border:1px solid #17212b1f;box-shadow:0 2px 8px #0003;text-align:center;opacity:1;transition:opacity .6s ease;}',
    '.rm-bubble.fading{opacity:0;}',
    '.rm-bubble::after{content:"";position:absolute;left:50%;bottom:-5px;width:10px;height:10px;background:inherit;border-right:1px solid #17212b1f;border-bottom:1px solid #17212b1f;transform:translateX(-50%) rotate(45deg);}',
    '.rm-namerow{display:flex;align-items:center;gap:4px;}',
    '.rm-name{border:none;cursor:pointer;background:#23395d;color:#fbf4e4;font:600 12px Mukta,system-ui,sans-serif;line-height:1.35;padding:2px 10px;border-radius:999px;box-shadow:0 2px 8px #0003;white-space:nowrap;pointer-events:auto;max-width:160px;overflow:hidden;text-overflow:ellipsis;}',
    '.rm-name.you{background:#f2a33a;color:#17212b;}',
    '.rm-menu{position:fixed;z-index:30;display:flex;flex-direction:column;gap:4px;background:#fbf4e4;border:1px solid #17212b1f;border-radius:14px;box-shadow:0 4px 16px #0005;padding:8px;min-width:150px;}',
    '.rm-menu button{border:1px solid #17212b1f;background:#fffdf6;color:#17212b;font:600 14px Mukta,system-ui,sans-serif;border-radius:10px;padding:9px 12px;cursor:pointer;min-height:44px;text-align:left;}',
    '.rm-menu button:hover{background:#f2a33a33;}',
    '.rm-toast{position:fixed;left:50%;bottom:calc(172px + env(safe-area-inset-bottom, 0px));transform:translateX(-50%);z-index:30;background:#23395d;color:#fbf4e4;font:600 14px Mukta,system-ui,sans-serif;padding:10px 16px;border-radius:999px;box-shadow:0 4px 16px #0005;}@media (max-width:560px){.rm-toast{bottom:calc(238px + env(safe-area-inset-bottom, 0px));}}',
  ].join('\n');
  overlay.appendChild(style);

  // Local player's own tag + bubble.
  const localWrap = document.createElement('div');
  localWrap.className = 'rm-wrap';
  localWrap.style.display = 'none';
  const localBubble = document.createElement('div');
  localBubble.className = 'rm-bubble';
  localBubble.hidden = true;
  const localRow = document.createElement('div');
  localRow.className = 'rm-namerow';
  const localNameEl = document.createElement('span');
  localNameEl.className = 'rm-name you';
  localRow.appendChild(localNameEl);
  localWrap.append(localBubble, localRow);
  overlay.appendChild(localWrap);
  let localTimer = 0;
  let ownUntil = performance.now() + 4000; // own tag hides in third person after this

  function refreshLocalName(): void {
    localNameEl.textContent = `${opts.localName} (You)`;
  }
  refreshLocalName();

  // One shared person menu, reused for every peer.
  let menuFor: string | null = null;
  const menu = document.createElement('div');
  menu.className = 'rm-menu';
  menu.hidden = true;
  document.body.appendChild(menu);
  const muteBtn = document.createElement('button');
  muteBtn.type = 'button';
  const reportBtn = document.createElement('button');
  reportBtn.type = 'button';
  reportBtn.textContent = 'Report';
  menu.append(muteBtn, reportBtn);

  function closeMenu(): void {
    menu.hidden = true;
    menuFor = null;
  }

  function toast(text: string): void {
    const el = document.createElement('div');
    el.className = 'rm-toast';
    el.textContent = text;
    document.body.appendChild(el);
    window.setTimeout(() => el.remove(), 3000);
  }

  function hideBubble(id: string): void {
    const peer = peers.get(id);
    if (!peer) return;
    if (peer.bubbleTimer !== 0) window.clearTimeout(peer.bubbleTimer);
    peer.bubbleTimer = 0;
    peer.bubbleEl.classList.remove('fading');
    peer.bubbleEl.hidden = true;
  }

  muteBtn.addEventListener('click', () => {
    if (!menuFor) return;
    if (muted.has(menuFor)) muted.delete(menuFor);
    else {
      muted.add(menuFor);
      hideBubble(menuFor); // muting hides their bubbles at once
    }
    closeMenu();
  });
  reportBtn.addEventListener('click', () => {
    if (!menuFor) return;
    const id = menuFor;
    muted.add(id);
    hideBubble(id); // reporting also mutes
    try { opts.onReport(id); } catch { /* reporting must not break the scene */ }
    closeMenu();
    toast('Thanks. We will look at it.');
  });
  const onDocPointer = (e: PointerEvent): void => {
    if (!menu.hidden && !menu.contains(e.target as Node)) closeMenu();
  };
  const onDocKey = (e: KeyboardEvent): void => {
    if (e.key === 'Escape') closeMenu();
  };
  document.addEventListener('pointerdown', onDocPointer);
  document.addEventListener('keydown', onDocKey);

  function openMenu(peer: Peer, name: string, x: number, y: number): void {
    menuFor = peer.id;
    muteBtn.textContent = muted.has(peer.id) ? `Unmute ${name}` : `Mute ${name}`;
    menu.hidden = false;
    const w = Math.min(window.innerWidth - 170, Math.max(8, x));
    const h = Math.min(window.innerHeight - 140, Math.max(8, y));
    menu.style.left = `${w}px`;
    menu.style.top = `${h}px`;
    muteBtn.focus();
  }

  function showBubble(bubbleEl: HTMLDivElement, text: string, slot: { timer: number }): void {
    bubbleEl.textContent = text;
    bubbleEl.hidden = false;
    bubbleEl.classList.remove('fading');
    if (slot.timer !== 0) window.clearTimeout(slot.timer);
    slot.timer = window.setTimeout(() => {
      slot.timer = 0;
      if (dead) return;
      bubbleEl.classList.add('fading');
      window.setTimeout(() => {
        if (!bubbleEl.classList.contains('fading')) return;
        bubbleEl.hidden = true;
      }, 650);
    }, BUBBLE_MS);
  }

  function makeWrap(p: PlayerState): { wrap: HTMLDivElement; bubbleEl: HTMLDivElement } {
    const wrap = document.createElement('div');
    wrap.className = 'rm-wrap';
    const bubbleEl = document.createElement('div');
    bubbleEl.className = 'rm-bubble';
    bubbleEl.hidden = true;
    const row = document.createElement('div');
    row.className = 'rm-namerow';
    const nameBtn = document.createElement('button');
    nameBtn.type = 'button';
    nameBtn.className = 'rm-name';
    nameBtn.textContent = p.name;
    nameBtn.setAttribute('aria-label', `Actions for ${p.name}`);
    nameBtn.addEventListener('click', (e) => {
      const peer = peers.get(p.id);
      if (!peer) return;
      e.stopPropagation();
      openMenu(peer, p.name, e.clientX, e.clientY);
    });
    row.appendChild(nameBtn);
    // No badge: computer players look like any other traveller. The `bot`
    // flag stays on the wire so people counts exclude them.
    wrap.append(bubbleEl, row);
    overlay.appendChild(wrap);
    return { wrap, bubbleEl };
  }

  function addPeer(p: PlayerState): void {
    names.set(p.id, p.name);
    const old = peers.get(p.id);
    if (old) {
      old.samples.push({ t: now(), x: p.x, z: p.z, yaw: p.yaw, speed: p.speed });
      if (old.samples.length > MAX_SAMPLES) old.samples.splice(0, old.samples.length - MAX_SAMPLES);
      return;
    }
    const rig = makeCharacter(p.look);
    rig.root.position.set(p.x, heightAt(p.x, p.z), p.z);
    rig.root.rotation.y = p.yaw;
    scene.add(rig.root);
    const { wrap, bubbleEl } = makeWrap(p);
    peers.set(p.id, {
      id: p.id, bot: p.bot === true, rig,
      samples: [{ t: now(), x: p.x, z: p.z, yaw: p.yaw, speed: p.speed }],
      wrap, bubbleEl, bubbleTimer: 0,
    });
  }

  function removePeer(id: string): void {
    const peer = peers.get(id);
    if (!peer) return;
    peers.delete(id);
    names.delete(id);
    if (peer.bubbleTimer !== 0) window.clearTimeout(peer.bubbleTimer);
    scene.remove(peer.rig.root);
    peer.rig.dispose();
    peer.wrap.remove();
    if (menuFor === id) closeMenu();
  }

  function reset(list: PlayerState[]): void {
    for (const id of [...peers.keys()]) removePeer(id);
    const me = opts.localId();
    for (const p of list) {
      if (p.id === me) { names.set(p.id, p.name); continue; }
      addPeer(p);
    }
  }

  function apply(m: ServerMsg): void {
    if (dead) return;
    const me = opts.localId();
    switch (m.t) {
      case 'welcome':
        reset(m.peers);
        break;
      case 'join':
        if (m.p.id === me) { names.set(m.p.id, m.p.name); return; }
        addPeer(m.p);
        break;
      case 'leave':
        if (m.id === me) return;
        removePeer(m.id);
        break;
      case 'state': {
        if (m.id === me) return;
        const peer = peers.get(m.id);
        if (!peer) return;
        const s: Sample = { t: now(), x: m.x, z: m.z, yaw: m.yaw, speed: m.speed };
        const prev = peer.samples[peer.samples.length - 1];
        const dx = m.x - prev.x;
        const dz = m.z - prev.z;
        if (dx * dx + dz * dz > SNAP_DIST_SQ) peer.samples = [s];
        else {
          peer.samples.push(s);
          if (peer.samples.length > MAX_SAMPLES) peer.samples.splice(0, peer.samples.length - MAX_SAMPLES);
        }
        break;
      }
      case 'chat': {
        if (m.id === me || muted.has(m.id)) return;
        const peer = peers.get(m.id);
        if (!peer) return;
        const slot = { timer: peer.bubbleTimer };
        showBubble(peer.bubbleEl, m.text, slot);
        peer.bubbleTimer = slot.timer;
        break;
      }
      case 'emote': {
        if (m.id === me) return;
        const fn = (em: Emote) => peers.get(m.id)?.rig.playEmote(em);
        try { fn(m.e); } catch { /* a bad emote must not break the loop */ }
        // DEV-only hook so the e2e probe can assert the peer rig played it.
        if (import.meta.env.DEV) {
          const w = window as unknown as { __lonersPeerEmote?: (id: string, e: Emote) => void };
          try { w.__lonersPeerEmote?.(m.id, m.e); } catch { /* probe only */ }
        }
        break;
      }
      default:
        break; // 'place', 'game', 'ev' are handled by index/gameview
    }
  }

  function lerpAngle(a: number, b: number, k: number): number {
    const d = ((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    return a + d * k;
  }

  function sampleAt(s: Sample[], rt: number): Sample {
    const last = s[s.length - 1];
    if (s.length === 1 || rt <= s[0].t) return s[0];
    if (rt >= last.t) return last;
    for (let i = 0; i < s.length - 1; i++) {
      const a = s[i];
      const b = s[i + 1];
      if (rt >= a.t && rt <= b.t) {
        const span = b.t - a.t;
        const k = span > 1e-6 ? (rt - a.t) / span : 0;
        return {
          t: rt,
          x: a.x + (b.x - a.x) * k,
          z: a.z + (b.z - a.z) * k,
          yaw: lerpAngle(a.yaw, b.yaw, k),
          speed: a.speed + (b.speed - a.speed) * k,
        };
      }
    }
    return last;
  }

  const projV = new THREE.Vector3();

  function toScreen(x: number, y: number, z: number): { sx: number; sy: number } | null {
    projV.set(x, y, z).project(camera);
    if (projV.z > 1) return null;
    const w = overlay.clientWidth;
    const h = overlay.clientHeight;
    if (w === 0 || h === 0) return null;
    return { sx: (projV.x * 0.5 + 0.5) * w, sy: (-projV.y * 0.5 + 0.5) * h };
  }

  function placeWrap(wrap: HTMLDivElement, rootPos: THREE.Vector3, headHeight: number): void {
    const dist = camera.position.distanceTo(rootPos);
    const pt = dist > HIDE_DIST ? null : toScreen(rootPos.x, rootPos.y + headHeight + 0.35, rootPos.z);
    if (!pt) {
      wrap.style.display = 'none';
      return;
    }
    wrap.style.display = 'flex';
    // Small tags that fade with distance, so heads stay uncovered.
    wrap.style.opacity = dist < 8 ? '1' : String(Math.max(0.35, 1 - ((dist - 8) / 37) * 0.65).toFixed(2));
    wrap.style.transform = `translate(${pt.sx.toFixed(1)}px,${pt.sy.toFixed(1)}px) translate(-50%,-100%)`;
  }

  function update(_t: number, dt: number): void {
    if (dead || dt <= 0) return;
    const rt = now() - INTERP_DELAY;
    for (const peer of peers.values()) {
      const p = sampleAt(peer.samples, rt);
      peer.rig.root.position.set(p.x, heightAt(p.x, p.z), p.z);
      peer.rig.root.rotation.y = p.yaw;
      peer.rig.update(_t, dt, p.speed);
      placeWrap(peer.wrap, peer.rig.root.position, peer.rig.headHeight);
    }
    const rig = opts.localRig();
    if (!rig) {
      localWrap.style.display = 'none';
    } else {
      // Your own tag hides in third person a few seconds after it shows.
      const first = opts.camMode() === 'first';
      const tagOn = first || performance.now() < ownUntil;
      localRow.style.display = tagOn ? '' : 'none';
      if (!localBubble.hidden || tagOn || first) {
        placeWrap(localWrap, rig.root.position, rig.headHeight);
        if (!tagOn) localWrap.style.opacity = '1';
      } else {
        localWrap.style.display = 'none';
      }
    }
  }

  function dispose(): void {
    if (dead) return;
    dead = true;
    document.removeEventListener('pointerdown', onDocPointer);
    document.removeEventListener('keydown', onDocKey);
    for (const id of [...peers.keys()]) removePeer(id);
    if (localTimer !== 0) window.clearTimeout(localTimer);
    localWrap.remove();
    menu.remove();
    style.remove();
  }

  return {
    apply,
    update,
    count: () => peers.size,
    list: () => [...peers.values()].map((p) => ({ id: p.id, bot: p.bot })),
    nameOf: (id: string) => {
      if (id === opts.localId()) return opts.localName;
      return names.get(id) ?? null;
    },
    rigOf: (id: string) => {
      if (id === opts.localId()) return opts.localRig();
      return peers.get(id)?.rig ?? null;
    },
    say: (id: 'me', text: string) => {
      if (dead || id !== 'me') return;
      const slot = { timer: localTimer };
      showBubble(localBubble, text, slot);
      localTimer = slot.timer;
      ownUntil = performance.now() + 4000;
    },
    dispose,
  };
}
