import * as THREE from 'three';
import { COUNTRIES, PLACES } from '../shared/world.ts';
import { latLonToVec3 } from './geo.ts';

// Focus-model math: which country is focused, how far to fly so all its
// places fit on screen, and how much to shrink focused landmarks so their
// screen boxes never overlap. Stateless helpers; the globe owns the state.

const D2R = Math.PI / 180;

export function faceYawPitch(lat: number, lon: number): { yaw: number; pitch: number } {
  const v = latLonToVec3(lat, lon, 1, new THREE.Vector3());
  let p = Math.atan2(v.y, v.z);
  if (p > Math.PI / 2) p -= Math.PI;
  else if (p < -Math.PI / 2) p += Math.PI;
  const z1 = v.y * Math.sin(p) + v.z * Math.cos(p);
  return { yaw: -Math.atan2(v.x, z1), pitch: p };
}

const _e = new THREE.Euler(0, 0, 0, 'YXZ');
const _local = new THREE.Vector3();
const _world = new THREE.Vector3();
const _n = new THREE.Vector3();
const _toCam = new THREE.Vector3();

interface Projected { x: number; y: number; facing: number; depth: number }

/** NDC projection of a lat/lon under a hypothetical pose (no scene needed). */
function project(
  lat: number, lon: number, r: number,
  yaw: number, pitch: number, dist: number, aspect: number, fovDeg: number,
): Projected {
  latLonToVec3(lat, lon, r, _local);
  _e.set(pitch, yaw, 0);
  _world.copy(_local).applyEuler(_e);
  const tanV = Math.tan(((fovDeg * D2R) / 2));
  const tanH = tanV * aspect;
  const depth = dist - _world.z;
  _n.copy(_world).normalize();
  _toCam.set(-_world.x, -_world.y, dist - _world.z).normalize();
  return {
    x: depth > 1e-6 ? _world.x / (depth * tanH) : 99,
    y: depth > 1e-6 ? _world.y / (depth * tanV) : 99,
    facing: _n.dot(_toCam),
    depth: Math.max(0.05, depth),
  };
}

/** Closest dist where every place fits with room for labels (~55% of height). */
function fitForAspect(iso: string, aspect: number, fovDeg: number, radiusAt: (la: number, lo: number) => number): number {
  const c = COUNTRIES.find((x) => x.iso === iso);
  const places = PLACES.filter((p) => p.iso === iso);
  if (!c || places.length === 0) return 1.9;
  const t = faceYawPitch(c.lat, c.lon);
  const tanV = Math.tan(fovDeg * D2R * 0.5);
  const fits = (d: number): boolean => {
    // A landmark (~0.05 world units of crown above its pin) subtends this
    // half-height in NDC; tiny countries must back off until crowns fit.
    const m = 0.07 * 0.5 / (tanV * Math.max(0.05, d - 1));
    for (const p of places) {
      const s = project(p.lat, p.lon, radiusAt(p.lat, p.lon), t.yaw, t.pitch, d, aspect, fovDeg);
      // Pins stay in the middle ~55% so pills + leaders fit around them.
      if (s.facing < 0.3 || Math.abs(s.x) > 0.55 || s.y < -0.38 || s.y > 0.38) return false;
      if (Math.abs(s.x) > 0.85 - m / aspect || s.y < -0.6 + m || s.y > 0.62 - m) return false;
    }
    return true;
  };
  let lo = 1.08, hi = 7;
  if (!fits(hi)) return hi;
  for (let i = 0; i < 14; i++) {
    const mid = (lo + hi) / 2;
    if (fits(mid)) hi = mid;
    else lo = mid;
  }
  return hi;
}

/**
 * Fly-to distance for a country: every location on screen with room for
 * labels, on this screen AND a 360x640 phone (the larger wins). Big
 * countries keep their containment distance; small ones come down to 1.08.
 */
export function fitDistForCountry(
  iso: string, aspectNow: number, fovDeg: number,
  radiusAt: (la: number, lo: number) => number,
): number {
  const dNow = fitForAspect(iso, Math.max(0.3, aspectNow), fovDeg, radiusAt);
  const dPhone = fitForAspect(iso, 360 / 640, fovDeg, radiusAt);
  return Math.min(7, Math.max(1.08, dNow, dPhone));
}

/** Open country whose centre is nearest the screen centre (null when far). */
export function nearestCountryIso(
  yaw: number, pitch: number, dist: number, w: number, h: number, fovDeg: number,
  radiusAt: (la: number, lo: number) => number,
): string | null {
  let best: string | null = null, bd = Infinity;
  for (const c of COUNTRIES) {
    const s = project(c.lat, c.lon, radiusAt(c.lat, c.lon), yaw, pitch, dist, Math.max(0.3, w / Math.max(1, h)), fovDeg);
    if (s.facing < 0.2 || Math.abs(s.x) > 1.2 || Math.abs(s.y) > 1.2) continue;
    const d = Math.hypot(s.x * w, s.y * h);
    if (d < bd) { bd = d; best = c.iso; }
  }
  return best;
}

/** Shrink so close landmark anchors keep non-overlapping boxes (min 34 px). */
export function spreadForAnchors(anchors: Array<{ x: number; y: number; px: number }>): number {
  let spread = 1;
  for (let iter = 0; iter < 10; iter++) {
    let clash = false;
    for (let i = 0; i < anchors.length && !clash; i++) {
      const a = anchors[i]!;
      for (let j = i + 1; j < anchors.length; j++) {
        const b = anchors[j]!;
        const need = ((a.px + b.px) / 2) * spread + 6;
        if (Math.abs(a.x - b.x) < need && Math.abs(a.y - b.y) < need) { clash = true; break; }
      }
    }
    if (!clash) break;
    // Never shrink below 34 px boxes.
    let minSpread = 0;
    for (const a of anchors) minSpread = Math.max(minSpread, 34 / Math.max(1, a.px));
    const next = spread * 0.9;
    if (next < minSpread) { spread = minSpread; break; }
    spread = next;
  }
  return spread;
}
