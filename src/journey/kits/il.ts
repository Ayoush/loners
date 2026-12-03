// Israel arrival kit: Mediterranean gold, olive hills, Galilee green.
// Land dresses a 200 m road stretch in ONE merged clay mesh; every chapter
// owns big lively scenes; the border post stamps the passport with a thump.
import * as THREE from 'three';
import type { SceneCtx, StagedScene, CountryKit } from '../kit-types.ts';
import { COATS, M4, SKIN, cast, clayMat, craneShot, groundDisc, idleCrowd, lowShot, orbitShot, pushShot, bakeStatic, bake, type Part } from './il-clay.ts';
import { kidLook, marketWakes, schoolGate, threeScripts, welcomeCliffs } from './il-scenes-a.ts';
import { fridayTable, hummusBowl, purimParade, tasteTwice } from './il-scenes-b.ts';
import { dripDesert, littleSuns, marathon, tapWater } from './il-scenes-c.ts';
import { extraPlate, fieldClinic, parcelRoom, rescuePlane, shortWalk } from './il-scenes-d.ts';
import { haifaTerraces, twoKitchens } from './il-scenes-e.ts';
import { masadaSunrise, scrollCave } from './il-scenes-f.ts';

const geoCache = new Map<string, THREE.BufferGeometry>();

// ---------- land: flora + horizon, one draw call each ----------

function oliveParts(out: Part[], x: number, y: number, z: number, s: number, lean: number): void {
  out.push({ g: new THREE.CylinderGeometry(0.14 * s, 0.2 * s, 1.8 * s, 6), c: '#6e5a44', m: M4(x, y + 0.9 * s, z, { rz: lean }) });
  out.push({ g: new THREE.IcosahedronGeometry(1.15 * s, 1), c: '#8a9a5a', m: M4(x + lean * 2, y + 2.2 * s, z, { s: 1, sy: 0.7 }) });
  out.push({ g: new THREE.IcosahedronGeometry(0.8 * s, 1), c: '#7a8a52', m: M4(x + 0.8 * s, y + 1.8 * s, z + 0.4, { s: 1, sy: 0.7 }) });
  out.push({ g: new THREE.IcosahedronGeometry(0.7 * s, 1), c: '#9aaa66', m: M4(x - 0.8 * s, y + 1.9 * s, z - 0.3, { s: 1, sy: 0.7 }) });
}

function cypressParts(out: Part[], x: number, y: number, z: number, s: number): void {
  out.push({ g: new THREE.CylinderGeometry(0.09 * s, 0.12 * s, 0.5 * s, 5), c: '#5e4c38', m: M4(x, y + 0.25 * s, z) });
  out.push({ g: new THREE.ConeGeometry(0.55 * s, 3.2 * s, 7), c: '#2e5a34', m: M4(x, y + 2 * s, z) });
}

/** A palm frond: yawed to its azimuth, then pitched down in its own frame so every frond truly droops. */
function frond(out: Part[], x: number, y: number, z: number, s: number, a: number, droop: number, c: string): void {
  const yaw = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -a + Math.PI / 2, 0));
  yaw.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(droop, 0, 0)));
  const m = new THREE.Matrix4().compose(
    new THREE.Vector3(x + Math.cos(a) * 0.9 * s, y, z + Math.sin(a) * 0.9 * s),
    yaw, new THREE.Vector3(1, 1, 1));
  out.push({ g: new THREE.BoxGeometry(0.32 * s, 0.045 * s, 1.7 * s), c, m });
}

function palmParts(out: Part[], x: number, y: number, z: number, s: number, ry: number): void {
  out.push({ g: new THREE.CylinderGeometry(0.16 * s, 0.26 * s, 3.6 * s, 7), c: '#8a6a45', m: M4(x, y + 1.8 * s, z, { rz: 0.06 }) });
  // Two tiers of drooping fronds for a full date-palm crown.
  for (let i = 0; i < 7; i++) {
    frond(out, x, y + 3.62 * s, z, s, ry + (i / 7) * Math.PI * 2, 0.55, '#4d8a3a');
  }
  for (let i = 0; i < 5; i++) {
    frond(out, x, y + 3.35 * s, z, s, ry + (i / 5) * Math.PI * 2 + 0.5, 0.95, '#5e9a44');
  }
  out.push({ g: new THREE.IcosahedronGeometry(0.4 * s, 0), c: '#3d7a33', m: M4(x, y + 3.55 * s, z) });
  for (let i = 0; i < 4; i++) {
    out.push({ g: new THREE.SphereGeometry(0.13 * s, 6, 5), c: '#8a5a2e', m: M4(x + 0.25 * (i - 1.5), y + 3.3 * s, z + 0.2) });
  }
}

