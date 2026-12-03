// Brazil scenes C: genius, today, world, beliefs, hospitality. Same cast and
// budget rules: <=3 rigs, instanced troupe crowds, single-mesh animals/props.
import * as THREE from 'three';
import type { SceneBuilder, SceneCtx } from '../kit-types.ts';
import { Bin, V3, discGround, dress, lookFor, shot, stepRigs, villagers, water } from './br-stage.ts';
import { makeBall, makeBerimbau, makeBoat, makeCafeTray, makeFeastTable, makeGoal, makeLanternString, makePlane, makeStall, makeTroupe } from './br-crowd.ts';
import { makeBoto, makeCapybara, makeCoati, makeMacaw, makeMonkey, makeToucan } from './br-animals.ts';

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

// ---------- genius: the 14-bis hops over the crowd, then beach football ----------

export const geniusFlight: SceneBuilder = (ctx: SceneCtx) => {
  const { bin, R, H } = base(ctx, '#a6d95a');
  const rng = ctx.rng;
  const plane = makePlane();
  plane.scale.setScalar(1.0);
  ctx.root.add(plane);
  bin.track(plane.geometry);
  const goal = makeGoal();
  goal.position.set(5, H(5, 3), 3);
  goal.rotation.y = Math.PI / 2 + 0.4;
  ctx.root.add(goal);
  const ballMesh = makeBall();
  ballMesh.castShadow = false;
  ctx.root.add(ballMesh);
  bin.track(ballMesh.geometry);
  const rigs = villagers(ctx, bin, [
    { look: lookFor(0, rng, 'kid'), x: -1, z: 5, yaw: Math.PI, emote: 'wave' },
    { look: lookFor(2, rng, 'sailor'), x: 2.5, z: 1.5, yaw: 2.6 },
  ]);
  const troupe = makeTroupe({ count: 8, radius: 5.5, phase: 0 });
  troupe.group.position.set(0, H(0, -1), -1);
  ctx.root.add(troupe.group);
  bin.extra.push(troupe);
  const macaw = makeMacaw({ phase: 1 });
  ctx.root.add(macaw.g);

  return {
    duration: 24,
    shots: [
      shot(0, 7, V3(-11, 6, 14), V3(-6, 2.6, 9), V3(0, 1.5, -1), V3(0, 1.5, -1)),
      shot(7, 13, V3(-4, 1.5, 8), V3(4, 1.5, 8), V3(0, 3.2, -1), V3(0, 2.8, -1)),
      shot(13, 24, V3(8, 3.5, 10), V3(3, 2, 8), V3(5, 0.8, 3), V3(2.5, 1, 1.5)),
    ],
    start() {
      try { ctx.say(rigs[1]!, ctx.phrase.local); } catch { /* decorative */ }
    },
    update(t: number, dt: number) {
      stepRigs(rigs, t, dt, 0);
      troupe.update(t);
      // highlight: the little flying box hops over the crowd at t=7..11
      const k = THREE.MathUtils.clamp((t - 7) / 4, 0, 1);
      const hop = Math.sin(k * Math.PI);
      plane.position.set(-9 + k * 18, 3.2 + hop * 2.8, -1);
      plane.rotation.y = Math.PI / 2;
      plane.rotation.z = Math.sin(k * Math.PI * 2) * 0.1;
      // then the kids' game resumes: the ball rolls to the goal at t=15..19
      if (t > 15) {
        const bk = Math.min(1, (t - 15) / 3);
        ballMesh.position.set(
          THREE.MathUtils.lerp(2.5, 5, bk), H(4, 2) + 0.25 + Math.sin(bk * Math.PI) * 0.9,
          THREE.MathUtils.lerp(1.5, 3, bk),
        );
        if (bk >= 1 && t < 18.2) {
          for (const r of rigs) { try { r.playEmote('cheer'); } catch { /* decorative */ } }
        }
      } else {
        ballMesh.position.set(2.5, H(2.5, 1.5) + 0.25, 1.5);
      }
      macaw.g.position.set(Math.sin(t * 0.4) * 9, 6.5 + Math.sin(t) * 0.6, -6);
      macaw.update(t, dt);
    },
    dispose() { done(bin, ctx); },
  };
};

// ---------- today: riverside lanterns, saplings, the forest breathing back ----------

