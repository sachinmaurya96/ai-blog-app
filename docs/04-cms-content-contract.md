# Outstatic content contract

## Setup
Use official standalone dashboard repo or documented free self-hosted integration. Verify license, compatible release, package manager and GitHub OAuth callback. Run locally on 3001. Set OST_GITHUB_ID, OST_GITHUB_SECRET, OST_REPO_SLUG, OST_REPO_OWNER, OST_REPO_BRANCH, OST_CONTENT_PATH, OST_TOKEN_SECRET according to official version docs; generate token secret locally. No Pro key required for free mode. GitHub repo must exist and have initialized branch. Do not expose dashboard publicly. Create an actual test collection and post from dashboard, inspect output and schema, then implement adapter and confirm write/read round-trip. Create collections using supported native UI/schema workflow. Do not pretend custom fields support arbitrary nested structures or singleton editing if installed version differs; use validated flat fields and related Markdown documents. Record unsupported features with alternative.

## Collections (logical, map to real native format)
- posts: title, slug, description, status, publish date, updated date, author ref, category ref, tags, cover image, cover alt, SEO title, SEO description, canonical override (restricted), noindex, featured, primary keyword, secondary keywords, content, optional tested model/version and test date. Slug immutable after first publication unless redirect recorded.
- skills: shared fields plus version, compatible agents/tools, file path, license, install guide, last tested date, change log; ZIP or SKILL.md downloadable only under allowlisted public path.
- categories: slug, label, unique useful summary, cover optional, order. Start photography, product-design, graphic-design, 3d, ai-skills. Related topic clusters.
- authors: slug, display name, bio, verified links, optional avatar, truthful expertise. Do not expose private GitHub identity unless owner wants it.
- pages: fixed allowed legal/about/editorial slugs; reviewed Markdown. Site settings can be validated repo config, not secrets in CMS.
- prompts: initially structured article sections, not separate thin indexable pages. Add reusable collection only when truly useful.

## Normalization and rendering
Use Zod or equivalent validation with actionable file+field errors. Parse frontmatter and actual Outstatic status/date format; normalize UTC ISO timestamps. Reject duplicates, unsafe paths, invalid refs, missing required public fields, invalid canonical scheme, future publish dates if not explicitly scheduled. Filter drafts, future items, previews, fixtures before route generation, index, manifests, sitemap, RSS and related links. Published noindex remains accessible if owner intended, but exclude from sitemap/search discovery as appropriate. Private assets for drafts must not be copied into output. Markdown sanitized via safe AST/HTML allowlist, disable raw HTML/JS, arbitrary imports/expressions and dangerous links. Controlled prompt components via explicit known data blocks, not untrusted executable MDX. Fenced code blocks render as text, copy safely. Validate all image paths and alt, downloads and links.

## Editorial workflow
Draft -> test prompt/model and inspect outputs -> edit original tutorial -> SEO audit -> verify rights, image alt, internal links, canonical -> review -> publish using native CMS -> CI -> preview/deployment check -> promote. Do not notify subscribers until verified production live. Edits preserve original published date and update modified date when materially changed. On deletion choose 301 relevant successor or 410/404; never redirect everything to home. Maintain `redirects.json` with no loops/chains. Rollback Git commit only after reviewing other changes; rebuild, verify, do not re-send newsletter.

## Scheduling
Native draft status is not guaranteed scheduled publishing. Optional owner-approved workflow can promote approved scheduled documents using actual native status, UTC dates, explicit authorization and idempotent commits; verify branch protections and build trigger. If not configured, manual publish is supported and UI labels scheduling unavailable. Do not create fake schedule controls.
