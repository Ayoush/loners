import type { Me, Stamp } from '../shared/protocol.ts';

// Pure stamp-set union. Kept separate so node can self-test it without a browser.
export function validStamps(v: unknown): Stamp[] {
  if (!Array.isArray(v)) return [];
  const out: Stamp[] = [];
  for (const s of v) {
    if (typeof s !== 'object' || s === null) continue;
    const r = s as Record<string, unknown>;
    if (typeof r['iso'] !== 'string' || !/^[A-Z]{2}$/.test(r['iso'] as string)) continue;
    if (typeof r['at'] !== 'number' || !Number.isFinite(r['at'])) continue;
    const stamp: Stamp = { iso: r['iso'] as string, at: r['at'] as number };
    if (typeof r['place'] === 'string' && /^[a-z0-9]{2,40}$/.test(r['place'])) stamp.place = r['place'];
    out.push(stamp);
  }
  return out;
}

function key(s: Stamp): string {
  return s.place ? `${s.iso} ${s.place}` : s.iso;
}

/** Union by country, or by country+place when the visit is known. Keeps the earliest `at`. Never drops an entry. */
export function unionStamps(a: Stamp[], b: Stamp[]): Stamp[] {
  const byKey = new Map<string, Stamp>();
  for (const s of [...a, ...b]) {
    const k = key(s);
    const prev = byKey.get(k);
    if (!prev || s.at < prev.at) byKey.set(k, { ...s });
  }
  return [...byKey.values()].sort((x, y) => x.at - y.at);
}

export function mergeMe(local: Stamp[], server: Me | null): Stamp[] {
  return unionStamps(local, server ? validStamps(server.stamps) : []);
}

/** Traveller name for the leaderboard: plain text, at most 20 chars. */
export function sanitizeName(v: unknown): string {
  if (typeof v !== 'string') return '';
  return v.replace(/[\0-\x1f\x7f]/g, '').trim().slice(0, 20).trimEnd();
}
