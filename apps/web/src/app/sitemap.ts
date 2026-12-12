import type { MetadataRoute } from 'next';
import { absoluteUrl } from '@promptlab/config';
import { URLS } from '@promptlab/config/site';
import {
  allResources,
  categoriesWithContent,
  isIndexable,
  lastModified,
  latestDate,
  resourcesByAuthor,
  resourcesInCategory,
} from '@promptlab/content';
import { getSite } from '@/lib/site';

export const dynamic = 'force-static';

/** Canonical, indexable, published routes only — with meaningful lastmod. */
export default function sitemap(): MetadataRoute.Sitemap {
  const { env, index } = getSite();
  const url = (path: string) => absoluteUrl(env.siteUrl, path);
  const resources = allResources(index).filter(isIndexable);
  const entries: MetadataRoute.Sitemap = [];
  const latest = latestDate(resources);

  entries.push({ url: url('/'), ...(latest ? { lastModified: latest } : {}) });
  if (index.posts.some(isIndexable)) entries.push({ url: url(URLS.blog()), lastModified: latestDate(index.posts.filter(isIndexable)) });
  if (resources.length > 0) entries.push({ url: url(URLS.promptsHub()), lastModified: latest });
  if (index.skills.some(isIndexable)) entries.push({ url: url(URLS.skills()), lastModified: latestDate(index.skills.filter(isIndexable)) });

  for (const { category } of categoriesWithContent(index)) {
    const items = resourcesInCategory(index, category.slug).filter(isIndexable);
    if (items.length > 0) entries.push({ url: url(URLS.category(category.slug)), lastModified: latestDate(items) });
  }
  for (const r of resources) {
    const path = r.collection === 'posts' ? URLS.post(r.slug) : URLS.skill(r.slug);
    entries.push({
      url: url(path),
      lastModified: lastModified(r),
      ...(r.cover && getSite().media.entries[r.cover.src]
        ? { images: [url(getSite().media.entries[r.cover.src]!.fallback.url)] }
        : {}),
    });
  }
  for (const a of index.authors) {
    const items = resourcesByAuthor(index, a.slug).filter(isIndexable);
    if (items.length > 0) entries.push({ url: url(URLS.author(a.slug)), lastModified: latestDate(items) });
  }
  for (const p of index.pages) {
    entries.push({ url: url(URLS.page(p.slug)), ...(p.updatedAt ? { lastModified: p.updatedAt } : {}) });
  }
  entries.push({ url: url(URLS.newsletter()) });
  return entries;
}
