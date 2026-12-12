# Decisions

Each entry: date · decision · version/source · reason · alternative · consequence. Versions were checked against the npm registry and the installed packages on 2026-12-12.

## Toolchain

| # | Decision | Version / source | Reason | Alternative considered | Consequence |
|---|---|---|---|---|---|
| D1 | Node 24 LTS, npm workspaces, single root lockfile for web/content/config/newsletter | Node 24.13.0, npm 11.6.2 (`.nvmrc`, `engines`) | Installed LTS; Node 24 runs `.ts` scripts natively (type stripping) so scripts need no `tsx` | pnpm/yarn | `npm ci` from a clean checkout; scripts use only erasable TS syntax (`erasableSyntaxOnly`) |
| D2 | Next.js 16.5.1 App Router with `output: 'export'`, `trailingSlash: true`, `images.unoptimized` | next 16.5.1; `node_modules/next/dist/docs/app/guides/static-exports.md` | Static HTML for Cloudflare Pages; no server runtime | Astro, Eleventy | No server actions, middleware, ISR, cookies or Next image optimisation in the public app |
| D3 | React 19.3.1, Tailwind CSS 4.3.5 (CSS-first `@theme` tokens), no UI kit | npm registry | Token-driven CSS, tiny runtime | CSS modules only | Tokens mirrored in `packages/config/src/tokens.ts`, checked by a unit test |
| D4 | TypeScript **6.0.3**, not 7.0.2 | `typescript-eslint@8.75.0` and `eslint-config-next@16.5.1` peer `typescript <6.1.0` | Newest version supported by the lint toolchain | TS 7 (native) | Upgrade when typescript-eslint supports TS 7 |
| D5 | ESLint **9.39.5** (flagged end-of-life by npm) | `eslint-plugin-react`, `-jsx-a11y`, `-import` peers allow `eslint ≤9` | Keeps Next's official config including `jsx-a11y` | ESLint 10 without jsx-a11y | Dev-only tool, never shipped; revisit when plugins accept ESLint 10 |
| D6 | Vitest 5.1.2 for unit tests; Playwright 1.66.0 + @axe-core/playwright 4.14.1 for e2e/a11y | npm registry | Deterministic local tests, real browser checks | Jest | Chromium-only locally (`npx playwright install chromium`) |
| D7 | Worker logic tested in Node against `node:sqlite` behind the same `sql.exec` interface as Durable Objects | `@cloudflare/vitest-pool-workers@0.23.0` requires vitest ^4 and bundles an alpha miniflare | Avoids a second vitest major and an alpha runtime | vitest-pool-workers | Real SQL semantics in tests; bundle validated separately with `wrangler deploy --dry-run` |

## Content and CMS

| # | Decision | Version / source | Reason | Alternative | Consequence |
|---|---|---|---|---|---|
| C1 | Outstatic **2.2.5** in a separate local app `apps/cms` with **its own lockfile** | `outstatic@2.2.5` peers `tailwindcss 4.1.10` (exact), `next ^15 \|\| ^16`; starter: github.com/outstatic/outstatic-dashboard | Exact Tailwind peer conflicts with the web app; isolates the CMS's large dependency tree (AI SDK, TipTap) from the public build | Same workspace | `npm run install:cms` installs it; root `npm ci` does not |
| C2 | Outstatic licence is FSL-1.1-ALv2 | `node_modules/outstatic/license.md` | Internal use for this site is permitted; offering it as a competing commercial CMS is not | — | Owner should read the licence before any commercial redistribution |
| C3 | Self-hosted GitHub OAuth mode (`OST_GITHUB_ID/SECRET`), not the hosted `OUTSTATIC_API_KEY` relay | `dist/client/client.mjs`: saving is only gated when `isHosted && !isPro` | Free, no third-party relay | Outstatic-hosted auth | Owner creates a GitHub OAuth app; callback `http://localhost:3001/api/outstatic/callback` (`${origin}${basePath}/api/outstatic/callback` in `dist/index.mjs`) |
| C4 | OAuth scopes are `read:user,user:email,repo` (hard-coded in `dist/index.mjs`) | outstatic 2.2.5 source | Not configurable | GitHub App (not supported by Outstatic) | `repo` grants access to every repo the user can access → recommend a dedicated GitHub account that only collaborates on the site repo (see `docs/owner/cms-setup.md`) |
| C5 | Content format verified from package source, not invented | `dist/client/client.mjs` (`yaml` stringify, `collections.json`, `<col>/schema.json`, `config.json`, `media/media.json`, `metadata.json`) | Kit requires real format | Hand-made format | Live round-trip still **BLOCKED** until OAuth is configured; fixtures follow the verified shape |
| C6 | Built-in fields are only `title, status, author, slug, publishedAt, content`; everything else is a custom field in `schema.json` | same | Description/cover/SEO fields must be custom fields | — | `scripts/outstatic-collections.ts` generates the schema files; a unit test keeps them equal to the Zod schemas |
| C7 | The public author comes from an explicit `authorSlug` field; Outstatic's `author {name, picture}` (GitHub identity) is ignored | kit: "do not expose private GitHub identity" | Privacy | Use Outstatic author | Authors collection holds truthful public profiles |
| C8 | `.mdx` documents are rejected; Markdown is rendered through remark → rehype-sanitize allow-list → known React blocks | kit non-negotiable | Never execute CMS-authored MDX/JS | MDX runtime | Prompt blocks use ```` ```prompt ```` fences with optional `title/model/tested/notes` header lines |
| C9 | Future-dated *published* documents fail validation | kit: scheduling not native | No fake scheduling | Silent exclusion | Owner keeps work as draft until ready; scheduling marked unavailable |
| C10 | Media uploads go to `media/uploads/` (repo) served as `/media/uploads/…` in content (`OST_REPO_MEDIA_PATH` / `OST_PUBLIC_MEDIA_PATH`, also `outstatic/config.json`) | outstatic 2.2.5 env/config keys | Build stages only referenced live assets | Upload straight into `public/` | Drafts' images can never reach the export; Sharp derivatives in `public/media/img/` (git-ignored) |
| C11 | Empty collections: routes emit one `__none__` sentinel param, the build deletes it | `next/dist/build/index.js` throws for empty `generateStaticParams` with `output: export` | Production starts with zero published posts | Fake placeholder posts | Output validator fails if any sentinel path remains |

## Hosting, SEO, integrations

| # | Decision | Source | Reason | Consequence |
|---|---|---|---|---|
| H1 | Cloudflare Pages static hosting; `_headers` (CSP etc.) and `_redirects` generated at build | developers.cloudflare.com/pages/configuration/headers (100 rules, 2,000 chars/line, `https://:project.pages.dev/*` host rules), /redirects (301/302/303/307/308 only), /platform/limits (20,000 files, 25 MiB/file on Free) | Free static hosting; Vercel Hobby excluded for monetised use | Deleted content 404s (Pages has no 410); pages.dev hosts always `X-Robots-Tag: noindex` |
| H2 | CSP keeps `'unsafe-inline'` for scripts | Next static export inlines bootstrap scripts; nonces need a server | Required for hydration | Mitigated by sanitised content; third-party origins added only for enabled integrations |
| H3 | Pagefind 1.6.0 builds the search index after export; loaded only on `/search/` | pagefind.app/docs | No server search | Needs `'wasm-unsafe-eval'` in CSP |
| H4 | Analytics (GA4) loads only after consent and only in production; `cmp` mode requires an IAB TCF v2 CMP, `basic` mode uses our banner (not a certified CMP) | docs/07 | Fail closed | Live ads require `NEXT_PUBLIC_CONSENT_MODE=cmp` |
| H5 | Ads `off|verify|live`; live needs approval flag + valid `ca-pub-` ID + slot ID + production + CMP | docs/07 | Never simulate approval | `ads.txt` written only for a valid ID in verify/live production builds |
| H6 | Resend via REST (`/emails` with `Idempotency-Key`, `/contacts/{id|email}`, segments + topics, `/broadcasts`, `/broadcasts/{id}/send`, `{{{RESEND_UNSUBSCRIBE_URL}}}`) | resend.com/docs (fetched 2026-12-12; "Audiences are now called Segments") | No SDK needed in the Worker | Broadcast creation has no idempotency key → our ledger stores broadcast IDs before sending |

