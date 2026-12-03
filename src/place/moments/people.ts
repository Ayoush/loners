// People vignettes: GROUPS of 3-4 clay villagers (makeCharacter rigs) doing the
// thing together with real props. One villager says the journey's local phrase
// (cx.phrase) in a speech bubble. Steady state stays within ~30 draw calls:
// rigs have no hats unless the scene needs them, props are merged, emotes are
// staggered so icons and motion join in phases (a clear beginning).
import * as THREE from 'three';
import { C, G, M, merged, mat4, glow, eyes, pond, puff, rnd, TAU, type Puff } from './clay.ts';
import type { Maker, CueCtx } from './clay.ts';
export type { Maker } from './clay.ts';
import type { Built } from './quad.ts';

import type { CharacterRig } from '../../contract.ts';
import type { Look, Emote } from '../../shared/protocol.ts';

const S = () => G.sph(), L = () => G.low();

export const LOOKS: Record<string, Look> = {
  kid: { base: 'kid', coat: '#d9762b', hat: 'none', skin: '#f3e6cf' },
  boy: { base: 'kid', coat: '#2a6fd6', hat: 'none', skin: '#e8b98a' },
  girl: { base: 'kid', coat: '#2f8d6a', hat: 'none', skin: '#e8b98a' },
  dancer: { base: 'kid', coat: '#d63e5a', hat: '#f2b134', skin: '#e8b98a' },
  fisher: { base: 'fisher', coat: '#2a6fd6', hat: 'none', skin: '#e8b98a' },
  grandma: { base: 'grandma', coat: '#a03a6e', hat: 'none', skin: '#d9a06e' },
  granny: { base: 'grandma', coat: '#e8d9b0', hat: 'none', skin: '#b97a4e' },
  sailor: { base: 'sailor', coat: '#f3e6cf', hat: 'none', skin: '#c98a5e' },
  elder: { base: 'grandma', coat: '#e8d9b0', hat: 'none', skin: '#b97a4e' },
  drummer: { base: 'sailor', coat: '#2f8d6a', hat: '#d63e2f', skin: '#c98a5e' },
  dog: { base: 'dog', coat: '#8a5a30', hat: 'none', skin: '#b0723e' },
};

export interface Tick { tick(t: number, dt: number): void }
export interface Own { dispose(): void }

export function actor(mk: Maker, look: Look, emote: Emote, speed = 0, delay = 0): { rig: CharacterRig } & Tick {
  const rig = mk(look);
  let e = -delay;
  let played = delay <= 0;
  if (played) rig.playEmote(emote);
  return {
    rig,
    tick(t: number, dt: number) {
      e += dt;
      if (!played && e >= 0) { rig.playEmote(emote); played = true; e = 0; }
      if (played && e > 4.2 && emote !== 'sit') { rig.playEmote(emote); e = 0; }
      rig.update(t, dt, speed);
    },
  };
}

/** Clay companion: body + head + merged eyes = 3 draws. Dances or bows. */
export function buddy(coat: number, x: number, z: number, mode: 'dance' | 'bow' = 'dance'): { g: THREE.Group } & Tick {
  const g = new THREE.Group();
  g.add(M(S(), coat, 0.32, 0.42, 0.3, 0, 0.55, 0));
  g.add(M(S(), 0xe8b98a, 0.3, 0.32, 0.3, 0, 1.15, 0));
  g.add(eyes(0.11, 1.18, 0.26, 0.045));
  g.position.set(x, 0, z);
  let ph = rnd(0, 6);
  return {
    g,
    tick(_t: number, dt: number) {
      ph += dt * (mode === 'dance' ? 5 : 1.6);
      if (mode === 'dance') {
        g.position.y = Math.abs(Math.sin(ph)) * 0.16;
        g.rotation.y = Math.sin(ph * 0.5) * 0.5;
      } else {
        g.rotation.x = Math.max(0, Math.sin(ph)) * 0.3;
      }
    },
  };
}

