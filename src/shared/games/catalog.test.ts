// Content contract: world, catalog and landmarks stay in sync and print-safe.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CATALOG, gameById } from './catalog.ts';
import { COUNTRIES, PLACES, narrationFor, placeById } from '../world.ts';
import { LANDMARKS } from '../../landmark-types.ts';

// Every engine id in the engine registry. Beach Flags and Senet landed as
// the beachflags engine and the senet race track; petanque is a toss mode.
const ENGINES = ['legacy', 'race', 'statues', 'toss', 'hawk', 'cross', 'flag', 'hop', 'mancala', 'stack', 'groups', 'tenten', 'dodge', 'blind', 'hunt', 'jail', 'hockey', 'beachflags'];
const PENDING_ENGINES: string[] = [];

function texts(): string[] {
  const out: string[] = [];
  for (const c of COUNTRIES) out.push(c.name, c.greeting, c.greetingLatin);
  for (const p of PLACES) {
    const g = gameById(p.game);
    out.push(p.name, p.region, g?.name ?? '', g?.blurb ?? '', ...(g?.how ?? []));
    for (const s of p.stories) out.push(s.title, s.fact, s.lens);
    for (const n of p.narration) out.push(n.title, n.text, n.source ?? '');
  }
  for (const g of CATALOG) out.push(g.name, g.localName ?? '', g.blurb, ...g.how);
  return out;
}

test('11 countries with unique isos and a fly-to distance', () => {
  assert.equal(COUNTRIES.length, 11);
  assert.equal(new Set(COUNTRIES.map((c) => c.iso)).size, 11);
  assert.deepEqual(new Set(COUNTRIES.map((c) => c.iso)), new Set(['IN', 'CN', 'US', 'BR', 'GB', 'FR', 'AU', 'IL', 'EG', 'AE', 'RU']));
  assert.equal(COUNTRIES.find((c) => c.iso === 'GB')?.name, 'England');
  for (const c of COUNTRIES) {
    assert.ok(c.greeting.length > 0 && c.greetingLatin.length > 0, `${c.iso} needs a greeting`);
    assert.ok(c.viewDist > 0, `${c.iso} needs a viewDist`);
  }
});

test('38 places with unique ids, each in an open country', () => {
  assert.equal(PLACES.length, 38);
  assert.equal(new Set(PLACES.map((p) => p.id)).size, 38);
  const isos = new Set(COUNTRIES.map((c) => c.iso));
  for (const p of PLACES) assert.ok(isos.has(p.iso), `${p.id} iso ${p.iso} is open`);
  for (const gone of ['java', 'lahore', 'zuma', 'padma', 'simien', 'minang', 'toraja', 'bali', 'swat', 'sindh', 'ziarat', 'osogbo', 'calabar', 'kano', 'srimangal', 'sundarban', 'harar', 'konso']) {
    assert.equal(placeById(gone), undefined, `${gone} removed`);
  }
});

test('placeById stays exported, finds every place, and old rooms fail gracefully', () => {
  for (const p of PLACES) assert.equal(placeById(p.id), p);
  assert.equal(placeById('nope'), undefined);
  assert.equal(placeById('padma'), undefined); // old deep links and rooms fail gracefully
});

test('every place has one game and its engine exists or is pending', () => {
  assert.ok(CATALOG.length > 0);
  assert.equal(new Set(CATALOG.map((g) => g.id)).size, CATALOG.length, 'catalog ids unique');
  for (const p of PLACES) {
    const g = gameById(p.game);
    assert.ok(g, `${p.id} game ${p.game} exists`);
    assert.ok(ENGINES.includes(g!.engine) || PENDING_ENGINES.includes(g!.engine), `${p.id} engine ${g!.engine} known or pending`);
    assert.equal(g!.how.length, 3, `${p.game} how`);
    for (const h of g!.how) assert.ok(h.length <= 140, `${p.game}: ${h}`);
  }
});

test('TEMP games field still mirrors the single game', () => {
  for (const p of PLACES) assert.deepEqual(p.games, [p.game]);
});

test('every catalog game is used by a place, and every catalog engine is known or pending', () => {
  const used = new Set(PLACES.map((p) => p.game));
  for (const g of CATALOG) {
    assert.ok(ENGINES.includes(g.engine) || PENDING_ENGINES.includes(g.engine), `${g.id} engine ${g.engine} known or pending`);
    assert.ok(used.has(g.id), `${g.id} unused`);
  }
});

