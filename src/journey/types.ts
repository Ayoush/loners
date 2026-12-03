// Journey shared types. The corridor owns the path, streamed terrain and the
// player clamp; each land owns its look (lands/<iso>.ts).
import type * as THREE from 'three';
import type { KitScope } from '../place/scenery/kit/scope.ts';
import type { Look } from '../shared/protocol.ts';
import type { PlaceId } from '../shared/world.ts';
import type { Mounted } from '../contract.ts';

export type { Mounted };

export interface JourneyOpts {
  country: { iso: string; name: string; greeting: string; greetingLatin: string };
  name: string;
  look: Look;
  onDone(placeId: PlaceId | null): void;
  onExit(): void;
}

export type MountJourney = (el: HTMLElement, o: JourneyOpts) => Mounted;

/** One streamed slice of the corridor, in metres along the path. */
export interface ChunkCtx {
  scope: KitScope;
  s0: number;
  s1: number;
  /** chunk index (for the kit flora obstacle survey) */
  chunk: number;
  rand: () => number;
  /** world position of path centre at s */
  posAt(s: number, out: THREE.Vector3): THREE.Vector3;
  /** path heading at s (unit XZ) */
  dirAt(s: number, out: THREE.Vector3): THREE.Vector3;
  /** ground height at (s, lateral) */
  groundY(s: number, lat: number): number;
  /** full road length in metres (chunks past it are the border grounds) */
  total: number;
}

export type SkyPalette = 'morning' | 'noon' | 'golden' | 'dusk' | 'overcast' | 'mist';

export interface SkySpec {
  top: string;
  horizon: string;
  sunDir: [number, number, number];
  sunColor?: string;
  sunIntensity?: number;
  hemiIntensity?: number;
  fog: [string, number, number];
  hemiSky?: string;
  hemiGround?: string;
  /** sky-dome palette: varied per country so no two landscapes share one sky. */
  palette?: SkyPalette;
  envIntensity?: number;
}

export interface LandDef {
  iso: string;
  /** spline control points (XZ, metres); the road runs through them */
  points: [number, number][];
  sky: SkySpec;
  /** authored ground colour; lat = signed metres from path centre */
  groundColor(x: number, z: number, lat: number): [number, number, number];
  /** extra relief away from the path (0 near the road); corridor flattens */
  relief(s: number, lat: number): number;
  /** props, water, huts for one 150 m slice; keep calls small (instanced kit) */
  buildChunk(ctx: ChunkCtx): void;
  /** road ribbon colour (hex) */
  road: string;
}

export interface FilmLine { text: string; cue?: string; t?: Record<string, string> }
export interface FilmChapter { id: string; title: string; lines: FilmLine[] }
