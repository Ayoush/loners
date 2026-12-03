// US scenes C: genius (Kitty Hawk, garage rocket), today (eclipse crowd,
// Friday football), world (volunteers loading the plane), beliefs (food
// drive), hospitality (the porch light is on).
import * as THREE from 'three';
import type { SceneBuilder } from '../kit-types.ts';
import { Kit, bunting, clay, look, motes, shot, table, dishes } from './us-helpers.ts';
import { gullTrio, makeTurkey, turkeyPair } from './us-animals.ts';
import {
  cargoPlane, crates, eclipse, farmhouse, fireflies, firework, flyer,
  football, goalposts, pine, porch, rocket,
} from './us-props.ts';

// genius-0: twelve seconds over the dunes at Kitty Hawk.
export const geniusFlyer: SceneBuilder = (ctx) => {
  const k = new Kit(ctx);
  const R = ctx.radius;
  const rng = ctx.rng;
  const DUR = 20;
  k.ground(R + 4, '#d8bd8a');
  const dune = new THREE.Mesh(k.geo(new THREE.SphereGeometry(9, 16, 10)), clay('#c8a878'));
  dune.scale.set(1.4, 0.28, 1);
  dune.position.set(-6, -0.4, -8);
  dune.receiveShadow = true;
  k.add(dune);
  const sea = new THREE.Mesh(k.geo(new THREE.CircleGeometry(9, 24)), clay('#5a9ab8'));
  sea.geometry.rotateX(-Math.PI / 2);
  sea.position.set(8, 0.04, -12);
  sea.receiveShadow = true;
  k.add(sea);
  const gulls = gullTrio(k, 4, 8, -8, 4);
  const { group: plane, props } = flyer(k);
  const crowd = [
    k.rig(-3, 6, Math.PI * 0.9, look(0, rng)),
    k.rig(0, 6.5, Math.PI, look(1, rng)),
    k.rig(3, 6, Math.PI * 1.1, look(2, rng)),
  ];
  k.atStart(() => {
    ctx.say(crowd[1]!, ctx.phrase.local, 4);
    ctx.sound('whoosh');
  });
  let cheered = false;
  k.onUpdate((t, dt) => {
    const f = Math.min(1, Math.max(0, (t - 2) / 16));
    const x = -12 + f * 24;
    plane.position.set(x, 3.2 + Math.sin(Math.min(1, f) * Math.PI) * 1.6, -4);
    plane.rotation.y = Math.PI / 2;
    plane.rotation.z = 0.08;
    props.rotation.z = t * 30;
    for (const c of crowd) {
      try { c.update(t, dt, 0); } catch { /* decorative */ }
    }
    gulls.update(t, dt);
    if (f >= 1 && !cheered) {
      cheered = true;
      for (const c of crowd) {
        try { c.playEmote('cheer'); } catch { /* decorative */ }
      }
      ctx.sound('win');
    }
  });
  return k.build(DUR, [
    shot(0, 7, [-12, 6, 12], [0, 2, -4], [-6, 3, 9], [-4, 2.6, -4]),
    shot(7, 14, [-10, 3.0, 9], [0, 3.2, -4], [10, 3.0, 9], [0, 3.2, -4]),
    shot(14, DUR, [6, 1.8, 8], [10, 3, -4], [2, 2.2, 10], [0, 1.4, 4]),
  ]);
};

