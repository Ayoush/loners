import * as THREE from 'three';
import { LANDMARKS, type LandmarkId } from '../landmark-types.ts';
import { landmarkMaterial } from './material.ts';
import { Batch, finish, devCheck } from './parts.ts';
import { taj, hawamahal, goldentemple, rootbridge, templeofheaven, borobudur } from './south.ts';
import { liberty, minar, zuma, cristo, sixtydome, kizhi, lalibela } from './rest.ts';
import { asiaBuilders, ASIA_NAMES } from './asia.ts';
import { islandsBuilders, ISLANDS_NAMES } from './islands.ts';
import { farBuilders, FAR_NAMES } from './far.ts';
import { europeBuilders, EUROPE_NAMES } from './europe.ts';
import { pacificBuilders, PACIFIC_NAMES } from './pacific.ts';
import { mideastBuilders, MIDEAST_NAMES } from './mideast.ts';

export const LANDMARK_NAMES: Record<string, string> = {
  taj: 'Taj Mahal',
  hawamahal: 'Hawa Mahal',
  goldentemple: 'Golden Temple',
  rootbridge: 'Living Root Bridge',
  templeofheaven: 'Temple of Heaven',
  liberty: 'Statue of Liberty',
  borobudur: 'Borobudur',
  minar: 'Minar-e-Pakistan',
  zuma: 'Zuma Rock',
  cristo: 'Christ the Redeemer',
  sixtydome: 'Sixty Dome Mosque',
  kizhi: 'Kizhi Pogost',
  lalibela: 'Lalibela',
  ...ASIA_NAMES,
  ...ISLANDS_NAMES,
  ...FAR_NAMES,
  ...EUROPE_NAMES,
  ...PACIFIC_NAMES,
  ...MIDEAST_NAMES,
};

const builders: Record<string, (b: Batch) => void> = {
  taj, hawamahal, goldentemple, rootbridge, templeofheaven,
  liberty, borobudur, minar, zuma, cristo, sixtydome, kizhi, lalibela,
  ...asiaBuilders,
  ...islandsBuilders,
  ...farBuilders,
  ...europeBuilders,
  ...pacificBuilders,
  ...mideastBuilders,
};

// One merged geometry per landmark, built once and shared by every instance.
const cache = new Map<LandmarkId, THREE.BufferGeometry>();

export function geometryOf(id: LandmarkId): THREE.BufferGeometry {
  let geo = cache.get(id);
  if (!geo) {
    const b = new Batch();
    builders[id](b);
    geo = finish(b);
    if (import.meta.env.DEV) devCheck(id, b, geo);
    cache.set(id, geo);
  }
  return geo;
}

/** Unit height (base y=0, top y=1), one draw call, vertex-coloured clay. */
export function makeLandmark(id: LandmarkId): THREE.Group {
  const mesh = new THREE.Mesh(geometryOf(id), landmarkMaterial());
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  const g = new THREE.Group();
  g.add(mesh);
  return g;
}

/** Frees the group; the cached geometry and shared material stay alive. */
export function disposeLandmark(g: THREE.Group): void {
  g.clear();
}

export { LANDMARKS };
