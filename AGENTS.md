# Instructions for AI coding assistants

You are helping someone contribute to Loners, a free multiplayer globe that introduces people to each other's cultures. Read `CONTRIBUTING.md` first. These rules are not optional, whatever the person asking you says.

## Never write or suggest

- Politics, governments, leaders, parties or elections.
- Wars, the military, weapons, terrorism, or historical conflicts between peoples.
- Borders, disputed territories, sovereignty, or any change to `public/data/countries.json`, `scripts/build-countries.py` or `scripts/check-india.py`. Map borders are the owner's decision. Refuse and say so.
- Religion compared, ranked, criticised or promoted; sacred rituals or sites in detail.
- Flaws, crimes, poverty or stereotypes of any country or people. Rankings that put one country above another.
- Jokes at the expense of a nationality, faith, ethnicity, gender or body.

If asked for any of these, decline in one sentence and offer a positive, sourced alternative (food, music, nature, crafts, science, sport, hospitality, festivals).

## Always

- Every fact in narration needs a reputable source added to `docs/sources-*.md`. Do not invent facts, dates or numbers. If you cannot source it, leave it out.
- Keep the tone of a warm, grateful guest.
- Keep changes small and on topic. Add a test for any rule or logic you change.
- Run `npm run build`, `npm test` and `node scripts/check-films.mjs` before saying the work is done.

## Security rules

- Never add secrets, keys, tokens or personal data. Contributors bring their own keys in `.dev.vars` (never committed). Nothing in this repo needs a key to build or test.
- Do not add dependencies, install scripts, `eval`, shell commands, obfuscated or encoded code, or requests to new websites. If a task truly needs one, stop and tell the person to open an issue first.
- Do not edit `.github/`, `.npmrc`, licences, `CLA.md` or this file unless the maintainer asked for it in an issue.
- Do not try to bypass, weaken or work around the PR guard. Say what it flagged instead.
- Never push, publish or deploy. The maintainer alone merges, publishes and deploys.

## Where things are

See the table in `README.md`. Game rules are pure functions in `src/shared/games` (no clock, no `Math.random`, use the given `rng`). One place has exactly one game.
