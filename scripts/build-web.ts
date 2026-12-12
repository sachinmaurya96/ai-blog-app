/**
 * Public site build: validate -> prepare media -> next build -> Pagefind ->
 * validate output. Fails closed on any blocking problem.
 *
 *   npm run build:web        production content (outstatic/content)
 *   npm run build:fixtures   clearly labelled fixtures, never indexable
 *
 * Deploy environment: DEPLOY_ENV, or on Cloudflare Pages CF_PAGES_BRANCH
 * ("main" -> production, anything else -> preview), else development.
 */
import fs from 'node:fs';
import path from 'node:path';
import { adsTxtLine, parsePublicEnv, type DeployEnv } from '@promptlab/config';
import {
  blockingIssues,
  checkRedirects,
  formatIssue,
  liveRoutes,
  loadContent,
  readRedirects,
  toPagesRedirects,
} from '@promptlab/content';
import { buildHeaders } from './lib/headers.ts';
import { repoRoot, run, section, walk } from './lib/util.ts';
import { generateFixtureMedia } from './generate-fixture-media.ts';
import { prepareMedia } from './prepare-media.ts';
import { validateOutput } from './validate-output.ts';

const EMPTY_PARAM = '__none__';

function deployEnv(): DeployEnv {
  const explicit = process.env.DEPLOY_ENV;
  if (explicit === 'production' || explicit === 'preview' || explicit === 'development') return explicit;
  const branch = process.env.CF_PAGES_BRANCH;
  if (branch) return branch === (process.env.PRODUCTION_BRANCH ?? 'main') ? 'production' : 'preview';
  return 'development';
}

export async function buildWeb(): Promise<void> {
  const root = repoRoot();
  const started = Date.now();
  const contentMode = process.env.CONTENT_MODE === 'fixtures' ? 'fixtures' : 'production';
  const env = {
    ...process.env,
    NEXT_PUBLIC_CONTENT_MODE: contentMode,
    NEXT_PUBLIC_DEPLOY_ENV: contentMode === 'fixtures' ? 'development' : deployEnv(),
    NEXT_TELEMETRY_DISABLED: '1',
  } as NodeJS.ProcessEnv;

  section('1/6 Configuration');
  const publicEnv = parsePublicEnv(env as Record<string, string | undefined>);
  console.log(
    `content=${publicEnv.contentMode} deploy=${publicEnv.deployEnv} site=${publicEnv.siteUrl} indexable=${publicEnv.indexable} newsletter=${publicEnv.newsletter.mode} ads=${publicEnv.ads.mode} analytics=${publicEnv.analytics.gaId ? 'on' : 'off'}`,
  );

  section('2/6 Content validation');
  if (contentMode === 'fixtures') await generateFixtureMedia(root);
  const index = loadContent({ root, mode: contentMode });
  const blocking = blockingIssues(index);
  for (const i of index.issues) console.log(formatIssue(i));
  if (blocking.length > 0) throw new Error(`${blocking.length} blocking content error(s). Fix them before building.`);
  const redirects = checkRedirects(readRedirects(root), liveRoutes(index));
  if (redirects.errors.length > 0) throw new Error(`Redirect errors:\n- ${redirects.errors.join('\n- ')}`);
  console.log(
    `${index.posts.length} posts, ${index.skills.length} skills, ${index.categories.length} categories, ${index.authors.length} authors, ${index.pages.length} pages live; ${index.all.length - index.all.filter((d) => d.live).length} not live; ${redirects.redirects.length} redirects`,
  );

  section('3/6 Media and downloads');
  const media = await prepareMedia(index, publicEnv.siteName);
  console.log(`${media.images} images (${(media.bytes / 1024).toFixed(0)} KB derivatives), ${media.downloads} downloads`);
  const publicDir = path.join(root, 'apps', 'web', 'public');
  fs.writeFileSync(path.join(publicDir, '_headers'), buildHeaders(publicEnv));
  fs.writeFileSync(path.join(publicDir, '_redirects'), toPagesRedirects(redirects.redirects));
  const adsTxt = path.join(publicDir, 'ads.txt');
  if ((publicEnv.ads.mode === 'verify' || publicEnv.ads.mode === 'live') && publicEnv.ads.publisherId && publicEnv.deployEnv === 'production') {
    fs.writeFileSync(adsTxt, `${adsTxtLine(publicEnv.ads.publisherId)}\n`);
    console.log('ads.txt written for the configured publisher ID');
  } else if (fs.existsSync(adsTxt)) {
    fs.rmSync(adsTxt);
  }

  section('4/6 next build');
  const out = path.join(root, 'apps', 'web', 'out');
  fs.rmSync(out, { recursive: true, force: true });
  run('npm', ['run', 'build', '--workspace', '@promptlab/web'], { cwd: root, env });
  // Remove sentinel routes emitted for empty collections (see apps/web/src/lib/routes.ts).
  for (const file of walk(out)) {
    if (file.split(path.sep).includes(EMPTY_PARAM) || path.basename(file).startsWith(`${EMPTY_PARAM}.`)) fs.rmSync(file);
  }
  // Next also emits an internal /_not-found/ copy of 404.html; Pages serves 404.html.
  fs.rmSync(path.join(out, '_not-found'), { recursive: true, force: true });
  fs.rmSync(path.join(out, '_not-found.txt'), { force: true });
  // …and a soft-404 copy at /404/ (status 200). Only 404.html is kept.
  fs.rmSync(path.join(out, '404'), { recursive: true, force: true });
  removeEmptyDirs(out);

  section('5/6 Pagefind index');
  run(path.join(root, 'node_modules', '.bin', 'pagefind'), ['--site', out], { cwd: root });

  section('6/6 Output validation');
  const report = validateOutput({ root, outDir: out, index, env: publicEnv });
  for (const w of report.warnings) console.log(`WARN  ${w}`);
  for (const e of report.errors) console.log(`ERROR ${e}`);
  console.log(`${report.pages} HTML pages, ${report.files} files, ${(report.bytes / 1024 / 1024).toFixed(2)} MB`);
  if (report.errors.length > 0) throw new Error(`${report.errors.length} output validation error(s).`);
  console.log(`\nBuild complete in ${((Date.now() - started) / 1000).toFixed(1)}s → apps/web/out`);
}

function removeEmptyDirs(dir: string): void {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) removeEmptyDirs(path.join(dir, entry.name));
  }
  if (fs.readdirSync(dir).length === 0) fs.rmdirSync(dir);
}

if (import.meta.main) {
  buildWeb().catch((err: unknown) => {
    console.error(`\n✖ ${(err as Error).message}`);
    process.exit(1);
  });
}
