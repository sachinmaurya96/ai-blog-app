---
name: analytics
description: Configure GA4, Search Console and meaningful non-PII event instrumentation.
---

# Analytics

## Workflow
Read docs/07-adsense-analytics.md and docs/05-seo-and-marketing.md. Respect consent, disable preview, only instrument real copy/download/confirmed events. Never send email, token or prompt contents. Provide owner setup and real data import or links to provider dashboards. Use UTM conventions.

## Guardrails
Follow root CLAUDE.md. Verify current official APIs and installed versions; use local mock fixtures for unconfigured providers. Preserve all user files and require explicit authorization for real deployment, mail, purchases, external publishing and ad activation.

## Acceptance gate
Mock event tests verify names, dedup and no PII; live analytics requires owner config.

Update IMPLEMENTATION_STATUS.md with files changed, actual commands/results, unresolved blockers and next steps.