/** Speech bubble with the local phrase (canvas sprite, 1 draw). */
export function bubble(text: string): { spr: THREE.Sprite } & Tick & Own {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 224;
  const x = c.getContext('2d')!;
  const rr = (a: number, b: number, w: number, h: number, r: number): void => {
    x.beginPath();
    x.moveTo(a + r, b);
    x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r);
    x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r);
    x.closePath();
  };
  x.fillStyle = '#fbf4e4';
  rr(14, 14, 484, 150, 40); x.fill();
  x.beginPath(); x.moveTo(120, 160); x.lineTo(90, 210); x.lineTo(170, 162); x.closePath(); x.fill();
  x.lineWidth = 7; x.strokeStyle = '#17212b';
  rr(14, 14, 484, 150, 40); x.stroke();
  x.fillStyle = '#17212b'; x.textAlign = 'center'; x.textBaseline = 'middle';
  let size = 76;
  const font = (s: number): string => `600 ${s}px "Baloo 2", "Mukta", system-ui, sans-serif`;
  x.font = font(size);
  while (x.measureText(text).width > 430 && size > 30) { size -= 6; x.font = font(size); }
  x.fillText(text, 256, 92);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
  const spr = new THREE.Sprite(mat);
  spr.scale.set(3.6, 1.58, 1);
  let ph = rnd(0, 6);
  return {
    spr,
    dispose: () => { tex.dispose(); mat.dispose(); },
    tick(_t: number, dt: number) {
      ph += dt * 2;
      spr.position.y += Math.sin(ph) * dt * 0.08;
    },
  };
}

export function steam(x: number, y: number, z: number): { pts: THREE.Object3D } & Tick & Own {
  const sp: Puff = puff(14, 0xfbf4e4, 0.3, 0.7);
  return {
    pts: sp.pts,
    dispose: () => sp.dispose(),
    tick(t: number, _dt: number) {
      for (let i = 0; i < sp.n; i++) {
        const k = (t * 0.4 + i / sp.n) % 1;
        sp.pos[i * 3] = x + Math.sin(i * 7 + t) * 0.12 * k;
        sp.pos[i * 3 + 1] = y + k * 1.2;
        sp.pos[i * 3 + 2] = z + Math.cos(i * 5 + t) * 0.1 * k;
      }
      sp.pts.geometry.attributes.position.needsUpdate = true;
    },
  };
}

export function burst(n: number, color: number, h: number): { pts: THREE.Object3D } & Tick & Own {
  const sp: Puff = puff(n, color, 0.42, 0.95);
  const seed = Array.from({ length: n }, () => ({ a: rnd(0, TAU), e: rnd(-1, 1), s: rnd(0.7, 1.3), o: rnd(0, 2) }));
  return {
    pts: sp.pts,
    dispose: () => sp.dispose(),
    tick(t: number, _dt: number) {
      for (let i = 0; i < n; i++) {
        const s = seed[i]!;
        const k = (t * 0.5 + s.o) % 2;
        const r = (k < 1 ? k * 2.4 : 2.4) * s.s;
        sp.pos[i * 3] = Math.cos(s.a) * r;
        sp.pos[i * 3 + 1] = h + s.e * r * 0.6 - (k < 1 ? 0 : (k - 1) * 2);
        sp.pos[i * 3 + 2] = Math.sin(s.a) * r;
      }
      sp.pts.geometry.attributes.position.needsUpdate = true;
    },
  };
}

export interface Member { look: Look; emote: Emote; x: number; z: number; ry?: number; speed?: number; y?: number }
export interface TroupeOpts {
  props?: THREE.Object3D[]; extra?: Tick[]; own?: Own[];
  dur?: number; sfx?: Built['sfx']; path?: Built['path']; say?: boolean;
  spin?: number; // the cast (not the props) slowly turns, e.g. a ring dance
}

