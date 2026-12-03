import type { Identity } from '../contract.ts';
import type { Look, Me, Stamp } from '../shared/protocol.ts';
import { BASES, DEFAULT_LOOK } from '../shared/protocol.ts';
import { mergeMe, sanitizeName, unionStamps, validStamps } from './merge.ts';

const K_NAME = 'loners.name';
const K_LOOK = 'loners.look';
const K_STAMPS = 'loners.stamps';
const K_ME = 'loners.me';

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function readName(): string {
  const v = read<unknown>(K_NAME, '');
  return typeof v === 'string' && v.length > 0 ? v.slice(0, 20) : '';
}

// Stored looks from older versions (shape/body/band/topper) fail validation
// here and migrate to the default: nothing old can render the new cast.
function readLook(): Look {
  const v = read<unknown>(K_LOOK, null);
  if (typeof v !== 'object' || v === null) return { ...DEFAULT_LOOK };
  const r = v as Record<string, unknown>;
  const hex = (x: unknown, fb: string): string =>
    typeof x === 'string' && /^#[0-9a-fA-F]{6}$/.test(x) ? x : fb;
  const hat = typeof r['hat'] === 'string' ? r['hat'] : '';
  return {
    base: BASES.includes(r['base'] as Look['base']) ? (r['base'] as Look['base']) : DEFAULT_LOOK.base,
    coat: hex(r['coat'], DEFAULT_LOOK.coat),
    hat: hat === 'none' ? 'none' : hex(r['hat'], DEFAULT_LOOK.hat),
    skin: hex(r['skin'], DEFAULT_LOOK.skin),
  };
}

function readMe(): Me | null {
  const v = read<unknown>(K_ME, null);
  if (typeof v !== 'object' || v === null) return null;
  const r = v as Record<string, unknown>;
  if (typeof r['email'] !== 'string' || !(r['email'] as string).includes('@')) return null;
  const me: Me = { email: r['email'] as string, stamps: validStamps(r['stamps']) };
  if (typeof r['name'] === 'string') me.name = sanitizeName(r['name']);
  me.public = r['public'] !== false; // leaderboard opt-out is explicit
  return me;
}

async function api<T>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(path, {
    method: body === undefined ? 'GET' : 'POST',
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) throw new Error(typeof data['error'] === 'string' ? data['error'] as string : 'Something went wrong. Try again.');
  return data as T;
}

class Store implements Identity {
  private listeners = new Set<() => void>();
  private saved: Stamp[];
  private account: Me | null;

  constructor() {
    this.saved = validStamps(read<unknown>(K_STAMPS, []));
    this.account = readMe();
  }

  get name(): string { return readName(); }
  get look(): Look { return readLook(); }
  get hasCharacter(): boolean { return this.name.length > 0; }

  stamps(): Stamp[] { return this.saved.map((s) => ({ ...s })); }
  me(): Me | null {
    if (!this.account) return null;
    const m: Me = { email: this.account.email, stamps: this.saved.map((s) => ({ ...s })) };
    if (this.account.name) m.name = this.account.name;
    m.public = this.account.public !== false;
    return m;
  }

  saveCharacter(name: string, look: Look): void {
    try {
      localStorage.setItem(K_NAME, JSON.stringify(name.slice(0, 20)));
      localStorage.setItem(K_LOOK, JSON.stringify(look));
    } catch { /* storage full or private mode: keep going in memory */ }
    this.emit();
  }