function dressFlora(root: THREE.Group, x0: number, x1: number, rng: () => number, heightAt: (x: number, z: number) => number): void {
  const out: Part[] = [];
  const len = x1 - x0;
  const n = Math.max(8, Math.round(len / 12));
  for (let i = 0; i < n; i++) {
    const x = x0 + (i / n) * len + (rng() - 0.5) * 6;
    for (const side of [-1, 1]) {
      if (rng() < 0.25) continue;
      const z = side * (7 + rng() * 14);
      oliveParts(out, x + (rng() - 0.5) * 4, heightAt(x, z), z, 0.8 + rng() * 0.6, (rng() - 0.5) * 0.2);
    }
  }
  for (let i = 0; i < Math.round(len / 20); i++) {
    const x = x0 + rng() * len;
    const z = (rng() < 0.5 ? -1 : 1) * (9 + rng() * 22);
    cypressParts(out, x, heightAt(x, z), z, 0.9 + rng() * 0.7);
  }
  for (let i = 0; i < Math.max(3, Math.round(len / 60)); i++) {
    const x = x0 + rng() * len;
    const z = (rng() < 0.5 ? -1 : 1) * (5 + rng() * 6);
    palmParts(out, x, heightAt(x, z), z, 0.9 + rng() * 0.4, rng() * 6);
  }
  // Bougainvillea splashes near the road, green shrubs and gold tufts beyond.
  for (let i = 0; i < Math.round(len / 25); i++) {
    const x = x0 + rng() * len;
    const z = (rng() < 0.5 ? -1 : 1) * (4.5 + rng() * 3);
    out.push({ g: new THREE.IcosahedronGeometry(0.5, 1), c: '#3d7a3a', m: M4(x, heightAt(x, z) + 0.3, z, { s: 1, sy: 0.7 }) });
    out.push({ g: new THREE.IcosahedronGeometry(0.34, 0), c: '#c46aa8', m: M4(x + 0.2, heightAt(x, z) + 0.55, z) });
  }
  for (let i = 0; i < Math.round(len / 6); i++) {
    const x = x0 + rng() * len;
    const z = (rng() < 0.5 ? -1 : 1) * (5 + rng() * 38);
    const y = heightAt(x, z);
    if (rng() < 0.4) {
      out.push({ g: new THREE.IcosahedronGeometry(0.4 + rng() * 0.4, 1), c: rng() < 0.5 ? '#4d7a44' : '#5e8a3a', m: M4(x, y + 0.25, z, { s: 1, sy: 0.7 }) });
    } else {
      out.push({ g: new THREE.ConeGeometry(0.14, 0.55, 5), c: rng() < 0.5 ? '#a6d95a' : '#c4a35a', m: M4(x, y + 0.27, z) });
    }
  }
  for (let i = 0; i < Math.round(len / 18); i++) {
    const x = x0 + rng() * len;
    const z = (rng() < 0.5 ? -1 : 1) * (6 + rng() * 30);
    out.push({ g: new THREE.DodecahedronGeometry(0.3 + rng() * 0.5, 0), c: '#8a7a62', m: M4(x, heightAt(x, z) + 0.1, z, { ry: rng() * 3 }) });
  }
  // Desert-bloom dots: red and purple anemones in drifts.
  for (let i = 0; i < Math.round(len / 14); i++) {
    const x = x0 + rng() * len;
    const z = (rng() < 0.5 ? -1 : 1) * (5 + rng() * 20);
    const y = heightAt(x, z);
    for (let j = 0; j < 4; j++) {
      out.push({
        g: new THREE.IcosahedronGeometry(0.09, 0),
        c: ['#c8402e', '#8a3a5a', '#fbf4e4', '#e86a8a'][(i + j) % 4]!,
        m: M4(x + (rng() - 0.5) * 1.4, y + 0.12, z + (rng() - 0.5) * 1.4),
      });
    }
  }
  const geo = bake(out);
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  root.add(mesh);
}