test('narrationFor tells each place, kept stories map to narration', () => {
  for (const p of PLACES) {
    const n = narrationFor(p.id);
    assert.ok(n.length >= 1, `${p.id} has narration`);
    assert.deepEqual(n, p.narration);
    for (const e of n) {
      assert.ok(['welcome', 'history', 'beauty', 'invention', 'today', 'people', 'game'].includes(e.kind), `${p.id} kind ${e.kind}`);
      assert.ok(e.id.length > 0 && e.title.length > 0 && e.text.length > 0, `${p.id} narration complete`);
    }
    assert.ok(p.stories.length >= 1, `${p.id} keeps stories for the passport UI`);
  }
  assert.deepEqual(narrationFor('nope'), []);
});

test('kept places keep their old games, new places use PLACES4 ideas', () => {
  const keep: Record<string, string> = {
    thar: 'pakdam', punjab: 'pittu', meghalaya: 'vish', fatehpur: 'ludo', thanjavur: 'snakes',
    guilin: 'mutouren', beijing: 'laoying', dunhuang: 'touhu', hangzhou: 'feixingqi',
    redrock: 'redlight', newyork: 'flag', ohio: 'cornhole', keys: 'sharks',
    rio: 'batatinha', iguacu: 'queimada', salvador: 'amarelinha', manaus: 'gude',
  };
  for (const [id, game] of Object.entries(keep)) assert.equal(placeById(id)?.game, game, `${id} keeps ${game}`);
  assert.ok(gameById('petanque') && !gameById('petanque')!.draft, 'provence petanque final');
  assert.ok(gameById('beachflags') && !gameById('beachflags')!.draft, 'beach flags engine landed');
  assert.ok(gameById('senet') && !gameById('senet')!.draft, 'senet track landed');
});

test('every game teaches goal, win and controls in one sentence each', () => {
  for (const g of CATALOG) {
    for (const k of ['goal', 'win', 'controls'] as const) {
      const v = g[k];
      assert.ok(typeof v === 'string' && v.length > 0, `${g.id} ${k}`);
      assert.ok(v.length <= 140, `${g.id} ${k} fits the card`);
      assert.ok(!v.includes('—'), `${g.id} ${k} has no em dash`);
      assert.ok(!v.includes('  '), `${g.id} ${k} has no double space`);
    }
  }
});

test('new engines match the research asks', () => {
  // Provence tosses steel at a jack; Giza races five pieces on sticks.
  assert.equal(gameById('petanque')?.opts.mode, 'petanque');
  assert.equal(gameById('senet')?.engine, 'race');
  assert.equal(gameById('senet')?.opts.track, 'senet');
  // Masada flicks pits, Tel Aviv dodges, Abu Dhabi flicks marbles,
  // Liwa and Abu Simbel hide, Luxor sows seeds the ayo way.
  assert.equal(gameById('masada')?.engine, 'toss');
  assert.equal(gameById('telaviv')?.engine, 'dodge');
  assert.equal(gameById('abudhabi')?.engine, 'toss');
  assert.equal(gameById('liwa')?.engine, 'jail');
  assert.equal(gameById('abusimbel')?.engine, 'jail');
  assert.equal(gameById('mancalaeg')?.opts.rule, 'ayo');
  // Mr Wolf dines: the chase lives in the statues opts.
  assert.equal(gameById('mrwolf')?.opts.chase, true);
});

test('no em dashes anywhere', () => {
  for (const t of texts()) assert.ok(!t.includes('—'), `em dash in: ${t.slice(0, 60)}`);
});

test('facts and lenses fit 220 chars', () => {
  for (const p of PLACES) {
    for (const s of p.stories) {
      assert.ok(s.fact.length <= 220, `${p.id}/${s.title} fact ${s.fact.length}`);
      assert.ok(s.lens.length <= 220, `${p.id}/${s.title} lens ${s.lens.length}`);
    }
  }
});

interface CountryGeo { iso: string; polys: number[][][][] }

function loadCountries(): CountryGeo[] {
  const url = new URL('../../../public/data/countries.json', import.meta.url);
  return JSON.parse(readFileSync(url, 'utf8')) as CountryGeo[];
}

