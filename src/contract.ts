// Client-side module contract: who exports what. Do not edit.
import type * as THREE from 'three';
import type { Emote, Look, ServerMsg, ClientMsg, GameEvent, Stamp, Me, Crowd } from './shared/protocol';
import type { Place, PlaceId, Story } from './shared/world';

/** dispose() must free GPU resources, listeners, timers, DOM and the RAF loop. */
export interface Mounted { dispose(): void }

/** src/globe/index.ts */
export type MountGlobe = (el: HTMLElement, o: {
  stamped: () => Set<string>;                 // ISO codes with a stamp -> small check on the globe label
  online: () => Record<string, Crowd>;        // placeId -> people there now
  focus?: PlaceId;                            // start close to this place, then ease out
  onDive?: (p: Place) => void;                // the dive has started: preload the place now
  onEnter: (p: Place) => void;                // the dive is inside the clouds (screen fully cloud white)
  onClosedCountry: (iso: string, name: string) => void; // clicked a country that is not open yet
}) => Mounted & { flyToCountry(iso: string): void };

/** src/place/characters.ts — export function makeCharacter(look): CharacterRig */
export interface CharacterRig {
  root: THREE.Group;          // origin = feet, faces +Z; owner sets position / rotation.y
  headHeight: number;         // metres, for tags and bubbles (about 1.5)
  update(t: number, dt: number, speed: number): void;
  playEmote(e: Emote): void;  // sit holds until speed > 0
  setFrozen(on: boolean): void;   // turns still and icy-green (vish)
  setHalo(color: string | null): void; // soft ground ring: den / team colour
  dispose(): void;
}

/** src/place/scenery/index.ts — export function makeScenery(id, scene, renderer): Scenery */
export interface Scenery {
  heightAt(x: number, z: number): number;        // 0 everywhere inside ARENA_R
  blockers: { x: number; z: number; r: number }[]; // solid circles, none inside ARENA_R
  stories: { x: number; z: number; y: number; storyIndex: number }[]; // 4 story markers, outside the arena, reachable; y = marker height
  update(t: number, dt: number, focus: THREE.Vector3): void; // sway, rain, smoke; focus = local player
  dispose(): void;
}

/** src/place/index.ts */
export type MountPlace = (el: HTMLElement, o: {
  place: Place; name: string; look: Look;
  onReady?: () => void;                       // first frame rendered (under the clouds); reveal now
  onExit: () => void;
  onStory: (s: Story) => void;
}) => Mounted;

/** src/transition.ts: export const clouds: { cover(): Promise<void>; reveal(): Promise<void> } ; one shared cloud-rush layer */

/** src/place/net.ts — export function connect(placeId, hello): Net */
export interface Net {
  readonly id: string | null;
  send(m: ClientMsg): void;
  sendState(s: { x: number; z: number; yaw: number; speed: number }): void;
  on(fn: (m: ServerMsg) => void): () => void;
  status(): 'connecting' | 'online' | 'offline';
  close(): void;
}

/** src/audio.ts — export const audio: AudioKit. All WebAudio synthesis, no files. */
export interface AudioKit {
  unlock(): void;                                  // call on first user gesture
  muted: boolean;                                  // setter persists to localStorage
  ambience(kind: 'space' | PlaceId | 'none'): void; // cross-fades
  play(s: 'click' | 'whoosh' | 'stamp' | 'join' | 'chat' | 'step' | 'win' | 'lose' | 'count' | GameEvent['e']): void;
}

/** src/ui/identity.ts — local-first identity (localStorage) with optional account */
export interface Identity {
  name: string; look: Look; hasCharacter: boolean;
  stamps(): Stamp[];
  me(): Me | null;                                 // null = guest
  saveCharacter(name: string, look: Look): void;
  addStamp(iso: string): boolean;                  // true if it is the first visit; syncs when signed in
  refresh(): Promise<void>;                        // GET /api/me
  requestCode(email: string): Promise<void>;       // throws Error(message for the user)
  verify(email: string, code: string): Promise<void>;
  logout(): Promise<void>;
  deleteAccount(): Promise<void>;
  onChange(fn: () => void): () => void;
}
