import { gameById } from '../shared/games/catalog.ts';
import type { Place } from '../shared/world.ts';

const CHECK = '<svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true"><circle cx="8" cy="8" r="7" fill="#3d7a57"/><path d="M5 8.2 7.2 10.4 11 5.8" stroke="#fbf4e4" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>';

export interface LabelItem {
  key: string; // 'p:<placeId>' or 'c:<iso>'
  title: string;
  sub: string;
  pinX: number; pinY: number; // landmark anchor, css px from the layer origin
}

// Small name pills sit to the SIDE of their landmark with a thin leader,
// never on top of it. First tap selects (shows the Go pill), second goes.
// Eight wide options so close neighbours (England's three) spread without touching.
const SHIFTS: Array<[number, number]> = [[88, -10], [-88, -10], [88, 32], [-88, 32], [0, -74], [0, 68], [104, 58], [-104, 58]];

/** DOM label cards over the globe: place labels dive, country labels focus. */
export class CardLayer {
  readonly root: HTMLDivElement;
  private hoverEl: HTMLDivElement;
  private hoverKey = '';
  private hoverPos = '';
  private leaders: SVGSVGElement;
  private leaderLines = new Map<string, SVGLineElement>();
  private placeEls = new Map<string, HTMLButtonElement>();
  private countryEls = new Map<string, HTMLButtonElement>();
  private byId = new Map<string, Place>();
  private keys = new Map<string, string>(); // key -> content key (skip DOM churn)
  private sizes = new Map<string, { w: number; h: number }>();
  private fadeEl: HTMLDivElement;
  private selected: string | null = null;
  private onPlace: (p: Place) => void;
  private onSelect: (p: Place) => void;

  constructor(
    parent: HTMLElement,
    onPlace: (p: Place) => void,
    onCountry: (iso: string) => void,
    places: Place[],
    countryIsos: string[],
    countryName: (iso: string) => string,
    onSelect?: (p: Place) => void,
  ) {
    this.onPlace = onPlace;
    this.onSelect = onSelect ?? onPlace;
    this.root = document.createElement('div');
    this.root.className = 'globe-ui';
    parent.appendChild(this.root);

    this.hoverEl = document.createElement('div');
    this.hoverEl.className = 'globe-hover';
    this.hoverEl.hidden = true;
    this.root.appendChild(this.hoverEl);

    this.leaders = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    this.leaders.setAttribute('class', 'globe-leaders');
    this.root.appendChild(this.leaders);

    const mkBtn = (cls: string, label: string, onTap: () => void): HTMLButtonElement => {
      const b = document.createElement('button');
      b.className = cls;
      b.type = 'button';
      b.setAttribute('aria-label', label);
      b.addEventListener('click', onTap);
      this.root.appendChild(b);
      return b;
    };
    for (const p of places) {
      this.byId.set(p.id, p);
      const g = gameById(p.game)?.name ?? p.game;
      const b = mkBtn('globe-card globe-place', `${p.name}, game ${g}. Enter ${p.name}`, () => {
        if (this.selected === `p:${p.id}`) this.onPlace(p);
        else this.onSelect(p);
      });
      this.placeEls.set(p.id, b);
      const ln = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      ln.setAttribute('class', 'globe-leader');
      ln.setAttribute('visibility', 'hidden');
      this.leaders.appendChild(ln);
      this.leaderLines.set(`p:${p.id}`, ln);
    }
    for (const iso of countryIsos) {
      const b = mkBtn('globe-card globe-country', `${countryName(iso)}. Show places`, () => onCountry(iso));
      this.countryEls.set(iso, b);
      const ln = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      ln.setAttribute('class', 'globe-leader');
      ln.setAttribute('visibility', 'hidden');
      this.leaders.appendChild(ln);
      this.leaderLines.set(`c:${iso}`, ln);
    }

    this.fadeEl = document.createElement('div');
    this.fadeEl.className = 'globe-fade';
    this.root.appendChild(this.fadeEl);
  }

