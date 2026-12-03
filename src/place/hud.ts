// Place HUD: place card, game bar, chat, emotes and mute toggle.
// All styling lives in hud.css. Every control is a real button/input with a
// label; user text reaches the DOM through textContent only.
import type { Emote } from '../shared/protocol.ts';
import type { GameView } from '../shared/protocol.ts';
import type { GameDef } from '../shared/games/types.ts';
import { EMOTE_SECONDS } from './characters.ts';
import './hud.css';

export interface ArtLines { hint: string; score: string }

export interface Hud {
  isTyping(): boolean;
  setStatus(s: 'connecting' | 'online' | 'offline'): void;
  setCrowd(playing: number, exploring: number): void;
  setSky(text: string, isDay: boolean): void;
  setGame(g: GameView | null, myId: string | null, nameOf: (id: string) => string | null, art?: ArtLines): void;
  setMuted(m: boolean): void;
  dispose(): void;
}

// One unmistakable stroke figure per emote: waving palm with motion arcs,
// seated profile on a ground line, dancer with kicked leg and music note,
// cheering figure with V arms and sparks, joined palms. CSS draws them at 26px.
const EMOTES: Array<{ e: Emote; label: string; svg: string }> = [
  {
    e: 'wave', label: 'Wave',
    svg: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 12V6.5a1.5 1.5 0 0 1 3 0V11m0-5.5a1.5 1.5 0 0 1 3 0V11m0-3.5a1.5 1.5 0 0 1 3 0v4c0 3.4-2.3 6.5-5.5 6.5-2.3 0-3.8-1.1-4.9-3l-1.9-3.5c-.5-1 0-2 1-1.7l2.3.9"/><path d="M18.6 2.6c.9 1 1.5 2.2 1.7 3.5M21.4 3.6c.6.8 1 1.7 1.2 2.7"/></svg>',
  },
  {
    e: 'sit', label: 'Sit',
    svg: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="8" cy="5" r="2.4"/><path d="M8 8v6.5h9.5M17.5 14.5 19 21M8 14.5 5.5 21M3 21h18"/></svg>',
  },
  {
    e: 'dance', label: 'Dance',
    svg: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="4.4" r="2.1"/><path d="M12 7v6m0-3-4.5-2m4.5 2L16.5 8M12 13l-5 5.5M12 13l5 1.5 2.5-4"/><circle cx="19.5" cy="18.5" r="1.6"/><path d="M21.1 18.5v-4"/></svg>',
  },
  {
    e: 'cheer', label: 'Cheer',
    svg: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="6.5" r="2.1"/><path d="M12 9v5.5M12 10 6 4.5M12 10l6-5.5M12 14.5 8.5 21M12 14.5l3.5 6.5M3.5 12.5l1.5-1M20.5 12.5l-1.5-1"/></svg>',
  },
  {
    e: 'namaste', label: 'Namaste',
    svg: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="5" r="2.2"/><path d="M12 7.5V15M12 10 8 13.2 12 16.4 16 13.2 12 10M8 16l-2 5M16 16l2 5"/></svg>',
  },
];

const INFO_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.6"/><path d="M12 8v.3M12 11v5.5"/></svg>';
const LEAVE_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13 4H6v16h7M10 12h11m-3.5-3.5L21 12l-3.5 3.5"/></svg>';
const BACK_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5m6.5-7L5 12l6.5 7"/></svg>';
const MUTE_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5H4ZM16 9.5a4 4 0 0 1 0 5m2.2-7.2a7 7 0 0 1 0 9.4M3 3l18 18"/></svg>';
const SOUND_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5H4ZM16 9.5a4 4 0 0 1 0 5m2.2-7.2a7 7 0 0 1 0 9.4"/></svg>';
const SEND_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12 20 4l-4.5 16-3.5-6.5L4 12Zm8-8v8"/></svg>';
const SUN_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.6M12 18.9v2.6M2.5 12h2.6M18.9 12h2.6M5 5l1.8 1.8M17.2 17.2 19 19M19 5l-1.8 1.8M6.8 17.2 5 19"/></svg>';
const MOON_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5Z"/></svg>';

