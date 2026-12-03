// Client half of a game. One file per engine in src/place/games, exporting `make: MakeArt`.
import type * as THREE from 'three';
import type { Act, GameEvent, GameView } from '../../shared/protocol';
import type { GameDef } from '../../shared/games/types';

export interface ArtCtx {
  scene: THREE.Scene; camera: THREE.PerspectiveCamera; canvas: HTMLCanvasElement;
  overlay: HTMLElement;                             // pointer-events:none layer; set auto on your own controls
  def: GameDef;
  myId(): string | null;
  nameOf(id: string): string;
  posOf(id: string): { x: number; z: number; y: number } | null;
  rigOf(id: string): import('../../contract').CharacterRig | null;
  act(a: Act): void;
  camYaw(): number;                                 // where the player is looking
  word(text: string, at: { x: number; y: number; z: number }, color?: string): void; // floating pop-up
  play(sound: Parameters<import('../../contract').AudioKit['play']>[0]): void;
  shake(amount: number): void;                      // camera shake, 0..1, no-op with reduced motion
}
export interface GameArt {
  update(v: GameView, t: number, dt: number): void; // every frame with the latest view
  event(ev: GameEvent): void;
  hint(v: GameView): string;                        // one plain line: what should I do now?
  scoreLine(v: GameView): string;
  /** Optional camera pose (board games, aiming). null = normal player camera. Eased by the runtime. */
  cam?(v: GameView): { pos: THREE.Vector3; look: THREE.Vector3; fov?: number } | null;
  /** true while walking must be off and drags belong to the game (aiming, boards). */
  capture?(v: GameView): boolean;
  /** true while the local player is aiming a throw (toss, stack): the runtime
      moves the camera over the shoulder and fades the local rig to 35%. */
  aiming?(v: GameView): boolean;
  dispose(): void;
}
export type MakeArt = (ctx: ArtCtx) => GameArt;
