import './style.css';
import { audio } from './audio.ts';
import { identity } from './ui/identity.ts';
import { openPassport } from './ui/passport.ts';
import { openAccount } from './ui/account.ts';
import { openStory } from './ui/story.ts';
import { COUNTRIES, PLACES, placeById, type Place } from './shared/world.ts';
import { gameById } from './shared/games/catalog.ts';
import type { Crowd, Look, Online } from './shared/protocol.ts';
import type { Mounted, MountGlobe, MountPlace } from './contract.ts';
import { clouds } from './transition.ts';

// Globe <-> place state machine, driven by the hash: '' = globe,
// '#/IN/thar' = a place. Back button works through hash routing.
// The dive path uses the cloud layer, not the old paper veil.

type GlobeOpts = Parameters<MountGlobe>[1] & { beforeDive?: (p: Place) => Promise<boolean> };

const sceneEl = document.getElementById('scene') as HTMLElement;

const OPEN_ISOS = new Set(COUNTRIES.map((c) => c.iso));
const HINT_KEY = 'loners:seen-enter';

let mounted: Mounted | null = null;
let globeApi: { flyToCountry(iso: string): void } | null = null;
let crowd: Record<string, Crowd> = {};
let pollTimer = 0;
let pendingFly: string | null = null;
let runId = 0;
let onGlobe = true;
let covered = false;
let lastPlace: Place | null = null;
let preloadPlace: Promise<unknown> | null = null;

