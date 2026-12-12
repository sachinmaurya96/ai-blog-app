import fs from 'node:fs';
import path from 'node:path';
import type { ZodType } from 'zod';
import {
  ALLOWED_DOWNLOAD_EXTENSIONS,
  ALLOWED_IMAGE_EXTENSIONS,
  type ContentMode,
} from '@promptlab/config';
import { parseFrontmatter } from './frontmatter.ts';
import { renderMarkdownCached } from './markdown.ts';
import { contentDir, findRepoRoot, mediaSources, resolveInside, resolveMediaPath, skillSourceRoots } from './paths.ts';
import { authorSchema, categorySchema, pageSchema, postSchema, skillSchema } from './schemas.ts';
import type {
  AnyDoc,
  Article,
  Author,
  Category,
  CollectionName,
  ContentImage,
  ContentIndex,
  ContentIssue,
  Page,
  Post,
  Skill,
} from './types.ts';
import { COLLECTIONS } from './types.ts';

export interface LoadOptions {
  mode?: ContentMode;
  root?: string;
  now?: Date;
}

/** Tolerated clock skew between the editor's machine and the build. */
const FUTURE_SKEW_MS = 5 * 60 * 1000;
export const OWNER_MARKER = /\[OWNER(?::[^\]]*)?\]/;

const schemas: Record<CollectionName, ZodType> = {
  posts: postSchema,
  skills: skillSchema,
  categories: categorySchema,
  authors: authorSchema,
  pages: pageSchema,
};

const IGNORED_FILES = new Set(['schema.json', '.gitkeep', '.DS_Store']);

function rel(root: string, file: string): string {
  return path.relative(root, file).split(path.sep).join('/');
}

function image(src: string | undefined, alt: string | undefined, caption?: string): ContentImage | undefined {
  if (!src) return undefined;
  return { src, alt: alt ?? '', caption };
}

export function resolveMode(mode?: ContentMode): ContentMode {
  const fromEnv = process.env.CONTENT_MODE ?? process.env.NEXT_PUBLIC_CONTENT_MODE;
  return mode ?? (fromEnv === 'fixtures' ? 'fixtures' : 'production');
}

