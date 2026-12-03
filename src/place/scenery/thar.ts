import * as THREE from 'three';
import { Kit, baseHeight, sstep, weaveTex } from './common.ts';
import { ARENA_R, WORLD_R } from '../../shared/protocol.ts';
import { KitScope } from './kit/scope.ts';
import { lights } from './kit/lights.ts';
import { sky } from './kit/sky.ts';
import { ground } from './kit/ground.ts';
import { backdrop } from './kit/backdrop.ts';
import { softShadows } from './kit/shadows.ts';
import { plaster, mud, wood, sandstone, thatch } from './kit/materials.ts';
import { Mats, Static, instanced, onionPts, pillarPts, distSeg } from './thar/masonry.ts';
import { stripeTex, domeTex, jaliTex, mandanaDiscTex } from './thar/tex.ts';
import { buildStepwell, pitMask, PIT } from './thar/stepwell.ts';
import { buildVillage } from './thar/village.ts';
import { buildLiving, scatterArea } from './thar/living.ts';

const SUN = new THREE.Vector3(-0.72, 0.26, 0.38).normalize();

interface Pad { x: number; z: number; hw: number; hd: number }
const PADS: Pad[] = [
  { x: -30, z: -14, hw: 5.5, hd: 4.5 }, { x: -34, z: 1, hw: 5.5, hd: 4.5 },
  { x: 30, z: -12, hw: 5.5, hd: 4.5 }, { x: 33, z: 3, hw: 5.5, hd: 4.5 },
  { x: -19, z: 27, hw: 5.5, hd: 4.5 },
  { x: 22, z: 22, hw: 3, hd: 3 }, { x: 28.5, z: 27.5, hw: 3, hd: 3 },
  { x: -26, z: 20, hw: 3, hd: 3 }, { x: -20.5, z: 32, hw: 3, hd: 3 },
  { x: 13, z: 26, hw: 3, hd: 3 }, { x: -13, z: 25.5, hw: 3, hd: 3 },
  { x: -12.5, z: -27.5, hw: 2.6, hd: 2.6 }, { x: 19.5, z: -31, hw: 2.6, hd: 2.6 },
  { x: 27, z: -33, hw: 2.8, hd: 2.8 }, { x: -27, z: -35, hw: 2.6, hd: 2.6 },
  { x: 0, z: -39.8, hw: 7.5, hd: 3.4 },
  { x: 20, z: 17, hw: 5, hd: 4.5 },
];

