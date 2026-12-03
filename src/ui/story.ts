import type { Place, Story } from '../shared/world.ts';
import { COUNTRIES } from '../shared/world.ts';
import { phraseFor } from '../place/film.ts';
import { audio } from '../audio.ts';

// Paper story dialog: fact first, then the local lens as a quote, then the
// place's narration entries (the spoken film in text form) and the local
// phrase card, so the passport stories carry the same voices you hear.
export function openStory(place: Place, story: Story, onNavigate?: (s: Story) => void): void {
  const prev = document.activeElement as HTMLElement | null;
  const dlg = document.createElement('dialog');
  dlg.className = 'loner';
  dlg.setAttribute('aria-label', `Story: ${story.title}`);
  const idx = place.stories.indexOf(story);
  dlg.innerHTML = `
    <div class="dlg-body">
      <button class="dlg-close" data-x aria-label="Close story">✕</button>
      <div class="small">${esc(place.name)} · ${esc(place.region)}</div>
      <h2>${esc(story.title)}</h2>
      <p>${esc(story.fact)}</p>
      <div class="lens-who">From someone who grew up here:</div>
      <blockquote class="lens">“${esc(story.lens)}”</blockquote>
      <div class="row">
        <button class="btn ghost" data-prev ${idx <= 0 ? 'disabled' : ''}>← Previous</button>
        <button class="btn ghost" data-next ${idx >= place.stories.length - 1 ? 'disabled' : ''}>Next →</button>
      </div>
      <hr class="story-div" />
      <div class="small">Voices from here</div>
      <div class="story-narration"></div>
      <div class="story-phrase"></div>
    </div>`;
  const list = dlg.querySelector('.story-narration')!;
  for (const n of place.narration) {
    const h = document.createElement('h3');
    h.textContent = n.title;
    const p = document.createElement('p');
    p.textContent = n.text;
    list.append(h, p);
  }
  const ph = dlg.querySelector('.story-phrase')!;
  const film = phraseFor(place);
  const country = COUNTRIES.find((c) => c.iso === place.iso);
  const big = film?.local ?? country?.greeting ?? '';
  const small = film ? `${film.latin} · ${film.meaning}`
    : country ? `${country.greetingLatin}` : '';
  if (big !== '') {
    const b = document.createElement('div');
    b.className = 'story-phrase-big';
    b.textContent = big;
    const s = document.createElement('div');
    s.className = 'small';
    s.textContent = small;
    ph.append(b, s);
  }
  document.body.appendChild(dlg);
  const close = () => {
    dlg.close();
    dlg.remove();
    if (prev) prev.focus();
  };
  dlg.querySelector('[data-x]')!.addEventListener('click', () => { audio.play('click'); close(); });
  dlg.addEventListener('cancel', () => close());
  const go = (d: number) => {
    const next = place.stories[idx + d];
    if (!next) return;
    audio.play('click');
    close();
    if (onNavigate) onNavigate(next);
    else openStory(place, next);
  };
  dlg.querySelector('[data-prev]')!.addEventListener('click', () => go(-1));
  dlg.querySelector('[data-next]')!.addEventListener('click', () => go(1));
  dlg.showModal();
  dlg.querySelector<HTMLElement>('[data-x]')!.focus();
}

function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
}
