# Deployment (Cloudflare Pages) — owner-authorised only

Nothing in this repository deploys automatically. These steps need your accounts, decisions and approval.

## Before you start
- Read the current Cloudflare Pages limits (Free: 20,000 files, 25 MiB per file) and commercial terms. A typical build here is a few hundred files.
- Confirm you own the domain you plan to use (`prompts.browserailab.com` only if you control `browserailab.com`). Do not assume a `pages.dev` subdomain is eligible for AdSense.
- `npm run release:check` lists everything still blocking launch.

## Pages project
Cloudflare dashboard → Workers & Pages → Create → Pages → Connect to Git → select the repository.

| Setting | Value |
|---|---|
| Production branch | `main` |
| Build command | `npm ci && npm run build:web` |
| Build output directory | `apps/web/out` |
| Root directory | *(repository root)* |
| Environment variables | `NODE_VERSION=24`, `NEXT_PUBLIC_SITE_URL=https://your.domain`, plus the public values from `apps/web/.env.example` |

`scripts/build-web.ts` reads `CF_PAGES_BRANCH`: `main` builds as production (indexable), every other branch as preview (`noindex`, robots disallow). `pages.dev` hostnames always receive `X-Robots-Tag: noindex` from `_headers`. Set `PRODUCTION_BRANCH` if you use a different branch name.

Only `NEXT_PUBLIC_*` values belong here. Never add Resend, GitHub or Worker secrets to Pages.

## Custom domain and DNS
Pages → Custom domains → add `your.domain`. Cloudflare creates the DNS record if the zone is on Cloudflare; otherwise add the CNAME it shows. Check HTTPS, then that `http://` and `www` variants redirect to the canonical host (Cloudflare Redirect Rules, if needed).

## Verify the live site
```bash
curl -sI https://your.domain/ | grep -i -E 'content-security|x-robots'   # no noindex on the custom domain
curl -s https://your.domain/robots.txt
curl -s https://your.domain/sitemap.xml | head
curl -s https://your.domain/release-manifest.json | head -c 300
curl -s -o /dev/null -w '%{http_code}\n' https://your.domain/does-not-exist/   # 404
```
Then open the home, an article, a category and the 404 page on a phone; test search, copy and download.

## Rollback
Pages → Deployments → choose the previous successful deployment → *Rollback to this deployment*. Or revert the reviewed commit on `main`. Neither action sends newsletters (campaigns are keyed by stable post ID, not by deploy).

## CI
`.github/workflows/ci.yml` runs lint, types, unit and e2e tests, both builds, the SEO audit, the CMS build and the Worker bundle check on every push and pull request. It has read-only permissions and no deploy step. Protect `main` so CI must pass before merging.

## Newsletter Worker
Deployed separately: see `docs/owner/newsletter-setup.md`.
