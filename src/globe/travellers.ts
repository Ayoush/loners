import * as THREE from 'three';
import { makeCharacter } from '../place/characters.ts';
import type { CharacterRig } from '../contract.ts';
import type { Place } from '../shared/world.ts';
import { latLonToVec3 } from './geo.ts';
import type { EarthData } from './earth.ts';
import { mulberry32 } from '../noise.ts';
import type { Look } from '../shared/protocol.ts';

// Tiny travellers wandering around the landmarks so the world feels
// inhabited. Real character rigs at toy scale, no shadows, updated at 20 Hz.

const COATS = ['#c9442f', '#e8742a', '#f2b134', '#1673c9', '#2f7d32', '#c8402e'];
const HATS = ['#0b3d91', '#c9442f', '#f2b134', '#2f7d32', '#8b5a34', '#f3e6cf'];
const SKINS = ['#f3e6cf', '#f0d9a6', '#d8b97a', '#8b5a34', '#8a6a55'];
const BASES = ['fisher', 'kid', 'grandma', 'sailor', 'dog'] as const;

interface Walker {
  rig: CharacterRig;
  place: Place;
  ang: number; // orbit angle around the place
  rad: number; // orbit radius, radians
  speed: number;
  phase: number;
}

export class GlobeWalkers {
  readonly group = new THREE.Group();
  private walkers: Walker[] = [];
  private rnd = mulberry32(777);
  private acc = 0;
  private want = new Map<string, number>();

  private look(): Look {
    const r = this.rnd;
    return {
      base: BASES[Math.floor(r() * BASES.length)]!,
      coat: COATS[Math.floor(r() * COATS.length)]!,
      hat: r() < 0.25 ? 'none' : HATS[Math.floor(r() * HATS.length)]!,
      skin: SKINS[Math.floor(r() * SKINS.length)]!,
    };
  }

  /** Rebalance toward up-to-5 per lively place, else 1 each. Max 14. */
  rebalance(places: Place[], online: Record<string, { playing: number; exploring: number }>, earth: EarthData): void {
    this.want.clear();
    let total = 0;
    for (const p of places) {
      const c = online[p.id];
      const n = c && c.playing + c.exploring > 0 ? Math.min(5, c.playing + c.exploring) : 1;
      this.want.set(p.id, n);
      total += n;
    }
    // Cap at 14: trim from the liveliest first (the old `n > 1` guard never
    // trimmed, so every place kept a walker and the far view paid ~300 calls).
    let over = total - 14;
    if (over > 0) {
      const ids = [...places].sort((a, b) => (this.want.get(b.id) ?? 0) - (this.want.get(a.id) ?? 0));
      for (const p of ids) {
        if (over <= 0) break;
        const n = this.want.get(p.id) ?? 1;
        if (n > 0) { this.want.set(p.id, n - 1); over--; }
      }
    }
    const have = new Map<string, number>();
    for (const w of this.walkers) have.set(w.place.id, (have.get(w.place.id) ?? 0) + 1);
    // Remove extras.
    this.walkers = this.walkers.filter((w) => {
      const ok = (have.get(w.place.id) ?? 0) <= (this.want.get(w.place.id) ?? 0);
      if (!ok) {
        have.set(w.place.id, (have.get(w.place.id) ?? 0) - 1);
        this.group.remove(w.rig.root);
        w.rig.dispose();
        return false;
      }
      return true;
    });
    // Add missing.
    for (const p of places) {
      const need = (this.want.get(p.id) ?? 0) - (have.get(p.id) ?? 0);
      for (let i = 0; i < need; i++) {
        try {
          const rig = makeCharacter(this.look());
          rig.root.traverse((o) => {
            if (o instanceof THREE.Mesh) { o.castShadow = false; o.receiveShadow = false; }
          });
          // Old rigs were ~1.05 m tall at 0.011; the new cast averages ~1.4 m.
          rig.root.scale.setScalar(0.011 * (1.05 / 1.4));
          this.group.add(rig.root);
          this.walkers.push({
            rig, place: p,
            ang: this.rnd() * Math.PI * 2,
            rad: 0.012 + this.rnd() * 0.02,
            speed: 0.25 + this.rnd() * 0.4,
            phase: this.rnd() * Math.PI * 2,
          });
          have.set(p.id, (have.get(p.id) ?? 0) + 1);
        } catch { /* a missing traveller never breaks the globe */ }
      }
    }
    void earth;
  }

  private n = new THREE.Vector3();
  private up = new THREE.Vector3(0, 1, 0);
  private nn = new THREE.Vector3();

  /** 20 Hz shared update: wander + hop. No allocations. */
  update(t: number, dt: number, earth: EarthData): void {
    this.acc += dt;
    if (this.acc < 0.05) return;
    const step = this.acc;
    this.acc = 0;
    for (const w of this.walkers) {
      w.ang += w.speed * step;
      const lat = w.place.lat + Math.sin(w.ang) * (w.rad * 57.3);
      const lon = w.place.lon + Math.cos(w.ang) * (w.rad * 57.3);
      latLonToVec3(lat, lon, earth.radiusAt(lat, lon), this.n);
      this.nn.copy(this.n).normalize();
      const hop = Math.abs(Math.sin(t * 5 + w.phase)) * 0.004;
      w.rig.root.position.copy(this.n).addScaledVector(this.nn, hop);
      w.rig.root.quaternion.setFromUnitVectors(this.up, this.nn);
      w.rig.root.rotateY(w.ang + Math.PI / 2);
      try { w.rig.update(t, step, 1.2); } catch { /* ignore */ }
    }
  }

  dispose(): void {
    for (const w of this.walkers) {
      this.group.remove(w.rig.root);
      try { w.rig.dispose(); } catch { /* ignore */ }
    }
    this.walkers = [];
    this.group.clear();
  }
}
