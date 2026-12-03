// Guilin habitat: misty morning on the Li river — rounded karst towers, a jade
// river with bamboo rafts, rice paddies, a moon gate in a whitewashed wall,
// bamboo groves, osmanthus trees, a stone bridge, a pavilion and red lanterns.
import * as THREE from 'three';
import { mulberry32, fbm3 } from '../../noise.ts';
import { ARENA_R, WORLD_R } from '../../shared/protocol.ts';
import type { Scenery } from '../../contract.ts';
import { Kit, sstep, baseHeight, mistSprite } from './common.ts';
import { makeLandmark } from '../../landmarks/index.ts';
import { mergeGeos, KitScope } from './kit/scope.ts';
import { lights } from './kit/lights.ts';
import { sky } from './kit/sky.ts';
import { ground } from './kit/ground.ts';
import { backdrop } from './kit/backdrop.ts';
import { water } from './kit/water.ts';
import { grass } from './kit/grass.ts';
import { tree } from './kit/trees.ts';
import { bush, flowers, rocks, reeds } from './kit/undergrowth.ts';
import { plaster, wood, thatch } from './kit/materials.ts';

const SUN = new THREE.Vector3(-0.45, 0.34, 0.82).normalize();

// The river winds east-west across the north half, in front of the spawn view.
const riverZ = (x: number): number => -27 + 3.0 * Math.sin(x * 0.07 + 0.8) + 1.2 * Math.sin(x * 0.21);
const riverHalf = 3.4;

// Stone bridge deck crosses the river at x = 0.
const BRIDGE_Y = 0.95;
const onBridge = (x: number, z: number): number =>
  (1 - sstep(1.6, 2.6, Math.abs(x))) * (1 - sstep(3.2, 5.2, Math.abs(z - riverZ(0))));

function guilinHeight(x: number, z: number): number {
  const r = Math.hypot(x, z);
  if (r < ARENA_R) return 0;
  let h = baseHeight(x, z, 0.55, 77.7);
  const d = Math.abs(z - riverZ(x));
  // Broad swale down to a carved channel so the river reads from the arena.
  h += (-0.5 - h) * (1 - sstep(2.5, 8, d));
  h -= 0.8 * (1 - sstep(1.2, 3.0, d));
  // The bridge deck carries walkers over the channel.
  const b = onBridge(x, z);
  if (b > 0) h = h + (BRIDGE_Y - h) * (b * b * (3 - 2 * b));
  return h;
}

