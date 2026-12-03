// FR sets 2: cave bulls, abbey towers + spire, blossom trees, feast tables,
// the little sun, bunting, soup pot, border booth + stamp, fireworks.
import * as THREE from 'three';
import { G, M, clay, glow, mat4, merged, puff, track, type Puff, type Trash } from './fr-shared.ts';

/** Shallow pond: disc + foam rim. 2 draws. */
export function makePond(r: number, color = 0x2fc6d6): THREE.Group {
  const g = new THREE.Group();
  const d = M(G.disc(), color, r, r, 1, 0, 0.06, 0);
  d.rotation.x = -Math.PI / 2;
  d.castShadow = false;
  const rim = M(G.ring(), 0xf4fbff, r * 1.02, r * 1.02, 1, 0, 0.07, 0);
  rim.rotation.x = -Math.PI / 2;
  rim.castShadow = false;
  g.add(d, rim);
  return g;
}

// ---------- cave wall with glowing painted bulls (canvas texture) ----------
export interface Cave { g: THREE.Group; bullMat: THREE.MeshStandardMaterial; update(t: number, lit: boolean): void }
function paintBulls(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 256;
  const g2 = c.getContext('2d')!;
  g2.fillStyle = '#c9a878';
  g2.fillRect(0, 0, 512, 256);
  // rock blotches
  g2.fillStyle = 'rgba(120,90,60,0.25)';
  for (let i = 0; i < 40; i++) {
    g2.beginPath();
    g2.ellipse(Math.random() * 512, Math.random() * 256, 12 + Math.random() * 30, 8 + Math.random() * 18, Math.random() * 3, 0, 7);
    g2.fill();
  }
  const bull = (x: number, y: number, s: number, col: string): void => {
    g2.strokeStyle = col; g2.fillStyle = col; g2.lineWidth = 5 * s; g2.lineCap = 'round';
    g2.beginPath(); // barrel body
    g2.ellipse(x, y, 60 * s, 30 * s, -0.08, 0, Math.PI * 2);
    g2.fill();
    g2.beginPath(); // lowered head
    g2.ellipse(x - 62 * s, y + 14 * s, 20 * s, 14 * s, 0.3, 0, Math.PI * 2);
    g2.fill();
    g2.lineWidth = 4 * s; // horns
    g2.beginPath(); g2.moveTo(x - 70 * s, y + 2 * s); g2.quadraticCurveTo(x - 84 * s, y - 18 * s, x - 64 * s, y - 22 * s); g2.stroke();
    g2.beginPath(); g2.moveTo(x - 58 * s, y + 4 * s); g2.quadraticCurveTo(x - 64 * s, y - 16 * s, x - 46 * s, y - 18 * s); g2.stroke();
    g2.lineWidth = 6 * s; // legs
    for (const lx of [-30, -8, 18, 40]) {
      g2.beginPath(); g2.moveTo(x + lx * s, y + 22 * s); g2.lineTo(x + (lx - 6) * s, y + 52 * s); g2.stroke();
    }
    g2.lineWidth = 3 * s; // tail
    g2.beginPath(); g2.moveTo(x + 58 * s, y - 6 * s); g2.quadraticCurveTo(x + 76 * s, y + 14 * s, x + 68 * s, y + 34 * s); g2.stroke();
  };
  bull(150, 110, 1.05, '#8a3a22');
  bull(360, 150, 0.8, '#3a2a1c');
  bull(250, 70, 0.55, '#a8542e');
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
export function makeCave(trash: Trash): Cave {
  const g = new THREE.Group();
  const wall = merged('fr-cave', [
    { c: 0xa8906c, g: G.cyl(), m: mat4(0, 2.2, -3.4, 6.5, 4.4, 1.2, 0, 0, 0) },
    { c: 0x8a7358, g: G.sph(), m: mat4(-6.2, 0.8, -2.4, 1.4, 1.6, 1.4) },
    { c: 0x8a7358, g: G.sph(), m: mat4(6.2, 0.8, -2.4, 1.4, 1.6, 1.4) },
  ]);
  const bullMat = track(trash, new THREE.MeshStandardMaterial({
    map: track(trash, paintBulls()), roughness: 0.9, metalness: 0,
    emissive: 0xff9a4a, emissiveMap: null, emissiveIntensity: 0,
  }));
  const bulls = new THREE.Mesh(track(trash, new THREE.PlaneGeometry(9, 4.5)), bullMat);
  bulls.position.set(0, 2.1, -2.15);
  g.add(wall, bulls);
  return {
    g, bullMat,
    update(t, lit) {
      bullMat.emissiveIntensity = lit
        ? 0.55 + Math.sin(t * 2.2) * 0.12
        : Math.max(0, bullMat.emissiveIntensity - 0.02);
    },
  };
}

// ---------- abbey hint: two towers + rose window + scaffold, golden spire ----------
export interface Abbey { g: THREE.Group; spire: THREE.Group; setHoist(k: number): void }
export function makeAbbey(): Abbey {
  const g = new THREE.Group();
  const stone = merged('fr-abbey', [
    { c: 0xd9cdb2, g: G.box(), m: mat4(-2.2, 2.5, 0, 2.4, 5, 2.4) },
    { c: 0xd9cdb2, g: G.box(), m: mat4(2.2, 2.5, 0, 2.4, 5, 2.4) },
    { c: 0xcabfa4, g: G.box(), m: mat4(0, 1.5, 0, 2.2, 3, 2) },
    { c: 0x8a7f6a, g: G.cone(), m: mat4(-2.2, 5.8, 0, 1.5, 1.6, 1.5) },
    { c: 0x8a7f6a, g: G.cone(), m: mat4(2.2, 5.8, 0, 1.5, 1.6, 1.5) },
    { c: 0xd9cdb2, g: G.torus(), m: mat4(0, 2.2, 1.0, 0.95, 0.95, 0.5) },
    // scaffold poles + planks
    { c: 0x8b6a4a, g: G.cyl(), m: mat4(-3.8, 2, 1.2, 0.08, 4, 0.08) },
    { c: 0x8b6a4a, g: G.cyl(), m: mat4(-1.2, 2, 1.2, 0.08, 4, 0.08) },
    { c: 0x8b6a4a, g: G.cyl(), m: mat4(1.2, 2, 1.2, 0.08, 4, 0.08) },
    { c: 0x8b6a4a, g: G.cyl(), m: mat4(3.8, 2, 1.2, 0.08, 4, 0.08) },
    { c: 0xa88058, g: G.box(), m: mat4(0, 2.6, 1.2, 8.4, 0.12, 0.8) },
    { c: 0xa88058, g: G.box(), m: mat4(0, 4.1, 1.2, 8.4, 0.12, 0.8) },
  ]);
  const rose = M(G.disc(), 0x3a6ea5, 0.8, 0.8, 1, 0, 2.2, 1.02, 0x3a6ea5, 0.5);
  const spire = new THREE.Group();
  const needle = M(G.cone(), 0xe8b53a, 0.7, 2.6, 0.7, 0, 1.3, 0, 0xe8b53a, 0.45);
  const ropeL = M(G.cyl(), 0x6b4a30, 0.03, 1, 0.03, -0.8, -0.4, 0);
  ropeL.rotation.z = 0.3;
  const ropeR = M(G.cyl(), 0x6b4a30, 0.03, 1, 0.03, 0.8, -0.4, 0);
  ropeR.rotation.z = -0.3;
  spire.add(needle, ropeL, ropeR);
  spire.position.set(0, -1.5, 0);
  g.add(stone, rose, spire);
  return { g, spire, setHoist: (k) => spire.position.set(0, -1.5 + k * 4.5, 0) };
}

// ---------- blossom tree + falling petals ----------
export interface Blossoms { g: THREE.Group; petals: Puff; update(t: number, dt: number): void }
export function makeBlossom(trash: Trash, x: number, z: number): Blossoms {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  const tree = merged(`fr-blossom-${x}`, [
    { c: 0x6b4a30, g: G.cyl(), m: mat4(0, 1, 0, 0.3, 2, 0.3) },
    { c: 0xe8a8c4, g: G.sph(), m: mat4(0, 2.8, 0, 1.8, 1.4, 1.8) },
    { c: 0xd98aa8, g: G.sph(), m: mat4(1.1, 2.3, 0.4, 1.1, 0.9, 1.1) },
    { c: 0xf2c4d8, g: G.sph(), m: mat4(-1, 2.4, -0.3, 1, 0.85, 1) },
  ]);
  g.add(tree);
  const petals = puff(trash, 60, 0xf2c4d8, 0.22, 0.95);
  for (let i = 0; i < petals.n; i++) {
    petals.pos[i * 3] = x + (Math.random() - 0.5) * 4;
    petals.pos[i * 3 + 1] = 2 + Math.random() * 3;
    petals.pos[i * 3 + 2] = z + (Math.random() - 0.5) * 4;
    petals.vel[i * 3] = (Math.random() - 0.5) * 0.3;
    petals.vel[i * 3 + 1] = -0.4 - Math.random() * 0.4;
    petals.vel[i * 3 + 2] = (Math.random() - 0.5) * 0.3;
  }
  g.add(petals.pts);
  return {
    g, petals,
    update(_t, dt) {
      const p = petals.pos, v = petals.vel;
      for (let i = 0; i < petals.n; i++) {
        p[i * 3] += (v[i * 3] + Math.sin(_t * 2 + i) * 0.2) * dt;
        p[i * 3 + 1] += v[i * 3 + 1] * dt;
        p[i * 3 + 2] += v[i * 3 + 2] * dt;
        if (p[i * 3 + 1] < 0.05) { p[i * 3 + 1] = 4.5; p[i * 3] = x + (Math.random() - 0.5) * 4; }
      }
      (petals.pts.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    },
  };
}

// ---------- long feast table with dishes (2 draws) ----------
export function makeTable(seats: number): THREE.Group {
  const g = new THREE.Group();
  const L = seats * 0.85;
  const wood = merged(`fr-table-${seats}`, [
    { c: 0xa88058, g: G.box(), m: mat4(0, 0.75, 0, L, 0.12, 1.2) },
    { c: 0x8a6848, g: G.box(), m: mat4(-L / 2 + 0.3, 0.35, 0, 0.18, 0.7, 1) },
    { c: 0x8a6848, g: G.box(), m: mat4(L / 2 - 0.3, 0.35, 0, 0.18, 0.7, 1) },
    { c: 0x8a6848, g: G.box(), m: mat4(0, 0.42, 1.05, L * 0.9, 0.1, 0.3) },
    { c: 0x8a6848, g: G.box(), m: mat4(0, 0.42, -1.05, L * 0.9, 0.1, 0.3) },
  ]);
  g.add(wood);
  const dishes: Array<{ c: number; g: THREE.BufferGeometry; m: THREE.Matrix4 }> = [];
  for (let i = 0; i < seats; i++) {
    const x = -L / 2 + 0.6 + (i * (L - 1.2)) / Math.max(1, seats - 1);
    for (const sz of [1, -1]) {
      dishes.push({ c: 0xfbf4e4, g: G.cyl(), m: mat4(x, 0.84, sz * 0.38, 0.2, 0.04, 0.2) });
      dishes.push({ c: 0xc8443a, g: G.sph(), m: mat4(x + 0.05, 0.92, sz * 0.38, 0.07, 0.06, 0.07) });
    }
  }
  dishes.push({ c: 0xf2c94c, g: G.cyl(), m: mat4(0, 0.95, 0, 0.35, 0.2, 0.35) }); // cheese board
  dishes.push({ c: 0x8a3a22, g: G.sph(), m: mat4(-L / 4, 0.95, 0, 0.3, 0.2, 0.22) }); // roast
  dishes.push({ c: 0x3f8a3f, g: G.sph(), m: mat4(L / 4, 0.93, 0.1, 0.14, 0.12, 0.14) }); // olives
  dishes.push({ c: 0x3f8a3f, g: G.sph(), m: mat4(L / 4 + 0.2, 0.93, -0.1, 0.14, 0.12, 0.14) });
  g.add(merged(`fr-dishes-${seats}`, dishes));
  return g;
}

// ---------- the little sun: glowing sphere with ray spikes on a stand ----------
export interface SunModel { g: THREE.Group; core: THREE.Mesh; update(t: number, lit: number): void }
export function makeSun(trash: Trash): SunModel {
  const g = new THREE.Group();
  const stand = M(G.cyl(), 0x6b4a30, 0.16, 1.5, 0.16, 0, 0.75, 0);
  const foot = M(G.cyl(), 0x6b4a30, 0.45, 0.14, 0.45, 0, 0.07, 0);
  const halo = new THREE.Mesh(G.torus(), track(trash, glow(0xffc46a, 0.8)));
  halo.scale.set(0.95, 0.95, 0.6);
  halo.position.y = 1.7;
  const core = new THREE.Mesh(G.sph(), track(trash, glow(0xffb53a, 0.4)));
  core.scale.setScalar(0.55);
  core.position.y = 1.7;
  g.add(stand, foot, halo, core);
  return {
    g, core,
    update(t, lit) {
      (core.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.3 + lit * (1.6 + Math.sin(t * 3) * 0.2);
      halo.rotation.z = t * 0.3;
    },
  };
}

// ---------- bunting: two poles + sagging flag line (2 draws) ----------
export function makeBunting(colors: number[]): THREE.Group {
  const g = new THREE.Group();
  const poles = merged(`fr-bunt-${colors.length}`, [
    { c: 0x6b4a30, g: G.cyl(), m: mat4(-5, 1.75, 0, 0.09, 3.5, 0.09) },
    { c: 0x6b4a30, g: G.cyl(), m: mat4(5, 1.75, 0, 0.09, 3.5, 0.09) },
    { c: 0xe8b53a, g: G.sph(), m: mat4(-5, 3.55, 0, 0.14, 0.14, 0.14) },
    { c: 0xe8b53a, g: G.sph(), m: mat4(5, 3.55, 0, 0.14, 0.14, 0.14) },
  ]);
  g.add(poles);
  const flags: Array<{ c: number; g: THREE.BufferGeometry; m: THREE.Matrix4 }> = [];
  const n = 9;
  for (let i = 0; i < n; i++) {
    const k = i / (n - 1);
    const x = -4.6 + k * 9.2;
    const y = 3.45 - Math.sin(k * Math.PI) * 0.55;
    flags.push({ c: colors[i % colors.length]!, g: G.cone(), m: mat4(x, y - 0.18, 0, 0.22, 0.4, 0.06, Math.PI, 0, 0) });
  }
  g.add(merged(`fr-flags-${colors.length}`, flags));
  return g;
}

// ---------- soup pot with ladle (2 draws) ----------
export function makeSoupPot(): THREE.Group {
  const g = new THREE.Group();
  const pot = merged('fr-pot', [
    { c: 0x3a3f45, g: G.cyl(), m: mat4(0, 0.45, 0, 0.7, 0.8, 0.7) },
    { c: 0xe8742a, g: G.cyl(), m: mat4(0, 0.86, 0, 0.6, 0.06, 0.6) },
    { c: 0x6b4a30, g: G.box(), m: mat4(-0.9, 0.1, 0, 0.18, 0.2, 0.18) },
    { c: 0x6b4a30, g: G.box(), m: mat4(0.9, 0.1, 0, 0.18, 0.2, 0.18) },
    { c: 0x6b4a30, g: G.box(), m: mat4(0, 0.1, -0.9, 0.18, 0.2, 0.18) },
    { c: 0x6b4a30, g: G.box(), m: mat4(0, 0.1, 0.9, 0.18, 0.2, 0.18) },
    { c: 0x8a6848, g: G.cyl(), m: mat4(0.5, 1.1, 0.2, 0.035, 0.9, 0.035, 0, 0, 0.5) },
    { c: 0xc8c0b0, g: G.sph(), m: mat4(0.85, 0.95, 0.2, 0.12, 0.08, 0.12) },
  ]);
  g.add(pot);
  return g;
}

// ---------- border booth in French colours + stamp set ----------
export interface Booth { g: THREE.Group; passport: THREE.Group; ink: Puff; padMat: THREE.MeshStandardMaterial; update(t: number, stamped: boolean): void }
export function makeBooth(trash: Trash): Booth {
  const g = new THREE.Group();
  const hut = merged('fr-booth', [
    { c: 0x0055a4, g: G.box(), m: mat4(0, 1.4, 0, 2.6, 2.8, 2.2) },
    { c: 0xfbf4e4, g: G.box(), m: mat4(0, 2.9, 0, 3, 0.35, 2.6) },
    { c: 0xef4135, g: G.box(), m: mat4(0, 3.35, 0, 3.2, 0.5, 2.8) },
    { c: 0xfbf4e4, g: G.box(), m: mat4(0, 1.5, 1.12, 1.4, 1, 0.06) }, // window
    { c: 0x6b4a30, g: G.box(), m: mat4(0, 0.55, 1.12, 1.4, 0.1, 0.1) }, // sill
    { c: 0x8a6848, g: G.box(), m: mat4(-0.8, 0.5, 1.5, 0.9, 1, 0.5) }, // desk
  ]);
  g.add(hut);
  const padMat = track(trash, new THREE.MeshStandardMaterial({ color: 0xc8443a, roughness: 0.5 }));
  const pad = new THREE.Mesh(G.box(), padMat);
  pad.scale.set(0.5, 0.08, 0.5);
  pad.position.set(-0.8, 1.04, 1.5);
  const passport = new THREE.Group();
  const book = new THREE.Mesh(G.box(), clay(0x23395d));
  book.scale.set(0.34, 0.05, 0.46);
  const pages = new THREE.Mesh(G.box(), clay(0xfbf4e4));
  pages.scale.set(0.3, 0.055, 0.42);
  passport.add(book, pages);
  passport.position.set(-0.8, 1.2, 1.5);
  const stamp = merged('fr-stamp', [
    { c: 0x8b5a34, g: G.cyl(), m: mat4(0, 0.14, 0, 0.09, 0.16, 0.09) },
    { c: 0xc8443a, g: G.cyl(), m: mat4(0, 0.03, 0, 0.16, 0.06, 0.16) },
  ]);
  stamp.position.set(0.6, 1.1, 1.5);
  const ink = puff(trash, 60, 0xc8443a, 0.12, 1);
  ink.pts.position.set(-0.8, 1.15, 1.5);
  g.add(pad, passport, stamp, ink.pts);
  return {
    g, passport, ink, padMat,
    update(_t, stamped) {
      padMat.color.setHex(stamped ? 0xef4135 : 0xc8443a);
    },
  };
}

// ---------- fireworks: rockets rise then burst (1 draw call) ----------
export interface Fireworks { pts: THREE.Points; update(t: number, dt: number, go: boolean): void }
export function makeFireworks(trash: Trash, n = 5): Fireworks {
  const per = 60;
  const total = n * per;
  const pos = new Float32Array(total * 3);
  const geo = track(trash, new THREE.BufferGeometry());
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const cols = new Float32Array(total * 3);
  const palette = [[0.94, 0.25, 0.2], [0.25, 0.55, 0.96], [1, 0.8, 0.3], [0.5, 0.9, 0.5], [0.9, 0.5, 0.95]];
  for (let r = 0; r < n; r++) {
    const c = palette[r % palette.length]!;
    for (let i = 0; i < per; i++) {
      cols[(r * per + i) * 3] = c[0];
      cols[(r * per + i) * 3 + 1] = c[1];
      cols[(r * per + i) * 3 + 2] = c[2];
    }
  }
  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  const mt = track(trash, new THREE.PointsMaterial({
    size: 0.5, vertexColors: true, transparent: true, opacity: 0.95, depthWrite: false,
  }));
  const pts = new THREE.Points(geo, mt);
  pts.frustumCulled = false;
  const state = Array.from({ length: n }, (_, r) => ({
    x: -8 + r * 4, z: -6 - (r % 2) * 3, t0: r * 1.4, seed: r * 7.3,
  }));
  return {
    pts,
    update(t, _dt, go) {
      for (let r = 0; r < n; r++) {
        const s = state[r]!;
        // the show loops every 9 s once lit, so the finale sky stays alive
        const lt = go ? (((t - s.t0) % 9) + 9) % 9 : -1;
        for (let i = 0; i < per; i++) {
          const k = (r * per + i) * 3;
          const a = ((i * 2.399) + s.seed) % (Math.PI * 2);
          const sp = 2 + ((i * 37) % 40) / 20;
          if (lt < 0 || lt > 5) { pos[k] = s.x; pos[k + 1] = -10; pos[k + 2] = s.z; }
          else if (lt < 1.2) { // rocket rises
            pos[k] = s.x; pos[k + 1] = lt * 7.5; pos[k + 2] = s.z;
          } else { // burst shell, then ash falls out of frame
            const bt = lt - 1.2;
            pos[k] = s.x + Math.cos(a) * sp * bt;
            pos[k + 1] = 9 + Math.sin(a * 1.7) * sp * bt - bt * bt * 2.2;
            pos[k + 2] = s.z + Math.sin(a) * sp * bt;
          }
        }
      }
      (pts.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    },
  };
}

// ---------- small dressing: comic board, suitcase, water bowl, lantern, plane tree ----------
export function makeComicBoard(trash: Trash): THREE.Group {
  const g = new THREE.Group();
  const c = document.createElement('canvas');
  c.width = 256; c.height = 160;
  const g2 = c.getContext('2d')!;
  g2.fillStyle = '#f2b134'; g2.fillRect(0, 0, 256, 160);
  g2.fillStyle = '#c8443a';
  g2.beginPath(); g2.arc(64, 70, 40, 0, 7); g2.fill();
  g2.fillStyle = '#23395d';
  g2.beginPath(); g2.arc(160, 90, 48, 0, 7); g2.fill();
  g2.fillStyle = '#fbf4e4';
  g2.font = '700 44px sans-serif'; g2.textAlign = 'center';
  g2.fillText('BD!', 160, 106);
  g2.fillStyle = '#17212b'; g2.font = '700 30px sans-serif';
  g2.fillText('ASTRO', 64, 82);
  const tex = track(trash, new THREE.CanvasTexture(c));
  tex.colorSpace = THREE.SRGBColorSpace;
  const board = new THREE.Mesh(track(trash, new THREE.BoxGeometry(2.2, 1.4, 0.08)),
    track(trash, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 })));
  board.position.y = 1.2;
  board.castShadow = true;
  const legs = merged('fr-comic-legs', [
    { c: 0x6b4a30, g: G.cyl(), m: mat4(-0.8, 0.25, 0, 0.06, 0.5, 0.06) },
    { c: 0x6b4a30, g: G.cyl(), m: mat4(0.8, 0.25, 0, 0.06, 0.5, 0.06) },
  ]);
  g.add(board, legs);
  return g;
}
export function makeSuitcase(): THREE.Mesh {
  return merged('fr-case', [
    { c: 0x8a5a3a, g: G.box(), m: mat4(0, 0.25, 0, 0.6, 0.45, 0.22) },
    { c: 0x3a3f45, g: G.box(), m: mat4(0, 0.25, 0, 0.62, 0.1, 0.24) },
    { c: 0xe8b53a, g: G.box(), m: mat4(0, 0.52, 0, 0.2, 0.08, 0.06) },
  ]);
}
export function makeBowl(): THREE.Mesh {
  return merged('fr-bowl', [
    { c: 0x3a6ea5, g: G.cyl(), m: mat4(0, 0.1, 0, 0.28, 0.18, 0.28) },
    { c: 0x9fd8ff, g: G.cyl(), m: mat4(0, 0.18, 0, 0.24, 0.03, 0.24) },
  ]);
}
export function makeLantern(trash: Trash): THREE.Mesh {
  const m = new THREE.Mesh(G.sph(), track(trash, glow(0xffc46a, 1.2)));
  m.scale.set(0.16, 0.2, 0.16);
  return m;
}
export function makePlaneTree(): THREE.Group {
  const g = new THREE.Group();
  const tree = merged('fr-planetree', [
    { c: 0x8a7a5e, g: G.cyl(), m: mat4(0, 1.5, 0, 0.35, 3, 0.35) },
    { c: 0x5a8a3f, g: G.sph(), m: mat4(0, 3.8, 0, 2.2, 1.4, 2.2) },
    { c: 0x6aa84f, g: G.sph(), m: mat4(1.4, 3.1, 0.5, 1.3, 0.9, 1.3) },
    { c: 0x4a7a35, g: G.sph(), m: mat4(-1.3, 3.2, -0.4, 1.2, 0.85, 1.2) },
  ]);
  g.add(tree);
  return g;
}
