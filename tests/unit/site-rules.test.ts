import fs from 'node:fs';
import path from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  aliasesFromRedirects,
  authorSchema,
  buildReleaseManifest,
  buildSeoReport,
  categorySchema,
  checkRedirects,
  containsPhrase,
  loadContent,
  pageSchema,
  postSchema,
  relatedResources,
  skillSchema,
  toPagesRedirects,
} from '@promptlab/content';
import { resetAnalyticsDedup, sanitizeEvent, track } from '../../apps/web/src/lib/analytics';
import { safeExcerpt } from '../../apps/web/src/lib/search';
import { COLLECTIONS } from '../../scripts/outstatic-collections';

const root = path.resolve(import.meta.dirname, '../..');

describe('redirects', () => {
  const live = new Set(['/blog/new/', '/blog/other/']);
  const r = (from: string, to: string) => ({ from, to, status: 301 as const, reason: 'moved', date: '2026-12-01' });

  it('accepts a valid redirect and emits Pages rules with and without trailing slash', () => {
    const res = checkRedirects([r('/blog/old/', '/blog/new/')], live);
    expect(res.errors).toEqual([]);
    expect(toPagesRedirects(res.redirects)).toContain('/blog/old/ /blog/new/ 301\n/blog/old /blog/new/ 301');
  });

  it('rejects loops, chains, homepage catch-alls, shadowed pages and dead targets', () => {
    const res = checkRedirects(
      [
        r('/blog/a/', '/blog/a/'),
        r('/blog/b/', '/blog/c/'),
        r('/blog/c/', '/blog/new/'),
        r('/blog/d/', '/'),
        r('/blog/new/', '/blog/other/'),
        r('/blog/e/', '/blog/missing/'),
      ],
      live,
    );
    const text = res.errors.join('\n');
    expect(text).toMatch(/redirects to itself/);
    expect(text).toMatch(/Chain/);
    expect(text).toMatch(/homepage/);
    expect(text).toMatch(/live page; a redirect would hide it/);
    expect(text).toMatch(/not a live page/);
  });

  it('keeps stable newsletter ids across slug renames', () => {
    expect(aliasesFromRedirects([r('/blog/old/', '/blog/new/')]).get('post:new')).toEqual(['post:old']);
  });
});

describe('analytics events', () => {
  beforeEach(() => resetAnalyticsDedup());

  it('allows only documented events and parameters', () => {
    expect(sanitizeEvent('copy_prompt', { post_slug: 'a-post', prompt_id: 'prompt-1' })).toEqual({
      post_slug: 'a-post',
      prompt_id: 'prompt-1',
    });
    // @ts-expect-error unknown parameter
    expect(sanitizeEvent('copy_prompt', { prompt_text: 'x' })).toBeNull();
    // @ts-expect-error unknown event
    expect(sanitizeEvent('page_secret', {})).toBeNull();
  });

  it('rejects anything that looks like an email address or free text', () => {
    expect(sanitizeEvent('share_click', { channel: 'me@example.org', post_slug: 'x' })).toBeNull();
    expect(sanitizeEvent('share_click', { channel: 'a long sentence with spaces', post_slug: 'x' })).toBeNull();
  });

  it('sends nothing until gtag was loaded after consent, and de-duplicates bursts', () => {
    const gtag = vi.fn();
    vi.stubGlobal('window', {});
    expect(track('download_skill', { skill_slug: 's', skill_version: '1.0.0' }, 0)).toBe(false);
    resetAnalyticsDedup();
    vi.stubGlobal('window', { gtag, __plAnalyticsReady: true });
    expect(track('download_skill', { skill_slug: 's', skill_version: '1.0.0' }, 1000)).toBe(true);
    expect(track('download_skill', { skill_slug: 's', skill_version: '1.0.0' }, 1500)).toBe(false);
    expect(track('download_skill', { skill_slug: 's', skill_version: '1.0.0' }, 4000)).toBe(true);
    expect(gtag).toHaveBeenCalledTimes(2);
    expect(gtag).toHaveBeenCalledWith('event', 'download_skill', { skill_slug: 's', skill_version: '1.0.0' });
    vi.unstubAllGlobals();
  });
});

describe('search excerpts', () => {
  it('keeps <mark> and escapes everything else', () => {
    expect(safeExcerpt('a <mark>b</mark> <img src=x onerror=alert(1)> c & d')).toBe('a <mark>b</mark>  c &amp; d');
    expect(safeExcerpt('<script>alert(1)</script>')).toBe('alert(1)');
  });
});

