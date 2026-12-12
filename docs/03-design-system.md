# Art direction — quiet, premium editorial library

The product should feel like a curated photography/design journal, not a generic AI SaaS template. Name placeholder PromptLab, simple wordmark, no invented logo/trust metrics. Visual hierarchy from type, composition and real images, not effects.

## Tokens
Background #FAF9F6; surface #FFFFFF; ink #202124; muted #626871; accent #346859; accent-hover #254D42; line #E5E3DD; error #A32929; focus #2465C5. Verify contrast on actual combinations (AA 4.5:1 body, 3:1 large text/UI where applicable). Use CSS variables. Spacing 4/8/12/16/24/32/48/64/96; max content 1240px; article measure 680–740px (~65–75 chars); border 1px; radius 8–12px; subtle shadows only where meaningful. Fonts: local/system sans for UI; Georgia or licensed self-hosted Lora for headings. Do not download proprietary fonts or use remote font dependency. Fluid H1 clamp(2rem, 4vw, 3.75rem), H2 28–36px, H3 21–25px, article 17–18px line-height 1.7–1.8, UI 14–16px. Use font-display swap if self-hosted.

## Responsive layout
At 360px: 16px gutters, single column, accessible hamburger, no sidebar ads, no horizontal scroll except code blocks with clear scroll hint. At 768px: 24px gutters, 2 cards per row, collapsible TOC. At 1024+px: 32px gutters, 3 columns (featured 2/1 asymmetric only if content warrants), article content + optional 240px rail. At 1440px max 1240 container. Avoid fixed card heights that clip headings. Touch targets at least 44px recommended; visible keyboard focus; sticky header only if it doesn't obscure focus/anchors.

## Homepage
Header wordmark, Prompts, Skills, Blog, Search, newsletter entry. Hero: concise promise and one search CTA, optionally a single genuine featured image; no giant empty area. Four category links (Photography, Product design, Graphic design & 3D, AI skills). Featured resource with meaningful visual. Latest posts grid with image, label, title, description, date or reading time (computed, not invented). Skills section with compatible agent/tool and download link. Newsletter form near footer; clear privacy link and no modal takeover. Footer with navigation, editorial/privacy/contact/RSS and legitimate social profiles only.

## Article
Breadcrumb -> category -> H1 -> author/date -> cover with caption -> useful introduction -> TOC -> content. Prompt block: label, model/version if actually tested, copy button, readable wrapping monospace, image result, tips/limitations. Download block: file type, actual size/version, checksum optional, clear install instructions, no ad adjacent. Related posts from real category relationships. Mobile TOC collapsible; desktop TOC sticky only if content fits. Inline figures use intrinsic dimensions and descriptive alt; decorative images empty alt. Share controls progressive enhancement with copy-link fallback. Show copy success only after clipboard succeeds; preserve selection on failure.

## CMS companion
Use Outstatic native dashboard, not a fake WP clone. Local-only companion: latest published/draft counts from real content, content health, SEO issues grouped by severity, link checker, media budget, pending deployment/notification status only if verified; action links to actual CMS routes or local CLI reports. Do not pretend live GA4 or Resend data when unconfigured. Native Outstatic UX should not be patched without documented extension support.

## Performance / accessibility
No autoplay, parallax, animation packages or client-side router replacement. Use CSS transitions 120–200ms and reduced-motion fallback. Static HTML works with JS disabled except copy/search/newsletter interactive controls which must have fallback guidance. Loading, empty, offline, error, focus and disabled states designed. Test 360, 390, 768, 1024, 1440 widths, 200% zoom, keyboard and screen reader landmarks. Use real screenshots and fix issues.
