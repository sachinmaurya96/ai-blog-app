/**
 * Local SEO and content-health report from real files and the real export.
 * Writes reports/content-health.json (read by the CMS companion),
 * reports/seo-report.html and reports/seo-report.csv.
 *
 * Errors are things that are wrong; recommendations are editorial heuristics.
 * There is no score and no claim about Google rankings.
 * Exit code 1 only when a LIVE document has an error.
 */
import fs from 'node:fs';
import path from 'node:path';
import { parsePublicEnv } from '@promptlab/config';
import {
  buildSeoReport,
  isIndexable,
  loadContent,
  readMediaManifest,
  type CheckLevel,
  type ContentIndex,
  type DocReport,
} from '@promptlab/content';
import { repoRoot } from './lib/util.ts';
import { validateOutput } from './validate-output.ts';

interface BacklogItem {
  day: number;
  cluster: string;
  title: string;
  slug: string;
  primary: string;
  secondary: string[];
  state: string;
}

function readBacklog(root: string, index: ContentIndex): BacklogItem[] {
  const csv = fs.readFileSync(path.join(root, 'content-plan', '30-day-keywords.csv'), 'utf8').replace(/^\uFEFF/, '');
  return csv
    .trim()
    .split(/\r?\n/)
    .slice(1)
    .map((line) => line.split(','))
    .map((c) => {
      const slug = c[6] ?? '';
      const doc = index.all.find((d) => (d.collection === 'posts' || d.collection === 'skills') && d.slug === slug);
      const state = doc ? (doc.live ? 'Published' : `Draft in ${doc.sourcePath}`) : `Not started (plan status: ${c[9] ?? '—'})`;
      return {
        day: Number(c[0]),
        cluster: c[1] ?? '',
        primary: c[2] ?? '',
        secondary: [c[3] ?? '', c[4] ?? ''].filter(Boolean),
        title: c[5] ?? '',
        slug,
        state,
      };
    });
}

function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

