# PromptLab — getting started

A static editorial library for AI creative prompts and downloadable Claude skills. Content is Markdown in Git, edited with a local Outstatic dashboard; the public site is a Next.js static export for Cloudflare Pages; the newsletter is an isolated Cloudflare Worker using Resend. Every external integration is **off or mock** until you configure it.

Progress and evidence: `IMPLEMENTATION_STATUS.md` · Choices and versions: `DECISIONS.md` · Kit instructions: `README.md`, `MASTER_PROMPT.md`.

## Requirements
Node 24 LTS (`.nvmrc`), npm 11, Git. For browser tests: `npx playwright install chromium`.

## Install
```bash
npm ci                 # web, content, config, newsletter (root lockfile)
npm run install:cms    # Outstatic dashboard (own lockfile — see DECISIONS C1)
```

## Everyday commands
| Command | What it does |
|---|---|
| `npm run dev:web:fixtures` | Dev server on http://localhost:3000 with labelled fixture content |
| `npm run dev:web` | Dev server with real content (`outstatic/content`) |
| `npm run dev:cms` | Outstatic on http://127.0.0.1:3001/outstatic (+ `/companion`) |
| `npm run dev:newsletter` | Newsletter Worker on http://127.0.0.1:8787 (mock email) |
| `npm run build:web` | Validate → media → Next export → Pagefind → output checks → `apps/web/out` |
| `npm run build:fixtures` | Same, with fixtures (never indexable) |
| `npm run serve:web` | Serve `apps/web/out` like Cloudflare Pages on http://127.0.0.1:4173 |
| `npm run validate:content` | Frontmatter, references, media, downloads, redirects, 30-day plan |
| `npm run seo:audit` | `reports/content-health.json`, `seo-report.html`, `seo-report.csv` |
| `npm run newsletter:preview` | Render real email previews into `reports/newsletter-preview/` |
| `npm run lint` · `npm run typecheck` · `npm test` | Static checks and unit tests (site + Worker) |
| `npm run test:e2e` | Fixture build + Playwright (desktop & mobile) with axe |
| `npm run check` | Everything above in order |
| `npm run release:check` | Launch-readiness gate (fails until owner steps are done) |
| `node scripts/screenshots.ts` | Screenshots at 360/390/768/1024/1440 into `reports/screenshots/` |
| `node scripts/utm.ts <slug>` | UTM links for a published article |

## Repository map
```
apps/web/            public static site (Next.js 16, Tailwind 4)
apps/cms/            local Outstatic dashboard + content health companion
apps/newsletter/     Cloudflare Worker + SQLite Durable Object (mock by default)
packages/content/    Outstatic adapter, safe Markdown, SEO checks, manifests
packages/config/     public env validation, tokens, URL helpers
outstatic/           CMS content, collection schemas, config
media/uploads/       images uploaded through the CMS (only referenced live ones are published)
skills-src/          folders packaged as skill downloads
fixtures/            labelled test content (never in production builds)
config/redirects.json  reviewed redirects → Cloudflare _redirects
scripts/             build, validation, audit, previews, release gate
docs/owner/          setup guides for you
marketing/           distribution plan and empty tracking sheets
content-plan/        the original 30-day backlog (unchanged)
```

## Your next steps
1. Replace the `[OWNER: …]` markers in `outstatic/content/pages/*.md` and complete the author profile — `npm run release:check` lists them.
2. Set up the CMS: `docs/owner/cms-setup.md`.
3. Write and publish tested articles: `docs/owner/publishing-workflow.md`.
4. When ready to launch: `docs/owner/deployment.md`, then `docs/owner/newsletter-setup.md` and `docs/owner/analytics-ads.md`.

Claude does not deploy, push, buy services, send real email or enable ads without your explicit authorisation.
