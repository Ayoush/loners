// Shared staging helpers for the Brazil kit: camera shots, ground discs,
// villager placement and a dispose collector. Thin glue over the contract.
import * as THREE from 'three';
import type { SceneCtx, Shot, StagedScene } from '../kit-types.ts';
import type { CharacterRig } from '../../contract.ts';
import type { Look } from '../../shared/protocol.ts';
import { clayMat, grove, pond } from './br-flora.ts';
import { discGeo, shadeDisc } from '../props.ts';

/** A camera move between two frames; t is seconds since scene start. */
export function shot(
  from: number, to: number,
  p0: THREE.Vector3, p1: THREE.Vector3,
  l0: THREE.Vector3, l1: THREE.Vector3, fov?: number,
): Shot {
  const P0 = p0.clone(), P1 = p1.clone(), L0 = l0.clone(), L1 = l1.clone();
  return {
    from, to,
    cam: (t: number) => {
      const raw = THREE.MathUtils.clamp((t - from) / Math.max(0.001, to - from), 0, 1);
      const k = raw * raw * (3 - 2 * raw);
      return { pos: P0.clone().lerp(P1, k), look: L0.clone().lerp(L1, k), fov };
    },
  };
}

export const V3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** Owns every per-scene disposable; shared caches are never added here. */
export class Bin {
  geos: THREE.BufferGeometry[] = [];
  mats: THREE.Material[] = [];
  rigs: CharacterRig[] = [];
  extra: Array<{ dispose(): void }> = [];
  track<T extends THREE.BufferGeometry | THREE.Material>(o: T): T {
    if ((o as THREE.BufferGeometry).isBufferGeometry) this.geos.push(o as unknown as THREE.BufferGeometry);
    else this.mats.push(o as unknown as THREE.Material);
    return o;
  }
  empty(): void {
    for (const r of this.rigs) { try { r.dispose(); } catch { /* decorative */ } }
    for (const x of this.extra) { try { x.dispose(); } catch { /* decorative */ } }
    for (const g of this.geos) g.dispose();
    for (const m of this.mats) m.dispose();
  }
}

/** Sand/grass clearing the scene plays on. 1 draw call. */
export function discGround(bin: Bin, root: THREE.Group, r: number, color: string): THREE.Mesh {
  const g = bin.track(discGeo(r + 14));
  g.rotateX(-Math.PI / 2);
  shadeDisc(g);
  const m = bin.track(new THREE.MeshStandardMaterial({ color, roughness: 0.95, vertexColors: true }));
  const mesh = new THREE.Mesh(g, m);
  mesh.position.y = -0.02;
  mesh.receiveShadow = true;
  root.add(mesh);
  return mesh;
}

/** Palm ring around the clearing; registers instance buffers for disposal. */
export function dress(
  bin: Bin, root: THREE.Group, rng: () => number,
  h: (x: number, z: number) => number, r: number, n = 14,
): void {
  for (const im of grove(root, rng, h, r, n)) bin.extra.push(im);
}

/** Still water; registers its geometry for disposal (material is shared). */
export function water(
  bin: Bin, root: THREE.Group, x: number, y: number, z: number, r: number, color?: string,
): THREE.Mesh {
  const m = pond(root, x, y, z, r, color);
  bin.track(m.geometry);
  return m;
}

export interface VillagerSpec { look: Look; x: number; z: number; yaw?: number; emote?: 'dance' | 'wave' | 'cheer' | 'sit' }

/** Place villagers facing the road (+Z); returns rigs for the update loop. */
export function villagers(ctx: SceneCtx, bin: Bin, specs: VillagerSpec[]): CharacterRig[] {
  return specs.map((s) => {
    const rig = ctx.makeCharacter(s.look);
    rig.root.position.set(s.x, ctx.heightAt(s.x, s.z), s.z);
    rig.root.rotation.y = s.yaw ?? 0;
    ctx.root.add(rig.root);
    bin.rigs.push(rig);
    if (s.emote) {
      try { rig.playEmote(s.emote); } catch { /* decorative */ }
    }
    return rig;
  });
}

/** Cheerful Brazilian looks in rotation; every villager differs. */
const COATS = ['#009b3a', '#ffdf00', '#e8642e', '#d86a8a', '#5a8ac4', '#fbf4e4', '#c8443a', '#7cbf5a'];
const HATS = ['#ffdf00', '#009b3a', '#fbf4e4', '#e8642e'];
const BASES: Look['base'][] = ['fisher', 'kid', 'grandma', 'sailor'];
export function lookFor(i: number, rng: () => number, base?: Look['base']): Look {
  return {
    base: base ?? BASES[Math.floor(rng() * BASES.length)]!,
    coat: COATS[(i * 3 + Math.floor(rng() * 2)) % COATS.length]!,
    hat: rng() < 0.75 ? HATS[Math.floor(rng() * HATS.length)]! : 'none',
    skin: ['#f3e6cf', '#d9a878', '#8a5a3a'][Math.floor(rng() * 3)]!,
  };
}

/** Step every rig's idle/walk animation. */
export function stepRigs(rigs: CharacterRig[], t: number, dt: number, speed = 0): void {
  for (const r of rigs) {
    try { r.update(t, dt, speed); } catch { /* decorative */ }
  }
}

export type { SceneCtx, Shot, StagedScene };
export { clayMat };
