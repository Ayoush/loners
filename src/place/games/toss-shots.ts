// Shared client props for the toss ring games: glass marble and gorodki town
// mesh kits plus the exact-replay stepper (paths come from the server view).
import * as THREE from 'three';
import { MARBLE_OPEN } from '../../shared/games/toss.ts';
import { MARBLE_RAD, simBoule, simMarble } from '../../shared/games/tossphys.ts';

export type Track = <T extends { dispose(): void }>(t: T) => T;

// Glass marble: glossy swirl baked on canvas, cheap and bright.
export function swirlTexture(base: string, ribbon: string): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 128;
  const g = cv.getContext('2d') as CanvasRenderingContext2D;
  g.fillStyle = base;
  g.fillRect(0, 0, 128, 128);
  g.strokeStyle = ribbon;
  g.lineWidth = 9;
  g.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    g.beginPath();
    g.arc(64, 64 + (i - 1) * 22, 30 - i * 6, 0.4 + i, Math.PI * 1.6 + i);
    g.stroke();
  }
  g.fillStyle = 'rgba(255,255,255,.85)';
  g.beginPath();
  g.arc(44, 40, 10, 0, Math.PI * 2);
  g.fill();
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function glass(track: Track, base: string, ribbon: string): THREE.MeshStandardMaterial {
  return track(new THREE.MeshStandardMaterial({ map: track(swirlTexture(base, ribbon)), roughness: 0.15, metalness: 0.1 }));
}

const PALETTE: [string, string][] = [
  ['#3f6fb5', '#fbf4e4'], ['#c8443a', '#fbf4e4'], ['#3d7a57', '#fff3c4'],
  ['#e8a13c', '#23395d'], ['#7a4fa3', '#fbf4e4'], ['#1f6f78', '#fff3c4'], ['#d4691a', '#fbf4e4'],
];

export interface MarbleKit {
  targets: THREE.Mesh[];
  shooter(id: string): THREE.Mesh;
}

/** 7 glass targets plus one glass shooter per seat. */
export function makeMarbleKit(g: THREE.Group, track: Track): MarbleKit {
  const geo = track(new THREE.SphereGeometry(MARBLE_RAD, 18, 14));
  const targets: THREE.Mesh[] = [];
  for (let i = 0; i < MARBLE_OPEN.length; i++) {
    const pal = PALETTE[i % PALETTE.length] as [string, string];
    const m = new THREE.Mesh(geo, glass(track, pal[0], pal[1]));
    m.position.set(MARBLE_OPEN[i]?.x ?? 0, MARBLE_RAD, MARBLE_OPEN[i]?.z ?? 0);
    m.castShadow = true;
    g.add(m);
    targets.push(m);
  }
  const shooters = new Map<string, THREE.Mesh>();
  return {
    targets,
    shooter(id: string): THREE.Mesh {
      let m = shooters.get(id);
      if (!m) {
        const idx = shooters.size % PALETTE.length;
        const pal = PALETTE[idx] as [string, string];
        m = new THREE.Mesh(track(new THREE.SphereGeometry(MARBLE_RAD + 0.008, 18, 14)), glass(track, pal[1], pal[0]));
        m.castShadow = true;
        g.add(m);
        shooters.set(id, m);
      }
      return m;
    },
  };
}

export interface PinsKit {
  pins: THREE.Mesh[];
  bat: THREE.Mesh;
}

/** 5 clay pins plus the tumbling bat, swapped per thrower. */
export function makePinsKit(g: THREE.Group, track: Track, clay: (color: string, rough?: number) => THREE.MeshStandardMaterial): PinsKit {
  const pinGeo = track(new THREE.CylinderGeometry(0.06, 0.06, 0.5, 12));
  const pins: THREE.Mesh[] = [];
  for (let i = 0; i < 5; i++) {
    const m = new THREE.Mesh(pinGeo, clay(i % 2 ? '#e8a13c' : '#fbf4e4', 0.6));
    m.castShadow = true;
    g.add(m);
    pins.push(m);
  }
  const bat = new THREE.Mesh(track(new THREE.CylinderGeometry(0.05, 0.05, 0.8, 10)), clay('#5d3a1e', 0.6));
  bat.castShadow = true;
  g.add(bat);
  return { pins, bat };
}

/** Steel boules plus the little wooden jack for the petanque gravel court. */
export interface BouleKit {
  jack: THREE.Mesh;
  boule(id: string, i: number): THREE.Mesh;
}