function webglOK(): boolean {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

function parseHash(): Place | null {
  const m = /^#\/([A-Za-z]{2})\/([A-Za-z]+)/.exec(location.hash);
  if (!m) return null;
  const p = placeById(m[2]!.toLowerCase());
  return p && p.iso === m[1]!.toUpperCase() ? p : null;
}

// ---------- overlay ----------
const overlay = document.createElement('div');
overlay.id = 'overlay';
overlay.innerHTML = `
  <header id="top">
    <div class="brand"><h1>Loners</h1><p>Nobody explores alone</p></div>
    <div class="top-ctl">
      <span id="online" class="online" hidden></span>
      <button id="b-passport" class="btn pill" type="button"></button>
      <button id="b-lb" class="btn pill" type="button">Leaders</button>
      <button id="b-sound" class="btn icon" type="button" aria-pressed="false" aria-label="Mute sound"></button>
      <button id="b-sign" class="btn pill" type="button">Sign in</button>
      <button id="b-char" class="btn pill" type="button">Character</button>
    </div>
  </header>
  <details id="live" open hidden>
    <summary><span id="live-title">Live now</span><span class="live-x" aria-hidden="true"></span></summary>
    <div id="live-list"></div>
  </details>
  <div id="searchbar">
    <label class="vh" for="q">Find a country</label>
    <input id="q" list="qlist" placeholder="Find a country…" autocomplete="off" />
    <datalist id="qlist"></datalist>
  </div>
  <div id="hint" hidden>Drag to spin. Tap a country to begin.</div>
  <div id="toasts" aria-live="polite"></div>`;
document.getElementById('app')!.appendChild(overlay);

const onlineEl = overlay.querySelector<HTMLElement>('#online')!;
const passBtn = overlay.querySelector<HTMLButtonElement>('#b-passport')!;
const lbBtn = overlay.querySelector<HTMLButtonElement>('#b-lb')!;
const liveEl = overlay.querySelector<HTMLDetailsElement>('#live')!;
const liveTitle = overlay.querySelector<HTMLElement>('#live-title')!;
const liveList = overlay.querySelector<HTMLElement>('#live-list')!;
const soundBtn = overlay.querySelector<HTMLButtonElement>('#b-sound')!;
const signBtn = overlay.querySelector<HTMLButtonElement>('#b-sign')!;
const charBtn = overlay.querySelector<HTMLButtonElement>('#b-char')!;
const hintEl = overlay.querySelector<HTMLElement>('#hint')!;
const toastsEl = overlay.querySelector<HTMLElement>('#toasts')!;
const SVG_ON = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor"/><path d="M16 8a5 5 0 010 8M18.5 5.5a9 9 0 010 13" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linecap="round"/></svg>';
const SVG_OFF = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor"/><path d="M16 9l6 6M22 9l-6 6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';

function refreshChrome(): void {
  const n = identity.stamps().length;
  passBtn.textContent = `Passport ${n}/195`;
  const me = identity.me();
  signBtn.textContent = me ? me.email : 'Sign in';
  const m = audio.muted;
  soundBtn.innerHTML = m ? SVG_OFF : SVG_ON;
  soundBtn.setAttribute('aria-pressed', String(m));
  soundBtn.setAttribute('aria-label', m ? 'Unmute sound' : 'Mute sound');
}

function toast(html: string, ms = 6000): HTMLElement {
  const d = document.createElement('div');
  d.className = 'toast';
  d.setAttribute('role', 'status');
  d.innerHTML = html;
  const kill = (): void => d.remove();
  d.querySelector('[data-ok]')?.addEventListener('click', kill);
  toastsEl.appendChild(d);
  window.setTimeout(kill, ms);
  return d;
}

function closedToast(name: string): void {
  const t = toast(`<span>${esc(name)} is not open yet. Ten countries are open now.</span>
    <button class="btn small" data-fly>Fly to India</button>
    <button class="btn small ghost" data-ok>OK</button>`);
  t.querySelector('[data-fly]')!.addEventListener('click', () => {
    audio.play('whoosh');
    globeApi?.flyToCountry('IN');
    t.remove();
  });
}

// ---------- character picker (asked before the dive, never during) ----------
async function pickCharacter(): Promise<{ name: string; look: Look } | null> {
  const mod = await import('./ui/picker.ts');
  return new Promise((resolve) => {
    const host = document.createElement('div');
    host.id = 'picker-host';
    document.body.appendChild(host);
    const ctl = mod.openPicker(host, {
      name: identity.name,
      look: identity.look,
      onDone: (name, look) => {
        ctl.dispose();
        host.remove();
        resolve({ name, look });
      },
      onCancel: () => {
        ctl.dispose();
        host.remove();
        resolve(null);
      },
    });
  });
}

async function beforeDive(place: Place): Promise<boolean> {
  if (!identity.hasCharacter) {
    let picked: { name: string; look: Look } | null = null;
    try {
      picked = await pickCharacter();
    } catch {
      toast('<span>The character picker is still loading. Try again in a moment.</span><button class="btn small ghost" data-ok>OK</button>');
      return false;
    }
    if (!picked) return false;
    identity.saveCharacter(picked.name, picked.look);
  }
  if (!identity.stamps().some((s) => s.iso === place.iso)) {
    location.hash = `#/${place.iso}/journey`; // the journey ends with the stamp, then the player picks a place
    return false;
  }
  return true;
}

function warmPreload(): void {
  if (!preloadPlace) {
    try { preloadPlace = import('./place/index.ts'); }
    catch { preloadPlace = null; }
    preloadPlace?.catch(() => { preloadPlace = null; });
  }
}

// ---------- flows ----------
function disposeMounted(): void {
  stopPoll();
  try { mounted?.dispose(); } catch { /* a broken scene must not trap the user */ }
  mounted = null;
  globeApi = null;
}

function parseJourney(): (typeof COUNTRIES)[number] | null {
  const m = /^#\/([A-Za-z]{2})\/journey$/.exec(location.hash);
  return m ? COUNTRIES.find((c) => c.iso === m[1]!.toUpperCase()) ?? null : null;
}

/** First visit to a country: the narrated walk to the border post, which stamps the passport. */
async function enterJourney(country: (typeof COUNTRIES)[number], my: number): Promise<void> {
  const alive = (): boolean => my === runId;
  if (!identity.hasCharacter) {
    const picked = await pickCharacter().catch(() => null);
    if (!picked) { if (alive()) location.hash = ''; return; }
    identity.saveCharacter(picked.name, picked.look);
  }
  await clouds.cover({ big: country.greeting, small: `${country.greetingLatin} · ${country.name}` });
  covered = true;
  if (!alive()) return;
  disposeMounted();
  try {
    const { mountJourney } = await import('./journey/index.ts');
    if (!alive()) return;
    mounted = mountJourney(sceneEl, {
      country, name: identity.name, look: identity.look,
      onDone: (placeId) => {
        identity.addStamp(country.iso);
        const p = placeId ? placeById(placeId) : null;
        location.hash = p ? `#/${p.iso}/${p.id}` : '';
      },
      onExit: () => { location.hash = ''; },
    });
    audio.ambience('none');
  } catch (e) {
    console.error(e);
    toast('<span>The journey would not open. Back to the globe.</span><button class="btn small ghost" data-ok>OK</button>');
    location.hash = '';
    return;
  }
  if (covered) { covered = false; void clouds.reveal(); }
}

async function render(): Promise<void> {
  const my = ++runId;
  disposeMounted();
  const journey = parseJourney();
  if (journey) {
    onGlobe = false;
    overlay.classList.toggle('in-place', true);
    await enterJourney(journey, my);
    return;
  }
  const place = parseHash();
  onGlobe = !place;
  overlay.classList.toggle('in-place', !onGlobe);
  if (place) await enterPlace(place, my);
  else await mountGlobe(my);
}

/** Direct load / refresh straight into a place: dialogs, then clouds, then in. */
async function enterPlace(place: Place, my: number): Promise<void> {
  const alive = (): boolean => my === runId;
  warmPreload();
  if (!(await beforeDive(place))) {
    if (alive()) location.hash = '';
    return;
  }
  if (!alive()) return;
  const country = COUNTRIES.find((c) => c.iso === place.iso)!;
  await clouds.cover({ big: country.greeting, small: `${country.greetingLatin} · ${place.name}` });
  covered = true;
  if (!alive()) return;
  disposeMounted();
  try {
    const mod = (await (preloadPlace ?? import('./place/index.ts'))) as unknown as { mountPlace: MountPlace };
    if (!alive()) return;
    await mountPlaceMod(mod, place, my);
  } catch {
    if (!alive()) return;
    toast('<span>This place would not open. Back to the globe.</span><button class="btn small ghost" data-ok>OK</button>');
    location.hash = '';
  }
}

async function mountPlaceMod(
  mod: { mountPlace: MountPlace }, place: Place, my: number,
): Promise<void> {
  const alive = (): boolean => my === runId;
  let readyResolve: () => void = () => undefined;
  const ready = new Promise<void>((r) => { readyResolve = r; });
  const m = mod.mountPlace(sceneEl, {
    place,
    name: identity.name,
    look: identity.look,
    onReady: () => readyResolve(),
    onExit: () => {
      // The place rises out first (its worker's animation); then we cover.
      void (async (): Promise<void> => {
        const here = ++runId;
        lastPlace = place;
        await clouds.cover();
        covered = true;
        if (here !== runId) return;
        location.hash = '';
      })();
    },
    onStory: (s) => openStory(place, s),
  });
  mounted = m;
  lastPlace = place;
  audio.ambience(place.id);
  refreshChrome();
  await Promise.race([ready, new Promise((r) => setTimeout(r, 8000))]);
  if (!alive()) return;
  if (covered) {
    covered = false;
    void clouds.reveal();
  }
}

async function mountGlobe(my: number): Promise<void> {
  const alive = (): boolean => my === runId;
  try {
    const mod = (await import('./globe/index.ts')) as unknown as { mountGlobe: MountGlobe };
    if (!alive()) return;
    const opts: GlobeOpts = {
      stamped: () => new Set(identity.stamps().map((s) => s.iso)),
      online: () => crowd,
      ...(lastPlace ? { focus: lastPlace.id } : {}),
      beforeDive,
      onDive: () => {
        try { localStorage.setItem(HINT_KEY, '1'); } catch { /* ignore */ }
        hintEl.hidden = true;
        warmPreload();
      },
      // The dive ends inside white: pushing the hash routes through enterPlace
      // (dialogs pass silently now) and gives Back a real entry back to globe.
      onEnter: (p) => {
        if (my !== runId) return;
        location.hash = `#/${p.iso}/${p.id}`;
      },
      onClosedCountry: (_iso, name) => closedToast(name),
    };
    const m = mod.mountGlobe(sceneEl, opts);
    mounted = m;
    globeApi = m;
    audio.ambience('space');
    if (!localStorage.getItem(HINT_KEY)) hintEl.hidden = false;
    startPoll();
    if (pendingFly) {
      const iso = pendingFly;
      pendingFly = null;
      globeApi.flyToCountry(iso);
    }
    if (covered) {
      covered = false;
      requestAnimationFrame(() => { void clouds.reveal(); });
    }
  } catch {
    sceneEl.innerHTML = '<p class="scene-err">The globe is still being built. Come back soon.</p>';
    if (covered) {
      covered = false;
      void clouds.reveal();
    }
  }
}

// ---------- online polling (globe only, paused when hidden) ----------
async function tickOnline(): Promise<void> {
  if (document.hidden || !onGlobe) return;
  try {
    const res = await fetch('/api/online');
    if (!res.ok) return;
    const data = (await res.json()) as Online;
    crowd = data.places ?? {};
    if (data.total > 0) {
      onlineEl.hidden = false;
      onlineEl.textContent = `${data.total} traveller${data.total === 1 ? '' : 's'} online`;
    } else {
      onlineEl.hidden = true;
    }
    renderLive(data.total, data.places ?? {});
  } catch { /* tolerate failure: keep the last values */ }
}

/** Live now panel: active places with their game and counts. */
function renderLive(total: number, places: Record<string, Crowd>): void {
  const rows = Object.entries(places)
    .filter(([, c]) => (c.playing ?? 0) + (c.exploring ?? 0) > 0)
    .sort((a, b) => (b[1].playing ?? 0) - (a[1].playing ?? 0));
  if (rows.length === 0) {
    liveEl.hidden = true;
    return;
  }
  liveEl.hidden = false;
  liveTitle.textContent = `Live now · ${total}`;
  liveList.innerHTML = '';
  for (const [id, c] of rows) {
    const p = PLACES.find((q) => q.id === id);
    if (!p) continue;
    const g = (c.game ? gameById(c.game)?.name : undefined) ?? gameById(p.game)?.name ?? p.game;
    const playing = c.playing ?? 0;
    const b = document.createElement('button');
    b.className = 'live-row';
    b.type = 'button';
    const here = playing + (c.exploring ?? 0);
    b.innerHTML = `<strong>${esc(p.name)}</strong><span>${esc(g)} · ${playing > 0 ? `${playing} playing` : `${here} here`}</span>`;
    b.setAttribute('aria-label', `Fly to ${p.name}`);
    b.addEventListener('click', () => {
      audio.play('click');
      liveEl.removeAttribute('open');
      globeApi?.flyToCountry(p.iso);
    });
    liveList.appendChild(b);
  }
}

// ---------- leaderboard (UI only; the data endpoint lands separately) ----------
interface LbRow { name: string; places: number; countries: number }
async function openLeaderboard(): Promise<void> {
  audio.play('click');
  const prev = document.activeElement as HTMLElement | null;
  const dlg = document.createElement('dialog');
  dlg.className = 'loner';
  dlg.setAttribute('aria-label', 'Most travelled');
  dlg.innerHTML = `<div class="dlg-body">
    <button class="dlg-close" type="button" aria-label="Close">×</button>
    <h2>Most travelled</h2>
    <p class="small">Travellers with the most passport stamps.</p>
    <div class="lb-body"><p>Loading…</p></div>
  </div>`;
  const body = dlg.querySelector<HTMLElement>('.lb-body')!;
  const closeBtn = dlg.querySelector<HTMLButtonElement>('.dlg-close')!;
  closeBtn.addEventListener('click', () => dlg.close());
  dlg.addEventListener('cancel', () => dlg.close());
  dlg.addEventListener('close', () => {
    dlg.remove();
    if (prev) prev.focus();
  });
  document.body.appendChild(dlg);
  dlg.showModal();
  closeBtn.focus();
  try {
    const res = await fetch('/api/leaderboard');
    if (!res.ok) throw new Error(`http ${res.status}`);
    const data = (await res.json()) as { top: LbRow[] };
    if (!Array.isArray(data.top) || data.top.length === 0) throw new Error('empty');
    const ol = document.createElement('ol');
    ol.className = 'lb-list';
    for (const r of data.top.slice(0, 20)) {
      const li = document.createElement('li');
      li.innerHTML = `<strong>${esc(String(r.name ?? 'A traveller'))}</strong><span>${Number(r.places) || 0} places · ${Number(r.countries) || 0} countries</span>`;
      ol.appendChild(li);
    }
    body.innerHTML = '';
    body.appendChild(ol);
  } catch {
    body.innerHTML = '<p>Coming soon.</p>';
  }
}
function startPoll(): void {
  stopPoll();
  void tickOnline();
  pollTimer = window.setInterval(() => { void tickOnline(); }, 10000);
}
function stopPoll(): void {
  window.clearInterval(pollTimer);
  pollTimer = 0;
}
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && onGlobe && pollTimer === 0) startPoll();
  if (document.hidden && pollTimer !== 0) stopPoll();
});

