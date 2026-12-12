---
name: deployment
description: Prepare Cloudflare Pages, optional Worker, GitHub CI and rollback workflow.
---

# Deployment

## Workflow
Read docs/08-owner-setup.md and docs/01-architecture.md. Verify commercial eligibility and current quotas. Generate CI with least privilege, reproducible build, preview noindex and protected production environment. Validate export and deployment manifest. Document DNS/SSL, OAuth and secrets. Never deploy or push without explicit authorization.

## Guardrails
Follow root CLAUDE.md. Verify current official APIs and installed versions; use local mock fixtures for unconfigured providers. Preserve all user files and require explicit authorization for real deployment, mail, purchases, external publishing and ad activation.

## Acceptance gate
Local build/CI config validated; real deployment clearly pending owner actions.

Update IMPLEMENTATION_STATUS.md with files changed, actual commands/results, unresolved blockers and next steps.
