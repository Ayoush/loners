// Room: one Durable Object per place+shard. WebSocket over hibernation, one
// Table (src/shared/games/base.ts) ticking at 10 Hz only while humans play,
// radius chat, speed clamps, rate limits, and debounced presence reports.
import { Table, setDevSecs } from '../src/shared/games/base.ts';
import { engineFor } from '../src/shared/games/registry.ts';
import { gameById } from '../src/shared/games/catalog.ts';
import type { GameDef } from '../src/shared/games/types.ts';
import { botIdentity } from '../src/shared/bots.ts';
import type { Act, ClientMsg, Emote, GameView, Look, PlayerState } from '../src/shared/protocol.ts';
import {
  ARENA_R, BASES, CHAT_LEN, CHAT_RADIUS, DEFAULT_LOOK, EMOTES, NAME_LEN,
  ROOM_MAX, RUN, WALK, WORLD_R,
} from '../src/shared/protocol.ts';
import { placeById } from '../src/shared/world.ts';
import type { Env } from './env.ts';
import { isDev } from './env.ts';

interface Sock {
  ws: WebSocket;
  id: string;
  ip: string;
  name: string;
  look: Look;
  x: number; z: number; yaw: number; speed: number;
  playing: boolean;
  hello: boolean;
  helloTimer: ReturnType<typeof setTimeout> | undefined;
  chatAt: number[]; emoteAt: number[]; stateAt: number[]; otherAt: number[]; actAt: number[];
  violations: number;
  reportsAt: number[];
  lastAt: number;
}

interface Attach { id: string; name: string; look: Look; playing: boolean; x?: number; z?: number } // ≤ 2 KB by construction
interface Snap { place: string; shard: number; table: ReturnType<Table['snapshot']> | null; bots: PlayerState[]; peers: { id: string; name: string; look: Look; x: number; z: number }[] }

function num(x: unknown, fb: number): number {
  return typeof x === 'number' && Number.isFinite(x) ? x : fb;
}

