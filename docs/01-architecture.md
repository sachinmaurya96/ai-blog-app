# Architecture and boundaries

## Repository layout (target)
```
apps/web/                 Next.js static public app
apps/cms/                 standalone self-hosted Outstatic (Node runtime)
apps/newsletter/          optional Cloudflare Worker + private DO
packages/content/         schema, adapters, routing, renderer helpers
packages/config/          shared public config and design tokens only
outstatic/content/        CMS-managed files and schema (confirm actual layout)
media/                    CMS originals or actual configured upload path
content-plan/             editorial backlog; never build into public output
scripts/                  validate, stage-media, seo-audit, index, release
.github/workflows/        CI and optional gated production notification
```
Choose a single private GitHub repository with CMS write access and hosting read access; use a staging repository/branch for first round-trip. Outstatic's native schema metadata and media locations may differ by version: capture real sample files and adapt, not hand-invent them. Resolve paths from repo root with explicit allowlist. Do not pass OST_MONOREPO_PATH unless required by the actual content placement; test against real standalone setup. Preserve Outstatic-generated metadata and schema files.

## Data flow
Owner logs into local CMS -> edits content -> Outstatic commits to selected Git branch -> CI validates pinned checkout -> build-time adapter filters published/indexable documents -> Sharp image derivatives and public HTML -> Pagefind indexes exported HTML -> Pages serves `out`. Failed builds leave previous deployed version intact. Production newsletter event is separate from Git commit: verified live deployment and manifest -> owner review/optional automatic trigger -> Resend broadcast. A rebuild, draft, edit or rollback is not a new-post event.

## Static vs runtime
Next static export uses generateStaticParams for finite routes and generateMetadata at build. No server actions, request-dependent cookies, ISR, dynamic route handlers or native Next image optimization in public app. Generate sitemap, robots, RSS, manifest and redirects during build using compatible static routes or post-build scripts. Newsletter fetches separate API origin with restricted CORS or Pages proxy; no secrets in web app. CMS requires Node runtime for OAuth; run on localhost (port 3001) using official compatible starter, separate from web (3000). Worker dev on 8787. Use actual callback URL for chosen port. Remote CMS optional after security/hosting verification, never expose by default.

## Storage decisions
Content, schemas and public assets in Git. Resend owns contact list, subscription preferences and campaign analytics. Optional Cloudflare SQLite-backed Durable Object stores private expiring nonce state, rate counters and non-PII campaign IDs/statuses; it is a small operational datastore, not a blog database. Pending email address may be needed for confirmation: encrypt at rest with versioned server-only key, expire/delete promptly; avoid storing when an equivalent secure design is verified. Strict zero persistence mode uses a confirmed-signup provider form and manual broadcasts, disables custom automatic send. No storing PII in public manifests, analytics, Git or CI artifacts.

## Config and limits
Site URL and brand are configurable, not assumed owned. Preview noindex at HTML/header and access protection where available; production canonical host enforced at edge. Review provider free limits, commercial terms and overage controls, especially image builds, Pages file counts, Worker/DO operations, Resend marketing and transactional quotas and Git repository growth. Fail closed when budget/safety guard fails. A domain renewal, verified sender, and paid capacity may cost money. Vercel Hobby is not the monetized public host.

## Public routes
`/`, `/blog/`, `/blog/[slug]/`, `/prompts/`, `/prompts/[category]/`, `/skills/`, `/skills/[slug]/`, `/author/[slug]/`, `/search/`, `/about/`, `/contact/`, `/privacy-policy/`, `/terms/`, `/disclaimer/`, `/editorial-policy/`, `/newsletter/`, `/newsletter/confirm/`, `/404.html`, `/sitemap.xml`, `/robots.txt`, `/rss.xml`, `/ads.txt` only when valid. Add pagination with static pages if useful; do not index thin tag/filter pages. No `/admin` on public site; CMS separate. Search and confirmation pages noindex. Use one trailing-slash policy and test redirects.
