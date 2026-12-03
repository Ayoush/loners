// Brazil scenes A: welcome x2, languages, diversity. Each scene: rich alive
// clearing, 6+ cast (<=3 makeCharacter rigs + instanced troupe + clay
// animals), one merged mesh per prop, 2-4 movie shots, 10-30 s with a
// beginning-highlight-end arc.
import * as THREE from 'three';
import type { SceneBuilder, SceneCtx } from '../kit-types.ts';
import { Bin, V3, discGround, dress, lookFor, shot, stepRigs, villagers, water } from './br-stage.ts';
import { ball, mergedMesh, paint, xform } from './br-flora.ts';
import { makeBall, makeBoat, makeCafeTray, makeDrum, makeFeastTable, makeGoal, makeLanternString, makeStall, makeTroupe } from './br-crowd.ts';
import { makeBoto, makeCapybara, makeCoati, makeJaguar, makeMacaw, makeMonkey, makeToucan } from './br-animals.ts';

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

// ---------- welcome 1: sunset football on the sand ----------

export const welcomeBeach: SceneBuilder = (ctx: SceneCtx) => {
  const { bin, R, H } = base(ctx, '#eed9a4');
  const rng = ctx.rng;
  // sea edge behind the road side, boat pulled up, goal on the sand
  const sea = water(bin, ctx.root, 0, 0.02, R + 9, 10, '#2f9ab0');
  sea.scale.set(1.6, 1, 0.7);
  const boat = makeBoat();
  boat.position.set(-6, H(-6, R + 2), R + 2);
  boat.rotation.y = 0.7;
  ctx.root.add(boat);
  bin.track(boat.geometry);
  const goal = makeGoal();
  goal.position.set(4.5, H(4.5, -2), -2);
  goal.rotation.y = Math.PI / 2;
  ctx.root.add(goal);
  const ballMesh = makeBall();
  ballMesh.castShadow = false;
  ctx.root.add(ballMesh);
  bin.track(ballMesh.geometry);
  const tray = makeCafeTray();
  tray.castShadow = false;
  tray.position.set(-4.5, H(-4.5, 3.4), 3.4);
  ctx.root.add(tray);
  bin.track(tray.geometry);

  const rigs = villagers(ctx, bin, [
    { look: lookFor(0, rng, 'kid'), x: -2, z: 0.5, yaw: Math.PI / 2 },
    { look: lookFor(1, rng, 'kid'), x: 2, z: 0.5, yaw: -Math.PI / 2 },
    { look: lookFor(2, rng, 'sailor'), x: -4.5, z: 4.4, yaw: 0 },
  ]);
  const [kidA, kidB, seller] = [rigs[0]!, rigs[1]!, rigs[2]!];
  const macaws = [makeMacaw({ phase: 1 }), makeMacaw({ phase: 3 })];
  macaws.forEach((m) => ctx.root.add(m.g));

  const aPos = new THREE.Vector3(-2, 0, 0.5), bPos = new THREE.Vector3(2, 0, 0.5);
  let cheered = false;
  return {
    duration: 18,
    shots: [
      shot(0, 6, V3(-9, 7, 16), V3(-5, 2.6, 10), V3(0, 1, 0), V3(0, 1, 0)),
      shot(6, 11, V3(8.5, 1.3, 5.5), V3(5.8, 1.1, 2.8), V3(-1, 0.9, 0.2), V3(4.5, 0.8, -2)),
      shot(11, 18, V3(1, 2.2, 8.5), V3(-3.5, 3, 9.5), V3(-2, 1, 1.5), V3(1, 1, -0.5)),
    ],
    start() {
      try { ctx.say(seller, ctx.phrase.local); } catch { /* decorative */ }
    },
    update(t: number, dt: number) {
      stepRigs(rigs, t, dt, 0);
      // passing rally, then the shot at goal (highlight at t=6..9)
      const kick = 6;
      if (t < kick) {
        const k = (Math.sin(t * 2.2) + 1) / 2;
        ballMesh.position.lerpVectors(aPos, bPos, k);
        ballMesh.position.y = H(ballMesh.position.x, ballMesh.position.z) + 0.25 + Math.abs(Math.sin(t * 4.4)) * 0.18;
        kidA.root.rotation.y = Math.atan2(ballMesh.position.x + 2, ballMesh.position.z - 0.5);
        kidB.root.rotation.y = Math.atan2(ballMesh.position.x - 2, ballMesh.position.z - 0.5);
      } else if (t < kick + 1.6) {
        const k = (t - kick) / 1.6;
        ballMesh.position.set(
          THREE.MathUtils.lerp(-2, 4.5, k),
          H(0, 0) + 0.25 + Math.sin(k * Math.PI) * 1.6,
          THREE.MathUtils.lerp(0.5, -2, k),
        );
        if (!cheered && k > 0.85) {
          cheered = true;
          for (const r of rigs) { try { r.playEmote('cheer'); } catch { /* decorative */ } }
        }
      } else {
        const k = (Math.sin((t - kick) * 1.6) + 1) / 2;
        ballMesh.position.lerpVectors(aPos, bPos, k);
        ballMesh.position.y = H(ballMesh.position.x, ballMesh.position.z) + 0.25;
      }
      macaws[0]!.g.position.set(Math.sin(t * 0.35) * 10, 7 + Math.sin(t * 0.9) * 0.8, -6 + Math.cos(t * 0.22) * 3);
      macaws[1]!.g.position.set(Math.sin(t * 0.35 + 2) * 10, 7.6 + Math.sin(t * 0.8 + 1) * 0.8, -7 + Math.cos(t * 0.2 + 1) * 3);
      for (const m of macaws) m.update(t, dt);
    },
    dispose() { done(bin, ctx); },
  };
};

