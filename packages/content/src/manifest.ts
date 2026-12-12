import { URLS, absoluteUrl } from '@promptlab/config';
import { allResources, isIndexable } from './queries.ts';
import type { Redirect } from './redirects.ts';
import { aliasesFromRedirects } from './redirects.ts';
import type { ContentIndex } from './types.ts';

/**
 * Public release manifest (served as /release-manifest.json). The newsletter
 * Worker compares it with the deploy event it receives: a post is "new" only
 * if its stable id (and aliases) were never seen before. Contains no PII.
 */
export interface ReleaseItem {
  id: string;
  aliases: string[];
  kind: 'post' | 'skill';
  slug: string;
  url: string;
  title: string;
  description: string;
  publishedAt: string;
  category: string;
  image?: string;
}

export interface ReleaseManifest {
  version: 1;
  generatedAt: string;
  siteUrl: string;
  deployEnv: string;
  contentMode: string;
  /** Git commit the build came from, when the CI exposes it. */
  commit: string | null;
  items: ReleaseItem[];
}

export function buildReleaseManifest(
  index: ContentIndex,
  opts: {
    siteUrl: string;
    deployEnv: string;
    commit: string | null;
    redirects: Redirect[];
    ogImage: (src: string) => string | undefined;
  },
): ReleaseManifest {
  const aliases = aliasesFromRedirects(opts.redirects);
  const items = allResources(index)
    .filter(isIndexable)
    .map((r): ReleaseItem => {
      const path = r.collection === 'posts' ? URLS.post(r.slug) : URLS.skill(r.slug);
      const og = r.cover ? opts.ogImage(r.cover.src) : undefined;
      return {
        id: r.id,
        aliases: aliases.get(r.id) ?? [],
        kind: r.collection === 'posts' ? 'post' : 'skill',
        slug: r.slug,
        url: absoluteUrl(opts.siteUrl, path),
        title: r.title,
        description: r.description,
        publishedAt: r.publishedAt,
        category: r.category,
        image: og ? absoluteUrl(opts.siteUrl, og) : undefined,
      };
    });
  return {
    version: 1,
    generatedAt: new Date().toISOString(),
    siteUrl: opts.siteUrl,
    deployEnv: opts.deployEnv,
    contentMode: index.mode,
    commit: opts.commit,
    items,
  };
}
