// Brazil scenes B: traditions x2, food x2, history. Same cast/budget rules:
// <=3 rigs, instanced troupe for crowds, single-mesh animals and props.
import * as THREE from 'three';
import type { SceneBuilder, SceneCtx } from '../kit-types.ts';
import { Bin, V3, discGround, dress, lookFor, shot, stepRigs, villagers, water } from './br-stage.ts';
import { makeBerimbau, makeCafeTray, makeDrum, makeFeastTable, makeLanternString, makeStall, makeTroupe, makeUmbrella } from './br-crowd.ts';
import { makeCoati, makeMacaw, makeMonkey, makeToucan } from './br-animals.ts';

function base(ctx: SceneCtx, color: string, n = 12) {
  const bin = new Bin();
  const R = ctx.radius;
  const H = (x: number, z: number): number => ctx.heightAt(x, z);
  discGround(bin, ctx.root, R, color);
  dress(bin, ctx.root, ctx.rng, H, R, n);
  return { bin, R, H };
}

function done(bin: Bin, ctx: SceneCtx): void {
  bin.empty();
  ctx.root.clear();
}

// ---------- traditions 1: samba parade bursting into the clearing ----------

export const traditionsSamba: SceneBuilder = (ctx: SceneCtx) => {
  const { bin, R, H } = base(ctx, '#c9a86a');
  const rng = ctx.rng;
  const drums: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const d = makeDrum(['#ffdf00', '#009b3a', '#5a8ac4'][i % 3]!);
    const x = -4 + i * 4;
    d.position.set(x, H(x, 3.5), 3.5);
    ctx.root.add(d);
    bin.track(d.geometry);
    drums.push(d);
  }
  const rigs = villagers(ctx, bin, [
    { look: lookFor(0, rng, 'sailor'), x: -4, z: 4.4, yaw: Math.PI },
    { look: lookFor(1, rng, 'kid'), x: 0, z: 4.4, yaw: Math.PI, emote: 'dance' },
    { look: lookFor(2, rng, 'fisher'), x: 4, z: 4.4, yaw: Math.PI },
  ]);
  const troupe = makeTroupe({ count: 12, radius: 5.5, phase: 2, spin: true });
  troupe.group.position.set(0, H(0, -2), -2);
  ctx.root.add(troupe.group);
  bin.extra.push(troupe);
  const macaws = [makeMacaw({ phase: 0.5 }), makeMacaw({ phase: 2.5 })];
  macaws.forEach((m) => ctx.root.add(m.g));

  return {
    duration: 26,
    shots: [
      shot(0, 6, V3(-12, 6, 15), V3(-7, 2.8, 10), V3(0, 1.2, -2), V3(0, 1.2, -2)),
      shot(6, 13, V3(6.5, 1.5, 6), V3(-6.5, 1.5, 6), V3(0, 1.4, -2), V3(0, 1.4, -2)),
      shot(13, 20, V3(0, 8.5, 6), V3(0, 3.2, 9), V3(0, 0.8, -2), V3(0, 1.2, -2)),
      shot(20, 26, V3(-4, 2.2, 10), V3(4, 2.6, 11), V3(0, 1.2, 3), V3(0, 1.2, -2)),
    ],
    start() {
      try { ctx.say(rigs[1]!, ctx.phrase.local); } catch { /* decorative */ }
      try { ctx.sound('win'); } catch { /* decorative */ }
    },
    update(t: number, dt: number) {
      stepRigs(rigs, t, dt, 0);
      // the parade advances: dancers spiral in, drums bounce on the beat
      const k = Math.min(1, t / 8);
      troupe.group.rotation.y = k * 1.2 + Math.sin(t * 0.2) * 0.1;
      troupe.group.position.y = H(0, -2) + Math.abs(Math.sin(t * 4.2)) * 0.06;
      troupe.update(t);
      drums.forEach((d, i) => {
        d.position.y = H(d.position.x, 3.5) + Math.abs(Math.sin(t * 6 + i * 2)) * 0.09;
        d.rotation.y = Math.sin(t * 3 + i) * 0.15;
      });
      // highlight: macaw pair crosses low over the parade at t=13..17
      const hk = THREE.MathUtils.clamp((t - 13) / 4, 0, 1);
      const sweep = Math.sin(hk * Math.PI);
      macaws[0]!.g.position.set(-10 + hk * 20, 5.2 - sweep * 2.4, -2);
      macaws[1]!.g.position.set(-10 + hk * 20, 5.6 - sweep * 2.4, -3.2);
      for (const m of macaws) m.update(t, dt);
    },
    dispose() { done(bin, ctx); },
  };
};

