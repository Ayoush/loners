import type { Country } from '../shared/world.ts';
import { audio } from '../audio.ts';

// Playful visa ceremony. Clearly a toy sticker, never a government document:
// no emblem, no real layout, says "Virtual visa" right on it.
export function openVisa(opts: { country: Country; name: string }): Promise<boolean> {
  const { country, name } = opts;
  return new Promise((resolve) => {
    const prev = document.activeElement as HTMLElement | null;
    const dlg = document.createElement('dialog');
    dlg.className = 'loner';
    dlg.setAttribute('aria-label', `Visa ceremony for ${country.name}`);
    const today = new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
    dlg.innerHTML = `
      <div class="dlg-body">
        <button class="dlg-close" data-x aria-label="Close">✕</button>
        <h2>A page in your passport</h2>
        <p class="small">The toy border office welcomes you. This stamp is good for curiosity, for one lifetime.</p>
        <div class="visa-page">
          <div class="rubber-stamp" data-stamp>TOY BORDER<br>OFFICE<br>✦ WELCOME ✦</div>
          <div class="visa-mrz" aria-hidden="true">LONERS &lt;&lt;TOY&lt;BORDER&lt;OFFICE&lt;&lt;&lt;&lt;&lt;&lt;<br />VIRTUAL&lt;VISA&lt;GOOD&lt;FOR&lt;CURIOSITY&lt;&lt;1LIFE</div>
          <div class="visa-sticker">
            <div class="row">
              <svg class="visa-portrait" viewBox="0 0 64 64" aria-hidden="true">
                <circle cx="32" cy="26" r="14" fill="#e8c890" />
                <ellipse cx="32" cy="52" rx="18" ry="12" fill="#e8a13c" />
                <circle cx="27" cy="25" r="1.8" fill="#17212b" /><circle cx="37" cy="25" r="1.8" fill="#17212b" />
                <path d="M27 32q5 4 10 0" stroke="#17212b" stroke-width="1.6" fill="none" stroke-linecap="round" />
                <path d="M32 12q2-6 8-7" stroke="#3d7a57" stroke-width="3" fill="none" stroke-linecap="round" />
              </svg>
              <div>
                <div class="sticker-head">Sticker visa: ${esc(country.name)}</div>
                <div><strong>${esc(country.greeting)}</strong> · ${esc(country.greetingLatin)}</div>
                <div>Traveller: <strong>${esc(name || 'a new friend')}</strong></div>
              </div>
            </div>
            <p class="small">Virtual visa. Good for curiosity, one lifetime. Not valid for anything official, and proud of it.</p>
            <div class="small">${esc(today)}</div>
          </div>
        </div>
        <div class="row" style="margin-top:16px">
          <button class="btn primary" data-go>Enter ${esc(country.name)}</button>
          <button class="btn ghost" data-x>Not yet</button>
        </div>
      </div>`;
    document.body.appendChild(dlg);
    let done = false;
    const finish = (v: boolean) => {
      if (done) return;
      done = true;
      dlg.close();
      dlg.remove();
      if (prev) prev.focus();
      resolve(v);
    };
    dlg.querySelectorAll('[data-x]').forEach((b) => b.addEventListener('click', () => { audio.play('click'); finish(false); }));
    dlg.querySelector('[data-go]')!.addEventListener('click', () => { audio.play('join'); finish(true); });
    dlg.addEventListener('cancel', () => finish(false));
    dlg.showModal();
    dlg.querySelector<HTMLElement>('[data-go]')!.focus();
    // The rubber stamp slams down a beat after opening.
    window.setTimeout(() => {
      const st = dlg.querySelector('.rubber-stamp');
      if (st && dlg.open) {
        st.classList.add('slam');
        audio.play('stamp');
      }
    }, 450);
  });
}

function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
}
