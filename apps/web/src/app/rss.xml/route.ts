import { absoluteUrl } from '@promptlab/config';
import { URLS } from '@promptlab/config/site';
import { allResources, findCategory, isIndexable, lastModified } from '@promptlab/content';
import { getSite } from '@/lib/site';
import { escapeXml } from '@/lib/xml';

export const dynamic = 'force-static';

export function GET() {
  const { env, index } = getSite();
  const items = allResources(index).filter(isIndexable).slice(0, 50);
  const self = absoluteUrl(env.siteUrl, URLS.rss());
  const updated = items[0] ? new Date(lastModified(items[0])).toUTCString() : undefined;
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
<title>${escapeXml(env.siteName)}</title>
<link>${escapeXml(absoluteUrl(env.siteUrl, '/'))}</link>
<description>${escapeXml('Tested AI prompts and downloadable Claude skills for photography, product images, graphic design and 3D.')}</description>
<language>en-gb</language>
<atom:link href="${escapeXml(self)}" rel="self" type="application/rss+xml"/>
${updated ? `<lastBuildDate>${updated}</lastBuildDate>` : ''}
${items
  .map((r) => {
    const link = absoluteUrl(env.siteUrl, r.collection === 'posts' ? URLS.post(r.slug) : URLS.skill(r.slug));
    const cat = findCategory(index, r.category);
    return `<item>
<title>${escapeXml(r.title)}</title>
<link>${escapeXml(link)}</link>
<guid isPermaLink="false">${escapeXml(`${env.siteUrl.replace(/^https?:\/\//, '')}:${r.id}`)}</guid>
<pubDate>${new Date(r.publishedAt).toUTCString()}</pubDate>
<description>${escapeXml(r.description)}</description>
${cat ? `<category>${escapeXml(cat.title)}</category>` : ''}
</item>`;
  })
  .join('\n')}
</channel>
</rss>
`;
  return new Response(xml, { headers: { 'content-type': 'application/rss+xml; charset=utf-8' } });
}