// genius-1: the future gets built in a garage, then rises past the pines.
export const geniusRocket: SceneBuilder = (ctx) => {
  const k = new Kit(ctx);
  const R = ctx.radius;
  const rng = ctx.rng;
  const DUR = 22;
  k.ground(R + 4, '#5a7a44');
  for (let i = 0; i < 4; i++) pine(k, -11 + i * 6, -7 - (i % 2) * 2, 1.2);
  farmhouse(k, -9, 5, 0.7, false);
  const { group: rk, flame } = rocket(k, 2, -3, 1.0);
  const smoke = motes(k, 70, '#e8e0d0', 0.28, 3, 5, 1.0);
  const pair = turkeyPair(k, 7, 4.5, 0.9);
  const tom = makeTurkey(k, 0.9);
  tom.group.position.set(-5.5, ctx.heightAt(-5.5, 5), 5);
  const kids = [
    k.rig(-2, 4, Math.PI, look(0, rng)),
    k.rig(0.5, 4.5, Math.PI, look(1, rng)),
    k.rig(3, 4, Math.PI, look(2, rng)),
  ];
  k.atStart(() => {
    ctx.say(kids[1]!, ctx.phrase.local, 4);
    ctx.sound('count');
  });
  let flew = false;
  k.onUpdate((t, dt) => {
    const f = Math.max(0, Math.min(1, (t - 8) / 13));
    rk.position.y = ctx.heightAt(2, -3) + f * f * 13;
    rk.position.x = 2 + f * 5;
    flame.scale.set(1 + f * 0.5, 0.4 + f * 1.2, 1 + f * 0.5);
    smoke.pts.position.set(rk.position.x, rk.position.y - 1, -3);
    for (const c of kids) {
      try { c.update(t, dt, 0); } catch { /* decorative */ }
    }
    pair.update(t, dt);
    tom.update(t, dt);
    if (f >= 1 && !flew) {
      flew = true;
      for (const c of kids) {
        try { c.playEmote('cheer'); } catch { /* decorative */ }
      }
      ctx.sound('win');
    }
  });
  return k.build(DUR, [
    shot(0, 8, [-10, 5, 12], [2, 1.5, -3], [-4, 2.2, 9], [2, 1.5, -3]),
    shot(8, 16, [-5, 1.6, 4], [2, 4, -3], [7, 1.6, 5], [4, 6, -3]),
    shot(16, DUR, [0, 2.0, 10], [2, 2.5, -3], [-2, 3.0, 12], [7, 11, -3]),
  ]);
};

// today-0: fifteen states share the dark while the corona blooms.
export const todayEclipse: SceneBuilder = (ctx) => {
  const k = new Kit(ctx);
  const R = ctx.radius;
  const rng = ctx.rng;
  const DUR = 24;
  k.ground(R + 4, '#6fa04e');
  eclipse(k, 0, 11, -18, 1.3);
  pine(k, 10, -6, 1.3);
  const pair = turkeyPair(k, -5, 4, 0.9);
  const crowd = [
    k.rig(-2, 3, 3.0, look(0, rng)),
    k.rig(0, 3.4, 3.1, look(1, rng)),
    k.rig(2, 3, 3.2, look(2, rng)),
    k.rig(4, 5, 3.3, look(3, rng)),
  ];
  k.atStart(() => {
    ctx.say(crowd[1]!, ctx.phrase.local, 4);
  });
  let cheered = false;
  k.onUpdate((t, dt) => {
    for (const c of crowd) {
      try { c.update(t, dt, 0); } catch { /* decorative */ }
    }
    pair.update(t, dt);
    if (t > 15 && !cheered) {
      cheered = true;
      for (const c of crowd) {
        try { c.playEmote('cheer'); } catch { /* decorative */ }
      }
      ctx.sound('win');
    }
  });
  return k.build(DUR, [
    shot(0, 8, [-10, 5, 12], [0, 1.5, 3], [-4, 2.6, 10], [0, 1.5, 4]),
    shot(8, 16, [0, 2.6, 12], [0, 3.5, -8], [0, 2.4, 10], [0, 4, -10]),
    shot(16, DUR, [6, 2.0, 9], [-2, 2.0, 2], [-6, 2.4, 9], [2, 2.0, 2]),
  ]);
};

