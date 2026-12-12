import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';

/**
 * config/redirects.json is the reviewed list of moved URLs. Deleted content
 * without a relevant successor is intentionally NOT redirected (it returns
 * 404); never redirect everything to the homepage.
 */
export const redirectSchema = z.object({
  from: z.string().regex(/^\/(?:[a-z0-9-]+\/)+$/, 'Use a site-relative path with a trailing slash, e.g. /blog/old-slug/.'),
  to: z.string().regex(/^\/(?:[a-z0-9-]+\/)*$/, 'Use a site-relative path with a trailing slash, e.g. /blog/new-slug/.'),
  status: z.union([z.literal(301), z.literal(308), z.literal(302)]).default(301),
  reason: z.string().min(3),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

export type Redirect = z.infer<typeof redirectSchema>;

export interface RedirectCheck {
  redirects: Redirect[];
  errors: string[];
}

export function redirectsFile(root: string): string {
  return path.join(root, 'config', 'redirects.json');
}

/**
 * Validates syntax, loops, chains and conflicts with live routes.
 * `liveRoutes` is the set of paths the static export will serve.
 */
export function checkRedirects(raw: unknown, liveRoutes: Set<string>): RedirectCheck {
  const errors: string[] = [];
  const parsed = z.array(redirectSchema).safeParse(raw);
  if (!parsed.success) {
    return {
      redirects: [],
      errors: parsed.error.issues.map((i) => `redirects[${i.path.join('.')}]: ${i.message}`),
    };
  }
  const redirects = parsed.data;
  const froms = new Map<string, Redirect>();
  for (const r of redirects) {
    if (r.from === r.to) errors.push(`${r.from} redirects to itself.`);
    if (froms.has(r.from)) errors.push(`${r.from} is declared more than once.`);
    froms.set(r.from, r);
    if (liveRoutes.has(r.from)) errors.push(`${r.from} is a live page; a redirect would hide it.`);
    if (r.to === '/') errors.push(`${r.from} redirects to the homepage; choose a relevant successor or let it 404.`);
  }
  for (const r of redirects) {
    if (froms.has(r.to)) errors.push(`Chain: ${r.from} -> ${r.to} -> ${froms.get(r.to)!.to}. Point ${r.from} at the final URL.`);
    else if (!liveRoutes.has(r.to)) errors.push(`${r.from} points to ${r.to}, which is not a live page.`);
  }
  return { redirects, errors };
}

export function readRedirects(root: string): unknown {
  const file = redirectsFile(root);
  if (!fs.existsSync(file)) return [];
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

/** Cloudflare Pages `_redirects` lines (with and without trailing slash). */
export function toPagesRedirects(redirects: Redirect[]): string {
  const lines = ['# Generated from config/redirects.json — do not edit by hand.'];
  for (const r of redirects) {
    lines.push(`${r.from} ${r.to} ${r.status}`);
    lines.push(`${r.from.replace(/\/$/, '')} ${r.to} ${r.status}`);
  }
  return `${lines.join('\n')}\n`;
}

/** Maps a renamed resource's new stable id to its previous ids. */
export function aliasesFromRedirects(redirects: Redirect[]): Map<string, string[]> {
  const toId = (p: string) => {
    const m = /^\/(blog|skills)\/([a-z0-9-]+)\/$/.exec(p);
    return m ? `${m[1] === 'blog' ? 'post' : 'skill'}:${m[2]}` : undefined;
  };
  const aliases = new Map<string, string[]>();
  for (const r of redirects) {
    const from = toId(r.from);
    const to = toId(r.to);
    if (from && to) aliases.set(to, [...(aliases.get(to) ?? []), from]);
  }
  return aliases;
}
