---
title: What goes inside a SKILL.md file
status: published
slug: what-goes-inside-a-skill-md
fixture: true
publishedAt: 2026-10-24T09:00:00.000Z
description: An annotated look at the parts of a skill folder — frontmatter, instructions and supporting files — used here to test code blocks and long technical articles.
category: ai-skills
authorSlug: fixture-editor
tags:
  - label: skills
    value: skills
  - label: claude
    value: claude
coverImage: /media/fixtures/skill-md-anatomy.jpg
coverAlt: Abstract placeholder of a document page with highlighted header lines
coverCaption: Illustrative placeholder image (fixture) — not an AI result.
primaryKeyword: SKILL.md
---

A skill is a folder. The SKILL.md file at its root starts with YAML frontmatter that names the skill and describes when to use it, followed by the instructions themselves.

## A minimal example

```markdown
---
name: product-photo-prompts
description: Writes product photography prompts that preserve the real product.
---

# Product photo prompts

1. Ask for the product reference image.
2. Describe the light before the background.
```

## Keep instructions concrete

Numbered steps and checklists are easier for a model to follow than long paragraphs. Supporting files, such as examples, can sit next to SKILL.md in the same folder.

Downloadable examples are in the [skills library](/skills/).
