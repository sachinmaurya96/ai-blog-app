/**
 * Worker configuration. Safe defaults: EMAIL_MODE=mock, AUTO_NOTIFY=false,
 * LIVE_SEND_ALLOWED=false, SIGNUPS_ENABLED=true (mock only). Live mode refuses
 * to run unless every required secret is present (fail closed).
 */

export interface Env {
  /** Durable Object namespace (typed structurally so src/ also compiles under Node for tests). */
  NEWSLETTER_STATE: { idFromName(name: string): unknown; get(id: unknown): unknown };
  EMAIL_MODE?: string;
  AUTO_NOTIFY?: string;
  POST_NOTIFICATIONS?: string;
  LIVE_SEND_ALLOWED?: string;
  SIGNUPS_ENABLED?: string;
  WELCOME_ENABLED?: string;
  SITE_ORIGIN?: string;
  ALLOWED_ORIGINS?: string;
  PRODUCTION_BRANCH?: string;
  EXPECTED_PROJECT?: string;
  POLICY_VERSION?: string;
  RESEND_API_KEY?: string;
  RESEND_SEGMENT_ID?: string;
  RESEND_TOPIC_ID?: string;
  RESEND_CONSENT_PROPERTIES?: string;
  EMAIL_FROM?: string;
  EMAIL_REPLY_TO?: string;
  SENDER_POSTAL_ADDRESS?: string;
  SITE_NAME?: string;
  TURNSTILE_SECRET_KEY?: string;
  TOKEN_SIGNING_SECRET?: string;
  PENDING_ENCRYPTION_KEY?: string;
  RATE_HMAC_SECRET?: string;
  DEPLOY_EVENT_SECRET?: string;
  RESEND_WEBHOOK_SECRET?: string;
  ADMIN_API_TOKEN?: string;
  OWNER_TEST_ADDRESSES?: string;
  DAILY_CONFIRMATION_CAP?: string;
  /** Local development only (mock mode): exposes GET /v1/dev/outbox. */
  DEV_OUTBOX?: string;
}

export type EmailMode = 'mock' | 'live';

export interface Config {
  mode: EmailMode;
  autoNotify: boolean;
  /** Per-post announcements (off by default: the launch default is one approved weekly digest). */
  postNotifications: boolean;
  liveSendAllowed: boolean;
  signupsEnabled: boolean;
  welcomeEnabled: boolean;
  siteOrigin: string;
  allowedOrigins: string[];
  productionBranch: string;
  expectedProject?: string;
  policyVersion: string;
  siteName: string;
  resend?: {
    apiKey: string;
    segmentId: string;
    topicId?: string;
    consentProperties: boolean;
  };
  from: string;
  replyTo?: string;
  postalAddress: string;
  turnstileSecret?: string;
  secrets: {
    tokenSigning: string;
    pendingKey: string;
    rateHmac: string;
    deployEvent?: string;
    webhook?: string;
    admin?: string;
  };
  ownerTestAddresses: string[];
  dailyConfirmationCap: number;
  /** Problems that make the service unavailable (returned as 503). */
  problems: string[];
}

const truthy = (v: string | undefined) => v === 'true';

/** Development-only secrets used when EMAIL_MODE=mock and none are configured. */
const DEV_SECRET = 'dev-only-insecure-secret-do-not-use-in-production-000000';
const DEV_AES_KEY = 'ZGV2LW9ubHktYWVzLWtleS1ub3QtZm9yLXByb2QtMDA='; // 32 bytes, base64

