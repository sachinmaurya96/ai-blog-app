---
name: image-optimization
description: Prepare media and responsive images for static hosting and Google Images.
---

# Image Optimization

## Workflow
Read docs/03-design-system.md and docs/05-seo-and-marketing.md. Verify actual CMS upload paths, only stage referenced public assets, validate MIME/dimensions/path, sanitize SVG or disallow unsafe SVG. Use Sharp build-time responsive WebP/AVIF or compatible loader, preserve source and captions, generate width/height/srcset. Do not rely on server Next optimization with static export.

## Guardrails
Follow root CLAUDE.md. Verify current official APIs and installed versions; use local mock fixtures for unconfigured providers. Preserve all user files and require explicit authorization for real deployment, mail, purchases, external publishing and ad activation.

## Acceptance gate
No draft asset leaks, broken images or oversized LCP media; measured export sizes recorded.

Update IMPLEMENTATION_STATUS.md with files changed, actual commands/results, unresolved blockers and next steps.
