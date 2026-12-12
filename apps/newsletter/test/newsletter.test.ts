import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadConfig } from '../src/config.ts';
import { decrypt, encrypt, hmacBytes, signToken, verifyToken } from '../src/crypto.ts';
import { ProviderError } from '../src/provider.ts';
import { runCampaign, verifySvix, weeklyDigestJob } from '../src/service.ts';
import { postAnnouncement, RESEND_UNSUBSCRIBE, withUtm } from '../src/templates.ts';
import { EMAIL, harness, lastConfirmToken, manifestWith, SITE, signedDeploy, subscribeBody, type Harness } from './helpers.ts';

let h: Harness;
const fetchSpy = vi.fn(() => Promise.reject(new Error('network access is not allowed in tests')));

beforeEach(() => {
  // Mock mode must never touch the network.
  vi.stubGlobal('fetch', fetchSpy);
  h = harness();
});
afterEach(() => {
  expect(fetchSpy).not.toHaveBeenCalled();
  vi.unstubAllGlobals();
});

async function subscribeAndConfirm() {
  expect((await h.call('/v1/subscribe', { body: subscribeBody() })).status).toBe(202);
  const token = lastConfirmToken(h.provider);
  return { token, res: await h.call('/v1/confirm', { body: JSON.stringify({ token }) }) };
}

describe('subscribe', () => {
  it('accepts a valid request with a generic 202 and sends one confirmation email', async () => {
    const res = await h.call('/v1/subscribe', { body: subscribeBody() });
    expect(res.status).toBe(202);
    expect(await res.json()).toEqual({ ok: true });
    expect(res.headers.get('access-control-allow-origin')).toBe(SITE);
    const sends = h.provider.calls.filter((c) => c.op === 'sendEmail');
    expect(sends).toHaveLength(1);
    expect(sends[0]!.text).toContain(`${SITE}/newsletter/confirm/#token=`);
    expect(h.provider.contacts.size).toBe(0); // nothing subscribed before confirmation
  });

  it('rejects invalid email and missing consent', async () => {
    expect((await h.call('/v1/subscribe', { body: subscribeBody({ email: 'not-an-email' }) })).status).toBe(400);
    expect((await h.call('/v1/subscribe', { body: subscribeBody({ email: `${'a'.repeat(250)}@x.org` }) })).status).toBe(400);
    const noConsent = await h.call('/v1/subscribe', { body: subscribeBody({ consent: 'yes' }) });
    expect(noConsent.status).toBe(400);
    expect(await noConsent.json()).toEqual({ error: 'invalid', field: 'consent' });
    expect(h.provider.calls).toEqual([]);
  });

  it('rejects a failed CAPTCHA server-side', async () => {
    h.captcha.ok = false;
    expect((await h.call('/v1/subscribe', { body: subscribeBody() })).status).toBe(400);
    expect(h.provider.calls.filter((c) => c.op === 'sendEmail')).toEqual([]);
  });

  it('rejects unknown and missing origins and limits CORS to the exact site origin', async () => {
    expect((await h.call('/v1/subscribe', { body: subscribeBody(), origin: 'https://evil.example' })).status).toBe(403);
    expect((await h.call('/v1/subscribe', { body: subscribeBody(), origin: null })).status).toBe(403);
    const pre = await h.call('/v1/subscribe', { method: 'OPTIONS', origin: 'https://evil.example' });
    expect(pre.status).toBe(403);
    const ok = await h.call('/v1/subscribe', { method: 'OPTIONS' });
    expect(ok.status).toBe(204);
    expect(ok.headers.get('access-control-allow-origin')).toBe(SITE);
    expect(ok.headers.get('access-control-allow-origin')).not.toBe('*');
  });

  it('rejects oversized bodies and non-JSON content types', async () => {
    expect((await h.call('/v1/subscribe', { body: subscribeBody({ pad: 'x'.repeat(4000) }) })).status).toBe(400);
    expect((await h.call('/v1/subscribe', { body: 'email=a', headers: { 'content-type': 'application/x-www-form-urlencoded' } })).status).toBe(415);
  });

  it('rate limits by IP and silently by address', async () => {
    for (let i = 0; i < 5; i += 1) {
      await h.call('/v1/subscribe', { body: subscribeBody({ email: `r${i}@example.org` }) });
    }
    expect((await h.call('/v1/subscribe', { body: subscribeBody() })).status).toBe(429);
    // Same address from different IPs: 3 per day, then accepted silently without sending.
    const h2 = harness();
    for (let i = 0; i < 5; i += 1) {
      expect((await h2.call('/v1/subscribe', { body: subscribeBody(), ip: `198.51.100.${i}` })).status).toBe(202);
    }
    expect(h2.provider.calls.filter((c) => c.op === 'sendEmail')).toHaveLength(3);
  });

  it('does not reveal or re-send for an already subscribed address', async () => {
    await subscribeAndConfirm();
    const before = h.provider.calls.filter((c) => c.op === 'sendEmail').length;
    const res = await h.call('/v1/subscribe', { body: subscribeBody(), ip: '198.51.100.9' });
    expect(res.status).toBe(202);
    expect(h.provider.calls.filter((c) => c.op === 'sendEmail').length).toBe(before);
  });

  it('fails closed when the daily confirmation budget is used up', async () => {
    h = harness({ DAILY_CONFIRMATION_CAP: '2' });
    for (let i = 0; i < 2; i += 1) {
      expect((await h.call('/v1/subscribe', { body: subscribeBody({ email: `b${i}@example.org` }), ip: `192.0.2.${i}` })).status).toBe(202);
    }
    expect((await h.call('/v1/subscribe', { body: subscribeBody({ email: 'b9@example.org' }), ip: '192.0.2.9' })).status).toBe(503);
  });

  it('honours the kill switch and refuses live mode without secrets', async () => {
    h = harness({ SIGNUPS_ENABLED: 'false' });
    expect((await h.call('/v1/subscribe', { body: subscribeBody() })).status).toBe(503);
    const live = loadConfig({ NEWSLETTER_STATE: { idFromName: () => 0, get: () => 0 }, EMAIL_MODE: 'live', SIGNUPS_ENABLED: 'true' });
    expect(live.problems.length).toBeGreaterThan(3);
    h = harness({ EMAIL_MODE: 'live', SIGNUPS_ENABLED: 'true', TURNSTILE_SECRET_KEY: '' });
    expect((await h.call('/v1/subscribe', { body: subscribeBody() })).status).toBe(503);
  });

  it('removes the pending record if the confirmation email cannot be sent', async () => {
    h.provider.failNext.sendEmail = new ProviderError('quota', 'daily quota', 429);
    expect((await h.call('/v1/subscribe', { body: subscribeBody() })).status).toBe(503);
    expect(h.store.pendingWithAddress()).toBe(0);
  });
});

