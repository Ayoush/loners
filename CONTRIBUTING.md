# Contributing to Loners

Thank you for helping. This project exists to bring people together, so the rules below matter as much as the code.

## The rules of the world

1. **Nothing divisive.** No politics, governments or leaders, wars or military, borders or disputed places, colonial history, religion compared or ranked, sacred rituals or sites shown in detail, national rivalries, poverty framing, stereotypes, alcohol-centred scenes, hunting, or gambling.
2. **Only the good, and only the true.** Every country has flaws; we do not highlight them. Every fact in a narration needs a reputable source, listed in `docs/sources-*.md`.
3. **Respect.** Speak about every culture the way a grateful guest would. When unsure, leave it out.
4. **Map borders are not up for discussion.** Issues and pull requests about borders will be closed.
5. **Characters belong to no country.** No national costumes, skin-colour choices tied to nations, or caricatures.
6. **One place, one game.** Games are simple: a newcomer must understand the goal within five seconds.
7. **Computer players** never chat, never claim to be people, and never count as people online.
8. **The look** is soft, chunky clay, like a cosy animated film. See `ART.md`.

A pull request that breaks these rules will be declined, however good the code is.

## Getting started

```bash
npm ci
cp .dev.vars.example .dev.vars
npm run play          # http://localhost:8795
```

Before you open a pull request, all of these must pass:

```bash
npm run build
npm test
node scripts/check-films.mjs
```

## What you can add

- **A game**: rules in `src/shared/games/<engine>.ts` with tests, visuals in `src/place/games/<engine>.ts`, an entry in `src/shared/games/catalog.ts`. Rules are pure functions: no clock, no randomness except the given `rng`.
- **A place**: an entry in `src/shared/world.ts` (it must lie inside its country; a test checks this) and a scene in `src/place/scenery/themed/`.
- **A country**: its entry and places in `world.ts`, a journey kit in `src/journey/kits/<iso>.ts`, a country film in `src/shared/films/country-<iso>.json` with sources.
- **A translation or a fix to narration**: edit the `t` fields in `src/shared/films`. Native speakers are very welcome; say which language you speak in the pull request.
- **Bug fixes, performance, accessibility**: always welcome.

Open an issue first for anything large, so nobody builds the same thing twice.

## Pull requests

- Keep them small and about one thing.
- Add or update a test for any rule or logic you change.
- Include a screenshot for anything visual.
- Do not commit secrets, `.dev.vars`, or large generated files other than narration audio.
- By opening a pull request you agree to the [Contributor Licence Agreement](CLA.md).

## Keys and services

Nothing needs a key to build, test or play locally. If you want to regenerate narration audio you need your own Google Cloud project; sound effects need your own ElevenLabs account. Keep any key in `.dev.vars` (git-ignored). Never commit one.

## Using AI assistants

Welcome, with care. Point your assistant at [AGENTS.md](AGENTS.md); it carries these same rules. You are responsible for everything you submit, including what an AI wrote: check the facts and the sources yourself.

## How your pull request is reviewed

- Only the maintainer merges, publishes and deploys.
- CI builds and tests your code in a sandbox. A guard reads your diff and flags risky changes (CI, dependencies, shell commands, hidden code, new network calls, map data, sensitive wording). A flag is not an accusation; it means the maintainer will read that part closely. See [SECURITY.md](SECURITY.md).
- Pull requests that touch `.github/`, dependencies, licences or map data need a prior issue and a very good reason.

## Reporting problems

- Bugs and ideas: open an issue.
- A factual error or something hurtful in a narration: open an issue titled "Content:" with the place and the line. These are fixed first.
- Security problems: see [SECURITY.md](SECURITY.md). Do not open a public issue.

## Behaviour

Be kind. See the [Code of Conduct](CODE_OF_CONDUCT.md).
