// The game, drawn on the ground: den and team halos, pittu stones, the ball,
// throw aiming with a dotted arc, and floating word pop-ups with sounds.
import * as THREE from 'three';
import type { Act, GameEvent, GameView as GameState } from '../shared/protocol.ts';
import { audio } from '../audio.ts';

export interface GameViewHandle {
  applyGame(g: GameState): void;
  applyEvent(ev: GameEvent): void;
  update(t: number, dt: number): void;
  charging(): boolean;
  dispose(): void;
}

const KUMKUM = '#c8443a';
const INDIGO = '#23395d';
const MARIGOLD = '#f2a33a';
const STONE_N = 7;
const CHARGE_S = 1.1;

/** Floating words come from the game: Baraf Pani pops Baraf/Pani, not Vish/Amrit. */
function wordFor(e: GameEvent['e'], gameId: string | null): string | null {
  const baraf = gameId === 'barafpani';
  switch (e) {
    case 'tag': return 'Pakda!';
    case 'freeze': return baraf ? 'Baraf!' : 'Vish!';
    case 'free': return baraf ? 'Pani!' : 'Amrit!';
    case 'hit': return 'Out!';
    case 'pittu': return 'Pittu Garam!';
    default: return null;
  }
}

export function createGameView(opts: {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  overlay: HTMLElement;
  canvas: HTMLElement;
  heightAt: (x: number, z: number) => number;
  posOf: (id: string) => { x: number; z: number } | null;
  rigOf: (id: string) => { headHeight: number } | null;
  myId: () => string | null;
  camYaw: () => number;
  aimActive: () => boolean;
  isTyping: () => boolean;
  sendAct: (a: Act) => void;
}): GameViewHandle {
  const { scene, camera, overlay, heightAt } = opts;

  let game: GameState | null = null;
  let dead = false;

  // Halos: one soft ground ring per highlighted player.
  const haloGeo = new THREE.RingGeometry(0.55, 0.78, 40);
  haloGeo.rotateX(-Math.PI / 2);
  const haloMats = new Map<string, THREE.MeshBasicMaterial>();
  const halos = new Map<string, THREE.Mesh>();
  function haloMat(color: string): THREE.MeshBasicMaterial {
    let m = haloMats.get(color);
    if (!m) {
      m = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, depthWrite: false });
      haloMats.set(color, m);
    }
    return m;
  }
  function setHalo(id: string, color: string | null): void {
    const old = halos.get(id);
    if (!color) {
      if (old) { scene.remove(old); halos.delete(id); }
      return;
    }
    if (old && old.material === haloMat(color)) return;
    if (old) scene.remove(old);
    const mesh = new THREE.Mesh(haloGeo, haloMat(color));
    mesh.renderOrder = 4;
    scene.add(mesh);
    halos.set(id, mesh);
  }

  let frozenOn = new Set<string>();
  function syncFrozen(next: Set<string>): void {
    for (const id of frozenOn) {
      if (!next.has(id)) {
        try { (opts.rigOf(id) as { setFrozen?: (on: boolean) => void } | null)?.setFrozen?.(false); } catch { /* keep going */ }
      }
    }
    for (const id of next) {
      if (!frozenOn.has(id)) {
        try { (opts.rigOf(id) as { setFrozen?: (on: boolean) => void } | null)?.setFrozen?.(true); } catch { /* keep going */ }
      }
    }
    frozenOn = next;
  }

  // Pittu stones: one instanced set of flat rounded stones.
  const stoneGeo = new THREE.CylinderGeometry(0.5, 0.56, 0.16, 20);
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xe6d9bd, roughness: 0.8, metalness: 0 });
  const stones = new THREE.InstancedMesh(stoneGeo, stoneMat, STONE_N);
  stones.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  stones.frustumCulled = false;
  stones.visible = false;
  scene.add(stones);
  const dummy = new THREE.Object3D();

  // The ball.
  const ballMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.13, 20, 14),
    new THREE.MeshStandardMaterial({ color: MARIGOLD, roughness: 0.55, metalness: 0 }),
  );
  ballMesh.visible = false;
  scene.add(ballMesh);
  const ballPos = new THREE.Vector3(0, 0.5, 0);
  let ballInit = false;

  // Aiming arc: a dotted line through the predicted flight.
  const arcGeo = new THREE.BufferGeometry();
  const arcPts = new Float32Array(25 * 3);
  arcGeo.setAttribute('position', new THREE.BufferAttribute(arcPts, 3));
  const arcMat = new THREE.LineDashedMaterial({ color: 0x23395d, dashSize: 0.22, gapSize: 0.16, transparent: true, opacity: 0.9 });
  const arc = new THREE.Line(arcGeo, arcMat);
  arc.frustumCulled = false;
  arc.visible = false;
  scene.add(arc);

  // Charge UI: power bar + hold-to-throw button, only while aiming.
  const aimUI = document.createElement('div');
  aimUI.className = 'gv-aim';
  aimUI.hidden = true;
  const powerBar = document.createElement('div');
  powerBar.className = 'gv-power';
  const powerFill = document.createElement('div');
  powerFill.className = 'gv-power-fill';
  powerBar.appendChild(powerFill);
  const throwBtn = document.createElement('button');
  throwBtn.type = 'button';
  throwBtn.className = 'gv-throw';
  throwBtn.textContent = 'Hold to throw';
  throwBtn.setAttribute('aria-label', 'Hold to charge the throw, let go to throw');
  aimUI.append(powerBar, throwBtn);
  overlay.appendChild(aimUI);

  let charge = -1; // -1 = not charging, else 0..1
  let spaceDown = false;

  function startCharge(): void {
    if (dead || charge >= 0 || !opts.aimActive() || opts.isTyping()) return;
    charge = 0;
    arc.visible = true;
  }
  function releaseCharge(): void {
    if (charge < 0) return;
    const power = charge;
    charge = -1;
    arc.visible = false;
    powerFill.style.transform = 'scaleY(0)';
    if (dead || !opts.aimActive()) return;
    if (power < 0.05) return; // accidental tap: no throw
    try { opts.sendAct({ a: 'throw', yaw: opts.camYaw(), power: Math.min(1, power) }); } catch { /* report path only */ }
  }

  const onCanvasDown = (e: PointerEvent): void => {
    if (e.button !== 0 || e.pointerType === 'touch') return;
    startCharge();
  };
  const onCanvasUp = (e: PointerEvent): void => {
    if (e.button !== 0 || e.pointerType === 'touch') return;
    releaseCharge();
  };
  const onKeyDown = (e: KeyboardEvent): void => {
    if (e.code !== 'Space' || e.repeat || spaceDown) return;
    if (opts.isTyping() || !opts.aimActive()) return;
    spaceDown = true;
    e.preventDefault();
    startCharge();
  };
  const onKeyUp = (e: KeyboardEvent): void => {
    if (e.code !== 'Space') return;
    if (!spaceDown) return;
    spaceDown = false;
    releaseCharge();
  };
  const onThrowDown = (e: PointerEvent): void => {
    e.preventDefault();
    startCharge();
  };
  const onThrowUp = (): void => releaseCharge();
  opts.canvas.addEventListener('pointerdown', onCanvasDown);
  window.addEventListener('pointerup', onCanvasUp);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  throwBtn.addEventListener('pointerdown', onThrowDown);
  throwBtn.addEventListener('pointerup', onThrowUp);
  throwBtn.addEventListener('pointercancel', onThrowUp);

  function myPos(): { x: number; z: number } | null {
    const id = opts.myId();
    return id ? opts.posOf(id) : null;
  }

  function updateArc(): void {
    const me = myPos();
    if (!me || charge < 0) { arc.visible = false; return; }
    const yaw = opts.camYaw();
    const power = charge;
    const dx = -Math.sin(yaw);
    const dz = -Math.cos(yaw);
    const y0 = heightAt(me.x, me.z) + 1.4;
    const v = 4 + 7 * power;
    const vy = 3 + 3 * power;
    let px = me.x + dx * 0.5;
    let py = y0;
    let pz = me.z + dz * 0.5;
    let vx = dx * v;
    let vz = dz * v;
    let vyNow = vy;
    const step = 0.09;
    for (let i = 0; i < 25; i++) {
      arcPts[i * 3] = px;
      arcPts[i * 3 + 1] = Math.max(py, heightAt(px, pz) + 0.05);
      arcPts[i * 3 + 2] = pz;
      vyNow -= 9.8 * step;
      px += vx * step;
      py += vyNow * step;
      pz += vz * step;
      vx *= 1 - 0.06 * step;
      vz *= 1 - 0.06 * step;
      if (py <= heightAt(px, pz)) {
        for (let j = i + 1; j < 25; j++) {
          arcPts[j * 3] = px;
          arcPts[j * 3 + 1] = heightAt(px, pz) + 0.05;
          arcPts[j * 3 + 2] = pz;
        }
        break;
      }
    }
    arcGeo.attributes.position.needsUpdate = true;
    arc.computeLineDistances();
    arc.visible = true;
  }

  const projV = new THREE.Vector3();
  function popup(text: string, at: { x: number; y: number; z: number } | null, dy = 0): void {
    const el = document.createElement('div');
    el.className = 'gv-word';
    el.textContent = text;
    if (at) {
      projV.set(at.x, at.y, at.z).project(camera);
      if (projV.z < 1) {
        const w = overlay.clientWidth;
        const h = overlay.clientHeight;
        el.style.left = `${((projV.x * 0.5 + 0.5) * w).toFixed(0)}px`;
        el.style.top = `${((-projV.y * 0.5 + 0.5) * h - 40 + dy).toFixed(0)}px`;
      }
    }
    overlay.appendChild(el);
    el.addEventListener('animationend', () => el.remove());
    window.setTimeout(() => el.remove(), 2200);
  }

  function headPos(id: string): { x: number; y: number; z: number } {
    const p = opts.posOf(id);
    const rig = opts.rigOf(id);
    const head = (rig?.headHeight ?? 1.5) + 0.6;
    if (!p) return { x: 0, y: head + 1, z: 0 };
    return { x: p.x, y: heightAt(p.x, p.z) + head, z: p.z };
  }

  function applyGame(g: GameState): void {
    game = g;
    const live = g.phase === 'countdown' || g.phase === 'break' || g.phase === 'play';
    // Halos: den in kumkum, pittu teams in marigold/indigo.
    const want = new Map<string, string>();
    if (live) {
      for (const id of g.it) want.set(id, KUMKUM);
      for (const [id, role] of Object.entries(g.team)) {
        if (!want.has(id)) want.set(id, role === 'break' ? MARIGOLD : INDIGO);
      }
    }
    for (const id of [...halos.keys()]) {
      if (!want.has(id)) setHalo(id, null);
    }
    for (const [id, color] of want) setHalo(id, color);
    syncFrozen(new Set(live ? g.frozen : []));
    stones.visible = g.kind === 'pittu' && live;
    ballMesh.visible = g.kind === 'pittu' && live && g.ball !== null;
    if (g.ball) {
      if (!ballInit) { ballPos.set(g.ball.x, g.ball.y, g.ball.z); ballInit = true; }
      if (g.ball.holder) ballInit = false; // re-seat when it leaves a hand
    }
    aimUI.hidden = !opts.aimActive();
    if (!opts.aimActive() && charge >= 0) {
      charge = -1;
      arc.visible = false;
    }
  }

  function applyEvent(ev: GameEvent): void {
    try { audio.play(ev.e); } catch { /* sound must not break the scene */ }
    const word = wordFor(ev.e, game?.game ?? null);
    if (!word) return;
    switch (ev.e) {
      case 'tag':
      case 'hit':
        popup(word, headPos(ev.id));
        break;
      case 'freeze':
      case 'free': {
        const at = headPos(ev.id);
        popup(word, at);
        if (ev.e === 'freeze' && game?.game === 'barafpani' && ev.id === opts.myId()) {
          popup('Ice! You are frozen. A friend must touch you.', at, 34);
        }
        break;
      }
      case 'pittu':
        popup(word, { x: 0, y: heightAt(0, 0) + 2.5, z: 0 });
        break;
      default:
        break;
    }
  }

  const tmpV = new THREE.Vector3();

  function update(t: number, _dt: number): void {
    if (dead) return;
    // Halos follow their players.
    for (const [id, mesh] of halos) {
      const p = opts.posOf(id);
      if (!p) { mesh.visible = false; continue; }
      mesh.visible = true;
      mesh.position.set(p.x, heightAt(p.x, p.z) + 0.06, p.z);
      const s = 1 + 0.05 * Math.sin(t * 3 + p.x);
      mesh.scale.set(s, 1, s);
    }
    if (game && game.kind === 'pittu' && stones.visible) {
      // Stacked stones pile at the first placed stone; carried ones ride heads.
      let baseX = 0;
      let baseZ = 0;
      let placedCount = 0;
      for (const s of game.stones) {
        if (s.placed) {
          if (placedCount === 0) { baseX = s.x; baseZ = s.z; }
          placedCount += 1;
        }
      }
      let level = 0;
      for (let i = 0; i < STONE_N; i++) {
        const s = game.stones[i];
        if (s && s.placed) {
          const sc = 1 - i * 0.08;
          dummy.position.set(baseX, heightAt(baseX, baseZ) + 0.08 + level * 0.17, baseZ);
          dummy.scale.set(sc, 1, sc);
          level += 1;
        } else if (s && s.by) {
          const p = opts.posOf(s.by);
          const sc = 1 - i * 0.08;
          if (p) {
            const rig = opts.rigOf(s.by);
            const top = heightAt(p.x, p.z) + (rig?.headHeight ?? 1.5) + 0.45;
            dummy.position.set(p.x, top + Math.sin(t * 2 + i) * 0.03, p.z);
            dummy.scale.set(sc, 1, sc);
          } else {
            dummy.position.set(0, -10, 0);
            dummy.scale.set(0.001, 0.001, 0.001);
          }
        } else if (s) {
          const sc = 1 - i * 0.08;
          dummy.position.set(s.x, heightAt(s.x, s.z) + 0.08, s.z);
          dummy.scale.set(sc, 1, sc);
        } else {
          dummy.position.set(0, -10, 0);
          dummy.scale.set(0.001, 0.001, 0.001);
        }
        dummy.rotation.set(0, i * 0.7, 0);
        dummy.updateMatrix();
        stones.setMatrixAt(i, dummy.matrix);
      }
      stones.instanceMatrix.needsUpdate = true;
    }
    if (game && game.kind === 'pittu' && game.ball && ballMesh.visible) {
      const b = game.ball;
      if (b.holder) {
        const p = opts.posOf(b.holder);
        if (p) {
          const rig = opts.rigOf(b.holder);
          const top = heightAt(p.x, p.z) + (rig?.headHeight ?? 1.5) + 0.4;
          tmpV.set(p.x, top, p.z);
          ballPos.lerp(tmpV, 1 - Math.exp(-14 * _dt));
        }
      } else {
        tmpV.set(b.x, Math.max(b.y, heightAt(b.x, b.z) + 0.18), b.z);
        ballPos.lerp(tmpV, ballInit ? 1 - Math.exp(-10 * _dt) : 1);
        ballInit = true;
      }
      ballMesh.position.copy(ballPos);
    }
    if (charge >= 0) {
      charge = Math.min(1, charge + _dt / CHARGE_S);
      powerFill.style.transform = `scaleY(${charge.toFixed(3)})`;
      if (opts.aimActive()) {
        aimUI.hidden = false;
        updateArc();
      } else {
        charge = -1;
        arc.visible = false;
        aimUI.hidden = true;
      }
    } else if (game) {
      aimUI.hidden = !opts.aimActive();
    }
  }

  function dispose(): void {
    if (dead) return;
    dead = true;
    opts.canvas.removeEventListener('pointerdown', onCanvasDown);
    window.removeEventListener('pointerup', onCanvasUp);
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    throwBtn.removeEventListener('pointerdown', onThrowDown);
    throwBtn.removeEventListener('pointerup', onThrowUp);
    throwBtn.removeEventListener('pointercancel', onThrowUp);
    for (const id of [...halos.keys()]) setHalo(id, null);
    for (const m of haloMats.values()) m.dispose();
    haloMats.clear();
    haloGeo.dispose();
    syncFrozen(new Set());
    scene.remove(stones);
    stoneGeo.dispose();
    stoneMat.dispose();
    scene.remove(ballMesh);
    ballMesh.geometry.dispose();
    (ballMesh.material as THREE.Material).dispose();
    scene.remove(arc);
    arcGeo.dispose();
    arcMat.dispose();
    aimUI.remove();
  }

  return { applyGame, applyEvent, update, charging: () => charge >= 0, dispose };
}