// ---------- traditions 2: capoeira circle at dusk ----------

export const traditionsCapoeira: SceneBuilder = (ctx: SceneCtx) => {
  const { bin, R, H } = base(ctx, '#a8832e');
  const rng = ctx.rng;
  const beri = makeBerimbau();
  beri.position.set(0, H(0, -5.5), -5.5);
  ctx.root.add(beri);
  bin.track(beri.geometry);
  for (const s of [-1, 1]) {
    const l = makeLanternString(4, 7);
    l.castShadow = false;
    l.position.set(s * 5, H(s * 5, 2) + 0.4, 2);
    l.rotation.y = Math.PI / 2;
    ctx.root.add(l);
    bin.track(l.geometry);
  }
  const rigs = villagers(ctx, bin, [
    { look: lookFor(4, rng, 'grandma'), x: 0, z: -4.6, yaw: 0, emote: 'sit' },
    { look: lookFor(5, rng, 'kid'), x: 0, z: -0.5, yaw: 0, emote: 'dance' },
  ]);
  // the singing circle claps around the two players
  const troupe = makeTroupe({
    count: 8, phase: 0.5,
    positions: [[-4, H(-4, -2), -2], [4, H(4, -2), -2], [-4.4, H(-4.4, 1), 1], [4.4, H(4.4, 1), 1],
      [-2.6, H(-2.6, 3.2), 3.2], [2.6, H(2.6, 3.2), 3.2], [0, H(0, 3.8), 3.8], [0, H(0, -6.5), -6.5]],
  });
  ctx.root.add(troupe.group);
  bin.extra.push(troupe);
  const monkeys = [makeMonkey({ phase: 1 })];
  monkeys[0]!.g.position.set(-7, 4.0, -5);
  ctx.root.add(monkeys[0]!.g);

  return {
    duration: 24,
    shots: [
      shot(0, 6, V3(-8, 4.5, 12), V3(-5, 2.2, 7), V3(0, 1, -2), V3(0, 1, -2)),
      shot(6, 14, V3(3.4, 1.2, 3.2), V3(-3.4, 1.2, 3.2), V3(0, 0.9, -0.5), V3(0, 0.9, -0.5)),
      shot(14, 24, V3(0, 5.5, 12), V3(0, 2.4, 9), V3(0, 1, -3), V3(0, 1, 0)),
    ],
    start() {
      try { ctx.say(rigs[0]!, ctx.phrase.local); } catch { /* decorative */ }
    },
    update(t: number, dt: number) {
      stepRigs(rigs, t, dt, 0);
      troupe.update(t);
      // the solo player works the circle: spins, dips low, kicks high
      const px = Math.sin(t * 0.9) * 1.3, pz = -0.5 + Math.cos(t * 0.9) * 1.3;
      const p = rigs[1]!.root;
      p.position.set(px, H(px, pz) + Math.abs(Math.sin(t * 3.2)) * 0.3, pz);
      p.rotation.y = t * 0.9 + Math.PI / 2;
      p.rotation.z = Math.sin(t * 3.2) * 0.18;
      for (const m of monkeys) m.update(t, dt);
    },
    dispose() { done(bin, ctx); },
  };
};

// ---------- food 1: Saturday feijoada, everyone at one table ----------

