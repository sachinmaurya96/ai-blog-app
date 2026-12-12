# Build phases and release gates

| Phase | Work | Exit criteria |
|---|---|---|
| 0 | inspect repo; verify docs, versions, lockfile, decisions | reproducible install; scripts documented; no destructive scaffold |
| 1 | static vertical slice: layout, homepage, cards, article, fixtures | local build exports real HTML, 360/768/1440 screens reviewed |
| 2 | Outstatic integration, schema, content adapter, media | sample CMS round-trip, draft excluded; mock fixture if OAuth missing |
| 3 | all routes, Pagefind, downloads, legal pages, SEO audit | metadata and sitemap tests, no broken links, accessibility baseline |
| 4 | Worker, provider adapter, subscription and campaigns | mock opt-in, nonce/replay/rate tests, unsubscribe and retry tests; live sends off |
| 5 | analytics/consent, AdSense shell, content marketing docs | no network calls for disabled integrations, no PII, no ads without approval |
| 6 | hardening, CI, deployment guide, owner smoke test | clean install/lint/type/test/build/e2e; release report and pending items |

## Commands to implement at root
`npm run dev:web`, `npm run dev:cms`, `npm run dev:newsletter`, `npm run lint`, `npm run typecheck`, `npm run test`, `npm run validate:content`, `npm run build:web`, `npm run seo:audit`, `npm run test:e2e`, `npm run check` (aggregate). Provide exact working commands in final README. Use fixture-mode env for local tests; build production with fixtures excluded. `npm ci` must work from clean checkout. If dashboard starter incompatible with npm workspaces, isolate its lockfile and document reason. Build steps: validate -> prepare public media -> next build -> Pagefind -> validate generated output. No CI step sends actual email by default.

## Progress and handoff
Maintain IMPLEMENTATION_STATUS.md with each gate marked PASS/FAIL/BLOCKED/NOT RUN, actual command and evidence. Keep DECISIONS.md with date, provider version, source link, reason, alternative and consequences. Use `docs/09-acceptance-tests.md` as final release contract. Never state OAuth/live deploy verified without actual successful owner-configured smoke test.