// ---------- welcome 2: boto morning on the forest river ----------

export const welcomeRiver: SceneBuilder = (ctx: SceneCtx) => {
  const { bin, R, H } = base(ctx, '#69a84f');
  const rng = ctx.rng;
  const river = water(bin, ctx.root, 0, 0.02, -3, 7, '#3a7d8a');
  river.scale.set(1.5, 1, 0.55);
  const rigs = villagers(ctx, bin, [
    { look: lookFor(3, rng, 'fisher'), x: -3.5, z: 2.5, yaw: Math.PI - 0.4 },
    { look: lookFor(4, rng, 'kid'), x: -2.3, z: 3.4, yaw: Math.PI - 0.5, emote: 'wave' },
  ]);
  const botos = [makeBoto({ phase: 0 }), makeBoto({ phase: 2.4 })];
  botos.forEach((b) => ctx.root.add(b.g));
  const capys = [makeCapybara({ phase: 0 }), makeCapybara({ phase: 2, scale: 0.7 }), makeCapybara({ phase: 4, scale: 0.55 })];
  capys.forEach((c) => ctx.root.add(c.g));
  const coatis = [makeCoati({ phase: 1 }), makeCoati({ phase: 3.5 })];
  coatis.forEach((c) => ctx.root.add(c.g));
  const tree = mergedMesh([
    paint(xform(new THREE.CylinderGeometry(0.13, 0.2, 4.4, 7), -8, 2.2, -4.5), '#6b4a30'),
    paint(xform(ball(1.6, 10, 8), -8, 5.0, -4.5, 1, 0.75, 1), '#3f9142'),
    paint(xform(ball(1.0, 9, 7), -7.0, 4.4, -4.2, 1, 0.7, 1), '#57a83e'),
  ]);
  tree.position.y = H(-8, -4.5);
  ctx.root.add(tree);
  bin.track(tree.geometry);
  const monkeys = [makeMonkey({ phase: 0 }), makeMonkey({ phase: 2 })];
  monkeys[0]!.g.position.set(-8, H(-8, -4.5) + 4.5, -4.5);
  monkeys[1]!.g.position.set(-7.2, H(-8, -4.5) + 4.0, -4.3);
  monkeys.forEach((m) => ctx.root.add(m.g));
  const toucan = makeToucan({});
  toucan.g.position.set(6.5, 3.8, -5);
  ctx.root.add(toucan.g);

  return {
    duration: 20,
    shots: [
      shot(0, 6, V3(-8, 5, 12), V3(-4, 2.4, 8), V3(0, 0.6, -3), V3(0, 0.6, -3)),
      shot(6, 12, V3(4.5, 1.3, 3.5), V3(1, 1.1, 1.5), V3(-2, 0.5, -3.5), V3(-2, 0.8, -3.5)),
      shot(12, 20, V3(-2, 3.4, 11), V3(3, 4.2, 12), V3(0, 1, -2), V3(2.5, 1.2, 2.5)),
    ],
    start() {
      try { ctx.say(rigs[0]!, ctx.phrase.local); } catch { /* decorative */ }
    },
    update(t: number, dt: number) {
      stepRigs(rigs, t, dt, 0);
      // botos porpoise across the river in sequence (highlight every ~7 s)
      botos.forEach((b, i) => {
        const cyc = (t * 0.9 + i * 3.5) % 9;
        const x = -9 + cyc * 2.1;
        const leap = Math.sin(Math.min(1, Math.max(0, (cyc - 3.2) / 1.6)) * Math.PI);
        b.g.position.set(x, 0.1 + leap * 1.7, -3 + Math.sin(cyc) * 0.8);
        b.g.rotation.y = Math.PI / 2;
        b.g.rotation.x = -leap * 0.5;
        b.update(t, dt);
      });
      capys.forEach((c, i) => {
        c.g.position.set(-5 + i * 1.4 + Math.sin(t * 0.25 + i) * 0.8, H(-5 + i * 1.4, 4.5), 4.5);
        c.g.rotation.y = Math.PI / 2 + Math.sin(t * 0.3 + i * 2) * 0.2;
        c.update(t, dt);
      });
      coatis.forEach((c, i) => {
        const x = 8 - ((t * 0.5 + i * 4) % 14);
        c.g.position.set(x, H(x, -5.5), -5.5 + Math.sin(i * 3) * 0.6);
        c.g.rotation.y = -Math.PI / 2;
        c.update(t, dt);
      });
      for (const m of monkeys) m.update(t, dt);
      toucan.update(t, dt);
    },
    dispose() { done(bin, ctx); },
  };
};

