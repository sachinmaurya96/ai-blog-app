/**
 * Newsletter Worker entry. Business logic lives in service.ts (tested in Node);
 * this file only wires the Durable Object, the provider and cron triggers.
 */
import { DurableObject } from 'cloudflare:workers';
import { loadConfig, type Env } from './config.ts';
import { MockProvider, ResendProvider, type EmailProvider } from './provider.ts';
import { handle, weeklyDigestJob, type Deps, type StoreLike } from './service.ts';
import { NewsletterStore, type Sql } from './store.ts';
import { verifyTurnstile } from './turnstile.ts';

const STORE_METHODS = new Set<string>([
  'hit',
  'reserveBudget',
  'createPending',
  'deletePending',
  'claimPending',
  'completePending',
  'releasePending',
  'recordConsent',
  'reserveWelcome',
  'finishWelcome',
  'useNonce',
  'recordEvent',
  'hasBaseline',
  'diffAndRecordBaseline',
  'createCampaign',
  'getCampaign',
  'listCampaigns',
  'transition',
  'cleanup',
  'pendingWithAddress',
]);

/** Single private SQLite-backed Durable Object holding operational state only. */
export class NewsletterState extends DurableObject<Env> {
  private readonly store: NewsletterStore;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.store = new NewsletterStore(ctx.storage.sql as unknown as Sql, (fn) => ctx.storage.transactionSync(fn));
  }

  /** RPC entry point; only allow-listed store methods can be called. */
  async invoke(method: string, args: unknown[]): Promise<unknown> {
    if (!STORE_METHODS.has(method)) throw new Error('Unknown store method');
    const fn = (this.store as unknown as Record<string, (...a: unknown[]) => unknown>)[method]!;
    return fn.apply(this.store, args);
  }
}

interface StateStub {
  invoke(method: string, args: unknown[]): Promise<unknown>;
}

function storeFor(env: Env): StoreLike {
  const ns = env.NEWSLETTER_STATE as unknown as DurableObjectNamespace;
  const stub = ns.get(ns.idFromName('global')) as unknown as StateStub;
  return new Proxy({} as StoreLike, {
    get: (_t, method: string) => (...args: unknown[]) => stub.invoke(method, args),
  });
}

/** One mock provider per isolate so `wrangler dev` can show the local outbox. */
const mockProvider = new MockProvider();

function providerFor(env: Env, config: ReturnType<typeof loadConfig>): EmailProvider {
  if (config.mode === 'live' && config.resend) {
    return new ResendProvider({
      apiKey: config.resend.apiKey,
      segmentId: config.resend.segmentId,
      topicId: config.resend.topicId,
      from: config.from,
      replyTo: config.replyTo,
      consentProperties: config.resend.consentProperties,
    });
  }
  // Mock mode: nothing leaves the Worker. State is per-isolate, for local development only.
  void env;
  return mockProvider;
}

function deps(env: Env): Deps {
  const config = loadConfig(env);
  return {
    config,
    store: storeFor(env),
    provider: providerFor(env, config),
    verifyTurnstile: (token, ip) => verifyTurnstile(config.turnstileSecret ?? '', token, ip),
    fetchManifest: async (url) => {
      const res = await fetch(url, { headers: { accept: 'application/json' }, cf: { cacheTtl: 0 }, signal: AbortSignal.timeout(8000) } as RequestInit);
      if (!res.ok) throw new Error(`manifest ${res.status}`);
      return res.json();
    },
    now: () => Date.now(),
    // Structured logs contain event codes only — never addresses or tokens.
    log: (event, data) => console.log(JSON.stringify({ event, ...data })),
  };
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const d = deps(env);
    // Local development only: inspect mock emails. Impossible in live mode.
    if (new URL(request.url).pathname === '/v1/dev/outbox' && d.config.mode === 'mock' && env.DEV_OUTBOX === 'true') {
      const mails = mockProvider.calls.filter((c) => c.op === 'sendEmail').map(({ to, subject, text }) => ({ to, subject, text }));
      return Response.json({ note: 'Mock outbox — nothing was sent.', mails }, { headers: { 'cache-control': 'no-store' } });
    }
    return handle(request, d);
  },

  async scheduled(controller: ScheduledController, env: Env): Promise<void> {
    const d = deps(env);
    if (controller.cron === '15 3 * * *') {
      const r = await d.store.cleanup(Date.now());
      d.log('cron.cleanup', { pending: r.pending });
      return;
    }
    const r = await weeklyDigestJob(d);
    d.log('cron.digest', { lockKey: r.lockKey ?? null, status: r.status ?? null, skipped: r.skipped ?? null });
  },
} satisfies ExportedHandler<Env>;
