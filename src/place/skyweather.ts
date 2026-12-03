// Weather kinds, WMO mapping, DEV time overrides and the /api/sky fetch.
import type { Place } from '../shared/world.ts';

export type WeatherKind =
  | 'clear' | 'partly' | 'overcast' | 'fog' | 'drizzle' | 'rain' | 'snow' | 'storm';

export interface SkyReport {
  code: number; temp: number; wind: number; cloud: number; isDay: boolean; at: number;
}

/** WMO weather-code to a scene kind plus a short HUD label. */
export function kindOf(code: number): { kind: WeatherKind; label: string } {
  if (code === 0) return { kind: 'clear', label: 'Clear' };
  if (code === 1 || code === 2) return { kind: 'partly', label: 'Partly cloudy' };
  if (code === 3) return { kind: 'overcast', label: 'Overcast' };
  if (code === 45 || code === 48) return { kind: 'fog', label: 'Fog' };
  if (code >= 51 && code <= 57) return { kind: 'drizzle', label: 'Drizzle' };
  if (code === 61 || code === 80) return { kind: 'rain', label: 'Light rain' };
  if (code === 63 || code === 81 || code === 66 || code === 67)
    return { kind: 'rain', label: 'Rain' };
  if (code === 65 || code === 82) return { kind: 'rain', label: 'Heavy rain' };
  if (code === 71 || code === 85) return { kind: 'snow', label: 'Light snow' };
  if (code === 73 || code === 75 || code === 77 || code === 86)
    return { kind: 'snow', label: 'Snow' };
  if (code === 95) return { kind: 'storm', label: 'Thunderstorm' };
  return { kind: 'storm', label: 'Storm' };
}

/** DEV override label for ?weather=. Mirrors kindOf without a code. */
export function labelOf(kind: WeatherKind): string {
  switch (kind) {
    case 'clear': return 'Clear';
    case 'partly': return 'Partly cloudy';
    case 'overcast': return 'Overcast';
    case 'fog': return 'Fog';
    case 'drizzle': return 'Drizzle';
    case 'rain': return 'Rain';
    case 'snow': return 'Snow';
    case 'storm': return 'Thunderstorm';
  }
}

/** Parse ?time=22:30 (or 10:30pm) as a wall time. Null when absent or bad. */
export function parseWall(q: string | null): { h: number; m: number } | null {
  if (!q) return null;
  const m = q.trim().toLowerCase().match(/^(\d{1,2}):(\d{2})\s*([ap])\.?m\.?$/)
    ?? q.trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return null;
  let h = Number(m[1]);
  if (m[3] === 'p' && h < 12) h += 12;
  if (m[3] === 'a' && h === 12) h = 0;
  if (h > 23 || Number(m[2]) > 59) return null;
  return { h, m: Number(m[2]) };
}

/** Instant whose wall clock in tz reads h:mm today. One pass is exact
 *  unless a DST change lands inside the same day, then two. */
export function wallInstant(tz: string, h: number, mm: number): Date {
  const now = new Date();
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone: tz, hour12: false, year: 'numeric', month: '2-digit', day: '2-digit',
  });
  const parts = Object.fromEntries(
    fmt.formatToParts(now).map((p) => [p.type, p.value]),
  ) as Record<string, string>;
  const target = Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day), h, mm);
  let guess = target;
  for (let i = 0; i < 2; i++) {
    const wall = new Date(guess).toLocaleString('en-US', { timeZone: tz, hour12: false });
    const m = wall.match(/(\d+)\/(\d+)\/(\d+)[, ]+(\d+):(\d+)/);
    if (!m) break;
    // Read the wall digits back as UTC: the gap to the fixed target is the error.
    const wallAsUTC = Date.UTC(Number(m[3]), Number(m[1]) - 1, Number(m[2]), Number(m[4]) % 24, Number(m[5]));
    const err = wallAsUTC - target;
    if (Math.abs(err) < 50000) break;
    guess -= err;
  }
  return new Date(guess);
}

/** One Open-Meteo report via our cached route. Null on any failure. */
export async function fetchSky(place: Place): Promise<SkyReport | null> {
  try {
    const res = await fetch(`/api/sky?place=${place.id}`);
    if (!res.ok) return null;
    const j = (await res.json()) as SkyReport | null;
    if (!j || !Number.isFinite(j.code)) return null;
    return j;
  } catch {
    return null; // failure means a clear scene, never an error page
  }
}