// ---------- languages: bossa dusk + grandmother's words + ciranda ----------

export const languagesCircle: SceneBuilder = (ctx: SceneCtx) => {
  const { bin, R, H } = base(ctx, '#7cc243');
  const rng = ctx.rng;
  const guitar = makeDrum('#ffdf00');
  guitar.position.set(-3.4, H(-3.4, -1), -1);
  ctx.root.add(guitar);
  bin.track(guitar.geometry);
  const lantern = makeLanternString(5, 9);
  lantern.castShadow = false;
  lantern.position.set(0, H(0, -4) + 0.4, -4);
  ctx.root.add(lantern);
  bin.track(lantern.geometry);
  const rigs = villagers(ctx, bin, [
    { look: lookFor(5, rng, 'grandma'), x: -2.6, z: -0.6, yaw: 0.6, emote: 'sit' },
    { look: lookFor(6, rng, 'kid'), x: 0.4, z: 0.8, yaw: -2.6, emote: 'sit' },
  ]);
  const troupe = makeTroupe({ count: 7, radius: 4.6, phase: 1 });
  troupe.group.position.set(0, H(0, -3), -3);
  ctx.root.add(troupe.group);
  bin.extra.push(troupe);
  const toucans = [makeToucan({ phase: 0 }), makeToucan({ phase: 2 })];
  toucans[0]!.g.position.set(-6, 4.2, -6);
  toucans[1]!.g.position.set(6.5, 3.6, -5);
  toucans.forEach((m) => ctx.root.add(m.g));

  return {
    duration: 22,
    shots: [
      shot(0, 7, V3(-7, 5, 13), V3(-3, 2.2, 8), V3(0, 1.2, -3), V3(0, 1, -3)),
      shot(7, 14, V3(7, 2.4, 7), V3(3, 1.7, 6), V3(-1, 1, -2), V3(-1.2, 0.9, -1)),
      shot(14, 22, V3(8, 4.5, 9), V3(-8, 4.5, 9), V3(0, 1, -3), V3(0, 1, -3)),
    ],
    start() {
      try { ctx.say(rigs[0]!, 'Saudade!'); } catch { /* decorative */ }
    },
    update(t: number, dt: number) {
      stepRigs(rigs, t, dt, 0);
      troupe.update(t);
      // the ciranda ring drifts while grandma keeps the beat on the drum
      troupe.group.rotation.y = Math.sin(t * 0.18) * 0.35;
      guitar.rotation.y = Math.sin(t * 5) * 0.12;
      for (const m of toucans) m.update(t, dt);
    },
    dispose() { done(bin, ctx); },
  };
};

