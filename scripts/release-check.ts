/**
 * Launch-readiness gate. Distinguishes local engineering checks from owner-only
 * steps; prints PASS / FAIL / BLOCKED and writes reports/release-check.md.
 * Exit 1 while any launch blocker remains — this is expected before the
 * owner has completed setup.
 *
 * Run with the production environment you intend to deploy, e.g.
 *   DEPLOY_ENV=production NEXT_PUBLIC_SITE_URL=https://your.domain npm run release:check
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { isPlaceholderHost, parsePublicEnv, PublicEnvError } from '@promptlab/config';
import { loadContent } from '@promptlab/content';
import { repoRoot } from './lib/util.ts';

type Status = 'PASS' | 'FAIL' | 'BLOCKED';
const rows: { gate: string; status: Status; detail: string }[] = [];
const add = (gate: string, status: Status, detail: string) => rows.push({ gate, status, detail });

const root = repoRoot();
const index = loadContent({ root, mode: 'production' });

let env;
try {
  env = parsePublicEnv({ ...process.env, NEXT_PUBLIC_CONTENT_MODE: 'production', NEXT_PUBLIC_DEPLOY_ENV: process.env.DEPLOY_ENV ?? 'production' });
  add('Public configuration', 'PASS', `origin ${env.siteUrl}, newsletter ${env.newsletter.mode}, ads ${env.ads.mode}, analytics ${env.analytics.gaId ? 'on' : 'off'}`);
} catch (e) {
  add('Public configuration', 'BLOCKED', e instanceof PublicEnvError ? e.problems.join('; ') : String(e));
}
if (env && isPlaceholderHost(env.siteUrl)) add('Production origin', 'BLOCKED', 'Set NEXT_PUBLIC_SITE_URL to the verified domain.');

const owner = index.issues.filter((i) => i.rule === 'owner.placeholder');
add('Owner details in pages', owner.length ? 'BLOCKED' : 'PASS', owner.length ? owner.map((i) => i.file).join(', ') : 'No [OWNER: …] markers.');
add('Published author profile', index.authors.length ? 'PASS' : 'BLOCKED', index.authors.length ? index.authors.map((a) => a.title).join(', ') : 'Publish outstatic/content/authors/<you>.md.');
add('Published articles', index.posts.length ? 'PASS' : 'BLOCKED', `${index.posts.length} live (the 30-day plan is a backlog; publish only tested articles).`);
const untested = [...index.posts, ...index.skills].filter((p) => p.body.includes('```prompt') && (!p.testedModel || !p.testedAt));
add('Prompt testing recorded', untested.length ? 'FAIL' : 'PASS', untested.length ? untested.map((p) => p.sourcePath).join(', ') : 'Every live article with prompts records model and date.');

// Tracked files plus untracked files that are NOT ignored (i.e. would be committed by `git add .`).
const tracked = [
  ...spawnSync('git', ['ls-files'], { cwd: root, encoding: 'utf8' }).stdout.split('\n'),
  ...spawnSync('git', ['ls-files', '--others', '--exclude-standard'], { cwd: root, encoding: 'utf8' }).stdout.split('\n'),
];
const secretsTracked = tracked.filter((f) => /(^|\/)(\.env(\..+)?|\.dev\.vars(\..+)?)$/.test(f) && !/\.example$/.test(f));
add('No secret files committable', secretsTracked.length ? 'FAIL' : 'PASS', secretsTracked.join(', ') || 'No .env/.dev.vars files are tracked or committable.');
const ignored = spawnSync('git', ['check-ignore', 'apps/cms/.env.local', 'apps/newsletter/.dev.vars', '.env'], { cwd: root, encoding: 'utf8' }).stdout.trim().split('\n');
add('Secret files are git-ignored', ignored.length === 3 ? 'PASS' : 'FAIL', ignored.join(', '));

const out = path.join(root, 'apps', 'web', 'out', 'index.html');
if (!fs.existsSync(out)) add('Static export present', 'FAIL', 'Run npm run build:web with the production environment.');
else {
  const isFixture = fs.readFileSync(out, 'utf8').includes('promptlab-content-mode');
  add('Static export is production content', isFixture ? 'FAIL' : 'PASS', isFixture ? 'apps/web/out holds a fixture build.' : 'apps/web/out holds production content.');
}

if (env?.newsletter.mode === 'worker') add('Newsletter live test', 'BLOCKED', 'Owner-authorised test signup → confirm → welcome → unsubscribe against Resend (docs/owner/newsletter-setup.md).');
if (env?.ads.mode === 'live') add('AdSense', env.ads.approved ? 'PASS' : 'BLOCKED', 'Live only after Google approval and CMP setup.');
add('Live CMS OAuth round-trip', 'BLOCKED', 'Owner: docs/owner/cms-setup.md step 6.');
add('Deployment', 'BLOCKED', 'Requires owner authorisation and Cloudflare/GitHub access (docs/owner/deployment.md).');

const width = Math.max(...rows.map((r) => r.gate.length));
for (const r of rows) console.log(`${r.status.padEnd(8)} ${r.gate.padEnd(width)}  ${r.detail}`);
const md = `# Release check\n\nGenerated ${new Date().toISOString()}.\n\n| Gate | Status | Detail |\n|---|---|---|\n${rows.map((r) => `| ${r.gate} | ${r.status} | ${r.detail.replace(/\|/g, '\\|')} |`).join('\n')}\n`;
fs.mkdirSync(path.join(root, 'reports'), { recursive: true });
fs.writeFileSync(path.join(root, 'reports', 'release-check.md'), md);
const notReady = rows.some((r) => r.status !== 'PASS');
console.log(notReady ? '\nNot ready for launch (expected until owner steps are done).' : '\nAll launch gates pass.');
process.exit(notReady ? 1 : 0);
