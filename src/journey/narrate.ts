// Journey narration: plays the country film chapter by chapter, one spoken
// line at a time, mirroring the place film's cadence (audio clip per line,
// timed-subtitle fallback ~0.42 s/word). Emits events the journey turns into
// chapter gates, title cards and staged cues.
import type { FilmChapter, FilmLine } from './types.ts';

const loaders = import.meta.glob('../shared/films/*.json') as Record<string, () => Promise<{ default: unknown }>>;

function isChapter(c: unknown): c is FilmChapter {
  if (typeof c !== 'object' || c === null) return false;
  const o = c as Record<string, unknown>;
  return typeof o.id === 'string' && Array.isArray(o.lines);
}

export interface NarrCue { cue: string; line: FilmLine; chapter: number; lineIdx: number }
export interface NarrEvents {
  onChapter(i: number, c: FilmChapter): void;
  onLine(n: NarrCue): void;
  onChapterDone(i: number, c: FilmChapter): void;
  onEnd(): void;
}

export interface Narration {
  chapters: FilmChapter[];
  phrase: { local: string; latin: string; meaning: string } | null;
  nativeCode: string | null;
  lang(): string;
  setLang(lg: string): void;
  paused(): boolean;
  setPaused(p: boolean): void;
  skipChapter(): void;
  chapterIndex(): number;
  lineIndex(): number;
  lineDur(line: FilmLine): number; // seconds, current language
  dispose(): void;
}

const WORD_S = 0.42;

/** Load the country film once; both the corridor (segments) and the player use it. */
export async function loadCountryFilm(iso: string): Promise<{
  chapters: FilmChapter[];
  phrase: { local: string; latin: string; meaning: string } | null;
}> {
  for (const [k, fn] of Object.entries(loaders)) {
    if (!k.endsWith(`/country-${iso.toLowerCase()}.json`)) continue;
    try {
      const raw = (await fn()).default as { chapters?: unknown; phrase?: unknown };
      const arr = Array.isArray(raw.chapters) ? (raw.chapters as unknown[]).filter(isChapter) : [];
      const chapters = arr
        .map((c) => ({ ...c, lines: c.lines.filter((l) => typeof l?.text === 'string') }))
        .filter((c) => c.lines.length > 0);
      const p = raw.phrase as Record<string, unknown> | undefined;
      const phrase = p && typeof p.local === 'string' && typeof p.latin === 'string' && typeof p.meaning === 'string'
        ? { local: p.local, latin: p.latin, meaning: p.meaning } : null;
      return { chapters, phrase };
    } catch { return { chapters: [], phrase: null }; }
  }
  return { chapters: [], phrase: null };
}

export function wordsOf(t: string): number {
  return t.split(/\s+/).filter(Boolean).length;
}