// Board games draw the turn in 3D (seat marker, pulsing chip) and say it
// through art.hint; the card only makes "your turn" unmistakable here.
function roleText(g: GameView, myId: string | null, nameOf: (id: string) => string | null): string {
  const name = (id: string) => nameOf(id) ?? 'Someone';
  if (!myId || !g.players.includes(myId)) {
    if (g.phase === 'over') return 'That round is over.';
    return 'Watching. Press Play to join in.';
  }
  if (g.kind === 'pittu') {
    const side = g.sides[myId] ?? 'A';
    if (g.phase === 'break' && g.thrower === myId) return 'Aim with the camera. Hold to charge, let go to throw.';
    if (g.ball && g.ball.holder === myId) return 'You have the ball. Hit a breaker.';
    const other = side === 'A' ? 'B' : 'A';
    if ((g.team[myId] ?? 'break') === 'break') {
      return g.phase === 'break'
        ? 'Get ready. Your team throws first.'
        : 'Rebuild the stones. Dodge the ball.';
    }
    return `Guard the stones. Stop team ${other}.`;
  }
  if (g.frozen.includes(myId)) return 'Vish. You are frozen. A friend must touch you.';
  if (g.it.includes(myId)) {
    return g.kind === 'vish'
      ? 'You carry vish. Touch someone.'
      : 'You are the den. Catch someone.';
  }
  if (g.kind === 'vish') return `Dodge ${g.it.map(name).join(', ')}. Free frozen friends by touching them.`;
  return `Run. ${g.it.map(name).join(', ')} ${g.it.length === 1 ? 'is' : 'are'} the den.`;
}

function scoreText(g: GameView, myId: string | null): string {
  if (g.kind === 'pittu') {
    const a = g.score['A'] ?? 0;
    const b = g.score['B'] ?? 0;
    return `Team A ${a} · Team B ${b}`;
  }
  if (myId && myId in g.score) return `Your score: ${g.score[myId]}`;
  return '';
}