describe('confirm', () => {
  it('subscribes once, deletes the stored address and records consent', async () => {
    const { res } = await subscribeAndConfirm();
    expect(res.status).toBe(200);
    expect(h.provider.contacts.get(EMAIL)).toMatchObject({ unsubscribed: false });
    expect(h.provider.contacts.get(EMAIL)!.properties).toMatchObject({ consent_source: 'home' });
    expect(h.store.pendingWithAddress()).toBe(0);
  });

  it('treats replayed, tampered, unknown and expired tokens identically (410)', async () => {
    const { token } = await subscribeAndConfirm();
    expect((await h.call('/v1/confirm', { body: JSON.stringify({ token }) })).status).toBe(410);
    expect((await h.call('/v1/confirm', { body: JSON.stringify({ token: `${token.slice(0, -2)}xx` }) })).status).toBe(410);
    expect((await h.call('/v1/confirm', { body: JSON.stringify({ token: 'a'.repeat(43) }) })).status).toBe(410);

    await h.call('/v1/subscribe', { body: subscribeBody({ email: 'late@example.org' }), ip: '192.0.2.50' });
    const late = lastConfirmToken(h.provider);
    h.clock.now += 24 * 60 * 60 * 1000 + 1;
    expect((await h.call('/v1/confirm', { body: JSON.stringify({ token: late }) })).status).toBe(410);
    expect(h.provider.contacts.has('late@example.org')).toBe(false);
  });

  it('is safe against link scanners: GET never changes state', async () => {
    await h.call('/v1/subscribe', { body: subscribeBody() });
    const token = lastConfirmToken(h.provider);
    const get = await h.call(`/v1/confirm?token=${token}`, { method: 'GET' });
    expect(get.status).toBe(405);
    expect(h.provider.contacts.size).toBe(0);
    expect((await h.call('/v1/confirm', { body: JSON.stringify({ token }) })).status).toBe(200);
  });

  it('lets exactly one of two concurrent confirmations succeed', async () => {
    await h.call('/v1/subscribe', { body: subscribeBody() });
    const token = lastConfirmToken(h.provider);
    const [a, b] = await Promise.all([
      h.call('/v1/confirm', { body: JSON.stringify({ token }) }),
      h.call('/v1/confirm', { body: JSON.stringify({ token }), ip: '198.51.100.20' }),
    ]);
    expect([a.status, b.status].sort()).toEqual([200, 410]);
    expect(h.provider.calls.filter((c) => c.op === 'subscribeContact')).toHaveLength(1);
  });

  it('allows a retry after a provider failure without double sending', async () => {
    await h.call('/v1/subscribe', { body: subscribeBody() });
    const token = lastConfirmToken(h.provider);
    h.provider.failNext.subscribeContact = new ProviderError('unknown', 'timeout');
    expect((await h.call('/v1/confirm', { body: JSON.stringify({ token }) })).status).toBe(503);
    expect((await h.call('/v1/confirm', { body: JSON.stringify({ token }) })).status).toBe(200);
    expect(h.provider.calls.filter((c) => c.op === 'sendEmail' && c.subject?.startsWith('You’re subscribed'))).toHaveLength(1);
  });

  it('sends the welcome email once, with one-click unsubscribe headers', async () => {
    await subscribeAndConfirm();
    // Unsubscribe and re-confirm: still only one welcome email ever.
    h.provider.contacts.get(EMAIL)!.unsubscribed = true;
    await h.call('/v1/subscribe', { body: subscribeBody(), ip: '198.51.100.30' });
    await h.call('/v1/confirm', { body: JSON.stringify({ token: lastConfirmToken(h.provider) }), ip: '198.51.100.30' });
    const welcomes = h.provider.calls.filter((c) => c.op === 'sendEmail' && c.subject?.startsWith('You’re subscribed'));
    expect(welcomes).toHaveLength(1);
    expect(welcomes[0]!.headers?.['List-Unsubscribe']).toMatch(/^<https:\/\/api\.prompts\.example\.org\/v1\/unsubscribe\?token=/);
    expect(welcomes[0]!.headers?.['List-Unsubscribe-Post']).toBe('List-Unsubscribe=One-Click');
  });

  it('re-subscribes an unsubscribed address only through a new confirmation', async () => {
    await subscribeAndConfirm();
    h.provider.contacts.get(EMAIL)!.unsubscribed = true;
    // A new sign-up request alone changes nothing at the provider…
    await h.call('/v1/subscribe', { body: subscribeBody(), ip: '198.51.100.40' });
    expect(h.provider.contacts.get(EMAIL)!.unsubscribed).toBe(true);
    // …until the new link is confirmed.
    await h.call('/v1/confirm', { body: JSON.stringify({ token: lastConfirmToken(h.provider) }), ip: '198.51.100.40' });
    expect(h.provider.contacts.get(EMAIL)!.unsubscribed).toBe(false);
  });
});

