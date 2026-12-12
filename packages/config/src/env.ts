import { z } from 'zod';

/**
 * Public, build-time environment. Every value here ends up in client bundles,
 * so it must never hold a secret. Validation fails closed: an invalid
 * production configuration stops the build instead of shipping a half-working
 * integration.
 */

export const DEPLOY_ENVS = ['production', 'preview', 'development'] as const;
export type DeployEnv = (typeof DEPLOY_ENVS)[number];

export const NEWSLETTER_MODES = ['off', 'worker', 'provider-form'] as const;
export type NewsletterMode = (typeof NEWSLETTER_MODES)[number];

export const ADS_MODES = ['off', 'verify', 'live'] as const;
export type AdsMode = (typeof ADS_MODES)[number];

export const CONSENT_MODES = ['cmp', 'basic'] as const;
export type ConsentMode = (typeof CONSENT_MODES)[number];

export const CONTENT_MODES = ['production', 'fixtures'] as const;
export type ContentMode = (typeof CONTENT_MODES)[number];

export const ADSENSE_ID_PATTERN = /^ca-pub-\d{16}$/;
export const GA_ID_PATTERN = /^G-[A-Z0-9]{6,12}$/;
export const PLACEHOLDER_HOSTS = ['example.invalid', 'example.com', 'localhost', '127.0.0.1'];

const optionalUrl = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v ? v : undefined))
  .pipe(z.url({ protocol: /^https?$/ }).optional());

const flag = z
  .enum(['true', 'false', ''])
  .optional()
  .transform((v) => v === 'true');

const rawSchema = z.object({
  NEXT_PUBLIC_SITE_URL: z.url({ protocol: /^https?$/ }).default('https://example.invalid'),
  NEXT_PUBLIC_SITE_NAME: z.string().trim().min(1).max(60).default('PromptLab'),
  NEXT_PUBLIC_DEPLOY_ENV: z.enum(DEPLOY_ENVS).default('development'),
  NEXT_PUBLIC_CONTENT_MODE: z.enum(CONTENT_MODES).default('production'),
  NEXT_PUBLIC_NEWSLETTER_MODE: z.enum(NEWSLETTER_MODES).default('off'),
  NEXT_PUBLIC_NEWSLETTER_API_URL: optionalUrl,
  NEXT_PUBLIC_NEWSLETTER_FORM_URL: optionalUrl,
  NEXT_PUBLIC_TURNSTILE_SITE_KEY: z.string().trim().optional(),
  NEXT_PUBLIC_GA_ID: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v ? v : undefined))
    .pipe(z.string().regex(GA_ID_PATTERN, 'GA4 measurement IDs look like G-XXXXXXXXXX').optional()),
  NEXT_PUBLIC_CONSENT_MODE: z.enum(CONSENT_MODES).default('cmp'),
  NEXT_PUBLIC_ADS_MODE: z.enum(ADS_MODES).default('off'),
  NEXT_PUBLIC_ADSENSE_ID: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v ? v : undefined))
    .pipe(z.string().regex(ADSENSE_ID_PATTERN, 'AdSense publisher IDs look like ca-pub-0000000000000000').optional()),
  NEXT_PUBLIC_ADS_APPROVED: flag,
  NEXT_PUBLIC_ADSENSE_SLOT_ARTICLE: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v ? v : undefined))
    .pipe(z.string().regex(/^\d{6,12}$/, 'AdSense ad unit slot IDs are numeric').optional()),
  NEXT_PUBLIC_GSC_VERIFICATION: z.string().trim().optional(),
  NEXT_PUBLIC_SOCIAL_PINTEREST: optionalUrl,
  NEXT_PUBLIC_SOCIAL_LINKEDIN: optionalUrl,
  NEXT_PUBLIC_SOCIAL_MEDIUM: optionalUrl,
  NEXT_PUBLIC_SOCIAL_GITHUB: optionalUrl,
});

export interface PublicEnv {
  siteUrl: string;
  siteName: string;
  deployEnv: DeployEnv;
  contentMode: ContentMode;
  /** True only for a production deploy of real content on a real host. */
  indexable: boolean;
  newsletter: {
    mode: NewsletterMode;
    apiUrl?: string;
    formUrl?: string;
    turnstileSiteKey?: string;
  };
  analytics: { gaId?: string; consentMode: ConsentMode };
  ads: { mode: AdsMode; publisherId?: string; approved: boolean; articleSlot?: string };
  searchConsoleVerification?: string;
  social: { label: string; url: string }[];
}

export class PublicEnvError extends Error {
  readonly problems: string[];
  constructor(problems: string[]) {
    super(`Invalid public build configuration:\n- ${problems.join('\n- ')}`);
    this.name = 'PublicEnvError';
    this.problems = problems;
  }
}

function hostOf(url: string): string {
  return new URL(url).hostname;
}

export function isPlaceholderHost(url: string): boolean {
  const host = hostOf(url);
  return PLACEHOLDER_HOSTS.some((p) => host === p || host.endsWith(`.${p}`));
}

/**
 * Parses NEXT_PUBLIC_* values. Pass `process.env` explicitly from Next.js code
 * so that the bundler can inline the values.
 */
