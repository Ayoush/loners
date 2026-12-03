// People vignettes, third set: sleigh_ride .. rowing_regatta. Vehicle scenes
// set path:'walk' so the whole group (cast + ride) travels; the rider sits on
// the ride by offsetting the root inside the cast.
import * as THREE from 'three';
import { G, M, merged, mat4, glow, pond, puff, rnd, TAU } from './clay.ts';
import type { Maker, CueCtx } from './clay.ts';
import { quad, type Built } from './quad.ts';
import { troupe, steam, burst, flatSea, LOOKS, type Tick, type Own } from './people.ts';

const S = () => G.sph(), L = () => G.low();

export const PEOPLE3: Record<string, (mk: Maker, cx: CueCtx) => Built> = {
  sleigh_ride: (mk, cx) => {
    const base = M(G.box(), 0xc8443a, 1.4, 0.3, 2.6, 0, 0.5, 0);
    const rails = merged('sleighrails', [-0.55, 0.55].map((x) => ({ c: 0xf2b134, g: G.box(), m: mat4(x, 0.15, 0, 0.1, 0.12, 3) })));
    const horse = quad({ coat: 0x9a6538, patch: 0x6e4c2a, len: 2.8, bulk: 0.75, legH: 1.2, legR: 0.16, headR: 0.48, neck: 0.9, ear: 'point', tail: 'rope', gait: 'trot' });
    horse.g.position.set(0, 0, 3.2);
    const snow = puff(60, 0xfbf4e4, 0.24, 0.9);
    for (let i = 0; i < snow.n; i++) {
      snow.pos[i * 3] = rnd(-4, 4);
      snow.pos[i * 3 + 1] = rnd(0, 5);
      snow.pos[i * 3 + 2] = rnd(-4, 4);
    }
    const sn: Tick & Own = {
      dispose: () => snow.dispose(),
      tick(_t: number, dt: number) {
        for (let i = 0; i < 60; i++) {
          snow.pos[i * 3 + 1] -= dt * 1.2;
          if (snow.pos[i * 3 + 1] < 0) snow.pos[i * 3 + 1] = 5;
        }
        snow.pts.geometry.attributes.position.needsUpdate = true;
      },
    };
    const b = troupe(mk, cx, [
      { look: LOOKS.granny!, emote: 'wave', x: -0.35, z: -0.5, ry: 0 },
      { look: LOOKS.kid!, emote: 'cheer', x: 0.35, z: -0.5, ry: 0 },
    ], { props: [base, rails, horse.g, snow.pts], extra: [sn, { tick: (t, dt) => horse.tick(t, dt) }], own: [sn], dur: 13, sfx: 'whoosh', path: 'walk' });
    return b;
  },
  samovar_tea: (mk, cx) => {
    const sam = merged('samovar', [
      { c: 0xc9a24a, g: S(), m: mat4(0, 0.65, 0, 0.3, 0.36, 0.3) },
      { c: 0x8a6a20, g: G.cyl(), m: mat4(0, 0.28, 0, 0.22, 0.15, 0.22) },
      { c: 0x8a6a20, g: L(), m: mat4(0, 1.04, 0, 0.09, 0.11, 0.09) },
      { c: 0xc9a24a, g: G.cyl(), m: mat4(0.32, 0.6, 0, 0.04, 0.25, 0.04, 0, 0, -0.9) },
    ]);
    const table = M(G.box(), 0x8b5a34, 2.4, 0.4, 1.2, 0, 0.2, 0);
    const cups = merged('samcups2', [
      { c: 0xfbf4e4, g: G.cyl(), m: mat4(-0.8, 0.48, 0.3, 0.1, 0.13, 0.1) },
      { c: 0xfbf4e4, g: G.cyl(), m: mat4(-0.4, 0.48, -0.2, 0.1, 0.13, 0.1) },
      { c: 0xfbf4e4, g: G.cyl(), m: mat4(0.9, 0.48, 0.2, 0.1, 0.13, 0.1) },
      { c: 0xc8443a, g: L(), m: mat4(0.5, 0.48, 0.3, 0.12, 0.1, 0.12) },
    ]);
    const st = steam(0, 0.95, 0);
    return troupe(mk, cx, [
      { look: LOOKS.elder!, emote: 'sit', x: 0, z: -1.5, ry: 0 },
      { look: LOOKS.grandma!, emote: 'sit', x: -1.6, z: -0.5, ry: 0.5 },
      { look: LOOKS.girl!, emote: 'sit', x: 1.6, z: -0.5, ry: -0.5 },
    ], { props: [sam, table, cups, st.pts], extra: [st], own: [st], dur: 13 });
  },
  football_kids: (mk, cx) => {
    const goal = merged('fgoal', [
      { c: 0xfbf4e4, g: G.cyl(), m: mat4(-1.2, 0.6, -2.5, 0.07, 1.2, 0.07) },
      { c: 0xfbf4e4, g: G.cyl(), m: mat4(1.2, 0.6, -2.5, 0.07, 1.2, 0.07) },
      { c: 0xfbf4e4, g: G.cyl(), m: mat4(0, 1.2, -2.5, 1.27, 0.07, 0.07, 0, 0, Math.PI / 2) },
      { c: 0xfbf4e4, g: G.cyl(), m: mat4(-1.2, 0.6, -1.6, 0.05, 1.2, 0.05, 0.5, 0, 0) },
      { c: 0xfbf4e4, g: G.cyl(), m: mat4(1.2, 0.6, -1.6, 0.05, 1.2, 0.05, 0.5, 0, 0) },
    ]);
    const ball = M(S(), 0x23395d, 0.2, 0.2, 0.2, 0, 0.2, 1.5);
    const patch = merged('fpatch', [
      { c: 0x7cc243, g: G.disc(), m: mat4(0, 0.04, 0, 3.4, 3.4, 1, -Math.PI / 2, 0, 0) },
    ]);
    let ph = 0;
    const ex: Tick = {
      tick(_t: number, dt: number) {
        ph += dt;
        const k = (ph % 2.4) / 2.4; // striker shoots, keeper dives, ball flies
        ball.position.set(Math.sin(k * 6.28) * 0.6, 0.2 + Math.sin(k * Math.PI) * 0.9, 1.5 - k * 3.8);
      },
    };
    return troupe(mk, cx, [
      { look: LOOKS.kid!, emote: 'cheer', x: 0, z: 1.8, ry: Math.PI },
      { look: LOOKS.boy!, emote: 'wave', x: -2, z: 0.5, ry: 0.7 },
      { look: LOOKS.girl!, emote: 'wave', x: 2, z: 0.2, ry: -0.8 },
    ], { props: [goal, ball, patch], extra: [ex], dur: 12, sfx: 'win' });
  },
  chess_in_park: (mk, cx) => {
    const table = M(G.cyl(), 0x8b5a34, 0.55, 0.5, 0.55, 0, 0.25, 0.4);
    const board = M(G.box(), 0x3a3430, 0.8, 0.06, 0.8, 0, 0.53, 0.4);
    const pieces = merged('chessmen', Array.from({ length: 8 }, (_, i) => ({
      c: i % 2 ? 0x2b2620 : 0xfbf4e4, g: G.cone(),
      m: mat4(-0.27 + (i % 4) * 0.18, 0.64, 0.15 + Math.floor(i / 4) * 0.4, 0.06, 0.17, 0.06),
    })));
    const bench = M(G.box(), 0x6e4c34, 2.6, 0.12, 0.5, 0, 0.45, 2.2);
    const tree = merged('chesstree', [
      { c: 0x6e4c34, g: G.cyl(), m: mat4(-2.6, 0.8, -0.5, 0.16, 1.6, 0.16) },
      { c: 0x2f7d32, g: L(), m: mat4(-2.6, 2, -0.5, 1.1, 0.8, 1) },
    ]);
    return troupe(mk, cx, [
      { look: LOOKS.elder!, emote: 'sit', x: -0.8, z: -0.7, ry: 0.2 },
      { look: LOOKS.fisher!, emote: 'sit', x: 0.8, z: -0.7, ry: -0.2 },
      { look: LOOKS.kid!, emote: 'wave', x: 1.8, z: 0.2, ry: -0.6 },
    ], { props: [table, board, pieces, bench, tree], dur: 13 });
  },
  camel_ride: (mk, cx) => {
    const c1 = quad({ coat: 0xd8a75a, patch: 0xb8894a, len: 3.2, bulk: 0.9, legH: 1.5, legR: 0.18, headR: 0.5, neck: 1.3, ear: 'flop', tail: 'rope', hump: true, muzzle: 0xe8c98a, gait: 'walk' });
    let ph = rnd(0, 6);
    const ex: Tick = {
      tick(t: number, dt: number) {
        ph += dt * 2; // tassels and bells swing as the caravan sways
        c1.tick(t, dt);
        c1.g.position.y = Math.abs(Math.sin(ph * 0.5)) * 0.06;
      },
    };
    const b = troupe(mk, cx, [
      { look: LOOKS.fisher!, emote: 'sit', x: 0, y: 2.55, z: 0, ry: 0 },
      { look: LOOKS.sailor!, emote: 'wave', x: 1.9, z: 2.2, ry: 0.4, speed: 1.5 },
      { look: LOOKS.boy!, emote: 'wave', x: -1.7, z: 1.6, ry: -0.4, speed: 1.5 },
    ], { props: [c1.g], extra: [ex], dur: 14, sfx: 'whoosh', path: 'walk' });
    return b;
  },
  surf_lesson: (mk, cx) => {
    const board = M(G.box(), 0xf2b134, 0.55, 0.09, 2, -1.2, 0.15, 0.5);
    const sea = pond(4.5);
    const flag = M(G.box(), 0xc8443a, 0.5, 0.3, 0.03, 2.6, 1.9, -1.5);
    const pole = M(G.cyl(), 0x8b5a34, 0.04, 1.9, 0.04, 2.35, 0.95, -1.5);
    let ph = 0;
    const ex: Tick = {
      tick(_t: number, dt: number) {
        ph += dt * 1.6;
        board.position.y = 0.15 + Math.sin(ph) * 0.09;
        board.rotation.z = Math.sin(ph * 0.8) * 0.09;
        flag.rotation.y = Math.sin(ph * 1.4) * 0.4;
      },
    };
    return troupe(mk, cx, [
      { look: LOOKS.girl!, emote: 'cheer', x: -1.2, z: 0.5, ry: 0.5 },
      { look: LOOKS.boy!, emote: 'sit', x: 1.4, z: -0.6, ry: -0.5 },
      { look: LOOKS.sailor!, emote: 'wave', x: 2.6, z: 0.8, ry: -1 },
    ], { props: [board, sea, flag, pole], extra: [ex], dur: 12, sfx: 'whoosh' });
  },
  beach_lifeguards: (mk, cx) => {
    const tower = merged('lifetower', [
      { c: 0x8b5a34, g: G.cyl(), m: mat4(-0.5, 0.7, -1.5, 0.08, 1.4, 0.08) },
      { c: 0x8b5a34, g: G.cyl(), m: mat4(0.5, 0.7, -1.5, 0.08, 1.4, 0.08) },
      { c: 0xfbf4e4, g: G.box(), m: mat4(0, 1.8, -1.5, 1.5, 0.9, 1.2) },
      { c: 0xc8443a, g: G.box(), m: mat4(0, 2.32, -1.5, 1.7, 0.12, 1.4) },
    ]);
    const pole = M(G.cyl(), 0x8b5a34, 0.04, 1.8, 0.04, 1.4, 0.9, 0.8);
    const flag = M(G.box(), 0xc8443a, 0.55, 0.32, 0.03, 1.7, 1.65, 0.8);
    const buoy = M(S(), 0xf2b134, 0.3, 0.3, 0.3, -1.6, 0.2, 0.8);
    let ph = 0;
    const ex: Tick = {
      tick(_t: number, dt: number) {
        ph += dt * 4;
        flag.rotation.y = Math.sin(ph) * 0.4;
        buoy.position.y = 0.2 + Math.sin(ph * 0.5) * 0.08;
      },
    };
    return troupe(mk, cx, [
      { look: LOOKS.sailor!, emote: 'wave', x: 0, z: 0.2, ry: 0 },
      { look: LOOKS.girl!, emote: 'wave', x: -1.4, z: 1, ry: 0.5 },
      { look: LOOKS.boy!, emote: 'cheer', x: 1.2, z: 1.4, ry: -0.4 },
    ], { props: [tower, pole, flag, buoy], extra: [ex], dur: 13, sfx: 'join' });
  },
  cyclists: (mk, cx) => {
    const dz = [0, 0.4, 0];
    // all six wheels spin together as one mesh; all three frames are one mesh
    const wheels = merged('cycwheels', [-1.8, 0, 1.8].map((x, i) => [-0.9, 0.9].map((z) => (
      { c: 0x2b2620, g: G.torus(), m: mat4(x, 0.42, (dz[i] ?? 0) + z, 0.42, 0.42, 0.42) }
    ))).flat());
    const frames = merged('cycframes', [-1.8, 0, 1.8].map((x, i) => ([
      { c: 0xd63e2f, g: G.box(), m: mat4(x, 0.55, dz[i] ?? 0, 0.08, 0.08, 1.9) },
      { c: 0x2b2620, g: G.box(), m: mat4(x, 0.95, (dz[i] ?? 0) - 0.4, 0.3, 0.08, 0.3) },
    ])).flat());
    let ph = 0;
    const ex: Tick = {
      tick(_t: number, dt: number) {
        ph += dt * 9; // rolling bob; the walk path carries the group forward
        const b = Math.abs(Math.sin(ph)) * 0.05;
        wheels.position.y = b;
        frames.position.y = b;
      },
    };
    return troupe(mk, cx, [
      { look: LOOKS.fisher!, emote: 'wave', x: -1.8, y: 0.55, z: 0.2, ry: 0 },
      { look: LOOKS.girl!, emote: 'wave', x: 0, y: 0.55, z: 0.6, ry: 0 },
      { look: LOOKS.boy!, emote: 'wave', x: 1.8, y: 0.55, z: 0.2, ry: 0 },
    ], { props: [wheels, frames], extra: [ex], dur: 12, sfx: 'whoosh', path: 'walk' });
  },
  red_bus: (mk, cx) => {
    const body = M(G.box(), 0xc8443a, 2.3, 1.7, 5.2, 0, 1.2, 0);
    const win = M(G.box(), 0x9fd8ff, 2.34, 0.55, 4.6, 0, 1.65, 0);
    const stripe = M(G.box(), 0xfbf4e4, 2.34, 0.14, 4.6, 0, 1.1, 0);
    const wheels = merged('buswheels', [-1.7, 1.7].map((z) => [-1.05, 1.05].map((x) =>
      ({ c: 0x2b2620, g: G.cyl(), m: mat4(x, 0.35, z, 0.35, 0.2, 0.35, 0, 0, Math.PI / 2) }))).flat());
    const steps = merged('bussteps', [
      ...[-1.35, 1.35].map((x) => (
        { c: 0x8b5a34, g: G.box(), m: mat4(x, 0.45, 0.8, 0.4, 0.1, 1.2) }
      )),
      { c: 0x8b5a34, g: G.box(), m: mat4(0, 0.45, -2.9, 0.9, 0.1, 0.5) },
    ]);
    let ph = 0;
    const ex: Tick = {
      tick(_t: number, dt: number) {
        ph += dt;
        body.position.y = 1.2 + Math.sin(ph * 5) * 0.03;
        win.position.y = 1.65 + Math.sin(ph * 5) * 0.03;
        stripe.position.y = 1.1 + Math.sin(ph * 5) * 0.03;
      },
    };
    // kids lean out of the windows, standing on the side steps
    return troupe(mk, cx, [
      { look: LOOKS.kid!, emote: 'wave', x: -1.4, y: 0.5, z: 0.8, ry: -Math.PI / 2 },
      { look: LOOKS.girl!, emote: 'wave', x: 1.4, y: 0.5, z: 0.8, ry: Math.PI / 2 },
      { look: LOOKS.boy!, emote: 'wave', x: 0, y: 0.5, z: -2.95, ry: Math.PI },
    ], { props: [body, win, stripe, wheels, steps], extra: [ex], dur: 13, sfx: 'whoosh', path: 'walk' });
  },
  tram: (mk, cx) => {
    const body = M(G.box(), 0x2f8d6a, 2, 1.5, 4.6, 0, 1.15, 0);
    const win = M(G.box(), 0x9fd8ff, 2.04, 0.45, 4, 0, 1.6, 0);
    const wheels = merged('tramwheels', [-1.5, 1.5].map((z) => ({ c: 0x2b2620, g: G.cyl(), m: mat4(0, 0.3, z, 1.6, 0.25, 0.25, 0, 0, Math.PI / 2) })));
    const pole = M(G.cyl(), 0x2b2620, 0.04, 1.3, 0.04, 0, 2.5, 0);
    const lamp = M(S(), 0xffc94a, 0.14, 0.16, 0.14, 0, 2.2, 2.2);
    lamp.material = glow(0xffc94a, 1);
    const steps = merged('tramsteps', [
      ...[-1.2, 1.2].map((x) => (
        { c: 0x8b5a34, g: G.box(), m: mat4(x, 0.45, 0.8, 0.4, 0.1, 1.2) }
      )),
      { c: 0x8b5a34, g: G.box(), m: mat4(0, 0.45, 2.55, 0.9, 0.1, 0.5) },
    ]);
    return troupe(mk, cx, [
      { look: LOOKS.elder!, emote: 'wave', x: -1.25, y: 0.5, z: 0.8, ry: -Math.PI / 2 },
      { look: LOOKS.girl!, emote: 'wave', x: 1.25, y: 0.5, z: 0.8, ry: Math.PI / 2 },
      { look: LOOKS.fisher!, emote: 'wave', x: 0, y: 0.5, z: 2.6, ry: 0 },
    ], {
      props: [body, win, wheels, pole, lamp, steps], dur: 13, sfx: 'whoosh', path: 'walk',
      own: [{ dispose: () => (lamp.material as THREE.Material).dispose() }],
    });
  },
  train: (mk, cx) => {
    const engine = merged('traineng', [
      { c: 0x23395d, g: G.box(), m: mat4(0, 1, 2.2, 1.6, 1.4, 2.4) },
      { c: 0x2b2620, g: G.cyl(), m: mat4(0, 2, 3, 0.18, 0.7, 0.18) },
      { c: 0xf2b134, g: G.cyl(), m: mat4(0, 1, 3.45, 0.3, 0.2, 0.3, Math.PI / 2, 0, 0) },
      { c: 0x9fd8ff, g: G.box(), m: mat4(0, 1.3, 2.2, 1.64, 0.4, 1.6) },
    ]);
    const cars = merged('traincars', [
      { c: 0xd9762b, g: G.box(), m: mat4(0, 0.9, -0.4, 1.6, 1.2, 2.2) },
      { c: 0x9fd8ff, g: G.box(), m: mat4(0, 1.1, -0.4, 1.64, 0.3, 1.8) },
      { c: 0x2f8d6a, g: G.box(), m: mat4(0, 0.9, -2.8, 1.6, 1.2, 2.2) },
      { c: 0x9fd8ff, g: G.box(), m: mat4(0, 1.1, -2.8, 1.64, 0.3, 1.8) },
    ]);
    const st = steam(0, 2.4, 3);
    const steps = merged('trainsteps', [-0.4, -2.8].map((z) => [-1, 1].map((x) => (
      { c: 0x8b5a34, g: G.box(), m: mat4(x * 0.95, 0.4, z, 0.35, 0.1, 0.8) }
    ))).flat());
    let ph = 0;
    const ex: Tick = {
      tick(t: number, dt: number) {
        ph += dt * 8;
        engine.position.y = Math.sin(ph) * 0.03;
        st.tick(t, dt);
      },
    };
    // kids lean out of the carriage doors, standing on the side steps
    return troupe(mk, cx, [
      { look: LOOKS.sailor!, emote: 'wave', x: -1, y: 0.45, z: -0.4, ry: -Math.PI / 2 },
      { look: LOOKS.girl!, emote: 'wave', x: 1, y: 0.45, z: -0.4, ry: Math.PI / 2 },
      { look: LOOKS.kid!, emote: 'wave', x: 1, y: 0.45, z: -2.8, ry: Math.PI / 2 },
    ], { props: [engine, cars, steps, st.pts], extra: [ex], own: [st], dur: 14, sfx: 'whoosh', path: 'walk' });
  },
  fireworks: (mk, cx) => {
    const f1 = burst(36, 0xf2b134, 6), f2 = burst(36, 0x7fe3dc, 7), f3 = burst(36, 0xd63e5a, 5.5);
    f2.pts.position.set(3.5, 0, -2);
    f3.pts.position.set(-3.5, 0, -2);
    return troupe(mk, cx, [
      { look: LOOKS.kid!, emote: 'cheer', x: -1.2, z: 1.4, ry: Math.PI },
      { look: LOOKS.girl!, emote: 'cheer', x: 0.2, z: 1.7, ry: Math.PI },
      { look: LOOKS.boy!, emote: 'wave', x: 1.5, z: 1.4, ry: Math.PI },
    ], { props: [f1.pts, f2.pts, f3.pts], extra: [f1, f2, f3], own: [f1, f2, f3], dur: 12, sfx: 'win' });
  },
  rowing_regatta: (mk, cx) => {
    // hull + trim stripe are one shell that bobs as one
    const hull = merged('regattahull', [
      { c: 0xfbf4e4, g: G.box(), m: mat4(0, 0.3, 0, 1.2, 0.4, 4.2) },
      { c: 0xd63e2f, g: G.box(), m: mat4(0, 0.52, 0, 1.24, 0.1, 4.2) },
    ]);
    const sea = flatSea(5.5);
    const oarL = M(G.cyl(), 0x8b5a34, 0.045, 2.4, 0.045, 0, 0, 0);
    const oarR = M(G.cyl(), 0x8b5a34, 0.045, 2.4, 0.045, 0, 0, 0);
    let ph = 0;
    const ex: Tick = {
      tick(_t: number, dt: number) {
        ph += dt * 2.8; // the crew rows as one
        const a = Math.sin(ph) * 0.5;
        oarL.position.set(-1.1, 0.7, 0);
        oarL.rotation.set(a, 0, 1.1);
        oarR.position.set(1.1, 0.7, 0);
        oarR.rotation.set(-a, 0, -1.1);
        hull.position.y = Math.sin(ph * 0.5) * 0.06;
      },
    };
    return troupe(mk, cx, [
      { look: LOOKS.sailor!, emote: 'sit', x: -0.4, z: 1.2, ry: 0 },
      { look: LOOKS.fisher!, emote: 'sit', x: 0.4, z: 0, ry: 0 },
      { look: LOOKS.boy!, emote: 'sit', x: -0.4, z: -1.2, ry: 0 },
    ], { props: [hull, sea, oarL, oarR], extra: [ex], dur: 13, sfx: 'join' });
  },
};