describe('unsubscribe', () => {
  it('works from the site (JSON) and from mail clients (RFC 8058 one-click)', async () => {
    await subscribeAndConfirm();
    const welcome = h.provider.calls.find((c) => c.subject?.startsWith('You’re subscribed'))!;
    const oneClick = new URL(welcome.headers!['List-Unsubscribe']!.slice(1, -1));
    const res = await h.call(`${oneClick.pathname}${oneClick.search}`, {
      origin: null,
      body: 'List-Unsubscribe=One-Click',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
    });
    expect(res.status).toBe(200);
    expect(h.provider.contacts.get(EMAIL)!.unsubscribed).toBe(true);
    const token = oneClick.searchParams.get('token')!;
    expect((await h.call('/v1/unsubscribe', { body: JSON.stringify({ token }) })).status).toBe(200);
  });

  it('rejects forged and expired unsubscribe tokens', async () => {
    const enc = await encrypt(h.deps.config.secrets.pendingKey, EMAIL);
    const forged = await signToken('wrong-secret-wrong-secret-wrong-secret', { e: enc, x: h.clock.now + 1000 });
    expect((await h.call('/v1/unsubscribe', { body: JSON.stringify({ token: forged }) })).status).toBe(410);
    const expired = await signToken(h.deps.config.secrets.tokenSigning, { e: enc, x: h.clock.now - 1 });
    expect((await h.call('/v1/unsubscribe', { body: JSON.stringify({ token: expired }) })).status).toBe(410);
  });
});

