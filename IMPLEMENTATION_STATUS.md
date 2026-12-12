# Implementation status

Last updated: 2026-12-12 (end of session 1). Status: **PASS** = verified locally with the command shown · **FAIL** · **BLOCKED** = needs an owner action, credential or authorisation · **NOT RUN**.

Local engineering is complete for all six phases. Everything that depends on your accounts (GitHub OAuth, Cloudflare, Resend, Turnstile, GA4/CMP, AdSense, domain) is BLOCKED by design until you act. Nothing has been deployed, pushed, purchased or emailed.

## Release gates (docs/09-acceptance-tests.md)

| Gate | Status | Evidence / command | Blocker / next action |
|---|---|---|---|
| Clean install + lockfiles | PASS | `npm ci` → 586 packages, 0 vulnerabilities; `npm run install:cms` → own lockfile | CMS: 12 transitive advisories inside outstatic@2.2.5 (see Security) |
| Lint | PASS | `npm run lint` → 0 problems | — |
| Typecheck | PASS | `npm run typecheck` (content, config, web, Worker, Worker tests, scripts); `cd apps/cms && npx tsc --noEmit` | — |
| Unit tests | PASS | `npm test` → **101/101** (66 site/content + 35 newsletter) | — |
| Aggregate check | PASS | `npm run check` after clean `npm ci` → exit 0 (lint, types, unit, validate, fixture build + e2e, production build, SEO audit) | — |
| Public build — fixtures | PASS | `npm run build:fixtures` → 31 HTML pages, 320 files, 5.0 MB, output validation 0 errors | — |
| Public build — production content | PASS | `npm run build:web` → 20 pages, 130 files, 2.4 MB, 0 errors. Indexable variant: `DEPLOY_ENV=production NEXT_PUBLIC_SITE_URL=https://prompts.example.org npm run build:web` → robots allow + sitemap, 0 errors | Real origin needed |
| E2E + accessibility | PASS | `npx playwright test` → **50/50** (desktop 1440 + mobile 390): axe (no serious/critical) on 13 routes, no external requests, CSP headers, 404 status, 308 trailing slash, skip link, clipboard success + failure fallback, search, download SHA-256 match, no-JS rendering, keyboard menu + Escape | Manual screen-reader pass recommended |
| Responsive screenshots | PASS | `node scripts/screenshots.ts` → `reports/screenshots/` (9 fixture routes × 360/390/768/1024/1440) + `reports/screenshots/production/`; no horizontal overflow | — |
| Lighthouse (lab, mobile) | PASS | `reports/lighthouse/SUMMARY.md`: median performance 100 / 95 / 100 (home / article / skill), accessibility 100, best practices 100, CLS 0, TBT 0 ms. SEO 69 only because fixture builds are noindex | Re-measure on the deployed site; field CWV need real traffic |
| CMS local dashboard | PASS | `apps/cms` build OK; listens on 127.0.0.1:3001 only; native Outstatic sign-in renders (`reports/screenshots/cms-outstatic-no-credentials.png`); companion refuses without session and for non-localhost Host | — |
| CMS live OAuth round-trip | BLOCKED | Needs GitHub OAuth app + repository | Owner: `docs/owner/cms-setup.md` step 6 |
| Content validation | PASS | `npm run validate:content` → production 12 docs / 0 blocking (6 owner-placeholder warnings); fixtures 23 docs / 0 issues; 30-day plan 30 days / 90 keywords | Replace `[OWNER: …]` markers |
| SEO audit | PASS | `npm run seo:audit` → `reports/content-health.json`, `seo-report.html`, `seo-report.csv`; export 0 errors | — |
| Newsletter (mock) | PASS | 35 Worker tests; `wrangler deploy --dry-run` → 57 KiB bundle with SQLite DO binding; `wrangler dev --local` smoke: 403 bad origin, 202 subscribe, 405 GET confirm, 200 confirm, 410 replay, 200 one-click unsubscribe, no addresses/tokens in logs; browser test of form → confirm page → "already used" state | — |
| Newsletter (live) | BLOCKED | Requires Resend, verified domain, Turnstile, Worker deploy and owner authorisation | `docs/owner/newsletter-setup.md` |
| Analytics / consent | PASS (off) | Env gating + CSP unit tests; PII/dedup tests; e2e asserts zero external requests | Owner: GA4 property + CMP |
| AdSense | PASS (off) / BLOCKED (approval) | Live mode refuses to build without approval flag, valid IDs, production and CMP; no ad code in output (validator) | Google approval; never simulated |
| CI configuration | NOT RUN (on GitHub) | `.github/workflows/ci.yml` mirrors the local `npm run check` + CMS build + Worker bundle; same commands pass locally | Runs once you push to GitHub |
| Deployment | BLOCKED | Not authorised | `docs/owner/deployment.md` |
| Launch readiness | BLOCKED (expected) | `npm run release:check` → `reports/release-check.md` lists owner steps | See "Owner-only steps" |

## Phase log

