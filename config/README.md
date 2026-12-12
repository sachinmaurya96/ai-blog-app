# Repository configuration

## redirects.json

Reviewed list of moved URLs. Each entry:

```json
{ "from": "/blog/old-slug/", "to": "/blog/new-slug/", "status": 301, "reason": "Renamed for clarity", "date": "2026-12-12" }
```

Rules enforced by `npm run validate:content` and the build:

- `from` and `to` are site-relative with a trailing slash.
- `to` must be a live page; no chains (A → B → C), loops or self-redirects.
- Never redirect to the homepage. If a deleted resource has no relevant successor, do not add a redirect — it returns 404.
- A redirect between two article URLs keeps the newsletter's stable post ID, so renaming a slug never re-sends an announcement.

The build turns this file into Cloudflare Pages `_redirects` rules.
