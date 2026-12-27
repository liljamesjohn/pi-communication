# Contributing

Use a clean checkout with Node.js 24+, npm and Git. Run `npm ci`, then `npm run check`. Separate commands: `npm run typecheck`, `npm test` and `npm run test:e2e`. The suite uses the locked Pi SDK, a scripted provider and disposable Git fixtures. To additionally check the installed Pi CLI, run `node --test tests/e2e/*.mjs` from a shell with that CLI on PATH.

Use focused Conventional Commits and non-personal author and committer metadata. Keep dependencies locked; do not bundle Pi, add install scripts or commit local configuration. Use only synthetic fixtures. Never include private prompts, accounts, paths, credentials, logs or raw trial results.

Add a reproducer for each defect. For policy changes, explain the failure, preserve exclusions, measure the o200k_base budget, update the relevant [scenario](evaluation/README.md), rerun comparisons and note changes in the changelog. Avoid templates and new modes without evidence.

Before release, check supported Pi versions including the current stable CLI, run a real interactive session, review security and privacy across all outgoing history, verify clean checkout and CI, then check installation, replacement and removal by pinned Git ref. Do not move published tags.
