import { audio } from '../audio.ts';
import { identity } from './identity.ts';

// Email code account dialog. Guest is always fine; sign-in only keeps stamps.
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function openAccount(): void {
  const prev = document.activeElement as HTMLElement | null;
  const dlg = document.createElement('dialog');
  dlg.className = 'loner';
  dlg.setAttribute('aria-label', 'Your account');
  document.body.appendChild(dlg);
  const close = () => {
    dlg.close();
    dlg.remove();
    if (prev) prev.focus();
  };
  dlg.addEventListener('cancel', () => close());

  const shell = (inner: string): void => {
    dlg.innerHTML = `<div class="dlg-body">
      <button class="dlg-close" data-x aria-label="Close">✕</button>${inner}</div>`;
    dlg.querySelector('[data-x]')!.addEventListener('click', () => { audio.play('click'); close(); });
  };

  const showSignedIn = (): void => {
    const me = identity.me()!;
    shell(`<h2>Traveller</h2>
      <p>Signed in as <strong>${esc(me.email)}</strong>.</p>
      <p class="small">Stamps sync to your account. This device also keeps its own copy.</p>
      <label class="field pub"><input type="checkbox" data-pub${me.public !== false ? ' checked' : ''} style="display:inline-block;width:26px;height:26px;min-height:0;margin:0 10px 0 0;vertical-align:-5px" /> Show me on the leaderboard</label>
      <p class="err" data-board-err role="alert" hidden></p>
      <div class="row"><button class="btn ghost" data-out>Sign out</button></div>
      <hr />
      <h2>Delete everything</h2>
      <p class="small">Removes your account, your email and your synced stamps everywhere. The stamps on this device stay until you clear them.</p>
      <div class="row"><button class="btn danger" data-del>Delete account</button></div>
      <p class="err" data-err role="alert" hidden></p>
      <p class="small privacy">We keep your email and your stamps. Nothing else. Chat messages are kept 30 days so reports can be checked, then deleted. Weather data by Open-Meteo.com (CC BY 4.0).</p>`);
    const err = dlg.querySelector<HTMLElement>('[data-err]')!;
    const fail = (m: string): void => { err.textContent = m; err.hidden = false; };
    const pub = dlg.querySelector<HTMLInputElement>('[data-pub]')!;
    const boardErr = dlg.querySelector<HTMLElement>('[data-board-err]')!;
    pub.addEventListener('change', () => {
      boardErr.hidden = true;
      pub.disabled = true;
      fetch('/api/account', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ public: pub.checked }),
      }).then(
        async (res) => {
          pub.disabled = false;
          if (!res.ok) {
            pub.checked = !pub.checked;
            boardErr.textContent = 'Could not save that. Try again.';
            boardErr.hidden = false;
            return;
          }
          audio.play('click');
          await identity.refresh();
        },
        () => {
          pub.disabled = false;
          pub.checked = !pub.checked;
          boardErr.textContent = 'Could not save that. Try again.';
          boardErr.hidden = false;
        },
      );
    });
    dlg.querySelector('[data-out]')!.addEventListener('click', async () => {
      audio.play('click');
      await identity.logout();
      showEmail();
    });
    dlg.querySelector('[data-del]')!.addEventListener('click', async (e) => {
      const b = e.currentTarget as HTMLButtonElement;
      if (b.dataset.armed !== '1') {
        b.dataset.armed = '1';
        b.textContent = 'Tap again to delete for good';
        return;
      }
      b.disabled = true;
      try {
        await identity.deleteAccount();
        audio.play('lose');
        showEmail();
      } catch (ex) {
        b.disabled = false;
        fail(ex instanceof Error ? ex.message : 'Could not delete the account.');
      }
    });
  };

  const showEmail = (): void => {
    shell(`<h2>Sign in</h2>
      <p class="small">Guests can play everything. Signing in only keeps your stamps safe across devices.</p>
      <form data-form novalidate>
        <label class="field">Email
          <input name="email" type="email" autocomplete="email" inputmode="email" maxlength="120"
            placeholder="you@example.org" required />
        </label>
        <p class="err" data-err role="alert" hidden></p>
        <div class="row"><button class="btn primary" type="submit" data-go>Send code</button></div>
      </form>
      <p class="small privacy">We keep your email and your stamps. Nothing else. Chat messages are kept 30 days so reports can be checked, then deleted. Weather data by Open-Meteo.com (CC BY 4.0).</p>`);
    const form = dlg.querySelector<HTMLFormElement>('[data-form]')!;
    const input = form.elements.namedItem('email') as HTMLInputElement;
    const err = dlg.querySelector<HTMLElement>('[data-err]')!;
    const go = dlg.querySelector<HTMLButtonElement>('[data-go]')!;
    input.focus();
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = input.value.trim().toLowerCase();
      if (!EMAIL_RE.test(email)) {
        err.textContent = 'That email does not look right. Check it and try again.';
        err.hidden = false;
        return;
      }
      err.hidden = true;
      go.disabled = true;
      go.textContent = 'Sending…';
      try {
        await identity.requestCode(email);
        audio.play('join');
        showCode(email);
      } catch (ex) {
        go.disabled = false;
        go.textContent = 'Send code';
        err.textContent = ex instanceof Error ? ex.message : 'Could not send a code. Try again.';
        err.hidden = false;
      }
    });
  };

  const showCode = (email: string): void => {
    let left = 30;
    shell(`<h2>Check your email</h2>
      <p class="small">We sent a 6-digit code to <strong>${esc(email)}</strong>. It works for a few minutes.</p>
      <form data-form novalidate>
        <label class="field">6-digit code
          <input name="code" type="text" autocomplete="one-time-code" inputmode="numeric"
            pattern="[0-9]*" maxlength="6" placeholder="······" required />
        </label>
        <p class="err" data-err role="alert" hidden></p>
        <div class="row"><button class="btn primary" type="submit" data-go>Sign in</button>
        <button class="btn ghost" type="button" data-back>Change email</button></div>
        <p class="small"><button class="linklike" type="button" data-resend disabled>Resend code (<span data-t>30</span>s)</button></p>
      </form>
      <p class="small privacy">We keep your email and your stamps. Nothing else. Chat messages are kept 30 days so reports can be checked, then deleted. Weather data by Open-Meteo.com (CC BY 4.0).</p>`);
    const form = dlg.querySelector<HTMLFormElement>('[data-form]')!;
    const input = form.elements.namedItem('code') as HTMLInputElement;
    const err = dlg.querySelector<HTMLElement>('[data-err]')!;
    const go = dlg.querySelector<HTMLButtonElement>('[data-go]')!;
    const resend = dlg.querySelector<HTMLButtonElement>('[data-resend]')!;
    const t = dlg.querySelector('[data-t]')!;
    input.focus();
    const tick = window.setInterval(() => {
      left -= 1;
      t.textContent = String(Math.max(0, left));
      if (left <= 0) {
        window.clearInterval(tick);
        resend.disabled = false;
        resend.innerHTML = 'Resend code';
      }
    }, 1000);
    const stop = (): void => window.clearInterval(tick);
    const origClose = close;
    dlg.querySelector('[data-back]')!.addEventListener('click', () => { audio.play('click'); stop(); showEmail(); });
    resend.addEventListener('click', async () => {
      resend.disabled = true;
      try {
        await identity.requestCode(email);
        left = 30;
      } catch (ex) {
        resend.disabled = false;
        err.textContent = ex instanceof Error ? ex.message : 'Could not resend. Try again.';
        err.hidden = false;
      }
    });
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const code = input.value.replace(/\D/g, '');
      if (code.length !== 6) {
        err.textContent = 'The code has 6 digits.';
        err.hidden = false;
        return;
      }
      err.hidden = true;
      go.disabled = true;
      go.textContent = 'Checking…';
      try {
        await identity.verify(email, code);
        audio.play('win');
        stop();
        origClose();
      } catch (ex) {
        go.disabled = false;
        go.textContent = 'Sign in';
        err.textContent = ex instanceof Error ? ex.message : 'That code did not work. Try again.';
        err.hidden = false;
      }
    });
  };

  if (identity.me()) showSignedIn();
  else showEmail();
  dlg.showModal();
}

function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
}
