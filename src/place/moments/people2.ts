// People vignettes, second set: dragon_dance .. ballet. Groups of 3 villagers
// via troupe() (see people.ts); props merged, bubble says the local phrase.
import * as THREE from 'three';
import { G, M, merged, mat4, glow, pond, puff, rnd, TAU } from './clay.ts';
import type { Maker, CueCtx } from './clay.ts';
import { quad, type Built } from './quad.ts';
import { troupe, steam, burst, marketStall, boatHull, flatSea, stallGoods, LOOKS, type Tick, type Own } from './people.ts';

const S = () => G.sph(), L = () => G.low();

export const PEOPLE2: Record<string, (mk: Maker, cx: CueCtx) => Built> = {
  dragon_dance: (mk, cx) => {
    const head = merged('dragonhead', [
      { c: 0xd63e2f, g: S(), m: mat4(0, 0, 0, 0.72, 0.72, 0.85) },
      { c: 0xf2b134, g: G.cone(), m: mat4(-0.36, 0.85, 0, 0.2, 0.6, 0.2) },
      { c: 0xf2b134, g: G.cone(), m: mat4(0.36, 0.85, 0, 0.2, 0.6, 0.2) },
      { c: 0xfbf4e4, g: S(), m: mat4(-0.26, 0.18, 0.66, 0.13, 0.13, 0.13) },
      { c: 0xfbf4e4, g: S(), m: mat4(0.26, 0.18, 0.66, 0.13, 0.13, 0.13) },
    ]);
    const cols = [0xd63e2f, 0xf2b134, 0x2f8d6a, 0xd63e2f];
    const segs = cols.map((c) => M(S(), c, 0.62, 0.62, 0.78));
    let ph = 0;
    const ex: Tick = {
      tick(_t: number, dt: number) {
        ph += dt * 2.4; // the dragon weaves over the dancers' heads
        [...segs, head].forEach((s, i) => {
          s.position.set(Math.sin(ph + i * 0.8) * 1, 2 + Math.sin(ph * 1.3 + i) * 0.4, 1.2 - i * 1.2);
          s.rotation.y = Math.cos(ph + i * 0.8) * 0.5;
        });
      },
    };
    return troupe(mk, cx, [
      { look: LOOKS.drummer!, emote: 'dance', x: -1.4, z: 0.4 },
      { look: LOOKS.girl!, emote: 'dance', x: 0, z: 0.6 },
      { look: LOOKS.boy!, emote: 'dance', x: 1.4, z: 0.4 },
    ], { props: [...segs, head], extra: [ex], dur: 13, sfx: 'win' });
  },
  bread_oven: (mk, cx) => {
    // dome + dark mouth are one static oven; table + loaves one static bench
    const dome = merged('bovendome', [
      { c: 0x9a7a5e, g: S(), m: mat4(-2, 0, -1, 1.5, 1.1, 1.5) },
      { c: 0x3a2c22, g: G.box(), m: mat4(-2, 0.3, 0.45, 0.7, 0.5, 0.2) },
    ]);
    const fire = M(S(), 0xff7a2a, 0.45, 0.32, 0.18, -2, 0.28, 0.5);
    fire.material = glow(0xff7a2a, 1.3);
    const bench = merged('breads2', [
      { c: 0x8b5a34, g: G.box(), m: mat4(1.2, 0.25, 0.9, 2, 0.5, 0.9) },
      ...[0, 1, 2, 3].map((i) => ({ c: 0xe8c98a, g: L(), m: mat4(0.5 + i * 0.5, 0.55, 0.9, 0.22, 0.09, 0.22) })),
    ]);
    const peel = M(G.box(), 0xa0714a, 0.08, 0.06, 1.6, -0.9, 0.8, 0.2);
    peel.rotation.y = 0.5;
    let ph = 0;
    const ex: Tick = {
      tick(_t: number, dt: number) {
        ph += dt;
        fire.scale.setScalar(1 + Math.sin(ph * 7) * 0.12);
        peel.rotation.y = 0.5 + Math.sin(ph * 1.2) * 0.2; // baker slides the peel
      },
    };
    return troupe(mk, cx, [
      { look: LOOKS.grandma!, emote: 'sit', x: -0.9, z: 1.6, ry: 0.4 },
      { look: LOOKS.girl!, emote: 'wave', x: 1.2, z: 0.2, ry: -0.5 },
      { look: LOOKS.kid!, emote: 'sit', x: 2.4, z: 1.4, ry: -0.4 },
    ], { props: [dome, fire, bench, peel], extra: [ex], own: [{ dispose: () => (fire.material as THREE.Material).dispose() }], dur: 13 });
  },
  fishing_boats_return: (mk, cx) => {
    const b1 = boatHull(0x2a6fd6);
    b1.position.set(-3, 0, -2.5);
    b1.rotation.y = 0.4;
    const b2 = boatHull(0xd9762b);
    b2.position.set(2.8, 0, -3);
    b2.rotation.y = -0.5;
    const sea = flatSea(7);
    const nets = merged('fishnets', [
      { c: 0xd8c8a8, g: G.box(), m: mat4(-1.2, 0.15, 1.6, 1.2, 0.3, 0.8) },
      { c: 0x7cc243, g: L(), m: mat4(-1.2, 0.4, 1.6, 0.25, 0.2, 0.25) },
      { c: 0x7cc243, g: L(), m: mat4(-0.7, 0.38, 1.8, 0.2, 0.18, 0.2) },
      { c: 0x1673c9, g: L(), m: mat4(1.2, 0.15, 1.8, 0.3, 0.25, 0.3) },
    ]);
    const baskets = merged('fishbaskets', [
      { c: 0xa0714a, g: G.cyl(), m: mat4(-0.2, 0.25, 1.2, 0.3, 0.4, 0.3) },
      { c: 0xa0714a, g: G.cyl(), m: mat4(2, 0.25, 1.4, 0.3, 0.4, 0.3) },
    ]);
    let ph = 0;
    const ex: Tick = {
      tick(_t: number, dt: number) {
        ph += dt;
        b1.position.y = Math.sin(ph * 1.2) * 0.12;
        b2.position.y = Math.sin(ph * 1.2 + 2) * 0.12;
      },
    };
    return troupe(mk, cx, [
      { look: LOOKS.fisher!, emote: 'wave', x: -1.2, z: 2.6, ry: -0.2 },
      { look: LOOKS.sailor!, emote: 'wave', x: 1.2, z: 2.6, ry: 0.2 },
      { look: LOOKS.boy!, emote: 'cheer', x: 0, z: 3.3, ry: 0 },
    ], { props: [b1, b2, sea, nets, baskets], extra: [ex], dur: 13, sfx: 'whoosh' });
  },
  felucca_sail: (mk, cx) => {
    const hull = boatHull(0xfbf4e4, 3.6);
    const mast = M(G.cyl(), 0x8b5a34, 0.08, 3.8, 0.08, 0, 2.2, 0);
    const sail = M(G.cone(), 0xfbf4e4, 1.7, 3.2, 0.08, 0, 2.6, -0.4);
    sail.rotation.x = 0.18;
    const lamp = M(S(), 0xffc94a, 0.18, 0.22, 0.18, 0, 1.6, 1.2);
    lamp.material = glow(0xffc94a, 1.2);
    const sea = flatSea(6);
    let ph = 0;
    const ex: Tick = {
      tick(_t: number, dt: number) {
        ph += dt * 0.6;
        sail.rotation.z = Math.sin(ph) * 0.06;
        lamp.position.y = 1.6 + Math.sin(ph * 2) * 0.05;
      },
    };
    return troupe(mk, cx, [
      { look: LOOKS.sailor!, emote: 'wave', x: -1.2, z: -1.8, ry: 0.3 },
      { look: LOOKS.fisher!, emote: 'sit', x: 1.2, z: -1.6, ry: -0.3 },
      { look: LOOKS.girl!, emote: 'wave', x: 0, z: -2.6, ry: 0 },
    ], { props: [hull, mast, sail, lamp, sea], extra: [ex], own: [{ dispose: () => (lamp.material as THREE.Material).dispose() }], dur: 13, sfx: 'whoosh' });
  },
  hot_air_balloons: (mk, cx) => {
    const mk2 = (c: number, x: number): THREE.Group => {
      // envelope + stripes + basket merged: the whole balloon lifts as one
      const m = merged(`balloon${c}`, [
        { c, g: S(), m: mat4(0, 2.6, 0, 1.3, 1.5, 1.3) },
        ...[0, 1, 2].map((i) => {
          const a = (i / 3) * TAU;
          return { c: 0xfbf4e4, g: S(), m: mat4(Math.cos(a) * 1.05, 2.6, Math.sin(a) * 1.05, 0.28, 1.1, 0.28) };
        }),
        { c: 0x8b5a34, g: G.box(), m: mat4(0, 0.6, 0, 0.6, 0.5, 0.6) },
        { c: 0x8b5a34, g: G.cyl(), m: mat4(-0.2, 1.5, 0, 0.03, 1.2, 0.03) },
        { c: 0x8b5a34, g: G.cyl(), m: mat4(0.2, 1.5, 0, 0.03, 1.2, 0.03) },
      ]);
      const grp = new THREE.Group();
      grp.add(m);
      grp.position.set(x, 0, -3.5);
      return grp;
    };
    const a = mk2(0xd63e5a, -3), b = mk2(0xf2b134, 0), cc = mk2(0x2a6fd6, 3);
    let ph = 0;
    const ex: Tick = {
      tick(_t: number, dt: number) {
        ph += dt * 0.35; // highlight: the three balloons lift off one by one
        a.position.y = Math.max(0, Math.min(1, ph)) * 3;
        b.position.y = Math.max(0, Math.min(1, ph - 0.5)) * 4;
        cc.position.y = Math.max(0, Math.min(1, ph - 1)) * 3.4;
      },
    };
    return troupe(mk, cx, [
      { look: LOOKS.girl!, emote: 'wave', x: -1.2, z: 1.6, ry: Math.PI },
      { look: LOOKS.boy!, emote: 'cheer', x: 0.2, z: 1.9, ry: Math.PI },
      { look: LOOKS.elder!, emote: 'wave', x: 1.5, z: 1.6, ry: Math.PI },
    ], { props: [a, b, cc], extra: [ex], dur: 14, sfx: 'whoosh' });
  },
  capoeira_circle: (mk, cx) => {
    const drum = M(G.cyl(), 0xd9762b, 0.36, 0.5, 0.36, 0, 0.3, -2.2);
    const drumTop = M(G.cyl(), 0xfbf4e4, 0.37, 0.06, 0.37, 0, 0.58, -2.2);
    const mat1 = M(G.cyl(), 0xe8d9b0, 2.6, 0.05, 2.6, 0, 0.03, 0);
    let ph = 0;
    const ex: Tick = {
      tick(t: number, dt: number) {
        ph += dt * 6;
        drum.position.y = 0.3 + Math.max(0, Math.sin(ph)) * 0.08;
        drumTop.position.y = 0.58 + Math.max(0, Math.sin(ph)) * 0.08;
        // the two players circle each other while the drummer keeps time
        const a = t * 0.9;
        void a;
      },
    };
    return troupe(mk, cx, [
      { look: LOOKS.sailor!, emote: 'dance', x: -0.9, z: 0.6, ry: 1.2 },
      { look: LOOKS.boy!, emote: 'dance', x: 0.9, z: 0.6, ry: -1.2 },
      { look: LOOKS.drummer!, emote: 'sit', x: 0, z: -2.9, ry: 0 },
    ], { props: [drum, drumTop, mat1], extra: [ex], dur: 12, sfx: 'win', spin: 0.9 });
  },
  picnic: (mk, cx) => {
    const blanket = M(G.box(), 0xd63e5a, 2.6, 0.06, 2.2, 0, 0.03, 0.6);
    const basket = M(G.box(), 0xa0714a, 0.55, 0.4, 0.4, -0.7, 0.26, 0.6);
    const food = merged('picnicfood', [
      { c: 0xf2b134, g: L(), m: mat4(0.4, 0.16, 0.4, 0.17, 0.13, 0.17) },
      { c: 0xd63e2f, g: L(), m: mat4(0.7, 0.16, 0.8, 0.15, 0.15, 0.15) },
      { c: 0xfbf4e4, g: L(), m: mat4(0.1, 0.14, 0.9, 0.19, 0.11, 0.19) },
      { c: 0x7cc243, g: L(), m: mat4(-0.2, 0.16, 0.5, 0.15, 0.12, 0.15) },
    ]);
    const tree = merged('picnictree', [
      { c: 0x6e4c34, g: G.cyl(), m: mat4(3.2, 1, -1, 0.2, 2, 0.2) },
      { c: 0x2f7d32, g: L(), m: mat4(3.2, 2.4, -1, 1.3, 0.9, 1.1) },
    ]);
    let ph = 0;
    const ex: Tick = {
      tick(_t: number, dt: number) {
        ph += dt * 0.8; // a lazy afternoon: crumbs drift, shade sways
        tree.rotation.z = Math.sin(ph) * 0.02;
      },
    };
    return troupe(mk, cx, [
      { look: LOOKS.girl!, emote: 'sit', x: -0.8, z: -0.9, ry: 0.4 },
      { look: LOOKS.boy!, emote: 'sit', x: 0.8, z: -0.9, ry: -0.4 },
      { look: LOOKS.granny!, emote: 'sit', x: 0, z: -1.8, ry: 0 },
    ], { props: [blanket, basket, food, tree], extra: [ex], dur: 12 });
  },
  drum_circle: (mk, cx) => {
    const cols = [0xd63e2f, 0xf2b134, 0x2f8d6a];
    // skin baked into each drum so the whole drum bounces as one mesh
    const drums = cols.map((c, i) => {
      const d = merged(`drum${c}`, [
        { c, g: G.cyl(), m: mat4(0, 0.28, 0, 0.38, 0.55, 0.38) },
        { c: 0xfbf4e4, g: G.cyl(), m: mat4(0, 0.58, 0, 0.39, 0.06, 0.39) },
      ]);
      const a = (i / 3) * TAU + 0.5;
      d.position.set(Math.cos(a) * 1.9, 0, Math.sin(a) * 1.9);
      return d;
    });
    let ph = 0;
    const ex: Tick = {
      tick(_t: number, dt: number) {
        ph += dt * 6;
        drums.forEach((d, i) => { d.position.y = Math.max(0, Math.sin(ph + i * 2.1)) * 0.09; });
      },
    };
    return troupe(mk, cx, [
      { look: LOOKS.fisher!, emote: 'sit', x: 0, z: 2.9, ry: Math.PI },
      { look: LOOKS.drummer!, emote: 'sit', x: -2.5, z: -1.4, ry: 1 },
      { look: LOOKS.boy!, emote: 'sit', x: 2.5, z: -1.4, ry: -1 },
    ], { props: [...drums], extra: [ex], dur: 12, sfx: 'win' });
  },
  spice_market: (mk, cx) => {
    const [poles, top, table] = marketStall(0x2f8d6a);
    const stall = new THREE.Group();
    stall.add(poles, top, table);
    const cones = merged('spicecones', [0xf2b134, 0xc8443a, 0x7cc243, 0xd9762b].map((c, i) => (
      { c, g: G.cone(), m: mat4(-0.7 + i * 0.45, 0.95, -0.1, 0.2, 0.42, 0.2) }
    )));
    const sacks = merged('spicesacks', [0, 1].map((i) => (
      { c: 0xe8d9b0, g: S(), m: mat4(-0.9 + i * 1.8, 0.3, 1, 0.42, 0.36, 0.42) }
    )));
    const goods = stallGoods([0xd63e2f, 0xf2b134, 0x7cc243, 0xfbf4e4, 0xd63e2f, 0xf2b134]);
    let ph = 0;
    const ex: Tick = {
      tick(t: number, dt: number) {
        ph += dt * 2; // seller scoops and waves a scoop of spice
        stall.rotation.y = Math.sin(t * 0.3) * 0.03;
      },
    };
    return troupe(mk, cx, [
      { look: LOOKS.elder!, emote: 'wave', x: -1, z: -1.6, ry: 0.2 },
      { look: LOOKS.grandma!, emote: 'wave', x: 1, z: -1.6, ry: -0.2 },
      { look: LOOKS.kid!, emote: 'cheer', x: 0, z: -2.5, ry: 0 },
    ], { props: [stall, cones, sacks, goods], extra: [ex], dur: 13, sfx: 'join' });
  },
  falconry: (mk, cx) => {
    const bodyM = merged('falconb', [
      { c: 0x6e7a80, g: S(), m: mat4(0, 0, 0, 0.34, 0.3, 0.48) },
      { c: 0xf3ead8, g: S(), m: mat4(0, -0.1, 0.12, 0.24, 0.19, 0.34) },
      { c: 0x6e7a80, g: S(), m: mat4(0, 0.24, 0.38, 0.18, 0.18, 0.18) },
      { c: 0xf2b134, g: G.cone(), m: mat4(0, 0.22, 0.6, 0.06, 0.15, 0.06, Math.PI / 2, 0, 0) },
    ]);
    const wings = [-1, 1].map((s) => {
      const w = M(G.wing(), 0x6e7a80, 0.66 * s, 0.66, 0.66, s * 0.18, 0.12, -0.06);
      return w;
    });
    const falcon = new THREE.Group();
    falcon.add(bodyM, ...wings);
    const perch = M(G.cyl(), 0x8b5a34, 0.08, 1.5, 0.08, 2, 0.75, 1);
    let ph = 0;
    const ex: Tick = {
      tick(_t: number, dt: number) {
        ph += dt * 0.8; // highlight: the falcon stoops, then lands on the perch
        const k = (ph % 6) / 6;
        if (k < 0.45) {
          const a = (k / 0.45) * Math.PI * 2;
          falcon.position.set(Math.cos(a) * 4.5, 4.5 + Math.sin(a * 2) * 1.4, Math.sin(a) * 4.5 - 1);
          falcon.rotation.y = -a;
          wings[0]!.rotation.z = 0.2 + Math.sin(ph * 20) * 0.7;
          wings[1]!.rotation.z = -0.2 - Math.sin(ph * 20) * 0.7;
        } else {
          falcon.position.set(2, 1.65, 1);
          falcon.rotation.y = 0.6;
          wings[0]!.rotation.z = 1.25;
          wings[1]!.rotation.z = -1.25;
        }
      },
    };
    falcon.position.set(2, 1.65, 1);
    return troupe(mk, cx, [
      { look: LOOKS.sailor!, emote: 'wave', x: -0.8, z: 0.8, ry: 0.5 },
      { look: LOOKS.elder!, emote: 'wave', x: 0.9, z: 0.4, ry: -0.4 },
      { look: LOOKS.kid!, emote: 'cheer', x: 0, z: 1.8, ry: 0 },
    ], { props: [falcon, perch], extra: [ex], dur: 13, sfx: 'whoosh' });
  },
  dhow_sail: (mk, cx) => {
    const hull = boatHull(0x8b5a34, 4);
    const mast = M(G.cyl(), 0x6e4c34, 0.09, 4.2, 0.09, 0, 2.4, 0);
    const sail = M(G.cone(), 0xe8d9b0, 1.9, 3.4, 0.08, 0, 2.8, -0.4);
    sail.rotation.x = 0.18;
    const cargo = merged('dhowcargo', [
      { c: 0xa0714a, g: G.box(), m: mat4(-0.3, 0.8, -0.8, 0.5, 0.4, 0.5) },
      { c: 0xe8c98a, g: S(), m: mat4(0.4, 0.85, -1, 0.32, 0.28, 0.32) },
    ]);
    const sea = flatSea(6);
    let ph = 0;
    const ex: Tick = {
      tick(_t: number, dt: number) {
        ph += dt * 0.5;
        hull.rotation.z = Math.sin(ph) * 0.05;
        hull.position.y = Math.sin(ph * 1.3) * 0.08;
      },
    };
    return troupe(mk, cx, [
      { look: LOOKS.fisher!, emote: 'wave', x: -1.4, z: -1.8, ry: 0.3 },
      { look: LOOKS.sailor!, emote: 'sit', x: 1.2, z: -1.6, ry: -0.3 },
      { look: LOOKS.boy!, emote: 'wave', x: 0, z: -2.6, ry: 0 },
    ], { props: [hull, mast, sail, cargo, sea], extra: [ex], dur: 13, sfx: 'whoosh' });
  },
  ballet: (mk, cx) => {
    const stage = M(G.cyl(), 0xd9c9a8, 1.9, 0.12, 1.9, 0, 0.06, 0);
    const ribbon = M(G.torus(), 0xf2808e, 0.85, 0.85, 0.85, 0, 1.4, 0);
    const petals = burst(18, 0xf4a8b8, 2.5);
    let ph = 0;
    const ex: Tick = {
      tick(_t: number, dt: number) {
        ph += dt * 2.2;
        ribbon.rotation.y = ph;
        ribbon.rotation.x = Math.PI / 2 + Math.sin(ph * 0.7) * 0.4;
      },
    };
    return troupe(mk, cx, [
      { look: LOOKS.girl!, emote: 'dance', x: -1.1, z: 0.9, ry: 0.4 },
      { look: LOOKS.dancer!, emote: 'dance', x: 0.4, z: -0.6, ry: 0.1 },
      { look: LOOKS.boy!, emote: 'dance', x: 1.5, z: 0.8, ry: -0.5 },
    ], { props: [stage, ribbon, petals.pts], extra: [ex, petals], own: [petals], dur: 13, sfx: 'win' });
  },
  greeting_bow: (mk, cx) => {
    // two groups greeting across the carpet: a host pair bows to the guest
    const carpet = M(G.box(), 0xc8443a, 4.4, 0.06, 1.6, 0, 0.03, 0.4);
    return troupe(mk, cx, [
      { look: LOOKS.grandma!, emote: 'namaste', x: -1.7, z: 0.4, ry: 1.2 },
      { look: LOOKS.girl!, emote: 'namaste', x: -0.7, z: 0.4, ry: 1.2 },
      { look: LOOKS.sailor!, emote: 'namaste', x: 1.6, z: 0.4, ry: -1.2 },
    ], { props: [carpet], dur: 11, sfx: 'join' });
  },
  rangoli_colours: (mk, cx) => {
    const rings = [0xd63e5a, 0xf2b134, 0x2f8d6a].map((c, i) => {
      const r = M(G.ring(), c, 1 + i * 0.7, 1 + i * 0.7, 1, 0, 0.05 + i * 0.006, 0.8);
      r.rotation.x = -Math.PI / 2;
      return r;
    });
    // dots + powder bowls are one static pattern mesh
    const dots = merged('rdots2', [
      ...Array.from({ length: 8 }, (_, i) => {
        const a = (i / 8) * TAU;
        return { c: 0xfbf4e4, g: L(), m: mat4(Math.cos(a) * 2.9, 0.06, 0.8 + Math.sin(a) * 2.9, 0.14, 0.1, 0.14) };
      }),
      ...[0xd63e5a, 0xf2b134, 0x2f8d6a].map((c, i) => (
        { c, g: G.cyl(), m: mat4(-1 + i, 0.12, 3, 0.22, 0.16, 0.22) }
      )),
    ]);
    return troupe(mk, cx, [
      { look: LOOKS.girl!, emote: 'sit', x: -1.4, z: -1.8, ry: 0.4 },
      { look: LOOKS.granny!, emote: 'sit', x: 1.4, z: -1.8, ry: -0.4 },
      { look: LOOKS.kid!, emote: 'sit', x: 0, z: -2.6, ry: 0 },
    ], { props: [...rings, dots], dur: 12 });
  },
};
