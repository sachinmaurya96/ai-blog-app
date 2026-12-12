---
name: build-publishing-platform
description: Orchestrate the full project build or resume a phased implementation.
---

# Build Publishing Platform

## Workflow
Read CLAUDE.md, MASTER_PROMPT.md, docs/01-architecture.md, docs/02-build-roadmap.md and docs/09-acceptance-tests.md. Inspect repository and installed versions. Create status and decisions files. Execute phases in order; load each relevant skill only when needed. Run actual checks and fix errors. Continue local tasks when external credentials are missing. Preserve owner-only gates.

## Guardrails
Follow root CLAUDE.md. Verify current official APIs and installed versions; use local mock fixtures for unconfigured providers. Preserve all user files and require explicit authorization for real deployment, mail, purchases, external publishing and ad activation.

## Acceptance gate
Every phase has evidence or an explicit blocker; no external mutations without permission.

Update IMPLEMENTATION_STATUS.md with files changed, actual commands/results, unresolved blockers and next steps.
