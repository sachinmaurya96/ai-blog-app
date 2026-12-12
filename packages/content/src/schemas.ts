import { z } from 'zod';
import { CATEGORY_SLUGS, PAGE_SLUGS } from '@promptlab/config';

/**
 * Zod schemas for the frontmatter Outstatic 2.x writes. Built-in fields are
 * title, status, author {name, picture}, slug and publishedAt; everything else
 * is a custom field declared in outstatic/content/<collection>/schema.json.
 *
 * Value shapes (verified in outstatic@2.2.5 source):
 *   Tags    -> [{ label, value }]
 *   Select  -> "value"
 *   Date    -> ISO 8601 string
 *   Image   -> public path string
 *   Boolean -> true | false
 */

export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const empty = (v: unknown) => v === null || v === undefined || (typeof v === 'string' && v.trim() === '');

const optionalString = z.preprocess(
  (v) => (empty(v) ? undefined : v),
  z.string().trim().optional(),
);

const requiredString = (label: string) =>
  z.preprocess((v) => (empty(v) ? undefined : v), z.string({ error: `${label} is required.` }).trim().min(1));

export function normalizeDate(value: unknown): string | undefined {
  if (empty(value)) return undefined;
  const d = value instanceof Date ? value : typeof value === 'string' ? new Date(value) : undefined;
  if (!d || Number.isNaN(d.getTime())) return undefined;
  return d.toISOString();
}

const optionalDate = z.preprocess(
  (v) => (empty(v) ? undefined : v),
  z
    .union([z.string(), z.date()])
    .optional()
    .transform((v, ctx) => {
      if (v === undefined) return undefined;
      const iso = normalizeDate(v);
      if (!iso) {
        ctx.addIssue({ code: 'custom', message: `"${String(v)}" is not a valid date.` });
        return z.NEVER;
      }
      return iso;
    }),
);

const tagList = z.preprocess(
  (v) => {
    if (empty(v)) return [];
    if (typeof v === 'string') return v.split(',');
    return v;
  },
  z
    .array(
      z.union([
        z.string(),
        z.object({ label: z.string().optional(), value: z.string() }).transform((t) => t.label ?? t.value),
      ]),
    )
    .transform((items) => [...new Set(items.map((s) => s.trim()).filter(Boolean))]),
);

const bool = z.preprocess(
  (v) => (v === 'true' ? true : v === 'false' ? false : empty(v) ? false : v),
  z.boolean(),
);

const image = optionalString;

const status = z.enum(['draft', 'published'], { error: 'Status must be "draft" or "published".' });

const slug = z
  .string({ error: 'Slug is required.' })
  .trim()
  .regex(SLUG_PATTERN, 'Use lowercase letters, numbers and single hyphens only (no dots or spaces).')
  .max(120, 'Keep slugs under 120 characters.');

const common = {
  title: requiredString('Title'),
  status,
  slug,
  // Outstatic stores the GitHub name/avatar of the editor here. We never
  // render it: public authorship comes from the explicit authorSlug field.
  author: z.unknown().optional(),
  fixture: bool.optional(),
};

const articleFields = {
  ...common,
  publishedAt: optionalDate,
  updatedAt: optionalDate,
  description: requiredString('Description'),
  category: z.enum(CATEGORY_SLUGS, { error: `Category must be one of: ${CATEGORY_SLUGS.join(', ')}.` }),
  authorSlug: requiredString('Author slug'),
  tags: tagList,
  coverImage: image,
  coverAlt: optionalString,
  coverCaption: optionalString,
  seoTitle: optionalString,
  seoDescription: optionalString,
  canonicalOverride: optionalString,
  noindex: bool,
  featured: bool,
  primaryKeyword: optionalString,
  secondaryKeywords: tagList,
  testedModel: optionalString,
  testedAt: optionalDate,
};

export const postSchema = z.object(articleFields);

export const skillSchema = z.object({
  ...articleFields,
  version: requiredString('Version').pipe(
    z.string().regex(/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/, 'Use semantic versioning, e.g. 1.0.0.'),
  ),
  compatibleTools: tagList,
  downloadPath: requiredString('Download path'),
  license: requiredString('License'),
  installGuide: requiredString('Install guide'),
  changelog: optionalString,
  lastTestedAt: optionalDate,
});

export const categorySchema = z.object({
  ...common,
  publishedAt: optionalDate,
  slug: z.enum(CATEGORY_SLUGS, { error: `Category slug must be one of: ${CATEGORY_SLUGS.join(', ')}.` }),
  description: requiredString('Description'),
  order: z.preprocess((v) => (empty(v) ? 100 : typeof v === 'string' ? Number(v) : v), z.number().int()),
  coverImage: image,
  coverAlt: optionalString,
});

const httpsUrl = z.preprocess(
  (v) => (empty(v) ? undefined : v),
  z.url({ protocol: /^https$/, error: 'Profile links must be https URLs.' }).optional(),
);

export const authorSchema = z.object({
  ...common,
  publishedAt: optionalDate,
  description: requiredString('Short bio'),
  role: optionalString,
  expertise: optionalString,
  website: httpsUrl,
  linkedin: httpsUrl,
  github: httpsUrl,
  pinterest: httpsUrl,
  x: httpsUrl,
  avatar: image,
  avatarAlt: optionalString,
});

export const pageSchema = z.object({
  ...common,
  publishedAt: optionalDate,
  slug: z.enum(PAGE_SLUGS, { error: `Page slug must be one of: ${PAGE_SLUGS.join(', ')}.` }),
  description: requiredString('Description'),
  updatedAt: optionalDate,
});
