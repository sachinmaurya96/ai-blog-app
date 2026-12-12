/**
 * Captures full-page screenshots of key routes at the widths required by
 * docs/09-acceptance-tests.md and reports horizontal overflow.
 * Usage: node scripts/screenshots.ts [outDir] [routes...]
 * Requires a built site (npm run build:fixtures) — serves it on port 4174.
 */
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';
import { createServer } from './serve-static.ts';
import { repoRoot } from './lib/util.ts';

export const WIDTHS = [360, 390, 768, 1024, 1440] as const;
export const ROUTES: Record<string, string> = {
  home: '/',
  listing: '/blog/',
  article: '/blog/soft-window-light-portraits/',
  skill: '/skills/product-photo-prompt-helper/',
  category: '/prompts/photography/',
  search: '/search/?q=portrait',
  newsletter: '/newsletter/',
  privacy: '/privacy-policy/',
  notfound: '/does-not-exist/',
};

const root = repoRoot();
const [outArg, ...routeArgs] = process.argv.slice(2);
const outDir = path.resolve(outArg ?? path.join(root, 'reports', 'screenshots'));
const selected = routeArgs.length ? Object.fromEntries(Object.entries(ROUTES).filter(([k]) => routeArgs.includes(k))) : ROUTES;
fs.mkdirSync(outDir, { recursive: true });

const server = createServer(path.join(root, 'apps', 'web', 'out'));
await new Promise<void>((r) => server.listen(4174, '127.0.0.1', r));
const browser = await chromium.launch();
const problems: string[] = [];
try {
  for (const width of WIDTHS) {
    const page = await browser.newPage({ viewport: { width, height: 900 }, deviceScaleFactor: 1 });
    for (const [name, route] of Object.entries(selected)) {
      await page.goto(`http://127.0.0.1:4174${route}`, { waitUntil: 'networkidle' });
      await page.waitForTimeout(150);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      if (overflow > 0) problems.push(`${name}@${width}: horizontal overflow ${overflow}px`);
      await page.screenshot({ path: path.join(outDir, `${name}-${width}.png`), fullPage: true });
    }
    await page.close();
  }
} finally {
  await browser.close();
  server.close();
}
console.log(`Screenshots written to ${path.relative(root, outDir)}`);
if (problems.length) {
  console.log(problems.join('\n'));
  process.exitCode = 1;
} else console.log('No horizontal overflow at any width.');
