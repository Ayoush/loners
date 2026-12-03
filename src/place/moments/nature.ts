// Nature vignettes: sky, weather and bloom moments. Mostly Points (1 draw each)
// plus a few clay meshes. All play in place (path 'still') with internal motion.
import * as THREE from 'three';
import { C, G, M, merged, mat4, clay, glow, pond, puff, rnd, TAU, type Puff } from './clay.ts';

import type { Built } from './quad.ts';

const S = () => G.sph(), L = () => G.low();
const rainbowGeos: THREE.BufferGeometry[] = [];

/** Slanted rain streaks: one LineSegments draw, drops recycle from top. */
function streaks(n: number, color: number, area: number, h: number, speed: number, opacity = 0.6): { pts: THREE.LineSegments } & { tick(t: number, dt: number): void } & { dispose(): void } {
  const pos = new Float32Array(n * 6);
  const x0 = new Float32Array(n), z0 = new Float32Array(n), y0 = new Float32Array(n), f = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    x0[i] = rnd(-area, area); z0[i] = rnd(-area, area); y0[i] = rnd(0, h); f[i] = rnd(0.75, 1.25);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mt = new THREE.LineBasicMaterial({ color, transparent: true, opacity });
  const lines = new THREE.LineSegments(g, mt);
  lines.frustumCulled = false;
  const len = 0.9;
  return {
    pts: lines,
    dispose: () => { g.dispose(); mt.dispose(); },
    tick(_t: number, dt: number) {
      for (let i = 0; i < n; i++) {
        y0[i] -= dt * speed * f[i];
        if (y0[i] < 0) { y0[i] = h; x0[i] = rnd(-area, area); z0[i] = rnd(-area, area); }
        const o = i * 6;
        pos[o] = x0[i]; pos[o + 1] = y0[i]; pos[o + 2] = z0[i];
        pos[o + 3] = x0[i] + 0.18; pos[o + 4] = y0[i] + len; pos[o + 5] = z0[i];
      }
      g.attributes.position.needsUpdate = true;
    },
  };
}

function falling(n: number, color: number, size: number, area: number, h: number, speed: number): { pts: THREE.Points } & { tick(t: number, dt: number): void } & { dispose(): void } {
  const sp: Puff = puff(n, color, size, 0.9);
  for (let i = 0; i < n; i++) {
    sp.pos[i * 3] = rnd(-area, area);
    sp.pos[i * 3 + 1] = rnd(0, h);
    sp.pos[i * 3 + 2] = rnd(-area, area);
  }
  return {
    pts: sp.pts,
    dispose: () => sp.dispose(),
    tick(_t: number, dt: number) {
      for (let i = 0; i < n; i++) {
        sp.pos[i * 3 + 1] -= dt * speed * (0.7 + (i % 5) * 0.15);
        sp.pos[i * 3] += dt * 0.5;
        if (sp.pos[i * 3 + 1] < 0) {
          sp.pos[i * 3 + 1] = h;
          sp.pos[i * 3] = rnd(-area, area);
        }
      }
      sp.pts.geometry.attributes.position.needsUpdate = true;
    },
  };
}

