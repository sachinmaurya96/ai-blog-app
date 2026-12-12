---
title: Restoring faded family photographs with careful prompts
status: published
slug: restoring-faded-family-photos
fixture: true
publishedAt: 2026-12-03T09:00:00.000Z
updatedAt: 2026-12-09T09:00:00.000Z
description: How to ask an AI model to repair scratches, fading and colour casts in old photos without inventing faces or details that were never in the original.
category: photography
authorSlug: fixture-editor
tags:
  - label: restoration
    value: restoration
  - label: portrait
    value: portrait
coverImage: /media/fixtures/photo-restoration.jpg
coverAlt: Abstract placeholder of a faded sepia print beside a clean neutral print
coverCaption: Illustrative placeholder image (fixture) — not an AI result.
primaryKeyword: photo restoration prompt
---

The aim of restoration is to remove damage, not to redraw the photograph. The safest prompts describe the damage you can see and explicitly ask the model to preserve everything else.

## Describe the damage, not the result

List the problems: a crease across the top left, fading, a yellow cast, dust spots. Then state what must not change — faces, clothing, background objects.

```prompt
title: Conservative repair
---
Restore this scanned photograph: remove the diagonal crease and dust spots, correct the yellow colour cast, recover contrast in the shadows. Preserve every face, expression, hairstyle and background detail exactly as in the original. Do not add or sharpen detail that is not visible.
```

## Colourising is a separate step

Colourisation is interpretation. If you colourise, do it after repair and label the result as colourised when you share it.

## Check before you share

Compare the result with the original at 100% zoom. Look closely at eyes, teeth and hands, where models most often invent detail. For lighting language you can reuse, see [soft window light portrait prompts](/blog/soft-window-light-portraits/).
