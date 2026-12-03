// Validates film scripts per briefs/FILM.md: place films (src/shared/films/<iso>.json)
// and country films (src/shared/films/country-<iso>.json).
// usage: node scripts/check-films.mjs [file...] (default: every json in src/shared/films)
import { readFileSync, readdirSync } from 'node:fs';

const MOMENTS = new Set(
  ('tiger elephant peacock camel_caravan monkeys cows_stroll parrots panda cormorant_boat ' +
    'bison eagle wild_horses whale_breach dolphins kangaroos koala sea_turtle emus sheep_flock ' +
    'swans deer flamingos falcon oryx ibex storks fish_jump butterflies fireflies brown_bear seals ' +
    'toucan macaws rabbits kite_festival diya_lamps rangoli_colours colour_festival lanterns_rise ' +
    'dragon_dance tea_pour market_wakes bread_oven fishing_boats_return felucca_sail hot_air_balloons ' +
    'fireworks samba_parade capoeira_circle football_kids beach_lifeguards surf_lesson picnic cyclists ' +
    'red_bus tram train rowing_regatta folk_dance drum_circle spice_market falconry dhow_sail ballet ' +
    'sleigh_ride samovar_tea cricket_kids chess_in_park greeting_bow camel_ride surf_lesson ' +
    'beach_lifeguards bagpipes_no tram train sunrise_sweep rainbow passing_shower snowfall ' +
    'shooting_star lotus_bloom blossom_fall autumn_leaves waves_crash waterfall_mist desert_wind ' +
    'monsoon_clouds starry_sky').split(' ').filter((c) => c !== 'bagpipes_no'),
);
const PLACE_ORDER = ['arrive', 'history', 'invention', 'life', 'today', 'game', 'kindness'];
const COUNTRY_ORDER = ['welcome', 'languages', 'diversity', 'traditions', 'food', 'history',
  'genius', 'today', 'world', 'beliefs', 'hospitality'];
const NATIVE = { in: 'hi', ru: 'ru', ae: 'ar', eg: 'ar', il: 'he', fr: 'fr', cn: 'zh', br: 'pt' };

