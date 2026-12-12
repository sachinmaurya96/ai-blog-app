# Publishing workflow (one article or skill)

Follow `content-plan/publishing-checklist.md` and the `/publish-article` skill. The 30-day calendar (`content-plan/30-day-keywords.csv`) is a research backlog: publish fewer articles rather than untested ones.

## 1. Research and test (before writing)
- Check real search intent and existing results; record any volume/difficulty only from a real tool, with date and locale.
- Run every prompt on the model you will name. Keep the raw outputs and note failures.

## 2. Write in Outstatic (draft)
Fields that matter:
| Field | Notes |
|---|---|
| Title / slug | Slug cannot change after publishing without a redirect (`config/redirects.json`). |
| Description | 120–160 characters reads well in results; used on cards. |
| Category, Author slug | Must point at published Categories / Authors documents. |
| Cover image + alt | Original image you have rights to; JPEG/PNG/WebP/AVIF (no SVG). |
| Primary / secondary keywords | Used only by the local SEO report. |
| Tested model, Tested on | Required whenever the article contains prompt blocks. |

### Prompt blocks
Use a fenced code block with the language `prompt`. Optional header lines above `---`:
````markdown
```prompt
title: Studio portrait, soft key light
model: <model and version you actually used>
tested: 2026-12-10
notes: Replace the subject; keep the light wording.
---
Portrait of …
```
````
The site renders a labelled block with a copy button. Ordinary fenced code (e.g. ```` ```markdown ````) becomes a copyable code block. Raw HTML, scripts and MDX components are removed.

### Images inside the article
Upload through the media library, then `![Descriptive alt text](/media/uploads/file.jpg "Optional caption")` on its own line becomes a captioned figure with responsive AVIF/WebP.

### Internal links
Link to 2–4 genuinely related **published** pages using site paths (`/blog/slug/`, `/prompts/photography/`). Links to unpublished pages are reported as errors.

## 3. Check locally
```bash
git pull
npm run validate:content
npm run build:web && npm run seo:audit   # then open http://127.0.0.1:3001/companion
npm run serve:web                         # preview at http://127.0.0.1:4173
```
Fix every error; treat recommendations as editorial judgement, not scores.

## 4. Publish
Set status to **published** with today's date in Outstatic. Cloudflare Pages rebuilds from the commit. After it is live:
- open the URL, check title, image, prompt copy and mobile layout;
- confirm it appears in `/sitemap.xml` and `/rss.xml`;
- optionally request indexing in Search Console (no indexing-API abuse).

## 5. Promote (only after it is live)
See `docs/owner/marketing.md`. The newsletter digest picks it up through the approved campaign flow — never send manually to a list you did not collect with consent.

## Updates, deletions, rollback
- Material update: edit, set **Updated on**; the publish date stays.
- Rename: add a redirect from the old path to the new one (keeps the newsletter's stable ID).
- Delete: if there is a relevant successor, add a 301; otherwise let it 404. Never redirect to the homepage.
- Rollback: revert the reviewed Git commit, rebuild, verify. A rollback never re-sends newsletters.
