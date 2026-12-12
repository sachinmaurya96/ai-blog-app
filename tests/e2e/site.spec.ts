import { createHash } from 'node:crypto';
import fs from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const ROUTES = [
  '/',
  '/blog/',
  '/blog/soft-window-light-portraits/',
  '/skills/',
  '/skills/product-photo-prompt-helper/',
  '/prompts/',
  '/prompts/photography/',
  '/author/fixture-editor/',
  '/search/',
  '/newsletter/',
  '/newsletter/confirm/',
  '/privacy-policy/',
  '/editorial-policy/',
];

/** Fails the test on console errors and on any request that leaves the local server. */
function guard(page: Page) {
  const problems: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') problems.push(`console: ${m.text()}`);
  });
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
  page.on('request', (r) => {
    const u = new URL(r.url());
    if (!['127.0.0.1', 'localhost'].includes(u.hostname) && u.protocol !== 'data:') problems.push(`external request: ${r.url()}`);
  });
  page.on('requestfailed', (r) => problems.push(`failed: ${r.url()} ${r.failure()?.errorText}`));
  return problems;
}

for (const route of ROUTES) {
  test(`${route} renders, stays local and has no serious accessibility violations`, async ({ page }) => {
    const problems = guard(page);
    const res = await page.goto(route);
    expect(res?.status()).toBe(200);
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator('main#main')).toBeVisible();
    const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
    const serious = axe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
    expect(serious.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    expect(problems).toEqual([]);
  });
}

test('security headers from _headers are served', async ({ request }) => {
  const res = await request.get('/');
  const csp = res.headers()['content-security-policy'] ?? '';
  expect(csp).toContain("default-src 'self'");
  expect(csp).toContain("frame-ancestors 'none'");
  expect(csp).not.toMatch(/google|doubleclick/);
  expect(res.headers()['x-content-type-options']).toBe('nosniff');
  expect(res.headers()['x-robots-tag']).toContain('noindex');
});

test('unknown routes and drafts return the 404 page with status 404', async ({ page }) => {
  for (const route of ['/does-not-exist/', '/blog/unpublished-draft-fixture/', '/blog/__none__/']) {
    const res = await page.goto(route);
    expect(res?.status(), route).toBe(404);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('This page is not in the library.');
  }
});

test('paths without a trailing slash redirect to the canonical URL', async ({ request }) => {
  const res = await request.get('/blog', { maxRedirects: 0 });
  expect(res.status()).toBe(308);
  expect(res.headers().location).toBe('/blog/');
});

test('skip link is the first focusable element and moves focus to main', async ({ page }) => {
  await page.goto('/');
  await page.keyboard.press('Tab');
  const skip = page.getByRole('link', { name: 'Skip to content' });
  await expect(skip).toBeFocused();
  await expect(skip).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#main$/);
});

test('copy prompt writes the exact prompt to the clipboard and announces success', async ({ page, context, browserName }, info) => {
  test.skip(browserName !== 'chromium');
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: info.project.use.baseURL });
  await page.goto('/blog/soft-window-light-portraits/');
  const block = page.locator('figure', { has: page.getByText('Base window light portrait') });
  const expected = (await block.locator('pre').innerText()).trim();
  await block.getByRole('button', { name: 'Copy prompt' }).click();
  await expect(block.getByRole('button', { name: 'Copied' })).toBeVisible();
  await expect(block.getByRole('status')).toHaveText('Copied to clipboard.');
  expect((await page.evaluate(() => navigator.clipboard.readText())).trim()).toBe(expected);
});

test('copy failure selects the text and explains how to copy manually', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: () => Promise.reject(new Error('denied')) },
      configurable: true,
    });
  });
  await page.goto('/blog/soft-window-light-portraits/');
  const block = page.locator('figure', { has: page.getByText('Base window light portrait') });
  await block.getByRole('button', { name: 'Copy prompt' }).click();
  await expect(block.getByRole('status')).toContainText('Copy failed');
  const selected = await page.evaluate(() => window.getSelection()?.toString().trim());
  expect(selected).toBe((await block.locator('pre').innerText()).trim());
});

test('search finds published fixtures and never drafts', async ({ page }) => {
  await page.goto('/search/?q=window');
  await expect(page.getByRole('link', { name: 'Soft window light portrait prompts' })).toBeVisible();
  // "unpublished" only occurs in the draft fixture; drafts are never exported, so never indexed.
  await page.getByRole('searchbox').fill('unpublished');
  await page.getByRole('button', { name: 'Search' }).click();
  await expect(page.getByText(/No results for/)).toBeVisible();
});

test('skill download matches the size and checksum shown on the page', async ({ page }) => {
  await page.goto('/skills/product-photo-prompt-helper/');
  const sha = (await page.getByText(/^SHA-256/).innerText()).replace('SHA-256', '').trim();
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('link', { name: /Download ZIP/ }).click()]);
  const file = await download.path();
  const buf = fs.readFileSync(file);
  expect(createHash('sha256').update(buf).digest('hex')).toBe(sha);
  await expect(page.getByRole('link', { name: /Download ZIP/ })).toContainText(`${buf.length} B`);
  expect(buf.subarray(0, 2).toString()).toBe('PK');
});

test('newsletter is honestly disabled when not configured', async ({ page }) => {
  await page.goto('/newsletter/');
  await expect(page.getByText('Sign-ups are not open yet.').first()).toBeVisible();
  await expect(page.getByRole('textbox', { name: /email/i })).toHaveCount(0);
});

test('confirmation page does nothing on load and explains when the service is off', async ({ page }) => {
  const posts: string[] = [];
  page.on('request', (r) => r.method() === 'POST' && posts.push(r.url()));
  await page.goto('/newsletter/confirm/#token=abcdefghijklmnopqrstuvwxyz012345');
  await expect(page.getByText(/newsletter service is not active/)).toBeVisible();
  expect(posts).toEqual([]);
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('articles, prompts and navigation still work', async ({ page }) => {
    await page.goto('/blog/soft-window-light-portraits/');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Soft window light portrait prompts');
    await expect(page.getByText(/Portrait of a person in their thirties/)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Copy prompt' })).toHaveCount(0);
    // Chromium's script-disabled emulation keeps <noscript> as raw text, so assert on its markup.
    expect(await page.locator('figure noscript').first().textContent()).toContain('Select the prompt text above and copy it');
    await page.goto('/blog/');
    await expect(page.getByRole('link', { name: 'Restoring faded family photographs with careful prompts' })).toBeVisible();
  });
});

test.describe('mobile navigation', () => {
  test.use({ viewport: { width: 360, height: 760 } });

  test('menu opens with the keyboard and closes with Escape', async ({ page }) => {
    await page.goto('/');
    const summary = page.locator('summary', { hasText: 'Menu' });
    await summary.focus();
    await page.keyboard.press('Enter');
    const menu = page.getByRole('navigation', { name: 'Primary' }).filter({ visible: true });
    await expect(menu.getByRole('link', { name: 'Skills' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(menu.getByRole('link', { name: 'Skills' })).toBeHidden();
    await expect(summary).toBeFocused();
  });
});
