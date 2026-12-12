/**
 * Validates the static export by parsing the real output (not the source):
 * metadata, canonicals, robots, headings, images, internal links, JSON-LD,
 * sitemap/RSS XML, draft and fixture leaks, secrets and Pages limits.
 * Usage: npm run validate:output (after a build).
 */
import fs from 'node:fs';
import path from 'node:path';
import { XMLParser, XMLValidator } from 'fast-xml-parser';
import { parse, type HTMLElement } from 'node-html-parser';
import { parsePublicEnv, type PublicEnv } from '@promptlab/config';
import { loadContent, type ContentIndex } from '@promptlab/content';
import { repoRoot, walk } from './lib/util.ts';

export interface OutputReport {
  pages: number;
  files: number;
  bytes: number;
  errors: string[];
  warnings: string[];
  sitemapUrls: string[];
}

const TEXT_EXT = new Set(['.html', '.js', '.css', '.json', '.txt', '.xml', '.webmanifest', '.svg']);
const SECRET_PATTERNS: [string, RegExp][] = [
  ['Resend API key', /\bre_[A-Za-z0-9]{8,}_[A-Za-z0-9]{8,}/],
  ['webhook secret', /\bwhsec_[A-Za-z0-9+/=]{16,}/],
  ['GitHub token', /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{30,}|\bgithub_pat_[A-Za-z0-9_]{40,}/],
  ['private key', /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/],
  ['AWS key', /\bAKIA[0-9A-Z]{16}\b/],
  ['secret env name', /\b(?:OST_GITHUB_SECRET|OST_TOKEN_SECRET|RESEND_API_KEY|TURNSTILE_SECRET_KEY|TOKEN_SIGNING_SECRET|PENDING_ENCRYPTION_KEY)\s*[=:]\s*\S{6,}/],
];
const MAX_FILES = 20_000;
const MAX_FILE_BYTES = 25 * 1024 * 1024;
export const DRAFT_CANARY = 'DRAFT-LEAK-CANARY';

/** "/blog/x/" -> out/blog/x/index.html ; "/rss.xml" -> out/rss.xml */
function fileForPath(outDir: string, urlPath: string): string | undefined {
  const clean = decodeURIComponent(urlPath.split('#')[0]!.split('?')[0]!);
  const candidates = clean.endsWith('/')
    ? [path.join(outDir, clean, 'index.html')]
    : [path.join(outDir, clean), path.join(outDir, clean, 'index.html'), path.join(outDir, `${clean}.html`)];
  return candidates.find((c) => c.startsWith(outDir) && fs.existsSync(c) && fs.statSync(c).isFile());
}

function routeOf(outDir: string, file: string): string {
  const rel = path.relative(outDir, file).split(path.sep).join('/');
  if (rel === 'index.html') return '/';
  if (rel.endsWith('/index.html')) return `/${rel.slice(0, -'index.html'.length)}`;
  return `/${rel}`;
}

function meta(doc: HTMLElement, name: string): string | undefined {
  return doc.querySelector(`meta[name="${name}"]`)?.getAttribute('content') ?? undefined;
}

