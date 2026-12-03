// Sun position (NOAA solar equations) and local-time formatting.
// No enums, namespaces or parameter properties: plain functions only.
const RAD = Math.PI / 180;
const DEG = 180 / Math.PI;
const DAY_MS = 86400000;

const norm360 = (d: number): number => ((d % 360) + 360) % 360;

/** Shared solar intermediates for one instant. */
function solar(date: Date): { dec: number; eqTime: number; utcMin: number } {
  const jd = date.getTime() / DAY_MS + 2440587.5;
  const t = (jd - 2451545.0) / 36525;
  const l0 = norm360(280.46646 + 36000.76983 * t + 0.0003032 * t * t);
  const m = norm360(357.52911 + 35999.05029 * t - 0.0001537 * t * t);
  const e = 0.016708634 - 0.000042037 * t - 0.0000001267 * t * t;
  const mR = m * RAD;
  const c = (1.914602 - 0.004817 * t - 0.000014 * t * t) * Math.sin(mR)
    + (0.019993 - 0.000101 * t) * Math.sin(2 * mR)
    + 0.000289 * Math.sin(3 * mR);
  const trueLong = l0 + c;
  const omega = 125.04 - 1934.136 * t;
  const lambda = (trueLong - 0.00569 - 0.00478 * Math.sin(omega * RAD)) * RAD;
  const eps0 = 23 + 26 / 60 + 21.448 / 3600
    - (46.815 * t + 0.00059 * t * t - 0.001813 * t * t * t) / 3600;
  const eps = (eps0 + 0.00256 * Math.cos(omega * RAD)) * RAD;
  const dec = Math.asin(Math.sin(eps) * Math.sin(lambda)) * DEG;
  const l0R = l0 * RAD;
  const y = Math.tan(eps / 2) * Math.tan(eps / 2);
  const eqTime = 4 * DEG * (
    y * Math.sin(2 * l0R)
    - 2 * e * Math.sin(mR)
    + 4 * e * y * Math.sin(mR) * Math.cos(2 * l0R)
    - 0.5 * y * y * Math.sin(4 * l0R)
    - 1.25 * e * e * Math.sin(2 * mR)
  );
  const utcMin = date.getUTCHours() * 60 + date.getUTCMinutes() + date.getUTCSeconds() / 60;
  return { dec, eqTime, utcMin };
}

export interface SunPos { elevation: number; azimuth: number } // degrees; azimuth clockwise from north

/** Solar position for a lat/lon at an instant. Elevation -0.833 at rise/set. */
export function sunAt(lat: number, lon: number, date: Date): SunPos {
  const { dec, eqTime, utcMin } = solar(date);
  const tst = utcMin + eqTime + 4 * lon; // true solar time, minutes
  const ha = (tst / 4 - 180) * RAD;
  const latR = lat * RAD;
  const decR = dec * RAD;
  const elevation = Math.asin(
    Math.sin(latR) * Math.sin(decR) + Math.cos(latR) * Math.cos(decR) * Math.cos(ha),
  ) * DEG;
  const az = norm360(
    Math.atan2(Math.sin(ha), Math.cos(ha) * Math.sin(latR) - Math.tan(decR) * Math.cos(latR)) * DEG + 180,
  );
  return { elevation, azimuth: az };
}

/** Where the sun is directly overhead right now (drives the globe day side). */
export function subsolar(date: Date): { lat: number; lon: number } {
  const { dec, eqTime, utcMin } = solar(date);
  const lon = ((720 - utcMin - eqTime) / 4 + 540) % 360 - 180;
  return { lat: dec, lon };
}

/** "9:41 pm" in a place's own timezone. Falls back to UTC for bad zones. */
export function localTime(timeZone: string, date: Date): string {
  try {
    return new Intl.DateTimeFormat('en-US', {
      hour: 'numeric', minute: '2-digit', hour12: true, timeZone,
    }).format(date).toLowerCase().replace(/\s+/g, ' ');
  } catch {
    return new Intl.DateTimeFormat('en-US', {
      hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'UTC',
    }).format(date).toLowerCase().replace(/\s+/g, ' ');
  }
}
