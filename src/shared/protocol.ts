// THE CONTRACT. Client, worker and game engine all code against this file. Do not edit without updating all three.
export type Base = 'fisher' | 'kid' | 'grandma' | 'sailor' | 'dog';
export const BASES: Base[] = ['fisher', 'kid', 'grandma', 'sailor', 'dog'];
/** A traveller: a chunky clay toy. Colours are lacquer '#rrggbb'. Hat 'none' hides the hat. Skin reads as fur on the dog. */
export interface Look { base: Base; coat: string; hat: string; skin: string }
export const DEFAULT_LOOK: Look = { base: 'fisher', coat: '#c9442f', hat: '#0b3d91', skin: '#f3e6cf' };

export type Emote = 'wave' | 'sit' | 'dance' | 'cheer' | 'namaste';
export const EMOTES: Emote[] = ['wave', 'sit', 'dance', 'cheer', 'namaste'];

export interface PlayerState { id: string; name: string; look: Look; x: number; z: number; yaw: number; speed: number; bot?: boolean }

// ---- movement limits shared by client, server clamp and bots ----
export const WALK = 3, RUN = 5.5;
/** place is a disc of this radius, centre (0,0), metres. */
export const WORLD_R = 46;
/** games happen on this flat disc, centre (0,0). Scenery keeps it clear. */
export const ARENA_R = 20;
export const CHAT_RADIUS = 12; // only people this close receive a chat line
export const ROOM_MAX = 24;
export const CHAT_LEN = 140, NAME_LEN = 20;

// ---- games ----
export type GameKind = 'pakdam' | 'pittu' | 'vish'; // legacy kinds, served through games/legacy.ts
export type Phase = 'idle' | 'countdown' | 'break' | 'play' | 'over'; // 'break' only in pittu (thrower aims at the stack)
export interface Stone { x: number; z: number; by: string | null; placed: boolean } // by = carrier id
export interface Ball { x: number; y: number; z: number; holder: string | null }
/** Full public view of a game; the server sends it whole. */
export interface GameView {
  game: string;                       // id in games/catalog.ts ('pakdam', 'ludo', 'gebeta', ...)
  engine: string;                     // engine id, picks the client art in src/place/games
  turn: string | null;                // turn-based games: whose turn
  data: unknown;                      // engine-specific public state, JSON, typed by the engine file
  kind: GameKind;                     // legacy only
  phase: Phase;
  left: number;                       // seconds left in this phase
  round: number;
  players: string[];                  // ids taking part (people who pressed Play + bots)
  it: string[];                       // chasers (pakdam, vish)
  frozen: string[];                   // vish only
  out: string[];                      // pittu: breakers hit by the ball
  team: Record<string, 'break' | 'guard'>; // pittu only
  thrower: string | null;             // pittu, phase 'break'
  tries: number;                      // pittu: throws left for the breaking team
  stones: Stone[];                    // pittu: 7, bottom (biggest) first
  ball: Ball | null;                  // pittu
  score: Record<string, number>;      // per player id (pakdam, vish) or 'break'/'guard'-independent 'A'/'B' team totals (pittu)
  sides: Record<string, 'A' | 'B'>;   // pittu: fixed team letter of each player
  winners: string[];                  // ids, when phase === 'over'
}
export type GameEvent = // one-shot moments, for sound + floating text
  | { e: 'tag'; by: string; id: string }
  | { e: 'freeze'; by: string; id: string }   // "Vish!"
  | { e: 'free'; by: string; id: string }     // "Amrit!"
  | { e: 'throw'; id: string }
  | { e: 'smash' }                             // ball broke the stack
  | { e: 'hit'; by: string; id: string }       // ball hit a breaker
  | { e: 'place'; id: string; n: number }      // nth stone placed
  | { e: 'pittu' }                             // stack rebuilt: "Pittu Garam!"
  | { e: 'start' } | { e: 'over' }
  | { e: 'fx'; name: string; id?: string; by?: string; n?: number; x?: number; z?: number; text?: string } // engine-specific moment
  | { e: 'edge'; id: string; left: number } // outside the circle: seconds before being brought back

/** Engine action. The room checks shape and finiteness; the engine checks legality. */
export interface Act { a: string; n?: number; m?: number; x?: number; z?: number; yaw?: number; power?: number }

// ---- wire: JSON over one WebSocket, GET /room/<placeId>/<shard> ----
export type ClientMsg =
  | { t: 'hello'; name: string; look: Look }
  | { t: 'state'; x: number; z: number; yaw: number; speed: number }
  | { t: 'chat'; text: string }
  | { t: 'emote'; e: Emote }
  | { t: 'play'; on: boolean; game?: string }          // join / leave; game = which one to start when the place is idle
  | { t: 'act'; act: Act }                             // engine action (throw, roll, move, pick, hop, ...)
  | { t: 'report'; id: string };                       // flags that person's recent chat for review
export type ServerMsg =
  | { t: 'welcome'; id: string; peers: PlayerState[]; game: GameView }
  | { t: 'join'; p: PlayerState }
  | { t: 'leave'; id: string }
  | { t: 'state'; id: string; x: number; z: number; yaw: number; speed: number }
  | { t: 'place'; x: number; z: number }               // server moves YOU (round start positions, clamp)
  | { t: 'chat'; id: string; text: string }
  | { t: 'emote'; id: string; e: Emote }
  | { t: 'game'; g: GameView }
  | { t: 'ev'; ev: GameEvent };

// ---- HTTP (same origin, JSON, session in an HttpOnly cookie) ----
// GET    /api/online            -> Online
// POST   /api/otp    {email}    -> 200 {ok:true} always for valid emails (429 when rate limited)
// POST   /api/verify {email, code, stamps: Stamp[]} -> 200 Me (merges local stamps) | 400 {error}
// GET    /api/me                -> 200 Me | 401
// POST   /api/stamp  {iso, place?, name?} -> 200 Me | 401 | 400 (unknown place/country)
// POST   /api/account {name?, public?} -> 200 {name, public} | 401 (traveller name + leaderboard visibility)
// GET    /api/leaderboard -> Board (top 50 public travellers; me only when signed in)
// POST   /api/logout, DELETE /api/me (erases account, stamps, visits, sessions)
/** playing = in the game right now, exploring = walking around. Bots never count. game = the place's current game id. */
export interface Crowd { playing: number; exploring: number; game: string | null }
export interface Online { total: number; places: Record<string, Crowd> }
export interface Stamp { iso: string; at: number; place?: string } // at = epoch ms, place = PlaceId visited (when known)
export interface Me { email: string; stamps: Stamp[]; name?: string; public?: boolean } // name = traveller name, public = show on the leaderboard (default true)
export interface BoardEntry { name: string; places: number; countries: number }
export interface Board { top: BoardEntry[]; me?: { rank: number; places: number; countries: number } }
