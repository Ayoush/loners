// Forked paths past the border: one stub ribbon per place, each with a
// painted signpost carrying the place id for tap-to-dive and walk-in.
import * as THREE from 'three';
import type { Place } from '../shared/world.ts';
import type { Corridor } from './corridor.ts';
import { KitScope } from '../place/scenery/kit/scope.ts';
import { signpost } from './props.ts';

export interface Fork {
  signMeshes: THREE.Object3D[];
  signs: Array<{ pos: THREE.Vector3; placeId: Place['id'] }>;
}

const _v = new THREE.Vector3();
const _d = new THREE.Vector3();

export interface ForkHandle {
  fork: Fork | null;
  build(places: Place[]): void;
  dispose(): void;
}

export function createFork(o: {
  scene: THREE.Scene;
  corridor: () => Corridor;
}): ForkHandle {
  let fork: Fork | null = null;
  let scope: KitScope | null = null;
  return {
    get fork() { return fork; },
    build(places: Place[]) {
      if (scope) return;
      scope = new KitScope(o.scene, 991);
      const sc = scope;
      const corridor = o.corridor();
      const signMeshes: THREE.Object3D[] = [];
      const signs: Fork['signs'] = [];
      corridor.path.posAt(corridor.path.total, _v);
      corridor.path.dirAt(corridor.path.total, _d);
      const yaw = Math.atan2(_d.x, _d.z);
      const base = new THREE.Vector3(_v.x + _d.x * 12, 0, _v.z + _d.z * 12);
      const n = Math.max(1, places.length);
      places.forEach((p, i) => {
        const f = n === 1 ? 0.5 : i / (n - 1);
        const ang = (f - 0.5) * 1.5;
        const dir = new THREE.Vector3(Math.sin(ang), 0, Math.cos(ang));
        const pts: THREE.Vector3[] = [];
        for (let k = 0; k <= 26; k += 2) {
          const lx = dir.x * (8 + k), lz = dir.z * (8 + k);
          const m = new THREE.Matrix4().makeRotationY(yaw);
          const wp = new THREE.Vector3(lx, 0, lz).applyMatrix4(m).add(base);
          pts.push(new THREE.Vector3(wp.x, corridor.heightAt(wp.x, wp.z) + 0.06, wp.z));
        }
        const curve = new THREE.CatmullRomCurve3(pts);
        const ribbon = new THREE.Mesh(
          sc.track(new THREE.TubeGeometry(curve, 24, 1.3, 6, false)),
          sc.track(new THREE.MeshStandardMaterial({ color: '#c79a63', roughness: 0.95, metalness: 0 })),
        );
        ribbon.scale.y = 0.12;
        ribbon.receiveShadow = true;
        sc.add(ribbon);
        const end = pts[Math.min(pts.length - 1, 3)]!;
        const node = signpost(
          sc, end.x, end.y, end.z, Math.atan2(dir.x, dir.z) + yaw + Math.PI,
          { title: p.name, pict: p.game, w: 3.4 },
        );
        node.traverse((m) => {
          if ((m as THREE.Mesh).isMesh) {
            m.userData.placeId = p.id;
            signMeshes.push(m);
          }
        });
        const wp = new THREE.Vector3();
        node.getWorldPosition(wp);
        signs.push({ pos: wp, placeId: p.id });
      });
      fork = { signMeshes, signs };
    },
    dispose() {
      if (scope) {
        try { scope.dispose(); } catch { /* ignore */ }
        scope = null;
        fork = null;
      }
    },
  };
}
