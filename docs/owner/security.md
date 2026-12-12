# Security model

| Threat | Mitigation | Evidence |
|---|---|---|
| Malicious Markdown / XSS from CMS content | Raw HTML and MDX dropped; rehype-sanitize allow-list; only three known block components; `.mdx` rejected; JSON-LD escapes `<`; Pagefind excerpts reduced to `<mark>` | `tests/unit/markdown.test.ts` (script, onerror, iframe, style, svg, MDX import/expressions, form, javascript:/data:/vbscript: links) |
| Path traversal via image or download paths | Allow-listed prefixes, `resolveInside` rejects `..`, absolute, backslash, encoded and NUL paths; symlinks and >5 MB files refused in ZIPs | `tests/unit/load.test.ts` |
| Draft or fixture leakage | Drafts/future items filtered before routes, sitemap, RSS, search and media staging; stale media deleted each build; output scan for draft titles/snippets, canary text and fixture markers | `validate-output.ts`, e2e 404 for draft URL, canary search test |
| Secrets in the static site | Only `NEXT_PUBLIC_*` values reach the build; output scanned for API keys, webhook secrets, GitHub tokens, private keys and secret env names; `.env*`/`.dev.vars` git-ignored | `validate-output.ts`, `release:check` |
| CMS exposure | Dashboard binds to 127.0.0.1; companion requires the Outstatic session and rejects non-localhost Host headers (DNS rebinding); no public deployment | Local smoke test (IMPLEMENTATION_STATUS) |
| Broad GitHub OAuth scope (`repo`) | Use a dedicated editor account that collaborates only on this repo; revoke on exposure | `docs/owner/cms-setup.md` |
| Sign-up abuse / list bombing | Exact-origin CORS (no wildcard), Turnstile verified server-side, IP-hash and address-HMAC rate limits, global daily cap, 2 KB body limit, generic 202 responses | `apps/newsletter/test/newsletter.test.ts` |
| Token replay / tampering / link scanners | 256-bit random tokens stored as SHA-256, 24 h TTL, atomic one-time claim in the Durable Object, GET never changes state, token in URL fragment (not sent to servers or Referer) and stripped from history | Worker tests + browser test |
| Stored personal data | Pending addresses AES-256-GCM encrypted (versioned), deleted on confirmation or expiry; only HMACs otherwise; no PII in logs, analytics, Git or manifests | "never logs email addresses or tokens" test; wrangler dev log check |
| Forged deploy events / duplicate sends | HMAC signature over timestamp+nonce+body, 5-minute window, nonce replay store, branch/origin checks, live release manifest must match the commit; campaign lock per stable post ID; broadcast ID recorded before send; ambiguous results → `needs_reconcile`, never blind retry | Worker tests |
| Forged provider webhooks | Svix HMAC verification on the raw body, 5-minute window, event-ID de-duplication | Worker tests |
| Admin API misuse | Disabled unless `ADMIN_API_TOKEN` (≥32 chars) is set; constant-time comparison; test sends only to `OWNER_TEST_ADDRESSES`; live sending needs `LIVE_SEND_ALLOWED=true` | Worker tests |
| Clickjacking, MIME sniffing, third-party scripts | `_headers`: CSP (origins added only for enabled integrations), `frame-ancestors 'none'`, `X-Frame-Options: DENY`, `nosniff`, strict referrer, permissions policy | `tests/unit/config.test.ts`, e2e header test |
| Dependency risk | Exact pins, lockfiles, `npm audit` (root: 0). CMS: 12 transitive advisories pinned by outstatic@2.2.5 — mitigated by loopback-only, owner-only use | `IMPLEMENTATION_STATUS.md` |

## Known limitations
- CSP allows `'unsafe-inline'` scripts because Next.js static export inlines bootstrap scripts (nonces need a server).
- In mock mode the Worker uses fixed development secrets; live mode refuses to start without real ones.
- The basic consent banner is not a certified CMP.

## If a credential leaks
Revoke it at the provider (GitHub OAuth secret, Resend key, Turnstile secret), set a new Worker secret with `wrangler secret put`, and check the provider's audit log. Rotating `PENDING_ENCRYPTION_KEY` invalidates pending confirmations and unsubscribe links in welcome emails (broadcast unsubscribe links are provider-managed and unaffected).
