// US scenes B: traditions (Thanksgiving table, Fourth marching band), food
// (potluck lawn), history (golden spike, Moon-night stars).
import * as THREE from 'three';
import type { SceneBuilder } from '../kit-types.ts';
import { Kit, bunting, dishes, look, motes, shot, table } from './us-helpers.ts';
import { makeTurkey, turkeyPair } from './us-animals.ts';
import { drums, farmhouse, fireflies, firework, flagPole, pine, trestle, train, turkeyDish } from './us-props.ts';

// traditions-0: the whole street squeezes around one Thanksgiving table.
export const traditionsThanks: SceneBuilder = (ctx) => {
  const k = new Kit(ctx);
  const R = ctx.radius;
  const rng = ctx.rng;
  const DUR = 24;
  k.ground(R + 4, '#7a9a4a');
  farmhouse(k, -9, -7, 0.5, false);
  const t1 = table(k, 0, 0, 0, 7);
  turkeyDish(k, t1, 0, 0);
  dishes(k, t1, 7, rng);
  const pair = turkeyPair(k, -2.5, -3.5, 1.0);
  const tom = makeTurkey(k, 1.0);
  tom.group.position.set(2.5, ctx.heightAt(2.5, -3.5), -3.5);
  const family = [
    k.rig(-4, 2.2, Math.PI, look(0, rng)),
    k.rig(0, 2.2, Math.PI, look(1, rng)),
    k.rig(4, 2.2, Math.PI, look(2, rng)),
  ];
  const spark = motes(k, 40, '#ffcf5a', 0.1, 1.2, 2.0, 1.4);
  spark.pts.position.set(4, 1.2, 2.2);
  k.atStart(() => {
    ctx.say(family[1]!, 'Grateful for you', 5);
    ctx.sound('chat');
  });
  let thanks = false;
  k.onUpdate((t, dt) => {
    for (const f of family) {
      try { f.update(t, dt, 0); } catch { /* decorative */ }
    }
    pair.update(t, dt);
    tom.update(t, dt);
    if (t > 17 && !thanks) {
      thanks = true;
      for (const f of family) {
        try { f.playEmote('cheer'); } catch { /* decorative */ }
      }
      ctx.sound('win');
    }
  });
  return k.build(DUR, [
    shot(0, 8, [-12, 7, 13], [0, 1, 0], [-6, 2.6, 10], [0, 1.2, 0]),
    shot(8, 16, [7, 1.5, 5], [-2, 1.0, 0], [-7, 1.5, 5], [2, 1.0, 0]),
    shot(16, DUR, [0, 4.5, 11], [0, 1, 0], [0, 2.0, 9], [0, 1.1, 0]),
  ]);
};

// traditions-1: a Fourth of July band marches while the sky pops.
export const traditionsBand: SceneBuilder = (ctx) => {
  const k = new Kit(ctx);
  const R = ctx.radius;
  const rng = ctx.rng;
  const DUR = 24;
  k.ground(R + 4, '#4f7a3a');
  flagPole(k, -6, -5, 1.0);
  bunting(k, -8, 3, 8, 3, 3.2);
  drums(k, 0, -3.5);
  const pair = turkeyPair(k, 4.5, -3.5, 0.9);
  const tom = makeTurkey(k, 0.9);
  tom.group.position.set(-4.5, ctx.heightAt(-4.5, -3.5), -3.5);
  const band = [
    k.rig(0, 0, 0, look(0, rng), true),
    k.rig(0, 0, 0, look(1, rng), true),
    k.rig(0, 0, 0, look(2, rng), true),
  ];
  k.atStart(() => {
    ctx.say(band[0]!, ctx.phrase.local, 4);
    for (const b of band) {
      try { b.playEmote('dance'); } catch { /* decorative */ }
    }
    ctx.sound('count');
  });
  let lit = false;
  k.onUpdate((t, dt) => {
    const a0 = t * 0.45;
    band.forEach((b, i) => {
      const a = a0 + (i / band.length) * Math.PI * 2;
      const x = Math.cos(a) * 3.2, z = Math.sin(a) * 2.4 - 0.5;
      b.root.position.set(x, ctx.heightAt(x, z) + Math.abs(Math.sin(t * 5 + i)) * 0.1, z);
      b.root.rotation.y = Math.atan2(-Math.sin(a) * 3.2, Math.cos(a) * 2.4);
      try { b.update(t, dt, 1.2); } catch { /* decorative */ }
    });
    pair.update(t, dt);
    tom.update(t, dt);
    if (t > 14 && !lit) {
      lit = true;
      firework(k, -7, 9, -10, '#ff5a5a', 0);
      firework(k, 7, 10, -10, '#5a9aff', 1.5);
      ctx.sound('win');
    }
  });
  return k.build(DUR, [
    shot(0, 8, [0, 9, 14], [0, 1, -1], [8, 3, 10], [0, 1.2, -1]),
    shot(8, 16, [-6, 1.6, 5], [0, 1.2, -1], [6, 1.6, 5], [0, 1.2, -1]),
    shot(16, DUR, [0, 2.0, 10], [0, 5, -8], [0, 2.6, 12], [0, 3, -8]),
  ]);
};

