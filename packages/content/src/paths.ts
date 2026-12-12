import fs from 'node:fs';
import path from 'node:path';
import type { ContentMode } from '@promptlab/config';
import { MEDIA_PREFIXES } from '@promptlab/config';

let cachedRoot: string | undefined;

/**
 * Finds the repository root by walking up from the working directory. Next.js
 * builds run from apps/web and scripts run from the root, so neither may
 * assume a fixed cwd.
 */
export function findRepoRoot(start: string = process.cwd()): string {
  if (cachedRoot && start === process.cwd()) return cachedRoot;
  let dir = path.resolve(start);
  for (;;) {
    const pkg = path.join(dir, 'package.json');
    if (fs.existsSync(pkg) && fs.existsSync(path.join(dir, 'outstatic'))) {
      try {
        const name = (JSON.parse(fs.readFileSync(pkg, 'utf8')) as { name?: string }).name;
        if (name === 'promptlab') {
          if (start === process.cwd()) cachedRoot = dir;
          return dir;
        }
      } catch {
        // keep walking
      }
    }
    const parent = path.dirname(dir);
    if (parent === dir) throw new Error(`Repository root not found from ${start}`);
    dir = parent;
  }
}

export function contentDir(root: string, mode: ContentMode): string {
  return mode === 'fixtures'
    ? path.join(root, 'fixtures', 'content')
    : path.join(root, 'outstatic', 'content');
}

/** Public media URL prefix -> source directory in the repository. */
export function mediaSources(root: string, mode: ContentMode): Record<string, string> {
  const sources: Record<string, string> = {
    [MEDIA_PREFIXES.uploads]: path.join(root, 'media', 'uploads'),
  };
  if (mode === 'fixtures') {
    sources[MEDIA_PREFIXES.fixtures] = path.join(root, 'fixtures', 'media', 'generated');
  }
  return sources;
}

/** Repository folders that may be zipped into public skill downloads. */
export function skillSourceRoots(root: string, mode: ContentMode): Record<string, string> {
  const roots: Record<string, string> = { 'skills-src/': path.join(root, 'skills-src') };
  if (mode === 'fixtures') roots['fixtures/skills-src/'] = path.join(root, 'fixtures', 'skills-src');
  return roots;
}

export function generatedDir(root: string): string {
  return path.join(root, 'apps', 'web', '.generated');
}

/**
 * Resolves `relative` inside `base`, returning null for traversal attempts,
 * absolute paths, NUL bytes or encoded separators.
 */
export function resolveInside(base: string, relative: string): string | null {
  if (!relative || relative.includes('\0') || /%2f|%5c|%2e%2e/i.test(relative)) return null;
  if (path.isAbsolute(relative) || relative.includes('\\')) return null;
  const resolved = path.resolve(base, relative);
  const baseResolved = path.resolve(base);
  if (resolved !== baseResolved && !resolved.startsWith(baseResolved + path.sep)) return null;
  return resolved;
}

/** Maps a public media URL to its source file, or null when not allow-listed. */
export function resolveMediaPath(
  publicPath: string,
  sources: Record<string, string>,
): { prefix: string; file: string } | null {
  for (const [prefix, dir] of Object.entries(sources)) {
    if (publicPath.startsWith(prefix)) {
      const file = resolveInside(dir, publicPath.slice(prefix.length));
      return file ? { prefix, file } : null;
    }
  }
  return null;
}