// ---------- diversity: one long table under lanterns, Pantanal guests ----------

export const diversityTable: SceneBuilder = (ctx: SceneCtx) => {
  const { bin, R, H } = base(ctx, '#8ac36a');
  const rng = ctx.rng;
  const table = makeFeastTable();
  table.position.set(0, H(0, 0), 0);
  ctx.root.add(table);
  bin.track(table.geometry);
  const stall = makeStall('#5a8ac4');
  stall.position.set(-6.5, H(-6.5, -3), -3);
  stall.rotation.y = 0.5;
  ctx.root.add(stall);
  bin.track(stall.geometry);
  {
    const s = makeLanternString(6, 10);
    s.castShadow = false;
    s.position.set(0, H(0, -6) + 0.4, -6);
    ctx.root.add(s);
    bin.track(s.geometry);
  }
  const rigs = villagers(ctx, bin, [
    { look: lookFor(0, rng, 'grandma'), x: -1.6, z: 1.8, yaw: Math.PI },
    { look: lookFor(3, rng, 'fisher'), x: 1.6, z: 1.8, yaw: Math.PI },
    { look: lookFor(5, rng, 'kid'), x: -6.5, z: -1.6, yaw: Math.PI + 0.5 },
  ]);
  const capys = [makeCapybara({ phase: 1 }), makeCapybara({ phase: 3.5, scale: 0.6 })];
  capys.forEach((c) => ctx.root.add(c.g));
  const macaws = [makeMacaw({ phase: 0 }), makeMacaw({ phase: 2.2 })];
  macaws.forEach((m) => ctx.root.add(m.g));
  const jaguar = makeJaguar({});
  jaguar.g.position.set(6, H(6, -4.5), -4.5);
  jaguar.g.rotation.y = 0.35;
  ctx.root.add(jaguar.g);

  return {
    duration: 24,
    shots: [
      shot(0, 7, V3(-10, 6, 14), V3(-5, 2.6, 9), V3(0, 1, 0), V3(0, 1, 0)),
      shot(7, 14, V3(8.5, 1.7, 3.5), V3(6, 1.2, 0.5), V3(3.5, 0.8, -3), V3(5, 0.7, -4.2)),
      shot(14, 24, V3(0, 3.4, 13), V3(-7, 4.4, 11), V3(-1, 1, -2), V3(-6.5, 1.2, -2)),
    ],
    start() {
      try { ctx.say(rigs[2]!, ctx.phrase.local); } catch { /* decorative */ }
    },
    update(t: number, dt: number) {
      stepRigs(rigs, t, dt, 0);
      capys[0]!.g.position.set(5.5 + Math.sin(t * 0.3) * 0.7, H(5.5, 3.5), 3.5);
      capys[0]!.g.rotation.y = Math.PI + Math.sin(t * 0.3) * 0.3;
      capys[1]!.g.position.set(-4.4, H(-4.4, 3.8), 3.8);
      capys[1]!.g.rotation.y = 2.6;
      for (const c of capys) c.update(t, dt);
      // highlight: the macaw pair sweeps low over the table at t=7..11
      const k = THREE.MathUtils.clamp((t - 7) / 4, 0, 1);
      const sweep = Math.sin(k * Math.PI);
      macaws[0]!.g.position.set(-8 + k * 16, 3.4 - sweep * 1.4, -1);
      macaws[1]!.g.position.set(-8 + k * 16, 3.8 - sweep * 1.4, -2);
      for (const m of macaws) m.update(t, dt);
      jaguar.update(t, dt);
      if (t > 15 && t < 15.1) {
        for (const r of rigs) { try { r.playEmote('cheer'); } catch { /* decorative */ } }
      }
    },
    dispose() { done(bin, ctx); },
  };
}
