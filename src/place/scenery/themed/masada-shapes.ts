// Shared hero-building helpers for the Middle East + Russia place scenes.
// A hero is built in a local frame whose +z faces the arena; every shape
// sinks a little into the ground so nothing sits on a slab or plinth.
import * as THREE from 'three';
import type { BuildCtx } from '../kit/theme.ts';
import * as P from './pieces.ts';

export interface Fr { x: number; z: number; y: number; face: number; c: number; s: number }

export function frame(x: number, z: number, y: number, face: number): Fr {
  return { x, z, y, face, c: Math.cos(face), s: Math.sin(face) };
}
const wx = (f: Fr, lx: number, lz: number): number => f.x + lx * f.c + lz * f.s;
const wz = (f: Fr, lx: number, lz: number): number => f.z - lx * f.s + lz * f.c;

/** Box with its base at local height y. */
export function blk(ctx: BuildCtx, f: Fr, lx: number, lz: number, y: number, w: number, h: number, d: number, hex: string): void {
  P.B(ctx, w, h, d, hex, wx(f, lx, lz), f.y + y + h / 2, wz(f, lx, lz), f.face);
}

/** Truncated four-sided pyramid (w x d at the base, top scaled by k). */
export function tp(ctx: BuildCtx, f: Fr, lx: number, lz: number, y: number, w: number, d: number, h: number, k: number, hex: string): void {
  const g = new THREE.CylinderGeometry(k, 1, h, 4, 1);
  g.rotateY(Math.PI / 4);
  g.scale(w / 2, 1, d / 2);
  g.rotateY(f.face);
  P.put(ctx, g, hex, wx(f, lx, lz), f.y + y + h / 2, wz(f, lx, lz));
}

/** Round tower/drum with its base at local height y. */
export function cyl(ctx: BuildCtx, f: Fr, lx: number, lz: number, y: number, rt: number, rb: number, h: number, hex: string, seg = 12): void {
  P.CY(ctx, rt, rb, h, hex, wx(f, lx, lz), f.y + y + h / 2, wz(f, lx, lz), seg);
}

export function ball(ctx: BuildCtx, f: Fr, lx: number, lz: number, y: number, r: number, hex: string, sx = 1, sy = 1, sz = 1): void {
  P.SP(ctx, r, hex, wx(f, lx, lz), f.y + y, wz(f, lx, lz), sx, sy, sz);
}

export function cone(ctx: BuildCtx, f: Fr, lx: number, lz: number, y: number, r: number, h: number, hex: string, seg = 10): void {
  P.CO(ctx, r, h, hex, wx(f, lx, lz), f.y + y + h / 2, wz(f, lx, lz), seg);
}

/** Onion dome: bulb + spire + gold ball, base at local height y. */
export function onion(ctx: BuildCtx, f: Fr, lx: number, lz: number, y: number, r: number, hex: string, gold = '#e8b53c'): void {
  ball(ctx, f, lx, lz, y + r * 0.95, r, hex, 1, 1.25, 1);
  cone(ctx, f, lx, lz, y + r * 1.7, r * 0.42, r * 1.1, hex, 10);
  ball(ctx, f, lx, lz, y + r * 2.85, r * 0.14, gold);
}

/** Rubble/boulder ring that melts a hard base into the terrain. */
export function talus(ctx: BuildCtx, x: number, y: number, z: number, rx: number, rz: number, hex: string, n = 14, size = 1.6): void {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + ctx.rnd() * 0.4, k = 0.9 + ctx.rnd() * 0.25;
    P.SP(ctx, size * (0.6 + ctx.rnd() * 0.7), hex, x + Math.cos(a) * rx * k, y + 0.2, z + Math.sin(a) * rz * k, 1.3, 0.65, 1.2);
  }
}

export const wxz = (f: Fr, lx: number, lz: number): [number, number] => [wx(f, lx, lz), wz(f, lx, lz)];
