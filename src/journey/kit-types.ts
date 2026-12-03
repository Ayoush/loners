// Contract for country scene kits (src/journey/kits/<iso>.ts). The journey engine stages these on the road.
import type * as THREE from 'three';
import type { CharacterRig } from '../contract';
import type { Look } from '../shared/protocol';

/** Everything a scene may use. Coordinates are local to the scene: origin = clearing centre on the ground,
 * +Z points toward the road (where the player walks past), the road runs along X at z ≈ +radius. */
export interface SceneCtx {
  root: THREE.Group;                       // add everything here; the engine places, lights and disposes it
  heightAt(x: number, z: number): number;  // ground height in scene-local coords (flat unless the land says so)
  makeCharacter(look: Look): CharacterRig; // villagers (globe-demo characters)
  phrase: { local: string; latin: string }; // the country's greeting, for speech bubbles
  say(rig: CharacterRig, text: string, seconds?: number): void; // speech bubble above a villager
  sound(name: string): void;               // audio.play with an existing name; unknown names are ignored
  rng(): number;                           // seeded
  radius: number;                          // usable clearing radius in metres (12-18)
}

/** A camera move in scene-local coords. The engine eases into it, adds letterbox bars, then eases back. */
export interface Shot { from: number; to: number; cam(t: number): { pos: THREE.Vector3; look: THREE.Vector3; fov?: number } }

export interface StagedScene {
  duration: number;                        // seconds from start() to a calm end state (8-40)
  shots: Shot[];                           // the movie shots for this scene (t in seconds since start)
  start(): void;                           // begin the action (called when the narration reaches it)
  update(t: number, dt: number): void;     // t = seconds since start
  dispose(): void;                         // free own geometries/materials (shared caches may stay)
}
export type SceneBuilder = (ctx: SceneCtx) => StagedScene;

/** One country's kit. Chapter ids are those of src/shared/films/country-<iso>.json. */
export interface CountryKit {
  iso: string;
  land: {
    sky: { top: string; horizon: string; sun: string; hour: 'dawn' | 'morning' | 'noon' | 'golden' | 'dusk' };
    ground: [string, string];              // two ground tones
    road: string;                          // road colour
    flora: (root: THREE.Group, x0: number, x1: number, rng: () => number, heightAt: (x: number, z: number) => number) => void; // dress a road stretch from x0 to x1 (road along X at z=0, fill |z| 4..60)
    horizon?: (root: THREE.Group) => void; // far silhouettes (mountains, skyline, sea)
  };
  scenes: Record<string, SceneBuilder[]>;  // chapter id -> 1..3 big scenes in story order
  border: SceneBuilder;                    // the border post with its officer and the stamp moment
}
