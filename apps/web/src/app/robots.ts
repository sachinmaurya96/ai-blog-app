import type { MetadataRoute } from 'next';
import { absoluteUrl } from '@promptlab/config';
import { getSite } from '@/lib/site';

export const dynamic = 'force-static';

/**
 * Production allows crawling and points at the sitemap. Preview, development
 * and fixture builds disallow everything (pages also carry noindex, and
 * pages.dev hosts get an X-Robots-Tag header from _headers).
 */
export default function robots(): MetadataRoute.Robots {
  const { env } = getSite();
  if (!env.indexable) {
    return { rules: [{ userAgent: '*', disallow: '/' }] };
  }
  return {
    rules: [{ userAgent: '*', allow: '/', disallow: ['/search/', '/newsletter/confirm/', '/newsletter/unsubscribe/'] }],
    sitemap: absoluteUrl(env.siteUrl, '/sitemap.xml'),
  };
}
