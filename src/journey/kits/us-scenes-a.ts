// US scenes A: welcome (bison crossing, whale breach), languages (county
// fair, drum circle), diversity (Old Faithful, Liberty welcome).
import * as THREE from 'three';
import type { SceneBuilder } from '../kit-types.ts';
import { Kit, bunting, clay, look, shot } from './us-helpers.ts';
import { gullTrio, makeBison, makeDolphin, makeEagle, makePrairieDog, makeWhale, turkeyPair } from './us-animals.ts';
import { drums, firework, flagPole, geyser, pine, redRock, stall } from './us-props.ts';

// welcome-0: a bison pair crosses the prairie while an eagle circles.
export const welcomeBison: SceneBuilder = (ctx) => {
  const k = new Kit(ctx);
  const R = ctx.radius;
  const rng = ctx.rng;
  const DUR = 22;
  k.ground(R + 4, '#7a9a4a');
  redRock(k, -11, -9, 1.1, 7);
  redRock(k, 12, -8, 0.8, 5);
  // Off the camera lane (shots sweep z 7..15): right-side balance for the herd.
  pine(k, 11, 0, 1.3);
  const herd = [makeBison(k, 1.0, true), makeBison(k, 0.5, false)];
  herd.forEach((b) => {
    b.group.rotation.y = Math.PI;
    ctx.root.add(b.group);
  });
  const eagle = makeEagle(k, 1.2);
  const turkey = turkeyPair(k, 8, 5, 0.9);
  const watchers = [k.rig(-5, 5.5, Math.PI * 0.85, look(0, rng)), k.rig(5, 5.5, Math.PI * 1.15, look(1, rng))];
  k.atStart(() => {
    ctx.say(watchers[0]!, ctx.phrase.local, 4);
    try { watchers[1]!.playEmote('wave'); } catch { /* decorative */ }
  });
  let waved = false;
  k.onUpdate((t, dt) => {
    const x = -14 + (t / DUR) * 26;
    herd.forEach((b, i) => {
      b.group.position.set(x - i * 3.2, ctx.heightAt(x - i * 3.2, -2 - i), -2 - i * 1.2);
      if (i === 1 && t > 9 && t < 13) {
        b.group.position.y += Math.abs(Math.sin(t * 8)) * 0.22;
      }
      b.update(t + i, dt);
    });
    const a = t * 0.5;
    eagle.group.position.set(Math.cos(a) * 7, 6.5 + Math.sin(t * 0.7), Math.sin(a) * 7 - 2);
    eagle.group.rotation.y = -a;
    eagle.update(t, dt);
    turkey.update(t, dt);
    if (t > 18 && !waved) {
      waved = true;
      for (const w of watchers) {
        try { w.playEmote('cheer'); } catch { /* decorative */ }
      }
      ctx.sound('win');
    }
  });
  return k.build(DUR, [
    shot(0, 8, [-13, 9, 15], [0, 1, -2], [-6, 3, 11], [0, 1.2, 0]),
    shot(8, 15, [-10, 1.8, 7], [0, 1.3, -2], [10, 1.8, 7], [0, 1.3, -2]),
    shot(15, DUR, [11, 2.5, 10], [-2, 1.2, 2], [12, 4.5, 12], [-4, 1.2, -2]),
  ]);
};

