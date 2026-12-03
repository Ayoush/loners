// Game engine contract. Engines are pure: no IO, no clock, no Math.random. State must survive JSON.
import type { Act, GameEvent, GameView } from '../protocol.ts';

export type Rng = () => number;
export interface Pos { x: number; z: number; yaw: number; speed: number }

/** One playable game = an engine + options + the words people read. */
export interface GameDef {
  id: string; engine: string; name: string; localName?: string; // localName in its own script
  blurb: string; how: string[]; opts: Record<string, number | string | boolean>;
  goal?: string;     // one sentence: what you are trying to do (tutorial card 1)
  win?: string;      // how the round is won (tutorial card 2)
  controls?: string; // keyboard + touch, one line (tutorial card 3)
  seats: [min: number, max: number]; fill: number; // computer players fill up to `fill`
  secs: number;                                    // round length
  board?: boolean;                                 // true = seated board game: no boundary, camera goes to the board
}

export interface Ctx {
  def: GameDef; ids: string[]; humans: Set<string>; pos: ReadonlyMap<string, Pos>;
  rng: Rng; dt: number; t: number;                 // seconds since the round began
  emit(ev: GameEvent): void;
  move(id: string, x: number, z: number): void;    // force a position (line-ups, jail, ...)
  steer(id: string, x: number, z: number, speed: number): void; // computer player walks there; ignored for people
}

export interface Engine<S = unknown> {
  id: string;
  start(ctx: Ctx): S;                               // place players with ctx.move
  /** 10 times a second. Return winners to end the round (empty array = nobody), null to go on. */
  step(s: S, ctx: Ctx): string[] | null;
  /** Action from a person or a computer player. MUST reject anything illegal silently. */
  act(s: S, id: string, a: Act, ctx: Ctx): void;
  /** Someone left mid-round; the round must go on or end sanely. */
  leave(s: S, id: string, ctx: Ctx): void;
  /** Drive computer players: ctx.steer(...) and/or this.act(...). Human-like: delays, errors, variety. */
  bots(s: S, ids: string[], ctx: Ctx): void;
  canMove(s: S, id: string): boolean;               // false = rooted (frozen, seated, out)
  maxSpeed(s: S, id: string): number;               // usually RUN
  /** Merge over a blank GameView. score/it/frozen/out/turn/data as fits. */
  view(s: S, def: GameDef): Partial<GameView>;
}
