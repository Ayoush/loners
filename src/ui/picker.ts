import * as THREE from 'three';
import type { Mounted } from '../contract.ts';
import type { Base, Look } from '../shared/protocol.ts';
import { BASES, DEFAULT_LOOK, EMOTES, NAME_LEN } from '../shared/protocol.ts';
import { makeCharacter } from '../place/characters.ts';
import './picker.css';

export interface PickerOptions {
  name: string;
  look: Look;
  onDone(name: string, look: Look): void;
  onCancel?: () => void;
}

// His palette: coat 6 palette + 2 soft extras; hat 6 palette + 1 soft extra;
// skin 6 palette tones (read as fur for the dog).
const COAT = ['#c9442f', '#e8742a', '#f2b134', '#1673c9', '#2f7d32', '#c8402e', '#e8a2b0', '#9fb8d8'];
const HAT = ['#0b3d91', '#c9442f', '#f2b134', '#2f7d32', '#8b5a34', '#f3e6cf', '#8a7bb8'];
const HAT_NONE = 'none';
const SKIN = ['#f3e6cf', '#f0d9a6', '#d8b97a', '#8b5a34', '#8a6a55', '#5e4637'];

const BASE_LABEL: Record<Base, string> = {
  fisher: 'Captain',
  kid: 'Kid',
  grandma: 'Grandma',
  sailor: 'Sailor',
  dog: 'Pup',
};

const rand = (n: number) => Math.floor(Math.random() * n);
const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const skinWord = (base: Base) => (base === 'dog' ? 'Fur' : 'Skin');

interface SwatchRow {
  kind: 'coat' | 'hat' | 'skin';
  buttons: HTMLButtonElement[];
  values: string[];
  group: HTMLDivElement;
  labelEl: HTMLDivElement;
}