// welcome-1: a whale breaches off the coast while dolphins race the bow.
export const welcomeWhale: SceneBuilder = (ctx) => {
  const k = new Kit(ctx);
  const R = ctx.radius;
  const rng = ctx.rng;
  const DUR = 20;
  k.ground(R + 4, '#d8bd8a');
  const sea = new THREE.Mesh(
    k.geo(new THREE.CircleGeometry(11, 28)),
    clay('#2e6b8a'),
  );
  sea.geometry.rotateX(-Math.PI / 2);
  sea.position.set(0, 0.06, -9);
  sea.receiveShadow = true;
  k.add(sea);
  const whale = makeWhale(k, 1.0);
  const dols = [makeDolphin(k, 0.9), makeDolphin(k, 0.75)];
  const crowd = [
    k.rig(-4, 8, Math.PI, look(2, rng)),
    k.rig(0, 8.6, Math.PI, look(3, rng)),
    k.rig(4, 8, Math.PI - 0.2, look(4, rng)),
  ];
  k.atStart(() => {
    ctx.say(crowd[1]!, ctx.phrase.local, 4);
    for (const c of crowd) {
      try { c.playEmote('wave'); } catch { /* decorative */ }
    }
    ctx.sound('join');
  });
  k.onUpdate((t, dt) => {
    const cyc = ((t + 6) % 12) / 12;
    whale.group.position.set(
      -6 + cyc * 12,
      -1.5 + Math.sin(Math.min(1, cyc * 1.6) * Math.PI) * 4.2,
      -9,
    );
    whale.group.rotation.y = -0.45;
    whale.group.rotation.z = Math.sin(cyc * Math.PI * 2) * 0.5;
    whale.update(t, dt);
    dols.forEach((d, i) => {
      const ph = ((t + i * 2.2) % 5) / 5;
      d.group.position.set(-8 + ph * 16, -0.4 + Math.sin(ph * Math.PI) * 2.4, -8 + i * 1.6);
      d.group.rotation.y = -0.15;
      d.group.rotation.z = ph < 0.5 ? -0.6 : 0.6;
      d.update(t + i * 2, dt);
    });
  });
  return k.build(DUR, [
    shot(0, 7, [-12, 8, 14], [0, 1, -8], [-5, 3, 10], [0, 1, -8]),
    shot(6, 13, [-7, 1.3, 3.5], [-1, 2.6, -9], [7, 1.5, 3.5], [-1, 2.4, -9]),
    shot(13, DUR, [-5, 2.0, 12], [0, 1.2, 6], [-2, 1.6, 10], [0, 1.2, 8]),
  ]);
};

// languages-0: a county fair where neighbours greet in many tongues.
export const languagesFair: SceneBuilder = (ctx) => {
  const k = new Kit(ctx);
  const R = ctx.radius;
  const rng = ctx.rng;
  const DUR = 24;
  k.ground(R + 4, '#6fa04e');
  stall(k, -6, -4, 0.4, '#c8443a');
  stall(k, 6, -4, -0.4, '#23395d');
  bunting(k, -8, 2, 8, 2, 3.2);
  const turkeys = turkeyPair(k, -7.5, 5, 0.9);
  const folks = [
    k.rig(-4.5, 0, 0.4, look(0, rng), true),
    k.rig(-2.5, 0.5, -0.4, look(1, rng), true),
    k.rig(2.5, 0.5, 0.4, look(2, rng), true),
    k.rig(4.5, 0, -0.4, look(3, rng), true),
  ];
  k.atStart(() => {
    ctx.say(folks[0]!, ctx.phrase.local, 5);
    ctx.sound('chat');
  });
  let cheered = false;
  k.onUpdate((t, dt) => {
    for (let i = 0; i < folks.length; i++) {
      const f = folks[i]!;
      const cyc = (t + i * 3) % 12;
      if (cyc < 2.5) k.walk(f, t, dt, (i - 1.5) * 2.2, -1.5);
      else {
        try { f.update(t, dt, 0); } catch { /* decorative */ }
        f.root.rotation.y = Math.sin(t * 0.6 + i) * 0.4;
      }
      if (Math.abs(cyc - 2.5) < dt) {
        try { f.playEmote('wave'); } catch { /* decorative */ }
      }
    }
    turkeys.update(t, dt);
    if (t > 18 && !cheered) {
      cheered = true;
      for (const f of folks) {
        try { f.playEmote('cheer'); } catch { /* decorative */ }
      }
      ctx.sound('win');
    }
  });
  return k.build(DUR, [
    shot(0, 8, [-11, 6, 13], [0, 1.2, -2], [-6, 2.6, 10], [0, 1.2, -1]),
    shot(8, 16, [7, 1.5, 7], [-3, 1.2, -3], [-7, 1.5, 7], [3, 1.2, -3]),
    shot(16, DUR, [0, 2.2, 12], [0, 1.2, 0]),
  ]);
};