describe('deploy events and campaigns', () => {
  const event = { project: 'promptlab', branch: 'main', sha: 'abc123', siteUrl: SITE };

  it('seeds the baseline on first deploy and never mails historical posts', async () => {
    h = harness({ POST_NOTIFICATIONS: 'true' });
    h.manifest.value = manifestWith([{ id: 'post:a', slug: 'a', publishedAt: '2026-12-01T00:00:00Z' }]);
    const res = await signedDeploy(h, event);
    expect(await res.json()).toEqual({ seeded: true, baseline: 1 });
    expect(h.store.listCampaigns()).toEqual([]);
  });

  it('queues new posts for approval (manual default) and ignores re-deploys and renames', async () => {
    h = harness({ POST_NOTIFICATIONS: 'true' });
    h.manifest.value = manifestWith([{ id: 'post:a', slug: 'a', publishedAt: '2026-12-01T00:00:00Z' }]);
    await signedDeploy(h, event);
    h.manifest.value = manifestWith(
      [
        { id: 'post:a', slug: 'a', publishedAt: '2026-12-01T00:00:00Z' },
        { id: 'post:b', slug: 'b', publishedAt: '2026-12-13T00:00:00Z' },
      ],
      'def456',
    );
    const res = await signedDeploy(h, { ...event, sha: 'def456' });
    expect(await res.json()).toMatchObject({ new: ['post:b'], campaigns: [{ lockKey: 'post:post:b', status: 'pending_approval' }] });
    // Same release again (rebuild/redeploy): nothing new.
    expect(await (await signedDeploy(h, { ...event, sha: 'def456' })).json()).toMatchObject({ new: [], campaigns: [] });
    // Renamed slug with a redirect alias keeps its stable id.
    h.manifest.value = manifestWith(
      [
        { id: 'post:a', slug: 'a', publishedAt: '2026-12-01T00:00:00Z' },
        { id: 'post:b2', slug: 'b2', publishedAt: '2026-12-13T00:00:00Z', aliases: ['post:b'] },
      ],
      'ghi789',
    );
    expect(await (await signedDeploy(h, { ...event, sha: 'ghi789' })).json()).toMatchObject({ new: [] });
    expect(h.provider.calls.filter((c) => c.op === 'createBroadcast')).toEqual([]);
  });

  it('rejects bad signatures, stale timestamps and replayed nonces', async () => {
    h.manifest.value = manifestWith([]);
    expect((await signedDeploy(h, event, { secret: 'wrong-secret' })).status).toBe(401);
    expect((await signedDeploy(h, event, { ts: Math.floor(h.clock.now / 1000) - 600 })).status).toBe(401);
    const nonce = 'fixed-nonce-0123456789';
    expect((await signedDeploy(h, event, { nonce })).status).toBe(200);
    expect((await signedDeploy(h, event, { nonce })).status).toBe(409);
  });

  it('ignores previews, other branches and failed or not-yet-live deploys', async () => {
    h.manifest.value = manifestWith([], 'abc123');
    expect(await (await signedDeploy(h, { ...event, branch: 'feature-x' })).json()).toEqual({ ignored: 'branch' });
    expect(await (await signedDeploy(h, { ...event, siteUrl: 'https://abc.promptlab.pages.dev' })).json()).toEqual({ ignored: 'not_production_origin' });
    expect((await signedDeploy(h, { ...event, sha: 'not-deployed-yet' })).status).toBe(409);
    h.manifest.value = { ...manifestWith([], 'abc123'), deployEnv: 'preview' };
    expect((await signedDeploy(h, event)).status).toBe(409);
    h.manifest.value = undefined; // site unreachable
    expect((await signedDeploy(h, event)).status).toBe(409);
  });

  it('auto-sends only with every switch on, once per post, recording the broadcast id', async () => {
    // Live switches with the mock provider injected: still no network.
    h = harness({ POST_NOTIFICATIONS: 'true' });
    h.deps.config.mode = 'live';
    h.deps.config.autoNotify = true;
    h.deps.config.liveSendAllowed = true;
    h.manifest.value = manifestWith([]);
    await signedDeploy(h, event);
    h.manifest.value = manifestWith([{ id: 'post:c', slug: 'c', publishedAt: '2026-12-13T00:00:00Z' }], 'x1');
    const res = await (await signedDeploy(h, { ...event, sha: 'x1' })).json();
    expect(res.campaigns).toEqual([{ lockKey: 'post:post:c', status: 'sent' }]);
    expect(h.store.getCampaign('post:post:c')!.broadcast_id).toBe('mock-broadcast-1');
    expect(await runCampaign('post:post:c', h.deps)).toBe('sent');
    expect(h.provider.calls.filter((c) => c.op === 'sendBroadcast')).toHaveLength(1);
  });

  it('never blindly retries an ambiguous provider result', async () => {
    h.store.createCampaign({ lockKey: 'post:x', kind: 'post', status: 'queued', subject: 's', payload: JSON.stringify(manifestWith([{ id: 'post:x', slug: 'x', publishedAt: '2026-12-13T00:00:00Z' }]).items[0]), now: h.clock.now });
    h.provider.failNext.createBroadcast = new ProviderError('unknown', 'timeout');
    expect(await runCampaign('post:x', h.deps)).toBe('needs_reconcile');
    expect(await runCampaign('post:x', h.deps)).toBe('needs_reconcile');
    expect(h.provider.calls.filter((c) => c.op === 'createBroadcast')).toHaveLength(0);
  });

  it('pauses on quota errors and stops on send ambiguity', async () => {
    const item = manifestWith([{ id: 'post:y', slug: 'y', publishedAt: '2026-12-13T00:00:00Z' }]).items[0];
    h.store.createCampaign({ lockKey: 'post:y', kind: 'post', status: 'queued', subject: 's', payload: JSON.stringify(item), now: h.clock.now });
    h.provider.failNext.sendBroadcast = new ProviderError('quota', 'monthly quota', 429);
    expect(await runCampaign('post:y', h.deps)).toBe('paused');
    h.store.createCampaign({ lockKey: 'post:z', kind: 'post', status: 'queued', subject: 's', payload: JSON.stringify(item), now: h.clock.now });
    h.provider.failNext.sendBroadcast = new ProviderError('unknown', 'timeout');
    expect(await runCampaign('post:z', h.deps)).toBe('needs_reconcile');
  });

  it('refuses to send when live sending is disabled', async () => {
    h.deps.config.mode = 'live';
    h.deps.config.liveSendAllowed = false;
    h.store.createCampaign({ lockKey: 'post:q', kind: 'post', status: 'queued', subject: 's', payload: '{}', now: h.clock.now });
    expect(await runCampaign('post:q', h.deps)).toBe('live_send_disabled');
    expect(h.provider.calls).toEqual([]);
  });

  it('creates at most one weekly digest, as a draft for approval', async () => {
    h.manifest.value = manifestWith([{ id: 'post:a', slug: 'a', publishedAt: '2026-12-10T00:00:00Z' }]);
    expect(await weeklyDigestJob(h.deps)).toEqual({ skipped: 'no_baseline' });
    await signedDeploy(h, event);
    expect(await weeklyDigestJob(h.deps)).toEqual({ lockKey: 'digest:2026-W51', status: 'pending_approval' });
    expect(await weeklyDigestJob(h.deps)).toEqual({ lockKey: 'digest:2026-W51', skipped: 'exists' });
  });
});