export function openPicker(el: HTMLElement, opts: PickerOptions): Mounted {
  const look: Look = { ...DEFAULT_LOOK, ...opts.look };
  let name = (opts.name || '').slice(0, NAME_LEN);
  let disposed = false;
  let yaw = 0; // face the camera on first paint; the turntable spins from here
  let spinVel = 0;

  const back = document.createElement('div');
  back.className = 'pk-back';
  back.innerHTML = `
    <div class="pk-sheet" role="dialog" aria-modal="true" aria-labelledby="pk-title">
      <div class="pk-stage">
        <canvas class="pk-canvas" tabindex="0" role="img" aria-label="3D preview of your traveller. Arrow keys spin it."></canvas>
        <p class="pk-hint">Drag to spin</p>
      </div>
      <form class="pk-form" novalidate>
        <div class="pk-head">
          <h2 id="pk-title">Choose your traveller</h2>
          <p class="pk-sub">A little clay traveller. It belongs to no country.</p>
        </div>
        <div class="pk-scroll">
          <div class="pk-row-label" id="pk-base-label">Character</div>
          <div class="pk-bases" role="radiogroup" aria-labelledby="pk-base-label"></div>
          <div class="pk-row-label" data-label="coat">Coat</div>
          <div class="pk-swatches" role="radiogroup" aria-label="Coat colour" data-row="coat"></div>
          <div class="pk-row-label" data-label="hat">Hat</div>
          <div class="pk-swatches" role="radiogroup" aria-label="Hat colour" data-row="hat"></div>
          <div class="pk-row-label" data-label="skin">${skinWord(look.base)}</div>
          <div class="pk-swatches" role="radiogroup" aria-label="Skin colour" data-row="skin"></div>
          <label class="pk-name" for="pk-name-input">Your name</label>
          <input id="pk-name-input" class="pk-text" name="traveller-name" maxlength="${NAME_LEN}" autocomplete="off"
            aria-describedby="pk-namehelp" />
          <p class="pk-namehelp" id="pk-namehelp">Up to ${NAME_LEN} letters, shown above your traveller.</p>
        </div>
        <div class="pk-actions">
          <button type="button" class="pk-btn pk-shuffle">Random</button>
          ${opts.onCancel ? '<button type="button" class="pk-btn pk-back-btn">Back</button>' : ''}
          <button type="submit" class="pk-btn pk-go">Start exploring</button>
        </div>
      </form>
    </div>`;
  el.append(back);

  const canvas = back.querySelector('.pk-canvas') as HTMLCanvasElement;
  const form = back.querySelector('.pk-form') as HTMLFormElement;
  const nameInput = back.querySelector('.pk-text') as HTMLInputElement;
  nameInput.value = name;

  // ---- live 3D turntable ----
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 20);
  camera.position.set(0, 0.95, 2.9);
  camera.lookAt(0, 0.62, 0);
  scene.add(new THREE.HemisphereLight(0xfff6e6, 0x8aa0b8, 0.9));
  const key = new THREE.DirectionalLight(0xffe8c4, 1.6);
  key.position.set(1.6, 3, 2.2);
  key.castShadow = true;
  key.shadow.mapSize.set(512, 512);
  scene.add(key);
  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(0.6, 40).rotateX(-Math.PI / 2),
    new THREE.ShadowMaterial({ opacity: 0.2 }),
  );
  ground.position.y = 0.001;
  ground.receiveShadow = true;
  scene.add(ground);
  const stand = new THREE.Group();
  scene.add(stand);

  let preview = makeCharacter(look);
  stand.add(preview.root);
  const rebuild = (wave: boolean) => {
    stand.remove(preview.root);
    preview.dispose();
    preview = makeCharacter(look);
    stand.add(preview.root);
    if (wave && !reduceMotion()) preview.playEmote('wave');
  };

  // ---- controls ----
  const rows: SwatchRow[] = [];
  const refreshAria = () => {
    back.querySelector<HTMLButtonElement>('.pk-bases')!.querySelectorAll('button').forEach((b) => {
      b.setAttribute('aria-checked', String(b.dataset.value === look.base));
    });
    for (const row of rows) {
      const current = row.kind === 'coat' ? look.coat : row.kind === 'hat' ? look.hat : look.skin;
      if (row.kind === 'skin') row.labelEl.textContent = skinWord(look.base);
      for (const b of row.buttons) {
        const v = b.dataset.value ?? '';
        if (row.kind === 'skin') b.dataset.word = skinWord(look.base);
        b.setAttribute('aria-checked', String(current === v));
        b.setAttribute('aria-label', v === HAT_NONE ? 'No hat' : `${b.dataset.word} colour ${v}`);
      }
    }
  };

  const baseGroup = back.querySelector('.pk-bases') as HTMLDivElement;
  for (const base of BASES) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'pk-base';
    b.dataset.value = base;
    b.setAttribute('role', 'radio');
    b.textContent = BASE_LABEL[base];
    b.setAttribute('aria-label', `Character ${BASE_LABEL[base]}`);
    b.addEventListener('click', () => {
      if (look.base === base) return;
      look.base = base;
      back.querySelector('[data-label="skin"]')!.textContent = skinWord(base);
      refreshAria();
      rebuild(true);
    });
    baseGroup.append(b);
  }

  const makeRow = (kind: SwatchRow['kind'], values: string[], withNone: boolean): void => {
    const group = back.querySelector(`[data-row="${kind}"]`) as HTMLDivElement;
    const labelEl = back.querySelector(`[data-label="${kind}"]`) as HTMLDivElement;
    const buttons: HTMLButtonElement[] = [];
    const all = withNone ? [...values, HAT_NONE] : values;
    for (const value of all) {
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.value = value;
      b.dataset.word = kind === 'coat' ? 'Coat' : kind === 'hat' ? 'Hat' : skinWord(look.base);
      b.setAttribute('role', 'radio');
      if (value === HAT_NONE) {
        b.className = 'pk-none';
        b.textContent = 'None';
      } else {
        b.className = 'pk-swatch';
        b.style.background = value;
      }
      b.addEventListener('click', () => {
        if (kind === 'coat' && look.coat !== value) { look.coat = value; refreshAria(); rebuild(false); }
        else if (kind === 'hat' && look.hat !== value) { look.hat = value; refreshAria(); rebuild(false); }
        else if (kind === 'skin' && look.skin !== value) { look.skin = value; refreshAria(); rebuild(false); }
      });
      group.append(b);
      buttons.push(b);
    }
    // Arrow keys move between swatches in the row (selection follows focus).
    group.addEventListener('keydown', (ev) => {
      if (ev.key !== 'ArrowRight' && ev.key !== 'ArrowLeft' && ev.key !== 'ArrowDown' && ev.key !== 'ArrowUp'
        && ev.key !== 'Home' && ev.key !== 'End') return;
      ev.preventDefault();
      const idx = buttons.indexOf(document.activeElement as HTMLButtonElement);
      if (idx < 0) return;
      let next = idx;
      if (ev.key === 'ArrowRight' || ev.key === 'ArrowDown') next = (idx + 1) % buttons.length;
      if (ev.key === 'ArrowLeft' || ev.key === 'ArrowUp') next = (idx - 1 + buttons.length) % buttons.length;
      if (ev.key === 'Home') next = 0;
      if (ev.key === 'End') next = buttons.length - 1;
      buttons[next]!.focus();
      buttons[next]!.click();
    });
    rows.push({ kind, buttons, values: all, group, labelEl });
  };

  makeRow('coat', COAT, false);
  makeRow('hat', HAT, true);
  makeRow('skin', SKIN, false);
  refreshAria();

  (back.querySelector('.pk-shuffle') as HTMLButtonElement).addEventListener('click', (ev) => {
    const prevBase = look.base;
    look.base = BASES[rand(BASES.length)]!;
    look.coat = COAT[rand(COAT.length)]!;
    look.hat = Math.random() < 0.25 ? HAT_NONE : HAT[rand(HAT.length)]!;
    look.skin = SKIN[rand(SKIN.length)]!;
    back.querySelector('[data-label="skin"]')!.textContent = skinWord(look.base);
    refreshAria();
    rebuild(look.base !== prevBase);
    (ev.currentTarget as HTMLButtonElement).focus();
  });

  if (opts.onCancel) {
    (back.querySelector('.pk-back-btn') as HTMLButtonElement).addEventListener('click', () => opts.onCancel!());
  }
  form.addEventListener('submit', (ev) => {
    ev.preventDefault();
    name = nameInput.value.trim().slice(0, NAME_LEN) || 'Traveller';
    opts.onDone(name, { ...look });
  });

  // drag to spin + arrow keys; auto-turntable when idle
  let dragging = false;
  let lastX = 0;
  canvas.addEventListener('pointerdown', (ev) => {
    dragging = true;
    lastX = ev.clientX;
    canvas.setPointerCapture(ev.pointerId);
  });
  canvas.addEventListener('pointermove', (ev) => {
    if (!dragging) return;
    const dx = ev.clientX - lastX;
    lastX = ev.clientX;
    yaw += dx * 0.012;
    spinVel = dx * 0.012;
  });
  const endDrag = () => { dragging = false; };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);
  canvas.addEventListener('keydown', (ev) => {
    if (ev.key === 'ArrowLeft') yaw -= 0.15;
    else if (ev.key === 'ArrowRight') yaw += 0.15;
    else return;
    ev.preventDefault();
  });

  const resize = () => {
    const r = canvas.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return;
    renderer.setSize(r.width, r.height, false);
    camera.aspect = r.width / r.height;
    camera.updateProjectionMatrix();
  };
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  resize();

  let raf = 0;
  let last = performance.now();
  const loop = (now: number) => {
    if (disposed) return;
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    if (!dragging && !reduceMotion()) yaw += dt * 0.5;
    else if (!dragging) spinVel *= 1 - Math.min(1, dt * 4);
    if (!dragging && Math.abs(spinVel) > 0.0001 && !reduceMotion()) {
      yaw += spinVel;
      spinVel *= 1 - Math.min(1, dt * 4);
    }
    stand.rotation.y = yaw;
    preview.update(now / 1000, dt, 0);
    renderer.render(scene, camera);
    raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);

  return {
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      preview.dispose();
      ground.geometry.dispose();
      (ground.material as THREE.Material).dispose();
      renderer.dispose();
      back.remove();
    },
  };
}
