// Loners worker: room WebSockets, auth/stamp/presence HTTP, daily D1 cleanup.
import { placeById } from '../src/shared/world.ts';
import type { Env } from './env.ts';
import { isDev } from './env.ts';
import {
  cleanupDb, handleAccount, handleDeleteMe, handleLeaderboard, handleLogout, handleMe, handleOtp,
  handleStamp, handleVerify, json, sameOriginJson,
} from './auth.ts';
import { Room } from './room.ts';
import { Presence } from './presence.ts';
import { handleSky } from './sky.ts';

export { Room, Presence };

function roomStub(env: Env, placeId: string, shard: number): DurableObjectStub {
  return env.ROOM.get(env.ROOM.idFromName(`${placeId}/${shard}`));
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    const path = url.pathname;
    try {
      if (path.startsWith('/room/')) {
        const parts = path.split('/');
        const placeId = parts[2] ?? '';
        const shard = Number(parts[3]);
        if (!placeById(placeId) || !Number.isInteger(shard) || shard < 1 || shard > 20) {
          return new Response('no such room', { status: 404 });
        }
        if (req.headers.get('Upgrade') !== 'websocket') return new Response('websocket only', { status: 400 });
        const origin = req.headers.get('Origin');
        if (origin) {
          try {
            const o = new URL(origin);
            const local = o.hostname === 'localhost' || o.hostname === '127.0.0.1';
            if (o.host !== url.host && !(isDev(env) && local)) return new Response('bad origin', { status: 403 });
          } catch {
            return new Response('bad origin', { status: 403 });
          }
        }
        // The room reads the caller's IP from this header and never stores it.
        const headers = new Headers(req.headers);
        if (!headers.get('CF-Connecting-IP')) headers.set('CF-Connecting-IP', 'local');
        return roomStub(env, placeId, shard).fetch(new Request(req, { headers }));
      }
      if (path === '/api/online' && req.method === 'GET') {
        const res = await env.PRESENCE.get(env.PRESENCE.idFromName('world')).fetch(
          new Request('http://presence/online'),
        );
        const body = await res.text();
        return new Response(body, {
          status: res.status,
          headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
        });
      }
      if ((req.method === 'POST' || req.method === 'DELETE') && path.startsWith('/api/')) {
        if (!sameOriginJson(req)) return json({ error: 'bad origin or content type' }, 403);
      }
      if (path === '/api/otp' && req.method === 'POST') return handleOtp(env, req);
      if (path === '/api/verify' && req.method === 'POST') return handleVerify(env, req);
      if (path === '/api/sky' && req.method === 'GET') return handleSky(env, req);
      if (path === '/api/me' && req.method === 'GET') return handleMe(env, req);
      if (path === '/api/stamp' && req.method === 'POST') return handleStamp(env, req);
      if (path === '/api/account' && req.method === 'POST') return handleAccount(env, req);
      if (path === '/api/leaderboard' && req.method === 'GET') return handleLeaderboard(env, req);
      if (path === '/api/logout' && req.method === 'POST') return handleLogout(env, req);
      if (path === '/api/me' && req.method === 'DELETE') return handleDeleteMe(env, req);
      if (path.startsWith('/api/')) return json({ error: 'not found' }, 404);
      return env.ASSETS.fetch(req);
    } catch (e) {
      console.error('worker error', e instanceof Error ? e.message : e);
      return json({ error: 'something went wrong' }, 500);
    }
  },

  async scheduled(_event: ScheduledEvent, env: Env): Promise<void> {
    await cleanupDb(env.DB, Date.now());
  },
};