// ---------- search ----------
async function fillSearch(): Promise<void> {
  try {
    const res = await fetch('/data/countries.json');
    if (!res.ok) return;
    const all = (await res.json()) as { iso: string; name: string; un?: boolean }[];
    const list = document.getElementById('qlist')!;
    list.innerHTML = all.filter((c) => c.un).map((c) => `<option value="${esc(c.name)}">`).join('');
    const input = document.getElementById('q') as HTMLInputElement;
    const go = (): void => {
      const needle = input.value.trim().toLowerCase();
      if (!needle) return;
      const hit = all.find((c) => c.un && c.name.toLowerCase() === needle);
      if (!hit) return;
      audio.play('click');
      input.value = '';
      input.blur();
      if (!OPEN_ISOS.has(hit.iso)) closedToast(hit.name);
      if (!onGlobe) {
        pendingFly = hit.iso;
        location.hash = '';
      } else globeApi?.flyToCountry(hit.iso);
    };
    input.addEventListener('change', go);
  } catch { /* search is a bonus: the globe still spins without it */ }
}

// ---------- wiring ----------
passBtn.addEventListener('click', () => {
  audio.play('click');
  openPassport({ stamps: identity.stamps(), me: identity.me(), onSignIn: openAccount });
});
lbBtn.addEventListener('click', () => { void openLeaderboard(); });
soundBtn.addEventListener('click', () => {
  audio.unlock();
  audio.muted = !audio.muted;
  audio.play('click');
  refreshChrome();
});
signBtn.addEventListener('click', () => { audio.play('click'); openAccount(); });
charBtn.addEventListener('click', async () => {
  audio.play('click');
  try {
    const picked = await pickCharacter();
    if (picked) {
      identity.saveCharacter(picked.name, picked.look);
      audio.play('join');
    }
  } catch {
    toast('<span>The character picker is still loading. Try again in a moment.</span><button class="btn small ghost" data-ok>OK</button>');
  }
});
identity.onChange(refreshChrome);
window.addEventListener('hashchange', () => { void render(); });
const unlockOnce = (): void => audio.unlock();
window.addEventListener('pointerdown', unlockOnce, { once: true });
window.addEventListener('keydown', unlockOnce, { once: true });

if (!webglOK()) {
  (document.getElementById('no-webgl') as HTMLElement).hidden = false;
  overlay.remove();
} else {
  // A bad deep link falls back to the globe without a history loop.
  if (location.hash && !parseHash() && !parseJourney()) history.replaceState(null, '', location.pathname);
  refreshChrome();
  void fillSearch();
  void identity.refresh().then(() => refreshChrome());
  void render();
}

function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
}
