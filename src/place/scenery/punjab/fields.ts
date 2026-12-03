import * as THREE from 'three';
import { mulberry32 } from '../../../noise.ts';
import type { Kit } from '../common.ts';
import type { KitScope } from '../kit/scope.ts';
import { grass } from '../kit/grass.ts';
import { Batch } from './merge.ts';
import { CANAL, MUSTARD, WHEAT, inMustard, inWheat, inRect, inClearing, inCanalBand, isPath, mat4 } from './layout.ts';

export type Height = (x: number, z: number) => number;

const n2 = (x: number, z: number): number =>
  0.5 + 0.5 * Math.sin(x * 0.7 + z * 0.5) * Math.sin(x * 0.23 - z * 0.61 + 1.3);
const n3 = (x: number, z: number): number =>
  0.5 + 0.5 * Math.sin(x * 0.13 - z * 0.21 + 4.0) * Math.sin(x * 0.53 + z * 0.31);

/** Painter: worn village earth in the arena, crops beyond, dirt paths, bunds. */
export function paintGround(x: number, z: number, h: number): [number, number, number] {
  const r = Math.hypot(x, z);
  const a = n2(x, z), b = n3(x, z);
  let R: number, G: number, B: number;
  if (inCanalBand(x, z) && h < -0.25) {
    R = 0.42; G = 0.34; B = 0.23; // wet canal bed
  } else if (r < 20) {
    // Light packed earth, trampled lighter centre, dark patches.
    const patch = b > 0.72 ? 0.9 : 1;
    R = (0.76 + a * 0.08) * patch;
    G = (0.61 + a * 0.06) * patch;
    B = (0.44 + a * 0.04) * patch;
    const centre = 1 - Math.min(1, r / 20) * 0.12;
    R *= centre + 0.1; G *= centre + 0.06; B *= centre;
    // Cart tracks worn toward the bridge, the farm and the peepal.
    const seg = (ax: number, az: number, bx: number, bz: number): number => {
      const dx = bx - ax, dz = bz - az;
      const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
      return Math.hypot(x - (ax + dx * t), z - (az + dz * t));
    };
    const track = Math.min(seg(0, 0, 19, -1), seg(0, 0, 17, -11), seg(0, 0, -19, -5));
    if (track < 0.55) { R *= 0.9; G *= 0.88; B *= 0.86; }
  } else if ((x - 48) * (x - 48) + (z - 4) * (z - 4) < 100) {
    // Gurdwara courtyard: pale marble slabs with subtle joints.
    const joint = ((x % 2) + 2) % 2 < 0.08 || ((z % 2) + 2) % 2 < 0.08 ? 0.9 : 1;
    R = (0.84 + a * 0.04) * joint; G = (0.81 + a * 0.04) * joint; B = 0.72 * joint;
  } else if (inClearing(x, z)) {
    R = 0.68 + a * 0.08; G = 0.54 + a * 0.06; B = 0.38 + a * 0.04;
  } else if (inMustard(x, z)) {
    if (isPath(x, z)) {
      R = 0.66; G = 0.52; B = 0.35; // footpath through the flowers
    } else {
      // Olive-green under dense yellow bloom, never flat.
      R = 0.42 + a * 0.1; G = 0.44 + b * 0.1; B = 0.14 + a * 0.05;
    }
  } else if (inWheat(x, z)) {
    if (isPath(x, z)) {
      R = 0.6; G = 0.5; B = 0.33;
    } else {
      R = 0.26 + a * 0.08; G = 0.44 + b * 0.09; B = 0.17 + a * 0.04;
    }
  } else {
    // Meadow between blocks; bund lines read as darker seams near rect edges.
    let bund = false;
    for (const rc of MUSTARD.concat(WHEAT)) {
      if (!inRect({ x0: rc.x0 - 0.7, x1: rc.x1 + 0.7, z0: rc.z0 - 0.7, z1: rc.z1 + 0.7 }, x, z)) continue;
      const dx = Math.min(Math.abs(x - rc.x0), Math.abs(x - rc.x1));
      const dz = Math.min(Math.abs(z - rc.z0), Math.abs(z - rc.z1));
      if (Math.min(dx, dz) < 0.45) { bund = true; break; }
    }
    if (bund) {
      R = 0.3; G = 0.4 + a * 0.06; B = 0.17;
    } else if (r < 23.5) {
      R = 0.45 + a * 0.08; G = 0.55 + b * 0.07; B = 0.27; // grass fringe
    } else {
      R = 0.4 + a * 0.1; G = 0.52 + b * 0.09; B = 0.26 + a * 0.04;
    }
  }
  const d = 0.93 + b * 0.14;
  return [R * d, G * d, B * d];
}