export function buildThar(kit: Kit): (x: number, z: number) => number {
  const scope = new KitScope(kit.scene, 1001);
  scope.renderer = kit.renderer;

  const base = (x: number, z: number): number => baseHeight(x, z, 0.55, 4.2);
  const padY = PADS.map((p) => base(p.x, p.z));
  const groundY = (x: number, z: number): number => {
    let h = base(x, z);
    for (let i = 0; i < PADS.length; i++) {
      const p = PADS[i]!;
      const mx = 1 - sstep(p.hw - 1.5, p.hw + 1.5, Math.abs(x - p.x));
      const mz = 1 - sstep(p.hd - 1.5, p.hd + 1.5, Math.abs(z - p.z));
      const m = Math.min(mx, mz);
      if (m > 0) h = h + (padY[i]! - h) * (m * m * (3 - 2 * m));
    }
    return h;
  };
  const height = (x: number, z: number): number => {
    const g = groundY(x, z);
    const m = pitMask(x, z);
    return g * (1 - m) + -PIT.depth * m;
  };

  lights(scope, {
    sunDir: SUN, sun: '#ffdf9e', sunIntensity: 2.2,
    sky: '#bcd6f5', ground: '#8a6f4d', hemiIntensity: 0.55,
    fog: ['#eac49b', 70, 300],
  });
  sky(scope, {
    top: '#a2d9d2', horizon: '#ffd9ae', sunDir: SUN, sunColor: '#ffdf9e',
    clouds: { cover: 0.28, color: '#fffaf2', speed: 0.008 },
  });
  backdrop(scope, { kind: 'dunes', seed: 4, colors: ['#c99a5b', '#dcae6e', '#f0d09a'] });

  const LANES: [number, number, number, number][] = [
    [-22, -18, -22, 8], [22, -16, 22, 8], [0, -20, 0, -24.5], [-14, 20, 14, 26],
  ];
  // Warm golden sand, authored in sRGB (the kit linearises vertex colours).
  const paintGround = (x: number, z: number): [number, number, number] => {
    const n = 0.5 + 0.5 * Math.sin(x * 0.31 + z * 0.47) * Math.sin(x * 0.12 - z * 0.27 + 2);
    const patch = Math.sin(x * 0.05 + 1.7) * Math.sin(z * 0.06 - 0.8);
    const d = (0.86 + n * 0.28) * (1 + patch * 0.07);
    let R = 0.85 * d, G = 0.68 * d, B = 0.45 * d;
    const r = Math.hypot(x, z);
    if (r > 55) { R += (0.8 - R) * 0.4; G += (0.63 - G) * 0.4; B += (0.42 - B) * 0.4; }
    for (const [ax, az, bx, bz] of LANES) {
      const m = Math.max(0, 1 - distSeg(x, z, ax, az, bx, bz) / 1.9);
      if (m > 0) { R += (0.8 - R) * m * 0.35; G += (0.64 - G) * m * 0.35; B += (0.43 - B) * m * 0.35; }
    }
    // rangoli welcome motif painted at the arena heart: thin dashed rings
    const rr = Math.hypot(x, z);
    if (rr < 12) {
      const ang = Math.atan2(z, x);
      const dash = 0.5 + 0.5 * Math.sin(ang * 24 + rr);
      const ring1 = Math.exp(-((rr - 8) * (rr - 8)) / 0.09) * (0.35 + 0.65 * dash);
      const ring2 = Math.exp(-((rr - 5.5) * (rr - 5.5)) / 0.06) * (0.3 + 0.7 * dash);
      const ring3 = Math.exp(-((rr - 2.5) * (rr - 2.5)) / 0.05);
      const m = Math.min(1, ring1 + ring2 + ring3) * 0.4;
      R += (0.62 - R) * m; G += (0.46 - G) * m; B += (0.3 - B) * m;
    }
    return [R, G, B];
  };
  // The pit is cut, not carved: flat ground here, triangles dropped below.
  const gHold = ground(scope, {
    heightAt: groundY,
    groundColor: paintGround,
    seed: 9, radius: 84, arenaR: ARENA_R,
    arenaColor: [0.76, 0.59, 0.37], pathColor: [0.78, 0.61, 0.4],
    ripples: true, ripplesAmp: 0.5,
  });
  {
    const mesh = gHold.object as THREE.Mesh;
    const gg = mesh.geometry as THREE.BufferGeometry;
    const pp = gg.attributes.position as THREE.BufferAttribute;
    const ii = gg.index!;
    const keep: number[] = [];
    const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();
    for (let i = 0; i < ii.count; i += 3) {
      const a = ii.getX(i), b = ii.getX(i + 1), c = ii.getX(i + 2);
      A.fromBufferAttribute(pp, a); B.fromBufferAttribute(pp, b); C.fromBufferAttribute(pp, c);
      const cx = (A.x + B.x + C.x) / 3, cz = (A.z + B.z + C.z) / 3;
      if (Math.abs(cx - PIT.x) <= PIT.half + 0.1 && Math.abs(cz - PIT.z) <= PIT.half + 0.1) continue;
      keep.push(a, b, c);
    }
    gg.setIndex(keep);
    gg.computeVertexNormals();
    // Collar ring from the hole surround back to the pit rim, matched paint.
    const HO = PIT.half + 2.6, HI = PIT.half - 0.3;
    const shape = new THREE.Shape();
    shape.moveTo(-HO, -HO); shape.lineTo(HO, -HO); shape.lineTo(HO, HO); shape.lineTo(-HO, HO);
    shape.closePath();
    const hole = new THREE.Path();
    hole.moveTo(-HI, -HI); hole.lineTo(-HI, HI); hole.lineTo(HI, HI); hole.lineTo(HI, -HI);
    hole.closePath();
    shape.holes.push(hole);
    const cg = new THREE.ShapeGeometry(shape);
    cg.rotateX(-Math.PI / 2);
    cg.translate(PIT.x, 0, PIT.z);
    const cp = cg.attributes.position as THREE.BufferAttribute;
    const cols: number[] = [];
    for (let i = 0; i < cp.count; i++) {
      const x = cp.getX(i), z = cp.getZ(i);
      cp.setY(i, groundY(x, z) + 0.04);
      const c = paintGround(x, z);
      cols.push(Math.pow(c[0], 2.2), Math.pow(c[1], 2.2), Math.pow(c[2], 2.2));
    }
    cg.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    cg.computeVertexNormals();
    scope.track(cg);
    const cm = new THREE.Mesh(cg, scope.track(new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: 0.94, side: THREE.DoubleSide,
    })));
    cm.receiveShadow = true;
    scope.add(cm);
  }

  const mats: Mats = {
    sand: sandstone(scope),
    honey: plaster(scope, '#dfa960'),
    rose: plaster(scope, '#d98a63'),
    white: plaster(scope, '#f5ead2'),
    wood: wood(scope, '#6b4423'),
    dark: wood(scope, '#4e2f16'),
    mud: mud(scope),
    thatch: thatch(scope),
    weave: scope.track(new THREE.MeshStandardMaterial({ map: scope.track(weaveTex()), roughness: 0.9 })),
    cloth: scope.track(new THREE.MeshStandardMaterial({ map: scope.track(stripeTex()), roughness: 0.85 })),
    terra: scope.track(new THREE.MeshStandardMaterial({ color: '#b25a38', roughness: 0.62 })),
    dome: scope.track(new THREE.MeshStandardMaterial({
      map: scope.track(domeTex()), bumpMap: scope.track(domeTex()), bumpScale: 0.25, roughness: 0.58,
    })),
    jali: scope.track(new THREE.MeshStandardMaterial({ map: scope.track(jaliTex()), roughness: 0.85 })),
    doorA: scope.track(new THREE.MeshStandardMaterial({ color: '#2f6f5e', roughness: 0.6 })),
    doorB: scope.track(new THREE.MeshStandardMaterial({ color: '#8a3b2e', roughness: 0.6 })),
    lamp: scope.track(new THREE.MeshStandardMaterial({
      color: '#5a3016', emissive: '#ff9c46', emissiveIntensity: 1.0, roughness: 0.7,
    })),
  };
  const S = new Static(scope);
  const blockers: { x: number; z: number; r: number }[] = [];
  const placements: { x: number; z: number; minR: number }[] = [];
  const stories: { x: number; z: number; y: number; storyIndex: number }[] = [];
  const block = (x: number, z: number, r: number): void => { blockers.push({ x, z, r }); };
  const place = (x: number, z: number, minR = ARENA_R): void => { placements.push({ x, z, minR }); };
  const blobs = softShadows(scope);

  const pilM: THREE.Matrix4[] = [];
  const domeM: THREE.Matrix4[] = [];
  const domeC: THREE.Color[] = [];
  const vctx = { scope, S, mats, block, place, groundY, pilM, domeM, domeC };

  buildVillage(vctx);
  buildStepwell({ scope, S, mats, block, groundY, heightAt: height });
  buildLiving({ scope, S, mats, blockers, block, place, groundY, stories, blobs });

  // chhatri pillars + every dome in the village: one instanced draw each
  const pilGeo = new THREE.LatheGeometry(pillarPts(0.17, 2.45), 8);
  if (pilM.length) instanced(scope, pilGeo, mats.white, pilM);
  const domeGeo = new THREE.LatheGeometry(onionPts(1.3, 1.8), 14);
  if (domeM.length) instanced(scope, domeGeo, mats.dome, domeM, domeC);

  S.build();

  // Arena edge: a clear ring of small stones plus a faint mandana decal.
  {
    const rnd = scope.rng(515);
    const sm: THREE.Matrix4[] = [];
    const sc2: THREE.Color[] = [];
    const cA = new THREE.Color('#8a6f4b'), cB = new THREE.Color('#c2a06e');
    for (let i = 0; i < 96; i++) {
      const a = (i / 96) * Math.PI * 2 + rnd() * 0.05;
      const r = ARENA_R + (rnd() - 0.5) * 0.7;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      sm.push(new THREE.Matrix4().compose(
        new THREE.Vector3(x, 0.02, z),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd() * 3, rnd() * 6, rnd() * 3)),
        new THREE.Vector3(0.7 + rnd() * 0.8, 0.5 + rnd() * 0.5, 0.7 + rnd() * 0.8)));
      sc2.push(cA.clone().lerp(cB, rnd()));
    }
    const stoneGeo = new THREE.DodecahedronGeometry(0.14, 0);
    const stoneMat = scope.track(new THREE.MeshStandardMaterial({ color: '#9a7c52', roughness: 0.95 }));
    instanced(scope, stoneGeo, stoneMat, sm, sc2);
    const disc = new THREE.Mesh(
      scope.track(new THREE.CircleGeometry(6, 48)),
      scope.track(new THREE.MeshStandardMaterial({
        map: scope.track(mandanaDiscTex()), transparent: true, opacity: 0.42,
        roughness: 1, polygonOffset: true, polygonOffsetFactor: -1,
      })));
    disc.rotation.x = -Math.PI / 2;
    disc.position.y = 0.03;
    disc.receiveShadow = true;
    scope.add(disc);
  }

  // soft contact shadows under the heavy footprints
  const shadowSpots: [number, number, number][] = [
    [-30, -14, 5.5], [-34, 1, 5.5], [30, -12, 5.5], [33, 3, 5.5], [-19, 27, 5.5],
    [22, 22, 3], [28.5, 27.5, 3], [-26, 20, 3], [-20.5, 32, 3],
    [13, 26, 3], [-13, 25.5, 3],
    [-12.5, -27.5, 2.6], [19.5, -31, 2.4], [27, -33, 2.8], [-27, -35, 2.6],
    [0, -39.8, 6.5], [26, -1, 2.2], [-24.5, -11.5, 1.6],
  ];
  for (const [x, z, r] of shadowSpots) blobs.add(x, z, groundY(x, z), r, 0.22);

  kit.blockers.push(...blockers);
  kit.stories.push(...stories);
  kit.onUpdate((t, dt, focus) => scope.update(t, dt, focus));
  kit.track({ dispose: () => scope.dispose() });

  if (import.meta.env.DEV) {
    for (const b of blockers) { // nothing solid may touch the arena
      const d = Math.hypot(b.x, b.z) - b.r;
      if (!(d >= ARENA_R - 1e-6)) throw new Error(`[thar] blocker inside arena at ${b.x},${b.z} r=${b.r}`);
    }
    for (const p of placements) { // every placed thing stands outside the arena
      if (!(Math.hypot(p.x, p.z) >= p.minR - 1e-6)) {
        throw new Error(`[thar] placement inside r=${p.minR} at ${p.x},${p.z}`);
      }
    }
    for (let x = -19; x <= 19; x += 2) { // arena floor is exactly flat
      for (let z = -19; z <= 19; z += 2) {
        if (Math.hypot(x, z) < ARENA_R - 0.5 && height(x, z) !== 0) {
          throw new Error(`[thar] heightAt(${x},${z}) = ${height(x, z)}, want 0`);
        }
      }
    }
    if (stories.length !== 4) throw new Error(`[thar] want 4 stories, have ${stories.length}`);
    const area = scatterArea(blockers); // scatter keeps the arena clear too
    for (let x = -19; x <= 19; x += 2) {
      for (let z = -19; z <= 19; z += 2) {
        if (Math.hypot(x, z) < ARENA_R - 0.5 && area(x, z) !== 0) {
          throw new Error(`[thar] scatter inside arena at ${x},${z}`);
        }
      }
    }
    const seen = new Set<number>();
    for (const s of stories) {
      const r = Math.hypot(s.x, s.z);
      if (seen.has(s.storyIndex)) throw new Error('[thar] duplicate storyIndex');
      seen.add(s.storyIndex);
      if (!(r > ARENA_R + 1 && r < WORLD_R)) throw new Error(`[thar] story ${s.storyIndex} at r=${r}`);
      // the lantern's own post (within 1 m) does not count as blocking
      const others = blockers.filter((b) => Math.hypot(b.x - s.x, b.z - s.z) > 1.0);
      if (isBlocked(s.x, s.z, others)) throw new Error(`[thar] story ${s.storyIndex} inside a blocker`);
      // reachable on foot: walk the line from the arena edge, stay clear
      const ax = (s.x / r) * (ARENA_R - 1), az = (s.z / r) * (ARENA_R - 1);
      const len = Math.hypot(s.x - ax, s.z - az);
      for (let d = 0; d <= len - 1.2; d += 0.5) {
        const px = ax + ((s.x - ax) / len) * d, pz = az + ((s.z - az) / len) * d;
        if (pitMask(px, pz) > 0) throw new Error(`[thar] story ${s.storyIndex} path crosses the well`);
        if (isBlocked(px, pz, others)) throw new Error(`[thar] story ${s.storyIndex} unreachable`);
        if (Math.abs(height(px, pz)) > 2.5) throw new Error(`[thar] story ${s.storyIndex} path too steep`);
      }
    }
  }

  return height;
}

function isBlocked(x: number, z: number, list: { x: number; z: number; r: number }[]): boolean {
  return list.some((b) => Math.hypot(b.x - x, b.z - z) < b.r + 0.6);
}
