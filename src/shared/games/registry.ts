// Every engine in PLAN2, plus the legacy chase games. Static imports so a
// missing engine fails loudly here instead of somewhere surprising.
import type { Engine } from './types.ts';
import { legacyEngine } from './legacy.ts';
import { engine as race } from './race.ts';
import { engine as statues } from './statues.ts';
import { engine as hawk } from './hawk.ts';
import { engine as toss } from './toss.ts';
import { engine as cross } from './cross.ts';
import { engine as flag } from './flag.ts';
import { engine as mancala } from './mancala.ts';
import { engine as hop } from './hop.ts';
import { engine as groups } from './groups.ts';
import { engine as tenten } from './tenten.ts';
import { engine as dodge } from './dodge.ts';
import { engine as blind } from './blind.ts';
import { engine as hunt } from './hunt.ts';
import { engine as jail } from './jail.ts';
import { engine as hockey } from './hockey.ts';
import { engine as stack } from './stack.ts';
import { engine as beachflags } from './beachflags.ts';

const ALL: Array<Engine<unknown>> = [
  legacyEngine as Engine<unknown>,
  race as Engine<unknown>,
  statues as Engine<unknown>,
  hawk as Engine<unknown>,
  toss as Engine<unknown>,
  cross as Engine<unknown>,
  flag as Engine<unknown>,
  mancala as Engine<unknown>,
  hop as Engine<unknown>,
  groups as Engine<unknown>,
  tenten as Engine<unknown>,
  dodge as Engine<unknown>,
  blind as Engine<unknown>,
  hunt as Engine<unknown>,
  jail as Engine<unknown>,
  hockey as Engine<unknown>,
  stack as Engine<unknown>,
  beachflags as Engine<unknown>,
];

export const ENGINES: Record<string, Engine<unknown>> = {};
for (const e of ALL) ENGINES[e.id] = e;

export function engineFor(id: string): Engine<unknown> | undefined {
  return ENGINES[id];
}