export function createHud(opts: {
  container: HTMLElement;
  placeName: string;
  placeRegion: string;
  game: GameDef;
  onExit: () => void;
  onPlay: (on: boolean) => void;
  onChat: (text: string) => void;
  onEmote: (e: Emote) => void;
  onMuteToggle: () => void;
  onCamToggle: () => void;
}): Hud {
  const { container } = opts;

  const root = document.createElement('div');
  root.className = 'pl-hud';
  container.appendChild(root);

  // Top-left: place card, one row: back arrow, name, counts.
  const top = document.createElement('div');
  top.className = 'pl-top';
  const backBtn = document.createElement('button');
  backBtn.type = 'button';
  backBtn.className = 'pl-back';
  backBtn.setAttribute('aria-label', 'Back to the globe');
  backBtn.innerHTML = BACK_SVG;
  backBtn.addEventListener('click', () => opts.onExit());
  const placeEl = document.createElement('div');
  placeEl.className = 'pl-place';
  const placeName = document.createElement('strong');
  placeName.textContent = opts.placeName;
  const crowd = document.createElement('span');
  crowd.className = 'pl-counts';
  crowd.textContent = '';
  const skyLine = document.createElement('span');
  skyLine.className = 'pl-counts';
  skyLine.setAttribute('role', 'status');
  const skyIcon = document.createElement('span');
  skyIcon.setAttribute('aria-hidden', 'true');
  skyIcon.style.display = 'inline-flex';
  skyIcon.style.verticalAlign = '-4px';
  skyIcon.style.marginRight = '4px';
  const skyText = document.createElement('span');
  skyLine.append(skyIcon, skyText);
  placeEl.append(placeName, crowd, skyLine);
  top.append(backBtn, placeEl);
  root.appendChild(top);

  // Connection state lives only in this pill, below the place card.
  const pill = document.createElement('div');
  pill.className = 'pl-offline';
  pill.setAttribute('role', 'status');
  pill.textContent = 'Connecting';
  root.appendChild(pill);

  // Tutorial dialog: three cards (GOAL, HOW TO WIN, CONTROLS) with small
  // looping SVG illustrations. Opens before your first round of the game
  // and from the (i) button. "Got it, play" marks it seen and starts.
  const TUT_KEY = `loners:tut:${opts.game.id}`;
  const tutSeen = (): boolean => {
    try { return localStorage.getItem(TUT_KEY) === '1'; } catch { return true; }
  };
  const tutCards = (): { goal: string; win: string; controls: string } => {
    const def = opts.game;
    const how = def.how ?? [];
    const found = how.filter((h) => /tap|press|key|drag|hold|arrow|space|touch|click|pull|toss|roll/i.test(h));
    return {
      goal: def.goal ?? def.blurb ?? how[0] ?? '',
      win: def.win ?? how[how.length - 1] ?? '',
      controls: def.controls ?? (found.length > 0 ? found.join(' ')
        : 'Move with WASD or arrow keys, or tap the ground to walk. Keys 1 to 5 play emotes.'),
    };
  };
  // One looping illustration per card: a runner chasing a dashed arrow
  // (goal), a cup (win), a keyboard plus a tapping phone (controls).
  const TUT_SVG = [
    '<svg viewBox="0 0 96 64" aria-hidden="true"><circle cx="20" cy="14" r="6"/><path d="M20 22v18m0-9-9-4m9 4 9-4M20 40l-8 16m8-16 8 16"/><path class="pl-tut-dash" d="M44 48H78"/><path d="M70 40l10 8-10 8"/></svg>',
    '<svg viewBox="0 0 96 64" aria-hidden="true"><g class="pl-tut-bob"><path d="M34 12h28v6c0 12-6 20-14 20S34 30 34 18v-6Z"/><path d="M34 16H24c0 10 5 15 12 16m30-16h10c0 10-5 15-12 16M44 38h8l-2 10h-4Z"/><path d="M38 56h20"/></g></svg>',
    '<svg viewBox="0 0 96 64" aria-hidden="true"><rect x="6" y="18" width="52" height="30" rx="6"/><rect x="14" y="26" width="8" height="8" rx="2"/><rect x="26" y="26" width="8" height="8" rx="2"/><rect x="38" y="26" width="8" height="8" rx="2"/><rect x="20" y="38" width="24" height="6" rx="3"/><rect x="66" y="10" width="22" height="42" rx="5"/><circle class="pl-tut-tap" cx="77" cy="28" r="4"/></svg>',
  ];
  const dlg = document.createElement('dialog');
  dlg.className = 'pl-howdlg pl-tut';
  dlg.setAttribute('aria-label', `How to play ${opts.game.name}`);
  root.appendChild(dlg);
  function openTutorial(): void {
    if (dlg.open) return;
    const def = opts.game;
    const cards = tutCards();
    const titles = ['Goal', 'How to win', 'Controls'];
    const bodies = [cards.goal, cards.win, cards.controls];
    dlg.innerHTML = '';
    const h = document.createElement('h2');
    h.textContent = def.localName ? `How to play ${def.name} · ${def.localName}` : `How to play ${def.name}`;
    dlg.appendChild(h);
    const blurb = document.createElement('p');
    blurb.className = 'pl-blurb';
    blurb.textContent = def.blurb;
    dlg.appendChild(blurb);
    const list = document.createElement('div');
    list.className = 'pl-tut-cards';
    for (let i = 0; i < 3; i++) {
      const card = document.createElement('section');
      card.className = 'pl-tut-card';
      const pic = document.createElement('div');
      pic.className = 'pl-tut-pic';
      pic.innerHTML = TUT_SVG[i] ?? '';
      const t = document.createElement('h3');
      t.textContent = `${i + 1}. ${titles[i] ?? ''}`;
      const p = document.createElement('p');
      p.textContent = bodies[i] ?? '';
      card.append(pic, t, p);
      list.appendChild(card);
    }
    dlg.appendChild(list);
    const row = document.createElement('div');
    row.className = 'pl-row';
    const go = document.createElement('button');
    go.type = 'button';
    go.className = 'pl-play pl-playbig pl-tut-go';
    go.textContent = 'Got it, play';
    go.setAttribute('aria-label', `Got it, play ${def.name}`);
    go.addEventListener('click', () => {
      try { localStorage.setItem(TUT_KEY, '1'); } catch { /* private mode */ }
      dlg.close();
      opts.onPlay(true);
    });
    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'pl-leave';
    closeBtn.textContent = 'Close';
    closeBtn.addEventListener('click', () => dlg.close());
    row.append(go, closeBtn);
    dlg.appendChild(row);
    dlg.style.left = '';
    dlg.style.top = '';
    try { dlg.showModal(); } catch { /* already open */ }
    go.focus();
  }
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  function wantPlay(): void {
    if (tutSeen()) opts.onPlay(true);
    else openTutorial();
  }

  // Top-centre (desktop) / under the place card (phone): game card.
  const gameCard = document.createElement('section');
  gameCard.className = 'pl-game';
  gameCard.setAttribute('aria-label', 'Game');
  root.appendChild(gameCard);
  let lastGameKey = '';
  let timerEl: HTMLElement | null = null;
  let gameAt = 0; // when the current phase was rendered, for the ticking timer

  // One location, one game: the card always describes this place's game.
  const def = opts.game;

  function infoButton(): HTMLButtonElement {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'pl-info';
    b.setAttribute('aria-label', `How to play ${opts.game.name}`);
    b.innerHTML = INFO_SVG;
    b.addEventListener('click', () => openTutorial());
    return b;
  }

  // Row 1 timer: just the seconds while a round runs, no "Playing" word.
  function timerText(g: GameView, left: number): string {
    const s = Math.max(0, Math.ceil(left));
    switch (g.phase) {
      case 'countdown': return `Starting ${s}s`;
      case 'over': return 'Over';
      default: return `${s}s`;
    }
  }

  // Short score for crowded rounds: team totals stay whole, but a long
  // per-player list shrinks to the leader plus your own entry.
  function shortScore(g: GameView, myId: string | null, nameOf: (id: string) => string | null, raw: string): string {
    if (!raw || g.players.length <= 2) return raw;
    if (/[AB] \d+/.test(raw) && !raw.includes('Round') && raw.split('·').length <= 3) return raw;
    const parts = raw.split('·').map((s) => s.trim()).filter(Boolean);
    if (parts.length <= 2) return raw;
    const mine = myId ? nameOf(myId) : null;
    let myPart: string | null = null;
    let best: string | null = null;
    let bestN = -Infinity;
    for (const p of parts) {
      const m = p.match(/(\d+)\s*(?:\/\d+)?$/);
      const n = m ? parseInt(m[1] as string, 10) : NaN;
      if ((mine && p.includes(mine)) || p.includes('You')) myPart = p;
      if (!Number.isNaN(n) && n > bestN) { bestN = n; best = p; }
    }
    if (!best) return parts.slice(0, 2).join(' · ');
    if (myPart && myPart !== best) return `${best} · ${myPart}`;
    return best;
  }

  function renderGame(g: GameView | null, myId: string | null, nameOf: (id: string) => string | null, art?: ArtLines): void {
    const phase = g?.phase ?? 'idle';
    const inGame = !!g && !!myId && g.players.includes(myId);
    const hint = (art?.hint || '').trim() || (g ? roleText(g, myId, nameOf) : '');
    const score = (art?.score || '').trim() || (g ? scoreText(g, myId) : '');
    const winners = g && g.phase === 'over' ? [...g.winners].sort().join('|') : '';
    const turn = !!g && phase !== 'over' && !!myId && g.turn === myId;
    const key = `${phase}|${g?.game ?? ''}|${inGame}|${hint}|${score}|${winners}|${turn}|${g?.players.length ?? 0}|${def.name}`;
    if (key === lastGameKey) {
      if (timerEl && g && phase !== 'idle' && phase !== 'over') {
        const left = Math.max(0, g.left - (Date.now() - gameAt) / 1000);
        timerEl.textContent = timerText(g, left);
        timerEl.style.color = left <= 10 ? '#c8443a' : '';
      }
      return;
    }
    // Rebuild even under focus, then hand focus back to the same control.
    const active = document.activeElement;
    const focusSel = active instanceof HTMLElement && gameCard.contains(active)
      ? (active.classList.contains('pl-play') ? '.pl-play' : active.classList.contains('pl-playmini') ? '.pl-playmini' : null)
      : null;
    lastGameKey = key;
    gameAt = Date.now();
    gameCard.innerHTML = '';
    gameCard.classList.remove('pl-live', 'pl-myturn');
    timerEl = null;
    function restore(): void {
      if (focusSel) {
        const b = gameCard.querySelector(focusSel);
        if (b instanceof HTMLButtonElement && !b.disabled) b.focus({ preventScroll: true });
      }
    }

    // One compact card for the place's only game: name plus its local
    // script on one line, the blurb, a big Play button and the (i) how-to.
    if (!g || phase === 'idle') {
      const head = document.createElement('div');
      head.className = 'pl-ghead';
      const title = document.createElement('strong');
      title.className = 'pl-gname';
      title.textContent = def.localName ? `${def.name} · ${def.localName}` : def.name;
      head.appendChild(title);
      gameCard.appendChild(head);
      const blurb = document.createElement('p');
      blurb.className = 'pl-gblurb';
      blurb.textContent = def.blurb;
      gameCard.appendChild(blurb);
      const row = document.createElement('div');
      row.className = 'pl-row';
      const play = document.createElement('button');
      play.type = 'button';
      play.className = 'pl-play pl-playbig';
      play.textContent = 'Play';
      play.setAttribute('aria-label', `Play ${def.name}`);
      play.addEventListener('click', () => wantPlay());
      row.append(play, infoButton());
      gameCard.appendChild(row);
      const solo = document.createElement('p');
      solo.className = 'pl-solo';
      solo.textContent = 'A game starts a few seconds after you press Play.';
      gameCard.appendChild(solo);
      restore();
      return;
    }

    // Over: winners and Play again only, never other games.
    if (phase === 'over') {
      const title = document.createElement('h2');
      title.textContent = `${def.name}: round over`;
      const win = document.createElement('p');
      win.className = 'pl-winners';
      if (g.winners.length === 0) win.textContent = 'No winners this time.';
      else {
        const names = g.winners.map((id) => (id === myId ? 'You' : (nameOf(id) ?? 'Someone')));
        win.textContent = names.length <= 3
          ? `${names.join(', ')} win.`
          : `${names.slice(0, 3).join(', ')} and ${names.length - 3} others win.`;
      }
      const sc = document.createElement('p');
      sc.className = 'pl-score';
      sc.textContent = score;
      const row = document.createElement('div');
      row.className = 'pl-row';
      const again = document.createElement('button');
      again.type = 'button';
      again.className = 'pl-play pl-playbig';
      again.textContent = 'Play again';
      again.setAttribute('aria-label', `Play ${def.name} again`);
      again.addEventListener('click', () => wantPlay());
      row.append(again, infoButton());
      gameCard.append(title, win, sc, row);
      confetti();
      restore();
      return;
    }

    // Two rows on one card: row 1 has name, timer, short score and the
    // icon buttons; row 2 carries the whole hint, wrapping to two lines.
    gameCard.classList.add('pl-live');
    gameCard.classList.toggle('pl-myturn', turn);
    const short = shortScore(g, myId, nameOf, score);
    const live = document.createElement('div');
    live.className = 'pl-liverow';
    const row1 = document.createElement('div');
    row1.className = 'pl-row1';
    const name = document.createElement('strong');
    name.className = 'pl-livename';
    name.textContent = def.name;
    const timer = document.createElement('span');
    timer.className = 'pl-livetimer';
    timer.textContent = timerText(g, g.left);
    timerEl = timer;
    row1.append(name, timer);
    if (short) {
      const sc = document.createElement('span');
      sc.className = 'pl-livescore';
      sc.title = short;
      sc.setAttribute('aria-label', short);
      // Pittu throws read as three big ball icons in row 1.
      const tm = short.match(/^(.*Throws:\s*)([●○]+)(.*)$/);
      if (tm) {
        const dots = document.createElement('span');
        dots.className = 'pl-throws';
        dots.setAttribute('aria-hidden', 'true');
        dots.textContent = tm[2] ?? '';
        sc.append(document.createTextNode(tm[1] ?? ''), dots, document.createTextNode(tm[3] ?? ''));
      } else {
        sc.textContent = short;
      }
      row1.appendChild(sc);
    }
    if (inGame) {
      const leave = document.createElement('button');
      leave.type = 'button';
      leave.className = 'pl-leaveicon';
      leave.setAttribute('aria-label', 'Leave the game');
      leave.title = 'Leave';
      leave.innerHTML = LEAVE_SVG;
      leave.addEventListener('click', () => opts.onPlay(false));
      row1.appendChild(leave);
    } else {
      const join = document.createElement('button');
      join.type = 'button';
      join.className = 'pl-playmini';
      join.textContent = 'Play';
      join.setAttribute('aria-label', 'Join the game');
      join.addEventListener('click', () => wantPlay());
      row1.appendChild(join);
    }
    row1.appendChild(infoButton());
    const row2 = document.createElement('div');
    row2.className = 'pl-row2';
    const role = document.createElement('span');
    role.className = 'pl-livehint';
    role.textContent = hint;
    role.title = hint;
    row2.appendChild(role);
    live.append(row1, row2);
    gameCard.appendChild(live);
    restore();
  }

  function confetti(): void {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const box = document.createElement('div');
    box.className = 'pl-confetti';
    box.setAttribute('aria-hidden', 'true');
    const colors = ['#f2a33a', '#c8443a', '#3d7a57', '#23395d', '#fbf4e4'];
    for (let i = 0; i < 40; i++) {
      const s = document.createElement('span');
      s.style.left = `${(i * 97) % 100}%`;
      s.style.background = colors[i % colors.length];
      s.style.animationDelay = `${((i * 37) % 600) / 1000}s`;
      box.appendChild(s);
    }
    root.appendChild(box);
    window.setTimeout(() => box.remove(), 3200);
  }

  // Bottom: chat, only the chat box.
  const chatWrap = document.createElement('div');
  chatWrap.className = 'pl-chat';
  const form = document.createElement('form');
  form.className = 'pl-chatform';
  const input = document.createElement('input');
  input.type = 'text';
  input.className = 'pl-chatinput';
  input.placeholder = 'Say something to people near you';
  input.maxLength = 140;
  input.autocomplete = 'off';
  input.setAttribute('aria-label', 'Chat message');
  input.setAttribute('dir', 'auto');
  const sendBtn = document.createElement('button');
  sendBtn.type = 'submit';
  sendBtn.className = 'pl-send';
  sendBtn.setAttribute('aria-label', 'Send chat message');
  sendBtn.innerHTML = SEND_SVG;
  form.append(input, sendBtn);
  chatWrap.append(form);
  root.appendChild(chatWrap);

  function sendChat(): void {
    const text = input.value.trim().slice(0, 140);
    if (!text) return;
    input.value = '';
    input.blur();
    opts.onChat(text);
  }
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    sendChat();
  });

  // Bottom-left: emotes. Pressing a button pings it (scale plus a ring
  // that runs for the emote's length); keys 1-5 do the same. On phones one
  // smile button opens the five.
  const emoteBar = document.createElement('div');
  emoteBar.className = 'pl-emotes';
  emoteBar.setAttribute('role', 'toolbar');
  emoteBar.setAttribute('aria-label', 'Emotes');
  function pressEmote(b: HTMLButtonElement, e: Emote): void {
    const dur = EMOTE_SECONDS[e];
    b.classList.remove('pl-hit');
    void b.offsetWidth; // restart the ring animation on re-press
    b.classList.add('pl-hit');
    b.style.setProperty('--emote-dur', `${Number.isFinite(dur) ? dur : 1.2}s`);
    window.setTimeout(() => b.classList.remove('pl-hit'), Number.isFinite(dur) ? dur * 1000 : 1200);
    opts.onEmote(e);
  }
  const emoteBtns: HTMLButtonElement[] = [];
  EMOTES.forEach((m, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'pl-emote';
    b.setAttribute('aria-label', `${m.label} (key ${i + 1})`);
    b.title = `${m.label} (${i + 1})`;
    b.innerHTML = m.svg;
    b.addEventListener('click', () => pressEmote(b, m.e));
    emoteBar.appendChild(b);
    emoteBtns.push(b);
  });
  const smileBtn = document.createElement('button');
  smileBtn.type = 'button';
  smileBtn.className = 'pl-emote pl-smile';
  smileBtn.setAttribute('aria-label', 'Show emotes');
  smileBtn.title = 'Emotes';
  smileBtn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M8.5 10v.3M15.5 10v.3M8 14.5c1 1.4 2.4 2 4 2s3-.6 4-2"/></svg>';
  smileBtn.setAttribute('aria-expanded', 'false');
  smileBtn.addEventListener('click', () => {
    const open = emoteBar.classList.toggle('open');
    smileBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
  });
  emoteBar.appendChild(smileBtn);
  root.appendChild(emoteBar);

  // Bottom-right: camera view and mute.
  const side = document.createElement('div');
  side.className = 'pl-side';
  const camBtn = document.createElement('button');
  camBtn.type = 'button';
  camBtn.className = 'pl-iconbtn';
  camBtn.setAttribute('aria-label', 'Switch first or third person view (key V)');
  camBtn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s4-6.5 10-6.5S22 12 22 12s-4 6.5-10 6.5S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>';
  camBtn.addEventListener('click', () => { opts.onCamToggle(); camBtn.blur(); });
  side.appendChild(camBtn);
  const muteBtn = document.createElement('button');
  muteBtn.type = 'button';
  muteBtn.className = 'pl-iconbtn';
  muteBtn.setAttribute('aria-pressed', 'false');
  muteBtn.setAttribute('aria-label', 'Mute sounds');
  muteBtn.innerHTML = SOUND_SVG;
  muteBtn.addEventListener('click', () => opts.onMuteToggle());
  side.appendChild(muteBtn);
  root.appendChild(side);

  let dead = false;
  let skyKey = '';

  const onWindowKey = (ev: KeyboardEvent): void => {
    if (dead) return;
    const ae = document.activeElement;
    if (ae instanceof HTMLInputElement || ae instanceof HTMLTextAreaElement || (ae instanceof HTMLElement && ae.isContentEditable)) return;
    if (ev.key === 'Enter') {
      ev.preventDefault();
      input.focus();
    } else {
      const idx = ['1', '2', '3', '4', '5'].indexOf(ev.key);
      if (idx >= 0) {
        ev.preventDefault();
        const b = emoteBtns[idx];
        if (b) pressEmote(b, EMOTES[idx].e);
      }
    }
  };
  window.addEventListener('keydown', onWindowKey);

  return {
    isTyping: () => document.activeElement === input || dlg.open,
    setStatus(s): void {
      if (dead) return;
      if (s === 'online') {
        pill.hidden = true;
      } else {
        pill.hidden = false;
        pill.textContent = s === 'connecting' ? 'Connecting' : 'Offline, reconnecting';
      }
    },
    setCrowd(playing, exploring): void {
      if (dead) return;
      crowd.textContent = `${playing} playing · ${exploring} exploring`;
    },
    setSky(text, isDay): void {
      if (dead) return;
      const key = `${text}|${isDay ? 1 : 0}`;
      if (key === skyKey) return;
      skyKey = key;
      skyIcon.innerHTML = isDay ? SUN_SVG : MOON_SVG;
      skyText.textContent = text;
      skyLine.style.display = text ? '' : 'none';
    },
    setGame(g, myId, nameOf, art): void {
      if (dead) return;
      renderGame(g, myId, nameOf, art);
    },
    setMuted(m): void {
      if (dead) return;
      muteBtn.setAttribute('aria-pressed', m ? 'true' : 'false');
      muteBtn.setAttribute('aria-label', m ? 'Unmute sounds' : 'Mute sounds');
      muteBtn.innerHTML = m ? MUTE_SVG : SOUND_SVG;
    },
    dispose(): void {
      if (dead) return;
      dead = true;
      window.removeEventListener('keydown', onWindowKey);
      if (dlg.open) dlg.close();
      root.remove();
    },
  };
}
