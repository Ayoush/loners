// THEMED: the Round-3 habitats. (paharpur reuses the padma habitat
// via the orchestrator in index.ts.) Plain imports: no lazy loading.
import type { Scenery } from '../../../contract.ts';
import type * as THREE from 'three';
import { makeThemed } from '../kit/theme.ts';
import type { Theme, ThemeHour } from '../kit/theme.ts';
import type { HorizonKind } from '../kit/backdrop.ts';
import { fatehpur } from './fatehpur.ts';
import { thanjavur } from './thanjavur.ts';
import { beijing } from './beijing.ts';
import { dunhuang } from './dunhuang.ts';
import { hangzhou } from './hangzhou.ts';
import { newyork } from './newyork.ts';
import { ohio } from './ohio.ts';
import { keys } from './keys.ts';
import { iguacu } from './iguacu.ts';
import { salvador } from './salvador.ts';
import { manaus } from './manaus.ts';
import { moscow } from './moscow.ts';
import { baikal } from './baikal.ts';
import { luxor } from './luxor.ts';
import { abusimbel } from './abusimbel.ts';
import { dubai } from './dubai.ts';
import { abudhabi } from './abudhabi.ts';
import { liwa } from './liwa.ts';
import { london } from './london.ts';
import { uluru } from './uluru.ts';
import { whitsundays } from './whitsundays.ts';
import { masada } from './masada.ts';
import { telaviv } from './telaviv.ts';
import { galilee } from './galilee.ts';
import { giza } from './giza.ts';
import { stonehenge } from './stonehenge.ts';
import { lakedistrict } from './lakedistrict.ts';
import { paris } from './paris.ts';
import { provence } from './provence.ts';
import { montsaintmichel } from './montsaintmichel.ts';
import { sydney } from './sydney.ts';

const THEMES = [
  fatehpur, thanjavur, beijing, dunhuang, hangzhou, newyork, ohio, keys,
  iguacu, salvador, manaus, moscow, baikal,
  luxor, abusimbel, dubai, abudhabi, liwa, london,
  uluru, whitsundays, masada, telaviv, galilee, giza,
  stonehenge, lakedistrict, paris, provence, montsaintmichel, sydney, ];

// Round-3 review: 'plain' backdrops read as orange/white rings, and skies
// came from per-theme hexes instead of the theme hour. Resolve both here so
// the themed files stay untouched: every place gets a real horizon and a
// sunny hour (sky colours come from the hour, not the old default).
const HORIZON: Record<string, { horizon: HorizonKind; hour: ThemeHour }> = {
  fatehpur: { horizon: 'hills', hour: 'golden' },
  thanjavur: { horizon: 'hills', hour: 'noon' },
  beijing: { horizon: 'hills', hour: 'morning' },
  dunhuang: { horizon: 'dunes', hour: 'golden' },
  hangzhou: { horizon: 'hills', hour: 'morning' },
  newyork: { horizon: 'city', hour: 'noon' },
  ohio: { horizon: 'hills', hour: 'noon' },
  keys: { horizon: 'sea', hour: 'noon' },
  iguacu: { horizon: 'hills', hour: 'noon' },
  salvador: { horizon: 'sea', hour: 'golden' },
  manaus: { horizon: 'forest', hour: 'morning' },
  moscow: { horizon: 'forest', hour: 'morning' },
  baikal: { horizon: 'mountains', hour: 'morning' },
  luxor: { horizon: 'mesa', hour: 'golden' },
  abusimbel: { horizon: 'mesa', hour: 'noon' },
  dubai: { horizon: 'city', hour: 'noon' },
  abudhabi: { horizon: 'sea', hour: 'morning' },
  liwa: { horizon: 'dunes', hour: 'dusk' },
  london: { horizon: 'city', hour: 'morning' },
  uluru: { horizon: 'dunes', hour: 'golden' },
  whitsundays: { horizon: 'sea', hour: 'noon' },
  masada: { horizon: 'mesa', hour: 'golden' },
  telaviv: { horizon: 'city', hour: 'noon' },
  galilee: { horizon: 'hills', hour: 'morning' },
  giza: { horizon: 'dunes', hour: 'golden' },
};

function resolve(t: Theme): Theme {
  const fix = HORIZON[t.id];
  if (!fix) return t;
  return {
    ...t,
    hour: t.hour ?? fix.hour,
    horizon: t.horizon ?? fix.horizon,
    backdrop: { ...t.backdrop, kind: t.horizon ?? fix.horizon },
  };
}

export const THEMED: Record<string, (scene: THREE.Scene, renderer: THREE.WebGLRenderer) => Scenery> = {};
for (const t of THEMES) {
  const r = resolve(t);
  THEMED[t.id] = (scene, renderer): Scenery => makeThemed(scene, renderer, r);
}
