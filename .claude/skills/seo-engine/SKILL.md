---
name: seo-engine
description: Implement metadata, sitemap, robots, RSS, redirects, schema and technical SEO.
---

# Seo Engine

## Workflow
Read docs/05-seo-and-marketing.md. Generate static per-route metadata and absolute canonicals. Implement truthful JSON-LD and OG, valid sitemap/RSS, noindex rules, redirects. Compare HTML parser output against normalized content. Verify no duplicate URLs, preview noindex and production indexing rules.

## Guardrails
Follow root CLAUDE.md. Verify current official APIs and installed versions; use local mock fixtures for unconfigured providers. Preserve all user files and require explicit authorization for real deployment, mail, purchases, external publishing and ad activation.

## Acceptance gate
Static export audit passes canonical, sitemap, schema, metadata and link tests.

Update IMPLEMENTATION_STATUS.md with files changed, actual commands/results, unresolved blockers and next steps.
