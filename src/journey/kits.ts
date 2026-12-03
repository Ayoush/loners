// Country-kit registry and the corridor adapter: the journey engine builds
// its road, sky and streamed flora from the kits, never from lands/*.ts.
import * as THREE from 'three';
import type { CountryKit } from './kit-types.ts';
import type { LandDef, SkyPalette } from './types.ts';
import { windingPoints } from './lands/plain.ts';
import { fbm3 } from '../noise.ts';
import { stones, tufts } from './props.ts';
import { kit as ae } from './kits/ae.ts';
import { kit as au } from './kits/au.ts';
import { kit as br } from './kits/br.ts';
import { kit as cn } from './kits/cn.ts';
import { kit as eg } from './kits/eg.ts';
import { kit as fr } from './kits/fr.ts';
import { kit as gb } from './kits/gb.ts';
import { kit as il } from './kits/il.ts';
import { kit as inn } from './kits/in.ts';
import { kit as ru } from './kits/ru.ts';
import { kit as us } from './kits/us.ts';

export const KITS: Record<string, CountryKit> = {
  AE: ae, AU: au, BR: br, CN: cn, EG: eg, FR: fr,
  GB: gb, IL: il, IN: inn, RU: ru, US: us,
};

export function kitFor(iso: string): CountryKit {
  return KITS[iso.toUpperCase()] ?? inn;
}

// Road shapes kept from the old lands (kits carry no path data).
const ROADS: Record<string, [number, number][]> = {
  AE: windingPoints(91, 1000, 9),
  AU: windingPoints(20261251, 1010, 9),
  BR: windingPoints(61, 1000, 9),
  CN: windingPoints(11, 1000, 9),
  EG: windingPoints(81, 1050, 9),
  FR: windingPoints(41, 1000, 9),
  GB: windingPoints(20261231, 1010, 9),
  IL: windingPoints(71, 1050, 9),
  IN: windingPoints(20261202, 1000, 9),
  RU: windingPoints(101, 1050, 9),
  US: windingPoints(20261221, 1020, 9),
};

// Sun placement per sky-dome hour (kits name colours, the engine places the sun).
const HOUR_SUN: Record<string, [number, number, number]> = {
  dawn: [0.8, 0.25, 0.2],
  morning: [0.72, 0.5, 0.35],
  noon: [0.2, 0.9, 0.25],
  golden: [0.72, 0.38, 0.35],
  dusk: [-0.6, 0.28, 0.4],
  overcast: [0.3, 0.7, 0.4],
  mist: [0.6, 0.4, 0.3],
};

