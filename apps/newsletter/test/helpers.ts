import { DatabaseSync } from 'node:sqlite';
import { loadConfig, type Env } from '../src/config.ts';
import { hmacHex, randomToken } from '../src/crypto.ts';
import { MockProvider } from '../src/provider.ts';
import { handle, type Deps } from '../src/service.ts';
import { NewsletterStore, type Sql } from '../src/store.ts';

export const SITE = 'https://prompts.example.org';
export const API = 'https://api.prompts.example.org';
export const EMAIL = 'reader@example.org';

/** NewsletterStore on node:sqlite with the same exec/transaction contract as a Durable Object. */
export function sqliteStore(): NewsletterStore {
  const db = new DatabaseSync(':memory:');
  const sql: Sql = {
    exec(query, ...bindings) {
      const stmt = db.prepare(query);
      if (/^\s*select/i.test(query)) {
        const rows = stmt.all(...bindings);
        return { toArray: () => rows as never[] };
      }
      stmt.run(...bindings);
      return { toArray: () => [] };
    },
  };
  let depth = 0;
  const transact = <T>(fn: () => T): T => {
    if (depth > 0) return fn();
    depth += 1;
    db.exec('BEGIN IMMEDIATE');
    try {
      const r = fn();
      db.exec('COMMIT');
      return r;
    } catch (e) {
      db.exec('ROLLBACK');
      throw e;
    } finally {
      depth -= 1;
    }
  };
  return new NewsletterStore(sql, transact);
}

export interface Harness {
  deps: Deps;
  store: NewsletterStore;
  provider: MockProvider;
  logs: unknown[];
  clock: { now: number };
  manifest: { value: unknown };
  captcha: { ok: boolean; calls: number };
  call: (path: string, init?: RequestInit & { origin?: string | null; ip?: string }) => Promise<Response>;
}

export function harness(envOverrides: Partial<Env> = {}): Harness {
  const env: Env = {
    NEWSLETTER_STATE: { idFromName: () => null, get: () => null },
    EMAIL_MODE: 'mock',
    SITE_ORIGIN: SITE,
    TURNSTILE_SECRET_KEY: 'test-turnstile-secret',
    DEPLOY_EVENT_SECRET: 'deploy-secret-for-tests-0000000000000000',
    RESEND_WEBHOOK_SECRET: `whsec_${btoa('webhook-secret-for-tests-000000')}`,
    ADMIN_API_TOKEN: 'admin-token-for-tests-00000000000000000000',
    OWNER_TEST_ADDRESSES: 'owner@example.org',
    DAILY_CONFIRMATION_CAP: '20',
    ...envOverrides,
  };
  const store = sqliteStore();
  const provider = new MockProvider();
  const logs: unknown[] = [];
  const clock = { now: Date.parse('2026-12-14T09:00:00Z') };
  const manifest = { value: undefined as unknown };
  const captcha = { ok: true, calls: 0 };
  const deps: Deps = {
    config: loadConfig(env),
    store,
    provider,
    verifyTurnstile: async () => {
      captcha.calls += 1;
      return captcha.ok;
    },
    fetchManifest: async () => {
      if (manifest.value === undefined) throw new Error('offline');
      return manifest.value;
    },
    now: () => clock.now,
    log: (event, data) => logs.push({ event, ...data }),
  };
  const call: Harness['call'] = (path, init = {}) => {
    const { origin = SITE, ip = '203.0.113.7', headers, ...rest } = init;
    const h = new Headers(headers);
    if (origin) h.set('origin', origin);
    h.set('cf-connecting-ip', ip);
    if (rest.body && !h.has('content-type')) h.set('content-type', 'application/json');
    return handle(new Request(`${API}${path}`, { method: 'POST', ...rest, headers: h }), deps);
  };
  return { deps, store, provider, logs, clock, manifest, captcha, call };
}

export function subscribeBody(extra: Record<string, unknown> = {}): string {
  return JSON.stringify({ email: EMAIL, consent: true, captchaToken: 'ok-token', source: 'home', ...extra });
}

/** Extracts the confirmation token from the last mock confirmation email. */
export function lastConfirmToken(p: MockProvider): string {
  const mail = [...p.calls].reverse().find((c) => c.op === 'sendEmail' && c.subject?.startsWith('Confirm'));
  const m = /#token=([A-Za-z0-9_-]+)/.exec(mail?.text ?? '');
  if (!m) throw new Error('no confirmation email');
  return m[1]!;
}

export async function signedDeploy(h: Harness, body: Record<string, unknown>, opts: { ts?: number; nonce?: string; secret?: string } = {}) {
  const raw = JSON.stringify(body);
  const ts = opts.ts ?? Math.floor(h.clock.now / 1000);
  const nonce = opts.nonce ?? randomToken(16);
  const sig = await hmacHex(opts.secret ?? h.deps.config.secrets.deployEvent!, `${ts}.${nonce}.${raw}`);
  return h.call('/v1/deploy-event', {
    body: raw,
    origin: null,
    headers: { 'x-promptlab-timestamp': String(ts), 'x-promptlab-nonce': nonce, 'x-promptlab-signature': `sha256=${sig}` },
  });
}

export function manifestWith(items: { id: string; slug: string; publishedAt: string; aliases?: string[] }[], commit = 'abc123') {
  return {
    version: 1,
    siteUrl: SITE,
    deployEnv: 'production',
    contentMode: 'production',
    commit,
    items: items.map((i) => ({
      kind: 'post',
      url: `${SITE}/blog/${i.slug}/`,
      title: `Title ${i.slug}`,
      description: `Description of ${i.slug}`,
      category: 'photography',
      aliases: [],
      ...i,
    })),
  };
}
