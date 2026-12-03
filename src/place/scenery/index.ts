// Entry point: builds the habitat of a place.
import * as THREE from 'three';
import type { Scenery } from '../../contract.ts';
import type { PlaceId } from '../../shared/world.ts';
import { placeById } from '../../shared/world.ts';
import { Kit } from './common.ts';
import { KitScope } from './kit/scope.ts';
import { dress, RECIPES } from './kit/dress.ts';
import { buildThar } from './thar.ts';
import { buildPunjab } from './punjab.ts';
import { buildMeghalaya } from './meghalaya.ts';
import { makeGuilin } from './guilin.ts';
import { makeRedrock } from './redrock.ts';
import { makeRio } from './rio.ts';
import { makeKarelia } from './karelia.ts';
import { THEMED } from './themed/index.ts';

const ABROAD = { guilin: makeGuilin, redrock: makeRedrock, rio: makeRio, karelia: makeKarelia };

const SEED: Partial<Record<PlaceId, number>> = {
  thar: 101, punjab: 202, meghalaya: 303, guilin: 404, redrock: 505, rio: 909, karelia: 1111,
};

// Round 4 world: the 18 new places use their own scene id, but their themed
// scenes land later. Until then they stand in on the plain 'keys' habitat.
const FALLBACK: Partial<Record<PlaceId, true>> = {
  london: true, stonehenge: true, lakedistrict: true,
  paris: true, provence: true, montsaintmichel: true,
  sydney: true, uluru: true, whitsundays: true,
  masada: true, telaviv: true, galilee: true,
  giza: true, luxor: true, abusimbel: true,
  dubai: true, abudhabi: true, liwa: true,
};

export function makeScenery(id: PlaceId, scene: THREE.Scene, renderer: THREE.WebGLRenderer): Scenery {
  if (id in THEMED) return THEMED[id]!(scene, renderer);
  if (id in FALLBACK) return THEMED['keys']!(scene, renderer);
  let inner: Scenery;
  if (id in ABROAD) {
    inner = ABROAD[id as keyof typeof ABROAD](scene, renderer);
  } else {
    const kit = new Kit(scene, renderer);
    const heightAt =
      id === 'thar' ? buildThar(kit) : id === 'punjab' ? buildPunjab(kit) : buildMeghalaya(kit);
    inner = {
      heightAt,
      blockers: kit.blockers,
      stories: kit.stories,
      update(t: number, dt: number, focus: THREE.Vector3): void {
        kit.tick(t, dt, focus);
      },
      dispose(): void {
        kit.dispose();
        scene.fog = null;
      },
    };
  }
  // Cap visible story markers at the place's own story count.
  const want = placeById(id)?.stories.length ?? 3;
  if (inner.stories.length > want) inner.stories.length = want;

  // Mid-ring dressing: clustered clay trees, bushes, flowers, rocks and props.
  const dscope = new KitScope(scene, SEED[id]!);
  dscope.renderer = renderer;
  const rec = RECIPES[id]!;
  const dh = dress(dscope, {
    seed: SEED[id]!,
    heightAt: inner.heightAt,
    blockers: inner.blockers,
    stories: inner.stories,
    palette: rec.palette,
    recipe: rec.recipe,
  });
  if (import.meta.env.DEV) console.info(`[dress:${id}]`, JSON.stringify(dh.stats));
  const baseUpdate = inner.update.bind(inner);
  const baseDispose = inner.dispose.bind(inner);
  let logged = false;
  return {
    heightAt: inner.heightAt,
    blockers: inner.blockers,
    stories: inner.stories,
    update(t: number, dt: number, focus: THREE.Vector3): void {
      baseUpdate(t, dt, focus);
      dscope.update(t, dt, focus);
      if (!logged) {
        logged = true;
        const info = renderer.info.render;
        console.info(`[scenery:${id}]`, `drawCalls=${info.calls} triangles=${info.triangles} points=${info.points} lines=${info.lines}`);
      }
    },
    dispose(): void {
      baseDispose();
      dscope.dispose();
      scene.fog = null;
    },
  };
}
