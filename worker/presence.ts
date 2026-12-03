// Presence: one instance ('world') tracks a crowd per room. Entries older than
// 150 s are dropped on read, so a crashed room leaves no ghosts forever.
import { placeById } from '../src/shared/world.ts';
import type { Crowd, Online } from '../src/shared/protocol.ts';
import type { Env } from './env.ts';

interface Entry { place: string; shard: number; playing: number; exploring: number; game: string | null; at: number }

const STALE_MS = 150000;
const CACHE_MS = 3000;

export class Presence {
  private state: DurableObjectState;
  private entries = new Map<string, Entry>();
  private cache: { at: number; body: string } | null = null;

  constructor(state: DurableObjectState, _env: Env) {
    this.state = state;
  }

  async fetch(req: Request): Promise<Response> {
    const url = new URL(req.url);
    if (req.method === 'POST' && url.pathname === '/report') {
      let body: unknown;
      try {
        body = await req.json();
      } catch {
        return new Response('bad report', { status: 400 });
      }
      const b = body as Record<string, unknown>;
      if (
        typeof b.key !== 'string' || b.key.length > 64 ||
        typeof b.place !== 'string' || !placeById(b.place) ||
        typeof b.shard !== 'number' || !Number.isInteger(b.shard) ||
        typeof b.playing !== 'number' || typeof b.exploring !== 'number' ||
        !(b.playing >= 0) || !(b.exploring >= 0)
      ) {
        return new Response('bad report', { status: 400 });
      }
      // Rooms that know their game send it; older rooms omit it and PLACES fills it in on read.
      const game = typeof b.game === 'string' && /^[a-z0-9_-]{1,40}$/.test(b.game) ? b.game : null;
      this.entries.set(b.key, {
        place: b.place,
        shard: b.shard,
        playing: Math.floor(b.playing),
        exploring: Math.floor(b.exploring),
        game,
        at: Date.now(),
      });
      this.cache = null;
      await this.state.storage.setAlarm(Date.now() + 60000);
      return new Response('ok');
    }
    if (req.method === 'GET' && (url.pathname === '/online' || url.pathname === '/')) {
      const now = Date.now();
      if (this.cache && now - this.cache.at < CACHE_MS) {
        return new Response(this.cache.body, {
          headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
        });
      }
      const places: Record<string, Crowd> = {};
      const best: Record<string, { playing: number; game: string | null }> = {};
      let total = 0;
      for (const [key, e] of this.entries) {
        if (now - e.at > STALE_MS) {
          this.entries.delete(key);
          continue;
        }
        total += e.playing + e.exploring;
        const c = places[e.place] ?? { playing: 0, exploring: 0, game: null };
        c.playing += e.playing;
        c.exploring += e.exploring;
        places[e.place] = c;
        // The busiest shard names the current game; one place plays one game.
        const b = best[e.place];
        if (e.game && (!b || e.playing > b.playing)) best[e.place] = { playing: e.playing, game: e.game };
      }
      for (const [id, c] of Object.entries(places)) {
        c.game = best[id]?.game ?? placeById(id)?.game ?? null;
      }
      const online: Online = { total, places };
      const body = JSON.stringify(online);
      this.cache = { at: now, body };
      return new Response(body, {
        headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
      });
    }
    return new Response('not found', { status: 404 });
  }

  async alarm(): Promise<void> {
    const now = Date.now();
    for (const [key, e] of this.entries) {
      if (now - e.at > STALE_MS) this.entries.delete(key);
    }
    if (this.entries.size > 0) await this.state.storage.setAlarm(now + 60000);
  }
}
