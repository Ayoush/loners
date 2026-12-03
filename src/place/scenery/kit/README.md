# Nature kit

Deterministic (seeded) builders. Every builder takes a `KitScope`,
which owns disposal and per-frame updates.

```ts
import { KitScope, tree, grass, ground, backdrop, sky, water, lights, softShadows }
  from './kit/index.ts';
const scope = new KitScope(scene, 123);
scope.renderer = renderer; // enables the PMREM env map in lights()
const t = tree(scope, 'peepal', [{ x: 30, z: -8, s: 1.2 }]);
grass(scope, { count: 9000, area: (x, z) => 1, heightAt, colors: [['#4a7a35', '#8fce62']] });
ground(scope, { heightAt, groundColor: (x, z) => [0.55, 0.42, 0.25] });
backdrop(scope, { kind: 'hills', colors: ['#7a8a5a', '#8a99a0', '#b0b8c0'] });
sky(scope, { top: '#3f6db4', horizon: '#f2c184', sunDir: new THREE.Vector3(-0.5, 0.35, 0.25) });
water(scope, { kind: 'poly', points: [[28, 4], [34, 4], [34, 10], [28, 10]] });
lights(scope, { sunDir: new THREE.Vector3(-0.5, 0.35, 0.25), fog: ['#f2c184', 70, 310] });
const blobs = softShadows(scope); blobs.add(30, -8, heightAt(30, -8), 2.5);
// per frame: scope.update(t, dt, focus); on exit: scope.dispose();
```

`tree(scope, species, placements[])`: 9 species (peepal, banyan,
khejri, eucalyptus, figRubber, betelPalm, treeFern, bamboo, mango),
2 seeded variants each, leaf quads face out from the canopy centre
with AO shade and sun translucency. `stats.maxGap` < 0.4 by
construction. `bush/flowers/rocks({moss})/reeds`, `plaster/
sandstone/brick/thatch/wood/mud`, `bevelBox/archWall/jharokha/
dome/pillar`. Budget: < 150 draw calls, < 400k triangles per scene.