function dressHorizon(root: THREE.Group): void {
  const out: Part[] = [];
  // Galilee hill bands fading blue, Hermon snow peak, white village, sea strip.
  for (let i = 0; i < 7; i++) {
    out.push({
      g: new THREE.BoxGeometry(60 + (i % 3) * 25, 10 + (i % 2) * 6, 14), c: ['#7a9ab4', '#8aa8bc', '#93b2c4'][i % 3]!,
      m: M4(-180 + i * 60, 4, -170 - (i % 2) * 22, { ry: (i % 2 ? 0.2 : -0.15) }),
    });
  }
  out.push({ g: new THREE.ConeGeometry(26, 30, 7), c: '#e8eef2', m: M4(150, 12, -190) });
  out.push({ g: new THREE.ConeGeometry(30, 18, 7), c: '#6f8aa0', m: M4(150, 3, -190) });
  for (let i = 0; i < 6; i++) {
    out.push({ g: new THREE.BoxGeometry(6, 3.5 + (i % 3), 5), c: '#f3ead8', m: M4(-40 + i * 8, 1.8, -120, { ry: 0.1 * i }) });
    out.push({ g: new THREE.ConeGeometry(4.4, 1.8, 4), c: '#c9442f', m: M4(-40 + i * 8, 4.6 + (i % 3) * 0.5, -120, { ry: Math.PI / 4 }) });
  }
  out.push({ g: new THREE.BoxGeometry(120, 0.5, 40), c: '#2e5b8a', m: M4(-190, -0.2, -90) });
  const geo = bake(out);
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
  root.add(mesh);
}

// ---------- border: the friendly checkpoint + the stamp moment ----------