export const foodFeijoada: SceneBuilder = (ctx: SceneCtx) => {
  const { bin, R, H } = base(ctx, '#8ac36a');
  const rng = ctx.rng;
  const table = makeFeastTable();
  table.position.set(0, H(0, 0), 0);
  ctx.root.add(table);
  bin.track(table.geometry);
  const rigs = villagers(ctx, bin, [
    { look: lookFor(1, rng, 'grandma'), x: -1.8, z: 2.0, yaw: Math.PI, emote: 'sit' },
    { look: lookFor(2, rng, 'kid'), x: 1.8, z: 2.0, yaw: Math.PI, emote: 'sit' },
  ]);
  const host = makeCafeTray();
  host.castShadow = false;
  host.position.set(0.2, H(0.2, -2.2), -2.2);
  ctx.root.add(host);
  bin.track(host.geometry);
  const troupe = makeTroupe({
    count: 6, phase: 3,
    positions: [[-3.6, H(-3.6, 0.5), 0.5], [3.6, H(3.6, 0.5), 0.5], [-2.8, H(-2.8, -1.6), -1.6],
      [2.8, H(2.8, -1.6), -1.6], [-4.2, H(-4.2, 2.4), 2.4], [4.2, H(4.2, 2.4), 2.4]],
  });
  ctx.root.add(troupe.group);
  bin.extra.push(troupe);
  const coatis = [makeCoati({ phase: 0 }), makeCoati({ phase: 2.5 })];
  coatis.forEach((c) => ctx.root.add(c.g));
  const toucan = makeToucan({});
  toucan.g.position.set(5.5, 3.4, -4);
  ctx.root.add(toucan.g);

  return {
    duration: 22,
    shots: [
      shot(0, 6, V3(-9, 5.5, 13), V3(-5, 2.4, 8), V3(0, 1, 0), V3(0, 1, 0)),
      shot(6, 13, V3(4.5, 2.2, 7), V3(-4.5, 2.2, 7), V3(0, 0.9, 0), V3(0, 0.9, 0)),
      shot(13, 22, V3(0, 2.6, 11), V3(-6, 3.6, 12), V3(0, 1, 0), V3(-1.6, 1, 1.5)),
    ],
    start() {
      try { ctx.say(rigs[0]!, ctx.phrase.local); } catch { /* decorative */ }
    },
    update(t: number, dt: number) {
      stepRigs(rigs, t, dt, 0);
      troupe.update(t);
      // highlight: second helpings at t=6..10, everyone cheers with full plates
      if (t > 8 && t < 8.1) {
        for (const r of rigs) { try { r.playEmote('cheer'); } catch { /* decorative */ } }
        try { ctx.sound('win'); } catch { /* decorative */ }
      }
      coatis[0]!.g.position.set(-6 + ((t * 0.6) % 8), H(-4, -2.5), -2.5);
      coatis[0]!.g.rotation.y = Math.PI / 2;
      coatis[1]!.g.position.set(6 - ((t * 0.5 + 3) % 8), H(5, -2.9), -2.9);
      coatis[1]!.g.rotation.y = -Math.PI / 2;
      for (const c of coatis) c.update(t, dt);
      toucan.update(t, dt);
    },
    dispose() { done(bin, ctx); },
  };
};

// ---------- food 2: morning at the spice and fruit market ----------

export const foodMarket: SceneBuilder = (ctx: SceneCtx) => {
  const { bin, R, H } = base(ctx, '#c9a86a');
  const rng = ctx.rng;
  const awnings = ['#e8b53a', '#c8443a', '#66b352'];
  for (let i = 0; i < 3; i++) {
    const s = makeStall(awnings[i % awnings.length]!);
    const x = -5 + i * 5;
    s.position.set(x, H(x, -3), -3);
    s.rotation.y = (rng() - 0.5) * 0.3;
    ctx.root.add(s);
    bin.track(s.geometry);
  }
  const rigs = villagers(ctx, bin, [
    { look: lookFor(3, rng, 'fisher'), x: -5, z: -1.4, yaw: Math.PI },
    { look: lookFor(0, rng, 'grandma'), x: 5, z: -1.4, yaw: Math.PI + 0.3 },
  ]);
  const troupe = makeTroupe({
    count: 5, phase: 1.2,
    positions: [[-2.6, H(-2.6, 0.5), 0.5], [2.4, H(2.4, 0.8), 0.8], [0, H(0, 1.5), 1.5],
      [-4, H(-4, 1.2), 1.2], [4.4, H(4.4, 1.2), 1.2]],
  });
  ctx.root.add(troupe.group);
  bin.extra.push(troupe);
  const monkeys = [makeMonkey({ phase: 0 }), makeMonkey({ phase: 1.8 })];
  monkeys[0]!.g.position.set(-2.2, 2.6, -3.2);
  monkeys[1]!.g.position.set(2.8, 2.6, -3.4);
  monkeys.forEach((m) => ctx.root.add(m.g));

  return {
    duration: 20,
    shots: [
      shot(0, 6, V3(-8, 4.5, 12), V3(-4, 2.2, 7), V3(0, 1, -3), V3(0, 1, -3)),
      shot(6, 13, V3(6.5, 1.7, 5.5), V3(1.5, 1.5, 4.5), V3(-1, 1, -3), V3(-2, 1, -3)),
      shot(13, 20, V3(0, 6, 12), V3(-6, 3, 11), V3(0, 1, 0), V3(-5, 1, -1)),
    ],
    start() {
      try { ctx.say(rigs[0]!, ctx.phrase.local); } catch { /* decorative */ }
    },
    update(t: number, dt: number) {
      stepRigs(rigs, t, dt, 0);
      troupe.update(t);
      // highlight: a monkey swipes a mango at t=9 and the stall keeper laughs
      const k = THREE.MathUtils.clamp((t - 9) / 2.5, 0, 1);
      monkeys[0]!.g.position.set(
        -2.2 + k * 1.2, 2.6 - Math.sin(k * Math.PI) * 1.4, -3.2 + k * 1.6,
      );
      if (t > 11.4 && t < 11.5) {
        try { rigs[0]!.playEmote('wave'); } catch { /* decorative */ }
      }
      for (const m of monkeys) m.update(t, dt);
    },
    dispose() { done(bin, ctx); },
  };
};

