// Voices every narration entry with Google Chirp 3 HD. usage: node scripts/narrate.mjs [--dry] [placeId...]
// Reads src/shared/films/*.json (briefs/FILM.md), writes public/audio/<lang>/<place>/<chapter>-<n>.mp3 (en = local-accent English, plus the native language) (one clip per line, so cues fire on time) and public/audio/manifest.json.
// Skips clips whose text did not change (hash in the manifest), so re-runs only pay for edits.
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';

const PROJECT = process.env.GOOGLE_CLOUD_PROJECT ?? execFileSync('gcloud', ['config', 'get-value', 'project'], { encoding: 'utf8' }).trim(); // your own Google Cloud project
// One storyteller per country, speaking English with that country's own accent (a local-language voice reading English).
const VOICE = {
  in: 'en-IN-Chirp3-HD-Charon', us: 'en-US-Chirp3-HD-Aoede', gb: 'en-GB-Chirp3-HD-Charon', au: 'en-AU-Chirp3-HD-Kore',
  ru: 'ru-RU-Chirp3-HD-Charon', ae: 'ar-XA-Chirp3-HD-Charon', eg: 'ar-XA-Chirp3-HD-Kore', il: 'he-IL-Chirp3-HD-Aoede',
  fr: 'fr-FR-Chirp3-HD-Charon', cn: 'cmn-CN-Chirp3-HD-Kore', br: 'pt-BR-Chirp3-HD-Charon',
};
const voiceFor = (iso) => VOICE[iso] ?? 'en-GB-Chirp3-HD-Charon';
const langOf = (v) => v.split('-Chirp3')[0];
// Second track in the country's own language: same storyteller, native script from line.t[lang].
const NATIVE = { in: 'hi', ru: 'ru', ae: 'ar', eg: 'ar', il: 'he', fr: 'fr', cn: 'zh', br: 'pt' };
const NATIVE_LOCALE = { hi: 'hi-IN', ru: 'ru-RU', ar: 'ar-XA', he: 'he-IL', fr: 'fr-FR', zh: 'cmn-CN', pt: 'pt-BR' };

const dry = process.argv.includes('--dry');
const only = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const dir = 'src/shared/films';
const manPath = 'public/audio/manifest.json';
const manifest = existsSync(manPath) ? JSON.parse(readFileSync(manPath, 'utf8')) : {};
const token = dry ? '' : execFileSync('gcloud', ['auth', 'print-access-token'], { encoding: 'utf8' }).trim();
let made = 0, kept = 0, chars = 0;

for (const f of readdirSync(dir).filter((n) => n.endsWith('.json'))) {
  const iso = f.replace('.json', '');
  const data = JSON.parse(readFileSync(`${dir}/${f}`, 'utf8'));
  for (const [place, entries] of Object.entries(data)) {
    if (place.startsWith('_') || !Array.isArray(entries?.chapters) || (only.length && !only.includes(place))) continue;
    for (const c of entries.chapters) for (const [i, line] of c.lines.entries()) for (const lang of ['en', NATIVE[iso]].filter(Boolean)) {
      const id = `${c.id}-${i}`;
      if (!/^[a-z0-9-]+$/.test(id) || !/^[a-z0-9]+$/.test(place)) throw new Error(`bad id ${place}/${id}`);
      const text = lang === 'en' ? line.text : line.t?.[lang];
      if (!text) { console.warn(`missing ${lang} for ${place}/${id}`); continue; }
      const voice = lang === 'en' ? voiceFor(iso) : voiceFor(iso).replace(/^[a-z]+-[A-Z]+/, NATIVE_LOCALE[lang]);
      const key = `${lang}/${place}/${id}`;
      const hash = createHash('sha1').update(voice + text).digest('hex').slice(0, 12);
      const out = `public/audio/${key}.mp3`;
      if (manifest[key] === hash && existsSync(out)) { kept++; continue; }
      chars += text.length;
      if (dry) { made++; continue; }
      let r;
      for (let attempt = 0; ; attempt++) { // Google answers 429/5xx now and then: wait and try again
        r = await fetch('https://texttospeech.googleapis.com/v1/text:synthesize', {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}`, 'x-goog-user-project': PROJECT, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            input: { text },
            voice: { languageCode: langOf(voice), name: voice },
            audioConfig: { audioEncoding: 'MP3', speakingRate: 0.9 },
          }),
        });
        if (r.ok || attempt >= 5 || !(r.status === 429 || r.status >= 500)) break;
        await new Promise((ok) => setTimeout(ok, 2000 * 2 ** attempt));
      }
      if (!r.ok) throw new Error(`${key}: ${r.status} ${await r.text()}`);
      mkdirSync(`public/audio/${lang}/${place}`, { recursive: true });
      writeFileSync(out, Buffer.from((await r.json()).audioContent, 'base64'));
      manifest[key] = hash;
      made++;
      writeFileSync(manPath, JSON.stringify(manifest, null, 1)); // saved per clip: a crash never loses paid work
    }
  }
}
console.log(`${dry ? 'would make' : 'made'} ${made}, unchanged ${kept}, ${chars} characters`);
