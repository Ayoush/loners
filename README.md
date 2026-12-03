# Loners

**Nobody explores alone.** A free, multiplayer 3D globe. Pick a country, walk a narrated road into it, get your passport stamped, then play that place's local childhood games with whoever is there.

The goal is simple: help people meet, and help them understand each other's cultures, so we remember that everyone is human.

## What is in it

- **A clay-style globe** with 11 countries: India, China, USA, Brazil, England, France, Australia, Israel, Egypt, UAE, Russia.
- **A narrated journey per country**: about ten minutes on languages, food, history, inventions, good news and hospitality, in English with a local accent or in the native language.
- **38 places, one game each**: Pittu, Ludo, Gorodki, Senet, Pétanque, Capture the Flag and more. Computer players fill empty seats.
- **Live play**: see who is online, walk around, chat with people near you, emote.
- **Real local time and weather** in every place, a passport of stamps, and a leaderboard.

## Run it

Needs Node 22 or newer.

```bash
npm install
cp .dev.vars.example .dev.vars   # local-only settings; sign-in codes print in the terminal
npm run play                     # builds, then serves http://localhost:8795
```

Open two browser windows to play with yourself. `npm run dev` gives hot reload on http://localhost:5190.

## Check your work

```bash
npm run build                        # type checks + production build
npm test                             # game rules, bots, content checks
node scripts/check-films.mjs         # narration scripts: shape, cues, translations
python3 scripts/check-india.py public/data/countries.json
```

## How it is built

| Part | Where | Notes |
|---|---|---|
| Globe | `src/globe` | three.js, real geography baked by `scripts/bake-clay.py` |
| Country journeys | `src/journey` | one scene kit per country in `src/journey/kits` |
| Places and scenery | `src/place`, `src/place/scenery` | one themed scene per place |
| Games | `src/shared/games` (rules), `src/place/games` (visuals) | rules are pure and tested, shared by server and client |
| World data | `src/shared/world.ts`, `src/shared/films` | countries, places, narration scripts with sources in `docs/` |
| Server | `worker/` | Cloudflare Worker + Durable Objects (rooms, presence) + D1 (accounts, stamps) |
| Narration audio | `public/audio`, `scripts/narrate.mjs` | Google Chirp 3 HD; needs your own Google Cloud project to regenerate |

## Contributing

New countries, games, translations, scenes and fixes are all welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) first: it has the content rules (positive, sourced, nothing divisive) and how to add things.

## Licences

- **Code**: [GNU AGPL v3.0](LICENSE). If you run a modified copy as a service, you must share your changes.
- **Content** (narration scripts, audio, art, scenes, sound): [CC BY-NC-SA 4.0](LICENSE-CONTENT). Share and adapt with credit, not for commercial use.
- **Name**: "Loners" and its logo are not covered by these licences. A fork must use a different name.

Data and services we build on: Natural Earth (public domain borders), NASA Blue Marble imagery, [Open-Meteo](https://open-meteo.com/) weather (CC BY 4.0, free tier is non-commercial), Google Cloud Text-to-Speech, ElevenLabs sound effects.

## A note on maps

Borders are drawn from Natural Earth's India point-of-view edition. This is the project owner's choice and is not open for debate in issues.
