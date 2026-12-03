// One shared cloud-rush layer between the globe and a place. Soft layered
// puffs move outward past the viewer (parallax scale 1 -> 4): cover() is an
// instant white continuation, reveal() parts them outward over 1.2 s and
// dispatches CustomEvent('loners:reveal') on document as they begin to open.

const CSS = `
#cloudveil { position: fixed; inset: 0; z-index: 55; overflow: hidden; background: #fbf4e4;
  pointer-events: all; visibility: hidden; }
#cloudveil.out { background: transparent; pointer-events: none; transition: background 0.55s ease; }
#cloudveil.on { visibility: visible; }
#cloudveil .cv-greet { position: absolute; left: 50%; top: 42%; transform: translate(-50%, -50%);
  text-align: center; color: #23395d; z-index: 3; padding: 0 20px; }
#cloudveil .cv-greet h1 { font-family: "Baloo 2", sans-serif; font-size: clamp(44px, 10vw, 96px);
  line-height: 1; margin: 0; }
#cloudveil .cv-greet p { color: #c8443a; font-weight: 600; letter-spacing: 2px; margin: 8px 0 0;
  font-size: clamp(15px, 3vw, 22px); }
#cloudveil .cv-puff { position: absolute; border-radius: 50%; left: var(--x); top: var(--y);
  width: var(--s); height: var(--s); margin: calc(var(--s) / -2) 0 0 calc(var(--s) / -2);
  background: radial-gradient(circle at 42% 38%, #fff 0%, #fdf8f0 34%, rgba(240,226,200,0.9) 55%, rgba(240,226,200,0) 72%);
  transform: translate(0, 0) scale(var(--k)); opacity: var(--o);
  transition: transform 1.2s cubic-bezier(0.6,0,0.3,1), opacity 1s ease; will-change: transform, opacity; }
#cloudveil.out .cv-puff { transform: translate(var(--dx), var(--dy)) scale(calc(var(--k) * 4)); opacity: 0; }
#cloudveil.out .cv-greet { opacity: 0; transition: opacity 0.4s ease; }
@media (prefers-reduced-motion: reduce) { #cloudveil .cv-puff, #cloudveil.out .cv-greet { transition-duration: 0.01s !important; } }
`;

let root: HTMLDivElement | null = null;
let styleEl: HTMLStyleElement | null = null;

function ensure(): HTMLDivElement {
  if (root) return root;
  styleEl = document.createElement('style');
  styleEl.textContent = CSS;
  document.head.appendChild(styleEl);
  root = document.createElement('div');
  root.id = 'cloudveil';
  root.setAttribute('aria-hidden', 'true');
  // Layered puffs at several depths: big soft near ones, smaller far ones.
  const rnd = (a: number, b: number): number => a + Math.random() * (b - a);
  for (let i = 0; i < 22; i++) {
    const p = document.createElement('div');
    p.className = 'cv-puff';
    const depth = rnd(0.4, 1); // 1 = near
    const x = rnd(-10, 110), y = rnd(-10, 110);
    const s = (26 + depth * 46) * rnd(0.8, 1.2);
    const dx = (x - 50) * rnd(1.2, 2.2), dy = (y - 50) * rnd(1.2, 2.2);
    p.style.cssText = `--x:${x}vw;--y:${y}vh;--s:${s}vmax;--k:${depth.toFixed(2)};`
      + `--o:${(0.75 + depth * 0.25).toFixed(2)};--dx:${dx.toFixed(1)}vw;--dy:${dy.toFixed(1)}vh;`;
    root.appendChild(p);
  }
  document.body.appendChild(root);
  return root;
}

const frame = (): Promise<void> => new Promise((r) => requestAnimationFrame(() => r()));
const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

export const clouds = {
  /** Instant white continuation: the screen is already white, stay white. */
  async cover(greet?: { big: string; small: string }): Promise<void> {
    const el = ensure();
    el.classList.remove('out');
    el.querySelector('.cv-greet')?.remove();
    if (greet) {
      const g = document.createElement('div');
      g.className = 'cv-greet';
      const h = document.createElement('h1');
      h.textContent = greet.big;
      const p = document.createElement('p');
      p.textContent = greet.small;
      g.append(h, p);
      el.appendChild(g);
    }
    el.classList.add('on');
    document.body.classList.add('flying');
    await frame();
    await wait(120);
  },
  /** Clouds part outward over 1.2 s; fires loners:reveal as they begin to open. */
  async reveal(): Promise<void> {
    const el = ensure();
    el.classList.add('out');
    document.dispatchEvent(new CustomEvent('loners:reveal'));
    await wait(1250);
    el.classList.remove('on', 'out');
    await wait(900); // the swoop is nearly over
    document.body.classList.remove('flying');
  },
};
