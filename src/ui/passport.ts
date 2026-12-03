import type { Board, Me, Stamp } from '../shared/protocol.ts';
import { audio } from '../audio.ts';

// Passport dialog: leather-ish cover look, 195 UN countries by continent.
// Stamped = rotated ink stamp with date; otherwise a faint dotted circle.
interface Entry { iso: string; name: string; continent: string }

let cache: Entry[] | null = null;
async function loadCountries(): Promise<Entry[]> {
  if (cache) return cache;
  const res = await fetch('/data/countries.json');
  if (!res.ok) throw new Error('countries');
  const raw = (await res.json()) as Entry[];
  cache = raw.filter((c) => (c as { un?: boolean }).un === true);
  return cache;
}

const ORDER = ['Asia', 'Africa', 'Europe', 'North America', 'South America', 'Oceania', 'Seven seas (open ocean)', 'Antarctica'];

export function openPassport(opts: { stamps: Stamp[]; me: Me | null; onSignIn: () => void }): void {
  const prev = document.activeElement as HTMLElement | null;
  const dlg = document.createElement('dialog');
  dlg.className = 'loner passport';
  dlg.setAttribute('aria-label', 'Your passport');
  const byIso = new Map(opts.stamps.map((s) => [s.iso, s.at]));
  const total = 195;
  dlg.innerHTML = `<div class="dlg-body">
      <button class="dlg-close" data-x aria-label="Close passport">✕</button>
      <div class="pp-cover"><h2>Passport</h2><div class="pp-count" data-count>${byIso.size}/${total}</div></div>
      ${opts.me ? '' : `<p class="small guest">Saved on this device. <button class="linklike" data-sign>Sign in to keep it.</button></p>`}
      <div class="pp-list" data-board><p class="small">Counting the travellers…</p></div>
      <label class="field"><span class="vh">Find a country</span>
        <input data-q type="search" placeholder="Find a country…" autocomplete="off" />
      </label>
      <div class="pp-list" data-list><p class="small">Opening the pages…</p></div>
    </div>`;
  document.body.appendChild(dlg);
  const close = () => {
    dlg.close();
    dlg.remove();
    if (prev) prev.focus();
  };
  dlg.addEventListener('cancel', () => close());
  dlg.querySelector('[data-x]')!.addEventListener('click', () => { audio.play('click'); close(); });
  const bindSign = (root: ParentNode): void => {
    for (const b of root.querySelectorAll('[data-sign]')) {
      b.addEventListener('click', () => { audio.play('click'); close(); opts.onSignIn(); });
    }
  };
  bindSign(dlg);
  const boardEl = dlg.querySelector<HTMLElement>('[data-board]')!;
  fetch('/api/leaderboard').then(
    async (res) => {
      if (!res.ok) throw new Error('board');
      renderBoard(boardEl, (await res.json()) as Board, !opts.me);
      bindSign(boardEl);
    },
    () => { boardEl.innerHTML = '<p class="small">The leaderboard would not load.</p>'; },
  ).catch(() => { boardEl.innerHTML = '<p class="small">The leaderboard would not load.</p>'; });

  const list = dlg.querySelector<HTMLElement>('[data-list]')!;
  const render = (all: Entry[], q: string): void => {
    const needle = q.trim().toLowerCase();
    const groups = new Map<string, Entry[]>();
    for (const c of all) {
      if (needle && !c.name.toLowerCase().includes(needle)) continue;
      let g = groups.get(c.continent);
      if (!g) { g = []; groups.set(c.continent, g); }
      g.push(c);
    }
    const conts = [...groups.keys()].sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b));
    if (conts.length === 0) {
      list.innerHTML = '<p class="small">No country matches that.</p>';
      return;
    }
    list.innerHTML = conts.map((ct) => {
      const rows = groups.get(ct)!.map((c) => {
        const at = byIso.get(c.iso);
        const date = at ? new Date(at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
        return at
          ? `<li class="pp-row got"><span class="pp-stamp" style="--tilt:${tilt(c.iso)}deg">LONERS · ${esc(c.name)} · ${esc(date)}</span><span class="pp-name">${esc(c.name)}</span></li>`
          : `<li class="pp-row"><span class="pp-empty" aria-hidden="true"></span><span class="pp-name">${esc(c.name)} <span class="pp-later">Opening later</span></span></li>`;
      }).join('');
      return `<h3>${esc(ct)}</h3><ul>${rows}</ul>`;
    }).join('');
  };

  dlg.querySelector('[data-q]')!.addEventListener('input', (e) => {
    audio.play('click');
    if (cache) render(cache, (e.target as HTMLInputElement).value);
  });
  loadCountries().then(
    (all) => render(all, ''),
    () => { list.innerHTML = '<p class="small">The pages would not load. Check your connection and try again.</p>'; },
  );
  dlg.showModal();
  dlg.querySelector<HTMLElement>('[data-x]')!.focus();
}

function renderBoard(el: HTMLElement, board: Board, guest: boolean): void {
  const top = Array.isArray(board.top) ? board.top.slice(0, 50) : [];
  if (top.length === 0) {
    el.innerHTML = '<h3>Most travelled</h3><p class="small">No travellers on the board yet. Be the first.</p>';
    return;
  }
  const rows = top.map((e, i) => {
    const name = typeof e.name === 'string' && e.name ? e.name : 'traveller';
    const places = Number.isFinite(e.places) ? e.places : 0;
    const countries = Number.isFinite(e.countries) ? e.countries : 0;
    return `<li class="pp-row"><span class="pp-name">${i + 1}. ${esc(name)}` +
      `<span class="pp-later">${places} ${places === 1 ? 'place' : 'places'} · ${countries} ${countries === 1 ? 'country' : 'countries'}</span></span></li>`;
  }).join('');
  const me = board.me && Number.isFinite(board.me.rank)
    ? `<p class="small">You are #${board.me.rank}: ${board.me.places} ${board.me.places === 1 ? 'place' : 'places'} · ` +
      `${board.me.countries} ${board.me.countries === 1 ? 'country' : 'countries'}.</p>`
    : '';
  const join = guest ? '<p class="small guest"><button class="linklike" data-sign>Sign in to join the board.</button></p>' : '';
  el.innerHTML = `<h3>Most travelled</h3><ul>${rows}</ul>${me}${join}`;
}

// Stable pseudo-random tilt per country so stamps sit naturally rotated.
function tilt(iso: string): string {
  let n = 0;
  for (const ch of iso) n = (n * 31 + ch.charCodeAt(0)) % 97;
  return (n % 9 - 4).toFixed(1);
}

function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
}
