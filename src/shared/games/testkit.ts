// Runs one round of an engine without the room. Used by the engine tests.
import { ARENA_R, type Act, type GameEvent } from '../protocol.ts';
import { mulberry32 } from '../../noise.ts';
import type { Ctx, Engine, GameDef, Pos } from './types.ts';

export interface Sim<S> { s: S; ctx: Ctx; pos: Map<string, Pos>; events: GameEvent[]; winners: string[] | null; tick(n?: number): void; act(id: string, a: Act): void }
/** ids starting with 'b' are computer players. Positions move by steer() only, with a speed cap, inside the arena. */
export function sim<S>(engine: Engine<S>, def: GameDef, ids: string[], seed = 1): Sim<S> {
  const pos = new Map<string, Pos>(ids.map((id, i) => [id, { x: Math.cos(i) * 6, z: Math.sin(i) * 6, yaw: 0, speed: 0 }]));
  const events: GameEvent[] = [];
  const ctx: Ctx = {
    def, ids: [...ids], humans: new Set(ids.filter((i) => !i.startsWith('b'))), pos, rng: mulberry32(seed), dt: 0.1, t: 0,
    emit: (e) => { events.push(e); },
    move: (id, x, z) => { const p = pos.get(id); if (p) { p.x = x; p.z = z; } },
    steer: (id, x, z, speed) => {
      const p = pos.get(id);
      if (!p || !engine.canMove(o.s, id)) return;
      const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz), step = Math.min(d, Math.min(speed, engine.maxSpeed(o.s, id)) * ctx.dt);
      if (d > 1e-6) { p.x += (dx / d) * step; p.z += (dz / d) * step; p.yaw = Math.atan2(dx, dz); }
      const r = Math.hypot(p.x, p.z);
      if (r > ARENA_R) { p.x *= ARENA_R / r; p.z *= ARENA_R / r; }
    },
  };
  const o: Sim<S> = {
    s: undefined as S, ctx, pos, events, winners: null,
    tick(n = 1) {
      for (let i = 0; i < n && !o.winners; i++) {
        ctx.t += ctx.dt;
        engine.bots(o.s, ctx.ids.filter((x) => x.startsWith('b')), ctx);
        o.winners = engine.step(o.s, ctx);
        JSON.parse(JSON.stringify(engine.view(o.s, def)));
      }
    },
    act(id, a) { engine.act(o.s, id, a, ctx); },
  };
  o.s = engine.start(ctx);
  return o;
}
