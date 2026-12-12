# Creative Resource Library — Claude Code implementation kit
Version 1.0 | 2026-12-12 | Instructions, not a built application

## Start in VS Code
1. Extract this ZIP into a new empty project directory. Open the extracted `claude-outstatic-blog-kit` folder itself in VS Code, including hidden `.claude` directory.
2. Install/sign in to Claude Code in VS Code (or use `claude` from the integrated terminal). Install a supported Node LTS, npm, and Git. Check `node -v`, `npm -v`, `git --version`.
3. Open `MASTER_PROMPT.md`, copy the entire prompt into Claude Code. Allow only necessary local file and command permissions. Do not enable permission bypass.
4. Claude must implement the files in this workspace, not merely describe them. Keep this kit under version control. Do not run a scaffold in the nonempty root with a force flag; initialize `apps/web` and `apps/cms` separately.
5. Follow `docs/08-owner-setup.md` when Claude reports external credentials are needed. Never paste secrets into chat or commit them. Do not expose a local CMS to the internet.
6. Use `/build-publishing-platform` to start or resume work, `/review-release` before publishing and `/publish-article` for each real article. Skills reside in `.claude/skills/<name>/SKILL.md`.

## What this builds
A premium editorial Next.js blog for AI photography, product images, creative design, 3D prompts and downloadable skills. A separate local Outstatic dashboard edits GitHub-backed Markdown/MDX. The public site is static on Cloudflare Pages; private newsletter endpoints use a separate Worker if enabled. No blog database, custom rich text editor, paid CMS or public user accounts.

## Key decisions
- Brand placeholder: PromptLab; suggested canonical domain `https://prompts.browserailab.com` only if you own it. Use a local placeholder until verified. AdSense site approval may require the registrable domain and cooperation with its owner.
- Free-tier-first, not a promise of unlimited free service. Check provider plan terms, quotas, commercial eligibility, and domain renewal costs before enabling external services. Avoid Vercel Hobby for monetized use.
- Resend manages contacts and broadcasts. To support secure custom double opt-in and safe automatic mail, an optional Cloudflare Worker uses a small private SQLite-backed Durable Object for operational state, not blog content. If absolutely no app-managed persistence is acceptable, switch to a provider-managed double-opt-in signup form and manual newsletters; do not fake reliable automated sending without durable state.
- CMS local-first. Remote dashboard deployment is optional, not a prerequisite. Production requires your GitHub OAuth configuration, domain/DNS access, verified sender and AdSense approval. No credentials are included.
- Preserve the earlier 30-day content calendar (30 titles, 90 candidate keywords). No fabricated search volumes, prompt test results, customer reviews, analytics or revenue claims.

## Read order
`CLAUDE.md` → `MASTER_PROMPT.md` → `docs/01-architecture.md` → `docs/02-build-roadmap.md` → domain-specific docs and skills. `content-plan/30-day-keywords.csv` and `content-plan/article-briefs.md` are editorial inputs, not posts to mass-publish. `templates/` contains illustrative configuration and data contracts; Claude must adapt to pinned installed versions, never blindly copy them as working provider config.

## Completion
Local build and tests must pass. Live OAuth, hosting, mail and AdSense cannot be marked verified until real owner configuration and smoke tests succeed. See `docs/09-acceptance-tests.md` and the generated `IMPLEMENTATION_STATUS.md` during implementation.