function inside(lon: number, lat: number, rings: number[][][]): boolean {
  let c = false;
  for (const ring of rings) {
    let j = ring.length - 1;
    for (let i = 0; i < ring.length; i++) {
      const xi = ring[i]![0]!, yi = ring[i]![1]!;
      const xj = ring[j]![0]!, yj = ring[j]![1]!;
      if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) c = !c;
      j = i;
    }
  }
  return c;
}

test('each place sits inside its own country polygon', () => {
  const ringsBy = new Map<string, number[][][]>();
  for (const c of loadCountries()) {
    const rings = ringsBy.get(c.iso) ?? [];
    for (const poly of c.polys) for (const ring of poly) rings.push(ring);
    ringsBy.set(c.iso, rings);
  }
  for (const p of PLACES) {
    const rings = ringsBy.get(p.iso);
    assert.ok(rings, `${p.id} country ${p.iso} has polygons`);
    assert.ok(inside(p.lon, p.lat, rings!), `${p.id} (${p.lat},${p.lon}) inside ${p.iso}`);
  }
});

test('places in one country stand apart (2.2 deg, 0.9 in GB/IL/AE/EG)', () => {
  for (let i = 0; i < PLACES.length; i++) {
    for (let k = i + 1; k < PLACES.length; k++) {
      const a = PLACES[i]!, b = PLACES[k]!;
      if (a.iso !== b.iso) continue;
      const min = ['GB', 'IL', 'AE', 'EG'].includes(a.iso) ? 0.9 : 2.2;
      const d = Math.hypot(a.lat - b.lat, a.lon - b.lon);
      assert.ok(d >= min, `${a.id}/${b.id} ${d.toFixed(2)}deg apart`);
    }
  }
});

test('LANDMARKS covers taj and every place landmark', () => {
  assert.ok((LANDMARKS as readonly string[]).includes('taj'));
  for (const p of PLACES) {
    assert.ok((LANDMARKS as readonly string[]).includes(p.landmark), `${p.id} landmark ${p.landmark}`);
  }
});

test('every place names a scene; new places use their own id', () => {
  for (const p of PLACES) assert.ok(p.scene.length > 0, `${p.id} needs a scene`);
  for (const id of ['london', 'stonehenge', 'lakedistrict', 'paris', 'provence', 'montsaintmichel', 'sydney', 'uluru', 'whitsundays', 'masada', 'telaviv', 'galilee', 'giza', 'luxor', 'abusimbel', 'dubai', 'abudhabi', 'liwa']) {
    assert.equal(placeById(id)?.scene, id, `${id} scene is its own id`);
  }
});

test('seats and rounds are sane', () => {
  for (const g of CATALOG) {
    assert.ok(g.seats[0] >= 1 && g.seats[1] >= g.seats[0], `${g.id} seats`);
    assert.ok(g.fill >= g.seats[0] && g.fill <= g.seats[1], `${g.id} fill within seats`);
    assert.ok(g.secs > 0, `${g.id} secs`);
  }
});

test('words match the engines they describe', () => {
  const words = (id: string): string => {
    const g = gameById(id);
    assert.ok(g, `${id} exists`);
    return [g!.blurb, ...g!.how].join(' ');
  };
  // Marble lanes knock targets clean out of the ring and shoot again.
  assert.ok(words('gude').includes('Knock'), 'gude knockouts');
  assert.ok(words('gude').includes('shoot again'), 'gude extra shot');
  // Ludo and feixingqi race two tokens home.
  assert.ok(words('ludo').includes('Both tokens home'), 'ludo two tokens');
  assert.ok(words('feixingqi').includes('Both planes home'), 'feixingqi two planes');
  // Line guards sit tagged runners out; only sharks recruit.
  assert.ok(words('bulldog').includes('join the bulldogs'), 'bulldog recruits');
  assert.ok(words('sharks').includes('join the sharks'), 'sharks recruit');
  // Dodge sends hits to the cemetery and catches send the thrower off.
  assert.ok(words('queimada').includes('cemetery'), 'queimada cemetery');
  // Feixingqi launches on five or six; ludo on six alone.
  assert.ok(words('feixingqi').includes('five or six'), 'feixingqi launch');
});