// today-1: Friday night lights on the school field.
export const todayFootball: SceneBuilder = (ctx) => {
  const k = new Kit(ctx);
  const R = ctx.radius;
  const rng = ctx.rng;
  const DUR = 20;
  k.ground(R + 4, '#5fa04a');
  goalposts(k, -8, -4, 0);
  goalposts(k, 8, -4, Math.PI);
  const ball = football(k, 0, 0, 1.0);
  const pair = turkeyPair(k, 0, 4.5, 0.9);
  const team = [
    k.rig(-3, 1, 1.4, look(0, rng), true),
    k.rig(2, -1.5, -1.2, look(1, rng), true),
    k.rig(0, 2.5, 2.8, look(2, rng), true),
    k.rig(-6, 5, 2.6, look(3, rng)),
  ];
  let scored = false;
  k.atStart(() => {
    ctx.say(team[3]!, ctx.phrase.local, 4);
    ctx.sound('count');
  });
  k.onUpdate((t, dt) => {
    const cyc = (t % 8) / 8;
    const bx = Math.cos(cyc * Math.PI * 2) * 4;
    const bz = Math.sin(cyc * Math.PI * 2) * 2.5 - 1;
    ball.position.set(bx, ctx.heightAt(bx, bz) + 0.2 + Math.abs(Math.sin(t * 3)) * 0.25, bz);
    for (let i = 0; i < 3; i++) {
      const p = team[i]!;
      k.walk(p, t, dt, bx + Math.cos(i * 1.7 + t * 0.4) * 2, bz + Math.sin(i * 1.7 + t * 0.4) * 1.6, 2.2);
    }
    try { team[3]!.update(t, dt, 0); } catch { /* decorative */ }
    pair.update(t, dt);
    if (t > 16 && !scored) {
      scored = true;
      ctx.sound('win');
      for (const p of team) {
        try { p.playEmote('cheer'); } catch { /* decorative */ }
      }
    }
  });
  return k.build(DUR, [
    shot(0, 7, [-10, 5, 11], [0, 1, -1], [-4, 2.2, 8], [0, 1, -1]),
    shot(7, 14, [-6, 1.2, 4], [2, 0.8, -2], [6, 1.2, 4], [-2, 0.8, -2]),
    shot(14, DUR, [0, 3.2, 10], [0, 1, -1], [0, 1.6, 7], [0, 0.8, -1]),
  ]);
};

// world-0: neighbours load a plane with blankets, books and care.
export const worldPlane: SceneBuilder = (ctx) => {
  const k = new Kit(ctx);
  const R = ctx.radius;
  const rng = ctx.rng;
  const DUR = 24;
  k.ground(R + 4, '#8aa860');
  cargoPlane(k, 2, -6, 1.35, 1.2);
  crates(k, [[-4, -3, 1, 0.3], [5.5, -3, 1, -0.4]]);
  const gulls = gullTrio(k, 0, 10, -6, 7);
  const line = [
    k.rig(-7, 0, 1.0, look(0, rng), true),
    k.rig(-5, -1, 1.0, look(1, rng), true),
    k.rig(-1, -3, 0.8, look(2, rng)),
    k.rig(4.5, -2, -0.8, look(3, rng)),
  ];
  let loaded = false;
  k.atStart(() => {
    ctx.say(line[3]!, ctx.phrase.local, 5);
    ctx.sound('chat');
  });
  k.onUpdate((t, dt) => {
    for (let i = 0; i < 2; i++) {
      const p = line[i]!;
      const sway = Math.sin(t * 3 + i * 2) * 0.5;
      k.walk(p, t, dt, -7 + ((t * 0.5 + i * 2) % 6), -0.5 + sway * 0.3, 1.0);
    }
    for (let i = 2; i < 4; i++) {
      try { line[i]!.update(t, dt, 0); } catch { /* decorative */ }
    }
    gulls.update(t, dt);
    if (t > 20 && !loaded) {
      loaded = true;
      ctx.sound('win');
    }
  });
  return k.build(DUR, [
    shot(0, 8, [-12, 6, 12], [0, 1.5, -4], [-6, 2.6, 9], [0, 1.5, -4]),
    shot(8, 16, [7, 1.6, 4], [-3, 1.2, -4], [-7, 1.6, 4], [3, 1.2, -4]),
    shot(16, DUR, [0, 2.4, 10], [2, 1.6, -6]),
  ]);
};