/** A group of villagers + merged props. The first villager says cx.phrase. */
export function troupe(mk: Maker, cx: CueCtx, members: Member[], o: TroupeOpts = {}): Built {
  const g = new THREE.Group();
  const cast = new THREE.Group();
  g.add(cast);
  const acts = members.map((m, i) => {
    const a = actor(mk, m.look, m.emote, m.speed ?? 0, i * 0.9);
    a.rig.root.position.set(m.x, m.y ?? 0, m.z);
    a.rig.root.rotation.y = m.ry ?? 0;
    cast.add(a.rig.root);
    return a;
  });
  const props = o.props ?? [];
  g.add(...props);
  const extra = o.extra ?? [];
  const own = o.own ?? [];
  let bub: ({ spr: THREE.Sprite } & Tick & Own) | null = null;
  if (o.say !== false && cx.phrase) {
    bub = bubble(cx.phrase);
    bub.spr.position.set(members[0]!.x, 2.9, members[0]!.z);
    (o.spin ? cast : g).add(bub.spr);
    own.push(bub);
    extra.push(bub);
  }
  return {
    g, path: o.path ?? 'still', dur: o.dur ?? 12, sfx: o.sfx,
    dispose: () => { acts.forEach((a) => a.rig.dispose()); own.forEach((x) => x.dispose()); },
    tick(t: number, dt: number) {
      acts.forEach((a) => a.tick(t, dt));
      extra.forEach((x) => x.tick(t, dt));
      if (o.spin) cast.rotation.y += o.spin * dt;
    },
  };
}

/** One villager + props. speed>0 walks the path (cyclist, bus, train, sled, camel). */
export function solo(
  mk: Maker, look: Look, emote: Emote, props: THREE.Object3D[], extra: Tick[] = [],
  own: Own[] = [], speed = 0, dur = 10, sfx?: Built['sfx'],
): Built {
  const g = new THREE.Group();
  const a = actor(mk, look, emote, speed);
  g.add(a.rig.root, ...props);
  return {
    g, path: speed > 0 ? 'walk' : 'still', dur, sfx,
    dispose: () => { a.rig.dispose(); own.forEach((x) => x.dispose()); },
    tick(t: number, dt: number) {
      a.tick(t, dt);
      extra.forEach((x) => x.tick(t, dt));
    },
  };
}

export function stallGoods(c: number[]): THREE.Mesh {
  return merged(`goods${c.join('')}`, c.map((cc, i) => ({
    c: cc, g: L(), m: mat4(-0.45 + (i % 3) * 0.45, 0.95, (i < 3 ? -0.2 : 0.35), 0.2, 0.2, 0.2),
  })));
}

export function marketStall(awning: number): THREE.Object3D[] {
  const legs: Array<{ c: number; g: THREE.BufferGeometry; m: THREE.Matrix4 }> = [];
  for (const x of [-0.9, 0.9]) for (const z of [-0.6, 0.6]) {
    legs.push({ c: 0x8b5a34, g: G.cyl(), m: mat4(x, 0.8, z, 0.06, 1.6, 0.06) });
  }
  const poles = merged(`poles${awning}`, legs);
  const top = M(G.box(), awning, 2.4, 0.12, 1.8, 0, 1.66, 0);
  const table = M(G.box(), 0x8b5a34, 2, 0.5, 1.2, 0, 0.45, 0);
  return [poles, top, table];
}

/** Single flat sea disc (1 draw) for boats that need the pond rim saving. */
export function flatSea(r: number, color = 0x1673c9): THREE.Mesh {
  const d = M(G.disc(), color, r, r, 1, 0, 0.06, 0);
  d.rotation.x = -Math.PI / 2;
  return d;
}

export function boatHull(c: number, len = 3.2): THREE.Mesh {
  return merged(`hull${c}${len}`, [
    { c, g: G.box(), m: mat4(0, 0.35, 0, 1.4, 0.5, len) },
    { c: 0x5e3d22, g: G.box(), m: mat4(0, 0.62, 0, 1.1, 0.12, len - 0.3) },
  ]);
}