const errors = [];
const warns = [];
const err = (f, m) => errors.push(`${f}: ${m}`);
const warn = (f, m) => warns.push(`${f}: ${m}`);
const words = (s) => s.trim().split(/\s+/).filter(Boolean);
const NON_LATIN = new Set(['hi', 'zh', 'ru', 'he', 'ar']);
const hasNonLatin = (s) => /[^\u0000-\u02ff]/.test(s);
const isCjk = (c) => {
  const n = c.codePointAt(0);
  return (n >= 0x3040 && n <= 0x30ff) || (n >= 0x3400 && n <= 0x4dbf) || (n >= 0x4e00 && n <= 0x9fff);
};
// CJK-aware length: each CJK character counts as one token (Chinese has no
// spaces; one character carries roughly a word of meaning), other words as usual.
// Translation length vs English (briefs/tr-t*): within 0.6x-1.8x of the English.
// CJK token counts run ~2x English word counts (no function words), so a
// CJK-majority translation allows 2.5x.
const lenT = (s) => {
  const t = s ?? '';
  let cjk = 0, rest = '';
  for (const c of t) { if (isCjk(c)) cjk++; else rest += c; }
  return cjk + words(rest.replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ')).length;
};
function lenRatio(en, t) {
  const cjk = lenT(t) > words(t).length;
  const max = cjk ? 2.5 : 1.8;
  const r = lenT(t) / Math.max(1, words(en).length);
  return r >= 0.6 && r <= max ? null : `${r.toFixed(2)}x (want 0.6-${max}x)`;
}

function checkLines(f, where, lines, min, max, lang) {
  if (lines.length < min || lines.length > max) err(f, `${where}: ${lines.length} lines, want ${min}-${max}`);
  for (const [i, line] of lines.entries()) {
    const tag = `${where}[${i}]`;
    if (typeof line.text !== 'string' || !line.text.trim()) { err(f, `${tag}: missing text`); continue; }
    const n = words(line.text).length;
    if (n < 8 || n > 28) err(f, `${tag}: ${n} words, want 8-28: ${line.text.slice(0, 60)}...`);
    if (line.text.includes('—')) err(f, `${tag}: em dash`);
    if (line.text.includes('–')) warn(f, `${tag}: en dash`);
    if (line.cue !== undefined && !MOMENTS.has(line.cue)) err(f, `${tag}: bad cue ${line.cue}`);
    if (lang) {
      const t = line.t?.[lang];
      if (typeof t !== 'string' || !t.trim()) err(f, `${tag}: missing t.${lang}`);
      else if (lenT(t) < 8) err(f, `${tag}: t.${lang} too short`);
      else {
        if (NON_LATIN.has(lang) && !hasNonLatin(t)) err(f, `${tag}: t.${lang} has no native-script characters`);
        const r = lenRatio(line.text, t);
        if (r) err(f, `${tag}: t.${lang} length ${r}`);
      }
    }
  }
}

function checkCountry(f, iso, data) {
  const lang = NATIVE[iso];
  if (!Array.isArray(data.chapters)) return err(f, 'no chapters array');
  const ids = data.chapters.map((c) => c.id);
  if (JSON.stringify(ids) !== JSON.stringify(COUNTRY_ORDER)) err(f, `chapter order ${ids.join(',')}`);
  if (data.phrase && (!data.phrase.local || !data.phrase.latin || !data.phrase.meaning)) err(f, 'phrase needs local+latin+meaning');
  let total = 0;
  for (const c of data.chapters) {
    if (!Array.isArray(c.lines)) { err(f, `${c.id}: no lines`); continue; }
    if (lang && (!c.title_t || typeof c.title_t[lang] !== 'string' || !c.title_t[lang].trim())) {
      err(f, `${c.id}: missing title_t.${lang}`);
    }
    checkLines(f, `${iso}/${c.id}`, c.lines, 6, 14, lang);
    for (const l of c.lines) total += words(l.text ?? '').length;
  }
  if (total < 1500 || total > 2500) err(f, `${iso}: ${total} words total, want about 1800-2200`);
  else if (total < 1800 || total > 2200) warn(f, `${iso}: ${total} words total, outside 1800-2200`);
  else console.log(`${f}: OK (${total} words)`);
}

function checkPlaceFile(f, data) {
  const iso = f.split('/').pop().replace(/\.json$/, '');
  const lang = NATIVE[iso] ?? null;
  for (const [place, entry] of Object.entries(data)) {
    if (place.startsWith('_') || !entry?.chapters) continue;
    const ids = entry.chapters.map((c) => c.id);
    if (JSON.stringify(ids) !== JSON.stringify(PLACE_ORDER)) err(f, `${place}: chapter order ${ids.join(',')}`);
    if (!entry.phrase?.local || !entry.phrase?.latin || !entry.phrase?.meaning) err(f, `${place}: phrase needs local+latin+meaning`);
    for (const c of entry.chapters) {
      if (lang && (!c.title_t || typeof c.title_t[lang] !== 'string' || !c.title_t[lang].trim())) {
        err(f, `${place}/${c.id}: missing title_t.${lang}`);
      } else if (lang) {
        if (NON_LATIN.has(lang) && !hasNonLatin(c.title_t[lang])) err(f, `${place}/${c.id}: title_t.${lang} has no native-script characters`);
        const r = lenRatio(c.title, c.title_t[lang]);
        if (r) err(f, `${place}/${c.id}: title_t.${lang} length ${r}`);
      } else if (c.title_t) err(f, `${place}/${c.id}: English-only place should have no title_t`);
      checkLines(f, `${place}/${c.id}`, c.lines ?? [], 4, 7, lang);
    }
  }
  if (!errors.some((e) => e.startsWith(f))) console.log(`${f}: OK`);
}

const dir = 'src/shared/films';
const args = process.argv.slice(2);
const files = (args.length ? args : readdirSync(dir).filter((n) => n.endsWith('.json'))).map((n) => n.includes('/') ? n : `${dir}/${n}`);
for (const f of files) {
  let data;
  try { data = JSON.parse(readFileSync(f, 'utf8')); }
  catch (e) { err(f, `invalid JSON: ${e.message}`); continue; }
  const base = f.split('/').pop();
  const m = base.match(/^country-([a-z]{2})\.json$/);
  if (m) checkCountry(f, m[1], data);
  else checkPlaceFile(f, data);
}
for (const w of warns) console.warn(`WARN ${w}`);
if (errors.length) {
  for (const e of errors) console.error(`ERROR ${e}`);
  process.exit(1);
}
console.log('all film checks passed');
