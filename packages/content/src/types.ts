import type { CategorySlug, PageSlug } from '@promptlab/config';

export type CollectionName = 'posts' | 'skills' | 'categories' | 'authors' | 'pages';
export const COLLECTIONS: readonly CollectionName[] = ['posts', 'skills', 'categories', 'authors', 'pages'];

export type Status = 'draft' | 'published';

export interface ContentImage {
  /** Public URL path, e.g. /media/uploads/photo-ab12.jpg */
  src: string;
  alt: string;
  caption?: string;
}

interface DocBase {
  /** Stable identifier used by manifests and the newsletter ledger. */
  id: string;
  collection: CollectionName;
  slug: string;
  title: string;
  status: Status;
  /** Repository-relative source path, for actionable errors. */
  sourcePath: string;
  /** Markdown body (never executed). */
  body: string;
  fixture: boolean;
  /** True when visible in this build: published, not future-dated. */
  live: boolean;
}

export interface Category extends DocBase {
  collection: 'categories';
  slug: CategorySlug;
  description: string;
  order: number;
  cover?: ContentImage;
}

export interface AuthorLink {
  label: string;
  url: string;
}

export interface Author extends DocBase {
  collection: 'authors';
  description: string;
  role?: string;
  expertise?: string;
  links: AuthorLink[];
  avatar?: ContentImage;
}

export interface Article extends DocBase {
  collection: 'posts' | 'skills';
  description: string;
  publishedAt: string;
  updatedAt?: string;
  authorSlug: string;
  category: CategorySlug;
  tags: string[];
  cover?: ContentImage;
  seoTitle?: string;
  seoDescription?: string;
  canonicalOverride?: string;
  noindex: boolean;
  featured: boolean;
  primaryKeyword?: string;
  secondaryKeywords: string[];
  testedModel?: string;
  testedAt?: string;
}

export interface Post extends Article {
  collection: 'posts';
}

export interface Skill extends Article {
  collection: 'skills';
  version: string;
  compatibleTools: string[];
  /** skills-src/<folder> (zipped at build) or /media/uploads/<file>.zip|.md */
  downloadPath: string;
  license: string;
  installGuide: string;
  changelog?: string;
  lastTestedAt?: string;
}

export interface Page extends DocBase {
  collection: 'pages';
  slug: PageSlug;
  description: string;
  updatedAt?: string;
}

export type AnyDoc = Post | Skill | Category | Author | Page;

export type IssueLevel = 'error' | 'warning';

export interface ContentIssue {
  level: IssueLevel;
  /** Rule identifier, e.g. "frontmatter.required" */
  rule: string;
  file: string;
  field?: string;
  message: string;
  fix: string;
  /** Whether the issue affects a document that is live in this build. */
  affectsLive: boolean;
}

export interface ContentIndex {
  mode: 'production' | 'fixtures';
  root: string;
  contentDir: string;
  /** Every parsed document, including drafts (for reports only). */
  all: AnyDoc[];
  posts: Post[];
  skills: Skill[];
  categories: Category[];
  authors: Author[];
  pages: Page[];
  issues: ContentIssue[];
  /** Strings that must never appear in public output (draft titles, bodies). */
  privateMarkers: string[];
}
