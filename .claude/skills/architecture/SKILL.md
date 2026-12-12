---
name: architecture
description: Design or change the workspace architecture, runtime boundaries and dependency decisions.
---

# Architecture

## Workflow
Read docs/01-architecture.md and docs/02-build-roadmap.md. Verify static export support, workspace and Node versions. Keep CMS Node runtime, public static site and optional Worker separate. Pin dependencies; record alternatives and costs. Never introduce a blog database or runtime API into static Next export.

## Guardrails
Follow root CLAUDE.md. Verify current official APIs and installed versions; use local mock fixtures for unconfigured providers. Preserve all user files and require explicit authorization for real deployment, mail, purchases, external publishing and ad activation.

## Acceptance gate
Clean install and public static build; secrets and CMS runtime excluded.

Update IMPLEMENTATION_STATUS.md with files changed, actual commands/results, unresolved blockers and next steps.