### Phase 0 — inspection and decisions — PASS
Read all kit docs and 18 skills. Versions verified on npm and in installed packages; Outstatic format/OAuth/media keys read from `outstatic@2.2.5/dist`; Resend REST API, Cloudflare Pages headers/redirects/limits and Next 16 static export rules verified from current docs. See `DECISIONS.md`. Local `git init` only (nothing committed, no remote).

### Phase 1 — static vertical slice — PASS
Next 16.5.1 static export with editorial design system (tokens from docs/03, contrast-tested). Homepage (typographic library index, featured, latest, skills, newsletter), listing with pagination, article (breadcrumb, byline, cover, TOC rail/collapsible, prompt blocks with copy, figures, related, share, author box), skill (download panel with real size and SHA-256, install guide, changelog), category hub, author, search, newsletter, legal, 404.

### Phase 2 — Outstatic integration — PASS locally · live OAuth BLOCKED
`apps/cms` (official starter structure, loopback, own lockfile) + session-gated companion (documents with errors/recommendations, launch blockers, media budget, 30-day backlog, sandboxed newsletter previews, provider dashboard links). Collection schemas generated from one definition and parity-tested against the adapter. Validated adapter with actionable file+field errors; drafts, future dates, fixtures and MDX handled fail-closed. Media pipeline stages only live assets (AVIF/WebP/JPEG + OG crops); skill folders zipped deterministically.

### Phase 3 — routes, search, SEO — PASS
Sitemap (canonical, indexable, live), robots (env-aware), RSS (stable GUIDs), JSON-LD (Organization, WebSite, BlogPosting/TechArticle, BreadcrumbList, ProfilePage), OG/X cards, redirects validation → `_redirects`, CSP `_headers`, Pagefind. Output validator parses every exported page.

### Phase 4 — newsletter — PASS (mock) · live BLOCKED
Worker + SQLite DO: double opt-in with encrypted pending addresses, atomic one-time tokens, Turnstile, rate limits, daily cap, kill switches, welcome idempotency, signed unsubscribe + RFC 8058 one-click, Resend REST adapter (contacts/segments/topics/emails/broadcasts), signed deploy events verified against the live release manifest, baseline seeding, campaign ledger with compare-and-set transitions and `needs_reconcile`, weekly digest cron, Svix-verified webhooks, owner-only admin API, local email previews.

### Phase 5 — analytics, ads, marketing — PASS (off by default)
Consent-gated GA4 (TCF CMP or basic banner) with allow-listed non-PII events; AdSense off/verify/live with build-time gates, `ads.txt` only for valid IDs, reserved slot away from copy/download; Search Console verification tag; marketing workspace (`marketing/`), UTM helper, owner guides.

### Phase 6 — hardening, CI, docs — PASS locally
Clean-install `npm run check` green; CI workflow; optional manual, environment-protected deploy-notify workflow; Lighthouse lab runs; `release:check`; guides in `docs/owner/` (CMS, publishing, newsletter, deployment, analytics/ads, security); `GETTING_STARTED.md`.

## Content state (honest)
- Published: 5 category hubs, 6 static pages (with `[OWNER: …]` placeholders that block launch).
- Draft: 1 author profile awaiting your real details.
- Articles: **none published**. The 30-day calendar (30 titles, 90 keywords) is preserved unchanged as a backlog; articles must be researched, tested and written before publication.
- Fixtures (`fixtures/`) exist only for development and tests and are labelled everywhere.

## Security notes
- CMS transitive advisories (`npm audit` in apps/cms, 2026-12-12): tiptap/markdown-it/linkify-it (editor DoS/XSS), dompurify 2.x, zod 3 (DoS), cookie 0.5, tar (install-time) — all pinned by outstatic@2.2.5; `npm audit fix` resolves none without `--force` (which would downgrade Outstatic). Mitigation: loopback-only, owner-only editing, never deployed. Re-check on each Outstatic release.
- ESLint 9.39.5 is end-of-life upstream (dev-only; see DECISIONS T5).
- Full threat model: `docs/owner/security.md`.

## Owner-only steps
1. Replace every `[OWNER: …]` marker in `outstatic/content/pages/*.md`; complete and publish `outstatic/content/authors/editor.md` (real name, truthful bio).
2. Create the private GitHub repo, push this project, create the GitHub OAuth app and `apps/cms/.env.local`; run the round-trip test (`docs/owner/cms-setup.md`).
3. Research, test and publish real articles (`docs/owner/publishing-workflow.md`).
4. Decide the production origin; connect Cloudflare Pages; custom domain (`docs/owner/deployment.md`).
5. Newsletter: Resend domain verification, segment/topic, Turnstile, Worker secrets, authorised live test (`docs/owner/newsletter-setup.md`).
6. Search Console, GA4 + CMP; AdSense application when content is ready (`docs/owner/analytics-ads.md`).

## Next steps for a future session
- Run the CMS round-trip once OAuth is configured and record it here.
- Re-run Lighthouse and the release check against the deployed site.
- Optional: dark colour scheme, per-category Pinterest image templates, a GitHub-hosted skill repository template.
