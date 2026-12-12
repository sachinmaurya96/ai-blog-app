import 'server-only';
import type { Metadata } from 'next';
import { absoluteUrl, URLS } from '@promptlab/config';
import { lastModified, type Article, type Author } from '@promptlab/content';
import { getSite } from './site';

export const DEFAULT_OG_IMAGE = '/og-default.png';

interface PageMetaInput {
  title: string;
  description: string;
  path: string;
  /** Absolute title (skip the site-name template). */
  absoluteTitle?: boolean;
  noindex?: boolean;
  image?: { url: string; width: number; height: number; alt: string };
  type?: 'website' | 'article' | 'profile';
  publishedTime?: string;
  modifiedTime?: string;
  canonical?: string;
}

export function pageMetadata(input: PageMetaInput): Metadata {
  const { env } = getSite();
  const canonical = input.canonical ?? absoluteUrl(env.siteUrl, input.path);
  const image = input.image ?? {
    url: DEFAULT_OG_IMAGE,
    width: 1200,
    height: 630,
    alt: `${env.siteName} — AI prompts and skills for visual work`,
  };
  const indexable = env.indexable && !input.noindex;
  return {
    title: input.absoluteTitle ? { absolute: input.title } : input.title,
    description: input.description,
    alternates: { canonical },
    // Pages hidden on a production site still pass link signals; non-production builds hide everything.
    robots: indexable ? { index: true, follow: true } : { index: false, follow: env.indexable },
    openGraph: {
      type: input.type ?? 'website',
      url: canonical,
      title: input.title,
      description: input.description,
      siteName: env.siteName,
      locale: 'en_GB',
      images: [{ url: absoluteUrl(env.siteUrl, image.url), width: image.width, height: image.height, alt: image.alt }],
      ...(input.publishedTime ? { publishedTime: input.publishedTime } : {}),
      ...(input.modifiedTime ? { modifiedTime: input.modifiedTime } : {}),
    },
    twitter: {
      card: 'summary_large_image',
      title: input.title,
      description: input.description,
      images: [absoluteUrl(env.siteUrl, image.url)],
    },
  };
}

export function ogImageFor(src: string | undefined, alt: string) {
  if (!src) return undefined;
  const entry = getSite().media.entries[src];
  return entry ? { url: entry.og.url, width: entry.og.width, height: entry.og.height, alt } : undefined;
}

export function articlePath(doc: Article): string {
  return doc.collection === 'posts' ? URLS.post(doc.slug) : URLS.skill(doc.slug);
}

export function articleMetadata(doc: Article): Metadata {
  return pageMetadata({
    title: doc.seoTitle || doc.title,
    absoluteTitle: Boolean(doc.seoTitle),
    description: doc.seoDescription || doc.description,
    path: articlePath(doc),
    canonical: doc.canonicalOverride,
    noindex: doc.noindex || doc.fixture,
    image: ogImageFor(doc.cover?.src, doc.cover?.alt ?? doc.title),
    type: 'article',
    publishedTime: doc.publishedAt,
    modifiedTime: lastModified(doc),
  });
}

/** JSON-LD must never break out of its <script>: escape "<". */
export function jsonLdString(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}

export function organizationLd() {
  const { env } = getSite();
  return {
    '@type': 'Organization',
    '@id': `${env.siteUrl}/#organization`,
    name: env.siteName,
    url: `${env.siteUrl}/`,
    ...(env.social.length ? { sameAs: env.social.map((s) => s.url) } : {}),
  };
}

export function breadcrumbLd(items: { name: string; path: string }[]) {
  const { env } = getSite();
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: item.name,
      item: absoluteUrl(env.siteUrl, item.path),
    })),
  };
}

export function articleLd(doc: Article, author: Author | undefined) {
  const { env, media } = getSite();
  const url = absoluteUrl(env.siteUrl, articlePath(doc));
  const cover = doc.cover ? media.entries[doc.cover.src] : undefined;
  return {
    '@type': doc.collection === 'posts' ? 'BlogPosting' : 'TechArticle',
    '@id': `${url}#article`,
    headline: doc.title,
    description: doc.description,
    datePublished: doc.publishedAt,
    dateModified: lastModified(doc),
    mainEntityOfPage: { '@type': 'WebPage', '@id': url },
    url,
    ...(cover
      ? {
          image: [
            absoluteUrl(env.siteUrl, cover.og.url),
            absoluteUrl(env.siteUrl, cover.fallback.url),
          ],
        }
      : {}),
    ...(author
      ? { author: { '@type': 'Person', name: author.title, url: absoluteUrl(env.siteUrl, URLS.author(author.slug)) } }
      : {}),
    publisher: { '@id': `${env.siteUrl}/#organization` },
    articleSection: doc.category,
    ...(doc.tags.length ? { keywords: doc.tags.join(', ') } : {}),
    inLanguage: 'en',
  };
}

export function graph(...nodes: object[]) {
  return { '@context': 'https://schema.org', '@graph': nodes };
}
