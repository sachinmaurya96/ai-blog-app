---
name: newsletter
description: Implement subscription forms, secure consent, provider adapter and campaign workflow.
---

# Newsletter

## Workflow
Read docs/06-newsletter.md before coding. Default mock and manual broadcast. Implement separate Worker, Turnstile, rate limits, opaque one-time confirmation, replay-safe DO, provider suppression, welcome/digest. Verify exact Resend API. Build kill switches and durable campaign ledger; optional auto-send only after verified deployed release. Strict no-persistence fallback uses provider-managed confirmed signup and manual broadcasts.

## Guardrails
Follow root CLAUDE.md. Verify current official APIs and installed versions; use local mock fixtures for unconfigured providers. Preserve all user files and require explicit authorization for real deployment, mail, purchases, external publishing and ad activation.

## Acceptance gate
Mock tests pass for replay, quota, failure and duplicate sends; real email requires owner authorization.

Update IMPLEMENTATION_STATUS.md with files changed, actual commands/results, unresolved blockers and next steps.