export const todayRiverside: SceneBuilder = (ctx: SceneCtx) => {
  const { bin, R, H } = base(ctx, '#69a84f');
  const rng = ctx.rng;
  const river = water(bin, ctx.root, 0, 0.02, -4, 6.5, '#3a7d8a');
  river.scale.set(1.7, 1, 0.6);
  for (const s of [-1, 1]) {
    const l = makeLanternString(5, 9);
    l.castShadow = false;
    l.position.set(s * 3.5, H(s * 3.5, 1.5) + 0.4, 1.5);
    l.rotation.y = Math.PI / 2 + s * 0.2;
    ctx.root.add(l);
    bin.track(l.geometry);
  }
  const boat = makeBoat();
  boat.position.set(-4, H(-4, -4), -4);
  boat.rotation.y = 1.2;
  ctx.root.add(boat);
  bin.track(boat.geometry);
  const rigs = villagers(ctx, bin, [
    { look: lookFor(3, rng, 'fisher'), x: -2.5, z: 1.5, yaw: 2.8 },
    { look: lookFor(4, rng, 'kid'), x: -0.5, z: 2.0, yaw: -2.8, emote: 'wave' },
    { look: lookFor(5, rng, 'grandma'), x: 4.5, z: -1, yaw: -1.2 },
  ]);
  const botos = [makeBoto({ phase: 1 })];
  botos.forEach((b) => ctx.root.add(b.g));
  const capys = [makeCapybara({ phase: 2 }), makeCapybara({ phase: 4.5, scale: 0.65 })];
  capys.forEach((c) => ctx.root.add(c.g));
  const toucan = makeToucan({});
  toucan.g.position.set(6, 4.0, -5);
  ctx.root.add(toucan.g);

  return {
    duration: 22,
    shots: [
      shot(0, 7, V3(-9, 5, 13), V3(-4, 2.4, 8), V3(0, 0.8, -3), V3(0, 0.8, -3)),
      shot(7, 14, V3(6, 1.4, 5), V3(1.5, 1.2, 4), V3(0, 1, 2.5), V3(0, 1, 2.5)),
      shot(14, 22, V3(0, 6.5, 13), V3(-7, 3.5, 11), V3(0, 1, -2), V3(-4, 1, -4)),
    ],
    start() {
      try { ctx.say(rigs[1]!, ctx.phrase.local); } catch { /* decorative */ }
    },
    update(t: number, dt: number) {
      stepRigs(rigs, t, dt, 0);
      // highlight: the boto arcs beside the lantern boat around t=10.5
      const cyc = (t % 10) / 10;
      const leap = Math.sin(THREE.MathUtils.clamp((t - 9) / 3, 0, 1) * Math.PI);
      botos[0]!.g.position.set(-4 + cyc * 6, 0.1 + leap * 1.6, -4);
      botos[0]!.g.rotation.y = Math.PI / 2;
      botos[0]!.update(t, dt);
      capys[0]!.g.position.set(-6, H(-6, 3.5), 3.5);
      capys[0]!.g.rotation.y = 1.4;
      capys[1]!.g.position.set(5.8, H(5.8, 3.2), 3.2);
      capys[1]!.g.rotation.y = -1.2;
      for (const c of capys) c.update(t, dt);
      toucan.update(t, dt);
      if (t > 14 && t < 14.1) {
        for (const r of rigs) { try { r.playEmote('cheer'); } catch { /* decorative */ } }
      }
    },
    dispose() { done(bin, ctx); },
  };
};

// ---------- world: bossa records sail out, seeds and songs come back ----------