export function buildGuilin(kit: Kit): (x: number, z: number) => number {
  const height = guilinHeight;
  const scope = new KitScope(kit.scene, 4004);
  scope.renderer = kit.renderer;
  kit.track({ dispose: () => scope.dispose() });
  const rnd = mulberry32(4004);
  const H = (x: number, z: number): number => height(x, z);

  // Soft misty morning: warm key through haze, strong cool fill, near fog.
  lights(scope, {
    sunDir: SUN, sun: '#ffe9c4', sunIntensity: 1.9,
    sky: '#cfdcea', ground: '#5f7a52', hemiIntensity: 1.0,
    fog: ['#e4eae2', 55, 260],
  });
  sky(scope, {
    top: '#7fb2d9', horizon: '#f4edda', sunDir: SUN, sunColor: '#ffedc8',
    clouds: { cover: 0.5, color: '#fdf6ea', speed: 0.006 },
  });
  // Layered karst silhouettes with a dark tree line on the near ring.
  backdrop(scope, {
    kind: 'hills', seed: 77,
    colors: ['#5f8461', '#8aa086', '#cfd8cc'],
    treeLine: true,
  });
  ground(scope, {
    heightAt: height,
    groundColor: (x, z) => {
      const n = 0.5 + 0.5 * Math.sin(x * 0.4 + z * 0.33) * Math.sin(x * 0.17 - z * 0.41 + 2);
      let R = 0.32 + n * 0.08, G = 0.44 + n * 0.09, B = 0.24 + n * 0.05;
      const d = Math.abs(z - riverZ(x));
      if (d < 5) { R = 0.36; G = 0.38; B = 0.24; } // damp banks
      if (height(x, z) < -0.4) { R *= 0.75; G *= 0.75; B *= 0.7; } // wet channel
      return [R, G, B];
    },
    seed: 9, radius: 60, arenaR: ARENA_R,
    arenaColor: [0.72, 0.6, 0.42], pathColor: [0.62, 0.52, 0.36],
    puddles: true,
  });
  kit.ring('#5f7a4a', '#e8e4c8');

  // Jade river ribbon.
  water(scope, {
    kind: 'ribbon',
    points: [[-58, riverZ(-58)], [-30, riverZ(-30)], [0, riverZ(0)], [30, riverZ(30)], [58, riverZ(58)]],
    width: riverHalf * 2, y: -0.35,
  }, { sky: '#c4e6da', deep: '#2e6b62', flow: [1, 0.15], speed: 0.35 });

  const blockers: { x: number; z: number; r: number }[] = [];
  const block = (x: number, z: number, r: number): void => { blockers.push({ x, z, r }); };
  const clear = (x: number, z: number): boolean => {
    if (Math.hypot(x, z) < ARENA_R + 1) return false;
    if (Math.abs(z - riverZ(x)) < riverHalf + 1.5 && onBridge(x, z) < 0.5) return false;
    return blockers.every((b) => Math.hypot(b.x - x, b.z - z) > b.r + 1);
  };

  // ---- Karst towers: tall rounded green limestone hills, merged to one mesh.
  {
    const spots: [number, number, number, number][] = [ // x, z, radius, height
      [-44, -38, 9, 22], [-20, -46, 7, 17], [14, -48, 10, 24], [38, -40, 8, 19],
      [52, -16, 7, 16], [-52, -12, 8, 18], [-46, 22, 9, 20], [46, 24, 9, 21],
      [24, 42, 8, 17], [-24, 44, 7, 15], [58, 6, 6, 13], [-60, -30, 7, 16],
    ];
    const geos: THREE.BufferGeometry[] = [];
    const cBase = new THREE.Color('#35663a'), cTop = new THREE.Color('#5d9151');
    const cRock = new THREE.Color('#8a8a7e');
    for (let i = 0; i < spots.length; i++) {
      const [tx, tz, tr, th] = spots[i]!;
      const g = new THREE.SphereGeometry(1, 14, 10);
      const p = g.attributes.position as THREE.BufferAttribute;
      const j = mulberry32(100 + i * 37);
      const jx = j() * 9, jz = j() * 9;
      const col = new Float32Array(p.count * 3);
      const c = new THREE.Color();
      for (let v = 0; v < p.count; v++) {
        const n = 1 + (fbm3(p.getX(v) * 1.4 + jx, p.getY(v) * 1.4, p.getZ(v) * 1.4 + jz, 3) - 0.5) * 0.5;
        p.setXYZ(v, p.getX(v) * n, p.getY(v) * (p.getY(v) < 0 ? 0.15 : n), p.getZ(v) * n);
        const f = Math.min(1, Math.max(0, p.getY(v) * 0.5 + 0.5));
        // Pale limestone ribs show through near the foot, green canopy above.
        c.copy(cRock).lerp(cBase, sstep(0.1, 0.45, f)).lerp(cTop, sstep(0.5, 1, f));
        const shade = 0.85 + 0.3 * (p.getX(v) * 0.5 + 0.5);
        col[v * 3] = c.r * shade; col[v * 3 + 1] = c.g * shade; col[v * 3 + 2] = c.b * shade;
      }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      g.computeVertexNormals();
      g.scale(tr, th, tr * 0.85);
      g.translate(tx, -th * 0.06, tz);
      geos.push(g);
      if (Math.hypot(tx, tz) < 62) block(tx, tz, tr * 0.8);
    }
    const mesh = new THREE.Mesh(scope.track(mergeGeos(geos)),
      scope.track(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 })));
    mesh.castShadow = true; mesh.receiveShadow = true;
    scope.add(mesh);
  }

  // ---- Rice paddies: terraced discs with glassy water sheen, east side.
  {
    const geos: THREE.BufferGeometry[] = [];
    const greens = ['#5da24e', '#69b455', '#4a8a42', '#7cc465'];
    const terraces: [number, number, number][] = [
      [30, 8, 6], [36, 14, 5], [30, 20, 5.5], [38, 24, 4.5], [28, 30, 5],
    ];
    for (let i = 0; i < terraces.length; i++) {
      const [tx, tz, tr] = terraces[i]!;
      const gy = H(tx, tz);
      const tiers = 3;
      for (let k = 0; k < tiers; k++) {
        const rr = tr * (1 - k * 0.24);
        const g = new THREE.CylinderGeometry(rr, rr * 1.02, 0.35, 18);
        const n = greens[(i + k) % greens.length]!;
        const col = new THREE.Color(n);
        const cnt = g.attributes.position.count;
        const carr = new Float32Array(cnt * 3);
        for (let v = 0; v < cnt; v++) {
          const wet = g.attributes.position.getY(v) > 0.1 ? 1.15 : 0.9;
          carr[v * 3] = col.r * wet; carr[v * 3 + 1] = col.g * wet; carr[v * 3 + 2] = col.b * wet;
        }
        g.setAttribute('color', new THREE.BufferAttribute(carr, 3));
        g.translate(tx, gy + 0.1 + k * 0.32, tz);
        geos.push(g);
      }
      block(tx, tz, tr * 0.75);
    }
    const mesh = new THREE.Mesh(scope.track(mergeGeos(geos)),
      scope.track(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35 })));
    mesh.receiveShadow = true;
    scope.add(mesh);
  }

  // ---- Whitewashed wall with grey tiles + round moon gate (west).
  // The wall runs north-south so the gate faces the arena to the east.
  {
    const white = plaster(scope, '#f2ecdc');
    const grey = scope.track(new THREE.MeshStandardMaterial({ color: '#6a6f75', roughness: 0.8 }));
    const whites: THREE.BufferGeometry[] = [];
    const greys: THREE.BufferGeometry[] = [];
    const wx = -27, wz = 8, wy = H(wx, wz);
    const put = (list: THREE.BufferGeometry[], g: THREE.BufferGeometry,
      x: number, y: number, z: number, ry = 0, rz = 0): void => {
      if (rz) g.rotateZ(rz);
      if (ry) g.rotateY(ry);
      g.translate(x, y, z);
      list.push(g);
    };
    for (const s of [-1, 1]) {
      put(whites, new THREE.BoxGeometry(0.5, 2.6, 4.6), wx, wy + 1.3, wz + s * 3.4);
      const cap = new THREE.CylinderGeometry(0.42, 0.42, 5.0, 3, 1);
      cap.rotateX(Math.PI / 2);
      put(greys, cap, wx, wy + 2.85, wz + s * 3.4);
    }
    // Round gate ring + step stone.
    const ringM = new THREE.TorusGeometry(1.25, 0.28, 10, 24);
    ringM.rotateY(Math.PI / 2);
    put(whites, ringM, wx, wy + 1.35, wz);
    put(greys, new THREE.BoxGeometry(1.2, 0.25, 1.8), wx, wy + 0.1, wz);
    // Grey tile caps along the ring.
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const tile = new THREE.BoxGeometry(0.5, 0.4, 0.22);
      tile.rotateX(-a);
      put(greys, tile, wx, wy + 1.35 + Math.sin(a) * 1.45, wz + Math.cos(a) * 1.45);
    }
    for (const [list, mat] of [[whites, white], [greys, grey]] as const) {
      const mesh = new THREE.Mesh(scope.track(mergeGeos(list)), mat);
      mesh.castShadow = true; mesh.receiveShadow = true;
      scope.add(mesh);
    }
    block(wx, wz - 3.4, 2.6); block(wx, wz + 3.4, 2.6); block(wx, wz, 1.2);
  }

  // ---- Stone bridge over the river at x = 0 (walkable deck bump in heightAt).
  {
    const stone = scope.track(new THREE.MeshStandardMaterial({ color: '#b8b2a4', roughness: 0.9 }));
    const stoneD = scope.track(new THREE.MeshStandardMaterial({ color: '#9a9486', roughness: 0.9 }));
    const stones: THREE.BufferGeometry[] = [];
    const darks: THREE.BufferGeometry[] = [];
    const bz = riverZ(0);
    const putB = (list: THREE.BufferGeometry[], g: THREE.BufferGeometry, x: number, y: number, z: number): void => {
      g.translate(x, y, z);
      list.push(g);
    };
    putB(stones, new THREE.BoxGeometry(3.2, 0.4, 11), 0, BRIDGE_Y - 0.2, bz);
    // Twin moon arch ribs under the deck edges: the classic hump profile.
    for (const s of [-1, 1]) {
      const rib = new THREE.TorusGeometry(3.4, 0.28, 8, 20, Math.PI);
      rib.rotateY(Math.PI / 2);
      rib.scale(1, 0.6, 1);
      putB(darks, rib, s * 1.55, BRIDGE_Y - 0.9, bz);
      putB(stones, new THREE.BoxGeometry(0.25, 0.7, 11), s * 1.55, BRIDGE_Y + 0.35, bz);
      for (let i = -2; i <= 2; i++) {
        putB(darks, new THREE.BoxGeometry(0.32, 1.0, 0.32), s * 1.55, BRIDGE_Y + 0.3, bz + i * 2.4);
        putB(stones, new THREE.SphereGeometry(0.24, 10, 8), s * 1.55, BRIDGE_Y + 0.95, bz + i * 2.4);
      }
      // Abutments stay clear of the deck line so walkers pass.
      putB(darks, new THREE.BoxGeometry(3.4, 0.8, 1.4), 0, -0.3, bz + s * 5.6);
    }
    for (const [list, mat] of [[stones, stone], [darks, stoneD]] as const) {
      const mesh = new THREE.Mesh(scope.track(mergeGeos(list)), mat);
      mesh.castShadow = true; mesh.receiveShadow = true;
      scope.add(mesh);
    }
    // Pier guards flanking the deck mid-span: all clear of the arena, deck stays walkable.
    block(-2.9, bz - 2.5, 1.0); block(2.9, bz - 2.5, 1.0);
    block(-2.9, bz + 2.5, 1.0); block(2.9, bz + 2.5, 1.0);
  }

  // ---- Pavilion with upturned eaves (south-east of the arena).
  {
    const red = scope.track(new THREE.MeshStandardMaterial({ color: '#b8443a', roughness: 0.6 }));
    const roofM = scope.track(new THREE.MeshStandardMaterial({ color: '#3f6b5a', roughness: 0.7 }));
    const goldM = scope.track(new THREE.MeshStandardMaterial({ color: '#d9a03a', roughness: 0.5 }));
    const plinthM = plaster(scope, '#d9c9a8');
    const px = -16, pz = 24, py = H(px, pz);
    const putP = (list: THREE.BufferGeometry[], g: THREE.BufferGeometry,
      x: number, y: number, z: number, ry = 0): void => {
      if (ry) g.rotateY(ry);
      g.translate(x, y, z);
      list.push(g);
    };
    const platG: THREE.BufferGeometry[] = [new THREE.CylinderGeometry(3.2, 3.4, 0.5, 8)];
    platG[0]!.translate(px, py + 0.25, pz);
    const reds: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.26;
      putP(reds, new THREE.CylinderGeometry(0.16, 0.18, 2.4, 8),
        px + Math.cos(a) * 2.4, py + 1.7, pz + Math.sin(a) * 2.4);
    }
    const roofs: THREE.BufferGeometry[] = [new THREE.ConeGeometry(3.9, 1.8, 6)];
    roofs[0]!.rotateY(Math.PI / 6);
    roofs[0]!.translate(px, py + 3.8, pz);
    const golds: THREE.BufferGeometry[] = [new THREE.SphereGeometry(0.3, 8, 8)];
    golds[0]!.translate(px, py + 4.85, pz);
    const lampM = scope.track(new THREE.MeshStandardMaterial({
      color: '#c8443a', emissive: '#ff9c46', emissiveIntensity: 0.9, roughness: 0.6,
    }));
    const bells: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.26;
      putP(bells, new THREE.SphereGeometry(0.12, 8, 6),
        px + Math.cos(a) * 3.5, py + 3.15, pz + Math.sin(a) * 3.5);
    }
    for (const [list, mat] of
      [[platG, plinthM], [reds, red], [roofs, roofM], [golds, goldM], [bells, lampM]] as const) {
      const mesh = new THREE.Mesh(scope.track(mergeGeos(list)), mat);
      mesh.castShadow = true; mesh.receiveShadow = true;
      scope.add(mesh);
    }
    block(px, pz, 3.4);
  }

  // ---- Bamboo rafts + cormorant perches on the river.
  {
    const pole = wood(scope, '#9a7a4e');
    const birdM = scope.track(new THREE.MeshStandardMaterial({ color: '#2e3a44', roughness: 0.8 }));
    const hutM = thatch(scope);
    const poles: THREE.BufferGeometry[] = [];
    const birds: THREE.BufferGeometry[] = [];
    const huts: THREE.BufferGeometry[] = [];
    const putR = (list: THREE.BufferGeometry[], g: THREE.BufferGeometry,
      x: number, y: number, z: number, rx = 0, rz = 0): void => {
      if (rx) g.rotateX(rx);
      if (rz) g.rotateZ(rz);
      g.translate(x, y, z);
      list.push(g);
    };
    const rafts: [number, number][] = [[-12, riverZ(-12)], [10, riverZ(10) + 0.5]];
    for (const [rx, rz] of rafts) {
      for (let i = 0; i < 7; i++) {
        putR(poles, new THREE.CylinderGeometry(0.14, 0.14, 3.4, 7),
          rx - 0.9 + i * 0.3, -0.45, rz, Math.PI / 2);
      }
      const hut = new THREE.ConeGeometry(1.0, 0.9, 4);
      hut.rotateY(Math.PI / 4);
      putR(huts, hut, rx, 0.35, rz);
      // Cormorant perch: pole + crossbar + a perched bird blob.
      putR(poles, new THREE.CylinderGeometry(0.06, 0.08, 2.2, 6), rx + 1.6, 0.4, rz + 0.6);
      putR(poles, new THREE.CylinderGeometry(0.05, 0.05, 1.2, 6), rx + 1.6, 1.3, rz + 0.6, 0, Math.PI / 2);
      const bird = new THREE.SphereGeometry(0.22, 8, 8);
      bird.scale(1, 1.25, 1);
      putR(birds, bird, rx + 1.35, 1.55, rz + 0.6);
      putR(birds, new THREE.CylinderGeometry(0.06, 0.08, 0.4, 6), rx + 1.35, 1.85, rz + 0.6, 0, 0.3);
    }
    // Free-standing fishing perches in the shallows.
    for (const [fx, fz] of [[-22, riverZ(-22)], [20, riverZ(20)]] as [number, number][]) {
      putR(poles, new THREE.CylinderGeometry(0.07, 0.09, 2.4, 6), fx, 0.2, fz);
      putR(poles, new THREE.CylinderGeometry(0.05, 0.05, 1.4, 6), fx, 1.2, fz, 0, Math.PI / 2);
    }
    for (const [list, mat] of [[poles, pole], [birds, birdM], [huts, hutM]] as const) {
      const mesh = new THREE.Mesh(scope.track(mergeGeos(list)), mat);
      mesh.castShadow = true; mesh.receiveShadow = true;
      scope.add(mesh);
    }
  }

  // ---- Red paper lanterns on posts along the paths (one instanced draw).
  const lanternPts: THREE.Vector3[] = [];
  {
    const posts: [number, number][] = [
      [8, -14], [14, -18], [-8, -16], [-13, -20], [12, 12], [18, 16],
      [-24, 2], [-27, 14], [-12, 20], [-19, 28], [4, -34], [-4, -33],
    ];
    const poleM = wood(scope, '#5a3a22');
    const postGeos: THREE.BufferGeometry[] = [];
    for (const [lx, lz] of posts) {
      if (!clear(lx, lz)) continue;
      const ly = H(lx, lz);
      const post = new THREE.CylinderGeometry(0.07, 0.09, 2.6, 7);
      post.translate(lx, ly + 1.3, lz);
      postGeos.push(post);
      const arm = new THREE.BoxGeometry(0.7, 0.08, 0.08);
      arm.translate(lx + 0.3, ly + 2.5, lz);
      postGeos.push(arm);
      lanternPts.push(new THREE.Vector3(lx + 0.55, ly + 2.15, lz));
      block(lx, lz, 0.4);
    }
    if (postGeos.length) {
      const merged = new THREE.Mesh(scope.track(mergeGeos(postGeos)), poleM);
      merged.castShadow = true;
      scope.add(merged);
    }
    const lampGeo = new THREE.SphereGeometry(0.22, 12, 10);
    lampGeo.scale(1, 1.25, 1);
    const lampMat = scope.track(new THREE.MeshStandardMaterial({
      color: '#d8443a', emissive: '#ff6a3a', emissiveIntensity: 1.1, roughness: 0.55,
    }));
    const inst = new THREE.InstancedMesh(scope.track(lampGeo), lampMat, Math.max(1, lanternPts.length));
    const m4 = new THREE.Matrix4();
    lanternPts.forEach((p, i) => { m4.makeTranslation(p.x, p.y, p.z); inst.setMatrixAt(i, m4); });
    inst.count = lanternPts.length;
    inst.instanceMatrix.needsUpdate = true;
    scope.add(inst);
    scope.track(inst);
  }

  // ---- Kites: bright diamonds wheeling slowly overhead.
  const kites: THREE.Group[] = [];
  {
    const cols = ['#e86a5a', '#f2a33a', '#3f8ab8'];
    for (let i = 0; i < 3; i++) {
      const g = new THREE.Group();
      const wing = new THREE.Mesh(new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, 0.7, 0), new THREE.Vector3(0.55, 0, 0),
        new THREE.Vector3(0, -0.7, 0), new THREE.Vector3(-0.55, 0, 0),
      ]), scope.track(new THREE.MeshBasicMaterial({ color: cols[i], side: THREE.DoubleSide })));
      wing.geometry.setIndex([0, 1, 2, 0, 2, 3]);
      wing.geometry.computeVertexNormals();
      scope.track(wing.geometry);
      g.add(wing);
      g.position.set(-14 + i * 13, 16 + i * 2.5, -34 - i * 4);
      scope.add(g);
      kites.push(g);
    }
    scope.onUpdate((t) => {
      kites.forEach((k, i) => {
        k.position.y += Math.sin(t * 0.9 + i * 2.1) * 0.004;
        k.rotation.y = Math.sin(t * 0.4 + i * 1.3) * 0.5;
        k.rotation.z = Math.cos(t * 0.5 + i) * 0.25;
      });
    });
  }

  // ---- Bamboo groves, osmanthus (mango) trees, shrubs, blossoms, rocks, reeds.
  const bambooAt: [number, number][] = [[-32, -6], [-34, 20], [12, 30], [-6, 36]];
  const bambooPlace: { x: number; z: number; s?: number }[] = [];
  for (const [bx, bz] of bambooAt) {
    if (!clear(bx, bz)) continue;
    block(bx, bz, 2.2);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + rnd() * 0.5;
      bambooPlace.push({ x: bx + Math.cos(a) * 1.6, z: bz + Math.sin(a) * 1.6, s: 0.8 + rnd() * 0.5 });
    }
  }
  if (bambooPlace.length) {
    tree(scope, 'bamboo', bambooPlace.map((p) => ({ ...p, y: H(p.x, p.z) })));
  }
  const osmAt: [number, number][] = [[-10, 12], [16, 6], [-22, 30], [8, 22]];
  const osmPlace = osmAt.filter(([x, z]) => clear(x, z));
  for (const [x, z] of osmPlace) block(x, z, 1.4);
  if (osmPlace.length) {
    tree(scope, 'mango', osmPlace.map(([x, z]) => ({ x, z, y: H(x, z), s: 0.75 + rnd() * 0.3 })));
  }
  bush(scope, {
    count: 26, seed: 41, heightAt: H, spread: 44,
    area: (x, z) => (clear(x, z) && Math.abs(z - riverZ(x)) > riverHalf + 1 ? 0.9 : 0),
    tint: ['#2f6b35', '#5da24e'], size: 0.9,
  });
  flowers(scope, {
    count: 500, seed: 42, heightAt: H, spread: 44,
    area: (x, z) => {
      const r = Math.hypot(x, z);
      if (r < ARENA_R + 1 || Math.abs(z - riverZ(x)) < riverHalf + 1) return 0;
      return 0.85;
    },
    colors: ['#e8a13c', '#f2e3b0', '#d86a5a', '#f5ead2'],
  });
  grass(scope, {
    count: 2000, seed: 43, kind: 'lawn', heightAt: H, spread: 46,
    area: (x, z) => {
      const r = Math.hypot(x, z);
      if (r < ARENA_R - 1 || Math.abs(z - riverZ(x)) < riverHalf) return 0;
      return 0.8;
    },
    colors: [['#3d7a3a', '#7cbf5a'], ['#2f6b35', '#69a84f']],
  });
  rocks(scope, {
    count: 16, seed: 44, heightAt: H, spread: 44, moss: true,
    area: (x, z) => (clear(x, z) && Math.abs(z - riverZ(x)) > riverHalf + 0.5 ? 0.7 : 0),
  });
  reeds(scope, {
    count: 20, seed: 45, heightAt: (x, z) => -0.5, spread: 60,
    area: (x, z) => (Math.abs(z - riverZ(x)) < riverHalf + 0.8 ? 0.9 : 0),
    tint: ['#3f7a45', '#7aa653'],
  });

  // ---- Low mist cards drifting over the river and paddies (never the arena).
  {
    const cards: { x: number; z: number; y: number; w: number; h: number; sp: number; ph: number }[] = [];
    for (let i = 0; i < 12; i++) {
      const x = -40 + rnd() * 80;
      cards.push({
        x, z: riverZ(x) + (rnd() - 0.5) * 8, y: 1.2 + rnd() * 1.6,
        w: 11 + rnd() * 8, h: 2.6 + rnd() * 1.6, sp: 0.2 + rnd() * 0.35, ph: rnd() * 6.28,
      });
    }
    const mistMap = scope.track(mistSprite());
    const mat = scope.track(new THREE.MeshBasicMaterial({
      map: mistMap, transparent: true, opacity: 0.3, depthWrite: false, color: '#f4f6f0',
    }));
    const inst = new THREE.InstancedMesh(scope.track(new THREE.PlaneGeometry(1, 1)), mat, cards.length);
    cards.forEach((_, i) => inst.setMatrixAt(i, new THREE.Matrix4()));
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    scope.add(inst);
    scope.track(inst);
    const m4 = new THREE.Matrix4(), vv = new THREE.Vector3(), ss = new THREE.Vector3();
    const qq = new THREE.Quaternion(), ee = new THREE.Euler();
    scope.onUpdate((t, dt, focus) => {
      const d = Math.min(dt, 0.05);
      cards.forEach((c, i) => {
        c.x += Math.sin(t * 0.07 + c.ph) * d * c.sp * 3;
        vv.set(c.x, c.y, c.z);
        ee.set(0, Math.atan2(focus.x - c.x, focus.z - c.z), 0);
        qq.setFromEuler(ee);
        ss.set(c.w, c.h, 1);
        m4.compose(vv, qq, ss);
        inst.setMatrixAt(i, m4);
      });
      inst.instanceMatrix.needsUpdate = true;
    });
  }

  // ---- Hero landmark: temple of heaven, 20 m on a terrace near stories[0].
  {
    const S = 20, lx = -44.4, lz = 37.3;
    let minH = Infinity;
    for (let ix = -1; ix <= 1; ix++) for (let iz = -1; iz <= 1; iz++) {
      minH = Math.min(minH, H(lx + ix * 0.5 * S, lz + iz * 0.5 * S));
    }
    const baseY = minH - 0.3;
    const g = makeLandmark('templeofheaven');
    g.scale.setScalar(S);
    const bb = new THREE.Box3().setFromObject(g);
    const fx = bb.max.x - bb.min.x, fz = bb.max.z - bb.min.z; // Box3 is post-scale: metres
    const skirt = new THREE.Mesh(
      scope.track(new THREE.BoxGeometry(fx + 3, 2.2, fz + 3)),
      scope.track(new THREE.MeshStandardMaterial({ color: '#8a8578', roughness: 0.95 })));
    skirt.position.set(lx, baseY - 0.8, lz);
    skirt.castShadow = true; skirt.receiveShadow = true;
    scope.add(skirt);
    g.position.set(lx, baseY, lz);
    g.rotation.y = Math.atan2(-lx, -lz);
    g.traverse((o) => {
      const mm = o as THREE.Mesh;
      if (mm.isMesh) { mm.castShadow = true; mm.receiveShadow = true; }
    });
    scope.add(g);
    block(lx, lz, Math.max(fx, fz) / 2 + 1.5);
  }

  // ---- Story signposts (signpost + floating paper lantern each).
  const storySpots: [number, number][] = [
    [-18.5, 15.4], // lawn before the moon gate wall
    [33, 17], // rice paddies
    [7.5, -33.5], // bridge south bank
    [-16, 28.5], // pavilion
  ];
  storySpots.forEach(([sx, sz], i) => {
    kit.signpost(sx, sz, i, H(sx, sz));
  });

  kit.onUpdate((t, dt, focus) => scope.update(t, dt, focus));
  kit.blockers.push(...blockers);

  // ---- DEV contract asserts: open flat arena, clear reachable stories.
  if (import.meta.env.DEV) {
    const errs: string[] = [];
    for (let x = -19; x <= 19; x += 2) {
      for (let z = -19; z <= 19; z += 2) {
        if (Math.hypot(x, z) >= ARENA_R) continue;
        const h = height(x, z);
        if (h !== 0) errs.push(`heightAt(${x},${z})=${h} inside arena`);
      }
    }
    for (const b of [...blockers, ...kit.blockers]) {
      if (Math.hypot(b.x, b.z) < ARENA_R) errs.push(`blocker (${b.x},${b.z}) inside arena`);
    }
    const seen = new Set<number>();
    kit.stories.forEach((s, i) => {
      const r = Math.hypot(s.x, s.z);
      if (r < ARENA_R + 1 || r > WORLD_R - 1) errs.push(`story ${i} at r=${r.toFixed(1)} unreachable`);
      if (seen.has(s.storyIndex)) errs.push(`story ${i} duplicate index`);
      seen.add(s.storyIndex);
    });
    if (kit.stories.length < 3) errs.push(`stories=${kit.stories.length}, want >=3`);
    if (errs.length) console.error('[guilin] ASSERTS FAILED\n' + errs.slice(0, 12).join('\n'));
    else console.info(`[guilin] asserts ok: blockers=${kit.blockers.length} stories=${kit.stories.length}`);
  }

  return height;
}

/** Standalone entry: builds the whole habitat from a scene + renderer. */
export function makeGuilin(scene: THREE.Scene, renderer: THREE.WebGLRenderer): Scenery {
  const t0 = performance.now();
  const kit = new Kit(scene, renderer);
  const heightAt = buildGuilin(kit);
  let logged = false;
  return {
    heightAt,
    blockers: kit.blockers,
    stories: kit.stories,
    update(t: number, dt: number, focus: THREE.Vector3): void {
      kit.tick(t, dt, focus);
      if (!logged) {
        logged = true;
        const info = renderer.info.render;
        console.info(`[scenery:guilin] drawCalls=${info.calls} triangles=${info.triangles} buildMs=${(performance.now() - t0).toFixed(0)}`);
      }
    },
    dispose(): void {
      kit.dispose();
      scene.fog = null;
    },
  };
}