export function validateOutput({
  root,
  outDir,
  index,
  env,
}: {
  root: string;
  outDir: string;
  index: ContentIndex;
  env: PublicEnv;
}): OutputReport {
  const errors: string[] = [];
  const warnings: string[] = [];
  if (!fs.existsSync(outDir)) {
    return { pages: 0, files: 0, bytes: 0, errors: [`Output directory missing: ${outDir}`], warnings, sitemapUrls: [] };
  }
  const files = walk(outDir);
  let bytes = 0;
  for (const f of files) {
    const size = fs.statSync(f).size;
    bytes += size;
    if (size > MAX_FILE_BYTES) errors.push(`${path.relative(outDir, f)} exceeds the 25 MiB Pages file limit.`);
    if (f.includes('__none__')) errors.push(`Sentinel route left in output: ${path.relative(outDir, f)}`);
  }
  if (files.length > MAX_FILES) errors.push(`${files.length} files exceed the 20,000 file Pages limit.`);

  const rel = (f: string) => path.relative(outDir, f);
  const isProdContent = env.contentMode === 'production';
  const privateMarkers = index.privateMarkers;
  const nonLive = index.all.filter((d) => !d.live);

  // Text scans: drafts, fixtures, secrets.
  for (const f of files.filter((x) => TEXT_EXT.has(path.extname(x)) && !x.includes(`${path.sep}pagefind${path.sep}`))) {
    const text = fs.readFileSync(f, 'utf8');
    if (text.includes(DRAFT_CANARY)) errors.push(`Draft canary text found in ${rel(f)}.`);
    for (const m of privateMarkers) if (text.includes(m)) errors.push(`Unpublished content "${m.slice(0, 40)}…" found in ${rel(f)}.`);
    for (const [label, re] of SECRET_PATTERNS) if (re.test(text)) errors.push(`Possible ${label} in ${rel(f)}.`);
    if (isProdContent && (text.includes('/media/fixtures/') || text.includes('promptlab-content-mode'))) {
      errors.push(`Fixture reference in production output: ${rel(f)}.`);
    }
  }
  for (const d of nonLive) {
    const route =
      d.collection === 'posts' ? `/blog/${d.slug}/` : d.collection === 'skills' ? `/skills/${d.slug}/` : d.collection === 'authors' ? `/author/${d.slug}/` : undefined;
    if (route && fileForPath(outDir, route)) errors.push(`Non-live document ${d.sourcePath} was exported at ${route}.`);
  }

  // HTML checks.
  const htmlFiles = files.filter((f) => f.endsWith('.html') && !f.includes(`${path.sep}pagefind${path.sep}`));
  const titles = new Map<string, string[]>();
  const descriptions = new Map<string, string[]>();
  const noindexRoutes = new Set<string>();
  const canonicals = new Map<string, string>();
  for (const file of htmlFiles) {
    const route = routeOf(outDir, file);
    const is404 = route === '/404.html' || route === '/404/';
    const doc = parse(fs.readFileSync(file, 'utf8'));
    const h1s = doc.querySelectorAll('h1');
    if (h1s.length !== 1) errors.push(`${route}: expected exactly one <h1>, found ${h1s.length}.`);
    const title = doc.querySelector('title')?.text.trim() ?? '';
    if (!title) errors.push(`${route}: missing <title>.`);
    const description = meta(doc, 'description') ?? '';
    if (!description) errors.push(`${route}: missing meta description.`);
    const robots = meta(doc, 'robots') ?? '';
    const noindex = /noindex/i.test(robots);
    if (noindex) noindexRoutes.add(route);
    if (!env.indexable && !noindex) errors.push(`${route}: non-production build page is missing noindex.`);
    if (env.indexable && /^\/(search|newsletter\/confirm|newsletter\/unsubscribe)\//.test(route) && !noindex) {
      errors.push(`${route}: must be noindex.`);
    }
    if (!is404) {
      const canonical = doc.querySelector('link[rel="canonical"]')?.getAttribute('href');
      if (!canonical) errors.push(`${route}: missing canonical link.`);
      else {
        canonicals.set(route, canonical);
        let u: URL | undefined;
        try {
          u = new URL(canonical);
        } catch {
          errors.push(`${route}: canonical "${canonical}" is not absolute.`);
        }
        if (u && u.origin === new URL(env.siteUrl).origin && u.pathname !== route) {
          errors.push(`${route}: canonical points to ${u.pathname}.`);
        }
        if (u && env.deployEnv === 'production' && u.protocol !== 'https:') errors.push(`${route}: canonical is not https.`);
      }
      if (!noindex) {
        titles.set(title, [...(titles.get(title) ?? []), route]);
        descriptions.set(description, [...(descriptions.get(description) ?? []), route]);
      }
      const og = doc.querySelector('meta[property="og:image"]')?.getAttribute('content');
      if (!og || !/^https?:\/\//.test(og)) errors.push(`${route}: og:image missing or not absolute.`);
    }
    if (doc.querySelector('html')?.getAttribute('lang') !== 'en-GB') errors.push(`${route}: <html lang> missing.`);

    for (const img of doc.querySelectorAll('img')) {
      if (img.getAttribute('alt') === undefined) errors.push(`${route}: <img src="${img.getAttribute('src')}"> has no alt attribute.`);
      const src = img.getAttribute('src') ?? '';
      if (src.startsWith('/') && !fileForPath(outDir, src)) errors.push(`${route}: image ${src} is missing from the export.`);
    }
    for (const source of doc.querySelectorAll('source')) {
      for (const part of (source.getAttribute('srcset') ?? '').split(',')) {
        const url = part.trim().split(/\s+/)[0];
        if (url?.startsWith('/') && !fileForPath(outDir, url)) errors.push(`${route}: srcset file ${url} is missing.`);
      }
    }
    for (const a of doc.querySelectorAll('a[href]')) {
      const href = a.getAttribute('href') ?? '';
      if (/^(javascript|data|vbscript):/i.test(href)) errors.push(`${route}: unsafe link ${href}.`);
      if (!href.startsWith('/') || href.startsWith('//')) continue;
      if (href.startsWith('/search/?')) continue;
      if (!fileForPath(outDir, href)) errors.push(`${route}: broken internal link ${href}.`);
      else if (!href.split('#')[0]!.endsWith('/') && !/\.[a-z0-9]+$/i.test(href.split('#')[0]!)) {
        warnings.push(`${route}: link ${href} lacks the trailing slash.`);
      }
    }
    for (const s of doc.querySelectorAll('script[type="application/ld+json"]')) {
      try {
        JSON.parse(s.text);
      } catch {
        errors.push(`${route}: invalid JSON-LD.`);
      }
    }
    if (env.ads.mode !== 'live' && /googlesyndication|adsbygoogle\.js/.test(doc.toString())) {
      errors.push(`${route}: ad code present while ads are not live.`);
    }
    if (!env.analytics.gaId && /googletagmanager\.com\/gtag/.test(doc.toString())) {
      errors.push(`${route}: analytics code present while analytics is off.`);
    }
  }
  for (const [t, routes] of titles) if (routes.length > 1) errors.push(`Duplicate <title> "${t}" on ${routes.join(', ')}.`);
  for (const [d, routes] of descriptions) if (routes.length > 1) warnings.push(`Duplicate description on ${routes.join(', ')}: "${d.slice(0, 50)}…"`);
  if (!fileForPath(outDir, '/404.html')) errors.push('404.html is missing.');

  // Sitemap
  const sitemapUrls: string[] = [];
  const parser = new XMLParser({ ignoreAttributes: false });
  const sitemapFile = path.join(outDir, 'sitemap.xml');
  if (!fs.existsSync(sitemapFile)) errors.push('sitemap.xml is missing.');
  else {
    const xml = fs.readFileSync(sitemapFile, 'utf8');
    const valid = XMLValidator.validate(xml);
    if (valid !== true) errors.push(`sitemap.xml is not valid XML: ${valid.err.msg}`);
    else {
      const parsed = parser.parse(xml) as { urlset?: { url?: { loc: string } | { loc: string }[] } };
      const urls = parsed.urlset?.url ? (Array.isArray(parsed.urlset.url) ? parsed.urlset.url : [parsed.urlset.url]) : [];
      for (const { loc } of urls) {
        sitemapUrls.push(loc);
        const u = new URL(loc);
        if (u.origin !== new URL(env.siteUrl).origin) errors.push(`sitemap: ${loc} is not on the site origin.`);
        if (!fileForPath(outDir, u.pathname)) errors.push(`sitemap: ${loc} has no page.`);
        if (env.indexable && noindexRoutes.has(u.pathname)) errors.push(`sitemap: ${loc} is noindex.`);
        const c = canonicals.get(u.pathname);
        if (c && c !== loc) errors.push(`sitemap: ${loc} has canonical ${c}.`);
      }
      if (new Set(sitemapUrls).size !== sitemapUrls.length) errors.push('sitemap: duplicate URLs.');
    }
  }

  // RSS
  const rssFile = path.join(outDir, 'rss.xml');
  if (!fs.existsSync(rssFile)) errors.push('rss.xml is missing.');
  else {
    const xml = fs.readFileSync(rssFile, 'utf8');
    const valid = XMLValidator.validate(xml);
    if (valid !== true) errors.push(`rss.xml is not valid XML: ${valid.err.msg}`);
    else {
      const parsed = parser.parse(xml) as { rss?: { channel?: { item?: { link: string; guid: unknown }[] | { link: string; guid: unknown } } } };
      const items = parsed.rss?.channel?.item ? [parsed.rss.channel.item].flat() : [];
      for (const it of items) {
        if (!it.guid) errors.push(`rss: item ${it.link} has no guid.`);
        if (!fileForPath(outDir, new URL(it.link).pathname)) errors.push(`rss: ${it.link} has no page.`);
      }
    }
  }

  // robots.txt
  const robotsTxt = fs.existsSync(path.join(outDir, 'robots.txt')) ? fs.readFileSync(path.join(outDir, 'robots.txt'), 'utf8') : '';
  if (!robotsTxt) errors.push('robots.txt is missing.');
  else if (env.indexable && !/Sitemap:\s*https:\/\//.test(robotsTxt)) errors.push('robots.txt lacks the sitemap in production.');
  else if (!env.indexable && !/Disallow:\s*\/\s*$/m.test(robotsTxt)) errors.push('robots.txt must disallow all crawling outside production.');

  // ads.txt
  const adsTxt = path.join(outDir, 'ads.txt');
  if (fs.existsSync(adsTxt)) {
    const line = fs.readFileSync(adsTxt, 'utf8').trim();
    if (!/^google\.com, pub-\d{16}, DIRECT, f08c47fec0942fa0$/.test(line)) errors.push('ads.txt has an invalid record.');
    if (env.ads.mode === 'off') errors.push('ads.txt exists while ads are off.');
  }
  for (const f of ['_headers', '_redirects']) if (!fs.existsSync(path.join(outDir, f))) errors.push(`${f} is missing.`);

  // Release manifest
  const manifestFile = path.join(outDir, 'release-manifest.json');
  if (!fs.existsSync(manifestFile)) errors.push('release-manifest.json is missing.');
  else {
    const m = JSON.parse(fs.readFileSync(manifestFile, 'utf8')) as { items: { url: string; id: string }[] };
    for (const it of m.items) if (!fileForPath(outDir, new URL(it.url).pathname)) errors.push(`release manifest: ${it.id} has no page.`);
    if (/@[a-z0-9-]+\.[a-z]{2,}/i.test(JSON.stringify(m))) errors.push('release manifest appears to contain an email address.');
  }

  // Pagefind
  if (!fs.existsSync(path.join(outDir, 'pagefind', 'pagefind.js'))) warnings.push('Pagefind index not found (run the full build).');

  void root;
  return { pages: htmlFiles.length, files: files.length, bytes, errors, warnings, sitemapUrls };
}

if (import.meta.main) {
  const root = repoRoot();
  const mode = process.env.CONTENT_MODE === 'fixtures' ? 'fixtures' : 'production';
  const outDir = path.join(root, 'apps', 'web', 'out');
  const env = parsePublicEnv({ ...process.env, NEXT_PUBLIC_CONTENT_MODE: mode });
  const report = validateOutput({ root, outDir, index: loadContent({ root, mode }), env });
  for (const w of report.warnings) console.log(`WARN  ${w}`);
  for (const e of report.errors) console.log(`ERROR ${e}`);
  console.log(`${report.pages} pages, ${report.files} files, ${report.errors.length} errors, ${report.warnings.length} warnings`);
  process.exit(report.errors.length > 0 ? 1 : 0);
}
