# Analytics, Search Console and AdSense

All three are off by default and produce **no network requests** until configured (verified by the e2e test that fails on any external request).

## Search Console
1. Verify the domain (DNS TXT record — preferred) or URL prefix. For the URL-prefix HTML tag method set `NEXT_PUBLIC_GSC_VERIFICATION` and rebuild.
2. Submit `https://your.domain/sitemap.xml`.
3. Weekly: indexed pages, impressions, clicks, CTR, position, image search. Log real numbers in `marketing/weekly-metrics.csv`; leave cells blank rather than estimate.

## Google Analytics 4
1. Create a GA4 property and web data stream; copy the `G-…` ID into `NEXT_PUBLIC_GA_ID` (production builds only — previews never load analytics).
2. Choose consent handling:
   - `NEXT_PUBLIC_CONSENT_MODE=cmp` (default): GA loads only after a Google-certified CMP reports consent through the IAB TCF v2 API. Required if you have visitors in the EEA, UK or Switzerland. Set up the CMP (e.g. Google's Privacy & messaging) yourself; without one, analytics never loads.
   - `NEXT_PUBLIC_CONSENT_MODE=basic`: the site's own accept/decline banner. It is **not** a certified CMP. Use only where that is lawful for your audience.
3. Events sent (and nothing else): `copy_prompt` (post slug, prompt id), `download_skill` (slug, version), `newsletter_confirmed` (no email, no token), `share_click` (channel, slug). Parameters are allow-listed and email-like values are rejected in code.
4. Verify with GA4 DebugView/real-time once live.

## UTM conventions
`utm_source` = platform (`pinterest`, `linkedin`, `medium`, `github`, `newsletter`), `utm_medium` = `social` | `email` | `referral`, `utm_campaign` = article slug or `digest-YYYY-Www`, optional `utm_content` = variant. Generate links with `node scripts/utm.ts <slug>`. Never put personal data in UTMs.

## AdSense
Approval is not guaranteed and there is no official post-count or traffic threshold. Apply when the site has substantial original, tested articles, complete owner details on About/Contact/Privacy, and a domain you control.

Modes (`NEXT_PUBLIC_ADS_MODE`):
- `off` — default. No ad code, no `ads.txt`.
- `verify` — adds the `google-adsense-account` meta tag and writes `ads.txt` (`google.com, pub-…, DIRECT, f08c47fec0942fa0`) on production builds. No ads are shown.
- `live` — only when **all** are true: Google approved the site, `NEXT_PUBLIC_ADS_APPROVED=true`, a valid `ca-pub-` ID, an ad unit slot ID in `NEXT_PUBLIC_ADSENSE_SLOT_ARTICLE`, a production deploy, and `NEXT_PUBLIC_CONSENT_MODE=cmp`. The build refuses any other combination.

Placement rules built into the code: one unit, only on long articles (>900 words), after the author box — never beside copy, download or share controls, never on search, 404, legal or empty pages. Space is reserved to avoid layout shift and unfilled units collapse. Live ads relax the CSP for Google ad domains (Google advises against strict allow-lists).

Never click your own ads or buy traffic. Revenue estimates, if you make any, are only `pageviews × page RPM / 1000` from your own real data.
