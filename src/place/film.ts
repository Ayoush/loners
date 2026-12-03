// The narrated film (briefs/FILM.md): a calm documentary voice that starts
// on arrival and keeps playing while you walk, play or chat. One line at a
// time: an HTMLAudioElement per line (two preloaded ahead), falling back to
// timed subtitles (~0.42 s per word) when the clip is missing. Heard chapters
// are remembered per place and per country; country chapters weave in after
// the place's 'life' chapter. `moments.play(cue)` fires at each cued line.
import type { Place } from '../shared/world.ts';
import { COUNTRIES } from '../shared/world.ts';
import { audio } from '../audio.ts';

export interface Film {
  setRound(on: boolean): void; // voice drops 30% while a round runs
  dispose(): void;
}

interface FilmLine { text: string; cue?: string; t?: Record<string, string> }
interface FilmChapter { id: string; title: string; lines: FilmLine[] }
interface FilmPlace { phrase?: { local: string; latin: string; meaning: string }; chapters: FilmChapter[] }
export interface FilmPhrase { local: string; latin: string; meaning: string }

// Native track per country (briefs/FILM.md). US, GB and AU are English only.
const NATIVE: Record<string, { code: string; label: string; rtl?: boolean }> = {
  IN: { code: 'hi', label: 'हिन्दी' },
  RU: { code: 'ru', label: 'Русский' },
  AE: { code: 'ar', label: 'العربية', rtl: true },
  EG: { code: 'ar', label: 'العربية', rtl: true },
  IL: { code: 'he', label: 'עברית', rtl: true },
  FR: { code: 'fr', label: 'Français' },
  CN: { code: 'zh', label: '中文' },
  BR: { code: 'pt', label: 'Português' },
};

// Lazy so only this country's JSON loads. Country films land later as
// src/shared/films/country-<iso>.json; until then that key is just absent.
const loaders = import.meta.glob('../shared/films/*.json') as Record<string, () => Promise<{ default: unknown }>>;
function loaderFor(name: string): (() => Promise<{ default: unknown }>) | null {
  for (const [k, fn] of Object.entries(loaders)) {
    if (k.endsWith(`/${name}.json`)) return fn;
  }
  return null;
}

function isChapter(c: unknown): c is FilmChapter {
  if (typeof c !== 'object' || c === null) return false;
  const o = c as Record<string, unknown>;
  return typeof o.id === 'string' && Array.isArray(o.lines);
}
function asFilmPlace(d: unknown): FilmPlace | null {
  if (typeof d !== 'object' || d === null) return null;
  const o = d as Record<string, unknown>;
  if (!Array.isArray(o.chapters)) return null;
  const chapters = (o.chapters as unknown[]).filter(isChapter)
    .map((c) => ({ id: c.id, title: typeof (c as { title?: unknown }).title === 'string' ? (c.title as string) : '', lines: (c.lines as FilmLine[]).filter((l) => typeof l?.text === 'string') }))
    .filter((c) => c.lines.length > 0);
  const p = o.phrase as Record<string, unknown> | undefined;
  const phrase = p && typeof p.local === 'string' && typeof p.latin === 'string' && typeof p.meaning === 'string'
    ? { local: p.local, latin: p.latin, meaning: p.meaning } : undefined;
  return { phrase, chapters };
}

function readList(key: string): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(key) ?? '[]') as unknown;
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
  } catch { return []; }
}
function markHeard(key: string, id: string): void {
  try {
    const list = readList(key);
    if (!list.includes(id)) localStorage.setItem(key, JSON.stringify([...list, id]));
  } catch { /* private mode */ }
}

interface Item { dir: string; chapter: FilmChapter; country: boolean }

const SPK_ON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5H4ZM16 9.5a4 4 0 0 1 0 5m2.2-7.2a7 7 0 0 1 0 9.4"/></svg>';
const SPK_OFF = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5H4ZM16 9.5a4 4 0 0 1 0 5m2.2-7.2a7 7 0 0 1 0 9.4M3 3l18 18"/></svg>';

