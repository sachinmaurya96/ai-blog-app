---
title: Soft window light portrait prompts
status: published
slug: soft-window-light-portraits
fixture: true
publishedAt: 2026-12-08T09:00:00.000Z
description: A walkthrough of how window light, lens choice and restraint shape a natural portrait prompt, with three variations and the details models tend to get wrong.
category: photography
authorSlug: fixture-editor
tags:
  - label: portrait
    value: portrait
  - label: lighting
    value: lighting
  - label: window light
    value: window-light
coverImage: /media/fixtures/portrait-window-light.jpg
coverAlt: Abstract placeholder of a figure lit by a diagonal beam of warm window light
coverCaption: Illustrative placeholder image (fixture) — not an AI result.
featured: true
primaryKeyword: window light portrait prompt
secondaryKeywords:
  - label: soft light portrait
    value: soft-light-portrait
---

A good window light portrait prompt describes the light before it describes the person. Window light is soft because the window is large relative to the subject, and it falls off quickly across the face — that gradient is what makes a portrait feel calm and dimensional.

## Why window light works

Large, directional light wraps around the nearest side of the face and leaves the far side in gentle shadow. Prompts that only say "soft lighting" often produce flat, evenly lit faces. Naming the window, its side and the time of day gives the model a physical setup to imitate.

## The base prompt

```prompt
title: Base window light portrait
notes: Replace the subject description; keep the light and lens wording.
---
Portrait of a person in their thirties seated beside a tall north-facing window, soft overcast daylight falling from camera left, gentle shadow on the far cheek, 85mm lens, shallow depth of field, neutral wall behind, natural skin texture, muted warm palette
```

The lens and depth of field matter as much as the light. An 85mm focal length keeps facial proportions natural; wider lenses exaggerate the nose and forehead when the camera is close.

![Abstract placeholder showing two portrait crops side by side](/media/fixtures/photo-restoration.jpg "Placeholder figure (fixture). A real article would compare actual outputs here.")

## Three variations

| Variation | Change | What it tests |
| --- | --- | --- |
| Rim light | Window behind the subject | Separation from the background |
| Golden hour | Low warm sun through the window | Colour temperature control |
| Reflector fill | Add a white reflector on the right | Shadow depth |

```prompt
title: Golden hour variation
---
Portrait of a person seated beside a west-facing window at golden hour, low warm sunlight raking across the face from camera left, soft fill from a white wall, 85mm lens, f/2, warm amber palette, natural skin texture
```

### Keeping skin natural

Ask for natural skin texture explicitly. Without it, many models smooth skin until it looks retouched. Avoid stacking beauty adjectives — they push results toward the same over-processed look.

## Limitations

Hands near the face and reflections in the window are common failure points. Check eyes for mismatched catchlights, which reveal inconsistent light sources.

For related techniques, see [restoring faded family photographs](/blog/restoring-faded-family-photos/) and the [photography category](/prompts/photography/).
