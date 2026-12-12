---
name: blog-engine
description: Implement content loading, public routes, Markdown rendering, prompt blocks and skill downloads.
---

# Blog Engine

## Workflow
Read docs/01-architecture.md and docs/04-cms-content-contract.md. Normalize native files with strict schema; validate slugs/refs, filter drafts and future dates before static params. Sanitize Markdown, whitelist blocks, disable arbitrary MDX code. Render category/author/related pages, copy and download interactions. Generate actual size and link paths; test unsafe inputs.

## Guardrails
Follow root CLAUDE.md. Verify current official APIs and installed versions; use local mock fixtures for unconfigured providers. Preserve all user files and require explicit authorization for real deployment, mail, purchases, external publishing and ad activation.

## Acceptance gate
Published deep routes work without JS; no draft content/assets or executable user content in output.

Update IMPLEMENTATION_STATUS.md with files changed, actual commands/results, unresolved blockers and next steps.
