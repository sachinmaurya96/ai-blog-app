/**
 * HTTP handlers for the newsletter Worker (contract: docs/06-newsletter.md).
 *
 *   POST /v1/subscribe        {email, consent:true, captchaToken, source?} -> 202 (generic)
 *   POST /v1/confirm          {token} -> 200 | 410
 *   POST /v1/unsubscribe      {token} or ?token= (RFC 8058 one-click) -> 200 | 410
 *   POST /v1/deploy-event     signed CI event -> baseline / campaigns
 *   POST /v1/webhooks/resend  Svix-signed provider events (deduplicated)
 *   /v1/admin/*               Bearer ADMIN_API_TOKEN (disabled when unset)
 *   GET  /v1/health
 *
 * Never logs email addresses or tokens. Fails closed on any missing config.
 */
import type { Config } from './config.ts';
import { decrypt, encrypt, fromB64, hmacBytes, hmacHex, randomToken, safeEqual, sha256Hex, signToken, verifyToken } from './crypto.ts';
import { ProviderError, type EmailProvider } from './provider.ts';
import type { Campaign, CampaignStatus, NewsletterStore } from './store.ts';
import {
  confirmationEmail,
  isoWeek,
  postAnnouncement,
  weeklyDigest,
  welcomeEmail,
  type Brand,
  type ManifestItem,
  type RenderedEmail,
} from './templates.ts';

type Awaitable<T> = T | Promise<T>;
/** The store, called directly (tests) or through Durable Object RPC (Worker). */
export type StoreLike = {
  [K in keyof NewsletterStore]: NewsletterStore[K] extends (...a: infer A) => infer R ? (...a: A) => Awaitable<R> : never;
};

export interface Deps {
  config: Config;
  store: StoreLike;
  provider: EmailProvider;
  verifyTurnstile: (token: string, ip: string | null) => Promise<boolean>;
  fetchManifest: (url: string) => Promise<unknown>;
  now: () => number;
  log: (event: string, data?: Record<string, string | number | boolean | null>) => void;
}

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const EMAIL_RE = /^[^\s@\p{Cc}]{1,64}@[^\s@\p{Cc}]{1,253}\.[^\s@\p{Cc}]{2,63}$/u;
const TOKEN_RE = /^[A-Za-z0-9_.-]{20,600}$/;
const SOURCE_RE = /^[a-z0-9-]{1,48}$/;

function brand(c: Config): Brand {
  return { siteName: c.siteName, siteOrigin: c.siteOrigin, postalAddress: c.postalAddress };
}

function baseHeaders(): Record<string, string> {
  return {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
    'referrer-policy': 'no-referrer',
  };
}

function cors(origin: string | null, config: Config): Record<string, string> {
  if (!origin || !config.allowedOrigins.includes(origin)) return {};
  return { 'access-control-allow-origin': origin, vary: 'Origin' };
}

function json(status: number, body: unknown, extra: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...baseHeaders(), ...extra } });
}

async function readBody(req: Request, max: number): Promise<string | null> {
  const len = Number(req.headers.get('content-length') ?? '0');
  if (len > max) return null;
  const text = await req.text();
  return text.length > max ? null : text;
}