// ---------- history: coffee hills, drying beans, songs becoming samba ----------

export const historyCoffee: SceneBuilder = (ctx: SceneCtx) => {
  const { bin, R, H } = base(ctx, '#7cc243');
  const rng = ctx.rng;
  // drying beans on mats + baskets
  for (const [bx, bz] of [[-3, 1.5], [3, -1], [0.5, 3.5]] as const) {
    const mat = makeUmbrella('#c46a2a');
    mat.castShadow = false;
    mat.position.set(bx, H(bx, bz) + 0.05, bz);
    mat.scale.set(1.4, 0.25, 1.4);
    ctx.root.add(mat);
    bin.track(mat.geometry);
  }
  const drums: THREE.Mesh[] = [];
  for (let i = 0; i < 2; i++) {
    const d = makeDrum(i ? '#ffdf00' : '#c8443a');
    const x = -1.5 + i * 3;
    d.position.set(x, H(x, -4), -4);
    ctx.root.add(d);
    bin.track(d.geometry);
    drums.push(d);
  }
  const rigs = villagers(ctx, bin, [
    { look: lookFor(6, rng, 'kid'), x: -3, z: 2.4, yaw: 2.6, emote: 'sit' },
    { look: lookFor(2, rng, 'sailor'), x: 0, z: -3.2, yaw: 0 },
  ]);
  const troupe = makeTroupe({ count: 6, radius: 3.5, phase: 4 });
  troupe.group.position.set(0, H(0, 1), 0);
  ctx.root.add(troupe.group);
  bin.extra.push(troupe);
  const toucans = [makeToucan({ phase: 1 }), makeToucan({ phase: 3 })];
  toucans[0]!.g.position.set(-6, 4.4, -5);
  toucans[1]!.g.position.set(6, 3.8, -6);
  toucans.forEach((m) => ctx.root.add(m.g));

  return {
    duration: 22,
    shots: [
      shot(0, 7, V3(-10, 7, 14), V3(-5, 2.6, 9), V3(0, 1, 0), V3(0, 1, 0)),
      shot(7, 14, V3(4.5, 1.8, 6.5), V3(-4.5, 1.8, 6.5), V3(0, 1, -1), V3(0, 1, -1)),
      shot(14, 22, V3(0, 3, 12), V3(7, 5, 10), V3(0, 1, -2), V3(6, 3, -6)),
    ],
    start() {
      try { ctx.say(rigs[1]!, ctx.phrase.local); } catch { /* decorative */ }
    },
    update(t: number, dt: number) {
      stepRigs(rigs, t, dt, 0);
      troupe.update(t);
      drums.forEach((d, i) => {
        d.rotation.y = Math.sin(t * 5 + i * 2) * 0.2;
      });
      // highlight: the circle song swells at t=12, everyone dances standing
      if (t > 12 && t < 12.1) {
        for (const r of rigs) { try { r.playEmote('dance'); } catch { /* decorative */ } }
        try { ctx.sound('win'); } catch { /* decorative */ }
      }
      for (const m of toucans) m.update(t, dt);
    },
    dispose() { done(bin, ctx); },
  };
}
