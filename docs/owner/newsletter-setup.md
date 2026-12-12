# Newsletter setup (Resend + Cloudflare Worker)

Default state: `EMAIL_MODE=mock`, `LIVE_SEND_ALLOWED=false`, `AUTO_NOTIFY=false`, `POST_NOTIFICATIONS=false`, site `NEXT_PUBLIC_NEWSLETTER_MODE=off`. Nothing can reach a real inbox until you change these yourself.

## Architecture
- `apps/newsletter` — Cloudflare Worker with one private SQLite-backed Durable Object storing only operational state: encrypted pending sign-ups (deleted on confirmation or after 24 h), hashed rate counters, daily budgets, replay nonces, an HMAC-keyed consent log, welcome idempotency, the new-post baseline and the campaign ledger. No plaintext addresses, no content.
- Resend stores contacts, handles unsubscribes/suppression and sends broadcasts.
- The static site only calls the Worker's `/v1/subscribe`, `/v1/confirm` and `/v1/unsubscribe`.

## Local development (no accounts needed)
```bash
npm run dev:newsletter                         # wrangler dev on http://127.0.0.1:8787 (mock)
NEXT_PUBLIC_NEWSLETTER_MODE=worker NEXT_PUBLIC_NEWSLETTER_API_URL=http://127.0.0.1:8787 npm run build:fixtures
npm run serve:web   # open http://localhost:4173/newsletter/ (ALLOWED_ORIGINS includes localhost)
```
Start wrangler with `--var DEV_OUTBOX:true` to read mock emails at `GET /v1/dev/outbox` (mock mode only; impossible in live mode).

## Going live (owner steps)
1. **Resend account** — check current free-plan quotas and overage policy (resend.com/pricing). Verify your sending domain (SPF, DKIM; add DMARC). Turn off open/click tracking if you do not want it.
2. Create a **segment** (and optionally a **topic**) for the newsletter. Optional: create contact properties `consent_at`, `consent_source`, `consent_policy` and set `RESEND_CONSENT_PROPERTIES=true` (otherwise consent is recorded only in the Worker's HMAC-keyed log).
3. **Turnstile** — create a widget for your domain; site key → `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, secret → Worker secret.
4. **Worker secrets** (never in files):
   ```bash
   cd apps/newsletter
   npx wrangler secret put RESEND_API_KEY          # sending-access key
   npx wrangler secret put TURNSTILE_SECRET_KEY
   npx wrangler secret put TOKEN_SIGNING_SECRET     # openssl rand -hex 32
   npx wrangler secret put RATE_HMAC_SECRET         # openssl rand -hex 32
   npx wrangler secret put PENDING_ENCRYPTION_KEY   # openssl rand -base64 32
   npx wrangler secret put DEPLOY_EVENT_SECRET      # openssl rand -hex 32 (also a GitHub secret)
   npx wrangler secret put RESEND_WEBHOOK_SECRET    # from the Resend webhook page (whsec_…)
   npx wrangler secret put ADMIN_API_TOKEN          # openssl rand -hex 32
   ```
   Set vars in `wrangler.jsonc` (or the dashboard): `EMAIL_MODE=live`, `SITE_ORIGIN=https://your.domain`, `ALLOWED_ORIGINS=` (empty), `EMAIL_FROM`, `EMAIL_REPLY_TO`, `SENDER_POSTAL_ADDRESS`, `RESEND_SEGMENT_ID`, `RESEND_TOPIC_ID`, `OWNER_TEST_ADDRESSES`, `SIGNUPS_ENABLED=true`. Keep `LIVE_SEND_ALLOWED=false` until step 6.
5. **Deploy the Worker** — only with your explicit authorisation: `npx wrangler deploy` from `apps/newsletter`, on a route/custom domain such as `api.your.domain`. Then set `NEXT_PUBLIC_NEWSLETTER_MODE=worker` and `NEXT_PUBLIC_NEWSLETTER_API_URL=https://api.your.domain` in Pages and rebuild.
6. **One authorised end-to-end test** with your own address: subscribe → confirmation email → confirm → welcome email → one-click unsubscribe from your mail client → check the contact is unsubscribed in Resend. Record it in `IMPLEMENTATION_STATUS.md`.
7. **Campaigns** — the launch default is a weekly digest draft (cron, Mondays 09:00 UTC) awaiting approval:
   ```bash
   curl -H "Authorization: Bearer $ADMIN" https://api.your.domain/v1/admin/campaigns
   curl -X POST -H "Authorization: Bearer $ADMIN" -d '{"to":"you@your.domain","lockKey":"digest:2027-W02"}' https://api.your.domain/v1/admin/test-send
   curl -X POST -H "Authorization: Bearer $ADMIN" https://api.your.domain/v1/admin/campaigns/digest:2027-W02/approve
   ```
   Approve only after setting `LIVE_SEND_ALLOWED=true`. Each campaign is locked by key, its broadcast ID is stored before sending, and an ambiguous provider result becomes `needs_reconcile` (check the Resend dashboard, then `POST …/reconcile`) instead of being retried.
8. **Per-post notifications / automation** — optional, only after the digest works: `POST_NOTIFICATIONS=true` creates per-post drafts from verified deploy events (`.github/workflows/deploy-notify.yml`, protected `production` environment). `AUTO_NOTIFY=true` additionally sends them without approval — enable only after you have confirmed quotas and consent.

## Kill switches
`SIGNUPS_ENABLED=false` (503 on sign-up), `LIVE_SEND_ALLOWED=false` (no campaign can send), `AUTO_NOTIFY=false`, `EMAIL_MODE=mock`. The Worker stops on provider 429/quota errors and on the daily confirmation cap.

## Strict no-persistence alternative
If you do not want any app-managed state, use a provider-hosted double-opt-in form: set `NEXT_PUBLIC_NEWSLETTER_MODE=provider-form` and `NEXT_PUBLIC_NEWSLETTER_FORM_URL=<hosted form URL>`, do not deploy the Worker, and send newsletters manually from the provider dashboard. Automatic sending is unavailable in that mode.

## Data requests
Delete a subscriber in Resend. Their HMAC-keyed consent record can be removed by an operator if required; it cannot be reversed into an address.