// Pure bright yellow heads (#f5d21f) on thin green stems: small flowers,
// green plant below, never orange-brown.
function mustardTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 128;
  const g = c.getContext('2d')!;
  g.clearRect(0, 0, 64, 128);
  const rnd = mulberry32(41);
  // Thin stems.
  g.strokeStyle = '#3d6b24'; g.lineWidth = 1.8;
  for (const sx of [20, 28, 36, 44]) {
    g.beginPath(); g.moveTo(sx, 128); g.quadraticCurveTo(sx - 3, 84, sx + (rnd() - 0.5) * 8, 52); g.stroke();
  }
  // Lower green leaves.
  g.fillStyle = '#4a7a2c';
  for (let i = 0; i < 8; i++) {
    const y = 92 + rnd() * 32, x = 8 + rnd() * 48;
    g.beginPath(); g.ellipse(x, y, 7, 3.4, (rnd() - 0.5) * 1.2, 0, Math.PI * 2); g.fill();
  }
  // Small bright-yellow flower heads clustered on the top half.
  for (let i = 0; i < 34; i++) {
    const x = 8 + rnd() * 48, y = 4 + rnd() * 46;
    g.fillStyle = i % 5 === 0 ? '#ffdf4d' : '#f5d21f';
    g.beginPath(); g.arc(x, y, 1.8 + rnd() * 1.4, 0, Math.PI * 2); g.fill();
  }
  g.fillStyle = '#c9a412';
  for (let i = 0; i < 14; i++) {
    g.beginPath(); g.arc(10 + rnd() * 44, 6 + rnd() * 40, 1.1, 0, Math.PI * 2); g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function bladeTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 64;
  const g = c.getContext('2d')!;
  g.clearRect(0, 0, 64, 64);
  const rnd = mulberry32(77);
  for (let i = 0; i < 16; i++) {
    const x = 6 + rnd() * 52;
    const gr = g.createLinearGradient(x, 64, x, 8 + rnd() * 20);
    gr.addColorStop(0, '#3d6b2a'); gr.addColorStop(1, '#7cbf5a');
    g.strokeStyle = gr; g.lineWidth = 3.4;
    g.beginPath(); g.moveTo(x, 64);
    g.quadraticCurveTo(x + (rnd() - 0.5) * 14, 36, x + (rnd() - 0.5) * 20, 10 + rnd() * 18);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function flowerCount(): number {
  return flowerTotal;
}
let flowerTotal = 0;

export function buildFields(kit: Kit, scope: KitScope, height: Height): void {
  const rnd = mulberry32(2002);
  kit.ring('#8a6a3a', '#e8d9b0');

  // ---- Mustard: one instanced quad per plant, ~17k over all sides, 0.9 m tall.
  const tex = kit.track(mustardTexture());
  const mats: THREE.Matrix4[] = [];
  const cols: THREE.Color[] = [];
  const cA = new THREE.Color('#ffffff'), cB = new THREE.Color('#fff3b0'), cC = new THREE.Color('#ffe98a');
  const step = 0.4;
  for (const r of MUSTARD) {
    for (let gx = r.x0; gx < r.x1; gx += step) {
      for (let gz = r.z0; gz < r.z1; gz += step) {
        if (Math.hypot(gx, gz) < 20.6) continue;
        if (inCanalBand(gx, gz) || inClearing(gx, gz)) continue;
        if (isPath(gx, gz)) continue;
        if (rnd() < 0.03) continue;
        if (n2(gx, gz) < 0.24) continue; // green gaps between drifts
        const jx = gx + (rnd() - 0.5) * 0.24, jz = gz + (rnd() - 0.5) * 0.24;
        const s = 0.85 + rnd() * 0.3;
        mats.push(mat4(jx, height(jx, jz), jz, rnd() * Math.PI, s));
        const pick = rnd();
        cols.push((pick < 0.6 ? cA : pick < 0.85 ? cB : cC).clone());
      }
    }
  }
  flowerTotal = mats.length;
  const geo = kit.track(new THREE.PlaneGeometry(0.65, 0.9));
  geo.translate(0, 0.45, 0); // base at the soil, heads at ~0.9 m
  const fmat = kit.track(new THREE.MeshStandardMaterial({
    map: tex, alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.8,
    emissive: '#c9a412', emissiveMap: tex, emissiveIntensity: 0.5,
  }));
  const uTime = { value: 0 };
  fmat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = uTime;
    sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>',
      `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vec4 ip = instanceMatrix * vec4(0.0,0.0,0.0,1.0);
        transformed.x += sin(uTime * 2.2 + ip.x * 0.9 + ip.z * 1.2) * 0.05 * uv.y;
        transformed.z += cos(uTime * 1.8 + ip.x * 1.3) * 0.04 * uv.y;
      #endif`);
  };
  const inst = kit.instanced(geo, fmat, mats, cols);
  inst.castShadow = false; inst.receiveShadow = false;
  kit.onUpdate((t) => { uTime.value = t; });

  // ---- Wheat: instanced crossed blade cards, soft green-gold tufts.
  const wc = document.createElement('canvas');
  wc.width = 64; wc.height = 64;
  {
    const g = wc.getContext('2d')!;
    g.clearRect(0, 0, 64, 64);
    const wr = mulberry32(97);
    for (let i = 0; i < 22; i++) {
      const x = 6 + wr() * 52;
      const gr = g.createLinearGradient(x, 64, x, 6 + wr() * 18);
      gr.addColorStop(0, '#5d7a35'); gr.addColorStop(0.7, '#9ab04e'); gr.addColorStop(1, '#c8bd6a');
      g.strokeStyle = gr; g.lineWidth = 2.6;
      g.beginPath(); g.moveTo(x, 64);
      g.quadraticCurveTo(x + (wr() - 0.5) * 10, 36, x + (wr() - 0.5) * 14, 8 + wr() * 14);
      g.stroke();
      if (wr() < 0.5) {
        g.fillStyle = '#c8bd6a';
        g.beginPath(); g.ellipse(x + (wr() - 0.5) * 10, 10 + wr() * 12, 2.4, 4.2, 0, 0, Math.PI * 2); g.fill();
      }
    }
  }
  const wtex = kit.track(new THREE.CanvasTexture(wc));
  wtex.colorSpace = THREE.SRGBColorSpace;
  const wmats: THREE.Matrix4[] = [];
  const wstep = 0.72;
  for (const r of WHEAT) {
    for (let gx = r.x0; gx < r.x1; gx += wstep) {
      for (let gz = r.z0; gz < r.z1; gz += wstep) {
        if (Math.hypot(gx, gz) < 20.6) continue;
        if (inClearing(gx, gz) || isPath(gx, gz)) continue;
        if (rnd() < 0.12) continue;
        const s = 0.8 + rnd() * 0.7;
        wmats.push(mat4(gx + (rnd() - 0.5) * 0.4, height(gx, gz), gz + (rnd() - 0.5) * 0.4, rnd() * Math.PI, s));
        wmats.push(mat4(gx + (rnd() - 0.5) * 0.4, height(gx, gz), gz + (rnd() - 0.5) * 0.4, rnd() * Math.PI + Math.PI / 2, s));
      }
    }
  }
  const wgeo = kit.track(new THREE.PlaneGeometry(0.75, 0.7));
  wgeo.translate(0, 0.35, 0);
  const wheat = kit.instanced(wgeo, kit.track(new THREE.MeshStandardMaterial({
    map: wtex, alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.85,
  })), wmats);
  wheat.castShadow = false;

  // ---- Grass: fringe ring + bund seams, one instanced blade card mesh.
  const btex = kit.track(bladeTexture());
  const gmats: THREE.Matrix4[] = [];
  for (let i = 0; i < 1200; i++) {
    const a = rnd() * Math.PI * 2, rr = 20.3 + rnd() * 2.6;
    const x = Math.cos(a) * rr, z = Math.sin(a) * rr;
    if (inCanalBand(x, z)) continue;
    gmats.push(mat4(x, height(x, z), z, rnd() * Math.PI, 0.8 + rnd() * 0.7));
  }
  for (const r of MUSTARD.concat(WHEAT)) {
    const per = 2 * (r.x1 - r.x0 + r.z1 - r.z0);
    const n = Math.floor(per / 1.3);
    for (let i = 0; i < n; i++) {
      const t = (i / n) * per;
      let x: number, z: number;
      const w = r.x1 - r.x0, hgt = r.z1 - r.z0;
      if (t < w) { x = r.x0 + t; z = r.z0; }
      else if (t < w + hgt) { x = r.x1; z = r.z0 + (t - w); }
      else if (t < 2 * w + hgt) { x = r.x1 - (t - w - hgt); z = r.z1; }
      else { x = r.x0; z = r.z1 - (t - 2 * w - hgt); }
      x += (rnd() - 0.5) * 0.8; z += (rnd() - 0.5) * 0.8;
      if (Math.hypot(x, z) < 20.4 || inCanalBand(x, z) || inClearing(x, z)) continue;
      gmats.push(mat4(x, height(x, z), z, rnd() * Math.PI, 0.7 + rnd() * 0.6));
    }
  }
  const ggeo = kit.track(new THREE.PlaneGeometry(0.5, 0.55));
  ggeo.translate(0, 0.27, 0);
  const fringe = kit.instanced(ggeo, kit.track(new THREE.MeshStandardMaterial({
    map: btex, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.9,
  })), gmats);
  fringe.castShadow = false;

  // ---- Chalk court marks: boundary ring, throw line at z=9, centre circle.
  {
    const chalk = new Batch();
    const ring = new THREE.RingGeometry(19.5, 19.8, 96);
    ring.rotateX(-Math.PI / 2); ring.translate(0, 0.025, 0); chalk.add(ring);
    const throwLine = new THREE.PlaneGeometry(7, 0.3);
    throwLine.rotateX(-Math.PI / 2); throwLine.translate(0, 0.025, 9); chalk.add(throwLine);
    const centre = new THREE.RingGeometry(0.7, 0.95, 32);
    centre.rotateX(-Math.PI / 2); centre.translate(0, 0.025, 0); chalk.add(centre);
    const mesh = new THREE.Mesh(kit.track(chalk.build()), kit.std('#f5f1e6', 0.95));
    mesh.receiveShadow = true;
    kit.add(mesh);
  }

  // ---- Grass tufts creeping in from the arena edge: none inside r < 19 so
  // the chalk stays readable, at most 0.18 m tall near the edge.
  grass(scope, {
    count: 900, seed: 77, kind: 'lawn', height: 0.13, spread: 22, wind: 0.9,
    heightAt: height,
    area: (x, z) => {
      const r = Math.hypot(x, z);
      if (r < 19 || r > 20.6 || inCanalBand(x, z) || inClearing(x, z)) return 0;
      return (20.6 - r) / 1.6;
    },
    colors: [['#4a7a35', '#7cbf5a'], ['#5d8a3a', '#8ab65f']],
  });
  void CANAL;
}
