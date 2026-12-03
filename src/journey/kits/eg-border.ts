// Egypt border post: a friendly checkpoint in red, white and black with a
// smiling officer, and the passport stamp moment (close-up, ink burst, thump).
import * as THREE from 'three';
import type { SceneBuilder, SceneCtx, StagedScene } from '../kit-types.ts';
import type { CharacterRig } from '../../contract.ts';
import {
  Baker, G, V3, addCrowd, glow, mv, orbit, solid, stageScene,
} from './eg-clay.ts';
import { makeGoat, type Animal } from './eg-animals.ts';

interface Cast {
  rigs: CharacterRig[];
  animals: Animal[];
  own: THREE.Object3D[];
  geo: THREE.BufferGeometry[];
  mat: THREE.Material[];
}

export const egBorder: SceneBuilder = (ctx: SceneCtx): StagedScene => {
  const cast: Cast = { rigs: [], animals: [], own: [], geo: [], mat: [] };
  const H = (x: number, z: number): number => ctx.heightAt(x, z);

  // Booth in Egyptian colours, barrier arm, flag, lantern.
  const s = new Baker(solid());
  s.add(G.box, '#f3e6cf', 4, H(4, -4) + 1.3, -4, 0, -0.2, 0, 2.6, 2.6, 2.2);
  s.add(G.box, '#c8443a', 4, H(4, -4) + 2.85, -4, 0, -0.2, 0, 3.0, 0.35, 2.6);
  s.add(G.box, '#7fb8c9', 4, H(4, -4) + 1.5, -2.85, 0, -0.2, 0, 1.4, 1.0, 0.12); // window
  s.add(G.box, '#5a3a22', 4, H(4, -4) + 0.55, -2.8, 0, -0.2, 0, 1.4, 0.12, 0.3); // counter
  // Flag: red / white / black stripes on a pole.
  s.add(G.cyl, '#8a8a8a', -2, H(-2, -5) + 2.2, -5, 0, 0, 0, 0.08, 4.4, 0.08);
  s.add(G.box, '#ce1126', -0.9, H(-2, -5) + 3.9, -5, 0, 0, 0, 1.9, 0.4, 0.06);
  s.add(G.box, '#fbf4e4', -0.9, H(-2, -5) + 3.5, -5, 0, 0, 0, 1.9, 0.4, 0.06);
  s.add(G.box, '#222222', -0.9, H(-2, -5) + 3.1, -5, 0, 0, 0, 1.9, 0.4, 0.06);
  // Barrier arm (lifts at the end).
  const arm = new Baker(solid());
  arm.add(G.box, '#fbf4e4', 0, 0, 0, 0, 0, 0, 3.4, 0.16, 0.16);
  arm.add(G.box, '#c8443a', -0.8, 0, 0, 0, 0, 0, 0.8, 0.17, 0.17);
  arm.add(G.box, '#c8443a', 0.8, 0, 0, 0, 0, 0, 0.8, 0.17, 0.17);
  const armMesh = arm.build();
  armMesh.position.set(-1, H(-1, 1.5) + 1.1, 1.5);
  ctx.root.add(armMesh);
  cast.own.push(armMesh);
  cast.geo.push(armMesh.geometry as THREE.BufferGeometry);
  const smesh = s.build();
  ctx.root.add(smesh);
  cast.own.push(smesh);
  cast.geo.push(smesh.geometry as THREE.BufferGeometry);
  // Warm lantern over the counter.
  const g = new Baker(glow());
  g.add(G.sphere, '#ffdf9a', 4, H(4, -4) + 2.5, -2.9, 0, 0, 0, 0.2);
  const gmesh = g.build(false);
  ctx.root.add(gmesh);
  cast.own.push(gmesh);
  cast.geo.push(gmesh.geometry as THREE.BufferGeometry);
  // Passport on the counter + the rubber stamp.
  const pgeo = new THREE.BoxGeometry(0.9, 0.12, 1.2);
  cast.geo.push(pgeo);
  const pmat = new THREE.MeshStandardMaterial({ color: '#23395d', roughness: 0.7 });
  cast.mat.push(pmat);
  const passport = new THREE.Mesh(pgeo, pmat);
  passport.position.set(4, H(4, -4) + 1.28, -2.8);
  passport.rotation.y = -0.2;
  ctx.root.add(passport);
  cast.own.push(passport);
  const stBaker = new Baker(solid());
  stBaker.add(G.cyl, '#8a5a34', 0, 0.25, 0, 0, 0, 0, 0.22, 0.25, 0.22);
  stBaker.add(G.box, '#c8443a', 0, 0.05, 0, 0, 0, 0, 0.5, 0.16, 0.5);
  const stamp = stBaker.build();
  stamp.position.set(4, H(4, -4) + 3.0, -2.8);
  ctx.root.add(stamp);
  cast.own.push(stamp);
  cast.geo.push(stamp.geometry as THREE.BufferGeometry);
  // Ink burst ring on the page.
  const igeo = new THREE.CircleGeometry(0.3, 16);
  cast.geo.push(igeo);
  const imat = new THREE.MeshBasicMaterial({ color: '#c8443a', transparent: true, opacity: 0, side: THREE.DoubleSide });
  cast.mat.push(imat);
  const ink = new THREE.Mesh(igeo, imat);
  ink.rotation.x = -Math.PI / 2;
  ink.position.set(4, H(4, -4) + 1.36, -2.8);
  ctx.root.add(ink);
  cast.own.push(ink);

  // The officer + waiting travellers + two goats.
  cast.rigs = addCrowd(ctx, [
    { x: 4, z: -5.4, ry: 0, base: 'sailor', coat: '#fbf4e4' }, // the officer
    { x: 0.5, z: 0.5, ry: 0.4 }, { x: 2, z: 1.2, ry: -0.3, base: 'kid' },
    { x: -2.5, z: 1.5, ry: 0.8, base: 'grandma' },
  ]);
  for (const [gx, gz, gs] of [[-5, -1, 1], [-6, -0.4, 0.55]] as const) {
    const goat = makeGoat(gs, gs < 1 ? '#c9b896' : '#e8e0cc');
    goat.group.position.set(gx, H(gx, gz), gz);
    ctx.root.add(goat.group);
    cast.animals!.push(goat);
  }

  const dur = 18;
  let stamped = false, celebrated = false;
  const dispose = (): void => {
    for (const r of cast.rigs ?? []) { ctx.root.remove(r.root); r.dispose(); }
    for (const a of cast.animals ?? []) { ctx.root.remove(a.group); a.dispose(); }
    for (const o of cast.own ?? []) ctx.root.remove(o);
    for (const gg of cast.geo ?? []) gg.dispose();
    for (const m of cast.mat ?? []) m.dispose();
  };
  return stageScene(dur, [
    mv(0, 6, V3(-10, 3, 9), V3(-3, 2.6, 6), V3(2, 1.5, -4), V3(3.5, 1.4, -4)),
    // The stamp moment: a true close-up, rack tighter as it lands.
    mv(6, 12, V3(5.5, 2.6, 0.5), V3(4.6, 1.9, -1.2), V3(4, 1.3, -2.8), V3(4, 1.3, -2.8), 55, 42),
    orbit(12, 18, 1, 1.6, -1, 11, 2.4, 4.2, 4.5),
  ], () => {
    cast.rigs![0]!.playEmote('wave');
    ctx.say(cast.rigs![0]!, ctx.phrase.local, 4);
  }, (t, dt) => {
    if (t > 8 && !stamped) { // THUMP: the stamp lands, ink bursts
      stamped = true;
      ctx.sound('stamp');
      cast.rigs![0]!.playEmote('cheer');
    }
    const k = Math.min(1, Math.max(0, (t - 6.5) / 1.6));
    stamp.position.y = H(4, -4) + 3.0 - k * 1.55;
    if (stamped) {
      const bt = t - 8;
      imat.opacity = Math.max(0, 0.95 - bt * 0.5);
      ink.scale.setScalar(1 + Math.min(1, bt * 3) * 0.9);
      if (t > 12 && !celebrated) {
        celebrated = true;
        for (const r of cast.rigs!.slice(1)) r.playEmote('cheer');
      }
      if (celebrated) armMesh.rotation.z = Math.min(1.1, armMesh.rotation.z + dt * 1.2);
    }
    for (const r of cast.rigs!) r.update(t, dt, 0);
    for (const a of cast.animals!) a.update(t, dt);
  }, dispose);
};