export const worldHarbour: SceneBuilder = (ctx: SceneCtx) => {
  const { bin, R, H } = base(ctx, '#c9d9a4');
  const rng = ctx.rng;
  const sea = water(bin, ctx.root, 0, 0.02, -6, 8, '#2f9ab0');
  sea.scale.set(1.8, 1, 0.7);
  const boat = makeBoat();
  boat.position.set(0, H(0, -5.5), -5.5);
  ctx.root.add(boat);
  bin.track(boat.geometry);
  const stall = makeStall('#e8b53a');
  stall.position.set(-5.5, H(-5.5, 2.5), 2.5);
  stall.rotation.y = 0.6;
  ctx.root.add(stall);
  bin.track(stall.geometry);
  const rigs = villagers(ctx, bin, [
    { look: lookFor(6, rng, 'sailor'), x: -4.6, z: 3.4, yaw: Math.PI + 0.6 },
    { look: lookFor(7, rng, 'kid'), x: -0.5, z: 2.0, yaw: 2.7 },
    { look: lookFor(0, rng, 'fisher'), x: 3.4, z: 1.2, yaw: -2.2 },
  ]);
  const troupe = makeTroupe({
    count: 6, phase: 2,
    positions: [[-2, H(-2, -1), -1], [2, H(2, -1), -1], [-3.4, H(-3.4, 0.6), 0.6],
      [3.6, H(3.6, 0.8), 0.8], [0, H(0, 0.4), 0.4], [0.6, H(0.6, -3), -3]],
  });
  ctx.root.add(troupe.group);
  bin.extra.push(troupe);
  const monkeys = [makeMonkey({ phase: 0.6 })];
  monkeys[0]!.g.position.set(6, 3.6, -4);
  ctx.root.add(monkeys[0]!.g);
  const macaws = [makeMacaw({ phase: 0 }), makeMacaw({ phase: 2 })];
  macaws.forEach((m) => ctx.root.add(m.g));

  return {
    duration: 22,
    shots: [
      shot(0, 7, V3(-10, 6, 13), V3(-5, 2.4, 8), V3(0, 1, -2), V3(0, 1, -2)),
      shot(7, 14, V3(5, 1.4, 6), V3(1, 1.2, 4.5), V3(0, 1.2, -5.5), V3(0, 1.2, -5.5)),
      shot(14, 22, V3(0, 3, 12), V3(7, 4, 10), V3(-3, 1, 1), V3(3, 1, 1)),
    ],
    start() {
      try { ctx.say(rigs[0]!, ctx.phrase.local); } catch { /* decorative */ }
    },
    update(t: number, dt: number) {
      stepRigs(rigs, t, dt, 0);
      troupe.update(t);
      // highlight: the boat rocks off at t=9 with songs aboard, macaws escort
      if (t > 9) {
        const k = Math.min(1, (t - 9) / 5);
        boat.position.z = -5.5 - k * 4;
        boat.position.y = H(0, -5.5) + Math.sin(t * 2) * 0.08;
        boat.rotation.z = Math.sin(t * 2) * 0.05;
      }
      macaws[0]!.g.position.set(-6 + ((t * 1.2) % 14), 5.5, -5);
      macaws[1]!.g.position.set(-6 + ((t * 1.2 + 5) % 14), 5.9, -6);
      for (const m of macaws) m.update(t, dt);
      for (const m of monkeys) m.update(t, dt);
      if (t > 16 && t < 16.1) {
        for (const r of rigs) { try { r.playEmote('wave'); } catch { /* decorative */ } }
      }
    },
    dispose() { done(bin, ctx); },
  };
};

// ---------- beliefs: three generations at grandmother's Sunday table ----------

export const beliefsLunch: SceneBuilder = (ctx: SceneCtx) => {
  const { bin, R, H } = base(ctx, '#8ac36a');
  const rng = ctx.rng;
  const table = makeFeastTable();
  table.position.set(0, H(0, 0), -0.5);
  ctx.root.add(table);
  bin.track(table.geometry);
  const beri = makeBerimbau();
  beri.position.set(-4.5, H(-4.5, -3), -3);
  ctx.root.add(beri);
  bin.track(beri.geometry);
  const rigs = villagers(ctx, bin, [
    { look: lookFor(5, rng, 'grandma'), x: -1.4, z: 0.8, yaw: Math.PI, emote: 'sit' },
    { look: lookFor(1, rng, 'kid'), x: 1.4, z: 0.8, yaw: Math.PI, emote: 'sit' },
  ]);
  const troupe = makeTroupe({
    count: 5, phase: 5,
    positions: [[-3.4, H(-3.4, -2.5), -2.5], [3.4, H(3.4, -2.5), -2.5], [0, H(0, -3.2), -3.2],
      [-4.6, H(-4.6, -1), -1], [4.6, H(4.6, -1), -1]],
  });
  ctx.root.add(troupe.group);
  bin.extra.push(troupe);
  const coati = makeCoati({ phase: 1 });
  ctx.root.add(coati.g);
  const toucans = [makeToucan({ phase: 2 })];
  toucans[0]!.g.position.set(5.5, 3.8, -4);
  ctx.root.add(toucans[0]!.g);
  const monkey = makeMonkey({ phase: 2.5 });
  monkey.g.position.set(-6, 4.2, -5);
  ctx.root.add(monkey.g);

  return {
    duration: 24,
    shots: [
      shot(0, 7, V3(-9, 5, 13), V3(-4, 2.4, 8), V3(0, 1, 0), V3(0, 1, 0)),
      shot(7, 14, V3(4.6, 1.4, 4.4), V3(-4.6, 1.4, 4.4), V3(0, 1, -0.5), V3(0, 1, -0.5)),
      shot(14, 24, V3(0, 6, 12), V3(0, 2.6, 9), V3(0, 1, -1), V3(-4.5, 1.2, -2.5)),
    ],
    start() {
      try { ctx.say(rigs[0]!, ctx.phrase.local); } catch { /* decorative */ }
    },
    update(t: number, dt: number) {
      stepRigs(rigs, t, dt, 0);
      troupe.update(t);
      // highlight: the blessing bow at t=10, then everyone eats and laughs
      if (t > 10 && t < 10.1) {
        for (const r of rigs) { try { r.playEmote('cheer'); } catch { /* decorative */ } }
        try { ctx.sound('win'); } catch { /* decorative */ }
      }
      coati.g.position.set(5 - ((t * 0.55) % 9), H(4, 3.6), 3.6);
      coati.g.rotation.y = -Math.PI / 2;
      coati.update(t, dt);
      for (const m of toucans) m.update(t, dt);
      monkey.update(t, dt);
    },
    dispose() { done(bin, ctx); },
  };
};