  /** The selected place shows its game line plus a Go pill; second tap dives. */
  setSelected(key: string | null): void {
    if (this.selected === key) return;
    this.selected = key;
    for (const [id, b] of this.placeEls) {
      const on = key === `p:${id}`;
      b.classList.toggle('selected', on);
      const go = b.querySelector('.globe-go');
      if (go) {
        if (on) go.removeAttribute('hidden');
        else go.setAttribute('hidden', '');
      }
      if (on) {
        const p = this.byId.get(id);
        if (p) b.setAttribute('aria-label', `${p.name}. Tap Go to enter ${p.name}`);
      }
    }
  }

  setDragging(dragging: boolean): void {
    this.root.classList.toggle('dragging', dragging);
  }

  setHover(name: string | null, stamped: boolean, x: number, y: number): void {
    if (!name) {
      if (!this.hoverEl.hidden) { this.hoverEl.hidden = true; this.hoverKey = ''; }
      return;
    }
    const key = `${name}|${stamped ? 1 : 0}`;
    const xr = Math.round(x * 2) / 2, yr = Math.round(y * 2) / 2;
    this.hoverEl.hidden = false;
    const pk = `${xr.toFixed(1)},${yr.toFixed(1)}`;
    if (pk !== this.hoverPos) {
      this.hoverPos = pk;
      this.hoverEl.style.transform = `translate3d(${xr.toFixed(1)}px, ${yr.toFixed(1)}px, 0) translate(-50%, -130%)`;
    }
    if (key === this.hoverKey) return;
    this.hoverKey = key;
    this.hoverEl.innerHTML = '';
    const s = document.createElement('span');
    s.textContent = name;
    this.hoverEl.appendChild(s);
    if (stamped) {
      const i = document.createElement('span');
      i.className = 'globe-check';
      i.title = 'Stamped in your passport';
      i.innerHTML = CHECK;
      this.hoverEl.appendChild(i);
    }
  }

  /** Legacy single-country card; unused now that every country has a card. */
  setIndia(): void {
    // No-op: kept so older callers do not break.
  }

  private lastFrame = '';