function hex(h: string): [number, number, number] {
  // Plain sRGB parse (no ColorManagement conversion): the ribbon shader path
  // applies its own pow-2.2, like the old literal ground colours.
  const n = parseInt(h.replace('#', ''), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

/** Kit iso values are not reliably cased (one kit says 'us'): normalize. */
export function kitIso(kit: CountryKit): string {
  return kit.iso.toUpperCase();
}

// One sky-dome palette per country: no two neighbours share a sky, and the
// fog colour always leans into the horizon haze (never a separate peach band).
const PALETTE: Record<string, { p: SkyPalette; sunI: number; hemiI: number; envI: number; fog: [string, number, number] }> = {
  IN: { p: 'morning', sunI: 2.3, hemiI: 0.7, envI: 0.55, fog: ['#ecdfc0', 60, 260] },
  FR: { p: 'morning', sunI: 2.2, hemiI: 0.72, envI: 0.55, fog: ['#e8dcc4', 60, 260] },
  CN: { p: 'mist', sunI: 1.7, hemiI: 0.85, envI: 0.6, fog: ['#dfe0d2', 40, 200] },
  RU: { p: 'mist', sunI: 1.6, hemiI: 0.9, envI: 0.6, fog: ['#dcdccf', 40, 200] },
  BR: { p: 'noon', sunI: 2.3, hemiI: 0.65, envI: 0.45, fog: ['#d8e8ea', 70, 280] },
  AU: { p: 'noon', sunI: 2.3, hemiI: 0.65, envI: 0.45, fog: ['#ecd3ae', 70, 280] },
  AE: { p: 'noon', sunI: 2.4, hemiI: 0.62, envI: 0.45, fog: ['#f0dfbe', 70, 300] },
  US: { p: 'golden', sunI: 2.4, hemiI: 0.65, envI: 0.5, fog: ['#f0d0a4', 60, 260] },
  IL: { p: 'golden', sunI: 2.4, hemiI: 0.65, envI: 0.5, fog: ['#f2d8b0', 60, 260] },
  GB: { p: 'overcast', sunI: 1.6, hemiI: 0.9, envI: 0.65, fog: ['#d4d4cc', 50, 230] },
  EG: { p: 'golden', sunI: 2.2, hemiI: 0.72, envI: 0.5, fog: ['#eed0a8', 60, 260] },
};

/** A LandDef driven entirely by the country's kit. */
export function landFromKit(kit: CountryKit): LandDef {
  const iso = kitIso(kit);
  const [g0, g1] = kit.land.ground;
  const c0 = hex(g0), c1 = hex(g1);
  const pal = PALETTE[iso] ?? { p: 'morning' as SkyPalette, sunI: 2.3, hemiI: 0.7, fog: ['#f6ead2', 60, 260] as [string, number, number] };
  // The sun sits where the dome's own hour puts its glow: matching sun and
  // sky keeps one coherent light (the kit hour only names colours).
  const sunDir = HOUR_SUN[pal.p] ?? HOUR_SUN[kit.land.sky.hour] ?? HOUR_SUN.golden!;
  return {
    iso,
    points: ROADS[iso] ?? ROADS.IN!,
    sky: {
      top: kit.land.sky.top,
      horizon: kit.land.sky.horizon,
      sunDir,
      sunColor: kit.land.sky.sun,
      sunIntensity: pal.sunI,
      hemiIntensity: pal.hemiI,
      envIntensity: pal.envI,
      fog: pal.fog,
      hemiSky: kit.land.sky.top,
      hemiGround: g0,
      palette: pal.p,
    },
    groundColor(x, z, lat) {
      const a = Math.min(1, Math.abs(lat) / 50);
      const v = 0.5 + 0.5 * Math.sin(x * 0.11 + z * 0.07) * Math.sin(x * 0.031 - z * 0.053);
      const t = THREE.MathUtils.clamp(v * 0.7 + a * 0.3, 0, 1);
      // Tonal patches: broad soft mottling plus fine grain, so the clay
      // ground never reads as one flat colour (hero: painterly variation).
      const patch = fbm3(x * 0.03, 8.2, z * 0.03, 3);
      const grain = fbm3(x * 0.16, 1.7, z * 0.16, 2);
      const shade = 1.0 + patch * 0.26 + (grain - 0.5) * 0.1;
      const g: [number, number, number] = [
        (c0[0] + (c1[0] - c0[0]) * t) * shade,
        (c0[1] + (c1[1] - c0[1]) * t) * shade,
        (c0[2] + (c1[2] - c0[2]) * t) * shade,
      ];
      // Dry verge hugs the road so the wheel line reads at a glance.
      const verge = 1 - Math.min(1, (Math.abs(lat) - 1.7) / 3.5);
      return [
        g[0] + (0.52 - g[0]) * verge * 0.5,
        g[1] + (0.55 - g[1]) * verge * 0.5,
        g[2] + (0.26 - g[2]) * verge * 0.5,
      ];
    },
    relief: () => 0,
    road: kit.land.road,
    buildChunk(ctx) {
      // Kits dress a straight stretch (road along X at z=0), so each chunk
      // gets a yaw-aligned frame at its start; heightAt maps back to the
      // true corridor ground so plantings sit exactly on the ribbon.
      const len = Math.max(1, ctx.s1 - ctx.s0);
      const root = new THREE.Group();
      const p = new THREE.Vector3(), d = new THREE.Vector3();
      ctx.posAt(ctx.s0, p);
      ctx.dirAt(ctx.s0, d);
      root.position.set(p.x, 0, p.z);
      root.rotation.y = Math.atan2(d.x, d.z);
      root.updateMatrixWorld(true);
      const w = new THREE.Vector3();
      const heightAt = (x: number, z: number): number => {
        w.set(x, 0, z).applyMatrix4(root.matrixWorld);
        const pr = ctxPathProject(ctx, w.x, w.z, ctx.s0 + THREE.MathUtils.clamp(x, 0, len));
        return ctx.groundY(pr.s, pr.lat);
      };
      const rng = ctx.rand;
      // Past the road end lie the border grounds: keep them an open meadow
      // so the checkpoint and its fork read clean instead of a kit forest.
      if (ctx.s0 > ctx.total + 2) {
        const w = new THREE.Vector3();
        const tuftSpots: { x: number; y: number; z: number; s: number; ry: number }[] = [];
        const stoneSpots: { x: number; y: number; z: number; s: number; ry: number }[] = [];
        for (let lx = 0; lx <= len; lx += 7) {
          for (const lz of [(rng() < 0.5 ? -1 : 1) * (5 + rng() * 45), (rng() < 0.5 ? -1 : 1) * (8 + rng() * 40)]) {
            w.set(lx, 0, lz).applyMatrix4(root.matrixWorld);
            const rx = rng();
            (rx < 0.85 ? tuftSpots : stoneSpots).push({
              x: w.x, y: heightAt(lx, lz), z: w.z, s: 0.6 + rng() * 0.9, ry: rng() * Math.PI * 2,
            });
          }
        }
        tufts(ctx.scope, tuftSpots);
        stones(ctx.scope, stoneSpots);
        surveys.set(`${iso}:${ctx.chunk}`, []);
        return;
      }
      try {
        kit.land.flora(root, 0, len, rng, heightAt);
      } catch (err) {
        if (import.meta.env.DEV) console.warn('[journey] kit flora failed', kit.iso, err);
      }
      try {
        const discs: Obstacle[] = [];
        harvest(root, heightAt, discs);
        surveys.set(`${iso}:${ctx.chunk}`, discs);
      } catch { surveys.set(`${iso}:${ctx.chunk}`, []); }
      ctx.scope.add(root);
    },
  };
}

function ctxPathProject(
  ctx: { posAt(s: number, out: THREE.Vector3): THREE.Vector3; dirAt(s: number, out: THREE.Vector3): THREE.Vector3; total: number },
  x: number, z: number, hintS: number,
): { s: number; lat: number } {
  const a = new THREE.Vector3(), b = new THREE.Vector3();
  let best = THREE.MathUtils.clamp(hintS, 0, ctx.total), bd = Infinity;
  const lo = Math.max(0, hintS - 30), hi = Math.min(ctx.total, hintS + 30);
  for (let s = lo; s <= hi; s += 2) {
    ctx.posAt(s, a);
    const dx = x - a.x, dz = z - a.z;
    const dd = dx * dx + dz * dz;
    if (dd < bd) { bd = dd; best = s; }
  }
  ctx.posAt(best, a);
  ctx.dirAt(best, b);
  return { s: best, lat: (x - a.x) * -b.z + (z - a.z) * b.x };
}

export interface Obstacle { x: number; z: number; r: number; h: number }

const surveys = new Map<string, Obstacle[]>();

/** World-space obstacle discs harvested from a chunk's flora (tall things only). */
export function chunkObstacles(iso: string, k: number): Obstacle[] {
  return surveys.get(`${iso}:${k}`) ?? [];
}

const _m = new THREE.Matrix4();
const _s = new THREE.Vector3();
const _c = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _e = new THREE.Vector3();

function harvest(root: THREE.Group, heightAt: (x: number, z: number) => number, out: Obstacle[]): void {
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const geo = mesh.geometry as THREE.BufferGeometry;
    if (!geo || !geo.boundingSphere) {
      try { geo?.computeBoundingSphere(); } catch { return; }
      if (!geo?.boundingSphere) return;
    }
    const im = o as unknown as THREE.InstancedMesh;
    const push = (cx: number, cz: number, r: number, top: number): void => {
      if (r < 0.45) return;
      const h = top - heightAt(cx, cz);
      if (h < 1.0) return;
      out.push({ x: cx, z: cz, r, h });
    };
    if (im.isInstancedMesh) {
      for (let i = 0; i < im.count; i++) {
        im.getMatrixAt(i, _m);
        _m.decompose(_c, _q, _s);
        const sc = Math.max(_s.x, _s.y, _s.z);
        _e.copy(geo.boundingSphere!.center).applyMatrix4(_m).applyMatrix4(root.matrixWorld);
        push(_e.x, _e.z, geo.boundingSphere!.radius * sc, _e.y + geo.boundingSphere!.radius * sc);
      }
    } else {
      _e.copy(geo.boundingSphere!.center).applyMatrix4(mesh.matrixWorld);
      mesh.matrixWorld.decompose(_c, _q, _s);
      const sc = Math.max(_s.x, _s.y, _s.z);
      push(_e.x, _e.z, geo.boundingSphere!.radius * sc, _e.y + geo.boundingSphere!.radius * sc);
    }
  });
}