function csvCell(s: string): string {
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function runAudit() {
  const root = repoRoot();
  const mode = process.env.CONTENT_MODE === 'fixtures' ? 'fixtures' : 'production';
  const env = parsePublicEnv({ ...process.env, NEXT_PUBLIC_CONTENT_MODE: mode });
  const index = loadContent({ root, mode });
  const docs: DocReport[] = buildSeoReport(index, env.siteName);

  const counts: Record<string, { published: number; draft: number; live: number }> = {};
  for (const d of index.all) {
    counts[d.collection] ??= { published: 0, draft: 0, live: 0 };
    counts[d.collection]![d.status] += 1;
    if (d.live) counts[d.collection]!.live += 1;
  }
  const totals: Record<CheckLevel, number> = { error: 0, warning: 0, recommendation: 0, pass: 0 };
  for (const d of docs) for (const c of d.checks) totals[c.level] += 1;

  // Output checks only when the export matches this content mode.
  const outDir = path.join(root, 'apps', 'web', 'out');
  let output: { checked: boolean; reason?: string; errors: string[]; warnings: string[]; pages: number; sitemapUrls: number } = {
    checked: false,
    reason: 'apps/web/out does not exist — run the build first.',
    errors: [],
    warnings: [],
    pages: 0,
    sitemapUrls: 0,
  };
  if (fs.existsSync(path.join(outDir, 'index.html'))) {
    const isFixtureOut = fs.readFileSync(path.join(outDir, 'index.html'), 'utf8').includes('promptlab-content-mode');
    if (isFixtureOut !== (mode === 'fixtures')) {
      output.reason = `apps/web/out was built from ${isFixtureOut ? 'fixtures' : 'production'} content; rebuild for ${mode}.`;
    } else {
      const outEnv = parsePublicEnv({
        ...process.env,
        NEXT_PUBLIC_CONTENT_MODE: mode,
        NEXT_PUBLIC_DEPLOY_ENV: mode === 'fixtures' ? 'development' : (process.env.DEPLOY_ENV ?? 'development'),
      });
      const r = validateOutput({ root, outDir, index, env: outEnv });
      output = { checked: true, errors: r.errors, warnings: r.warnings, pages: r.pages, sitemapUrls: r.sitemapUrls.length };
      // Sitemap must list every indexable live article (only meaningful for indexable builds).
      if (outEnv.indexable) {
        const listed = new Set(r.sitemapUrls.map((u) => new URL(u).pathname));
        for (const a of [...index.posts, ...index.skills].filter(isIndexable)) {
          const p = a.collection === 'posts' ? `/blog/${a.slug}/` : `/skills/${a.slug}/`;
          if (!listed.has(p)) output.errors.push(`sitemap mismatch: ${p} is live and indexable but missing from sitemap.xml`);
        }
      }
    }
  }

  const manifest = readMediaManifest(root);
  const media = Object.values(manifest.entries).map((m) => {
    const largest = m.webp.at(-1);
    const largestFile = largest ? path.join(root, 'apps', 'web', 'public', largest.url) : undefined;
    const largestWebpKB = largestFile && fs.existsSync(largestFile) ? Math.round(fs.statSync(largestFile).size / 1024) : 0;
    const flags: string[] = [];
    if (m.bytes > 2 * 1024 * 1024) flags.push('original over 2 MB: grows the Git repository');
    if (largestWebpKB > 250) flags.push('largest WebP over 250 KB: may slow LCP on mobile');
    if (m.width < 1200) flags.push('narrower than 1200 px: soft on large screens and social cards');
    return { src: m.src, originalKB: Math.round(m.bytes / 1024), largestWebpKB, flags };
  });

  const launchBlockers: string[] = [];
  for (const i of index.issues.filter((x) => x.rule === 'owner.placeholder')) {
    launchBlockers.push(`${i.file}: replace [OWNER: …] placeholders with real details.`);
  }
  if (index.authors.length === 0) launchBlockers.push('No published author profile (outstatic/content/authors).');
  if (index.posts.length === 0) launchBlockers.push('No published articles yet.');
  if (env.siteUrl.includes('example.invalid')) launchBlockers.push('NEXT_PUBLIC_SITE_URL is still the placeholder origin.');
  if (mode === 'fixtures') launchBlockers.unshift('This report was generated from FIXTURE content, not the production site.');

  const report = {
    generatedAt: new Date().toISOString(),
    mode,
    siteName: env.siteName,
    counts,
    totals,
    launchBlockers,
    output,
    media,
    backlog: readBacklog(root, index),
    docs,
  };

  const reportsDir = path.join(root, 'reports');
  fs.mkdirSync(reportsDir, { recursive: true });
  fs.writeFileSync(path.join(reportsDir, 'content-health.json'), `${JSON.stringify(report, null, 2)}\n`);

  const rows = [['file', 'collection', 'slug', 'status', 'live', 'level', 'check', 'message', 'fix']];
  for (const d of docs) {
    for (const c of d.checks.filter((x) => x.level !== 'pass')) {
      rows.push([d.file, d.collection, d.slug, d.status, String(d.live), c.level, c.id, c.message, c.fix ?? '']);
    }
  }
  fs.writeFileSync(path.join(reportsDir, 'seo-report.csv'), `${rows.map((r) => r.map(csvCell).join(',')).join('\n')}\n`);

  const levelOrder: CheckLevel[] = ['error', 'warning', 'recommendation'];
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>SEO and content health — ${esc(env.siteName)}</title>
<style>
body{font:16px/1.6 system-ui,sans-serif;color:#202124;background:#faf9f6;margin:0}
main{max-width:960px;margin:auto;padding:24px}
h1,h2{font-family:Georgia,serif;font-weight:400}
.error{color:#a32929}.warning{color:#7a4b00}.recommendation{color:#3c4043}
section{border-top:1px solid #e5e3dd;padding:12px 0}
code{background:#f3f1eb;padding:0 4px;border-radius:4px}
li{margin:4px 0}
</style></head><body><main>
<h1>SEO and content health</h1>
<p>Generated ${esc(report.generatedAt)} from <strong>${esc(mode)}</strong> content. These are editorial checks, not Google rankings or scores.</p>
<p>Errors: ${totals.error} · Warnings: ${totals.warning} · Recommendations: ${totals.recommendation}</p>
${launchBlockers.length ? `<h2>Before launch</h2><ul>${launchBlockers.map((b) => `<li class="error">${esc(b)}</li>`).join('')}</ul>` : ''}
<h2>Static export</h2>
<p>${output.checked ? `${output.pages} pages, ${output.sitemapUrls} sitemap URLs, ${output.errors.length} errors, ${output.warnings.length} warnings.` : esc(output.reason ?? '')}</p>
<ul>${output.errors.map((e) => `<li class="error">${esc(e)}</li>`).join('')}${output.warnings.map((w) => `<li class="warning">${esc(w)}</li>`).join('')}</ul>
<h2>Documents</h2>
${docs
  .map(
    (d) => `<section><h3>${esc(d.title)} <small>(${esc(d.collection)} · ${d.live ? 'live' : esc(d.status)} · ${d.wordCount} words)</small></h3>
<p><code>${esc(d.file)}</code></p><ul>${levelOrder
      .flatMap((l) => d.checks.filter((c) => c.level === l))
      .map((c) => `<li class="${c.level}"><strong>${c.level}</strong> — ${esc(c.message)}${c.fix ? ` <em>Fix: ${esc(c.fix)}</em>` : ''}</li>`)
      .join('') || '<li>No issues found by these checks.</li>'}</ul></section>`,
  )
  .join('\n')}
</main></body></html>
`;
  fs.writeFileSync(path.join(reportsDir, 'seo-report.html'), html);

  const liveErrors = docs.filter((d) => d.live && d.counts.error > 0);
  return { report, liveErrors };
}

if (import.meta.main) {
  const { report, liveErrors } = runAudit();
  console.log(
    `seo:audit (${report.mode}) — ${report.docs.length} documents · errors ${report.totals.error} · warnings ${report.totals.warning} · recommendations ${report.totals.recommendation}`,
  );
  console.log(`export: ${report.output.checked ? `${report.output.errors.length} errors, ${report.output.warnings.length} warnings` : report.output.reason}`);
  for (const b of report.launchBlockers) console.log(`launch blocker: ${b}`);
  console.log('Wrote reports/content-health.json, reports/seo-report.html, reports/seo-report.csv');
  if (liveErrors.length > 0) {
    for (const d of liveErrors) console.log(`ERROR in live document ${d.file}`);
    process.exit(1);
  }
}
