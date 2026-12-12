---
name: security
description: Review secrets, OAuth, content rendering, privacy, Worker endpoints and release permissions.
---

# Security

## Workflow
Read docs/01-architecture.md, docs/04-cms-content-contract.md and docs/06-newsletter.md. Threat-model GitHub OAuth, malicious Markdown, path traversal, XSS, CSRF, CORS, replay, email abuse, webhook verification, secret leakage and dependency risks. Validate server-side and least privilege. Keep dashboard loopback. Redact sensitive logs. Fail closed and test attack cases.

## Guardrails
Follow root CLAUDE.md. Verify current official APIs and installed versions; use local mock fixtures for unconfigured providers. Preserve all user files and require explicit authorization for real deployment, mail, purchases, external publishing and ad activation.

## Acceptance gate
No secrets in Git/build; malicious fixtures rejected; auth and replay gates verified.

Update IMPLEMENTATION_STATUS.md with files changed, actual commands/results, unresolved blockers and next steps.
