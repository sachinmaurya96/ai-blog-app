import 'server-only';
import { parsePublicEnv, type PublicEnv } from '@promptlab/config';
import {
  blockingIssues,
  formatIssue,
  loadContent,
  readDownloadManifest,
  readMediaManifest,
  type ContentIndex,
  type DownloadManifest,
  type MediaManifest,
} from '@promptlab/content';

export interface Site {
  env: PublicEnv;
  index: ContentIndex;
  media: MediaManifest;
  downloads: DownloadManifest;
}

let site: Site | undefined;

/**
 * Loads configuration and content once per build process. Values are read
 * with explicit `process.env.X` access so they stay build-time constants.
 */
export function getSite(): Site {
  if (site) return site;
  const env = parsePublicEnv({
    NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
    NEXT_PUBLIC_SITE_NAME: process.env.NEXT_PUBLIC_SITE_NAME,
    NEXT_PUBLIC_DEPLOY_ENV: process.env.NEXT_PUBLIC_DEPLOY_ENV,
    NEXT_PUBLIC_CONTENT_MODE: process.env.NEXT_PUBLIC_CONTENT_MODE ?? process.env.CONTENT_MODE,
    NEXT_PUBLIC_NEWSLETTER_MODE: process.env.NEXT_PUBLIC_NEWSLETTER_MODE,
    NEXT_PUBLIC_NEWSLETTER_API_URL: process.env.NEXT_PUBLIC_NEWSLETTER_API_URL,
    NEXT_PUBLIC_NEWSLETTER_FORM_URL: process.env.NEXT_PUBLIC_NEWSLETTER_FORM_URL,
    NEXT_PUBLIC_TURNSTILE_SITE_KEY: process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY,
    NEXT_PUBLIC_GA_ID: process.env.NEXT_PUBLIC_GA_ID,
    NEXT_PUBLIC_CONSENT_MODE: process.env.NEXT_PUBLIC_CONSENT_MODE,
    NEXT_PUBLIC_ADS_MODE: process.env.NEXT_PUBLIC_ADS_MODE,
    NEXT_PUBLIC_ADSENSE_ID: process.env.NEXT_PUBLIC_ADSENSE_ID,
    NEXT_PUBLIC_ADS_APPROVED: process.env.NEXT_PUBLIC_ADS_APPROVED,
    NEXT_PUBLIC_ADSENSE_SLOT_ARTICLE: process.env.NEXT_PUBLIC_ADSENSE_SLOT_ARTICLE,
    NEXT_PUBLIC_GSC_VERIFICATION: process.env.NEXT_PUBLIC_GSC_VERIFICATION,
    NEXT_PUBLIC_SOCIAL_PINTEREST: process.env.NEXT_PUBLIC_SOCIAL_PINTEREST,
    NEXT_PUBLIC_SOCIAL_LINKEDIN: process.env.NEXT_PUBLIC_SOCIAL_LINKEDIN,
    NEXT_PUBLIC_SOCIAL_MEDIUM: process.env.NEXT_PUBLIC_SOCIAL_MEDIUM,
    NEXT_PUBLIC_SOCIAL_GITHUB: process.env.NEXT_PUBLIC_SOCIAL_GITHUB,
  });
  const index = loadContent({ mode: env.contentMode });
  const blocking = blockingIssues(index);
  if (blocking.length > 0) {
    const message = `Content validation failed:\n${blocking.map(formatIssue).join('\n')}`;
    if (process.env.NODE_ENV === 'production') throw new Error(message);
    console.warn(message);
  }
  site = { env, index, media: readMediaManifest(index.root), downloads: readDownloadManifest(index.root) };
  return site;
}
