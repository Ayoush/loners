// France journey kit: lavender-to-chateau countryside land + one movie scene
// per film chapter (two for history) + the blue-white-red border post.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { CountryKit } from '../kit-types.ts';
import { G, mat4, vclay } from './fr-shared.ts';
import { welcome, languages, diversity, traditions } from './fr-scenes-a.ts';
import { food, historyCave, historyRiver, genius } from './fr-scenes-b.ts';
import { today, world, beliefs, hospitality, border } from './fr-scenes-c.ts';

interface Part { c: number; g: THREE.BufferGeometry; m: THREE.Matrix4 }

/** Fresh merged vertex-coloured mesh (geometry owned by the caller). */
function bake(parts: Part[]): THREE.Mesh {
  const list = parts.map((p) => {
    const gg = p.g.clone().applyMatrix4(p.m);
    const n = gg.attributes.position.count;
    const arr = new Float32Array(n * 3);
    const col = new THREE.Color(p.c);
    for (let i = 0; i < n; i++) { arr[i * 3] = col.r; arr[i * 3 + 1] = col.g; arr[i * 3 + 2] = col.b; }
    gg.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    const out = gg.index ? gg.toNonIndexed() : gg;
    if (out !== gg) gg.dispose();
    return out;
  });
  const geo = mergeGeometries(list, false)!;
  list.forEach((x) => x.dispose());
  const mesh = new THREE.Mesh(geo, vclay());
  mesh.castShadow = true; mesh.receiveShadow = true;
  return mesh;
}

// Dress a 200 m road stretch (road along X at z=0): lavender rows both
// sides, plane trees, sunflower patches, cypress sentinels far out.
function flora(
  root: THREE.Group, x0: number, x1: number, rng: () => number,
  heightAt: (x: number, z: number) => number,
): void {
  const lav: Part[] = [];
  for (let x = x0; x <= x1; x += 2.3) {
    for (const side of [1, -1]) {
      for (let r = 0; r < 5; r++) {
        const z = side * (7 + r * 3.4 + (rng() - 0.5));
        if (rng() < 0.12) continue;
        const purple = rng() < 0.4 ? 0x7a5fc0 : rng() < 0.6 ? 0x9a7fd4 : 0x6a4fb0;
        lav.push({ c: purple, g: G.cone(), m: mat4(x + (rng() - 0.5), heightAt(x, z) + 0.32, z, 0.34, 0.66, 0.34) });
      }
    }
  }
  const trees: Part[] = [];
  for (let x = x0 + 8; x <= x1; x += 26) {
    for (const side of [1, -1]) {
      if (rng() < 0.25) continue;
      const z = side * (11 + rng() * 4);
      const y = heightAt(x, z);
      const s = 0.8 + rng() * 0.5;
      trees.push({ c: 0x8a7a5e, g: G.cyl(), m: mat4(x, y + 1.5 * s, z, 0.32 * s, 3 * s, 0.32 * s) });
      trees.push({ c: 0x5a8a3f, g: G.sph(), m: mat4(x, y + (3.6 + rng() * 0.5) * s, z, 2.1 * s, 1.3 * s, 2.1 * s) });
      trees.push({ c: 0x6aa84f, g: G.sph(), m: mat4(x + 1.3 * s, y + 3 * s, z + 0.5, 1.2 * s, 0.8 * s, 1.2 * s) });
    }
  }
  const suns: Part[] = [];
  for (let p = 0; p < 4; p++) {
    const px = x0 + 25 + p * 45 + rng() * 15;
    const side = p % 2 ? 1 : -1;
    for (let i = 0; i < 22; i++) {
      const x = px + (rng() - 0.5) * 16;
      const z = side * (16 + rng() * 12);
      const y = heightAt(x, z);
      const s = 0.8 + rng() * 0.4;
      suns.push({ c: 0x3f7a3a, g: G.cyl(), m: mat4(x, y + 0.6 * s, z, 0.06 * s, 1.2 * s, 0.06 * s) });
      suns.push({ c: 0xe8a83a, g: G.cyl(), m: mat4(x, y + 1.25 * s, z, 0.3 * s, 0.1 * s, 0.3 * s) });
    }
  }
  const cyp: Part[] = [];
  for (let x = x0; x <= x1; x += 14) {
    for (const side of [1, -1]) {
      if (rng() < 0.35) continue;
      const z = side * (42 + rng() * 16);
      const y = heightAt(x, z);
      const s = 1 + rng() * 0.8;
      cyp.push({ c: 0x2f5b2e, g: G.cone(), m: mat4(x, y + 1.7 * s, z, 1.1 * s, 3.4 * s, 1.1 * s) });
    }
  }
  const grass: Part[] = [];
  for (let i = 0; i < 160; i++) {
    const x = x0 + rng() * (x1 - x0);
    const z = (4 + rng() * 40) * (rng() < 0.5 ? 1 : -1);
    grass.push({ c: rng() < 0.5 ? 0x5a8a3a : 0xa6d95a, g: G.low(), m: mat4(x, heightAt(x, z) + 0.12, z, 0.3, 0.22, 0.3) });
  }
  root.add(bake(lav), bake(trees), bake(suns), bake(cyp), bake(grass));
}

// Far silhouettes: Mont Blanc, chateau roofs, aqueduct arcade, cypress line.
function horizon(root: THREE.Group): void {
  const parts: Part[] = [
    { c: 0x7a8290, g: G.cone(), m: mat4(-120, 8, -160, 34, 42, 34) },
    { c: 0xeef2f5, g: G.cone(), m: mat4(-120, 26, -160, 17, 20, 17) },
    { c: 0xf2ede0, g: G.box(), m: mat4(60, 4, -150, 22, 8, 8) },
    { c: 0x5a6a7a, g: G.box(), m: mat4(60, 9.5, -150, 23, 3.5, 9) },
    { c: 0xd8c9a3, g: G.box(), m: mat4(-30, 5, -140, 40, 2, 3) },
    { c: 0xd8c9a3, g: G.box(), m: mat4(-44, 2, -140, 2.5, 4, 3) },
    { c: 0xd8c9a3, g: G.box(), m: mat4(-16, 2, -140, 2.5, 4, 3) },
  ];
  for (let i = 0; i < 12; i++) {
    parts.push({ c: 0x2f5b2e, g: G.cone(), m: mat4(-90 + i * 16, 3, -120 - (i % 3) * 8, 2, 6, 2) });
  }
  const m = bake(parts);
  m.castShadow = false; m.receiveShadow = false;
  root.add(m);
}

export const kit: CountryKit = {
  iso: 'FR',
  land: {
    sky: { top: '#4a90d9', horizon: '#ffe3b8', sun: '#fff2dc', hour: 'morning' },
    ground: ['#6f9a4e', '#c4b36a'],
    road: '#cbb98f',
    flora,
    horizon,
  },
  scenes: {
    welcome: [welcome],
    languages: [languages],
    diversity: [diversity],
    traditions: [traditions],
    food: [food],
    history: [historyCave, historyRiver],
    genius: [genius],
    today: [today],
    world: [world],
    beliefs: [beliefs],
    hospitality: [hospitality],
  },
  border,
};
