import type { CategorySlug } from '@promptlab/config';
import type { Article, Author, Category, ContentIndex, Page, Post, Skill } from './types.ts';

export type Resource = Post | Skill;

export function allResources(index: ContentIndex): Resource[] {
  return [...index.posts, ...index.skills].sort(
    (a, b) => b.publishedAt.localeCompare(a.publishedAt) || a.slug.localeCompare(b.slug),
  );
}

/** Indexable = live and not marked noindex and canonical to itself. */
export function isIndexable(doc: Article): boolean {
  return doc.live && !doc.noindex && !doc.canonicalOverride;
}

export function findPost(index: ContentIndex, slug: string): Post | undefined {
  return index.posts.find((p) => p.slug === slug);
}

export function findSkill(index: ContentIndex, slug: string): Skill | undefined {
  return index.skills.find((s) => s.slug === slug);
}

export function findCategory(index: ContentIndex, slug: string): Category | undefined {
  return index.categories.find((c) => c.slug === slug);
}

export function findAuthor(index: ContentIndex, slug: string): Author | undefined {
  return index.authors.find((a) => a.slug === slug);
}

export function findPage(index: ContentIndex, slug: string): Page | undefined {
  return index.pages.find((p) => p.slug === slug);
}

export function resourcesInCategory(index: ContentIndex, slug: CategorySlug): Resource[] {
  return allResources(index).filter((r) => r.category === slug);
}

export function resourcesByAuthor(index: ContentIndex, slug: string): Resource[] {
  return allResources(index).filter((r) => r.authorSlug === slug);
}

/** Categories that hold at least one live resource (shown in navigation). */
export function categoriesWithContent(index: ContentIndex): { category: Category; count: number }[] {
  return index.categories
    .map((category) => ({ category, count: resourcesInCategory(index, category.slug).length }))
    .filter((c) => c.count > 0);
}

/**
 * Related resources from real relationships only: same category scores 3,
 * each shared tag scores 1. Ties break on recency.
 */
export function relatedResources(index: ContentIndex, doc: Resource, limit = 3): Resource[] {
  const tags = new Set(doc.tags.map((t) => t.toLowerCase()));
  return allResources(index)
    .filter((r) => r.id !== doc.id)
    .map((r) => ({
      r,
      score: (r.category === doc.category ? 3 : 0) + r.tags.filter((t) => tags.has(t.toLowerCase())).length,
    }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || b.r.publishedAt.localeCompare(a.r.publishedAt))
    .slice(0, limit)
    .map((x) => x.r);
}

export function featuredResource(index: ContentIndex): Resource | undefined {
  const all = allResources(index);
  return all.find((r) => r.featured && r.cover) ?? all.find((r) => r.cover);
}

export function lastModified(doc: Article): string {
  return doc.updatedAt && doc.updatedAt > doc.publishedAt ? doc.updatedAt : doc.publishedAt;
}

export function latestDate(docs: Article[]): string | undefined {
  return docs.map(lastModified).sort().at(-1);
}

export function paginate<T>(items: T[], perPage: number): T[][] {
  const pages: T[][] = [];
  for (let i = 0; i < items.length; i += perPage) pages.push(items.slice(i, i + perPage));
  return pages.length > 0 ? pages : [[]];
}