describe('admin endpoints', () => {
  const auth = { authorization: 'Bearer admin-token-for-tests-00000000000000000000' };

  it('require the bearer token', async () => {
    expect((await h.call('/v1/admin/campaigns', { method: 'GET', origin: null })).status).toBe(401);
    expect((await h.call('/v1/admin/campaigns', { method: 'GET', origin: null, headers: auth })).status).toBe(200);
    const off = harness({ ADMIN_API_TOKEN: '' });
    expect((await off.call('/v1/admin/campaigns', { method: 'GET', origin: null, headers: auth })).status).toBe(404);
  });

  it('approve sends once; test sends go only to owner addresses', async () => {
    const item = manifestWith([{ id: 'post:a', slug: 'a', publishedAt: '2026-12-13T00:00:00Z' }]).items[0];
    h.store.createCampaign({ lockKey: 'post:a', kind: 'post', status: 'pending_approval', subject: 's', payload: JSON.stringify(item), now: h.clock.now });
    expect((await h.call('/v1/admin/test-send', { origin: null, headers: auth, body: JSON.stringify({ to: 'stranger@example.org', lockKey: 'post:a' }) })).status).toBe(403);
    expect((await h.call('/v1/admin/test-send', { origin: null, headers: auth, body: JSON.stringify({ to: 'owner@example.org', lockKey: 'post:a' }) })).status).toBe(200);
    const res = await h.call('/v1/admin/campaigns/post:a/approve', { origin: null, headers: auth });
    expect(await res.json()).toEqual({ status: 'sent' });
    expect((await h.call('/v1/admin/campaigns/post:a/approve', { origin: null, headers: auth })).status).toBe(409);
    expect(h.provider.calls.filter((c) => c.op === 'sendBroadcast')).toHaveLength(1);
  });
});