// Strip C0/C1 controls and invisible bidi overrides; trim edge whitespace.
function clean(s: string): string {
  return s.replace(/[\u061c\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g, '').replace(/[\x00-\x1f\x7f-\x9f]/g, '').trim();
}

function cleanName(s: unknown): string {
  const n = typeof s === 'string' ? clean(s).slice(0, NAME_LEN) : '';
  return n === '' ? 'traveller' : n;
}

function cleanLook(input: unknown): Look {
  const l = (input ?? {}) as Partial<Look>;
  const hex = (c: unknown, fb: string) => (typeof c === 'string' && /^#[0-9a-fA-F]{6}$/.test(c) ? c : fb);
  const hat = (l.hat ?? '') as string;
  return {
    base: BASES.includes(l.base as Look['base']) ? (l.base as Look['base']) : DEFAULT_LOOK.base,
    coat: hex(l.coat, DEFAULT_LOOK.coat),
    hat: hat === 'none' ? 'none' : hex(l.hat, DEFAULT_LOOK.hat),
    skin: hex(l.skin, DEFAULT_LOOK.skin),
  };
}

function pushLimit(arr: number[], now: number, windowMs: number, max: number): boolean {
  while (arr.length > 0 && (arr[0] as number) <= now - windowMs) arr.shift();
  if (arr.length >= max) return false;
  arr.push(now);
  return true;
}

// Engine action from the wire: tight shape, finite numbers, clamped power.
function cleanAct(input: unknown): Act | null {
  if (typeof input !== 'object' || input === null) return null;
  const o = input as Record<string, unknown>;
  if (typeof o.a !== 'string' || o.a.length === 0 || o.a.length > 16) return null;
  const out: Act = { a: o.a };
  if (o.n !== undefined) {
    if (typeof o.n !== 'number' || !Number.isFinite(o.n)) return null;
    out.n = o.n;
  }
  if (o.m !== undefined) {
    if (typeof o.m !== 'number' || !Number.isFinite(o.m)) return null;
    out.m = o.m;
  }
  if (o.x !== undefined) {
    if (typeof o.x !== 'number' || !Number.isFinite(o.x) || Math.abs(o.x) > 50) return null;
    out.x = o.x;
  }
  if (o.z !== undefined) {
    if (typeof o.z !== 'number' || !Number.isFinite(o.z) || Math.abs(o.z) > 50) return null;
    out.z = o.z;
  }
  if (o.yaw !== undefined) {
    if (typeof o.yaw !== 'number' || !Number.isFinite(o.yaw) || Math.abs(o.yaw) > 100) return null;
    out.yaw = o.yaw;
  }
  if (o.power !== undefined) {
    if (typeof o.power !== 'number' || !Number.isFinite(o.power)) return null;
    out.power = Math.min(1, Math.max(0, o.power));
  }
  return out;
}

export class Room {
  private ctx: DurableObjectState;
  private env: Env;
  private placeId = '';
  private shard = 0;
  private roomKey = '';
  private placeGames: string[] = [];
  private table: Table | null = null;
  private pendingGame: string | null = null;
  private lastView: GameView | null = null;
  private socks = new Map<string, Sock>(); // player id -> socket state
  private bots = new Map<string, PlayerState>();
  private tickTimer: ReturnType<typeof setInterval> | undefined;
  private lastTick = 0;
  private lastGameJson = '';
  private lastGameAt = 0;
  private lastSaveAt = 0;
  private chatPending: { room: string; id: string; name: string; text: string; at: number }[] = [];
  private chatTimer: ReturnType<typeof setTimeout> | undefined;
  private lastPresenceAt = 0;
  private presenceTimer: ReturnType<typeof setTimeout> | undefined;

  constructor(ctx: DurableObjectState, env: Env) {
    this.ctx = ctx;
    this.env = env;
    // After hibernation/eviction the isolate is fresh: reload the snapshot,
    // list everyone as not playing, and tell clients via a fresh game view.
    ctx.blockConcurrencyWhile(async () => {
      try {
        const snap = await ctx.storage.get<Snap>('snap');
        if (!snap || !snap.place) return;
        this.placeId = snap.place;
        this.shard = snap.shard;
        this.roomKey = `${snap.place}/${snap.shard}`;
        const place = placeById(snap.place);
        this.placeGames = place ? [place.game] : [];
        const st = snap.table;
        if (st) {
          try {
            const def = gameById(st.defId);
            const eng = def ? engineFor(def.engine) : undefined;
            if (def && eng) {
              this.table = Table.restore(st, def, eng, Math.random);
              for (const id of [...this.table.humans()]) this.table.leave(id);
            }
          } catch { this.table = null; }
        }
        const live = this.table ? new Set(this.table.players()) : new Set<string>();
        this.bots = new Map((snap.bots ?? []).filter((b) => live.has(b.id)).map((b) => [b.id, b]));
        const known = new Map((snap.peers ?? []).map((q) => [q.id, q]));
        for (const ws of ctx.getWebSockets()) {
          try {
            const a = ws.deserializeAttachment() as Attach | null;
            if (!a || typeof a.id !== 'string') continue;
            const k = known.get(a.id);
            const ang = Math.random() * Math.PI * 2;
            this.socks.set(a.id, {
              ws, id: a.id, ip: 'local',
              name: typeof k?.name === 'string' ? k.name : 'traveller',
              look: k?.look ?? { ...DEFAULT_LOOK },
              x: a.x ?? k?.x ?? Math.cos(ang) * 4, z: a.z ?? k?.z ?? Math.sin(ang) * 4,
              yaw: 0, speed: 0, playing: false, hello: true,
              helloTimer: undefined, chatAt: [], emoteAt: [], stateAt: [], otherAt: [], actAt: [],
              violations: 0, reportsAt: [], lastAt: Date.now(),
            });
          } catch { /* one bad socket never breaks the restore */ }
        }
        await ctx.storage.put<Snap>('snap', this.snapshot());
        this.lastView = this.currentView();
        if (this.lastView) this.broadcast({ t: 'game', g: this.lastView }, null);
      } catch { /* a bad snapshot never breaks the room */ }
    });
  }

  private snapshot(): Snap {
    return {
      place: this.placeId, shard: this.shard,
      table: this.table ? this.table.snapshot() : null,
      bots: [...this.bots.values()],
      peers: [...this.socks.values()].map((s) => ({ id: s.id, name: s.name, look: s.look, x: s.x, z: s.z })),
    };
  }
  private save(): void {
    this.ctx.waitUntil(this.ctx.storage.put<Snap>('snap', this.snapshot()).then(() => undefined, () => undefined));
  }

  private byWs(ws: WebSocket): Sock | undefined {
    for (const s of this.socks.values()) if (s.ws === ws) return s;
    return undefined;
  }

  private defOf(id: string): GameDef | undefined {
    return gameById(id);
  }

  private allowed(id: string): boolean {
    return this.placeGames.includes(id) && this.defOf(id) !== undefined;
  }

  private defaultDef(): GameDef | undefined {
    for (const id of this.placeGames) {
      const d = this.defOf(id);
      if (d) return d;
    }
    return undefined;
  }

  private currentView(): GameView {
    if (this.table) return this.table.view();
    return this.idleView();
  }

  private idleView(): GameView {
    const def = this.defaultDef();
    const kind = def && (def.opts as Record<string, unknown>).kind === 'vish' ? 'vish'
      : def && (def.id === 'pittu' || def.id === 'pithu') ? 'pittu' : 'pakdam';
    return {
      game: def?.id ?? this.placeGames[0] ?? 'pakdam', engine: def?.engine ?? 'legacy',
      turn: null, data: {}, kind, phase: 'idle', left: 0, round: 0,
      players: [], it: [], frozen: [], out: [], team: {}, thrower: null, tries: 0,
      stones: [], ball: null, score: {}, sides: {}, winners: [],
    };
  }

  private startTable(def: GameDef): Table | null {
    const eng = engineFor(def.engine);
    if (!eng) return null;
    const t = new Table(def, eng, Math.random);
    this.table = t;
    this.lastGameJson = '';
    return t;
  }

  async fetch(req: Request): Promise<Response> {
    const url = new URL(req.url);
    const parts = url.pathname.split('/');
    const placeId = parts[2] ?? '';
    const shard = Number(parts[3]);
    const place = placeById(placeId);
    if (!place || !Number.isInteger(shard) || shard < 1 || shard > 20) {
      return new Response('no such room', { status: 404 });
    }
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('websocket only', { status: 400 });
    const origin = req.headers.get('Origin');
    if (origin && !this.originOk(origin, url)) return new Response('bad origin', { status: 403 });

    const ip = req.headers.get('CF-Connecting-IP') ?? 'local';
    if (this.socks.size >= ROOM_MAX) return this.refuse(4013, 'room full');
    let sameIp = 0;
    for (const s of this.socks.values()) if (s.ip === ip) sameIp += 1;
    if (sameIp >= 6) return this.refuse(1008, 'too many connections');

    this.placeId = placeId;
    this.shard = shard;
    this.roomKey = `${placeId}/${shard}`;
    this.placeGames = [place.game];
    // DEV-only QA override (?secs=40): the catalog clock scales down, never
    // up. Production ignores the parameter. Plain connections reset it so a
    // stale override cannot leak into the next round.
    setDevSecs(isDev(this.env) ? Number(url.searchParams.get('secs')) : null);

    const id = crypto.randomUUID();
    const pair = new WebSocketPair();
    const client = pair[0] as WebSocket;
    const server = pair[1] as WebSocket;
    const sock: Sock = {
      ws: server, id, ip, name: 'traveller', look: { ...DEFAULT_LOOK },
      x: 0, z: 0, yaw: 0, speed: 0, playing: false, hello: false,
      helloTimer: undefined, chatAt: [], emoteAt: [], stateAt: [], otherAt: [], actAt: [],
      violations: 0, reportsAt: [], lastAt: Date.now(),
    };
    this.socks.set(id, sock);
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ id, name: 'traveller', look: { ...DEFAULT_LOOK }, playing: false } satisfies Attach);
    sock.helloTimer = setTimeout(() => {
      if (!sock.hello) {
        try { server.close(1008, 'say hello first'); } catch { /* gone */ }
      }
    }, 10000);
    this.ensureAlarm();
    return new Response(null, { status: 101, webSocket: client });
  }

  private refuse(code: number, reason: string): Response {
    const pair = new WebSocketPair();
    const server = pair[1] as WebSocket;
    this.ctx.acceptWebSocket(server);
    try { server.close(code, reason); } catch { /* gone */ }
    return new Response(null, { status: 101, webSocket: pair[0] });
  }

  private originOk(origin: string, url: URL): boolean {
    try {
      const o = new URL(origin);
      if (o.host === url.host) return true;
      if (isDev(this.env) && (o.hostname === 'localhost' || o.hostname === '127.0.0.1')) return true;
      return false;
    } catch {
      return false;
    }
  }

  async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): Promise<void> {
    try {
      const sock = this.byWs(ws);
      if (!sock) return; // restored connection we no longer know: ignore, never crash
      if (typeof message !== 'string' || message.length > 1024) return; // > 1 KB ignored
      let msg: ClientMsg;
      try {
        msg = JSON.parse(message) as ClientMsg;
      } catch {
        this.bad(sock);
        return;
      }
      if (!msg || typeof msg !== 'object' || typeof (msg as { t?: unknown }).t !== 'string') {
        this.bad(sock);
        return;
      }
      const now = Date.now();
      if (msg.t === 'hello') {
        if (sock.hello) return;
        sock.name = cleanName((msg as { name?: unknown }).name);
        sock.look = cleanLook((msg as { look?: unknown }).look);
        const a = Math.random() * Math.PI * 2;
        const r = Math.sqrt(Math.random()) * (ARENA_R - 3);
        sock.x = Math.cos(a) * r;
        sock.z = Math.sin(a) * r;
        sock.lastAt = 0; // the first state is the client spawn point, so it may be anywhere on the disc
        sock.hello = true;
        if (sock.helloTimer) { clearTimeout(sock.helloTimer); sock.helloTimer = undefined; }
        try { ws.serializeAttachment({ id: sock.id, name: sock.name, look: sock.look, playing: false } satisfies Attach); } catch { /* best effort */ }
        this.save();
        const peers: PlayerState[] = [];
        for (const s of this.socks.values()) {
          if (s.hello && s.id !== sock.id) peers.push(this.stateOf(s));
        }
        for (const b of this.bots.values()) peers.push({ ...b });
        this.lastView = this.currentView();
        this.send(sock, { t: 'welcome', id: sock.id, peers, game: this.lastView });
        this.broadcast({ t: 'join', p: this.stateOf(sock) }, null);
        this.reportPresence();
        return;
      }
      if (!sock.hello) return; // hello must arrive first
      if (msg.t === 'state') {
        if (!pushLimit(sock.stateAt, now, 1000, 25)) return this.bad(sock);
        this.onState(sock, msg as { x?: unknown; z?: unknown; yaw?: unknown; speed?: unknown });
      } else if (msg.t === 'chat') {
        if (!pushLimit(sock.chatAt, now, 5000, 3)) return this.bad(sock);
        this.onChat(sock, (msg as { text?: unknown }).text);
      } else if (msg.t === 'emote') {
        if (!pushLimit(sock.emoteAt, now, 5000, 4)) return this.bad(sock);
        this.onEmote(sock, (msg as { e?: unknown }).e);
      } else if (msg.t === 'act') {
        if (!pushLimit(sock.actAt, now, 1000, 15)) return this.bad(sock);
        this.onAct(sock, (msg as { act?: unknown }).act);
      } else if (msg.t === 'play' || msg.t === 'report') {
        if (!pushLimit(sock.otherAt, now, 1000, 10)) return this.bad(sock);
        if (msg.t === 'play') this.onPlay(sock, (msg as { on?: unknown; game?: unknown }).on, (msg as { on?: unknown; game?: unknown }).game);
        else this.onReport(sock, (msg as { id?: unknown }).id);
      } else {
        this.bad(sock);
      }
    } catch {
      // A bad message must never take the room down.
    }
  }

  async webSocketClose(ws: WebSocket): Promise<void> {
    try {
      const sock = this.byWs(ws);
      if (!sock) return;
      if (sock.helloTimer) clearTimeout(sock.helloTimer);
      this.socks.delete(sock.id);
      if (sock.playing && this.table) {
        this.table.leave(sock.id);
        if (this.table.humans().length === 0) {
          this.table = null;
          this.pendingGame = null;
          this.clearBots();
        }
        this.lastView = this.currentView();
        this.broadcast({ t: 'game', g: this.lastView }, null);
        this.lastGameJson = JSON.stringify(this.lastView);
      }
      this.broadcast({ t: 'leave', id: sock.id }, null);
      this.flushChatNow();
      this.save();
      this.ensureTick();
      this.reportPresence();
      if (this.socks.size === 0) this.stopTick();
    } catch { /* never crash on teardown */ }
  }

  async webSocketError(ws: WebSocket): Promise<void> {
    await this.webSocketClose(ws);
  }

  async alarm(): Promise<void> {
    try {
      if (this.socks.size > 0) {
        this.lastPresenceAt = 0; // heartbeat bypasses the debounce
        this.reportPresence();
        await this.ctx.storage.setAlarm(Date.now() + 60000);
      }
    } catch { /* presence is best effort */ }
  }

  private bad(sock: Sock): void {
    sock.violations += 1;
    if (sock.violations > 25) {
      try { sock.ws.close(1008, 'slow down'); } catch { /* gone */ }
    }
  }

  private send(sock: Sock, msg: { t: string } & Record<string, unknown>): void {
    try {
      sock.ws.send(JSON.stringify(msg));
    } catch { /* gone */ }
  }

  private broadcast(msg: { t: string } & Record<string, unknown>, except: string | null): void {
    const text = JSON.stringify(msg);
    for (const s of this.socks.values()) {
      if (!s.hello || s.id === except) continue;
      try { s.ws.send(text); } catch { /* gone */ }
    }
  }

  private stateOf(s: Sock): PlayerState {
    return { id: s.id, name: s.name, look: s.look, x: s.x, z: s.z, yaw: s.yaw, speed: s.speed };
  }

  private placeBack(sock: Sock): void {
    this.send(sock, { t: 'place', x: sock.x, z: sock.z });
  }

  private onState(sock: Sock, m: { x?: unknown; z?: unknown; yaw?: unknown; speed?: unknown }): void {
    if (typeof m.x !== 'number' || typeof m.z !== 'number' || !Number.isFinite(m.x) || !Number.isFinite(m.z)) {
      return this.bad(sock);
    }
    if (typeof m.yaw !== 'number' || !Number.isFinite(m.yaw)) return this.bad(sock);
    let { x, z } = m;
    const r = Math.hypot(x, z);
    if (r > WORLD_R) { // world disc clamp
      x *= WORLD_R / r;
      z *= WORLD_R / r;
    }
    // Barricade mirror: while a round runs, players stay inside the arena
    // and everyone else stays outside. Hard caps (no previous-side test),
    // so an exact-boundary float cannot strand anyone on the wrong side.
    // The client converges with the same limits, so this only bites
    // genuinely diverging or tampered states.
    const g = this.lastView;
    if (this.table !== null && g !== null &&
      (g.phase === 'play' || g.phase === 'break' || g.phase === 'countdown')) {
      const d = Math.hypot(x, z);
      const pd = Math.hypot(sock.x, sock.z);
      if (sock.playing) {
        const max = ARENA_R - 0.5;
        if (d > max && d > 1e-6) { x *= max / d; z *= max / d; }
      } else {
        const min = ARENA_R + 0.5;
        // Deep inside (a leftover from before the round) walks out freely,
        // like the client; the fence zone always pushes back out.
        if (d < min && d > 1e-6 && pd >= min - 0.5) { x *= min / d; z *= min / d; }
      }
    }
    const frozen = this.lastView?.frozen.includes(sock.id) ?? false;
    if (frozen) {
      return this.placeBack(sock); // frozen players stay put; the server ignores movement
    }
    const holding = this.lastView?.ball?.holder === sock.id;
    const now = Date.now();
    const elapsed = Math.min(5, Math.max(0, (now - sock.lastAt) / 1000)); // long pauses grant no teleport
    const jump = Math.hypot(x - sock.x, z - sock.z);
    if (jump > (holding ? WALK : RUN) * 1.6 * elapsed + 1.5) {
      this.bad(sock);
      return this.placeBack(sock); // reject the jump, pin to last good
    }
    sock.x = x; sock.z = z; sock.yaw = m.yaw;
    sock.speed = typeof m.speed === 'number' && Number.isFinite(m.speed) ? Math.min(12, Math.max(0, m.speed)) : 0;
    sock.lastAt = now;
    // survives hibernation, when everything else in memory is lost
    try { sock.ws.serializeAttachment({ id: sock.id, name: sock.name, look: sock.look, playing: sock.playing, x, z } satisfies Attach); } catch { /* best effort */ }
    const text = JSON.stringify({ t: 'state', id: sock.id, x: sock.x, z: sock.z, yaw: sock.yaw, speed: sock.speed });
    for (const s of this.socks.values()) {
      if (!s.hello || s.id === sock.id) continue;
      try { s.ws.send(text); } catch { /* gone */ }
    }
  }

  private onChat(sock: Sock, text: unknown): void {
    if (typeof text !== 'string') return this.bad(sock);
    const t = clean(text);
    if (t.length === 0 || t.length > CHAT_LEN) return;
    const msg = { t: 'chat', id: sock.id, text: t };
    const wire = JSON.stringify(msg);
    for (const s of this.socks.values()) {
      if (!s.hello) continue;
      if (Math.hypot(s.x - sock.x, s.z - sock.z) > CHAT_RADIUS) continue; // only ears nearby
      try { s.ws.send(wire); } catch { /* gone */ }
    }
    this.chatPending.push({ room: this.roomKey, id: sock.id, name: sock.name, text: t, at: Date.now() });
    this.pumpChat();
  }

  private onEmote(sock: Sock, e: unknown): void {
    if (typeof e !== 'string' || !EMOTES.includes(e as Emote)) return this.bad(sock);
    this.broadcast({ t: 'emote', id: sock.id, e }, null);
  }

  private onAct(sock: Sock, act: unknown): void {
    const a = cleanAct(act);
    if (!a) return this.bad(sock);
    if (!sock.playing || !this.table) return; // only players in the round
    this.table.act(sock.id, a);
  }

  private onPlay(sock: Sock, on: unknown, game: unknown): void {
    const want = on === true;
    const gameId = typeof game === 'string' ? game : undefined;
    if (want) {
      if (this.table) {
        const phase = this.table.view().phase;
        if (phase === 'over' && gameId && this.allowed(gameId)) {
          this.pendingGame = gameId; // "Next game": last request wins
        } else if (phase === 'over' && gameId && !this.allowed(gameId)) {
          return this.bad(sock);
        }
        if (!sock.playing) {
          sock.playing = true;
          this.table.join(sock.id, true);
        }
      } else {
        // Idle: this person's pick starts the game, if the place lists it.
        const pick = gameId ?? this.placeGames[0];
        if (pick === undefined || !this.allowed(pick)) {
          if (gameId !== undefined) return this.bad(sock);
          return; // no games here at all: stay idle
        }
        const def = this.defOf(pick);
        const table = def ? this.startTable(def) : null;
        if (!table) return;
        sock.playing = true;
        table.join(sock.id, true);
        this.lastView = this.currentView();
        this.broadcast({ t: 'game', g: this.lastView }, null);
        this.lastGameJson = JSON.stringify(this.lastView);
      }
      try { sock.ws.serializeAttachment({ id: sock.id, name: sock.name, look: sock.look, playing: sock.playing, x: sock.x, z: sock.z } satisfies Attach); } catch { /* best effort */ }
      this.save();
      this.ensureTick();
      this.reportPresence();
      return;
    }
    if (!sock.playing) return;
    sock.playing = false;
    if (this.table) {
      this.table.leave(sock.id);
      if (this.table.humans().length === 0) {
        this.table = null;
        this.pendingGame = null;
        this.clearBots();
      }
      this.lastView = this.currentView();
      this.broadcast({ t: 'game', g: this.lastView }, null);
      this.lastGameJson = JSON.stringify(this.lastView);
    }
    try { sock.ws.serializeAttachment({ id: sock.id, name: sock.name, look: sock.look, playing: false, x: sock.x, z: sock.z } satisfies Attach); } catch { /* best effort */ }
    this.save();
    this.ensureTick();
    this.reportPresence();
  }

  private onReport(sock: Sock, id: unknown): void {
    if (typeof id !== 'string' || id === '' || id.length > 64) return this.bad(sock);
    if (!pushLimit(sock.reportsAt, Date.now(), 60000, 5)) return;
    const stmt = this.env.DB.prepare('UPDATE chat SET reported = 1 WHERE room = ?1 AND ephemeral_id = ?2 AND at > ?3')
      .bind(this.roomKey, id, Date.now() - 10 * 60 * 1000);
    this.ctx.waitUntil(stmt.run().then(() => undefined, () => undefined));
  }

  // ---- game tick: 10 Hz only while humans play, so the DO hibernates else ----
  private anyPlaying(): boolean {
    for (const s of this.socks.values()) if (s.hello && s.playing) return true;
    return false;
  }

  private ensureTick(): void {
    if (this.tickTimer !== undefined) {
      if (!this.anyPlaying()) this.stopTick();
      return;
    }
    if (!this.anyPlaying()) return;
    this.lastTick = Date.now();
    this.tickTimer = setInterval(() => { this.tick(); }, 100);
  }

  private stopTick(): void {
    if (this.tickTimer !== undefined) {
      clearInterval(this.tickTimer);
      this.tickTimer = undefined;
    }
  }

  // Playful traveller nicknames and looks, drawn without repeats in the room.
  // Bots never chat and never count as people; the wire flag only feeds counts.
  private takeBotIdentity(id: string): { name: string; look: Look } {
    const usedNames = new Set<string>();
    const usedLooks = new Set<string>();
    for (const b of this.bots.values()) {
      usedNames.add(b.name);
      usedLooks.add(`${b.look.base}|${b.look.coat}|${b.look.hat}|${b.look.skin}`);
    }
    return botIdentity(id, usedNames, usedLooks);
  }

  private tick(): void {
    try {
      if (!this.anyPlaying() || !this.table) { this.stopTick(); return; }
      const table = this.table;
      // A requested game takes effect after the over phase (last request wins).
      if (table.view().phase === 'over' && this.pendingGame && table.view().left <= 0.3) {
        const def = this.defOf(this.pendingGame);
        const eng = def ? engineFor(def.engine) : undefined;
        this.pendingGame = null;
        if (def && eng) table.swapDef(def, eng);
      }
      const now = Date.now();
      const dt = Math.min(0.25, Math.max(0.01, (now - this.lastTick) / 1000));
      this.lastTick = now;
      for (const s of this.socks.values()) {
        if (s.hello) table.setPos(s.id, s.x, s.z, s.yaw, s.speed);
      }
      const r = table.step(dt);
      const g = table.view();
      this.lastView = g;
      // Bots the table added or dropped: mirror with join/leave.
      for (const id of g.players) {
        if (this.byId(id) || this.bots.has(id)) continue;
        const ident = this.takeBotIdentity(id);
        const at = table.posOf(id);
        const b: PlayerState = {
          id, name: ident.name, look: ident.look,
          x: at?.x ?? 0, z: at?.z ?? 0, yaw: at?.yaw ?? 0, speed: 0, bot: true,
        };
        this.bots.set(id, b);
        this.broadcast({ t: 'join', p: { ...b } }, null);
      }
      for (const id of [...this.bots.keys()]) {
        if (!g.players.includes(id)) {
          this.bots.delete(id);
          this.broadcast({ t: 'leave', id }, null);
        }
      }
      for (const em of r.emotes) {
        if (this.bots.has(em.id) && (EMOTES as string[]).includes(em.e)) {
          this.broadcast({ t: 'emote', id: em.id, e: em.e }, null);
        }
      }
      // Forced positions (line-ups, edge returns) go to their owners.
      for (const m of r.moves) {
        const s = this.byId(m.id);
        if (s) {
          s.x = m.x; s.z = m.z; s.lastAt = now;
          this.send(s, { t: 'place', x: m.x, z: m.z });
        }
      }
      for (const b of table.botStates()) {
        const room = this.bots.get(b.id);
        if (room) { room.x = b.x; room.z = b.z; room.yaw = b.yaw; room.speed = b.speed; }
      }
      for (const ev of r.events) this.broadcast({ t: 'ev', ev }, null);
      // Bots at 10 Hz; the game view at most 5 Hz and only when changed.
      const states = [...this.bots.values()].map((b) =>
        JSON.stringify({ t: 'state', id: b.id, x: b.x, z: b.z, yaw: b.yaw, speed: b.speed }));
      for (const s of this.socks.values()) {
        if (!s.hello) continue;
        for (const text of states) {
          try { s.ws.send(text); } catch { /* gone */ }
        }
      }
      const json = JSON.stringify(g);
      if (json !== this.lastGameJson && now - this.lastGameAt >= 200) {
        this.lastGameJson = json;
        this.lastGameAt = now;
        this.broadcast({ t: 'game', g }, null);
      }
      if (now - this.lastSaveAt >= 5000) { this.lastSaveAt = now; this.save(); }
    } catch {
      // The tick must never kill the room; the next one retries.
    }
  }

  private byId(id: string): Sock | undefined {
    return this.socks.get(id);
  }

  // When the last human leaves, the table goes and every computer player
  // with it: no frozen ghosts for the next arrivals.
  private clearBots(): void {
    if (this.bots.size === 0) return;
    for (const id of [...this.bots.keys()]) {
      this.bots.delete(id);
      this.broadcast({ t: 'leave', id }, null);
    }
  }

  // ---- chat persistence: batched, waitUntil, never on the hot path ----
  private pumpChat(): void {
    if (this.chatTimer !== undefined || this.chatPending.length === 0) return;
    this.chatTimer = setTimeout(() => {
      this.chatTimer = undefined;
      const batch = this.chatPending.splice(0, 50);
      if (batch.length === 0) return;
      const stmts = batch.map((m) =>
        this.env.DB.prepare('INSERT INTO chat (room, ephemeral_id, name, text, at, reported) VALUES (?1, ?2, ?3, ?4, ?5, 0)').bind(
          m.room, m.id, m.name, m.text, m.at,
        ));
      this.ctx.waitUntil(this.env.DB.batch(stmts).then(() => undefined, () => undefined));
      if (this.chatPending.length > 0) this.pumpChat();
    }, 2000);
  }

  private flushChatNow(): void {
    const batch = this.chatPending.splice(0, 50);
    if (batch.length === 0) return;
    const stmts = batch.map((m) =>
      this.env.DB.prepare('INSERT INTO chat (room, ephemeral_id, name, text, at, reported) VALUES (?1, ?2, ?3, ?4, ?5, 0)').bind(
        m.room, m.id, m.name, m.text, m.at,
      ));
    this.ctx.waitUntil(this.env.DB.batch(stmts).then(() => undefined, () => undefined));
  }

  // ---- presence: debounced on change, plus a 60 s alarm while connected ----
  private ensureAlarm(): void {
    this.ctx.waitUntil(
      this.ctx.storage.getAlarm().then((alarm) =>
        alarm === null ? this.ctx.storage.setAlarm(Date.now() + 60000) : undefined,
      ).then(() => undefined, () => undefined),
    );
  }

  private reportPresence(): void {
    const now = Date.now();
    if (now - this.lastPresenceAt < 2000) {
      if (this.presenceTimer === undefined) {
        const wait = 2000 - (now - this.lastPresenceAt);
        this.presenceTimer = setTimeout(() => {
          this.presenceTimer = undefined;
          this.reportPresence();
        }, wait);
      }
      return;
    }
    this.lastPresenceAt = now;
    let playing = 0, hello = 0;
    for (const s of this.socks.values()) {
      if (!s.hello) continue;
      hello += 1;
      if (s.playing) playing += 1;
    }
    const body = JSON.stringify({
      key: this.roomKey, place: this.placeId, shard: this.shard,
      playing, exploring: hello - playing,
    });
    this.ctx.waitUntil(
      this.env.PRESENCE.get(this.env.PRESENCE.idFromName('world'))
        .fetch('http://presence/report', { method: 'POST', headers: { 'content-type': 'application/json' }, body })
        .then(() => undefined, () => undefined),
    );
  }
}
