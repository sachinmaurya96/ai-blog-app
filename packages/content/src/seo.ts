import { URLS } from '@promptlab/config';
import { renderMarkdownCached } from './markdown.ts';
import type { AnyDoc, Article, ContentIndex, Post, Skill } from './types.ts';

/**
 * Editorial SEO checks in the spirit of WordPress SEO plugins. These are
 * writing heuristics drawn from docs/05-seo-and-marketing.md, not ranking
 * factors: there is deliberately no numeric "score" and no claim about Google.
 */

export type CheckLevel = 'error' | 'warning' | 'recommendation' | 'pass';

export interface SeoCheck {
  id: string;
  level: CheckLevel;
  message: string;
  fix?: string;
  evidence?: string;
}

export interface DocReport {
  id: string;
  collection: string;
  slug: string;
  title: string;
  file: string;
  status: string;
  live: boolean;
  url?: string;
  wordCount: number;
  checks: SeoCheck[];
  counts: Record<CheckLevel, number>;
}

export const TITLE_RANGE = [30, 60] as const;
export const DESCRIPTION_RANGE = [120, 160] as const;

function norm(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function containsPhrase(haystack: string, phrase: string): boolean {
  const p = norm(phrase);
  return p.length > 0 && ` ${norm(haystack)} `.includes(` ${p} `);
}

function countPhrase(haystack: string, phrase: string): number {
  const p = norm(phrase);
  if (!p) return 0;
  const h = ` ${norm(haystack)} `;
  let count = 0;
  let i = h.indexOf(` ${p} `);
  while (i !== -1) {
    count += 1;
    i = h.indexOf(` ${p} `, i + p.length);
  }
  return count;
}

export function docUrl(doc: AnyDoc): string | undefined {
  switch (doc.collection) {
    case 'posts':
      return URLS.post(doc.slug);
    case 'skills':
      return URLS.skill(doc.slug);
    case 'categories':
      return URLS.category(doc.slug);
    case 'authors':
      return URLS.author(doc.slug);
    case 'pages':
      return URLS.page(doc.slug);
  }
}

/** Every path a live build serves, used to check internal links. */
export function liveRoutes(index: ContentIndex): Set<string> {
  const routes = new Set<string>([
    '/',
    URLS.blog(),
    URLS.promptsHub(),
    URLS.skills(),
    URLS.search(),
    URLS.newsletter(),
    URLS.newsletterConfirm(),
    URLS.newsletterUnsubscribe(),
  ]);
  for (const d of [...index.posts, ...index.skills, ...index.categories, ...index.authors, ...index.pages]) {
    const u = docUrl(d);
    if (u) routes.add(u);
  }
  return routes;
}

function internalPath(href: string): string | undefined {
  if (!href.startsWith('/') || href.startsWith('//')) return undefined;
  const clean = href.split('#')[0]!.split('?')[0]!;
  if (/\.[a-z0-9]+$/i.test(clean)) return clean;
  return clean.endsWith('/') ? clean : `${clean}/`;
}

export function analyzeArticle(doc: Article, index: ContentIndex, siteName: string, inbound: number): SeoCheck[] {
  const checks: SeoCheck[] = [];
  const add = (c: SeoCheck) => checks.push(c);
  const { analysis } = renderMarkdownCached(doc.id, doc.body);
  const kw = doc.primaryKeyword;
  const seoTitle = doc.seoTitle || `${doc.title} — ${siteName}`;
  const metaDescription = doc.seoDescription || doc.description;

  // Title
  const tl = seoTitle.length;
  if (tl < TITLE_RANGE[0] || tl > TITLE_RANGE[1]) {
    add({
      id: 'title.length',
      level: 'recommendation',
      message: `SEO title is ${tl} characters; ${TITLE_RANGE[0]}–${TITLE_RANGE[1]} usually displays fully in results.`,
      fix: tl > TITLE_RANGE[1] ? 'Shorten the SEO title field.' : 'Make the title more descriptive.',
      evidence: seoTitle,
    });
  } else add({ id: 'title.length', level: 'pass', message: `SEO title length ${tl} characters.` });

  // Description
  const dl = metaDescription.length;
  if (dl < DESCRIPTION_RANGE[0] || dl > DESCRIPTION_RANGE[1]) {
    add({
      id: 'description.length',
      level: 'recommendation',
      message: `Meta description is ${dl} characters; ${DESCRIPTION_RANGE[0]}–${DESCRIPTION_RANGE[1]} is a useful editing range.`,
      fix: 'Summarise what the reader gets in one or two sentences.',
      evidence: metaDescription,
    });
  } else add({ id: 'description.length', level: 'pass', message: `Meta description length ${dl} characters.` });

  // Focus keyword
  if (!kw) {
    add({
      id: 'keyword.missing',
      level: 'recommendation',
      message: 'No primary keyword is set.',
      fix: 'Set the researched primary keyword so the checks below can run.',
    });
  } else {
    const where: [string, string, boolean][] = [
      ['keyword.title', 'the title', containsPhrase(doc.title, kw) || containsPhrase(seoTitle, kw)],
      ['keyword.description', 'the meta description', containsPhrase(metaDescription, kw)],
      ['keyword.intro', 'the first paragraph', containsPhrase(analysis.firstParagraph, kw)],
      [
        'keyword.subheading',
        'any subheading',
        analysis.headings.some((h) => containsPhrase(h.text, kw)),
      ],
    ];
    for (const [id, label, ok] of where) {
      add(
        ok
          ? { id, level: 'pass', message: `Primary keyword appears in ${label}.` }
          : {
              id,
              level: 'recommendation',
              message: `Primary keyword "${kw}" does not appear in ${label}.`,
              fix: 'Use it naturally where it genuinely describes the content. Never force it.',
            },
      );
    }
    const slugWords = doc.slug.split('-');
    const kwWords = norm(kw).split(' ').filter((w) => w.length > 2);
    const slugOk = kwWords.filter((w) => slugWords.includes(w)).length >= Math.ceil(kwWords.length / 2);
    add(
      slugOk
        ? { id: 'keyword.slug', level: 'pass', message: 'Slug reflects the primary keyword.' }
        : {
            id: 'keyword.slug',
            level: 'recommendation',
            message: 'Slug shares few words with the primary keyword.',
            fix: 'Only change the slug before first publication; afterwards add a redirect.',
          },
    );
    const occurrences = countPhrase(analysis.plainText, kw);
    const density = analysis.wordCount > 0 ? (occurrences * norm(kw).split(' ').length) / analysis.wordCount : 0;
    if (density > 0.03) {
      add({
        id: 'keyword.overuse',
        level: 'warning',
        message: `The primary keyword appears ${occurrences} times (${(density * 100).toFixed(1)}% of words), which can read as stuffing.`,
        fix: 'Prefer natural variations and pronouns.',
      });
    }
  }

  // Length
  if (analysis.wordCount < 300) {
    add({
      id: 'content.length',
      level: analysis.wordCount < 150 ? 'warning' : 'recommendation',
      message: `Body has ${analysis.wordCount} words; it may be too thin to fully answer the query.`,
      fix: 'Add tested examples, customisation advice and limitations.',
    });
  } else add({ id: 'content.length', level: 'pass', message: `Body has ${analysis.wordCount} words.` });

  // Headings
  const h2 = analysis.headings.filter((h) => h.depth === 2).length;
  if (h2 === 0 && analysis.wordCount > 400) {
    add({
      id: 'headings.missing',
      level: 'recommendation',
      message: 'Long article without subheadings.',
      fix: 'Break the article into H2 sections so readers and the table of contents can navigate it.',
    });
  }
  for (let i = 1; i < analysis.headings.length; i += 1) {
    const prev = analysis.headings[i - 1]!;
    const cur = analysis.headings[i]!;
    if (cur.depth > prev.depth + 1) {
      add({
        id: 'headings.skip',
        level: 'warning',
        message: `Heading level jumps from H${prev.depth} to H${cur.depth} at "${cur.text}".`,
        fix: 'Do not skip heading levels; screen reader users navigate by them.',
      });
      break;
    }
  }

  // Readability heuristics
  const sentences = analysis.plainText.split(/(?<=[.!?])\s+/).filter((s) => s.split(' ').length > 2);
  const avg = sentences.length ? analysis.wordCount / sentences.length : 0;
  if (avg > 25) {
    add({
      id: 'readability.sentences',
      level: 'recommendation',
      message: `Average sentence length is about ${Math.round(avg)} words.`,
      fix: 'Split long sentences; aim for clear, direct instructions.',
    });
  }

  // Links
  const internal = analysis.links.map((l) => internalPath(l.href)).filter((p): p is string => Boolean(p));
  const routes = liveRoutes(index);
  const broken = internal.filter((p) => !/\.[a-z0-9]+$/i.test(p) && !routes.has(p));
  for (const p of broken) {
    add({
      id: 'links.broken',
      level: 'error',
      message: `Internal link to ${p} does not match a published page.`,
      fix: 'Link only to published pages, or remove the link until the target is live.',
      evidence: p,
    });
  }
  if (internal.length === 0) {
    add({
      id: 'links.internal',
      level: 'recommendation',
      message: 'No internal links.',
      fix: 'Link to 2–4 genuinely related published resources and the category hub when they exist.',
    });
  } else add({ id: 'links.internal', level: 'pass', message: `${internal.length} internal link(s).` });

  if (doc.live && inbound === 0) {
    add({
      id: 'links.orphan',
      level: 'recommendation',
      message: 'No other published article links here (orphan page).',
      fix: 'Add a contextual link from a related article.',
    });
  }

  // Media
  if (!doc.cover) {
    add({
      id: 'media.cover',
      level: 'recommendation',
      message: 'No cover image; social shares will use the generic site image.',
      fix: 'Add an original cover with descriptive alt text.',
    });
  }
  analysis.images
    .filter((img) => !img.alt.trim())
    .forEach((img) =>
      add({
        id: 'media.alt',
        level: 'error',
        message: `Image ${img.src} has no alt text.`,
        fix: 'Describe the image content and purpose.',
        evidence: img.src,
      }),
    );

  // Prompt testing record (kit rule: test prompts, record model/date)
  if (analysis.prompts > 0 && (!doc.testedModel || !doc.testedAt)) {
    add({
      id: 'prompts.tested',
      level: doc.live ? 'warning' : 'recommendation',
      message: `${analysis.prompts} prompt block(s) but no tested model/version and test date recorded.`,
      fix: 'Test every prompt, then fill "Tested model" and "Tested on".',
    });
  }

  if (doc.noindex) {
    add({ id: 'index.noindex', level: 'warning', message: 'Marked noindex: excluded from the sitemap, RSS and search.' });
  }
  if (doc.canonicalOverride) {
    add({
      id: 'index.canonical',
      level: 'warning',
      message: `Canonical points to ${doc.canonicalOverride}; this page is excluded from the sitemap.`,
      fix: 'Confirm this is intentional (e.g. syndicated copy).',
    });
  }
  return checks;
}

export function buildSeoReport(index: ContentIndex, siteName: string): DocReport[] {
  const articles: Article[] = index.all.filter((d): d is Post | Skill => d.collection === 'posts' || d.collection === 'skills');

  // Inbound links between live articles (navigation and listings excluded).
  const inbound = new Map<string, number>();
  for (const a of articles.filter((d) => d.live)) {
    const { analysis } = renderMarkdownCached(a.id, a.body);
    for (const l of analysis.links) {
      const p = internalPath(l.href);
      if (p) inbound.set(p, (inbound.get(p) ?? 0) + 1);
    }
  }

  // Duplicate titles / descriptions across all articles.
  const dupes = (key: (a: Article) => string) => {
    const m = new Map<string, Article[]>();
    for (const a of articles) m.set(key(a).toLowerCase(), [...(m.get(key(a).toLowerCase()) ?? []), a]);
    return m;
  };
  const titles = dupes((a) => a.seoTitle || a.title);
  const descriptions = dupes((a) => a.seoDescription || a.description);

  return index.all.map((doc): DocReport => {
    const url = docUrl(doc);
    let checks: SeoCheck[] = [];
    let wordCount = renderMarkdownCached(doc.id, doc.body).analysis.wordCount;
    if (doc.collection === 'posts' || doc.collection === 'skills') {
      checks = analyzeArticle(doc, index, siteName, url ? (inbound.get(url) ?? 0) : 0);
      const t = titles.get((doc.seoTitle || doc.title).toLowerCase()) ?? [];
      if (t.length > 1) {
        checks.push({
          id: 'duplicate.title',
          level: 'error',
          message: `Title is shared with ${t.filter((x) => x.id !== doc.id).map((x) => x.sourcePath).join(', ')}.`,
          fix: 'Every page needs a unique title.',
        });
      }
      const d = descriptions.get((doc.seoDescription || doc.description).toLowerCase()) ?? [];
      if (d.length > 1) {
        checks.push({
          id: 'duplicate.description',
          level: 'warning',
          message: `Description is shared with ${d.filter((x) => x.id !== doc.id).map((x) => x.sourcePath).join(', ')}.`,
          fix: 'Write a unique summary for each page.',
        });
      }
    } else {
      wordCount = renderMarkdownCached(doc.id, doc.body).analysis.wordCount;
      if (!doc.body.trim() && doc.collection !== 'categories') {
        checks.push({ id: 'content.empty', level: 'warning', message: 'The document body is empty.' });
      }
    }
    for (const issue of index.issues.filter((i) => i.file === doc.sourcePath)) {
      checks.push({
        id: issue.rule,
        level: issue.level,
        message: issue.message,
        fix: issue.fix,
        evidence: issue.field,
      });
    }
    const counts: Record<CheckLevel, number> = { error: 0, warning: 0, recommendation: 0, pass: 0 };
    for (const c of checks) counts[c.level] += 1;
    return {
      id: doc.id,
      collection: doc.collection,
      slug: doc.slug,
      title: doc.title,
      file: doc.sourcePath,
      status: doc.status,
      live: doc.live,
      url,
      wordCount,
      checks,
      counts,
    };
  });
}