// ---------- hospitality: the porch waves you up for cafezinho ----------

export const hospitalityPorch: SceneBuilder = (ctx: SceneCtx) => {
  const { bin, R, H } = base(ctx, '#a6d95a');
  const rng = ctx.rng;
  // the porch: warm hut wall + awning edge at the clearing's back
  const stall = makeStall('#c8443a');
  stall.position.set(0, H(0, -5), -5);
  ctx.root.add(stall);
  bin.track(stall.geometry);
  const tray = makeCafeTray();
  tray.castShadow = false;
  tray.position.set(-1.2, H(-1.2, -2.4), -2.4);
  ctx.root.add(tray);
  bin.track(tray.geometry);
  const rigs = villagers(ctx, bin, [
    { look: lookFor(3, rng, 'fisher'), x: -1.2, z: -3.2, yaw: 0, emote: 'wave' },
    { look: lookFor(1, rng, 'kid'), x: 0, z: 1.5, yaw: Math.PI },
  ]);
  const troupe = makeTroupe({
    count: 5, phase: 1,
    positions: [[-3.4, H(-3.4, -0.5), -0.5], [3.4, H(3.4, -0.5), -0.5], [-2.2, H(-2.2, 0.5), 0.5],
      [2.2, H(2.2, 0.5), 0.5], [0, H(0, -1), -1]],
  });
  ctx.root.add(troupe.group);
  bin.extra.push(troupe);
  const macaws = [makeMacaw({ phase: 1 }), makeMacaw({ phase: 3 })];
  macaws.forEach((m) => ctx.root.add(m.g));
  const capy = makeCapybara({ phase: 0, scale: 0.7 });
  capy.g.position.set(-5.5, H(-5.5, 4.5), 4.5);
  ctx.root.add(capy.g);

  return {
    duration: 20,
    shots: [
      shot(0, 6, V3(-7, 4, 13), V3(-3, 2.2, 7), V3(0, 1.4, -4), V3(0, 1.4, -4)),
      shot(6, 13, V3(3.5, 1.5, 3.5), V3(-3.5, 1.5, 3.5), V3(0, 1.2, -3), V3(0, 1.2, -3)),
      shot(13, 20, V3(0, 2.6, 12), V3(0, 5, 12), V3(0, 1.2, 0), V3(0, 1.5, -4)),
    ],
    start() {
      try { ctx.say(rigs[0]!, ctx.phrase.local); } catch { /* decorative */ }
      try { ctx.sound('win'); } catch { /* decorative */ }
    },
    update(t: number, dt: number) {
      stepRigs(rigs, t, dt, 0);
      troupe.update(t);
      // highlight: the hosts beckon at t=6, the guest (kid) runs up the path
      if (t > 6) {
        const k = Math.min(1, (t - 6) / 4);
        rigs[1]!.root.position.set(0, H(0, 1.5 - k * 3.5), 1.5 - k * 3.5);
        rigs[1]!.root.rotation.y = Math.PI;
        stepRigs([rigs[1]!], t, dt, 2.2);
      }
      macaws[0]!.g.position.set(Math.sin(t * 0.3) * 9, 6 + Math.sin(t * 0.8) * 0.7, -5);
      macaws[1]!.g.position.set(Math.sin(t * 0.3 + 2.4) * 9, 6.5 + Math.sin(t * 0.7 + 1) * 0.7, -6);
      for (const m of macaws) m.update(t, dt);
      capy.update(t, dt);
    },
    dispose() { done(bin, ctx); },
  };
}