export function loadContent(options: LoadOptions = {}): ContentIndex {
  const mode = resolveMode(options.mode);
  const root = options.root ?? findRepoRoot();
  const now = options.now ?? new Date();
  const dir = contentDir(root, mode);
  const issues: ContentIssue[] = [];
  const all: AnyDoc[] = [];

  const issue = (i: Omit<ContentIssue, 'affectsLive'> & { affectsLive?: boolean }) =>
    issues.push({ affectsLive: true, ...i });

  for (const collection of COLLECTIONS) {
    const colDir = path.join(dir, collection);
    if (!fs.existsSync(colDir)) continue;
    for (const entry of fs.readdirSync(colDir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      if (!entry.isFile() || IGNORED_FILES.has(entry.name) || entry.name.startsWith('.')) continue;
      const file = path.join(colDir, entry.name);
      const sourcePath = rel(root, file);
      const ext = path.extname(entry.name).toLowerCase();
      if (ext === '.mdx') {
        issue({
          level: 'error',
          rule: 'file.mdx-unsupported',
          file: sourcePath,
          message: 'MDX documents are not rendered: CMS-authored JSX/JS is never executed on the public site.',
          fix: 'In Outstatic settings choose the .md file extension and re-save the document as Markdown.',
        });
        continue;
      }
      if (ext !== '.md') {
        issue({
          level: 'warning',
          rule: 'file.unknown',
          file: sourcePath,
          message: `Unexpected file "${entry.name}" in a content collection.`,
          fix: 'Remove the file or move it to media/uploads.',
          affectsLive: false,
        });
        continue;
      }

      let parsed: ReturnType<typeof parseFrontmatter>;
      try {
        parsed = parseFrontmatter(fs.readFileSync(file, 'utf8'));
      } catch (err) {
        issue({
          level: 'error',
          rule: 'frontmatter.parse',
          file: sourcePath,
          message: (err as Error).message,
          fix: 'Re-save the document in Outstatic or fix the YAML between the --- lines.',
        });
        continue;
      }

      const isPublished = parsed.data.status === 'published';
      const result = schemas[collection].safeParse(parsed.data);
      if (!result.success) {
        for (const zi of result.error.issues) {
          issue({
            level: 'error',
            rule: 'frontmatter.invalid',
            file: sourcePath,
            field: zi.path.join('.') || undefined,
            message: zi.message,
            fix: `Edit the "${zi.path.join('.') || 'document'}" field in Outstatic.`,
            affectsLive: isPublished,
          });
        }
        continue;
      }

      const data = result.data as Record<string, unknown> & { slug: string; status: 'draft' | 'published' };
      const fileSlug = entry.name.slice(0, -ext.length);
      if (data.slug !== fileSlug) {
        issue({
          level: 'error',
          rule: 'slug.filename-mismatch',
          file: sourcePath,
          field: 'slug',
          message: `Slug "${data.slug}" does not match the file name "${fileSlug}".`,
          fix: 'Outstatic names files after the slug; rename the file or restore the original slug.',
          affectsLive: isPublished,
        });
        continue;
      }

      const fixture = data.fixture === true;
      if (mode === 'production' && fixture) {
        issue({
          level: 'error',
          rule: 'fixture.leak',
          file: sourcePath,
          message: 'A fixture document is inside the production content directory.',
          fix: 'Move illustrative fixtures to fixtures/content; production content must be real.',
        });
        continue;
      }
      if (mode === 'fixtures' && !fixture) {
        issue({
          level: 'error',
          rule: 'fixture.unlabelled',
          file: sourcePath,
          message: 'Fixture documents must be labelled with fixture: true.',
          fix: 'Add "fixture: true" to the frontmatter.',
        });
        continue;
      }

      const base = {
        collection,
        slug: data.slug,
        title: data.title as string,
        status: data.status,
        sourcePath,
        body: parsed.body,
        fixture,
        live: false,
      };

      if (collection === 'posts' || collection === 'skills') {
        const d = data as unknown as Record<string, never> & ReturnType<typeof postSchema.parse>;
        const publishedAt = d.publishedAt;
        if (isPublished && !publishedAt) {
          issue({
            level: 'error',
            rule: 'date.missing',
            file: sourcePath,
            field: 'publishedAt',
            message: 'Published documents need a publish date.',
            fix: 'Set the publish date in Outstatic.',
          });
        }
        const future = publishedAt ? new Date(publishedAt).getTime() > now.getTime() + FUTURE_SKEW_MS : false;
        if (isPublished && future) {
          issue({
            level: 'error',
            rule: 'date.future',
            file: sourcePath,
            field: 'publishedAt',
            message: `Publish date ${publishedAt} is in the future, and scheduled publishing is not configured.`,
            fix: 'Keep the document as a draft until it is ready, then publish it with the current date.',
          });
        }
        const article: Article = {
          ...base,
          collection,
          id: `${collection === 'posts' ? 'post' : 'skill'}:${data.slug}`,
          description: d.description,
          publishedAt: publishedAt ?? '',
          updatedAt: d.updatedAt,
          authorSlug: d.authorSlug,
          category: d.category,
          tags: d.tags,
          cover: image(d.coverImage, d.coverAlt, d.coverCaption),
          seoTitle: d.seoTitle,
          seoDescription: d.seoDescription,
          canonicalOverride: d.canonicalOverride,
          noindex: d.noindex,
          featured: d.featured,
          primaryKeyword: d.primaryKeyword,
          secondaryKeywords: d.secondaryKeywords,
          testedModel: d.testedModel,
          testedAt: d.testedAt,
          live: isPublished && Boolean(publishedAt) && !future,
        };
        if (collection === 'skills') {
          const s = data as unknown as ReturnType<typeof skillSchema.parse>;
          const skill: Skill = {
            ...article,
            collection: 'skills',
            version: s.version,
            compatibleTools: s.compatibleTools,
            downloadPath: s.downloadPath,
            license: s.license,
            installGuide: s.installGuide,
            changelog: s.changelog,
            lastTestedAt: s.lastTestedAt,
          };
          all.push(skill);
        } else {
          all.push({ ...article, collection: 'posts' } as Post);
        }
      } else if (collection === 'categories') {
        const c = data as unknown as ReturnType<typeof categorySchema.parse>;
        all.push({
          ...base,
          collection: 'categories',
          id: `category:${c.slug}`,
          slug: c.slug,
          description: c.description,
          order: c.order,
          cover: image(c.coverImage, c.coverAlt),
          live: isPublished,
        } satisfies Category);
      } else if (collection === 'authors') {
        const a = data as unknown as ReturnType<typeof authorSchema.parse>;
        const candidates: [string, string | undefined][] = [
          ['Website', a.website],
          ['LinkedIn', a.linkedin],
          ['GitHub', a.github],
          ['Pinterest', a.pinterest],
          ['X', a.x],
        ];
        const links = candidates.flatMap(([label, url]) => (url ? [{ label, url }] : []));
        all.push({
          ...base,
          collection: 'authors',
          id: `author:${a.slug}`,
          description: a.description,
          role: a.role,
          expertise: a.expertise,
          links,
          avatar: image(a.avatar, a.avatarAlt),
          live: isPublished,
        } satisfies Author);
      } else {
        const p = data as unknown as ReturnType<typeof pageSchema.parse>;
        all.push({
          ...base,
          collection: 'pages',
          id: `page:${p.slug}`,
          slug: p.slug,
          description: p.description,
          updatedAt: p.updatedAt,
          live: isPublished,
        } satisfies Page);
      }
    }
  }

  validateReferences(all, issues, root, mode);

  const byDate = (a: Article, b: Article) => b.publishedAt.localeCompare(a.publishedAt) || a.slug.localeCompare(b.slug);
  const live = all.filter((d) => d.live);
  const posts = live.filter((d): d is Post => d.collection === 'posts').sort(byDate);
  const skills = live.filter((d): d is Skill => d.collection === 'skills').sort(byDate);
  const categories = live
    .filter((d): d is Category => d.collection === 'categories')
    .sort((a, b) => a.order - b.order || a.slug.localeCompare(b.slug));
  const authors = live.filter((d): d is Author => d.collection === 'authors');
  const pages = live.filter((d): d is Page => d.collection === 'pages');

  const privateMarkers = all
    .filter((d) => !d.live)
    .flatMap((d) => {
      const markers = [d.title];
      const snippet = d.body.replace(/\s+/g, ' ').trim().slice(40, 110).trim();
      if (snippet.length >= 40) markers.push(snippet);
      return markers;
    })
    .filter((m) => m.length >= 12 && !live.some((l) => l.title === m));

  return { mode, root, contentDir: dir, all, posts, skills, categories, authors, pages, issues, privateMarkers };
}

function validateReferences(all: AnyDoc[], issues: ContentIssue[], root: string, mode: ContentMode): void {
  const sources = mediaSources(root, mode);
  const skillRoots = skillSourceRoots(root, mode);
  const categories = new Map(all.filter((d) => d.collection === 'categories').map((d) => [d.slug, d]));
  const authors = new Map(all.filter((d) => d.collection === 'authors').map((d) => [d.slug, d]));

  for (const doc of all) {
    const live = doc.live;
    const push = (i: Omit<ContentIssue, 'file' | 'affectsLive'>) =>
      issues.push({ ...i, file: doc.sourcePath, affectsLive: live });

    const checkImage = (img: ContentImage | undefined, field: string) => {
      if (!img) return;
      const ext = path.extname(img.src).toLowerCase();
      if (!(ALLOWED_IMAGE_EXTENSIONS as readonly string[]).includes(ext)) {
        push({
          level: 'error',
          rule: 'media.type',
          field,
          message: `"${img.src}" is not an allowed image type (${ALLOWED_IMAGE_EXTENSIONS.join(', ')}). SVG is not accepted because it can carry scripts.`,
          fix: 'Upload a JPEG, PNG, WebP or AVIF file through the Outstatic media library.',
        });
        return;
      }
      const resolved = resolveMediaPath(img.src, sources);
      if (!resolved) {
        push({
          level: 'error',
          rule: 'media.path',
          field,
          message: `"${img.src}" is outside the allowed media folders.`,
          fix: 'Use an image uploaded through Outstatic (paths start with /media/uploads/).',
        });
      } else if (!fs.existsSync(resolved.file)) {
        push({
          level: 'error',
          rule: 'media.missing',
          field,
          message: `Image file for "${img.src}" does not exist in the repository.`,
          fix: 'Re-upload the image or pull the latest commit that contains it.',
        });
      }
      if (!img.alt.trim()) {
        push({
          level: 'error',
          rule: 'media.alt',
          field,
          message: `Image "${img.src}" has no alt text.`,
          fix: 'Describe what the image shows; use an empty alt only for purely decorative images in the body.',
        });
      }
    };

    if (OWNER_MARKER.test(doc.body) || OWNER_MARKER.test(JSON.stringify({ ...doc, body: '' }))) {
      push({
        level: 'warning',
        rule: 'owner.placeholder',
        message: 'Contains [OWNER: …] placeholders that only the site owner can complete.',
        fix: 'Replace every [OWNER: …] marker with real, accurate details before launch.',
      });
    }

    if (doc.collection === 'posts' || doc.collection === 'skills') {
      const cat = categories.get(doc.category);
      if (!cat || !cat.live) {
        push({
          level: 'error',
          rule: 'ref.category',
          field: 'category',
          message: `Category "${doc.category}" is missing or not published.`,
          fix: 'Publish the category document or choose another category.',
        });
      }
      const author = authors.get(doc.authorSlug);
      if (!author || !author.live) {
        push({
          level: 'error',
          rule: 'ref.author',
          field: 'authorSlug',
          message: `Author "${doc.authorSlug}" is missing or not published.`,
          fix: 'Publish a matching document in the Authors collection, or correct the slug.',
        });
      }
      checkImage(doc.cover, 'coverImage');
      if (doc.canonicalOverride) {
        let ok = false;
        try {
          const u = new URL(doc.canonicalOverride);
          ok = u.protocol === 'https:' && !u.username && !u.password && !u.hash;
        } catch {
          ok = false;
        }
        if (!ok) {
          push({
            level: 'error',
            rule: 'seo.canonical',
            field: 'canonicalOverride',
            message: `Canonical override "${doc.canonicalOverride}" is not a clean absolute https URL.`,
            fix: 'Leave empty to use the page itself, or enter the reviewed https URL of the original.',
          });
        }
      }
      const rendered = renderMarkdownCached(doc.id, doc.body);
      rendered.analysis.images.forEach((img, i) =>
        checkImage({ src: img.src, alt: img.alt, caption: img.caption }, `content image ${i + 1}`),
      );
      for (const link of rendered.analysis.links) {
        if (/^(javascript|data|vbscript):/i.test(link.href.trim())) {
          push({
            level: 'error',
            rule: 'link.unsafe',
            message: `Unsafe link "${link.href}".`,
            fix: 'Use http(s), mailto or site-relative links only.',
          });
        }
      }
      if (doc.updatedAt && doc.publishedAt && doc.updatedAt < doc.publishedAt) {
        push({
          level: 'warning',
          rule: 'date.order',
          field: 'updatedAt',
          message: 'The updated date is earlier than the publish date.',
          fix: 'Clear the updated date or set it to when the article was materially revised.',
        });
      }
      if (doc.collection === 'skills') validateDownload(doc, push, sources, skillRoots);
    }

    if (doc.collection === 'categories') checkImage(doc.cover, 'coverImage');
    if (doc.collection === 'authors') checkImage(doc.avatar, 'avatar');
  }
}

function validateDownload(
  skill: Skill,
  push: (i: Omit<ContentIssue, 'file' | 'affectsLive'>) => void,
  sources: Record<string, string>,
  skillRoots: Record<string, string>,
): void {
  const p = skill.downloadPath.trim();
  const folderRoot = Object.entries(skillRoots).find(([prefix]) => p.startsWith(prefix));
  if (folderRoot) {
    const dir = resolveInside(folderRoot[1], p.slice(folderRoot[0].length).replace(/\/+$/, ''));
    if (!dir || !fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) {
      push({
        level: 'error',
        rule: 'download.missing',
        field: 'downloadPath',
        message: `Skill folder "${p}" does not exist.`,
        fix: `Create ${p}/SKILL.md in the repository or correct the path.`,
      });
      return;
    }
    if (!fs.existsSync(path.join(dir, 'SKILL.md'))) {
      push({
        level: 'error',
        rule: 'download.skill-md',
        field: 'downloadPath',
        message: `Skill folder "${p}" has no SKILL.md.`,
        fix: 'Every downloadable skill folder needs a SKILL.md at its root.',
      });
    }
    return;
  }
  const ext = path.extname(p).toLowerCase();
  const media = resolveMediaPath(p, sources);
  if (!media || !(ALLOWED_DOWNLOAD_EXTENSIONS as readonly string[]).includes(ext)) {
    push({
      level: 'error',
      rule: 'download.path',
      field: 'downloadPath',
      message: `Download "${p}" is not an allowed path. Use skills-src/<folder> or an uploaded .zip/.md under /media/uploads/.`,
      fix: 'Point the download at an allow-listed location.',
    });
    return;
  }
  if (!fs.existsSync(media.file)) {
    push({
      level: 'error',
      rule: 'download.missing',
      field: 'downloadPath',
      message: `Download file for "${p}" does not exist.`,
      fix: 'Upload the file again or correct the path.',
    });
  }
}

/** Issues that must stop a build: errors on documents that would go live. */
export function blockingIssues(index: ContentIndex): ContentIssue[] {
  return index.issues.filter((i) => i.level === 'error' && i.affectsLive);
}

export function formatIssue(i: ContentIssue): string {
  const where = i.field ? `${i.file} [${i.field}]` : i.file;
  return `${i.level.toUpperCase()} ${i.rule} — ${where}\n    ${i.message}\n    Fix: ${i.fix}`;
}
