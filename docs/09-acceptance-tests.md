# Definition of done / release checklist

## Engineering
- [ ] Clean install, lockfile, pinned compatible versions, lint, typecheck, unit/integration/e2e tests, production static build pass. No blanket ignores or disabling strict types to pass.
- [ ] Export contains indexable server-rendered HTML, working deep links and 404, no runtime-only Next APIs in public app. Pagefind search uses built index. Draft/future/fixture text and assets absent from output. No secrets in source/build/logs. No tracked `.env.local` or `.dev.vars`.
- [ ] CMS actual OAuth round-trip (owner-configured) creates draft, edit, publish, image, custom SEO field; Git commit and web build reflect data. If keys missing, mark live test BLOCKED, run real-format fixtures instead. No unsupported Pro features claimed.
- [ ] Every public route, category, author, legal page and download works; empty states useful; no broken internal links. Redirect loops/unsafe paths rejected. Download checksum/size matches actual file. Untrusted Markdown script/HTML sanitized.

## Design & UX
- [ ] Screenshots 360/390/768/1024/1440 widths for home, listing, article, skill, search and newsletter. No horizontal overflow or clipped text. Keyboard nav, visible focus, skip link, headings, semantic labels, form errors, reduced motion, contrast, zoom 200%. Axe automated checks plus manual audit (not a compliance certification). Copy actual clipboard success/failure tested.
- [ ] Mobile performance lab target >=90 pre-ads; report exact tool/device/network and actual results. LCP/INP/CLS field targets measured after traffic, not fabricated. No unneeded client bundles, giant images, broken fonts or ads affecting layout in off mode.

## SEO & editorial
- [ ] Unique title/description/canonical/H1, valid structured data, OG, sitemap only canonical indexable published routes, XML valid, robots correct in preview/prod, RSS dates and GUID stable, links/alt/media audit. Real output checked via HTML parser. No fake keyword scores or ratings.
- [ ] 30-day CSV preserved; 30 primary + 60 secondary keywords; briefs not automatically published. At least local test examples, real production content supplied and verified by owner. Legal pages truthful, no placeholder contact details at launch.

## Newsletter & monetization
- [ ] All tests from docs/06-newsletter.md pass using mocks; real send remains disabled. Owner-authorized provider test with confirmed signup, welcome/opt-out, correct segment and DNS before live. Retry/dedup/kill switch tested. No raw emails/tokens in Git or logs. Automatic sends only after live release verification and explicit owner enablement.
- [ ] Ad mode off/verify/live tested without actual ads in tests. Consent behavior, no PII, no invalid publisher ID, ads.txt verification, legal privacy and domain owner review. Actual approval PENDING until Google confirms. No fake revenue/analytics.

## Release report
For each item: PASS / FAIL / BLOCKED / NOT RUN, command/evidence, owner step and severity. Include screenshot paths and actual measured values. Distinguish local working code vs deployed services. No live deployment, email campaign, purchase, DNS change or ad activation without explicit approval. Do not label production ready if critical gates fail.
