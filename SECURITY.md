# Security

## Reporting a problem

Do not open a public issue for a security problem. Use GitHub's "Report a vulnerability" button on the Security tab of this repository, or the contact on the maintainer's profile. You will get a reply within a few days.

## How pull requests are handled

- Only the maintainer merges, publishes and deploys. No pull request deploys anything.
- CI builds and tests pull-request code in GitHub's sandbox with a read-only token and no secrets. Package install scripts are disabled (`.npmrc`).
- A guard (`.github/guard.mjs`) runs from the main branch, never from pull-request code. It reads the diff and reports risky changes to the maintainer: CI or dependency changes, shell commands, `eval`, hidden or encoded text, new network destinations, map-border changes, and sensitive wording in content.
- A pull request that changes `.github/`, dependencies, licences or the map is treated as high risk and reviewed line by line.

## For contributors: protect yourself too

- Install with `npm ci`. Install scripts are off by default in this repo; keep them off.
- Do not run code from someone else's fork or pull request until you have read the diff.
- Never paste keys or tokens into issues, pull requests or chat. Keep them in `.dev.vars`, which is git-ignored.
