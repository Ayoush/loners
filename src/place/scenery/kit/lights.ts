import * as THREE from 'three';
import { KitScope, KitHandle } from './scope.ts';

export interface LightsOpts {
  sunDir: THREE.Vector3;
  sun?: string;
  sunIntensity?: number;
  sky?: string;
  ground?: string;
  hemiIntensity?: number;
  shadowSize?: number;
  envIntensity?: number; // environment fill; low so landmarks keep their albedo
  fog?: [string, number, number];
}

/** Absolute light state the skytime controller drives. */
export interface LightFrame {
  dir: THREE.Vector3; // towards the sun (or moon at night)
  sun: string; // key colour
  sunI: number; // key intensity, floor 0.4 so moonlight still models
  hemiSky: string;
  hemiGround: string;
  hemiI: number; // floor 0.6: night never hides the ground
  fogColor: string;
  fogNear: number;
  fogFar: number;
  envI: number; // floor 0.35
}

export interface LightDrive { set(f: LightFrame): void; base(): LightFrame }

/** The live key rig, if a place scene built one and has not disposed it. */
let active: LightDrive | null = null;
export function lightDrive(): LightDrive | null {
  return active;
}

let baseRef: LightFrame | null = null;
let fogRef: THREE.Fog | null = null;
/** Match the fog to the sky horizon (called by sky()). */
export function setFogBase(css: string): void {
  if (baseRef) baseRef.fogColor = css;
  fogRef?.color.set(css);
}

/**
 * One warm key with a focus-following shadow frustum, cool hemisphere fill, and a
 * tiny PMREM gradient env map so shaded leaves and walls are never near-black.
 * The env map is a faint fill only (default 0.35): it must never boost landmark
 * surfaces toward white.
 */
export function lights(scope: KitScope, o: LightsOpts): KitHandle {
  const grp = new THREE.Group();
  const dirState = { dir: o.sunDir.clone().normalize() };
  const key = new THREE.DirectionalLight(o.sun ?? '#ffdf9e', o.sunIntensity ?? 2.0);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  const S = o.shadowSize ?? 34;
  key.shadow.camera.left = -S; key.shadow.camera.right = S;
  key.shadow.camera.top = S; key.shadow.camera.bottom = -S;
  key.shadow.camera.near = 1; key.shadow.camera.far = 220;
  key.shadow.bias = -0.0006;
  key.shadow.normalBias = 0.03;
  grp.add(key); grp.add(key.target);
  const hemi = new THREE.HemisphereLight(o.sky ?? '#bcd6f5', o.ground ?? '#8a6f4d', o.hemiIntensity ?? 0.55);
  grp.add(hemi);

  // RoomEnvironment-free gradient env: warm sky above, earthy bounce below.
  const c = document.createElement('canvas');
  c.width = 64; c.height = 32;
  const g = c.getContext('2d')!;
  const grad = g.createLinearGradient(0, 0, 0, 32);
  grad.addColorStop(0, o.sky ?? '#bcd6f5');
  grad.addColorStop(0.52, '#e8ddc4');
  grad.addColorStop(0.55, o.ground ?? '#8a6f4d');
  grad.addColorStop(1, '#3a2c1c');
  g.fillStyle = grad; g.fillRect(0, 0, 64, 32);
  const tex = new THREE.CanvasTexture(c);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  scope.track(tex);
  if (scope.renderer) {
    const pmrem = new THREE.PMREMGenerator(scope.renderer);
    const rt = pmrem.fromEquirectangular(tex);
    scope.scene.environment = rt.texture;
    scope.scene.environmentIntensity = o.envIntensity ?? 0.35;
    scope.track(rt);
    pmrem.dispose();
  }
  scope.add(grp);
  if (o.fog) scope.scene.fog = new THREE.Fog(new THREE.Color(o.fog[0]), o.fog[1], o.fog[2]);

  scope.onUpdate((_t, _dt, focus) => {
    key.position.copy(focus).addScaledVector(dirState.dir, 90);
    key.target.position.copy(focus);
    key.target.updateMatrixWorld();
  });
  const fogBase: [string, number, number] = o.fog ?? ['#e8e4d0', 90, 340];
  const baseFrame: LightFrame = {
    dir: o.sunDir.clone().normalize(),
    sun: o.sun ?? '#ffdf9e', sunI: o.sunIntensity ?? 2.0,
    hemiSky: o.sky ?? '#bcd6f5', hemiGround: o.ground ?? '#8a6f4d', hemiI: o.hemiIntensity ?? 0.55,
    fogColor: fogBase[0], fogNear: fogBase[1], fogFar: fogBase[2],
    envI: o.envIntensity ?? 0.35,
  };
  baseRef = baseFrame;
  fogRef = scope.scene.fog instanceof THREE.Fog ? scope.scene.fog : null;
  const ctl: LightDrive = {
    base: (): LightFrame => ({ ...baseFrame, dir: baseFrame.dir.clone() }),
    set(f: LightFrame): void {
      dirState.dir.copy(f.dir).normalize();
      key.color.set(f.sun);
      key.intensity = Math.max(0.4, f.sunI);
      hemi.color.set(f.hemiSky);
      hemi.groundColor.set(f.hemiGround);
      hemi.intensity = Math.max(0.6, f.hemiI);
      const fog = scope.scene.fog;
      if (fog instanceof THREE.Fog) {
        fog.color.set(f.fogColor);
        fog.near = f.fogNear;
        fog.far = f.fogFar;
      }
      if (scope.scene.environment) {
        scope.scene.environmentIntensity = Math.max(0.35, f.envI);
      }
    },
  };
  active = ctl;
  return {
    object: grp,
    dispose: () => {
      if (active === ctl) active = null;
      scope.scene.remove(grp); scope.scene.environment = null;
    },
    stats: { calls: 0, tris: 0 },
  };
}