export function createNarration(o: {
  iso: string;
  speed: number; // DEV ?speed=8 runs narration faster
  muted: () => boolean;
  duck: (on: boolean) => void;
  ev: NarrEvents;
}): Narration {
  const iso = o.iso;
  let dead = false;
  let chapters: FilmChapter[] = [];
  let phrase: Narration['phrase'] = null;
  let nativeCode: string | null = null;
  let lang = 'en';
  let paused = false;
  let ci = 0, li = 0;
  let el: HTMLAudioElement | null = null;
  let timer = 0;
  let replayAll = false;

  const NATIVE: Record<string, string> = {
    IN: 'hi', RU: 'ru', AE: 'ar', EG: 'ar', IL: 'he', FR: 'fr', CN: 'zh', BR: 'pt',
  };
  nativeCode = NATIVE[iso] ?? null;
  try {
    const saved = localStorage.getItem(`loners:filmlang:${iso}`);
    if (saved && (saved === 'en' || saved === nativeCode)) lang = saved;
  } catch { /* private mode */ }

  function lineText(l: FilmLine): string {
    if (lang !== 'en' && l.t && typeof l.t[lang] === 'string' && (l.t[lang] as string).trim() !== '') {
      return l.t[lang] as string;
    }
    return l.text;
  }

  function lineDur(l: FilmLine): number {
    return Math.max(1.4, wordsOf(lineText(l)) * WORD_S) / o.speed;
  }

  function heardKey(): string { return `loners:heardc:${iso}`; }
  function readHeard(): string[] {
    try {
      const v = JSON.parse(localStorage.getItem(heardKey()) ?? '[]') as unknown;
      return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
    } catch { return []; }
  }
  function markHeard(id: string): void {
    try {
      const list = readHeard();
      if (!list.includes(id)) localStorage.setItem(heardKey(), JSON.stringify([...list, id]));
    } catch { /* private mode */ }
  }

  async function load(): Promise<void> {
    const film = await loadCountryFilm(iso);
    if (dead) return;
    phrase = film.phrase;
    const heard = replayAll ? [] : readHeard();
    chapters = (replayAll ? film.chapters : film.chapters.filter((c) => !heard.includes(c.id)));
    if (chapters.length === 0) { o.ev.onEnd(); return; }
    o.ev.onChapter(0, chapters[0]!);
    playLine();
  }

  function stopLine(): void {
    if (timer !== 0) { window.clearTimeout(timer); timer = 0; }
    if (el) { try { el.pause(); } catch { /* gone */ } el = null; }
    o.duck(false);
  }

  function playLine(): void {
    if (dead || paused) return;
    const c = chapters[ci];
    if (!c) { o.ev.onEnd(); return; }
    const line = c.lines[li];
    if (!line) {
      markHeard(c.id);
      o.ev.onChapterDone(ci, c);
      ci++; li = 0;
      const n = chapters[ci];
      if (!n) { o.ev.onEnd(); return; }
      o.ev.onChapter(ci, n);
      playLine();
      return;
    }
    if (line.cue) {
      try { (window as unknown as { __lonersCue?: (c: string) => void }).__lonersCue?.(line.cue); } catch { /* probe */ }
      o.ev.onLine({ cue: line.cue, line, chapter: ci, lineIdx: li });
    }
    const dir = `country-${iso}`;
    const src = `/audio/${lang}/${dir}/${c.id}-${li}.mp3`;
    if (o.muted()) {
      timer = window.setTimeout(() => { if (!dead) { timer = 0; li++; playLine(); } }, lineDur(line) * 1000);
      return;
    }
    const a = new Audio();
    el = a;
    a.preload = 'auto';
    a.src = src;
    o.duck(true);
    const advance = (): void => {
      if (dead || el !== a) return;
      el = null;
      li++;
      playLine();
    };
    a.onended = advance;
    a.onerror = () => {
      if (dead || el !== a) return;
      el = null;
      timer = window.setTimeout(() => {
        if (dead || paused) return;
        timer = 0; li++; playLine();
      }, lineDur(line) * 1000);
    };
    try {
      const p = a.play();
      if (p && typeof p.catch === 'function') p.catch(() => { /* autoplay blocked: fall back to timed */ a.onerror?.(new Event('error')); });
    } catch { a.onerror?.(new Event('error')); }
  }

  void load();

  return {
    get chapters() { return chapters; },
    get phrase() { return phrase; },
    nativeCode,
    lang: () => lang,
    setLang(lg: string) {
      if (lg !== 'en' && lg !== nativeCode) return;
      if (lg === lang) return;
      lang = lg;
      try { localStorage.setItem(`loners:filmlang:${iso}`, lang); } catch { /* private mode */ }
      stopLine();
      if (!paused) playLine();
    },
    paused: () => paused,
    setPaused(p: boolean) {
      if (p === paused) return;
      paused = p;
      if (p) stopLine();
      else playLine();
    },
    skipChapter() {
      const c = chapters[ci];
      if (!c) return;
      stopLine();
      markHeard(c.id);
      o.ev.onChapterDone(ci, c);
      ci++; li = 0;
      const n = chapters[ci];
      if (!n) { o.ev.onEnd(); return; }
      o.ev.onChapter(ci, n);
      playLine();
    },
    chapterIndex: () => ci,
    lineIndex: () => li,
    lineDur,
    dispose() {
      dead = true;
      replayAll = false;
      stopLine();
    },
  };
}