describe('fixture content', () => {
  const index = loadContent({ root, mode: 'fixtures', now: new Date('2026-12-12T12:00:00Z') });

  it('excludes the draft canary and keeps every live document labelled', () => {
    expect(index.posts.some((p) => p.slug === 'unpublished-draft-fixture')).toBe(false);
    expect(index.all.filter((d) => d.live).every((d) => d.fixture)).toBe(true);
  });

  it('builds a release manifest without drafts', () => {
    const m = buildReleaseManifest(index, {
      siteUrl: 'https://example.invalid',
      deployEnv: 'development',
      commit: null,
      redirects: [],
      ogImage: () => undefined,
    });
    expect(m.items.map((i) => i.id)).not.toContain('post:unpublished-draft-fixture');
    expect(m.items.every((i) => i.url.startsWith('https://example.invalid/'))).toBe(true);
  });

  it('relates resources through real category and tag overlap only', () => {
    const doc = index.posts.find((p) => p.slug === 'soft-window-light-portraits')!;
    const related = relatedResources(index, doc);
    expect(related[0]?.slug).toBe('restoring-faded-family-photos');
    expect(related.every((r) => r.category === doc.category || r.tags.some((t) => doc.tags.includes(t)))).toBe(true);
  });

  it('produces an SEO report with errors and recommendations but no scores', () => {
    const report = buildSeoReport(index, 'PromptLab');
    const json = JSON.stringify(report);
    expect(json).not.toMatch(/"score"/i);
    const soft = report.find((r) => r.slug === 'soft-window-light-portraits')!;
    expect(soft.checks.find((c) => c.id === 'prompts.tested')?.level).toBe('warning');
    expect(soft.checks.find((c) => c.id === 'links.internal')?.level).toBe('pass');
  });
});

describe('seo helpers', () => {
  it('matches whole phrases case- and punctuation-insensitively', () => {
    expect(containsPhrase('Soft Window-Light portrait prompts', 'window light portrait')).toBe(true);
    expect(containsPhrase('windowlight', 'window light')).toBe(false);
  });
});

describe('Outstatic collection files', () => {
  const zodKeys: Record<string, string[]> = {
    posts: Object.keys(postSchema.shape),
    skills: Object.keys(skillSchema.shape),
    categories: Object.keys(categorySchema.shape),
    authors: Object.keys(authorSchema.shape),
    pages: Object.keys(pageSchema.shape),
  };
  const builtIns = new Set(['title', 'status', 'slug', 'author', 'publishedAt', 'fixture']);

  for (const c of COLLECTIONS) {
    it(`${c.slug}/schema.json matches the adapter schema`, () => {
      const file = JSON.parse(fs.readFileSync(path.join(root, 'outstatic/content', c.slug, 'schema.json'), 'utf8'));
      expect(file.title).toBe(c.slug);
      expect(file.type).toBe('object');
      const custom = Object.keys(file.properties).sort();
      const expected = zodKeys[c.slug]!.filter((k) => !builtIns.has(k)).sort();
      expect(custom).toEqual(expected);
      for (const prop of Object.values(file.properties) as { fieldType: string; dataType: string }[]) {
        expect(prop.fieldType).toMatch(/^(String|Text|Number|Select|Tags|Boolean|Date|Image)$/);
      }
    });
  }

  it('collections.json lists every collection under outstatic/content', () => {
    const list = JSON.parse(fs.readFileSync(path.join(root, 'outstatic/content/collections.json'), 'utf8'));
    expect(list.map((c: { slug: string }) => c.slug).sort()).toEqual(['authors', 'categories', 'pages', 'posts', 'skills']);
    expect(list.every((c: { path: string; slug: string }) => c.path === `outstatic/content/${c.slug}`)).toBe(true);
  });
});

describe('30-day content plan', () => {
  const csv = fs.readFileSync(path.join(root, 'content-plan/30-day-keywords.csv'), 'utf8').replace(/^\uFEFF/, '').trim();
  const rows = csv.split(/\r?\n/).slice(1).map((l) => l.split(','));

  it('is preserved: 30 days, 30 primary + 60 secondary keywords, unique slugs', () => {
    expect(rows).toHaveLength(30);
    const keywords = rows.flatMap((r) => [r[2], r[3], r[4]]).filter(Boolean);
    expect(keywords).toHaveLength(90);
    expect(new Set(rows.map((r) => r[6])).size).toBe(30);
  });

  it('contains no invented search volumes or difficulty scores', () => {
    for (const r of rows) {
      expect(r[7]).toBe('');
      expect(r[8]).toBe('');
    }
  });

  it('is not published as content', () => {
    const live = loadContent({ root, mode: 'production' });
    const slugs = new Set(rows.map((r) => r[6]));
    expect(live.posts.filter((p) => slugs.has(p.slug))).toEqual([]);
  });
});
