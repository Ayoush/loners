// Live sky for one place, from Open-Meteo. One cached fetch per place per
// 30 minutes, shared by every player through the Cloudflare cache.
import { placeById } from '../src/shared/world.ts';
import type { Env } from './env.ts';

export interface SkyReport {
  code: number; temp: number; wind: number; cloud: number; isDay: boolean; at: number;
}

export async function handleSky(env: Env, req: Request): Promise<Response> {
  void env;
  const id = new URL(req.url).searchParams.get('place') ?? '';
  const p = placeById(id);
  if (!p) return Response.json({ error: 'unknown place' }, { status: 404 });
  const key = new Request(new URL(req.url).toString(), { method: 'GET' });
  const cache = caches.default;
  const hit = await cache.match(key);
  if (hit) return hit;
  try {
    const om = await fetch(
      `https://api.open-meteo.com/v1/forecast?latitude=${p.lat}&longitude=${p.lon}`
      + `&current=temperature_2m,weather_code,cloud_cover,wind_speed_10m,is_day`,
    );
    if (!om.ok) throw new Error(`open-meteo ${om.status}`);
    const j = (await om.json()) as {
      current: {
        temperature_2m: number; weather_code: number; cloud_cover: number;
        wind_speed_10m: number; is_day: number; time: string;
      };
    };
    const c = j.current;
    const body: SkyReport = {
      code: c.weather_code, temp: c.temperature_2m, wind: c.wind_speed_10m,
      cloud: c.cloud_cover, isDay: c.is_day === 1, at: Date.parse(c.time),
    };
    const res = new Response(JSON.stringify(body), {
      headers: { 'content-type': 'application/json', 'cache-control': 'public, max-age=1800' },
    });
    await cache.put(key, res.clone());
    return res;
  } catch {
    // Failure means a clear scene, never an error page.
    return new Response('null', {
      headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
    });
  }
}
