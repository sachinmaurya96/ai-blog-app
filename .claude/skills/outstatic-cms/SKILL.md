---
name: outstatic-cms
description: Configure the Git-backed Outstatic dashboard, collection fields and editorial workflow.
---

# Outstatic Cms

## Workflow
Read docs/04-cms-content-contract.md and docs/08-owner-setup.md. Fetch official starter/docs, verify free self-host setup and callback. Create test collection via native UI, inspect actual files, map adapter, validate round-trip. Keep local-only login and least privilege. Use custom fields only as supported. Implement honest local SEO companion rather than patching undocumented hooks.

## Guardrails
Follow root CLAUDE.md. Verify current official APIs and installed versions; use local mock fixtures for unconfigured providers. Preserve all user files and require explicit authorization for real deployment, mail, purchases, external publishing and ad activation.

## Acceptance gate
Draft and published edits round-trip through Git; live OAuth marked blocked until configured.

Update IMPLEMENTATION_STATUS.md with files changed, actual commands/results, unresolved blockers and next steps.