function parseJson(text: string): Record<string, unknown> | null {
  try {
    const v = JSON.parse(text) as unknown;
    return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

export function normalizeEmail(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const email = raw.trim().toLowerCase();
  if (email.length > 254 || !EMAIL_RE.test(email)) return null;
  return email;
}

function originAllowed(req: Request, config: Config): boolean {
  const origin = req.headers.get('origin');
  return Boolean(origin && config.allowedOrigins.includes(origin));
}

function liveSendingAllowed(config: Config): boolean {
  // Mock mode never reaches a real inbox; live mode needs the explicit switch.
  return config.mode === 'mock' || config.liveSendAllowed;
}

// ── Subscribe ────────────────────────────────────────────────────────────────

async function subscribe(req: Request, d: Deps): Promise<Response> {
  const { config, store, provider } = d;
  const origin = req.headers.get('origin');
  const h = cors(origin, config);
  if (!originAllowed(req, config)) return json(403, { error: 'origin' });
  if (!config.signupsEnabled || config.problems.length > 0) return json(503, { error: 'unavailable' }, h);
  if (!/^application\/json\b/i.test(req.headers.get('content-type') ?? '')) return json(415, { error: 'content_type' }, h);
  const raw = await readBody(req, 2048);
  const body = raw === null ? null : parseJson(raw);
  if (!body) return json(400, { error: 'invalid' }, h);

  const email = normalizeEmail(body.email);
  if (!email) return json(400, { error: 'invalid', field: 'email' }, h);
  if (body.consent !== true) return json(400, { error: 'invalid', field: 'consent' }, h);
  const source = typeof body.source === 'string' && SOURCE_RE.test(body.source) ? body.source : 'site';
  const now = d.now();
  const ip = req.headers.get('cf-connecting-ip');

  const ipKey = await hmacHex(config.secrets.rateHmac, `ip:${ip ?? 'unknown'}`);
  if (!(await store.hit(`subscribe:ip:${ipKey}`, 5, HOUR, now))) return json(429, { error: 'rate_limited' }, h);

  if (config.turnstileSecret) {
    const token = typeof body.captchaToken === 'string' ? body.captchaToken : '';
    if (!token || !(await d.verifyTurnstile(token, ip))) return json(400, { error: 'captcha' }, h);
  }

  const emailHmac = await hmacHex(config.secrets.rateHmac, `email:${email}`);
  const accepted = json(202, { ok: true }, h);
  // Per-address limit is silent so responses never reveal list membership.
  if (!(await store.hit(`subscribe:email:${emailHmac}`, 3, DAY, now))) {
    d.log('subscribe.email_rate_limited');
    return accepted;
  }

  try {
    const contact = await provider.findContact(email);
    if (contact.exists && !contact.unsubscribed) {
      d.log('subscribe.already_subscribed');
      return accepted;
    }
  } catch (e) {
    d.log('subscribe.provider_lookup_failed', { kind: e instanceof ProviderError ? e.kind : 'error' });
    return json(503, { error: 'unavailable' }, h);
  }

  if (!(await store.reserveBudget('confirmations', config.dailyConfirmationCap, now))) {
    d.log('subscribe.daily_cap_reached');
    return json(503, { error: 'unavailable' }, h);
  }

  const token = randomToken();
  const tokenHash = await sha256Hex(token);
  await store.createPending({
    tokenHash,
    encEmail: await encrypt(config.secrets.pendingKey, email),
    emailHmac,
    source,
    policyVersion: config.policyVersion,
    now,
  });
  const mail = confirmationEmail(brand(config), `${config.siteOrigin}/newsletter/confirm/#token=${token}`);
  try {
    await provider.sendEmail({
      to: email,
      subject: mail.subject,
      html: mail.html,
      text: mail.text,
      idempotencyKey: `confirm/${tokenHash.slice(0, 48)}`,
      tag: 'confirmation',
    });
  } catch (e) {
    await store.deletePending(tokenHash);
    d.log('subscribe.send_failed', { kind: e instanceof ProviderError ? e.kind : 'error' });
    return json(503, { error: 'unavailable' }, h);
  }
  d.log('subscribe.confirmation_sent', { source });
  return accepted;
}

// ── Confirm ──────────────────────────────────────────────────────────────────

async function confirm(req: Request, d: Deps, apiOrigin: string): Promise<Response> {
  const { config, store, provider } = d;
  const h = cors(req.headers.get('origin'), config);
  if (!originAllowed(req, config)) return json(403, { error: 'origin' });
  if (config.problems.length > 0) return json(503, { error: 'unavailable' }, h);
  const raw = await readBody(req, 1024);
  const body = raw === null ? null : parseJson(raw);
  const token = body && typeof body.token === 'string' ? body.token : '';
  if (!TOKEN_RE.test(token)) return json(400, { error: 'invalid' }, h);
  const now = d.now();
  const ipKey = await hmacHex(config.secrets.rateHmac, `ip:${req.headers.get('cf-connecting-ip') ?? 'unknown'}`);
  if (!(await store.hit(`confirm:ip:${ipKey}`, 20, HOUR, now))) return json(429, { error: 'rate_limited' }, h);

  const tokenHash = await sha256Hex(token);
  const claim = await store.claimPending(tokenHash, now);
  if (claim.status !== 'ok') return json(410, { error: 'expired' }, h);

  let email: string;
  try {
    email = await decrypt(config.secrets.pendingKey, claim.encEmail);
  } catch {
    await store.releasePending(tokenHash);
    d.log('confirm.decrypt_failed');
    return json(503, { error: 'unavailable' }, h);
  }

  try {
    await provider.subscribeContact(email, {
      consent_at: new Date(now).toISOString(),
      consent_source: claim.source,
      consent_policy: claim.policyVersion,
    });
  } catch (e) {
    // Contact creation is idempotent, so the subscriber can safely retry.
    await store.releasePending(tokenHash);
    d.log('confirm.provider_failed', { kind: e instanceof ProviderError ? e.kind : 'error' });
    return json(503, { error: 'unavailable' }, h);
  }
  await store.completePending(tokenHash, now);
  await store.recordConsent(claim.emailHmac, claim.source, claim.policyVersion, now);
  d.log('confirm.subscribed', { source: claim.source });

  if (config.welcomeEnabled && (await store.reserveWelcome(claim.emailHmac, now))) {
    let ok = false;
    try {
      const unsub = await signToken(config.secrets.tokenSigning, {
        e: await encrypt(config.secrets.pendingKey, email),
        x: now + 365 * DAY,
      });
      const mail = welcomeEmail(brand(config), `${config.siteOrigin}/newsletter/unsubscribe/#token=${unsub}`);
      await provider.sendEmail({
        to: email,
        subject: mail.subject,
        html: mail.html,
        text: mail.text,
        headers: {
          'List-Unsubscribe': `<${apiOrigin}/v1/unsubscribe?token=${encodeURIComponent(unsub)}>`,
          'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
        },
        idempotencyKey: `welcome/${claim.emailHmac.slice(0, 48)}`,
        tag: 'welcome',
      });
      ok = true;
    } catch (e) {
      d.log('confirm.welcome_failed', { kind: e instanceof ProviderError ? e.kind : 'error' });
    }
    await store.finishWelcome(claim.emailHmac, ok, now);
  }
  return json(200, { ok: true }, h);
}

// ── Unsubscribe ──────────────────────────────────────────────────────────────

async function unsubscribe(req: Request, d: Deps): Promise<Response> {
  const { config, store, provider } = d;
  const origin = req.headers.get('origin');
  const h = cors(origin, config);
  // Mail clients send RFC 8058 one-click POSTs without an Origin header.
  if (origin && !config.allowedOrigins.includes(origin)) return json(403, { error: 'origin' });
  if (config.problems.length > 0) return json(503, { error: 'unavailable' }, h);
  const url = new URL(req.url);
  let token = url.searchParams.get('token') ?? '';
  const raw = await readBody(req, 2048);
  if (!token && raw) token = (parseJson(raw)?.token as string | undefined) ?? '';
  if (!TOKEN_RE.test(token)) return json(400, { error: 'invalid' }, h);
  const now = d.now();
  const ipKey = await hmacHex(config.secrets.rateHmac, `ip:${req.headers.get('cf-connecting-ip') ?? 'unknown'}`);
  if (!(await store.hit(`unsubscribe:ip:${ipKey}`, 30, HOUR, now))) return json(429, { error: 'rate_limited' }, h);

  const payload = await verifyToken<{ e: string; x: number }>(config.secrets.tokenSigning, token);
  if (!payload || typeof payload.e !== 'string' || typeof payload.x !== 'number' || payload.x < now) {
    return json(410, { error: 'expired' }, h);
  }
  let email: string;
  try {
    email = await decrypt(config.secrets.pendingKey, payload.e);
  } catch {
    return json(410, { error: 'expired' }, h);
  }
  try {
    await provider.unsubscribeContact(email);
  } catch (e) {
    d.log('unsubscribe.provider_failed', { kind: e instanceof ProviderError ? e.kind : 'error' });
    return json(503, { error: 'unavailable' }, h);
  }
  d.log('unsubscribe.done');
  return json(200, { ok: true }, h);
}

// ── Campaigns ────────────────────────────────────────────────────────────────

function render(c: Campaign, config: Config): RenderedEmail {
  if (c.kind === 'post') return postAnnouncement(brand(config), JSON.parse(c.payload) as ManifestItem);
  const p = JSON.parse(c.payload) as { week: string; items: ManifestItem[] };
  return weeklyDigest(brand(config), p.items, p.week);
}

/**
 * Creates the provider broadcast, records its id, then sends it. Ambiguous
 * outcomes are never retried automatically: they become needs_reconcile.
 */
export async function runCampaign(lockKey: string, d: Deps): Promise<CampaignStatus | 'not_found' | 'live_send_disabled'> {
  const { store, provider, config } = d;
  if (!liveSendingAllowed(config)) return 'live_send_disabled';
  const now = d.now();
  let c = await store.getCampaign(lockKey);
  if (!c) return 'not_found';

  if (await store.transition(lockKey, ['queued'], 'creating', now)) {
    const mail = render(c, config);
    try {
      const { id } = await provider.createBroadcast({ name: lockKey, subject: mail.subject, html: mail.html, text: mail.text });
      await store.transition(lockKey, ['creating'], 'created', d.now(), { broadcastId: id });
    } catch (e) {
      const kind = e instanceof ProviderError ? e.kind : 'unknown';
      const to: CampaignStatus = kind === 'definitive' ? 'failed' : kind === 'unknown' ? 'needs_reconcile' : 'paused';
      await store.transition(lockKey, ['creating'], to, d.now(), {
        note: to === 'needs_reconcile' ? 'Broadcast creation outcome unknown: check the provider dashboard before retrying.' : `create: ${kind}`,
      });
      d.log('campaign.create_failed', { lockKey, kind });
      return to;
    }
  }

  c = (await store.getCampaign(lockKey))!;
  if (c.status !== 'created' || !c.broadcast_id) return c.status;
  if (!(await store.transition(lockKey, ['created'], 'sending', d.now()))) return (await store.getCampaign(lockKey))!.status;
  try {
    await provider.sendBroadcast(c.broadcast_id);
    await store.transition(lockKey, ['sending'], 'sent', d.now());
    d.log('campaign.sent', { lockKey });
    return 'sent';
  } catch (e) {
    const kind = e instanceof ProviderError ? e.kind : 'unknown';
    const to: CampaignStatus = kind === 'definitive' ? 'failed' : kind === 'unknown' ? 'needs_reconcile' : 'paused';
    await store.transition(lockKey, ['sending'], to, d.now(), {
      note: to === 'needs_reconcile' ? 'Send outcome unknown: check the broadcast in the provider dashboard.' : `send: ${kind}`,
    });
    d.log('campaign.send_failed', { lockKey, kind });
    return to;
  }
}

function autoSend(config: Config): boolean {
  return config.autoNotify && config.liveSendAllowed && config.mode === 'live';
}

interface Manifest {
  version: number;
  siteUrl: string;
  deployEnv: string;
  contentMode: string;
  commit: string | null;
  items: (ManifestItem & { aliases?: string[] })[];
}

function asManifest(v: unknown): Manifest | null {
  const m = v as Manifest;
  if (!m || typeof m !== 'object' || m.version !== 1 || !Array.isArray(m.items)) return null;
  const ok = m.items.every(
    (i) => typeof i.id === 'string' && typeof i.url === 'string' && typeof i.title === 'string' && typeof i.publishedAt === 'string',
  );
  return ok ? m : null;
}

async function loadLiveManifest(d: Deps): Promise<Manifest | null> {
  try {
    return asManifest(await d.fetchManifest(`${d.config.siteOrigin}/release-manifest.json`));
  } catch {
    return null;
  }
}

async function deployEvent(req: Request, d: Deps): Promise<Response> {
  const { config, store } = d;
  const secret = config.secrets.deployEvent;
  if (!secret) return json(503, { error: 'not_configured' });
  const raw = await readBody(req, 16 * 1024);
  if (raw === null) return json(413, { error: 'too_large' });
  const ts = Number(req.headers.get('x-promptlab-timestamp'));
  const nonce = req.headers.get('x-promptlab-nonce') ?? '';
  const sig = (req.headers.get('x-promptlab-signature') ?? '').replace(/^sha256=/, '');
  const now = d.now();
  if (!Number.isFinite(ts) || Math.abs(now / 1000 - ts) > 300 || !/^[A-Za-z0-9_-]{16,128}$/.test(nonce)) {
    return json(401, { error: 'stale_or_malformed' });
  }
  if (!safeEqual(await hmacHex(secret, `${ts}.${nonce}.${raw}`), sig)) return json(401, { error: 'signature' });
  if (await store.useNonce('deploy', nonce, 10 * 60 * 1000, now)) return json(409, { error: 'replay' });

  const body = parseJson(raw);
  if (!body) return json(400, { error: 'invalid' });
  if (body.branch !== config.productionBranch) return json(202, { ignored: 'branch' });
  if (config.expectedProject && body.project !== config.expectedProject) return json(202, { ignored: 'project' });
  if (typeof body.siteUrl !== 'string' || body.siteUrl.replace(/\/+$/, '') !== config.siteOrigin) {
    return json(202, { ignored: 'not_production_origin' });
  }

  // A push alone is not enough: the live site must already serve this release.
  const manifest = await loadLiveManifest(d);
  if (!manifest || manifest.deployEnv !== 'production' || manifest.contentMode !== 'production') {
    return json(409, { error: 'manifest_unavailable' });
  }
  if (!manifest.commit || manifest.commit !== body.sha) return json(409, { error: 'manifest_mismatch' });

  const { seeded, fresh } = await store.diffAndRecordBaseline(
    manifest.items.map((i) => ({ id: i.id, aliases: i.aliases ?? [] })),
    now,
  );
  if (seeded) {
    d.log('deploy.baseline_seeded', { items: manifest.items.length });
    return json(200, { seeded: true, baseline: manifest.items.length });
  }
  const campaigns: { lockKey: string; status: string }[] = [];
  if (config.postNotifications) {
    for (const id of fresh) {
      const item = manifest.items.find((i) => i.id === id)!;
      const lockKey = `post:${id}`;
      const status: CampaignStatus = autoSend(config) ? 'queued' : 'pending_approval';
      if (await store.createCampaign({ lockKey, kind: 'post', status, subject: item.title, payload: JSON.stringify(item), now })) {
        campaigns.push({ lockKey, status });
      }
    }
    if (autoSend(config)) {
      for (const c of campaigns) c.status = await runCampaign(c.lockKey, d);
    }
  }
  d.log('deploy.processed', { fresh: fresh.length, campaigns: campaigns.length });
  return json(200, { seeded: false, new: fresh, campaigns });
}

/** Weekly digest (cron). Creates at most one campaign per ISO week. */
export async function weeklyDigestJob(d: Deps): Promise<{ lockKey?: string; status?: string; skipped?: string }> {
  const { store, config } = d;
  if (!(await store.hasBaseline())) return { skipped: 'no_baseline' };
  const manifest = await loadLiveManifest(d);
  if (!manifest || manifest.deployEnv !== 'production') return { skipped: 'manifest_unavailable' };
  const now = d.now();
  const items = manifest.items.filter((i) => {
    const t = Date.parse(i.publishedAt);
    return t <= now && now - t <= 7 * DAY;
  });
  if (items.length === 0) return { skipped: 'nothing_new' };
  const week = isoWeek(new Date(now));
  const lockKey = `digest:${week}`;
  const status: CampaignStatus = autoSend(config) ? 'queued' : 'pending_approval';
  const subject = weeklyDigest(brand(config), items, week).subject;
  if (!(await store.createCampaign({ lockKey, kind: 'digest', status, subject, payload: JSON.stringify({ week, items }), now }))) {
    return { lockKey, skipped: 'exists' };
  }
  if (autoSend(config)) return { lockKey, status: await runCampaign(lockKey, d) };
  return { lockKey, status };
}

// ── Provider webhooks (Svix signatures) ──────────────────────────────────────

function b64(bytes: Uint8Array): string {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s);
}

export async function verifySvix(secret: string, id: string, ts: string, body: string, header: string): Promise<boolean> {
  const key = fromB64(secret.replace(/^whsec_/, ''));
  const expected = b64(await hmacBytes(key, `${id}.${ts}.${body}`));
  return header
    .split(' ')
    .map((p) => p.split(',')[1] ?? '')
    .some((sig) => safeEqual(sig, expected));
}

async function webhook(req: Request, d: Deps): Promise<Response> {
  const secret = d.config.secrets.webhook;
  if (!secret) return json(503, { error: 'not_configured' });
  const raw = await readBody(req, 256 * 1024);
  if (raw === null) return json(413, { error: 'too_large' });
  const id = req.headers.get('svix-id') ?? '';
  const ts = req.headers.get('svix-timestamp') ?? '';
  const sig = req.headers.get('svix-signature') ?? '';
  const now = d.now();
  if (!id || !/^\d+$/.test(ts) || Math.abs(now / 1000 - Number(ts)) > 300) return json(401, { error: 'stale_or_malformed' });
  if (!(await verifySvix(secret, id, ts, raw, sig))) return json(401, { error: 'signature' });
  if (await d.store.useNonce('webhook', id, 7 * DAY, now)) return json(200, { duplicate: true });
  const type = (parseJson(raw)?.type as string | undefined) ?? 'unknown';
  await d.store.recordEvent(type, now);
  return json(200, { ok: true });
}

// ── Admin (owner only) ───────────────────────────────────────────────────────

async function admin(req: Request, d: Deps, path: string): Promise<Response> {
  const token = d.config.secrets.admin;
  if (!token) return json(404, { error: 'not_found' });
  const auth = req.headers.get('authorization') ?? '';
  if (!safeEqual(auth, `Bearer ${token}`)) return json(401, { error: 'unauthorized' });
  const { store, config } = d;
  const now = d.now();

  if (req.method === 'GET' && path === '/v1/admin/campaigns') {
    const list = await store.listCampaigns();
    return json(200, { mode: config.mode, liveSendAllowed: config.liveSendAllowed, autoNotify: config.autoNotify, campaigns: list.map(({ payload: _p, ...c }) => c) });
  }
  const m = /^\/v1\/admin\/campaigns\/([a-z]+:[A-Za-z0-9:_-]+)\/(approve|cancel|reconcile)$/.exec(path);
  if (req.method === 'POST' && m) {
    const [, lockKey, action] = m as unknown as [string, string, string];
    if (action === 'cancel') {
      const ok = await store.transition(lockKey, ['pending_approval', 'queued', 'paused', 'created'], 'cancelled', now, { note: 'cancelled by owner' });
      return json(ok ? 200 : 409, { ok });
    }
    if (action === 'approve') {
      if (!liveSendingAllowed(config)) return json(409, { error: 'live_send_disabled' });
      const c = await store.getCampaign(lockKey);
      if (!c) return json(404, { error: 'not_found' });
      if (c.status !== 'created') {
        const ok = await store.transition(lockKey, ['pending_approval', 'paused'], 'queued', now, { note: 'approved by owner' });
        if (!ok) return json(409, { error: 'invalid_state', status: c.status });
      }
      return json(200, { status: await runCampaign(lockKey, d) });
    }
    // reconcile: ask the provider what actually happened.
    const c = await store.getCampaign(lockKey);
    if (!c) return json(404, { error: 'not_found' });
    if (c.status !== 'needs_reconcile') return json(409, { error: 'invalid_state', status: c.status });
    if (!c.broadcast_id) {
      const body = parseJson((await readBody(req, 512)) ?? '') ?? {};
      if (body.confirmNotCreated !== true) {
        return json(409, { error: 'manual_check_required', hint: 'Confirm in the provider dashboard that no broadcast was created, then POST {"confirmNotCreated": true}.' });
      }
      await store.transition(lockKey, ['needs_reconcile'], 'pending_approval', now, { note: 'owner confirmed no broadcast was created' });
      return json(200, { status: 'pending_approval' });
    }
    const remote = await d.provider.getBroadcastStatus(c.broadcast_id);
    const to: CampaignStatus = remote === 'sent' || remote === 'queued' || remote === 'scheduled' ? 'sent' : remote === 'draft' ? 'created' : 'cancelled';
    await store.transition(lockKey, ['needs_reconcile'], to, now, { note: `reconciled: provider status ${remote}` });
    return json(200, { status: to, provider: remote });
  }
  if (req.method === 'POST' && path === '/v1/admin/test-send') {
    if (!liveSendingAllowed(config)) return json(409, { error: 'live_send_disabled' });
    const body = parseJson((await readBody(req, 1024)) ?? '') ?? {};
    const to = normalizeEmail(body.to);
    const lockKey = typeof body.lockKey === 'string' ? body.lockKey : '';
    if (!to || !config.ownerTestAddresses.includes(to)) return json(403, { error: 'not_an_owner_test_address' });
    const c = await store.getCampaign(lockKey);
    if (!c) return json(404, { error: 'not_found' });
    const mail = render(c, config);
    const day = new Date(now).toISOString().slice(0, 10);
    await d.provider.sendEmail({
      to,
      subject: `[Test] ${mail.subject}`,
      html: mail.html,
      text: mail.text,
      idempotencyKey: `test/${lockKey}/${(await hmacHex(config.secrets.rateHmac, to)).slice(0, 16)}/${day}`,
      tag: 'test',
    });
    return json(200, { ok: true });
  }
  return json(404, { error: 'not_found' });
}

// ── Router ───────────────────────────────────────────────────────────────────

export async function handle(req: Request, d: Deps): Promise<Response> {
  const url = new URL(req.url);
  const path = url.pathname.replace(/\/+$/, '') || '/';
  try {
    if (req.method === 'OPTIONS') {
      const h = cors(req.headers.get('origin'), d.config);
      if (!h['access-control-allow-origin'] || !['/v1/subscribe', '/v1/confirm', '/v1/unsubscribe'].includes(path)) {
        return new Response(null, { status: 403 });
      }
      return new Response(null, {
        status: 204,
        headers: { ...h, 'access-control-allow-methods': 'POST, OPTIONS', 'access-control-allow-headers': 'content-type', 'access-control-max-age': '600' },
      });
    }
    if (req.method === 'GET' && path === '/v1/health') {
      return json(200, { ok: d.config.problems.length === 0, mode: d.config.mode, signups: d.config.signupsEnabled });
    }
    if (path.startsWith('/v1/admin/')) return await admin(req, d, path);
    if (req.method !== 'POST') return json(405, { error: 'method' });
    switch (path) {
      case '/v1/subscribe':
        return await subscribe(req, d);
      case '/v1/confirm':
        return await confirm(req, d, url.origin);
      case '/v1/unsubscribe':
        return await unsubscribe(req, d);
      case '/v1/deploy-event':
        return await deployEvent(req, d);
      case '/v1/webhooks/resend':
        return await webhook(req, d);
      default:
        return json(404, { error: 'not_found' });
    }
  } catch (e) {
    d.log('request.error', { path, error: e instanceof Error ? e.name : 'error' });
    return json(500, { error: 'internal' });
  }
}
