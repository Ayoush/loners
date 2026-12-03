// Client art loader: one chunk per engine, loaded when a game starts.
import type { MakeArt } from './types.ts';

const ARTS = import.meta.glob<{ make?: MakeArt }>(['./*.ts', '!./types.ts', '!./registry.ts']);

/** null when the engine has no art of its own (legacy games draw through gameview). */
export async function loadArt(engine: string): Promise<MakeArt | null> {
  try {
    return (await ARTS[`./${engine}.ts`]?.())?.make ?? null;
  } catch (e) {
    console.error('game art failed to load', engine, e);
    return null;
  }
}
