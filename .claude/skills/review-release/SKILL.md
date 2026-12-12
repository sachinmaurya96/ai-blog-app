---
name: review-release
description: Run final production readiness, security, SEO and browser testing.
---

# Review Release

## Workflow
Read docs/09-acceptance-tests.md and all subsystem checklists. Run clean install, lint, typecheck, unit/e2e, static build, HTML audit and screenshot review. Use mocks for mail and ads. Inspect secret and draft leaks. Record PASS/FAIL/BLOCKED/NOT RUN, actual output and unresolved critical issues.

## Guardrails
Follow root CLAUDE.md. Verify current official APIs and installed versions; use local mock fixtures for unconfigured providers. Preserve all user files and require explicit authorization for real deployment, mail, purchases, external publishing and ad activation.

## Acceptance gate
Honest release report with exact evidence, no claimed approval or deployment without proof.

Update IMPLEMENTATION_STATUS.md with files changed, actual commands/results, unresolved blockers and next steps.