// food-0: the whole lawn brings a dish to the potluck table.
export const foodPotluck: SceneBuilder = (ctx) => {
  const k = new Kit(ctx);
  const R = ctx.radius;
  const rng = ctx.rng;
  const DUR = 24;
  k.ground(R + 4, '#6fa04e');
  pine(k, 10, -7, 1.1);
  const t1 = table(k, 0, -1, 0.1, 7);
  dishes(k, t1, 7, rng);
  const pair = turkeyPair(k, 4.5, -3, 1.0);
  const cooks = [k.rig(-3, 1.6, Math.PI, look(0, rng)), k.rig(3, 1.6, Math.PI, look(1, rng))];
  const bringers = [
    k.rig(-11, 4, 1.2, look(2, rng), true),
    k.rig(11, 5, -1.2, look(3, rng), true),
  ];
  const spots: Array<[number, number]> = [[-1.5, 2.6], [1.5, 2.6]];
  let served = false;
  k.atStart(() => {
    ctx.say(cooks[0]!, ctx.phrase.local, 5);
    ctx.sound('chat');
  });
  k.onUpdate((t, dt) => {
    for (const c of cooks) {
      try { c.update(t, dt, 0); } catch { /* decorative */ }
    }
    bringers.forEach((b, i) => {
      const s = spots[i]!;
      if (k.walk(b, t, dt, s[0], s[1])) {
        b.root.rotation.y = Math.sin(t * 0.5 + i) * 0.5 + Math.PI;
        try { b.update(t, dt, 0); } catch { /* decorative */ }
      }
    });
    pair.update(t, dt);
    if (t > 20 && !served) {
      served = true;
      for (const b of bringers) {
        try { b.playEmote('cheer'); } catch { /* decorative */ }
      }
      ctx.sound('win');
    }
  });
  return k.build(DUR, [
    shot(0, 8, [-12, 6, 12], [0, 1, -1], [-5, 2.4, 9], [0, 1.2, -1]),
    shot(8, 16, [8, 1.6, 6], [-4, 1.0, -1], [-8, 1.6, 6], [4, 1.0, -1]),
    shot(16, DUR, [0, 2.6, 12], [0, 1.0, -1], [0, 2.0, 9], [0, 1.0, -1]),
  ]);
};

