---
name: accessibility
description: Audit and fix WCAG-oriented responsive interaction and content accessibility.
---

# Accessibility

## Workflow
Read docs/03-design-system.md. Test semantics, heading order, accessible names, focus, keyboard, skip links, modal behavior if any, target sizes, error messages, alt text, contrast, reduced motion and 200% zoom. Use axe plus manual checks. Fix root cause, not test exclusions.

## Guardrails
Follow root CLAUDE.md. Verify current official APIs and installed versions; use local mock fixtures for unconfigured providers. Preserve all user files and require explicit authorization for real deployment, mail, purchases, external publishing and ad activation.

## Acceptance gate
No serious/critical automated violations on main routes; documented manual checks.

Update IMPLEMENTATION_STATUS.md with files changed, actual commands/results, unresolved blockers and next steps.