function borderBuilder(ctx: SceneCtx): StagedScene {
  const geos: THREE.BufferGeometry[] = [];
  const texs: THREE.CanvasTexture[] = [];
  groundDisc(ctx.root, ctx.radius, '#d9c48f', geos);

  const parts: Part[] = [
    // White booth with a blue roof, window and door facing the road.
    { g: new THREE.BoxGeometry(2.6, 2.4, 2.2), c: '#f3e6cf', m: M4(0, 1.2, -4) },
    { g: new THREE.BoxGeometry(3.2, 0.4, 2.8), c: '#0b3d91', m: M4(0, 2.6, -4) },
    { g: new THREE.BoxGeometry(1.6, 0.9, 0.1), c: '#23395d', m: M4(-0.2, 1.6, -2.88) },
    { g: new THREE.BoxGeometry(0.7, 1.6, 0.1), c: '#6b4a30', m: M4(0.85, 0.8, -2.88) },
    // Outdoor stamp counter beside the booth: the ceremony happens here.
    { g: new THREE.BoxGeometry(1.5, 0.14, 1.0), c: '#8a5a34', m: M4(2.8, 1.0, -2.4) },
    { g: new THREE.BoxGeometry(0.12, 1.0, 0.12), c: '#6b4a30', m: M4(2.15, 0.5, -2.0) },
    { g: new THREE.BoxGeometry(0.12, 1.0, 0.12), c: '#6b4a30', m: M4(3.45, 0.5, -2.0) },
    { g: new THREE.BoxGeometry(0.12, 1.0, 0.12), c: '#6b4a30', m: M4(2.15, 0.5, -2.8) },
    { g: new THREE.BoxGeometry(0.12, 1.0, 0.12), c: '#6b4a30', m: M4(3.45, 0.5, -2.8) },
    { g: new THREE.CylinderGeometry(0.08, 0.1, 3.6, 6), c: '#8a8a8a', m: M4(5.5, 1.8, -4) },
    { g: new THREE.BoxGeometry(0.25, 0.25, 1.6), c: '#8a5a34', m: M4(2.6, 1.6, -4.6) },
  ];
  bakeStatic(ctx.root, parts, geos, { key: 'il-border', cache: geoCache });

  // Flag: white with two blue stripes (canvas texture).
  const flagTexC = document.createElement('canvas');
  flagTexC.width = 256; flagTexC.height = 170;
  const fg = flagTexC.getContext('2d')!;
  fg.fillStyle = '#fbf4e4';
  fg.fillRect(0, 0, 256, 170);
  fg.fillStyle = '#0038b8';
  fg.fillRect(0, 18, 256, 26);
  fg.fillRect(0, 126, 256, 26);
  fg.strokeStyle = '#0038b8';
  fg.lineWidth = 5;
  fg.beginPath();
  fg.moveTo(128, 55); fg.lineTo(149, 92); fg.lineTo(128, 129); fg.lineTo(107, 92); fg.closePath();
  fg.stroke();
  const flagTex = new THREE.CanvasTexture(flagTexC);
  flagTex.colorSpace = THREE.SRGBColorSpace;
  texs.push(flagTex);
  const flagGeo = new THREE.PlaneGeometry(1.7, 1.1, 6, 1);
  geos.push(flagGeo);
  const flag = new THREE.Mesh(flagGeo, new THREE.MeshStandardMaterial({ map: flagTex, roughness: 0.9, side: THREE.DoubleSide }));
  flag.position.set(6.4, 3, -4);
  ctx.root.add(flag);

  // Barrier arm, lifting at the highlight.
  const armGeo = new THREE.BoxGeometry(3.6, 0.14, 0.14);
  geos.push(armGeo);
  const armMat = clayMat('#c8443a');
  const arm = new THREE.Mesh(armGeo, armMat);
  arm.position.set(4.2, 1.6, -4.6);
  ctx.root.add(arm);
  const armStripeGeo = new THREE.BoxGeometry(0.5, 0.15, 0.15);
  geos.push(armStripeGeo);
  const stripeMat = clayMat('#fbf4e4');
  const stripes: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const s = new THREE.Mesh(armStripeGeo, stripeMat);
    s.position.set(3.1 + i * 1.1, 1.6, -4.6);
    ctx.root.add(s);
    stripes.push(s);
  }

  // Passport + rubber stamp + ink burst.
  const passGeo = new THREE.BoxGeometry(0.5, 0.08, 0.7);
  geos.push(passGeo);
  const passMat = new THREE.MeshStandardMaterial({ color: '#0b3d91', roughness: 0.6 });
  const passport = new THREE.Mesh(passGeo, passMat);
  passport.position.set(-3, 1.4, 0.5);
  passport.castShadow = true;
  ctx.root.add(passport);
  const stampParts: Part[] = [
    { g: new THREE.CylinderGeometry(0.28, 0.34, 0.22, 12), c: '#3a3a3a', m: M4(0, 0, 0) },
    { g: new THREE.CylinderGeometry(0.09, 0.09, 0.5, 8), c: '#8a5a34', m: M4(0, 0.35, 0) },
    { g: new THREE.SphereGeometry(0.13, 8, 6), c: '#8a5a34', m: M4(0, 0.65, 0) },
  ];
  const stampGeo = bake(stampParts);
  geos.push(stampGeo);
  const stampMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });
  const stamp = new THREE.Mesh(stampGeo, stampMat);
  stamp.position.set(2.8, 3.2, -2.4);
  stamp.castShadow = true;
  ctx.root.add(stamp);
  const burstGeo = new THREE.TorusGeometry(0.4, 0.09, 8, 20);
  geos.push(burstGeo);
  const burstMat = new THREE.MeshBasicMaterial({ color: '#c8443a', transparent: true, opacity: 0 });
  const burst = new THREE.Mesh(burstGeo, burstMat);
  burst.rotation.x = -Math.PI / 2;
  burst.position.set(2.8, 1.15, -2.4);
  ctx.root.add(burst);

  const rigs = cast(ctx, [
    { look: { base: 'sailor', coat: COATS.indigo, hat: '#fbf4e4', skin: SKIN.a }, x: 2.8, z: -3.8, ry: 0.25 },
    { look: kidLook(2), x: -3, z: 0.5, ry: 0 },
  ]);

  let stamped = false;
  let lifted = false;
  const duration = 16;
  return {
    duration,
    shots: [
      pushShot(0, 5, 1, -4.3, 1.6, 10, 5, 0.4),
      { from: 5, to: 10, cam(t: number) {
        const k = Math.min(1, Math.max(0, (t - 5) / 5));
        const e = k * k * (3 - 2 * k);
        return {
          pos: new THREE.Vector3(4.1 - e * 0.8, 2.1 - e * 0.5, -0.7 - e * 0.4),
          look: new THREE.Vector3(2.8, 1.2, -2.4),
          fov: 40,
        };
      } },
      lowShot(10, 13, 4.6, -2.6, 2.6, -4.6),
      craneShot(13, 16, 0, -3, 8, 2.6, 12, 6),
    ],
    start() {
      rigs[0]?.playEmote('wave');
      if (ctx.phrase) ctx.say(rigs[0]!, ctx.phrase.local, 4);
      ctx.sound('join');
    },
    update(t: number, dt: number) {
      idleCrowd(rigs, t, dt, 181);
      const fp = flagGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < fp.count; i++) {
        const x = fp.getX(i);
        fp.setZ(i, Math.sin(x * 4 + t * 5) * 0.07 * (x + 0.85));
      }
      fp.needsUpdate = true;
      // The passport arcs from the traveller to the side counter.
      if (t < 6) {
        const k = Math.min(1, t / 6);
        const e = k * k * (3 - 2 * k);
        passport.position.set(-3 + e * 5.8, 1.4 + Math.sin(e * Math.PI) * 1.4 - e * 0.28, 0.5 - e * 2.9);
        passport.rotation.y = e * 3;
      } else {
        passport.position.set(2.8, 1.12, -2.4);
        passport.rotation.y = 0;
      }
      // The stamp thumps down: ink burst + thump.
      if (t > 8.2 && t < 10) {
        const k = Math.min(1, (t - 8.2) / 0.8);
        stamp.position.y = 3.2 - k * k * 1.9;
      } else if (t >= 10) {
        stamp.position.y = 1.3;
      }
      if (t >= 9 && !stamped) {
        stamped = true;
        burstMat.opacity = 0.9;
        rigs[0]?.playEmote('cheer');
        rigs[1]?.playEmote('cheer');
        ctx.say(rigs[1]!, '!תודה', 3);
        ctx.sound('stamp');
      }
      if (stamped) {
        const k = Math.min(1, (t - 9) / 1.2);
        burst.scale.setScalar(1 + k * 2);
        burstMat.opacity = 0.9 * (1 - k);
      }
      // The barrier lifts and the road opens.
      if (t > 11 && !lifted) {
        lifted = true;
        ctx.sound('win');
      }
      if (lifted) {
        const k = Math.min(1, (t - 11) / 2);
        arm.rotation.z = k * 1.2;
        for (const s of stripes) {
          const dx = s.position.x - 2.6, dy = s.position.y - 1.6;
          s.position.set(2.6 + dx * Math.cos(k * 1.2) - dy * Math.sin(k * 1.2), 1.6 + dx * Math.sin(k * 1.2) + dy * Math.cos(k * 1.2), -4.6);
          s.rotation.z = k * 1.2;
        }
      }
    },
    dispose() {
      for (const o of [flag, arm, ...stripes, passport, stamp, burst]) ctx.root.remove(o);
      for (const m of [passMat, stampMat, burstMat]) m.dispose();
      for (const r of rigs) { ctx.root.remove(r.root); r.dispose(); }
      for (const g of geos) g.dispose();
      for (const x of texs) x.dispose();
    },
  };
}

// ---------- the kit ----------

export const kit: CountryKit = {
  iso: 'IL',
  land: {
    sky: { top: '#3f8fd6', horizon: '#ffe7c4', sun: '#fff0d0', hour: 'golden' },
    ground: ['#7a9a4a', '#cbb26a'],
    road: '#d9bd8a',
    flora: dressFlora,
    horizon: dressHorizon,
  },
  scenes: {
    welcome: [welcomeCliffs, marketWakes],
    languages: [schoolGate, threeScripts],
    diversity: [haifaTerraces, twoKitchens],
    traditions: [fridayTable, purimParade],
    food: [hummusBowl, tasteTwice],
    history: [scrollCave, masadaSunrise],
    genius: [dripDesert, littleSuns],
    today: [marathon, tapWater],
    world: [rescuePlane, fieldClinic],
    beliefs: [parcelRoom, shortWalk],
    hospitality: [extraPlate],
  },
  border: borderBuilder,
};

export type { StagedScene };