export const NATURE: Record<string, () => Built> = {
  sunrise_sweep: () => {
    const g = new THREE.Group();
    const sun = M(S(), 0xffd59a, 3, 3, 3, 0, 0, 0);
    sun.material = glow(0xffd59a, 0.9);
    const halo = M(G.ring(), 0xffe3b8, 4.2, 4.2, 1, 0, 0, -0.5);
    const rays = merged('sunrays', Array.from({ length: 8 }, (_, i) => {
      const a = (i / 8) * TAU;
      return { c: 0xffe3b8, g: G.box(), m: mat4(Math.cos(a) * 5.4, Math.sin(a) * 5.4, -0.5, 1.6, 0.22, 0.1, 0, 0, a) };
    }));
    g.add(sun, halo, rays);
    return {
      g, path: 'still', dur: 12,
      dispose: () => { (sun.material as THREE.Material).dispose(); },
      tick(t: number, _dt: number) {
        const k = Math.min(1, t / 9);
        g.position.y = 2 + k * 9;
        const s = 0.7 + k * 0.5;
        sun.scale.set(3 * s, 3 * s, 3 * s);
        rays.rotation.z = t * 0.05;
      },
    };
  },
  rainbow: () => {
    const g = new THREE.Group();
    const cols = [0xd63e2f, 0xf2a33a, 0xf2e13a, 0x2f8d6a, 0x2a6fd6];
    const arcs = cols.map((c, i) => {
      // one cached half-torus per band; shared, never disposed
      let geo = rainbowGeos[i];
      if (!geo) {
        geo = new THREE.TorusGeometry(7 - i * 0.55, 0.26, 8, 40, Math.PI);
        rainbowGeos[i] = geo;
      }
      return M(geo, c, 1, 1, 1, 0, 0.5, -2);
    });
    g.add(...arcs);
    let ph = 0;
    return {
      g, path: 'still', dur: 12,
      tick(_t: number, dt: number) {
        ph += dt;
        const k = Math.min(1, ph / 3);
        arcs.forEach((a, i) => {
          a.scale.setScalar(Math.max(0.01, k - i * 0.06));
        });
        g.position.y = 1 + Math.sin(ph * 0.5) * 0.2;
      },
    };
  },
  passing_shower: () => {
    const g = new THREE.Group();
    // soft grey-blue puffs with pale tops lit from above, never dark
    const cloud = merged('showercloud4', [
      { c: 0xb8cbdc, g: L(), m: mat4(-1.9, 7.2, 0, 1.9, 1.1, 1.4) },
      { c: 0xc6d5e3, g: L(), m: mat4(0, 7.7, 0, 2.3, 1.3, 1.6) },
      { c: 0xb8cbdc, g: L(), m: mat4(2, 7.1, 0, 1.7, 1, 1.3) },
      { c: 0xe8f1f8, g: L(), m: mat4(-0.8, 8.5, 0, 1.5, 0.7, 1.1) },
      { c: 0xe8f1f8, g: L(), m: mat4(1, 8.4, 0.2, 1.3, 0.6, 1) },
    ]);
    // faint self-light so the bellies stay grey-blue under any scene light
    const cloudMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0, emissive: 0x6b7f92, emissiveIntensity: 0.45 });
    cloud.material = cloudMat;
    const rain = streaks(150, 0x4a90d9, 4.5, 7, 9, 0.85);
    g.add(cloud, rain.pts);
    let ph = 0;
    return {
      g, path: 'still', dur: 10,
      dispose: () => { rain.dispose(); cloudMat.dispose(); },
      tick(t: number, dt: number) {
        ph += dt;
        rain.tick(t, dt);
        cloud.position.x = Math.sin(ph * 0.4) * 1.5;
      },
    };
  },
  snowfall: () => {
    const g = new THREE.Group();
    const snow = falling(110, 0xfbf4e4, 0.24, 5, 7, 1.1);
    const drift = merged('snowdrift', [
      { c: 0xf7f7f2, g: L(), m: mat4(-1.5, 0.1, 0.5, 1.6, 0.4, 1.2) },
      { c: 0xf7f7f2, g: L(), m: mat4(1.6, 0.08, -0.6, 1.8, 0.35, 1.3) },
    ]);
    g.add(snow.pts, drift);
    return {
      g, path: 'still', dur: 13,
      dispose: () => snow.dispose(),
      tick(t: number, dt: number) { snow.tick(t, dt); },
    };
  },
  shooting_star: () => {
    const g = new THREE.Group();
    const star = M(S(), 0xfff6d8, 0.55, 0.55, 0.55, 0, 0, 0);
    star.material = glow(0xfff6d8, 1.5);
    const tail: Puff = puff(24, 0xffe89a, 0.55, 0.9);
    g.add(star, tail.pts);
    return {
      g, path: 'still', dur: 9, sfx: 'whoosh',
      dispose: () => { tail.dispose(); (star.material as THREE.Material).dispose(); },
      tick(t: number, _dt: number) {
        const k = (t % 2.7) / 2.7;
        star.position.set(-14 + k * 28, 12 - k * k * 7, -6);
        for (let i = 0; i < tail.n; i++) {
          const back = (i / tail.n) * 3;
          tail.pos[i * 3] = star.position.x - back;
          tail.pos[i * 3 + 1] = star.position.y + back * 0.25;
          tail.pos[i * 3 + 2] = star.position.z;
        }
        tail.pts.geometry.attributes.position.needsUpdate = true;
        const vis = k < 0.92 ? 1 : 0;
        star.visible = vis > 0;
        tail.pts.visible = vis > 0;
      },
    };
  },
  lotus_bloom: () => {
    const g = new THREE.Group();
    g.add(pond(2.6));
    const pads = merged('lotuspads', [
      { c: 0x3d7a57, g: G.disc(), m: mat4(-1.3, 0.08, 0.6, 0.7, 0.7, 1, -Math.PI / 2, 0, 0) },
      { c: 0x3d7a57, g: G.disc(), m: mat4(1.2, 0.08, -0.8, 0.55, 0.55, 1, -Math.PI / 2, 0, 0) },
    ]);
    const petals: THREE.Mesh[] = [];
    for (let i = 0; i < 8; i++) {
      const p = M(G.cone(), i % 2 ? 0xf2808e : 0xf4a8b8, 0.28, 0.8, 0.28, 0, 0.3, 0);
      const holder = new THREE.Group();
      holder.rotation.y = (i / 8) * TAU;
      p.position.set(0, 0.25, 0.35);
      holder.add(p);
      g.add(holder);
      petals.push(p);
    }
    const pod = M(S(), 0xf2b134, 0.22, 0.18, 0.22, 0, 0.35, 0);
    g.add(pads, pod);
    return {
      g, path: 'still', dur: 12,
      tick(t: number, _dt: number) {
        const k = Math.min(1, t / 7);
        petals.forEach((p, i) => {
          p.rotation.x = 1.1 - k * 0.85 + Math.sin(i) * 0.05;
        });
        pod.position.y = 0.2 + k * 0.2;
      },
    };
  },
  blossom_fall: () => {
    const g = new THREE.Group();
    const branch = M(G.cyl(), 0x6e4c34, 0.14, 3, 0.14, 0, 2.4, 0);
    branch.rotation.z = Math.PI / 2.3;
    const crown = merged('blossomcrown', [
      { c: 0xf4a8b8, g: L(), m: mat4(1.4, 3.4, 0, 1, 0.7, 0.9) },
      { c: 0xf2808e, g: L(), m: mat4(0.2, 3, 0.3, 0.9, 0.6, 0.8) },
      { c: 0xfbf4e4, g: L(), m: mat4(2.3, 2.9, -0.2, 0.7, 0.5, 0.6) },
    ]);
    const petals = falling(50, 0xf4a8b8, 0.2, 2.6, 3.4, 0.7);
    petals.pts.position.set(1, 0, 0);
    g.add(branch, crown, petals.pts);
    return {
      g, path: 'still', dur: 12,
      dispose: () => petals.dispose(),
      tick(t: number, dt: number) { petals.tick(t, dt); },
    };
  },
  autumn_leaves: () => {
    const g = new THREE.Group();
    const bush = merged('autumnbush', [
      { c: 0xe8742a, g: L(), m: mat4(0, 1, 0, 1.2, 0.9, 1) },
      { c: 0xc8402e, g: L(), m: mat4(1.1, 0.7, 0.4, 0.7, 0.55, 0.6) },
      { c: 0xf2b134, g: L(), m: mat4(-1, 0.7, -0.3, 0.7, 0.55, 0.6) },
    ]);
    const leaves = falling(55, 0xe8742a, 0.22, 3, 3, 0.9);
    g.add(bush, leaves.pts);
    let ph = 0;
    return {
      g, path: 'still', dur: 11,
      dispose: () => leaves.dispose(),
      tick(t: number, dt: number) {
        ph += dt;
        leaves.tick(t, dt);
        bush.rotation.y = Math.sin(ph * 0.6) * 0.06;
      },
    };
  },
  waves_crash: () => {
    const g = new THREE.Group();
    const sea = pond(4.5, 0, -3, 0x1673c9);
    const rings = [0, 1, 2].map(() => {
      const r = M(G.ring(), C.foam, 1, 1, 1, 0, 0.1, 1.5);
      r.rotation.x = -Math.PI / 2;
      return r;
    });
    const spray: Puff = puff(30, 0xf4fbff, 0.3, 0.9);
    g.add(sea, ...rings, spray.pts);
    return {
      g, path: 'still', dur: 10, sfx: 'whoosh',
      dispose: () => spray.dispose(),
      tick(t: number, _dt: number) {
        rings.forEach((r, i) => {
          const k = ((t * 0.5 + i / 3) % 1);
          r.scale.setScalar(0.6 + k * 3.4);
        });
        for (let i = 0; i < spray.n; i++) {
          const k = (t * 0.8 + i / spray.n) % 1;
          spray.pos[i * 3] = Math.cos(i * 2.4) * (0.5 + k * 1.6);
          spray.pos[i * 3 + 1] = 0.2 + Math.sin(k * Math.PI) * 2.2;
          spray.pos[i * 3 + 2] = 1.5 + Math.sin(i * 1.7) * (0.5 + k * 1.6);
        }
        spray.pts.geometry.attributes.position.needsUpdate = true;
      },
    };
  },
  waterfall_mist: () => {
    const g = new THREE.Group();
    const cliff = M(G.box(), C.rock, 2.4, 4.5, 1.6, 0, 2.2, -2.5);
    const lip = M(G.box(), 0x5e4637, 2.6, 0.4, 0.6, 0, 4.4, -1.8);
    const fall = falling(60, 0x9fd8ff, 0.3, 0.9, 4, 4.5);
    fall.pts.position.set(0, 0, -1.6);
    const mist: Puff = puff(20, 0xf4fbff, 0.5, 0.6);
    const sea = pond(2.4, 0, 0.5);
    g.add(cliff, lip, fall.pts, mist.pts, sea);
    let ph = 0;
    return {
      g, path: 'still', dur: 12, sfx: 'whoosh',
      dispose: () => { fall.dispose(); mist.dispose(); },
      tick(t: number, dt: number) {
        ph += dt;
        fall.tick(t, dt);
        for (let i = 0; i < mist.n; i++) {
          const a = rnd(0, TAU);
          mist.pos[i * 3] = Math.cos(a + ph) * (0.5 + (ph + i) % 1.5);
          mist.pos[i * 3 + 1] = 0.3 + ((ph * 0.7 + i * 0.13) % 1) * 1.4;
          mist.pos[i * 3 + 2] = 0.5 + Math.sin(a + ph) * 0.8;
        }
        mist.pts.geometry.attributes.position.needsUpdate = true;
      },
    };
  },
  desert_wind: () => {
    const g = new THREE.Group();
    const dust = falling(70, 0xe8c98a, 0.26, 5, 2.5, 0.35);
    const weed = M(S(), 0xb8894a, 0.4, 0.4, 0.4, -3, 0.4, 1);
    g.add(dust.pts, weed);
    let ph = 0;
    return {
      g, path: 'still', dur: 10, sfx: 'whoosh',
      dispose: () => dust.dispose(),
      tick(t: number, dt: number) {
        ph += dt;
        // wind blows +x: recycle the faller manually
        for (let i = 0; i < 70; i++) {
          dust.pts.geometry.attributes.position.array[i * 3] += dt * 3 * (0.6 + (i % 4) * 0.2);
          if (dust.pts.geometry.attributes.position.array[i * 3] > 5) {
            dust.pts.geometry.attributes.position.array[i * 3] = -5;
          }
        }
        dust.pts.geometry.attributes.position.needsUpdate = true;
        weed.position.x = -3 + ((t * 1.4) % 7);
        weed.position.y = 0.4 + Math.abs(Math.sin(t * 3)) * 0.5;
        weed.rotation.z = -t * 4;
        void ph;
      },
    };
  },
  monsoon_clouds: () => {
    const g = new THREE.Group();
    // towering soft grey-blue monsoon bellies with sunlit tops, never black
    const clouds = merged('monsoon4', [
      { c: 0xb4c7d8, g: L(), m: mat4(-2.6, 7.2, -1, 2.4, 1.3, 1.8) },
      { c: 0xc2d2e0, g: L(), m: mat4(0.2, 7.8, 0, 2.9, 1.5, 2) },
      { c: 0xb4c7d8, g: L(), m: mat4(3, 7.1, 1, 2.1, 1.1, 1.6) },
      { c: 0xb4c7d8, g: L(), m: mat4(-0.9, 6.7, 0.4, 1.9, 1, 1.4) },
      { c: 0xc2d2e0, g: L(), m: mat4(1.9, 6.8, -0.6, 1.8, 1, 1.4) },
      { c: 0xe8f1f8, g: L(), m: mat4(-1, 8.9, -0.5, 1.9, 0.8, 1.3) },
      { c: 0xe8f1f8, g: L(), m: mat4(1.6, 9, 0.3, 2, 0.85, 1.4) },
      { c: 0xe8f1f8, g: L(), m: mat4(0.2, 9.3, -0.9, 1.6, 0.7, 1.1) },
    ]);
    const rain = streaks(210, 0x3a7fc9, 5.5, 7.5, 10.5, 0.9);
    const bolt = M(G.box(), 0xfff6d8, 0.18, 2.2, 0.18, 2.5, 6, -1);
    bolt.material = glow(0xfff6d8, 1.6);
    // faint self-light so the bellies stay grey-blue under any scene light
    const cloudMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0, emissive: 0x6b7f92, emissiveIntensity: 0.45 });
    clouds.material = cloudMat;
    g.add(clouds, rain.pts, bolt);
    let ph = 0;
    return {
      g, path: 'still', dur: 11, sfx: 'whoosh',
      dispose: () => { rain.dispose(); cloudMat.dispose(); (bolt.material as THREE.Material).dispose(); },
      tick(t: number, dt: number) {
        ph += dt;
        rain.tick(t, dt);
        clouds.position.x = Math.sin(ph * 0.3) * 1.2;
        const flash = (ph % 4) < 0.18 ? 1 : 0;
        bolt.visible = flash > 0;
        bolt.scale.y = flash ? 1 : 0.01;
      },
    };
  },
  starry_sky: () => {
    const g = new THREE.Group();
    const stars: Puff = puff(120, 0xfff6d8, 0.32, 1);
    for (let i = 0; i < stars.n; i++) {
      const a = rnd(0, TAU), e = rnd(0.15, 1.2), r = rnd(18, 30);
      stars.pos[i * 3] = Math.cos(a) * Math.cos(e) * r;
      stars.pos[i * 3 + 1] = Math.sin(e) * r * 0.6 + 4;
      stars.pos[i * 3 + 2] = Math.sin(a) * Math.cos(e) * r;
    }
    const moon = M(S(), 0xf7f7f2, 1.4, 1.4, 1.4, 12, 14, -10);
    g.add(stars.pts, moon);
    return {
      g, path: 'still', dur: 13,
      dispose: () => stars.dispose(),
      tick(t: number, _dt: number) {
        stars.pts.geometry.attributes.position.needsUpdate = true;
        (stars.pts.material as THREE.PointsMaterial).opacity = 0.7 + Math.sin(t * 2.2) * 0.3;
        moon.position.y = 14 + Math.sin(t * 0.3) * 0.5;
      },
    };
  },
  butterflies: () => {
    const g = new THREE.Group();
    const flowers = merged('mflowers', [
      { c: 0xd63e5a, g: L(), m: mat4(-1.4, 0.35, 0.6, 0.3, 0.3, 0.3) },
      { c: 0xf2b134, g: L(), m: mat4(1.3, 0.4, -0.7, 0.32, 0.32, 0.32) },
      { c: 0xfbf4e4, g: L(), m: mat4(0.2, 0.3, 1.4, 0.28, 0.28, 0.28) },
      { c: 0x3d7a57, g: G.cyl(), m: mat4(-1.4, 0.12, 0.6, 0.05, 0.25, 0.05) },
      { c: 0x3d7a57, g: G.cyl(), m: mat4(1.3, 0.12, -0.7, 0.05, 0.25, 0.05) },
      { c: 0x3d7a57, g: G.cyl(), m: mat4(0.2, 0.1, 1.4, 0.05, 0.2, 0.05) },
    ]);
    g.add(flowers);
    const cols = [0xf2a33a, 0x6fb8ff, 0xd63e5a];
    const bs = cols.map((c) => {
      const b = new THREE.Group();
      const wm = clay(c);
      const wl = new THREE.Mesh(G.wing(), wm);
      wl.scale.set(0.28, 0.28, 0.28);
      const wr = new THREE.Mesh(G.wing(), wm);
      wr.scale.set(-0.28, 0.28, 0.28);
      b.add(wl, wr);
      b.position.set(rnd(-2, 2), rnd(1, 2.4), rnd(-2, 2));
      g.add(b);
      return { b, wl, wr, off: rnd(0, 6), r: rnd(1, 2.4) };
    });
    let ph = rnd(0, 6);
    return {
      g, path: 'still', dur: 11,
      tick(_t: number, dt: number) {
        ph += dt * 1.2;
        bs.forEach((x) => {
          const a = ph + x.off;
          x.b.position.set(Math.cos(a) * x.r, 1.6 + Math.sin(a * 2.3) * 0.7, Math.sin(a * 1.3) * x.r);
          x.b.rotation.y = -a;
          const f = Math.sin(ph * 18 + x.off) * 0.9;
          x.wl.rotation.z = 0.2 + f;
          x.wr.rotation.z = -0.2 - f;
        });
      },
    };
  },
  fireflies: () => {
    const g = new THREE.Group();
    const bushes = merged('fbush', [
      { c: 0x2f5a32, g: L(), m: mat4(-1.6, 0.5, 0.4, 1, 0.7, 0.9) },
      { c: 0x2f5a32, g: L(), m: mat4(1.5, 0.55, -0.5, 1.1, 0.75, 0.9) },
      { c: 0x24603a, g: L(), m: mat4(0, 0.4, 1.2, 0.9, 0.6, 0.8) },
    ]);
    const n = 26;
    const sp: Puff = puff(n, 0xffe89a, 0.35, 0.95);
    for (let i = 0; i < n; i++) {
      sp.pos[i * 3] = rnd(-3, 3);
      sp.pos[i * 3 + 1] = rnd(0.4, 2.6);
      sp.pos[i * 3 + 2] = rnd(-3, 3);
      sp.vel[i * 3] = rnd(-0.3, 0.3);
      sp.vel[i * 3 + 1] = rnd(-0.15, 0.25);
      sp.vel[i * 3 + 2] = rnd(-0.3, 0.3);
    }
    g.add(bushes, sp.pts);
    return {
      g, path: 'still', dur: 13,
      dispose: () => sp.dispose(),
      tick(_t: number, dt: number) {
        for (let i = 0; i < n; i++) {
          sp.pos[i * 3] += (sp.vel[i * 3] + Math.sin(_t * 2 + i) * 0.15) * dt;
          sp.pos[i * 3 + 1] += sp.vel[i * 3 + 1] * dt;
          sp.pos[i * 3 + 2] += (sp.vel[i * 3 + 2] + Math.cos(_t * 1.7 + i * 2) * 0.15) * dt;
          if (sp.pos[i * 3 + 1] < 0.3 || sp.pos[i * 3 + 1] > 2.8) sp.vel[i * 3 + 1] *= -1;
          if (Math.abs(sp.pos[i * 3]) > 3.2) sp.vel[i * 3] *= -1;
          if (Math.abs(sp.pos[i * 3 + 2]) > 3.2) sp.vel[i * 3 + 2] *= -1;
        }
        sp.pts.geometry.attributes.position.needsUpdate = true;
        (sp.pts.material as THREE.PointsMaterial).opacity = 0.65 + Math.sin(_t * 3) * 0.3;
      },
    };
  },
};
