# CMS setup (Outstatic, local dashboard)

The dashboard runs only on your computer at `http://127.0.0.1:3001` and commits Markdown to your GitHub repository. Nothing here is deployed.

Verified against `outstatic@2.2.5` on 2026-12-12 (callback, scopes and environment keys read from the package source).

## 1. Repository
1. Create a **private** GitHub repository (drafts live in Git history).
2. Push this project to it yourself (Claude does not push). Create a `staging` branch for the first test.

## 2. Least-privilege GitHub account (recommended)
Outstatic's GitHub OAuth flow requests `read:user, user:email, repo` and the scope is not configurable. `repo` grants access to **every** repository the signed-in user can reach. To limit exposure, create a separate GitHub account used only for editing, invite it as a collaborator on this one repository, and sign in to the dashboard with that account.

## 3. GitHub OAuth app
GitHub → Settings → Developer settings → OAuth Apps → New OAuth App:
- Homepage URL: `http://localhost:3001`
- Authorization callback URL: `http://localhost:3001/api/outstatic/callback`

Copy the Client ID and generate a Client Secret.

## 4. Environment
```bash
cp apps/cms/.env.example apps/cms/.env.local   # git-ignored
openssl rand -hex 32                           # paste as OST_TOKEN_SECRET
```
Fill `OST_GITHUB_ID`, `OST_GITHUB_SECRET`, `OST_TOKEN_SECRET`, `OST_REPO_OWNER`, `OST_REPO_SLUG`, and `OST_REPO_BRANCH=staging` for the first test. Keep `OST_CONTENT_PATH=outstatic/content`, `OST_REPO_MEDIA_PATH=media/uploads/`, `OST_PUBLIC_MEDIA_PATH=/media/uploads/`. Do not set `OST_MONOREPO_PATH`.

If a secret is ever exposed, revoke it in GitHub immediately and generate a new one.

## 5. Run
```bash
npm run install:cms   # once
npm run dev:cms       # http://127.0.0.1:3001/outstatic
```
Collections (Posts, Skills, Categories, Authors, Pages) and their custom fields are already defined in `outstatic/content/*/schema.json`. When Outstatic asks which file extension to use, choose **.md** — `.mdx` files are rejected by the public site.

## 6. Round-trip test (marks the CMS gate PASS)
On the `staging` branch:
1. Create a draft post with a cover image (upload through the media library), alt text, SEO title and description, category, and `authorSlug`.
2. Confirm a commit appears on GitHub with `outstatic/content/posts/<slug>.md` and the image under `media/uploads/`.
3. `git pull`, then `npm run validate:content` — the draft must be listed as not live.
4. Edit the draft, publish it, pull again, run `npm run build:web` and check `apps/web/out/blog/<slug>/index.html`.
5. Unpublish/delete the test post and remove its image.
6. Record the result in `IMPLEMENTATION_STATUS.md`, then switch `OST_REPO_BRANCH=main`.

## Content health companion
`http://127.0.0.1:3001/companion` (requires the same GitHub session) shows the local report from `npm run build:web && npm run seo:audit` and newsletter previews from `npm run newsletter:preview`. It never shows provider statistics — use the linked dashboards for those.

## What the CMS does not do
- No scheduled publishing: future-dated published posts fail validation. Keep drafts until ready.
- No multi-user roles beyond GitHub collaborator permissions (Outstatic Pro features are not used).
- No remote dashboard: deploying it publicly needs its own OAuth app and a security review.