  /** Labels in `items` stay visible; `pins` (every landmark anchor) are never covered. */
  layout(items: LabelItem[], vw: number, vh: number, pins: Array<{ x: number; y: number }> = []): void {
    // Idle frames project the same anchors: skip the DOM writes entirely.
    let frame = `${vw}x${vh}|${this.selected ?? ''}|`;
    for (const it of items) frame += `${it.key},${it.title},${it.sub},${it.pinX.toFixed(1)},${it.pinY.toFixed(1)};`;
    if (frame === this.lastFrame) return;
    this.lastFrame = frame;
    const seen = new Set<string>();
    const order = [...items].sort((a, b) =>
      (Math.hypot(a.pinX - vw / 2, a.pinY - vh / 2) - Math.hypot(b.pinX - vw / 2, b.pinY - vh / 2)));
    const placed: Array<{ x0: number; y0: number; x1: number; y1: number }> = [];
    const pinHit = (r: { x0: number; y0: number; x1: number; y1: number }): boolean => {
      for (const p of pins) {
        if (p.x > r.x0 - 9 && p.x < r.x1 + 9 && p.y > r.y0 - 9 && p.y < r.y1 + 9) return true;
      }
      return false;
    };
    for (const it of order) {
      seen.add(it.key);
      const b = it.key.startsWith('c:') ? this.countryEls.get(it.key.slice(2)) : this.placeEls.get(it.key.slice(2));
      if (!b) continue;
      const ck = `${it.title}|${it.sub}|${this.selected === it.key ? 1 : 0}`;
      if (this.keys.get(it.key) !== ck) {
        this.keys.set(it.key, ck);
        b.innerHTML = '';
        const t = document.createElement('span');
        t.className = 'globe-card-title';
        t.textContent = it.title;
        const c = document.createElement('span');
        c.className = 'globe-card-sub';
        c.textContent = it.sub;
        b.append(t, c);
        const go = document.createElement('span');
        go.className = 'globe-go';
        go.textContent = 'Go →';
        if (this.selected !== it.key) go.setAttribute('hidden', '');
        b.append(go);
        b.classList.toggle('selected', this.selected === it.key);
        this.sizes.delete(it.key);
      } else {
        const go = b.querySelector('.globe-go');
        if (go) {
          if (this.selected === it.key) go.removeAttribute('hidden');
          else go.setAttribute('hidden', '');
        }
        b.classList.toggle('selected', this.selected === it.key);
      }
      b.hidden = false;
      let size = this.sizes.get(it.key);
      if (!size) {
        // Same-frame measure before positioning: no paint happens between.
        b.style.transform = 'translate3d(-9999px,0,0)';
        b.style.visibility = 'hidden';
        size = { w: b.offsetWidth || 96, h: b.offsetHeight || 30 };
        b.style.visibility = '';
        this.sizes.set(it.key, size);
      }
      // The pill sits to the SIDE of the landmark, never over it or a label.
      let dx = 0, dy = 0, rect = { x0: 0, y0: 0, x1: 0, y1: 0 };
      for (const [sx, sy] of SHIFTS) {
        const cx = it.pinX + sx, cy = it.pinY + sy;
        const r = {
          x0: cx - size.w / 2, y0: cy - size.h / 2,
          x1: cx + size.w / 2, y1: cy + size.h / 2,
        };
        if (r.x0 < 4 || r.x1 > vw - 4 || r.y0 < 58 || r.y1 > vh - 4) continue;
        let clash = false;
        for (const q of placed) {
          if (r.x0 < q.x1 + 6 && r.x1 > q.x0 - 6 && r.y0 < q.y1 + 6 && r.y1 > q.y0 - 6) { clash = true; break; }
        }
        if (!clash && !pinHit(r)) { dx = sx; dy = sy; rect = r; break; }
      }
      if (rect.x1 === 0 && rect.y1 === 0) {
        // Tiny screen: clamp the default spot instead of hiding.
        const cx = Math.min(vw - size.w / 2 - 4, Math.max(size.w / 2 + 4, it.pinX + 72));
        const top = Math.min(vh - 4 - size.h / 2, Math.max(58 + size.h / 2, it.pinY - 8));
        dx = cx - it.pinX; dy = top - it.pinY;
        rect = { x0: cx - size.w / 2, y0: top - size.h / 2, x1: cx + size.w / 2, y1: top + size.h / 2 };
      }
      placed.push(rect);
      const cx = it.pinX + dx, cy = it.pinY + dy;
      b.style.transform = `translate3d(${cx.toFixed(1)}px, ${cy.toFixed(1)}px, 0) translate(-50%, -50%)`;
      const ln = this.leaderLines.get(it.key);
      if (ln) {
        ln.setAttribute('visibility', 'visible');
        ln.setAttribute('x1', it.pinX.toFixed(1)); ln.setAttribute('y1', it.pinY.toFixed(1));
        ln.setAttribute('x2', cx.toFixed(1)); ln.setAttribute('y2', cy.toFixed(1));
      }
    }
    for (const [id, b] of this.placeEls) {
      if (seen.has(`p:${id}`)) continue;
      if (this.keys.get(`p:${id}`) !== 'hidden') { this.keys.set(`p:${id}`, 'hidden'); b.innerHTML = ''; }
      b.hidden = true;
      this.leaderLines.get(`p:${id}`)?.setAttribute('visibility', 'hidden');
    }
    for (const [iso, b] of this.countryEls) {
      if (seen.has(`c:${iso}`)) continue;
      if (this.keys.get(`c:${iso}`) !== 'hidden') { this.keys.set(`c:${iso}`, 'hidden'); b.innerHTML = ''; }
      b.hidden = true;
      this.leaderLines.get(`c:${iso}`)?.setAttribute('visibility', 'hidden');
    }
  }

  flash(): void {
    this.fadeEl.classList.remove('go');
    void this.fadeEl.offsetWidth;
    this.fadeEl.classList.add('go');
  }

  dispose(): void {
    this.root.remove();
  }
}
