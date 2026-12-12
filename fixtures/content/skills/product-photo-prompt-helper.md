---
title: Product photo prompt helper
status: published
slug: product-photo-prompt-helper
fixture: true
publishedAt: 2026-12-05T09:00:00.000Z
description: A Claude skill that turns a product reference and marketplace rules into a lighting-first prompt plus a checklist for verifying the result.
category: ai-skills
authorSlug: fixture-editor
tags:
  - label: product
    value: product
  - label: skills
    value: skills
coverImage: /media/fixtures/skill-product-photo.jpg
coverAlt: Abstract placeholder of a product bottle under a single spotlight
coverCaption: Illustrative placeholder image (fixture) — not an AI result.
version: 0.1.0
compatibleTools:
  - label: Claude Code
    value: claude-code
license: MIT
downloadPath: fixtures/skills-src/product-photo-prompt-helper
installGuide: |
  1. Download and unzip the file.
  2. Copy the `product-photo-prompt-helper` folder into your skills directory, for example `.claude/skills/` in a project.
  3. Start a new session and ask for help writing a product photo prompt.

  ```bash
  unzip product-photo-prompt-helper-0.1.0.zip -d .claude/skills/
  ```
changelog: |
  - **0.1.0** — Initial fixture version.
---

This skill asks for the product reference first, describes light before background, and always ends with a verification checklist. It exists in fixture builds to test the download block, install guide and changelog layout.

## What it produces

A single prompt and a five-point checklist. See [clean white-background product images](/blog/clean-white-background-products/) for the reasoning behind each step.