// history-0: the golden spike joins the continent by rail.
export const historySpike: SceneBuilder = (ctx) => {
  const k = new Kit(ctx);
  const R = ctx.radius;
  const rng = ctx.rng;
  const DUR = 26;
  k.ground(R + 4, '#c4844a');
  trestle(k, 0, -5, 0, 18);
  const puff = motes(k, 60, '#e8e0d0', 0.35, 2, 4, 1.2);
  const pair = turkeyPair(k, -8, 3, 1.0);
  const crew = [
    k.rig(-2.5, 3.5, Math.PI, look(0, rng)),
    k.rig(0, 4, Math.PI, look(1, rng)),
    k.rig(2.5, 3.5, Math.PI, look(2, rng)),
    k.rig(0, 6.5, Math.PI, look(3, rng)),
  ];
  const rail = train(k, 18);
  rail.position.set(-16, ctx.heightAt(-16, -5) + 2.2, -5);
  k.atStart(() => {
    ctx.say(crew[3]!, ctx.phrase.local, 4);
    ctx.sound('count');
  });
  let spiked = false;
  k.onUpdate((t, dt) => {
    const x = -16 + Math.min(1, t / 18) * 16;
    rail.position.set(x, ctx.heightAt(x, -5) + 2.2, -5);
    puff.pts.position.set(x - 5.5, 5.0, -5);
    for (const c of crew) {
      try { c.update(t, dt, 0); } catch { /* decorative */ }
    }
    pair.update(t, dt);
    if (t > 19 && !spiked) {
      spiked = true;
      for (const c of crew) {
        try { c.playEmote('cheer'); } catch { /* decorative */ }
      }
      ctx.sound('stamp');
    }
  });
  return k.build(DUR, [
    shot(0, 9, [-14, 8, 12], [0, 2, -5], [-6, 3, 10], [0, 2, -5]),
    shot(9, 18, [-4, 1.4, 3], [4, 2.4, -5], [6, 1.4, 3], [-2, 2.4, -5]),
    shot(18, DUR, [0, 2.2, 10], [0, 2, -3], [0, 4, 13], [0, 2, -5]),
  ]);
};

// history-1: stars come out over the plains, all the way to the Moon.
export const historyStars: SceneBuilder = (ctx) => {
  const k = new Kit(ctx);
  const R = ctx.radius;
  const rng = ctx.rng;
  const DUR = 24;
  k.ground(R + 4, '#3d4a6a');
  const stars = motes(k, 220, '#f4f0e0', 0.16, 50, 22, 0);
  stars.pts.position.set(0, 2, -6);
  const moon = new THREE.Mesh(
    k.geo(new THREE.CircleGeometry(1.6, 24)),
    new THREE.MeshBasicMaterial({ color: '#f4efe0', fog: false }),
  );
  moon.position.set(7, 12, -20);
  moon.lookAt(0, 2, 12);
  k.add(moon);
  pine(k, 10, -5, 1.2);
  fireflies(k, 30, 18);
  const pair = turkeyPair(k, -5, 4, 0.9);
  const tom = makeTurkey(k, 0.9);
  tom.group.position.set(5, ctx.heightAt(5, 4), 4);
  const gazers = [
    k.rig(-2, 1.5, 2.8, look(0, rng)),
    k.rig(0, 2, 3.1, look(1, rng)),
    k.rig(2, 1.5, 3.4, look(2, rng)),
  ];
  k.atStart(() => {
    ctx.say(gazers[1]!, ctx.phrase.local, 4);
    ctx.sound('chat');
  });
  k.onUpdate((t, dt) => {
    for (const g of gazers) {
      try { g.update(t, dt, 0); } catch { /* decorative */ }
    }
    const mat = stars.pts.material as THREE.PointsMaterial;
    mat.opacity = Math.min(1, 0.25 + t / 10);
    moon.position.y = 12 - Math.min(1, t / DUR) * 2;
    pair.update(t, dt);
    tom.update(t, dt);
  });
  return k.build(DUR, [
    shot(0, 8, [-10, 5, 12], [0, 2.5, 1], [-4, 2.4, 9], [0, 2, 0]),
    shot(8, 16, [0, 2.4, 11], [0, 2.2, -10], [0, 2.2, 10], [0.5, 2.5, -10]),
    shot(16, DUR, [-3, 2.0, 8], [0, 2, 2], [3, 2.4, 10], [2, 5, -10], 45),
  ]);
};