## Newsletter

| # | Decision | Source | Reason | Consequence |
|---|---|---|---|---|
| N1 | Mode A (Worker + one SQLite-backed Durable Object) implemented; Mode B (`provider-form`) available as a site setting; Mode C (mock) is the default | docs/06 | Secure custom double opt-in and safe automation need durable operational state | DO stores no content and no plaintext addresses |
| N2 | Durable Object accessed via a single allow-listed RPC method `invoke(method, args)` | Workers RPC (compat date 2026-12-01) | One code path for Worker and tests | Only store methods in `STORE_METHODS` are callable |
| N3 | Launch default: weekly digest draft (cron Mon 09:00 UTC) awaiting owner approval; per-post drafts only with `POST_NOTIFICATIONS=true`; sending without approval only with `AUTO_NOTIFY=true` **and** `LIVE_SEND_ALLOWED=true` **and** `EMAIL_MODE=live` | content-plan/publishing-checklist.md | Avoid duplicate/unwanted mail | Manual approval through `/v1/admin/*` or the Resend dashboard |
| N4 | No recipient-count control is offered | Resend broadcasts go to a whole segment; count is not verifiable without extra API use | No fake controls | Volume governed by the segment and kill switches |
| N5 | Unsubscribe: broadcasts use `{{{RESEND_UNSUBSCRIBE_URL}}}`; the welcome email uses a signed token with RFC 8058 `List-Unsubscribe` + `List-Unsubscribe-Post` | Resend docs, RFC 8058 | Provider-managed suppression plus one-click | Rotating `PENDING_ENCRYPTION_KEY` invalidates welcome-email unsubscribe links |
| N6 | Consent proof: optional Resend contact properties (`RESEND_CONSENT_PROPERTIES=true`), always an HMAC-keyed record in the DO | docs/06 | Properties must be created in Resend first | Owner step documented |
| N7 | Dev-only `GET /v1/dev/outbox` requires `EMAIL_MODE=mock` and `DEV_OUTBOX=true` | — | Lets the full flow be exercised locally | Cannot be enabled in live mode |

## Build reproducibility

| # | Decision | Reason | Consequence |
|---|---|---|---|
| R1 | Fixture images and derived media are generated (git-ignored), not committed | Deterministic from code; avoids binary churn | `build:fixtures`, `media:prepare` and the unit-test global setup create them on demand |
| R2 | Lighthouse run through `npx lighthouse@13.8.0`, not a dependency | Avoid unnecessary packages | Results in `reports/lighthouse/SUMMARY.md` |
| R3 | GitHub Actions pinned to current majors (`checkout@v7`, `setup-node@v7`, `upload-artifact@v7`), read-only permissions, no deploy step | Least privilege | Pages builds through its own Git integration |
