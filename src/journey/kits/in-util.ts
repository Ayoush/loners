// Shared helpers for the India kit: cached clay materials, camera shots,
// villager troupes. Materials are module-cached and never disposed; scenes
// dispose only their own geometries.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { SceneCtx, Shot, StagedScene } from '../kit-types.ts';
import type { CharacterRig } from '../../contract.ts';
import type { Look } from '../../shared/protocol.ts';

const matCache = new Map<string, THREE.MeshStandardMaterial>();

/** Matte clay material, cached by colour so repeated parts share programs. */
export function clay(color: string, emissive?: string, eInt = 1): THREE.MeshStandardMaterial {
  const key = `${color}|${emissive ?? ''}|${eInt}`;
  let m = matCache.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({
      color, roughness: 0.85, metalness: 0,
      ...(emissive ? { emissive: new THREE.Color(emissive), emissiveIntensity: eInt } : {}),
    });
    matCache.set(key, m);
  }
  return m;
}

/** Mesh helper: geometry + cached material, positioned, shadowed. */
export function part(
  geo: THREE.BufferGeometry, color: string, x = 0, y = 0, z = 0,
): THREE.Mesh {
  const m = new THREE.Mesh(geo, clay(color));
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
}

/** A camera shot that eases from one framing to another. */
export function shot(
  from: number, to: number,
  p0: [number, number, number], l0: [number, number, number],
  p1: [number, number, number] = p0, l1: [number, number, number] = l0,
  fov = 55,
): Shot {
  const P0 = new THREE.Vector3(...p0), P1 = new THREE.Vector3(...p1);
  const L0 = new THREE.Vector3(...l0), L1 = new THREE.Vector3(...l1);
  return {
    from, to,
    cam(t: number) {
      const k = THREE.MathUtils.clamp((t - from) / Math.max(0.001, to - from), 0, 1);
      const e = k * k * (3 - 2 * k);
      return {
        pos: new THREE.Vector3().lerpVectors(P0, P1, e),
        look: new THREE.Vector3().lerpVectors(L0, L1, e),
        fov,
      };
    },
  };
}

/** Varied toy looks, no country clothing, playful non-skin colours. */
const COATS = ['#c9442f', '#2f6fb2', '#3d7a57', '#e8a13a', '#8a4fb5', '#c22f4a', '#2fa39a', '#d9663b'];
const HATS = ['#0b3d91', '#f2a33a', '#3d7a57', '#c8443a', '#23395d', '#7a4fb5'];
const SKINS = ['#f3e6cf', '#e8b4a0', '#a8d0e6', '#c5e8a8', '#f0c8d8'];
const BASES = ['kid', 'fisher', 'grandma', 'sailor'] as const;

export function lookFor(i: number): Look {
  return {
    base: BASES[i % BASES.length],
    coat: COATS[i % COATS.length],
    hat: HATS[(i * 3 + 1) % HATS.length],
    skin: SKINS[(i * 2 + 1) % SKINS.length],
  };
}

/** Ring of villagers facing the centre; roots are added to ctx.root. */
export function troupe(ctx: SceneCtx, n: number, r: number, y0 = 0): CharacterRig[] {
  const rigs: CharacterRig[] = [];
  for (let i = 0; i < n; i++) {
    const rig = ctx.makeCharacter(lookFor(i + (n * 7) % 5));
    const a = (i / n) * Math.PI * 2 + 0.3;
    const x = Math.cos(a) * r, z = Math.sin(a) * r * 0.8;
    rig.root.position.set(x, y0 + ctx.heightAt(x, z), z);
    rig.root.rotation.y = Math.atan2(-x, -z);
    ctx.root.add(rig.root);
    rigs.push(rig);
  }
  return rigs;
}

/** One villager says the greeting; the engine shows the bubble. */
export function greets(ctx: SceneCtx, rig: CharacterRig): void {
  try {
    ctx.say(rig, `${ctx.phrase.local} (${ctx.phrase.latin})`, 6);
  } catch { /* decorative */ }
}

/** Wrap built actors into a StagedScene; disposes own geometries on teardown. */
export function staged(
  ctx: SceneCtx, duration: number, shots: Shot[],
  start: () => void, update: (t: number, dt: number) => void,
): StagedScene {
  return {
    duration, shots, start, update,
    dispose() {
      ctx.root.traverse((o: THREE.Object3D) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) {
          const g = m.geometry as THREE.BufferGeometry | THREE.BufferGeometry[];
          if (Array.isArray(g)) g.forEach((x) => x.dispose());
          else g.dispose();
        }
      });
      ctx.root.clear();
    },
  };
}

/**
 * Merge a list of static same-space meshes by colour into one mesh per
 * colour. Only for opaque, untextured, non-emissive clay parts: anything
 * animated, transparent, textured or glowing must NOT go in the list.
 * Call with meshes positioned in the target group's local space.
 */
export function bakeInto(g: THREE.Group, meshes: THREE.Mesh[]): void {
  const byColor = new Map<string, THREE.BufferGeometry[]>();
  for (const m of meshes) {
    m.updateMatrix();
    const mat = m.material as THREE.MeshStandardMaterial;
    const key = `#${mat.color.getHexString()}`;
    let list = byColor.get(key);
    if (!list) { list = []; byColor.set(key, list); }
    list.push(m.geometry.clone().applyMatrix4(m.matrix));
    m.geometry.dispose();
  }
  for (const [key, geos] of byColor) {
    const merged = mergeGeometries(geos, false);
    geos.forEach((x) => x.dispose());
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, clay(key));
    mesh.castShadow = true;
    g.add(mesh);
  }
}

/** Deterministic per-scene rng mixed from the context seed. */
export function srand(ctx: SceneCtx, salt: number): () => number {
  let a = (Math.floor(ctx.rng() * 1e9) + salt * 2654435761) >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