export function createFilm(o: {
  root: HTMLElement; overlay: HTMLElement; place: Place; inRound: () => boolean;
}): Film {
  const { place } = o;
  const iso = place.iso;
  const native = NATIVE[iso] ?? null;
  let dead = false;
  let paused = false;
  let narrationOn = true;
  try { narrationOn = localStorage.getItem('loners:film:on') !== '0'; } catch { /* private mode */ }
  let lang: string = 'en';
  try {
    const saved = localStorage.getItem(`loners:filmlang:${iso}`);
    if (saved && (saved === 'en' || saved === native?.code)) lang = saved;
  } catch { /* private mode */ }

  // ---- DOM: speaker + menu top-left, subtitle above the chat, phrase card.
  const cluster = document.createElement('div');
  cluster.className = 'pl-film';
  const spk = document.createElement('button');
  spk.type = 'button';
  spk.className = 'pl-iconbtn pl-film-spk';
  const paintSpk = (): void => {
    spk.innerHTML = narrationOn ? SPK_ON : SPK_OFF;
    spk.setAttribute('aria-label', narrationOn ? 'Mute narration' : 'Unmute narration');
    spk.setAttribute('aria-pressed', narrationOn ? 'false' : 'true');
  };
  paintSpk();
  spk.addEventListener('click', () => {
    narrationOn = !narrationOn;
    try { localStorage.setItem('loners:film:on', narrationOn ? '1' : '0'); } catch { /* private mode */ }
    paintSpk();
    if (!narrationOn) stopLine();
    else if (!paused) playLine();
  });
  const menuBtn = document.createElement('button');
  menuBtn.type = 'button';
  menuBtn.className = 'pl-iconbtn';
  menuBtn.setAttribute('aria-label', 'Narration menu');
  menuBtn.setAttribute('aria-haspopup', 'true');
  menuBtn.textContent = '⋯';
  const menu = document.createElement('div');
  menu.className = 'pl-film-menu';
  menu.hidden = true;
  menuBtn.addEventListener('click', () => {
    menu.hidden = !menu.hidden;
    menuBtn.setAttribute('aria-expanded', menu.hidden ? 'false' : 'true');
    if (!menu.hidden) buildMenu();
  });
  cluster.append(spk, menuBtn, menu);
  o.root.appendChild(cluster);

  const sub = document.createElement('div');
  sub.className = 'pl-sub';
  sub.setAttribute('role', 'status');
  sub.style.opacity = '0';
  o.overlay.appendChild(sub);

  const card = document.createElement('div');
  card.className = 'pl-phrase';
  card.hidden = true;
  o.overlay.appendChild(card);

  // ---- playlist ----
  let cardShown = false;
  // Layout rule while a round runs: the game owns the centre. The phrase
  // card never shows, subtitles move to the top strip, and cued moments
  // wait for the round to end instead of staging inside the arena.
  let inRound = false;
  let stashedCue: string | null = null;
  let items: Item[] = [];
  let idx = 0;
  let lineIdx = 0;
  let replayAll = false;
  let el: HTMLAudioElement | null = null;
  let timer = 0;
  let retryTimer = 0;
  const pool = new Map<string, HTMLAudioElement>();
  const keyOf = (it: Item, n: number, lg: string): string => `${lg}/${it.dir}/${it.chapter.id}-${n}`;

  const heardKey = (it: Item): string => it.country ? `loners:heardc:${iso}` : `loners:heard:${place.id}`;
  const heardPlace = readList(`loners:heard:${place.id}`);
  const heardCountry = readList(`loners:heardc:${iso}`);

  async function load(): Promise<void> {
    const out: Item[] = [];
    try {
      const fn = loaderFor(iso.toLowerCase());
      if (fn) {
        const mod = await fn();
        const all = (mod as { default: unknown }).default as Record<string, unknown>;
        // Place films are keyed by place id; country films are one film.
        const film = asFilmPlace(all[place.id]);
        if (film) {
          const list = replayAll ? film.chapters : film.chapters.filter((c) => !heardPlace.includes(c.id));
          const at = list.findIndex((c) => c.id === 'life');
          const head = at < 0 ? list : list.slice(0, at + 1);
          const tail = at < 0 ? [] : list.slice(at + 1);
          for (const c of head) out.push({ dir: place.id, chapter: c, country: false });
          // Country chapters weave in after the place's 'life' chapter.
          try {
            const cfn = loaderFor(`country-${iso.toLowerCase()}`);
            if (cfn) {
              const raw = (await cfn()).default as { chapters?: unknown; phrase?: unknown };
              const arr = Array.isArray(raw.chapters) ? raw.chapters.filter(isChapter) : [];
              const wanted = replayAll ? arr : arr.filter((x) => !heardCountry.includes(x.id));
              for (const c of wanted) {
                const lines = c.lines.filter((l) => typeof l?.text === 'string');
                if (lines.length > 0) {
                  out.push({
                    dir: `country-${iso}`,
                    chapter: { id: c.id, title: typeof c.title === 'string' ? c.title : '', lines },
                    country: true,
                  });
                }
              }
            }
          } catch { /* country film lands later; the place film plays alone */ }
          for (const c of tail) out.push({ dir: place.id, chapter: c, country: false });
          if (film.phrase && !cardShown) showPhrase(film.phrase);
        }
      }
    } catch { /* narration is decorative: the place stays walkable without it */ }
    items = out;
    idx = 0; lineIdx = 0;
    if (!dead) playLine();
  }

  function showPhrase(p: FilmPhrase): void {
    cardShown = true;
    if (inRound || dead) return; // the phrase card never shows during a round
    card.innerHTML = '';
    const k = document.createElement('div');
    k.className = 'pl-phrase-k';
    k.textContent = 'Say it like a local';
    const big = document.createElement('div');
    big.className = 'pl-phrase-big';
    big.textContent = p.local;
    const small = document.createElement('div');
    small.className = 'pl-phrase-small';
    small.textContent = `${p.latin} · ${p.meaning}`;
    const x = document.createElement('button');
    x.type = 'button';
    x.className = 'pl-phrase-x';
    x.setAttribute('aria-label', 'Dismiss phrase card');
    x.textContent = '×';
    x.addEventListener('click', () => { card.hidden = true; });
    card.append(k, big, small, x);
    card.hidden = false;
  }

  // Moments are another worker's module; play the cue when it exists.
  let momentsTried = false;
  let moments: { play(cue: string): void } | null = null;
  async function fireCue(cue: string | undefined): Promise<void> {
    if (!cue || dead) return;
    if (inRound) { stashedCue = cue; return; } // stage after the round, never inside the arena
    if (import.meta.env.DEV) {
      try { (window as unknown as { __lonersCue?: (c: string) => void }).__lonersCue?.(cue); } catch { /* probe only */ }
    }
    if (!momentsTried) {
      momentsTried = true;
      try {
        const spec = './moments/index' + '.ts';
        const m = await import(/* @vite-ignore */ spec) as unknown as { play?: unknown };
        if (m && typeof m.play === 'function') {
          const fn = m.play as (cue: string) => void;
          moments = { play: (c) => fn(c) };
        }
      } catch { moments = null; }
    }
    try { moments?.play(cue); } catch { /* a moment must not break the film */ }
  }

  function duck(on: boolean): void {
    try {
      (audio as unknown as { duck?: (f: number) => void }).duck?.(on ? 0.3 : 1);
    } catch { /* ambience duck is optional until the audio worker adds it */ }
  }

  function showSub(text: string): void {
    if (dead) return;
    sub.dir = lang === 'ar' || lang === 'he' ? 'rtl' : 'ltr';
    if (sub.textContent !== text) {
      sub.style.opacity = '0';
      window.setTimeout(() => {
        if (dead) return;
        sub.textContent = text;
        sub.style.opacity = narrationOn && !paused ? '1' : '0';
      }, 180);
    } else {
      sub.style.opacity = narrationOn && !paused ? '1' : '0';
    }
  }

  function stopLine(): void {
    if (timer !== 0) { window.clearTimeout(timer); timer = 0; }
    if (retryTimer !== 0) { window.clearTimeout(retryTimer); retryTimer = 0; }
    if (el) { try { el.pause(); } catch { /* gone */ } el = null; }
    duck(false);
    sub.style.opacity = '0';
  }

  function lineText(l: FilmLine): string {
    if (lang !== 'en' && l.t && typeof l.t[lang] === 'string' && (l.t[lang] as string).trim() !== '') {
      return l.t[lang] as string;
    }
    return l.text;
  }

  function poolGet(key: string, src: string): HTMLAudioElement {
    let a = pool.get(key);
    if (!a) {
      a = new Audio();
      a.preload = 'auto';
      a.src = src;
      try { a.load(); } catch { /* preload is best effort */ }
      pool.set(key, a);
      if (pool.size > 6) {
        const first = pool.keys().next().value as string | undefined;
        if (first !== undefined && first !== key) {
          try { pool.get(first)?.removeAttribute('src'); } catch { /* gone */ }
          pool.delete(first);
        }
      }
    }
    return a;
  }

  function playLine(): void {
    if (dead || paused || !narrationOn) return;
    if (retryTimer !== 0) { window.clearTimeout(retryTimer); retryTimer = 0; }
    const it = items[idx];
    if (!it) { rest(); return; } // every chapter heard: the film rests
    const line = it.chapter.lines[lineIdx];
    if (!line) { nextChapter(true); return; }
    const text = lineText(line);
    showSub(text);
    void fireCue(line.cue);
    // Preload this line plus two ahead, then speak.
    for (let k = 0; k < 3; k++) {
      const l = it.chapter.lines[lineIdx + k];
      if (!l) break;
      poolGet(keyOf(it, lineIdx + k, lang), `/audio/${lang}/${it.dir}/${it.chapter.id}-${lineIdx + k}.mp3`);
    }
    if (audio.muted) {
      retryTimer = window.setTimeout(() => { if (!dead) playLine(); }, 800);
      return;
    }
    const a = poolGet(keyOf(it, lineIdx, lang), `/audio/${lang}/${it.dir}/${it.chapter.id}-${lineIdx}.mp3`);
    el = a;
    try { a.volume = o.inRound() ? 0.7 : 1.0; } catch { /* decorative */ }
    duck(true);
    const done = (): void => {
      if (dead || el !== a) return;
      el = null;
      lineIdx += 1;
      playLine();
    };
    // Timed subtitle fallback: ~0.42 s per word, at least a breath.
    const timed = (): void => {
      const ms = Math.max(1400, text.split(/\s+/).filter(Boolean).length * 420);
      timer = window.setTimeout(() => {
        timer = 0;
        if (dead || paused || !narrationOn) return;
        lineIdx += 1;
        playLine();
      }, ms);
    };
    const fallback = (): void => {
      if (dead || el !== a) return;
      el = null;
      timed();
    };
    a.onended = done;
    a.onerror = fallback;
    try {
      const p = a.play();
      if (p && typeof p.catch === 'function') {
        // No gesture yet or clip missing: timed subtitles carry the line.
        p.then(() => undefined).catch(() => { if (!dead && el === a) { el = null; timed(); } });
      }
    } catch { if (!dead && el === a) { el = null; timed(); } }
  }

  function nextChapter(mark: boolean): void {
    const it = items[idx];
    if (it && mark) markHeard(heardKey(it), it.chapter.id);
    const wasArrive = it && !it.country && it.chapter.id === 'arrive';
    idx += 1; lineIdx = 0;
    stopLine();
    if (wasArrive) card.hidden = true;
    if (!dead && !paused && narrationOn) playLine();
    else if (!dead && items[idx] === undefined) rest();
  }

  function rest(): void {
    duck(false);
    sub.style.opacity = '0';
    card.hidden = true;
  }

  function buildMenu(): void {
    menu.innerHTML = '';
    const it = items[idx];
    const head = document.createElement('div');
    head.className = 'pl-film-head';
    head.textContent = it ? `${it.country ? 'Country' : 'Place'} · ${it.chapter.title}` : 'The film has rested';
    menu.appendChild(head);
    const add = (label: string, fn: () => void): void => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = label;
      b.addEventListener('click', () => { fn(); menu.hidden = true; });
      menu.appendChild(b);
    };
    add(paused ? 'Resume' : 'Pause', () => {
      paused = !paused;
      if (paused) stopLine();
      else playLine();
    });
    add('Skip chapter', () => {
      paused = false;
      nextChapter(true);
    });
    add('Play the film again', () => {
      paused = false;
      replayAll = true;
      stopLine();
      void load();
    });
    if (native) {
      const countryName = COUNTRIES.find((c) => c.iso === iso)?.name ?? iso;
      add(lang === 'en' ? `Switch to ${native.label}` : `Switch to English (${countryName})`, () => {
        lang = lang === 'en' ? (native?.code ?? 'en') : 'en';
        try { localStorage.setItem(`loners:filmlang:${iso}`, lang); } catch { /* private mode */ }
        lineIdx = Math.max(0, lineIdx); // replay the current line in the new voice
        stopLine();
        if (!paused && narrationOn) playLine();
      });
    }
  }
  menu.addEventListener('focusout', () => {
    window.setTimeout(() => { if (!menu.contains(document.activeElement)) menu.hidden = true; }, 0);
  });

  void load();

  return {
    setRound(on: boolean): void {
      inRound = on;
      if (dead) return;
      if (on) {
        card.hidden = true; // the game owns the centre: no phrase card mid-round
        sub.classList.add('pl-sub-round');
      } else {
        sub.classList.remove('pl-sub-round');
        const cue = stashedCue; // a cued moment held for the round stages now
        stashedCue = null;
        if (cue) void fireCue(cue);
      }
      if (!el) return;
      try { el.volume = o.inRound() ? 0.7 : 1.0; } catch { /* decorative */ }
    },
    dispose(): void {
      if (dead) return;
      dead = true;
      stopLine();
      for (const a of pool.values()) {
        try { a.pause(); a.removeAttribute('src'); } catch { /* gone */ }
      }
      pool.clear();
      cluster.remove();
      sub.remove();
      card.remove();
    },
  };
}

// The passport phrase card: cached film phrase, null until the film loads it.
let phraseCache: FilmPhrase | null | undefined;
export function phraseFor(place: Place): FilmPhrase | null {
  if (phraseCache !== undefined) return phraseCache;
  phraseCache = null;
  const fn = loaderFor(place.iso.toLowerCase());
  if (!fn) return null;
  fn().then((m) => {
    const all = (m as { default: unknown }).default as Record<string, unknown>;
    const f = asFilmPlace(all[place.id]);
    if (f?.phrase) phraseCache = f.phrase;
  }).catch(() => { /* narration is decorative */ });
  return null;
}