// languages-1: a drum circle carries the old songs across the desert.
export const languagesDrums: SceneBuilder = (ctx) => {
  const k = new Kit(ctx);
  const R = ctx.radius;
  const rng = ctx.rng;
  const DUR = 22;
  k.ground(R + 4, '#c4844a');
  redRock(k, -12, -8, 0.9, 6);
  redRock(k, 12, -9, 0.7, 5);
  drums(k, 0, -1);
  const turkeys = turkeyPair(k, 6.5, 4, 0.9);
  const circle = [
    k.rig(-2.6, -1, 1.2, look(0, rng)),
    k.rig(2.6, -1, -1.2, look(1, rng)),
    k.rig(-1.8, 1.8, 2.6, look(2, rng)),
    k.rig(1.8, 1.8, -2.6, look(3, rng)),
  ];
  k.atStart(() => {
    ctx.say(circle[0]!, ctx.phrase.local, 5);
    for (const c of circle) {
      try { c.playEmote('dance'); } catch { /* decorative */ }
    }
    ctx.sound('count');
  });
  k.onUpdate((t, dt) => {
    for (const c of circle) {
      try { c.update(t, dt, 0); } catch { /* decorative */ }
    }
    circle.forEach((c, i) => {
      c.root.position.y = ctx.heightAt(c.root.position.x, c.root.position.z)
        + Math.max(0, Math.sin(t * 4 + i * 1.1)) * 0.08;
    });
    turkeys.update(t, dt);
  });
  return k.build(DUR, [
    shot(0, 7, [0, 7, 13], [0, 1, -1], [6, 2.4, 9], [0, 1, -1]),
    shot(7, 15, [-6, 2.2, 6], [0, 0.8, -1], [6, 2.2, 6], [0, 0.8, -1]),
    shot(15, DUR, [0, 1.6, 7], [0, 0.8, -1.5], [0, 2.6, 9], [0, 1.0, -1]),
  ]);
};

// diversity-0: Old Faithful erupts while the ranger's crowd holds its breath.
export const diversityGeyser: SceneBuilder = (ctx) => {
  const k = new Kit(ctx);
  const R = ctx.radius;
  const rng = ctx.rng;
  const DUR = 26;
  k.ground(R + 4, '#d8d0b8');
  const plume = geyser(k, 0, -4, 1.4);
  pine(k, -9, -6, 1.3);
  const eagle = makeEagle(k, 1.1);
  const dogs = [makePrairieDog(k, -5.5, 1.5, 1.0, 0), makePrairieDog(k, 5.5, 1.5, 1.0, 3)];
  const crowd = [
    k.rig(-4, 2.5, Math.PI, look(0, rng)),
    k.rig(0, 3, Math.PI, look(1, rng)),
    k.rig(4, 2.5, Math.PI, look(2, rng)),
  ];
  k.atStart(() => {
    ctx.say(crowd[1]!, ctx.phrase.local, 4);
  });
  let cheered = false;
  k.onUpdate((t, dt) => {
    const burst = t > 8 && t < 16 ? 1 : 0;
    const ramp = t <= 8 ? t / 8 : t >= 16 ? Math.max(0, 1 - (t - 16) / 4) : 1;
    plume.scale.set(0.5 + ramp * 0.6, 0.4 + ramp * (0.7 + burst * 0.6), 0.5 + ramp * 0.6);
    (plume.material as THREE.MeshStandardMaterial).opacity = 0.08 + ramp * 0.77;
    plume.rotation.y = t * 0.8;
    for (const c of crowd) {
      try { c.update(t, dt, 0); } catch { /* decorative */ }
    }
    if (burst && !cheered) {
      cheered = true;
      for (const c of crowd) {
        try { c.playEmote('cheer'); } catch { /* decorative */ }
      }
      ctx.sound('win');
    }
    const a = t * 0.35;
    eagle.group.position.set(Math.cos(a) * 10, 10 - (burst ? 2 : 0), Math.sin(a) * 10 - 3);
    eagle.group.rotation.y = -a + Math.PI / 2;
    eagle.update(t, dt);
    for (const d of dogs) d.update(t, dt);
  });
  return k.build(DUR, [
    shot(0, 8, [-12, 7, 14], [0, 1.5, -4], [-6, 2.6, 10], [0, 1.5, -3]),
    shot(8, 17, [6.5, 2.0, 8], [0, 2.5, -4], [-6.5, 2.0, 8], [0, 2.5, -4]),
    shot(17, DUR, [0, 2.0, 11], [0, 1.4, -2], [0, 3.2, 13], [0, 1.6, -3]),
  ]);
};