  // Extra optional place keeps this assignable to the contract's addStamp(iso).
  addStamp(iso: string, place?: string): boolean {
    const first = !this.saved.some((s) => s.iso === iso);
    const visit: Stamp = { iso, at: Date.now() };
    if (typeof place === 'string' && /^[a-z0-9]{2,40}$/.test(place)) visit.place = place;
    this.saved = unionStamps(this.saved, [visit]);
    try { localStorage.setItem(K_STAMPS, JSON.stringify(this.saved)); } catch { /* keep going */ }
    if (this.account) {
      const body: Record<string, unknown> = { iso };
      if (visit.place) body['place'] = visit.place;
      const name = sanitizeName(this.name);
      if (name) body['name'] = name;
      api<Me>('/api/stamp', body).then(
        (m) => { this.applyMe(m); },
        () => { /* offline: stamp already saved locally, syncs on refresh */ },
      );
    }
    this.emit();
    return first;
  }

  async refresh(): Promise<void> {
    let m: Me;
    try {
      m = await api<Me>('/api/me');
    } catch {
      return; // Offline: never lose local stamps.
    }
    // Push local-only visits first so the server learns them, then union.
    const serverKeys = new Set(m.stamps.map((s) => (s.place ? `${s.iso} ${s.place}` : s.iso)));
    const name = sanitizeName(this.name);
    for (const s of this.saved) {
      const k = s.place ? `${s.iso} ${s.place}` : s.iso;
      if (!serverKeys.has(k)) {
        const body: Record<string, unknown> = { iso: s.iso };
        if (s.place) body['place'] = s.place;
        if (name) body['name'] = name;
        try { m = await api<Me>('/api/stamp', body); } catch { break; }
      }
    }
    this.applyMe(m);
  }

  async requestCode(email: string): Promise<void> {
    await api<{ ok: boolean }>('/api/otp', { email });
  }

  async verify(email: string, code: string): Promise<void> {
    const body: Record<string, unknown> = { email, code, stamps: this.saved };
    const name = sanitizeName(this.name);
    if (name) body['name'] = name;
    const m = await api<Me>('/api/verify', body);
    const serverKeys = new Set(m.stamps.map((s) => (s.place ? `${s.iso} ${s.place}` : s.iso)));
    for (const s of this.saved) {
      const k = s.place ? `${s.iso} ${s.place}` : s.iso;
      if (!serverKeys.has(k)) {
        const retry: Record<string, unknown> = { iso: s.iso };
        if (s.place) retry['place'] = s.place;
        if (name) retry['name'] = name;
        try { await api<Me>('/api/stamp', retry); } catch { break; }
      }
    }
    try {
      const fresh = await api<Me>('/api/me');
      this.applyMe(fresh);
    } catch {
      this.applyMe(m);
    }
  }

  async logout(): Promise<void> {
    try { await fetch('/api/logout', { method: 'POST' }); } catch { /* already out */ }
    this.account = null;
    try { localStorage.removeItem(K_ME); } catch { /* ignore */ }
    this.emit();
  }

  async deleteAccount(): Promise<void> {
    const res = await fetch('/api/me', { method: 'DELETE' });
    if (!res.ok) {
      const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      throw new Error(typeof data['error'] === 'string' ? data['error'] as string : 'Could not delete the account.');
    }
    this.account = null;
    try { localStorage.removeItem(K_ME); } catch { /* ignore */ }
    this.emit();
  }

  onChange(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => { this.listeners.delete(fn); };
  }

  private applyMe(m: Me): void {
    this.saved = mergeMe(this.saved, m);
    const next: Me = { email: m.email, stamps: [...this.saved] };
    // The server is the source of truth for name/visibility; keep the old ones when it stays silent.
    const name = sanitizeName(m.name ?? this.account?.name ?? '');
    if (name) next.name = name;
    next.public = (m.public ?? this.account?.public ?? true) !== false;
    this.account = next;
    try {
      localStorage.setItem(K_STAMPS, JSON.stringify(this.saved));
      localStorage.setItem(K_ME, JSON.stringify(this.account));
    } catch { /* keep going in memory */ }
    this.emit();
  }

  private emit(): void {
    for (const fn of [...this.listeners]) {
      try { fn(); } catch { /* one bad listener must not break the rest */ }
    }
  }
}

export const identity: Identity = new Store();