describe('provider webhooks', () => {
  async function svixHeaders(body: string, id = 'msg_1') {
    const ts = String(Math.floor(h.clock.now / 1000));
    const key = Uint8Array.from(atob(h.deps.config.secrets.webhook!.replace('whsec_', '')), (c) => c.charCodeAt(0));
    const sig = btoa(String.fromCharCode(...(await hmacBytes(key, `${id}.${ts}.${body}`))));
    return { 'svix-id': id, 'svix-timestamp': ts, 'svix-signature': `v1,${sig}` };
  }

  it('verifies the signature on the raw body and de-duplicates event ids', async () => {
    const body = JSON.stringify({ type: 'email.bounced', data: {} });
    const headers = await svixHeaders(body);
    expect((await h.call('/v1/webhooks/resend', { origin: null, body, headers })).status).toBe(200);
    expect(await (await h.call('/v1/webhooks/resend', { origin: null, body, headers })).json()).toEqual({ duplicate: true });
    expect((await h.call('/v1/webhooks/resend', { origin: null, body: `${body} `, headers })).status).toBe(401);
    expect(await verifySvix(h.deps.config.secrets.webhook!, 'msg_1', headers['svix-timestamp'], body, 'v1,AAAA')).toBe(false);
  });
});

describe('privacy and templates', () => {
  it('never logs email addresses or tokens', async () => {
    const { token } = await subscribeAndConfirm();
    const logged = JSON.stringify(h.logs);
    expect(logged).not.toContain(EMAIL);
    expect(logged).not.toContain(token);
    expect(h.logs.length).toBeGreaterThan(0);
  });

  it('encrypts pending addresses and signs tokens with versioned formats', async () => {
    const key = loadConfig({ NEWSLETTER_STATE: { idFromName: () => 0, get: () => 0 } }).secrets.pendingKey;
    const c = await encrypt(key, EMAIL);
    expect(c.startsWith('v1.')).toBe(true);
    expect(c).not.toContain('reader');
    expect(await decrypt(key, c)).toBe(EMAIL);
    const t = await signToken('s'.repeat(40), { a: 1 });
    expect(await verifyToken('s'.repeat(40), t)).toEqual({ a: 1 });
    expect(await verifyToken('t'.repeat(40), t)).toBeNull();
  });

  it('escapes content and uses the provider unsubscribe placeholder in broadcasts', () => {
    const mail = postAnnouncement(
      { siteName: 'PromptLab', siteOrigin: SITE, postalAddress: '1 Test Street' },
      { id: 'post:x', kind: 'post', slug: 'x', url: `${SITE}/blog/x/`, title: '<script>alert(1)</script>', description: 'A & B', publishedAt: '', category: 'photography' },
    );
    expect(mail.html).not.toContain('<script>');
    expect(mail.html).toContain('&lt;script&gt;');
    expect(mail.html).toContain(RESEND_UNSUBSCRIBE);
    expect(mail.text).toContain(RESEND_UNSUBSCRIBE);
    expect(mail.html).toContain('1 Test Street');
    expect(withUtm(`${SITE}/blog/x/`, 'post-x')).toBe(`${SITE}/blog/x/?utm_source=newsletter&utm_medium=email&utm_campaign=post-x`);
  });
});

describe('maintenance', () => {
  it('cleanup deletes expired pending sign-ups and counters', async () => {
    await h.call('/v1/subscribe', { body: subscribeBody() });
    expect(h.store.pendingWithAddress()).toBe(1);
    h.clock.now += 25 * 60 * 60 * 1000;
    expect(h.store.cleanup(h.clock.now).pending).toBe(1);
    expect(h.store.pendingWithAddress()).toBe(0);
  });
});
