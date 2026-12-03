import * as THREE from 'three';

// Shared lat/lon math, image sampling and country-shape helpers for the globe.

export const RELIEF = 0.05;
/** Surface radius at a normalised elevation h (0 ocean .. 1 highest). */
export function reliefRadius(h: number): number {
  return 1 + Math.pow(Math.max(0, Math.min(1, h)), 1.25) * RELIEF;
}

const D2R = Math.PI / 180;
export function latLonToVec3(lat: number, lon: number, r: number, out = new THREE.Vector3()): THREE.Vector3 {
  const la = lat * D2R, lo = lon * D2R;
  out.set(Math.cos(la) * Math.cos(lo), Math.sin(la), -Math.cos(la) * Math.sin(lo));
  return out.multiplyScalar(r);
}
/** Inverse of latLonToVec3. Expects a vector from the globe centre. */
export function vec3ToLatLon(v: THREE.Vector3): { lat: number; lon: number } {
  const r = v.length() || 1;
  const lat = Math.asin(Math.max(-1, Math.min(1, v.y / r))) / D2R;
  const lon = Math.atan2(-v.z, v.x) / D2R;
  return { lat, lon };
}
export function equirectUV(lat: number, lon: number): { u: number; v: number } {
  return { u: (lon + 180) / 360, v: (90 - lat) / 180 };
}

export interface SampledImage { w: number; h: number; data: Uint8ClampedArray }

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('image failed: ' + src));
    img.src = src;
  });
}
export function sampleImage(img: HTMLImageElement | ImageData): SampledImage {
  if (img instanceof ImageData) return { w: img.width, h: img.height, data: img.data };
  const c = document.createElement('canvas');
  c.width = img.naturalWidth || img.width; c.height = img.naturalHeight || img.height;
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(img, 0, 0);
  const d = ctx.getImageData(0, 0, c.width, c.height);
  return { w: c.width, h: c.height, data: d.data };
}
/** Bilinear sample of the red channel (height / water masks are greyscale). */
export function sampleRed(s: SampledImage, u: number, v: number): number {
  const x = Math.max(0, Math.min(0.999999, u)) * (s.w - 1);
  const y = Math.max(0, Math.min(0.999999, v)) * (s.h - 1);
  const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
  const i = (xx: number, yy: number) => (yy * s.w + xx) * 4;
  const a = s.data[i(x0, y0)]!, b = s.data[i(x0 + 1, y0)]!;
  const c = s.data[i(x0, y0 + 1)]!, d = s.data[i(x0 + 1, y0 + 1)]!;
  return ((a + (b - a) * fx) * (1 - fy) + (c + (d - c) * fx) * fy) / 255;
}
export function sampleRGB(s: SampledImage, u: number, v: number): [number, number, number] {
  const x = Math.max(0, Math.min(s.w - 1, Math.round(u * (s.w - 1))));
  const y = Math.max(0, Math.min(s.h - 1, Math.round(v * (s.h - 1))));
  const j = (y * s.w + x) * 4;
  return [s.data[j]! / 255, s.data[j + 1]! / 255, s.data[j + 2]! / 255];
}

// ---- countries ----
export interface CountryGeo {
  iso: string; name: string; un: boolean; label: [number, number];
  polys: number[][][][]; // [polygon][ring][point][lon,lat], outer ring first
}
export interface CountryIndex extends CountryGeo {
  minLon: number; maxLon: number; minLat: number; maxLat: number;
  wraps: boolean; tiny: boolean; ringsU: number[][][]; meanLon: number;
}
export function indexCountries(countries: CountryGeo[]): CountryIndex[] {
  return countries.map((c) => {
    let minLon = 180, maxLon = -180, minLat = 90, maxLat = -90;
    for (const poly of c.polys)
      for (const ring of poly)
        for (const p of ring) {
          if (p[0]! < minLon) minLon = p[0]!;
          if (p[0]! > maxLon) maxLon = p[0]!;
          if (p[1]! < minLat) minLat = p[1]!;
          if (p[1]! > maxLat) maxLat = p[1]!;
        }
    // Unwrap rings so consecutive points never jump > 180 (antimeridian safe).
    const ringsU: number[][][] = [];
    for (const poly of c.polys) for (const ring of poly) {
      const out: number[][] = []; let off = 0, prev = ring[0]![0]!;
      for (const p of ring) {
        let lo = p[0]! + off;
        while (lo - prev > 180) { lo -= 360; off -= 360; }
        while (lo - prev < -180) { lo += 360; off += 360; }
        out.push([lo, p[1]!]); prev = lo;
      }
      ringsU.push(out);
    }
    let meanLon = 0, n = 0;
    for (const r of ringsU) for (const p of r) { meanLon += p[0]!; n++; }
    meanLon /= Math.max(1, n);
    const tiny = c.un && (maxLon - minLon) < 1.5 && (maxLat - minLat) < 1.5;
    return { ...c, minLon, maxLon, minLat, maxLat, wraps: maxLon - minLon > 180, tiny, ringsU, meanLon };
  });
}
function ringContains(ring: number[][], lon: number, lat: number): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i]![0]!, yi = ring[i]![1]!, xj = ring[j]![0]!, yj = ring[j]![1]!;
    if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
/** Within r deg of a tiny state's label (brief's tappability rule uses 0.8). */
export function nearLabel(c: CountryIndex, lat: number, lon: number, r = 0.8): boolean {
  if (!c.tiny) return false;
  const dLon = Math.abs(lon - c.label[0]);
  return Math.hypot(Math.min(dLon, 360 - dLon), Math.abs(lat - c.label[1])) < r;
}
/** True when lat/lon is inside the country. Outer ring first, later rings are holes. */
export function countryContains(c: CountryIndex, lat: number, lon: number): boolean {
  if (lat < c.minLat || lat > c.maxLat) return false;
  if (c.wraps) {
    // Shift the test longitude near the unwrapped ring longitudes.
    let l = lon;
    while (l < c.meanLon - 180) l += 360;
    while (l > c.meanLon + 180) l -= 360;
    let inside = false;
    for (const ring of c.ringsU) {
      // Re-centre per ring so the test point sits inside this ring's span.
      let m = 0; for (const p of ring) m += p[0]!;
      m /= ring.length;
      let ll = l;
      while (ll < m - 180) ll += 360;
      while (ll > m + 180) ll -= 360;
      if (ringContains(ring, ll, lat)) inside = !inside;
    }
    if (inside) return true;
  } else {
    if (lon < c.minLon || lon > c.maxLon) { /* may still match via tiny rule below */ }
    else {
      let inside = false;
      for (const ring of c.ringsU) if (ringContains(ring, lon, lat)) inside = !inside;
      if (inside) return true;
    }
  }
  if (nearLabel(c, lat, lon)) return true;
  return false;
}
