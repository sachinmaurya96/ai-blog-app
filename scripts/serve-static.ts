/**
 * Minimal static server that mimics Cloudflare Pages closely enough for local
 * QA: directory index files, 308 redirect to the trailing-slash URL, 404.html
 * with status 404, and path rules from `_headers` (host rules are skipped).
 * Usage: node scripts/serve-static.ts apps/web/out 4173
 */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.ico': 'image/x-icon',
  '.zip': 'application/zip',
  '.md': 'text/markdown; charset=utf-8',
  '.wasm': 'application/wasm',
  '.webmanifest': 'application/manifest+json',
  '.pf_meta': 'application/octet-stream',
  '.pf_fragment': 'application/octet-stream',
  '.pf_index': 'application/octet-stream',
  '.pf_filter': 'application/octet-stream',
};

interface HeaderRule {
  pattern: RegExp;
  headers: [string, string][];
}

export function parseHeadersFile(text: string): HeaderRule[] {
  const rules: HeaderRule[] = [];
  let current: HeaderRule | undefined;
  for (const raw of text.split('\n')) {
    if (!raw.trim() || raw.trim().startsWith('#')) continue;
    if (!/^\s/.test(raw)) {
      const p = raw.trim();
      current = p.startsWith('/')
        ? { pattern: new RegExp(`^${p.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*')}$`), headers: [] }
        : undefined; // host-specific rules do not apply locally
      if (current) rules.push(current);
      continue;
    }
    const m = /^\s+([^:]+):\s*(.*)$/.exec(raw);
    if (m && current) current.headers.push([m[1]!.trim(), m[2]!.trim()]);
  }
  return rules;
}

export function createServer(root: string) {
  const abs = path.resolve(root);
  const headersFile = path.join(abs, '_headers');
  const rules = fs.existsSync(headersFile) ? parseHeadersFile(fs.readFileSync(headersFile, 'utf8')) : [];

  return http.createServer((req, res) => {
    const url = new URL(req.url ?? '/', 'http://localhost');
    let pathname: string;
    try {
      pathname = decodeURIComponent(url.pathname);
    } catch {
      res.writeHead(400).end('Bad request');
      return;
    }
    const target = path.resolve(abs, `.${pathname}`);
    if (target !== abs && !target.startsWith(abs + path.sep)) {
      res.writeHead(403).end('Forbidden');
      return;
    }
    const send = (file: string, status = 200) => {
      const merged = new Map<string, string>();
      for (const r of rules) if (r.pattern.test(pathname)) for (const [k, v] of r.headers) merged.set(k, v);
      res.writeHead(status, {
        'content-type': TYPES[path.extname(file).toLowerCase()] ?? 'application/octet-stream',
        ...Object.fromEntries(merged),
      });
      if (req.method === 'HEAD') res.end();
      else fs.createReadStream(file).pipe(res);
    };
    if (fs.existsSync(target) && fs.statSync(target).isFile() && !path.basename(target).startsWith('_')) return send(target);
    if (fs.existsSync(path.join(target, 'index.html'))) {
      if (!pathname.endsWith('/')) {
        res.writeHead(308, { location: `${pathname}/${url.search}` }).end();
        return;
      }
      return send(path.join(target, 'index.html'));
    }
    return send(path.join(abs, '404.html'), 404);
  });
}

if (import.meta.main) {
  const [dir = 'apps/web/out', portArg = '4173'] = process.argv.slice(2);
  const port = Number(portArg);
  createServer(dir).listen(port, '127.0.0.1', () => {
    console.log(`Serving ${dir} at http://127.0.0.1:${port}/`);
  });
}