// beliefs-0: the food drive fills the same shelves every winter.
export const beliefsDrive: SceneBuilder = (ctx) => {
  const k = new Kit(ctx);
  const R = ctx.radius;
  const rng = ctx.rng;
  const DUR = 22;
  k.ground(R + 4, '#7a9a4a');
  farmhouse(k, -10, -6, 0.6, false);
  const t1 = table(k, 0, -2, 0, 7);
  dishes(k, t1, 7, rng);
  crates(k, [[-5, -3, 1, 0.2], [5, -3, 1, -0.3]]);
  const pair = turkeyPair(k, 4, -2.5, 0.9);
  const helpers = [
    k.rig(-3, 0.5, Math.PI, look(0, rng)),
    k.rig(0, 0.8, Math.PI, look(1, rng)),
    k.rig(3, 0.5, Math.PI, look(2, rng)),
    k.rig(0, 3.5, Math.PI, look(3, rng)),
  ];
  k.atStart(() => {
    ctx.say(helpers[3]!, 'Everyone eats', 5);
    ctx.sound('chat');
  });
  let cheered = false;
  k.onUpdate((t, dt) => {
    for (const h of helpers) {
      try { h!.update(t, dt, 0); } catch { /* decorative */ }
    }
    pair.update(t, dt);
    if (t > 17 && !cheered) {
      cheered = true;
      for (const h of helpers) {
        try { h.playEmote('cheer'); } catch { /* decorative */ }
      }
      ctx.sound('win');
    }
  });
  return k.build(DUR, [
    shot(0, 8, [-10, 5, 11], [0, 1.2, -2], [-4, 2.2, 8], [0, 1.2, -2]),
    shot(8, 15, [6, 1.5, 5], [-2, 1.0, -2], [-6, 1.5, 5], [2, 1.0, -2]),
    shot(15, DUR, [0, 2.4, 10], [0, 1.1, -1]),
  ]);
};

// hospitality-0: the porch light is on, the swing sways, supper waits.
export const hospitalityPorch: SceneBuilder = (ctx) => {
  const k = new Kit(ctx);
  const R = ctx.radius;
  const rng = ctx.rng;
  const DUR = 26;
  k.ground(R + 4, '#5fa04a');
  const { lamp } = porch(k, 0, -2, 0);
  pine(k, -10, -5, 1.2);
  pine(k, 10, -6, 1.0);
  fireflies(k, 40, 20);
  bunting(k, -7, 4, 7, 4, 3.0);
  const pair = turkeyPair(k, 4, 2, 0.9);
  const tom = makeTurkey(k, 0.9);
  tom.group.position.set(-4, ctx.heightAt(-4, 2.5), 2.5);
  const family = [
    k.rig(-2, 3.5, 2.9, look(0, rng)),
    k.rig(1.5, 3.8, 3.3, look(1, rng)),
    k.rig(0, 5.5, Math.PI, look(2, rng)),
  ];
  k.atStart(() => {
    ctx.say(family[2]!, ctx.phrase.local, 5);
    for (const f of family) {
      try { f.playEmote('wave'); } catch { /* decorative */ }
    }
    ctx.sound('join');
  });
  k.onUpdate((t, dt) => {
    for (const f of family) {
      try { f!.update(t, dt, 0); } catch { /* decorative */ }
    }
    pair.update(t, dt);
    tom.update(t, dt);
    const m = lamp.material as THREE.MeshBasicMaterial;
    m.color.setHSL(0.11, 0.85, 0.6 + Math.sin(t * 2.2) * 0.04);
  });
  return k.build(DUR, [
    shot(0, 9, [-12, 6, 13], [0, 1.6, 0], [-5, 2.4, 9], [0, 1.6, 0]),
    shot(9, 17, [6, 2.0, 9], [0, 1.6, 0], [-6, 2.0, 9], [0, 1.6, 0]),
    shot(17, DUR, [0, 1.8, 8.5], [0, 1.8, 0.5], [0, 2.6, 11], [0, 1.8, 0]),
  ]);
};
