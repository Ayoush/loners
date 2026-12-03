// Journey HUD: four small icon buttons, one bare subtitle line, letterbox
// bars. No cards; subtitles are text-shadow only, off until CC is tapped.
export type HudAction = 'snd' | 'cc' | 'skip' | 'walk';

const IC: Record<string, string> = {
  snd: `<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor" stroke="none"/><path d="M16 9a4 4 0 010 6M18.5 6.5a8 8 0 010 11"/></svg>`,
  mute: `<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor" stroke="none"/><path d="M16 9l6 6M22 9l-6 6"/></svg>`,
  cc: `<svg viewBox="0 0 24 24" width="22" height="20" aria-hidden="true"><rect x="1.5" y="4" width="21" height="16" rx="3.5" fill="none" stroke="currentColor" stroke-width="2"/><text x="12" y="16.5" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor" font-family="Mukta,sans-serif">CC</text></svg>`,
  skip: `<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 6l6 6-6 6M12 6l6 6-6 6"/></svg>`,
  walk: `<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="currentColor"><circle cx="13" cy="4.5" r="2.2"/><path d="M13 7.5c-2.4 0-3.6 1-4.4 2.6L6.5 14l1.7.8 1.6-3.2v6.9h2v-4.4l2.2 1.2 1 3.9 1.9-.5-1-3.8c2-.4 2.6-1.4 2.6-3.1V9.2c0-1-0.9-1.7-2.5-1.7z"/></svg>`,
};

export interface Hud {
  setBars(on: boolean): void;
  setSub(text: string | null): void;
  setWalk(on: boolean): void;
  setCc(on: boolean): void;
  setMuted(muted: boolean): void;
  dispose(): void;
}

export function createHud(host: HTMLElement, onAction: (a: HudAction) => void): Hud {
  const hud = document.createElement('div');
  hud.className = 'jy-hud';
  hud.innerHTML = [
    `<div class="jy-top">`,
    `<button class="jy-btn" data-a="snd" aria-label="Sound on or off" title="Sound">${IC.snd}</button>`,
    `<button class="jy-btn" data-a="cc" aria-label="Subtitles on or off" title="Subtitles">${IC.cc}</button>`,
    `<button class="jy-btn" data-a="skip" aria-label="Skip chapter" title="Skip chapter">${IC.skip}</button>`,
    `<button class="jy-btn jy-walk on" data-a="walk" aria-label="Walk with me" title="Walk with me">${IC.walk}</button>`,
    `</div>`,
    `<div class="jy-sub" role="status"></div>`,
    `<div class="jy-bar top"></div><div class="jy-bar bot"></div>`,
  ].join('');
  host.appendChild(hud);
  const subEl = hud.querySelector('.jy-sub') as HTMLElement;
  const bars = [...hud.querySelectorAll('.jy-bar')] as HTMLElement[];
  const btn = (a: HudAction): HTMLElement | null => hud.querySelector(`[data-a="${a}"]`);
  const onClick = (e: Event): void => {
    const b = (e.target as HTMLElement).closest('[data-a]') as HTMLElement | null;
    if (!b) return;
    onAction(b.getAttribute('data-a') as HudAction);
  };
  hud.addEventListener('click', onClick);
  return {
    setBars(on: boolean) {
      for (const b of bars) b.classList.toggle('show', on);
    },
    setSub(text: string | null) {
      subEl.textContent = text ?? '';
      subEl.classList.toggle('show', text !== null && text !== '');
    },
    setWalk(on: boolean) {
      btn('walk')?.classList.toggle('on', on);
    },
    setCc(on: boolean) {
      btn('cc')?.classList.toggle('on', on);
    },
    setMuted(muted: boolean) {
      const el = btn('snd');
      if (el) el.innerHTML = muted ? IC.mute! : IC.snd!;
    },
    dispose() {
      hud.removeEventListener('click', onClick);
      hud.remove();
    },
  };
}