export function parsePublicEnv(source: Record<string, string | undefined>): PublicEnv {
  const parsed = rawSchema.safeParse(source);
  if (!parsed.success) {
    throw new PublicEnvError(
      parsed.error.issues.map((i) => `${i.path.join('.') || 'env'}: ${i.message}`),
    );
  }
  const e = parsed.data;
  const problems: string[] = [];
  const siteUrl = e.NEXT_PUBLIC_SITE_URL.replace(/\/+$/, '');
  const isProd = e.NEXT_PUBLIC_DEPLOY_ENV === 'production';

  if (isProd) {
    if (!siteUrl.startsWith('https://')) problems.push('NEXT_PUBLIC_SITE_URL must use https in production.');
    if (isPlaceholderHost(siteUrl)) {
      problems.push('NEXT_PUBLIC_SITE_URL is a placeholder; set the verified production origin.');
    }
    if (e.NEXT_PUBLIC_CONTENT_MODE === 'fixtures') {
      problems.push('Fixture content can never be built as a production deploy.');
    }
  }

  if (e.NEXT_PUBLIC_NEWSLETTER_MODE === 'worker' && !e.NEXT_PUBLIC_NEWSLETTER_API_URL) {
    problems.push('NEXT_PUBLIC_NEWSLETTER_MODE=worker requires NEXT_PUBLIC_NEWSLETTER_API_URL.');
  }
  if (
    e.NEXT_PUBLIC_NEWSLETTER_MODE === 'worker' &&
    isProd &&
    e.NEXT_PUBLIC_NEWSLETTER_API_URL &&
    !e.NEXT_PUBLIC_NEWSLETTER_API_URL.startsWith('https://')
  ) {
    problems.push('The newsletter API must use https in production.');
  }
  if (isProd && e.NEXT_PUBLIC_NEWSLETTER_MODE === 'worker' && !e.NEXT_PUBLIC_TURNSTILE_SITE_KEY) {
    problems.push('Production newsletter signup requires NEXT_PUBLIC_TURNSTILE_SITE_KEY.');
  }
  if (e.NEXT_PUBLIC_NEWSLETTER_MODE === 'provider-form' && !e.NEXT_PUBLIC_NEWSLETTER_FORM_URL) {
    problems.push('NEXT_PUBLIC_NEWSLETTER_MODE=provider-form requires NEXT_PUBLIC_NEWSLETTER_FORM_URL.');
  }

  if (e.NEXT_PUBLIC_ADS_MODE !== 'off' && !e.NEXT_PUBLIC_ADSENSE_ID) {
    problems.push(`NEXT_PUBLIC_ADS_MODE=${e.NEXT_PUBLIC_ADS_MODE} requires a valid NEXT_PUBLIC_ADSENSE_ID.`);
  }
  if (e.NEXT_PUBLIC_ADS_MODE === 'live') {
    if (!e.NEXT_PUBLIC_ADS_APPROVED) {
      problems.push('Live ads require NEXT_PUBLIC_ADS_APPROVED=true after Google has approved the site.');
    }
    if (!isProd) problems.push('Live ads are only allowed in a production deploy.');
    if (e.NEXT_PUBLIC_CONSENT_MODE !== 'cmp') {
      problems.push('Live ads require NEXT_PUBLIC_CONSENT_MODE=cmp with a Google-certified CMP configured.');
    }
  }

  if (problems.length > 0) throw new PublicEnvError(problems);

  // Preview, development and fixture builds are never indexable.
  const indexable =
    isProd && e.NEXT_PUBLIC_CONTENT_MODE === 'production' && !isPlaceholderHost(siteUrl);

  const social = [
    { label: 'Pinterest', url: e.NEXT_PUBLIC_SOCIAL_PINTEREST },
    { label: 'LinkedIn', url: e.NEXT_PUBLIC_SOCIAL_LINKEDIN },
    { label: 'Medium', url: e.NEXT_PUBLIC_SOCIAL_MEDIUM },
    { label: 'GitHub', url: e.NEXT_PUBLIC_SOCIAL_GITHUB },
  ].filter((s): s is { label: string; url: string } => Boolean(s.url));

  return {
    siteUrl,
    siteName: e.NEXT_PUBLIC_SITE_NAME,
    deployEnv: e.NEXT_PUBLIC_DEPLOY_ENV,
    contentMode: e.NEXT_PUBLIC_CONTENT_MODE,
    indexable,
    newsletter: {
      mode: e.NEXT_PUBLIC_NEWSLETTER_MODE,
      apiUrl: e.NEXT_PUBLIC_NEWSLETTER_API_URL?.replace(/\/+$/, ''),
      formUrl: e.NEXT_PUBLIC_NEWSLETTER_FORM_URL,
      turnstileSiteKey: e.NEXT_PUBLIC_TURNSTILE_SITE_KEY || undefined,
    },
    analytics: {
      // Analytics never runs outside production deploys.
      gaId: isProd ? e.NEXT_PUBLIC_GA_ID : undefined,
      consentMode: e.NEXT_PUBLIC_CONSENT_MODE,
    },
    ads: {
      mode: e.NEXT_PUBLIC_ADS_MODE,
      publisherId: e.NEXT_PUBLIC_ADSENSE_ID,
      approved: e.NEXT_PUBLIC_ADS_APPROVED,
      articleSlot: e.NEXT_PUBLIC_ADSENSE_SLOT_ARTICLE,
    },
    searchConsoleVerification: e.NEXT_PUBLIC_GSC_VERIFICATION || undefined,
    social,
  };
}

export function absoluteUrl(siteUrl: string, path: string): string {
  return new URL(path, `${siteUrl}/`).toString();
}

/** Google's documented ads.txt record for an AdSense publisher. */
export function adsTxtLine(publisherId: string): string {
  if (!ADSENSE_ID_PATTERN.test(publisherId)) throw new Error('Invalid AdSense publisher ID');
  return `google.com, ${publisherId.replace(/^ca-/, '')}, DIRECT, f08c47fec0942fa0`;
}