/** Far silhouettes: kits place shapes up to ~300 m around their root, so park
 *  the root well off the road (both sides tested, the farther wins) where
 *  the fog turns it into background instead of a neighbour. */
export function placeHorizon(
  scene: THREE.Scene, kit: CountryKit, total: number,
  posAt: (s: number, out: THREE.Vector3) => THREE.Vector3,
  heightAt: (x: number, z: number) => number,
): THREE.Group | null {
  const start = posAt(0, new THREE.Vector3());
  const end = posAt(total, new THREE.Vector3());
  const ax = end.x - start.x, az = end.z - start.z;
  const al = Math.hypot(ax, az) || 1;
  const px = -az / al, pz = ax / al;
  const mid = posAt(total / 2, new THREE.Vector3());
  const probe = new THREE.Vector3();
  const clearOf = (cx: number, cz: number): number => {
    let m = Infinity;
    for (let s = 0; s <= total; s += 20) {
      posAt(s, probe);
      m = Math.min(m, Math.hypot(probe.x - cx, probe.z - cz));
    }
    return m;
  };
  const a = clearOf(mid.x + px * 380, mid.z + pz * 380);
  const b = clearOf(mid.x - px * 380, mid.z - pz * 380);
  const sgn = a >= b ? 1 : -1;
  mid.set(mid.x + px * 380 * sgn, 0, mid.z + pz * 380 * sgn);
  mid.y = heightAt(mid.x, mid.z);
  return buildHorizon(scene, kit, mid);
}

export function buildHorizon(
  scene: THREE.Scene,
  kit: CountryKit,
  at: THREE.Vector3,
): THREE.Group | null {
  if (!kit.land.horizon) return null;
  const root = new THREE.Group();
  root.position.copy(at);
  scene.add(root);
  try {
    kit.land.horizon(root);
  } catch (err) {
    if (import.meta.env.DEV) console.warn('[journey] kit horizon failed', kit.iso, err);
  }
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) { m.castShadow = false; m.receiveShadow = false; }
  });
  return root;
}
