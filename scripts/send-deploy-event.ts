/**
 * Sends a signed deploy event to the newsletter Worker (see
 * .github/workflows/deploy-notify.yml). Requires NEWSLETTER_API_URL, SITE_URL,
 * DEPLOY_EVENT_SECRET and DEPLOY_SHA. Prints only the Worker's JSON reply.
 */
import crypto from 'node:crypto';

const required = ['NEWSLETTER_API_URL', 'SITE_URL', 'DEPLOY_EVENT_SECRET', 'DEPLOY_SHA'] as const;
const missing = required.filter((k) => !process.env[k]);
if (missing.length) {
  console.error(`Missing: ${missing.join(', ')}`);
  process.exit(1);
}
const body = JSON.stringify({
  project: process.env.EXPECTED_PROJECT ?? 'promptlab',
  branch: 'main',
  sha: process.env.DEPLOY_SHA,
  siteUrl: process.env.SITE_URL!.replace(/\/+$/, ''),
});
const ts = Math.floor(Date.now() / 1000);
const nonce = crypto.randomBytes(18).toString('base64url');
const sig = crypto.createHmac('sha256', process.env.DEPLOY_EVENT_SECRET!).update(`${ts}.${nonce}.${body}`).digest('hex');
const res = await fetch(`${process.env.NEWSLETTER_API_URL!.replace(/\/+$/, '')}/v1/deploy-event`, {
  method: 'POST',
  headers: {
    'content-type': 'application/json',
    'x-promptlab-timestamp': String(ts),
    'x-promptlab-nonce': nonce,
    'x-promptlab-signature': `sha256=${sig}`,
  },
  body,
});
console.log(res.status, await res.text());
process.exit(res.ok || res.status === 202 ? 0 : 1);
