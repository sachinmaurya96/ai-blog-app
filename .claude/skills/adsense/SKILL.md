---
name: adsense
description: Add Google AdSense readiness, verification, controlled ad slots and privacy gates.
---

# Adsense

## Workflow
Read docs/07-adsense-analytics.md. Confirm current policy/domain rules, separate off/verify/live modes, validate publisher ID, generate ads.txt only with valid actual ID, consent/CMP integration. Prevent ad adjacency to copy/download and layout shifts. Never simulate approval or enable real ads during development.

## Guardrails
Follow root CLAUDE.md. Verify current official APIs and installed versions; use local mock fixtures for unconfigured providers. Preserve all user files and require explicit authorization for real deployment, mail, purchases, external publishing and ad activation.

## Acceptance gate
No ad calls in off/preview/test; live mode blocked until approval and consent configured.

Update IMPLEMENTATION_STATUS.md with files changed, actual commands/results, unresolved blockers and next steps.