export const PEOPLE: Record<string, (mk: Maker, cx: CueCtx) => Built> = {
  samba_parade: (mk, cx) => {
    const crests = merged('sambacrest', [-1.8, 0, 1.8].map((x, i) => ([
      { c: [0xd63e5a, 0xf2b134, 0x2f8d6a][i]!, g: G.cone(), m: mat4(x, 2.15, 0, 0.22, 0.7, 0.22) },
      { c: [0xf2b134, 0x2f8d6a, 0xd63e5a][i]!, g: G.cone(), m: mat4(x - 0.25, 2, 0, 0.16, 0.5, 0.16, 0, 0, 0.3) },
      { c: [0x2f8d6a, 0xd63e5a, 0xf2b134][i]!, g: G.cone(), m: mat4(x + 0.25, 2, 0, 0.16, 0.5, 0.16, 0, 0, -0.3) },
    ])).flat());
    const float_ = merged('sambafloat', [
      { c: 0x2f8d6a, g: G.box(), m: mat4(0, 0.45, -3.4, 4.2, 0.3, 2) },
      { c: 0x2b2620, g: G.cyl(), m: mat4(-1.5, 0.25, -3.4, 0.3, 0.2, 0.3, 0, 0, Math.PI / 2) },
      { c: 0x2b2620, g: G.cyl(), m: mat4(1.5, 0.25, -3.4, 0.3, 0.2, 0.3, 0, 0, Math.PI / 2) },
      { c: 0x8b5a34, g: G.cyl(), m: mat4(-1.9, 1.6, -4.1, 0.06, 2.4, 0.06) },
      { c: 0x8b5a34, g: G.cyl(), m: mat4(1.9, 1.6, -4.1, 0.06, 2.4, 0.06) },
    ]);
    const banner = M(G.box(), 0xf2b134, 4, 0.7, 0.06, 0, 2.6, -4.1);
    const drums = merged('sambadrums', [
      { c: 0xd63e2f, g: G.cyl(), m: mat4(-2.9, 0.3, 0.9, 0.36, 0.55, 0.36) },
      { c: 0xfbf4e4, g: G.cyl(), m: mat4(-2.9, 0.6, 0.9, 0.37, 0.06, 0.37) },
      { c: 0x2f8d6a, g: G.cyl(), m: mat4(2.9, 0.3, 0.9, 0.36, 0.55, 0.36) },
      { c: 0xfbf4e4, g: G.cyl(), m: mat4(2.9, 0.6, 0.9, 0.37, 0.06, 0.37) },
    ]);
    let ph = 0;
    const ex: Tick = {
      tick(_t: number, dt: number) {
        ph += dt * 6;
        drums.position.y = Math.max(0, Math.sin(ph)) * 0.09;
        banner.rotation.z = Math.sin(ph * 0.4) * 0.05;
        crests.position.y = Math.abs(Math.sin(ph * 0.8)) * 0.12;
      },
    };
    return troupe(mk, cx, [
      { look: LOOKS.dancer!, emote: 'dance', x: -1.8, z: 0 },
      { look: LOOKS.boy!, emote: 'dance', x: 0, z: 0.3 },
      { look: LOOKS.girl!, emote: 'dance', x: 1.8, z: 0 },
    ], { props: [crests, float_, banner, drums], extra: [ex], dur: 13, sfx: 'win' });
  },
  folk_dance: (mk, cx) => {
    const pit = merged('folkpit', [
      { c: 0x8a6a55, g: L(), m: mat4(-0.5, 0.12, 0, 0.3, 0.2, 0.3) },
      { c: 0x8a6a55, g: L(), m: mat4(0.5, 0.12, 0.2, 0.3, 0.2, 0.3) },
      { c: 0x8a6a55, g: L(), m: mat4(0, 0.12, -0.5, 0.3, 0.2, 0.3) },
      { c: 0x6e4c2a, g: G.cyl(), m: mat4(0, 0.2, 0, 0.12, 0.4, 0.12, 0, 0, 0.4) },
      { c: 0x6e4c2a, g: G.cyl(), m: mat4(0.1, 0.2, 0.1, 0.12, 0.4, 0.12, 0.3, 0, -0.4) },
    ]);
    const flame = M(S(), 0xff9a2a, 0.28, 0.42, 0.28, 0, 0.55, 0);
    (flame as THREE.Mesh).material = glow(0xff9a2a, 1.5);
    let ph = 0;
    const ex: Tick = {
      tick(_t: number, dt: number) {
        ph += dt;
        flame.scale.set(1 + Math.sin(ph * 9) * 0.1, 1 + Math.sin(ph * 9) * 0.16, 1);
      },
    };
    return troupe(mk, cx, [
      { look: LOOKS.girl!, emote: 'dance', x: 0, z: 1.7, ry: Math.PI },
      { look: LOOKS.boy!, emote: 'dance', x: 1.6, z: -0.8, ry: 2.2 },
      { look: LOOKS.granny!, emote: 'dance', x: -1.6, z: -0.8, ry: -2.2 },
    ], { props: [pit, flame], extra: [ex], own: [{ dispose: () => (flame.material as THREE.Material).dispose() }], dur: 13, sfx: 'win', spin: 0.55 });
  },
  market_wakes: (mk, cx) => {
    const stall = (dx: number, awn: number, goods: number[]): THREE.Group => {
      const s = new THREE.Group();
      // legs + table + extra pile are one rigid stand; the awning flaps on its own
      const stand = merged(`mstand${awn}`, [
        { c: 0x8b5a34, g: G.cyl(), m: mat4(-0.9, 0.8, -0.6, 0.06, 1.6, 0.06) },
        { c: 0x8b5a34, g: G.cyl(), m: mat4(0.9, 0.8, -0.6, 0.06, 1.6, 0.06) },
        { c: 0x8b5a34, g: G.cyl(), m: mat4(-0.9, 0.8, 0.6, 0.06, 1.6, 0.06) },
        { c: 0x8b5a34, g: G.cyl(), m: mat4(0.9, 0.8, 0.6, 0.06, 1.6, 0.06) },
        { c: 0x8b5a34, g: G.box(), m: mat4(0, 0.45, 0, 2, 0.5, 1.2) },
        { c: 0xe8c98a, g: G.box(), m: mat4(0, 0.78, 0.9, 0.7, 0.12, 0.5) },
        { c: goods[0]!, g: L(), m: mat4(-0.2, 0.9, 0.9, 0.16, 0.16, 0.16) },
        { c: goods[1]!, g: L(), m: mat4(0.15, 0.92, 0.85, 0.18, 0.18, 0.18) },
      ]);
      const top = M(G.box(), awn, 2.4, 0.12, 1.8, 0, 1.66, 0);
      const gds = stallGoods(goods);
      s.add(stand, top, gds);
      s.position.x = dx;
      return s;
    };
    const s1 = stall(-2.6, 0xd63e5a, [0xd63e2f, 0xf2b134, 0x7cc243, 0xd63e2f, 0xf2b134, 0x7cc243]);
    const s2 = stall(2.6, 0x2f8d6a, [0xf2b134, 0xc8443a, 0x7cc243, 0xfbf4e4, 0xd63e2f, 0xf2b134]);
    const awn1 = s1.children[1]!, awn2 = s2.children[1]!;
    let ph = rnd(0, 6);
    const ex: Tick = {
      tick(_t: number, dt: number) {
        ph += dt * 1.2; // awnings flap open in the morning breeze
        const k = Math.min(1, ph / 3);
        awn1.rotation.x = (1 - k) * -0.9;
        awn2.rotation.x = (1 - k) * -0.9;
        awn1.position.y = 1.66 - (1 - k) * 0.5;
        awn2.position.y = 1.66 - (1 - k) * 0.5;
      },
    };
    return troupe(mk, cx, [
      { look: LOOKS.fisher!, emote: 'wave', x: -2.6, z: 1.6, ry: -0.2 },
      { look: LOOKS.grandma!, emote: 'wave', x: 0.2, z: 1.9, ry: 0 },
      { look: LOOKS.elder!, emote: 'wave', x: 2.6, z: 1.6, ry: 0.2 },
    ], { props: [s1, s2], extra: [ex], dur: 13, sfx: 'join' });
  },
  colour_festival: (mk, cx) => {
    const b1 = burst(30, 0xd63e5a, 2.2), b2 = burst(30, 0xf2b134, 2.2), b3 = burst(30, 0x2f8d6a, 2.2);
    b1.pts.position.set(-1.8, 0, 0);
    b3.pts.position.set(1.8, 0, 0);
    const stains = merged('colstain', [
      { c: 0xd63e5a, g: G.disc(), m: mat4(-1.8, 0.05, 0.6, 0.9, 0.9, 1, -Math.PI / 2, 0, 0) },
      { c: 0xf2b134, g: G.disc(), m: mat4(0.2, 0.05, -0.6, 1, 1, 1, -Math.PI / 2, 0, 0) },
      { c: 0x2f8d6a, g: G.disc(), m: mat4(1.9, 0.05, 0.5, 0.8, 0.8, 1, -Math.PI / 2, 0, 0) },
    ]);
    const clouds: Tick = {
      tick(t: number, _dt: number) {
        // highlight: friends throw powder at each other mid-scene
        const k = Math.max(0, Math.min(1, (t - 3) / 2));
        b1.pts.position.y = k * 0.6;
        b3.pts.position.y = k * 0.6;
      },
    };
    return troupe(mk, cx, [
      { look: LOOKS.kid!, emote: 'dance', x: -1.8, z: 0.6, ry: 0.6 },
      { look: LOOKS.girl!, emote: 'cheer', x: 0.2, z: -0.4, ry: 0.2 },
      { look: LOOKS.boy!, emote: 'dance', x: 1.9, z: 0.6, ry: -0.6 },
    ], { props: [b1.pts, b2.pts, b3.pts, stains], extra: [b1, b2, b3, clouds], own: [b1, b2, b3], dur: 12, sfx: 'win' });
  },
  cricket_kids: (mk, cx) => {
    const bat = M(G.box(), 0xa0714a, 0.14, 0.85, 0.14, 0.85, 0.9, 0.3);
    bat.rotation.z = -0.5;
    const stumps = merged('cstumps', [0, 1, 2].map((i) => ({ c: 0xfbf4e4, g: G.cyl(), m: mat4(-1.2 + i * 0.25, 0.35, -1.5, 0.04, 0.7, 0.04) })));
    const ball = M(S(), 0xc8443a, 0.14, 0.14, 0.14, 0, 0.5, 3);
    let ph = 0;
    const ex: Tick = {
      tick(_t: number, dt: number) {
        ph += dt * 1.1; // bowler runs in, batter swings, ball flies back
        const k = (ph % 2.4) / 2.4;
        const throwK = Math.min(1, k / 0.4), hitK = Math.max(0, (k - 0.45) / 0.3);
        ball.position.set(0, 0.4 + Math.sin(Math.min(1, throwK) * Math.PI) * 0.9 + hitK * hitK * 1.5, 3 - throwK * 4.4 + hitK * 5);
        bat.rotation.z = -0.5 + (hitK > 0 && hitK < 1 ? Math.sin(hitK * Math.PI) * 0.9 : 0);
      },
    };
    return troupe(mk, cx, [
      { look: LOOKS.kid!, emote: 'cheer', x: 0.85, z: 0.6, ry: Math.PI },
      { look: LOOKS.boy!, emote: 'wave', x: 0, z: 3.4, ry: Math.PI },
      { look: LOOKS.girl!, emote: 'wave', x: -2.4, z: -0.5, ry: 0.8 },
    ], { props: [bat, stumps, ball], extra: [ex], dur: 12, sfx: 'win' });
  },
  diya_lamps: (mk, cx) => {
    // family places dozens of glowing lamps along the steps at dusk
    const cells = Array.from({ length: 9 }, (_, i) => {
      const row = Math.floor(i / 3), col = i % 3;
      return { c: 0xa05a2a, g: G.cyl(), m: mat4(-2 + col * 2, 0.16 + row * 0.42, 0.6 + row * 0.9, 0.22, 0.18, 0.22) };
    });
    const pots = merged('diyas9', cells);
    const flames = merged('diyafl9', cells.map((l) => ({ c: 0xffc94a, g: G.cone(), m: l.m.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0.45, 0)) })));
    flames.material = glow(0xffc94a, 1.5);
    flames.scale.set(1.3, 1.3, 1.3);
    const steps = merged('diyasteps', [0, 1, 2].map((r) => ({ c: 0x8a6a55, g: G.box(), m: mat4(0, 0.1 + r * 0.42, 0.6 + r * 0.9, 5.4, 0.2, 1) })));
    let ph = 0;
    const ex: Tick = {
      tick(_t: number, dt: number) {
        ph += dt;
        flames.scale.set(1.3, 1.3 + Math.sin(ph * 9) * 0.18, 1.3);
      },
    };
    return troupe(mk, cx, [
      { look: LOOKS.grandma!, emote: 'sit', x: -3.4, z: -0.6, ry: 0.7 },
      { look: LOOKS.girl!, emote: 'sit', x: 0, z: -2.3, ry: 0 },
      { look: LOOKS.kid!, emote: 'sit', x: 3.4, z: -0.6, ry: -0.7 },
    ], {
      props: [steps, pots, flames], extra: [ex],
      own: [{ dispose: () => (flames.material as THREE.Material).dispose() }], dur: 14, sfx: 'join',
    });
  },
  kite_festival: (mk, cx) => {
    const roof = merged('kiteroof', [
      { c: 0xe8d9b0, g: G.box(), m: mat4(-3.4, 0.5, -2.5, 3, 1, 2.4) },
      { c: 0xc9442f, g: G.box(), m: mat4(-3.4, 1.15, -2.5, 3.3, 0.3, 2.7) },
      { c: 0xe8d9b0, g: G.box(), m: mat4(3.4, 0.5, -2.5, 3, 1, 2.4) },
      { c: 0xc9442f, g: G.box(), m: mat4(3.4, 1.15, -2.5, 3.3, 0.3, 2.7) },
    ]);
    const mkKites = (cols: number[], dx: number): THREE.Group => {
      const grp = new THREE.Group();
      const parts: Array<{ c: number; g: THREE.BufferGeometry; m: THREE.Matrix4 }> = [];
      cols.forEach((c, i) => {
        const bx = (i - 1.5) * 1.3;
        const d = new THREE.BoxGeometry(0.9, 0.9, 0.08);
        d.rotateZ(Math.PI / 4);
        parts.push({ c, g: d, m: mat4(bx, 6.5 + (i % 2) * 1.1, -2 - (i % 3), 1, 1, 1) });
        parts.push({ c: 0xfbf4e4, g: G.low(), m: mat4(bx, 5.6 + (i % 2) * 1.1, -2 - (i % 3), 0.12, 0.12, 0.12) });
      });
      grp.add(merged(`kites${dx}`, parts));
      grp.position.x = dx;
      return grp;
    };
    const k1 = mkKites([0xf2a33a, 0xd63e5a, 0x2f8d6a, 0x2a6fd6], -1.5);
    const k2 = mkKites([0x7fe3dc, 0xc8443a, 0xf2e13a, 0xd63e5a], 1.5);
    let ph = 0;
    const ex: Tick = {
      tick(_t: number, dt: number) {
        ph += dt;
        k1.position.y = Math.sin(ph * 1.1) * 0.5;
        k1.rotation.z = Math.sin(ph * 0.7) * 0.08;
        k2.position.y = Math.cos(ph * 0.9) * 0.5;
        k2.rotation.z = Math.cos(ph * 0.6) * 0.08;
      },
    };
    return troupe(mk, cx, [
      { look: LOOKS.kid!, emote: 'cheer', x: -3.4, z: 0.4, ry: 0.4 },
      { look: LOOKS.boy!, emote: 'cheer', x: 3.4, z: 0.4, ry: -0.4 },
      { look: LOOKS.girl!, emote: 'wave', x: 0, z: 1.4, ry: Math.PI },
    ], { props: [roof, k1, k2], extra: [ex], dur: 13, sfx: 'whoosh' });
  },
  tea_pour: (mk, cx) => {
    const table = M(G.box(), 0x8b5a34, 2.2, 0.4, 1.4, 0, 0.2, 0.2);
    const pot = merged('teapot', [
      { c: 0x8a9aa8, g: S(), m: mat4(0, 0.62, 0.2, 0.24, 0.22, 0.24) },
      { c: 0x2b2620, g: L(), m: mat4(0, 0.86, 0.2, 0.08, 0.08, 0.08) },
      { c: 0x8a9aa8, g: G.cyl(), m: mat4(0.3, 0.6, 0.2, 0.05, 0.3, 0.05, 0, 0, -0.8) },
    ]);
    const cups = merged('teacups', [
      { c: 0xfbf4e4, g: G.cyl(), m: mat4(-0.7, 0.48, 0.5, 0.1, 0.13, 0.1) },
      { c: 0xfbf4e4, g: G.cyl(), m: mat4(0.7, 0.48, -0.1, 0.1, 0.13, 0.1) },
      { c: 0xc98a5e, g: G.cyl(), m: mat4(-0.7, 0.5, 0.5, 0.08, 0.06, 0.08) },
    ]);
    const st = steam(0, 0.7, 0.2);
    return troupe(mk, cx, [
      { look: LOOKS.elder!, emote: 'sit', x: 0, z: -1.6, ry: 0 },
      { look: LOOKS.grandma!, emote: 'sit', x: -1.7, z: -0.6, ry: 0.5 },
      { look: LOOKS.girl!, emote: 'sit', x: 1.7, z: -0.6, ry: -0.5 },
    ], { props: [table, pot, cups, st.pts], extra: [st], own: [st], dur: 13 });
  },
  lanterns_rise: (mk, cx) => {
    const cols = [0xffc94a, 0xf2808e, 0xffc94a, 0x7fe3dc, 0xf2a33a];
    const ls = cols.map((c, i) => {
      const m = M(S(), c, 0.42, 0.5, 0.42, (i - 2) * 1.3, 1 + (i % 2), -1 - i * 0.4);
      (m as THREE.Mesh).material = glow(c, 1.1);
      return m;
    });
    let ph = 0;
    const ex: Tick = {
      tick(_t: number, dt: number) {
        ph += dt * 0.45; // highlight: lanterns rise one after another into the sky
        ls.forEach((m, i) => {
          const k = Math.max(0, Math.min(1.4, ph - (2 - i) * 0.12 + (i % 2) * 0.35));
          m.position.y = 0.8 + k * 5;
          const s = 1 - Math.max(0, k - 1) * 2;
          m.scale.set(0.42 * s, 0.5 * s, 0.42 * s);
        });
      },
    };
    return troupe(mk, cx, [
      { look: LOOKS.elder!, emote: 'wave', x: -1.4, z: 1.2, ry: 0 },
      { look: LOOKS.girl!, emote: 'wave', x: 0, z: 1.5, ry: 0 },
      { look: LOOKS.boy!, emote: 'cheer', x: 1.4, z: 1.2, ry: 0 },
    ], {
      props: [...ls], extra: [ex],
      own: ls.map((m) => ({ dispose: () => ((m as THREE.Mesh).material as THREE.Material).dispose() })),
      dur: 14, sfx: 'win',
    });
  },
};