export function makeBouleKit(g: THREE.Group, track: Track, clay: (color: string, rough?: number) => THREE.MeshStandardMaterial): BouleKit {
  // Gravel court: pale disc with a darker raked ring and speckles.
  const disc = new THREE.Mesh(track(new THREE.CircleGeometry(12, 48)), clay('#d9c39a', 0.95));
  disc.rotation.x = -Math.PI / 2;
  disc.position.y = 0.015;
  g.add(disc);
  const ring = new THREE.Mesh(track(new THREE.RingGeometry(11.4, 11.7, 64)), clay('#fbf4e4', 0.9));
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.02;
  g.add(ring);
  const jack = new THREE.Mesh(track(new THREE.SphereGeometry(0.035, 12, 10)), clay('#a5713f', 0.5));
  jack.castShadow = true;
  jack.visible = false;
  g.add(jack);
  const steel = (tint: string): THREE.MeshStandardMaterial => track(new THREE.MeshStandardMaterial({ color: tint, roughness: 0.32, metalness: 0.65 }));
  const tints = ['#b9c2c9', '#8f9aa3', '#c9b189', '#a3b8c9'];
  const geo = track(new THREE.SphereGeometry(0.05, 16, 12));
  const bags = new Map<string, THREE.Mesh[]>();
  return {
    jack,
    boule(id: string, i: number): THREE.Mesh {
      let bag = bags.get(id);
      if (!bag) { bag = []; bags.set(id, bag); }
      let m = bag[i];
      if (!m) {
        m = new THREE.Mesh(geo, steel(tints[(bags.size + i) % tints.length] as string));
        m.castShadow = true;
        g.add(m);
        bag[i] = m;
      }
      return m;
    },
  };
}

/** Preview dots for a petanque toss: exact flight plus the gravel roll. */
export function boulePreview(
  sx: number, sz: number, yaw: number, pitch: number, power: number,
  lying: { x: number; z: number }[], jack: { x: number; z: number } | null,
): { x: number; z: number }[] {
  const line = simBoule(sx, sz, yaw, pitch, power, lying, jack ?? { x: 1e6, z: 1e6 }).path;
  const stride = Math.max(1, Math.ceil(line.length / 24));
  const shown: { x: number; z: number }[] = [];
  for (let i = 0; i < line.length; i += stride) shown.push(line[i] as { x: number; z: number });
  return shown;
}

// Exact-replay stepper: paths index-align with movers, `order` maps each
// mover path back to its mesh index (dead marbles have no path).
export interface Replay {
  key: string; t: number; dur: number; step: number;
  paths: { x: number; z: number }[][]; order: number[]; hitIdx: number[];
}

export function startReplay(
  key: string, paths: { x: number; z: number }[][], order: number[],
  hits: { x: number; z: number }[], rate: number,
): Replay {
  const line = paths[0] ?? [];
  const hitIdx = hits.map((h) => {
    let bi = line.length - 1;
    for (let i = 0; i < line.length; i++) {
      const p = line[i] as { x: number; z: number };
      if (Math.hypot(p.x - h.x, p.z - h.z) < 0.12) { bi = i; break; }
    }
    return bi;
  });
  return {
    key, t: 0, dur: Math.max(0.3, (line.length - 1) * rate),
    step: rate, paths, order, hitIdx,
  };
}

export interface DotField {
  dots: THREE.InstancedMesh;
  draw(pts: { x: number; z: number }[], yOf: (i: number) => number): void;
}

/** The dotted preview line: one instanced set, capped at 24 dots. */
export function makeDots(g: THREE.Group, track: Track): DotField {
  const dots = new THREE.InstancedMesh(
    track(new THREE.SphereGeometry(0.045, 8, 8)),
    track(new THREE.MeshBasicMaterial({ color: 0xfbf4e4 })),
    24,
  );
  dots.count = 0;
  dots.frustumCulled = false;
  g.add(dots);
  const dummy = new THREE.Object3D();
  return {
    dots,
    draw(pts, yOf): void {
      const n = Math.min(pts.length, 24);
      for (let i = 0; i < n; i++) {
        const p = pts[i] as { x: number; z: number };
        dummy.position.set(p.x, yOf(i), p.z);
        dummy.scale.setScalar(1 - (i / n) * 0.4);
        dummy.updateMatrix();
        dots.setMatrixAt(i, dummy.matrix);
      }
      dummy.scale.setScalar(1);
      dots.count = n;
      dots.instanceMatrix.needsUpdate = true;
    },
  };
}

/**
 * Preview dots for a marble flick: run the shared sim and stride the
 * shooter's path down to the dot budget, cut right after first contact.
 */
export function marblePreview(
  sx: number, sz: number, yaw: number, power: number,
  targets: { x: number; z: number; live: boolean }[],
): { x: number; z: number }[] {
  const live = targets.filter((t) => t.live);
  const line = simMarble(sx, sz, yaw, power, live).shooter;
  let cut = line.length;
  for (let i = 0; i < line.length; i++) {
    const p = line[i] as { x: number; z: number };
    if (live.some((t) => Math.hypot(p.x - t.x, p.z - t.z) < MARBLE_RAD * 2 + 0.03)) {
      cut = i + 1;
      break;
    }
  }
  const stride = Math.max(1, Math.ceil(cut / 24));
  const shown: { x: number; z: number }[] = [];
  for (let i = 0; i < cut; i += stride) shown.push(line[i] as { x: number; z: number });
  return shown;
}

/** Interpolated mover positions for replay time t (clamped to the end). */
export function replayAt(r: Replay): { x: number; z: number }[] {
  const k = Math.min(1, r.t / r.dur);
  return r.paths.map((line) => {
    const f = k * (line.length - 1);
    const i = Math.min(line.length - 2, Math.max(0, Math.floor(f)));
    const a = line[i] as { x: number; z: number };
    const b = line[Math.min(line.length - 1, i + 1)] as { x: number; z: number };
    const u = f - i;
    return { x: a.x + (b.x - a.x) * u, z: a.z + (b.z - a.z) * u };
  });
}