// diversity-1: new citizens wave flags beneath Liberty's torch.
export const diversityLiberty: SceneBuilder = (ctx) => {
  const k = new Kit(ctx);
  const R = ctx.radius;
  const rng = ctx.rng;
  const DUR = 22;
  k.ground(R + 4, '#8aa8b8');
  const water = new THREE.Mesh(k.geo(new THREE.CircleGeometry(10, 26)), clay('#2e6b8a'));
  water.geometry.rotateX(-Math.PI / 2);
  water.position.set(0, 0.05, -8);
  water.receiveShadow = true;
  k.add(water);
  const rock = new THREE.Mesh(k.geo(new THREE.CylinderGeometry(2.6, 3.2, 1.6, 10)), clay('#8a7a68'));
  rock.position.set(0, 0.6, -8);
  rock.castShadow = true;
  k.add(rock);
  const torch = new THREE.Mesh(k.geo(new THREE.CylinderGeometry(0.5, 0.7, 3.4, 10)), clay('#7a9a8a'));
  torch.position.set(0, 3.0, -8);
  torch.castShadow = true;
  k.add(torch);
  const flame = new THREE.Mesh(
    k.geo(new THREE.ConeGeometry(0.5, 1.1, 8)),
    new THREE.MeshBasicMaterial({ color: '#ffcf5a' }),
  );
  flame.position.set(0, 5.2, -8);
  k.add(flame);
  flagPole(k, -7, 3, 0.9);
  const dol = makeDolphin(k, 0.9);
  const gulls = gullTrio(k, 0, 9, -8, 5);
  const crowd = [
    k.rig(-2, 4, Math.PI, look(0, rng)),
    k.rig(0, 4.6, Math.PI, look(1, rng)),
    k.rig(2, 4, Math.PI, look(2, rng)),
  ];
  k.atStart(() => {
    ctx.say(crowd[1]!, ctx.phrase.local, 4);
    for (const c of crowd) {
      try { c.playEmote('wave'); } catch { /* decorative */ }
    }
  });
  let lit = false;
  k.onUpdate((t, dt) => {
    flame.scale.setScalar(1 + Math.sin(t * 9) * 0.12);
    for (const c of crowd) {
      try { c.update(t, dt, 0); } catch { /* decorative */ }
    }
    {
      const ph = (t % 6) / 6;
      dol.group.position.set(-10 + ph * 20, -0.4 + Math.sin(ph * Math.PI) * 2.6, -9);
      dol.group.rotation.y = -0.15;
      dol.update(t, dt);
    }
    gulls.update(t, dt);
    if (t > 15 && !lit) {
      lit = true;
      firework(k, -6, 9, -12, '#ff5a5a', 0);
      firework(k, 6, 10, -12, '#5a9aff', 1);
      ctx.sound('win');
    }
  });
  return k.build(DUR, [
    shot(0, 7, [10, 4, 12], [0, 3, -8], [5, 2.4, 9], [0, 2.6, -7]),
    shot(7, 15, [-6, 1.6, 5], [0, 2.8, -8], [6, 1.6, 5], [0, 2.8, -8]),
    shot(15, DUR, [0, 2.4, 12], [0, 4, -9]),
  ]);
};
