import * as THREE from 'three';
import { COUNTRIES, PLACES, type Place } from '../shared/world.ts';
import { latLonToVec3 } from './geo.ts';
import type { EarthData } from './earth.ts';
import type { LandmarkId } from '../landmark-types.ts';

// Clickable landmark markers: one per PLACES entry at its lat/lon, plus one
// per open country at its landmark position when far. When close, only the
// focused country's places keep full landmarks; every other place shrinks to
// a small soft dot (tap it to focus that country). All size changes ease over
// ~0.3 s so neighbours never pop.

export interface MarkerEntry {
  obj: THREE.Group;
  dot: THREE.Sprite | null;
  place: Place | null;
  iso: string;
  lat: number;
  lon: number;
  normal: THREE.Vector3;
  hovered: boolean;
  phase: number;
  cur: number; // current landmark scale (eases toward its target)
  dotS: number; // current dot scale (eases toward its target)
}

type LandmarkMod = {
  makeLandmark(id: LandmarkId): THREE.Group;
  disposeLandmark?(g: THREE.Group): void;
};

/** Focused-country landmark size in globe units. */
export const FOCUS_SIZE = 0.08;
/** Small soft dot size for unfocused places when close. */
const DOT_SIZE = 0.0085;

const sstep = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

async function loadLandmarks(): Promise<LandmarkMod | null> {
  try {
    // @ts-ignore - owned by another worker; the fallback keeps the globe up
    const mod = await import('../landmarks/index.ts');
    if (mod && typeof mod.makeLandmark === 'function') return mod as LandmarkMod;
    return null;
  } catch {
    return null;
  }
}

/** Marigold clay tower used until the landmarks worker lands. */
function fallbackLandmark(): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0xf2a33a, roughness: 0.7 });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 0.55, 8), mat);
  base.position.y = 0.275;
  const top = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), mat);
  top.position.y = 0.68;
  g.add(base, top);
  return g;
}

function haloTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(64, 64, 4, 64, 64, 62);
  grad.addColorStop(0, 'rgba(255,220,150,0.95)');
  grad.addColorStop(0.5, 'rgba(255,200,120,0.35)');
  grad.addColorStop(1, 'rgba(255,200,120,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class LandmarkMarkers {
  readonly group = new THREE.Group();
  entries: MarkerEntry[] = [];
  private mod: LandmarkMod | null = null;
  private haloTex: THREE.CanvasTexture | null = null;
  private focusIso: string | null = null;
  private spread = 1;
  private ax = new THREE.Vector3();
  private ay = new THREE.Vector3();
  private az = new THREE.Vector3();
  private basis = new THREE.Matrix4();

  async build(earth: EarthData): Promise<void> {
    this.mod = await loadLandmarks();
    this.haloTex = haloTexture();
    const normBox = new THREE.Box3();
    const normSize = new THREE.Vector3();
    const add = (id: LandmarkId, lat: number, lon: number, place: Place | null, iso: string): void => {
      let inner: THREE.Group;
      try {
        inner = this.mod ? this.mod.makeLandmark(id) : fallbackLandmark();
      } catch {
        inner = fallbackLandmark();
      }
      // Normalise to unit height with base at y=0: the contract promises it,
      // but measuring is robust to any worker scale.
      try {
        normBox.setFromObject(inner);
        normBox.getSize(normSize);
        const h = Math.max(1e-6, normSize.y);
        inner.scale.setScalar(1 / h);
        inner.position.y -= normBox.min.y / h;
      } catch { /* keep as-is */ }
      const obj = new THREE.Group();
      obj.add(inner);
      const hitBall = new THREE.Mesh(
        new THREE.SphereGeometry(0.07, 8, 6),
        new THREE.MeshBasicMaterial({ visible: false }),
      );
      hitBall.position.y = 0.5;
      obj.add(hitBall);
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({
        map: this.haloTex!, transparent: true, opacity: 0, depthWrite: false,
      }));
      halo.scale.setScalar(0.18);
      halo.position.y = 0.5;
      halo.visible = false; // zero-opacity sprites still cost a draw call
      obj.add(halo);
      const n = latLonToVec3(lat, lon, 1, new THREE.Vector3()).normalize();
      const lift = earth.radiusAt(lat, lon);
      obj.position.copy(n).multiplyScalar(lift);
      obj.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), n);
      obj.userData.lift = lift;
      obj.scale.setScalar(0.0001);
      obj.visible = false;
      const idx = this.entries.length;
      obj.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          o.userData.entry = idx;
          // Landmarks draw after every prop layer, so nothing covers them.
          if ((o.material as THREE.Material).visible !== false) o.renderOrder = 10;
        }
      });
      inner.traverse((o) => { if (o instanceof THREE.Mesh) o.castShadow = false; });
      this.group.add(obj);
      let dot: THREE.Sprite | null = null;
      if (place) {
        dot = new THREE.Sprite(new THREE.SpriteMaterial({
          map: this.haloTex!, transparent: true, depthWrite: false,
          color: 0xffd9a0, opacity: 0.95,
        }));
        dot.renderOrder = 9;
        dot.position.copy(n).multiplyScalar(lift + 0.004);
        dot.scale.setScalar(0.0001);
        dot.visible = false;
        dot.userData.entry = idx;
        this.group.add(dot);
      }
      this.entries.push({
        obj, dot, place, iso, lat, lon, normal: n,
        hovered: false, phase: Math.random() * 6, cur: 0, dotS: 0,
      });
    };
    for (const p of PLACES) add(p.landmark, p.lat, p.lon, p, p.iso);
    for (const c of COUNTRIES) add(c.landmark, c.landmarkLat, c.landmarkLon, null, c.iso);
    this.group.frustumCulled = false;
  }

  /** Which country (if any) shows full landmarks right now, and the spread shrink. */
  setFocusMode(focusIso: string | null, spread: number): void {
    this.focusIso = focusIso;
    this.spread = spread;
  }

  /** Targets ease with a ~0.3 s time constant, so dots and landmarks morph. */
  sync(dist: number, camLocal: THREE.Vector3, upLocal: THREE.Vector3, dt: number): void {
    const far = dist >= 2.4;
    const k = 1 - Math.exp(-Math.min(0.1, Math.max(0.001, dt)) / 0.3);
    const farS = 0.10 * (1 + 1.3 * sstep(1.4, 3.1, dist));
    for (const e of this.entries) {
      const facing = e.normal.dot(camLocal);
      const onFront = facing > 0.12;
      let target = 0, dotTarget = 0;
      if (onFront) {
        if (e.place === null) {
          if (far) target = farS;
        } else if (far) {
          target = 0;
        } else if (this.focusIso === null || e.iso !== this.focusIso) {
          dotTarget = DOT_SIZE;
        } else {
          target = FOCUS_SIZE * this.spread;
        }
      }
      e.cur += (target - e.cur) * k;
      if (Math.abs(target - e.cur) < 0.0004) e.cur = target;
      e.dotS += (dotTarget - e.dotS) * k;
      if (Math.abs(dotTarget - e.dotS) < 0.0002) e.dotS = dotTarget;
      const showMark = e.cur > 0.004;
      e.obj.visible = showMark;
      if (showMark) {
        e.obj.scale.setScalar(Math.max(0.0001, e.cur));
        // Lean like a pop-up book: mostly screen-up, front toward the viewer.
        this.ay.copy(e.normal).multiplyScalar(0.5).addScaledVector(upLocal, 0.85).normalize();
        this.ax.crossVectors(this.ay, camLocal).normalize();
        this.az.crossVectors(this.ax, this.ay);
        e.obj.quaternion.setFromRotationMatrix(this.basis.makeBasis(this.ax, this.ay, this.az));
      }
      if (e.dot) {
        const showDot = e.dotS > 0.0012;
        e.dot.visible = showDot;
        if (showDot) e.dot.scale.setScalar(Math.max(0.0001, e.dotS * (e.hovered ? 1.5 : 1)));
      }
    }
  }

  setHover(entry: MarkerEntry | null): void {
    for (const e of this.entries) e.hovered = e === entry;
  }

  /** Hovered markers lift, wiggle and glow. Touches hovered entries only. */
  update(t: number): void {
    for (const e of this.entries) {
      if (!e.obj.visible) continue;
      const inner = e.obj.children[0]!;
      const halo = e.obj.children[2] as THREE.Sprite;
      const hm = halo.material as THREE.SpriteMaterial;
      if (e.hovered) {
        const lift = e.obj.userData.lift as number;
        e.obj.position.copy(e.normal).multiplyScalar(lift + 0.008);
        inner.rotation.y = Math.sin(t * 6 + e.phase) * 0.18; // never obj.rotation: that would undo its upright pose
        hm.opacity = 0.65 + 0.25 * Math.sin(t * 5 + e.phase);
        halo.visible = true;
      } else if (hm.opacity !== 0) {
        inner.rotation.y = 0;
        hm.opacity = 0;
        halo.visible = false;
        e.obj.position.copy(e.normal).multiplyScalar(e.obj.userData.lift as number);
      }
    }
  }

  /** Raycast against marker meshes (world-space raycaster). */
  pickWorld(raycaster: THREE.Raycaster): MarkerEntry | null {
    const hits = raycaster.intersectObjects(this.group.children, true);
    for (const h of hits) {
      let o: THREE.Object3D | null = h.object;
      while (o) {
        const idx = (o as THREE.Mesh).userData?.entry as number | undefined;
        if (typeof idx === 'number') {
          const e = this.entries[idx];
          if (e && (e.obj.visible || e.dot?.visible)) return e;
        }
        o = o.parent;
      }
    }
    return null;
  }

  dispose(): void {
    for (const e of this.entries) {
      const inner = e.obj.children[0] as THREE.Group;
      let handled = false;
      try {
        if (this.mod?.disposeLandmark) { this.mod.disposeLandmark(inner); handled = true; }
      } catch { /* ignore */ }
      if (!handled) {
        inner.traverse((o) => {
          if (o instanceof THREE.Mesh) {
            o.geometry.dispose();
            (o.material as THREE.Material).dispose();
          }
        });
      }
      const hit = e.obj.children[1] as THREE.Mesh;
      hit.geometry.dispose();
      (hit.material as THREE.Material).dispose();
      const halo = e.obj.children[2] as THREE.Sprite;
      (halo.material as THREE.Material).dispose();
      if (e.dot) {
        (e.dot.material as THREE.Material).dispose();
        this.group.remove(e.dot);
      }
    }
    this.haloTex?.dispose();
    this.entries = [];
    this.group.clear();
  }
}