export function loadConfig(env: Env): Config {
  const mode: EmailMode = env.EMAIL_MODE === 'live' ? 'live' : 'mock';
  const problems: string[] = [];
  const siteOrigin = (env.SITE_ORIGIN ?? 'http://localhost:4173').replace(/\/+$/, '');
  const allowedOrigins = [siteOrigin, ...(env.ALLOWED_ORIGINS ?? '').split(',').map((s) => s.trim()).filter(Boolean)];

  const req = (name: keyof Env, value: string | undefined): string => {
    if (value) return value;
    if (mode === 'live') problems.push(`${String(name)} is not configured`);
    return '';
  };

  const tokenSigning = env.TOKEN_SIGNING_SECRET || (mode === 'mock' ? DEV_SECRET : req('TOKEN_SIGNING_SECRET', undefined));
  const pendingKey = env.PENDING_ENCRYPTION_KEY || (mode === 'mock' ? DEV_AES_KEY : req('PENDING_ENCRYPTION_KEY', undefined));
  const rateHmac = env.RATE_HMAC_SECRET || (mode === 'mock' ? DEV_SECRET : req('RATE_HMAC_SECRET', undefined));

  let resend: Config['resend'];
  if (mode === 'live') {
    const apiKey = req('RESEND_API_KEY', env.RESEND_API_KEY);
    const segmentId = req('RESEND_SEGMENT_ID', env.RESEND_SEGMENT_ID);
    req('EMAIL_FROM', env.EMAIL_FROM);
    req('SENDER_POSTAL_ADDRESS', env.SENDER_POSTAL_ADDRESS);
    req('TURNSTILE_SECRET_KEY', env.TURNSTILE_SECRET_KEY);
    if (!siteOrigin.startsWith('https://')) problems.push('SITE_ORIGIN must be https in live mode');
    if (tokenSigning.length < 32) problems.push('TOKEN_SIGNING_SECRET must be at least 32 characters');
    if (rateHmac.length < 32) problems.push('RATE_HMAC_SECRET must be at least 32 characters');
    resend = {
      apiKey,
      segmentId,
      topicId: env.RESEND_TOPIC_ID || undefined,
      consentProperties: truthy(env.RESEND_CONSENT_PROPERTIES),
    };
  }

  const cap = Number(env.DAILY_CONFIRMATION_CAP ?? '20');
  return {
    mode,
    autoNotify: truthy(env.AUTO_NOTIFY),
    postNotifications: truthy(env.POST_NOTIFICATIONS),
    liveSendAllowed: truthy(env.LIVE_SEND_ALLOWED),
    // Live sign-ups must be switched on explicitly; mock sign-ups are on.
    signupsEnabled: env.SIGNUPS_ENABLED === undefined ? mode === 'mock' : truthy(env.SIGNUPS_ENABLED),
    welcomeEnabled: env.WELCOME_ENABLED === undefined ? true : truthy(env.WELCOME_ENABLED),
    siteOrigin,
    allowedOrigins,
    productionBranch: env.PRODUCTION_BRANCH || 'main',
    expectedProject: env.EXPECTED_PROJECT || undefined,
    policyVersion: env.POLICY_VERSION || '2026-12-12',
    siteName: env.SITE_NAME || 'PromptLab',
    resend,
    from: env.EMAIL_FROM || 'PromptLab <newsletter@example.invalid>',
    replyTo: env.EMAIL_REPLY_TO || undefined,
    postalAddress: env.SENDER_POSTAL_ADDRESS || '[postal address not configured — mock mode]',
    turnstileSecret: env.TURNSTILE_SECRET_KEY || undefined,
    secrets: {
      tokenSigning,
      pendingKey,
      rateHmac,
      deployEvent: env.DEPLOY_EVENT_SECRET || undefined,
      webhook: env.RESEND_WEBHOOK_SECRET || undefined,
      admin: env.ADMIN_API_TOKEN && env.ADMIN_API_TOKEN.length >= 32 ? env.ADMIN_API_TOKEN : undefined,
    },
    ownerTestAddresses: (env.OWNER_TEST_ADDRESSES ?? '')
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean),
    dailyConfirmationCap: Number.isFinite(cap) && cap > 0 ? Math.floor(cap) : 20,
    problems,
  };
}
