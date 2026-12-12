/**
 * Validates content without building: frontmatter, references, media, downloads,
 * redirects and the 30-day plan's integrity. Exit 1 on errors affecting live
 * documents. Usage: npm run validate:content  (CONTENT_MODE=fixtures for fixtures)
 */
import fs from 'node:fs';
import path from 'node:path';
import { blockingIssues, checkRedirects, formatIssue, liveRoutes, loadContent, readRedirects } from '@promptlab/content';
import { repoRoot } from './lib/util.ts';

const root = repoRoot();
const mode = process.env.CONTENT_MODE === 'fixtures' ? 'fixtures' : 'production';
const index = loadContent({ root, mode });
for (const i of index.issues) console.log(formatIssue(i));

const errors: string[] = blockingIssues(index).map((i) => `${i.file}: ${i.rule}`);
const redirects = checkRedirects(readRedirects(root), liveRoutes(index));
errors.push(...redirects.errors.map((e) => `redirects: ${e}`));

const csv = fs.readFileSync(path.join(root, 'content-plan', '30-day-keywords.csv'), 'utf8').replace(/^\uFEFF/, '').trim();
const rows = csv.split(/\r?\n/).slice(1).map((l) => l.split(','));
const keywords = rows.flatMap((r) => [r[2], r[3], r[4]]).filter(Boolean);
if (rows.length !== 30 || keywords.length !== 90) errors.push(`content plan: expected 30 days / 90 keywords, found ${rows.length} / ${keywords.length}`);

const live = index.all.filter((d) => d.live).length;
console.log(
  `validate:content (${mode}) — ${index.all.length} documents, ${live} live, ${index.issues.length} issue(s), ${errors.length} blocking; content plan ${rows.length} days / ${keywords.length} keywords`,
);
if (errors.length > 0) {
  for (const e of errors) console.log(`BLOCKING ${e}`);
  process.exit(1);
}
