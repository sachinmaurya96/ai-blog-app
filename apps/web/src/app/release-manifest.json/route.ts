import { buildReleaseManifest, checkRedirects, liveRoutes, readRedirects } from '@promptlab/content';
import { getSite } from '@/lib/site';

export const dynamic = 'force-static';

/** Non-PII manifest of live resources, verified by the newsletter Worker. */
export function GET() {
  const { env, index, media } = getSite();
  const { redirects } = checkRedirects(readRedirects(index.root), liveRoutes(index));
  const manifest = buildReleaseManifest(index, {
    siteUrl: env.siteUrl,
    deployEnv: env.deployEnv,
    commit: process.env.GIT_COMMIT_SHA || process.env.CF_PAGES_COMMIT_SHA || null,
    redirects,
    ogImage: (src) => media.entries[src]?.og.url,
  });
  return Response.json(manifest);
}
