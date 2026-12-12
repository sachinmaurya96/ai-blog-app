import type { NextConfig } from 'next';
import path from 'node:path';

const repoRoot = path.resolve(import.meta.dirname, '../..');

/**
 * Static export only: no server runtime, no image optimisation server,
 * no middleware, rewrites, headers or server actions. Security headers and
 * redirects are emitted as Cloudflare Pages `_headers` / `_redirects` files by
 * scripts/build-web.ts.
 */
const nextConfig: NextConfig = {
  output: 'export',
  trailingSlash: true,
  images: { unoptimized: true },
  poweredByHeader: false,
  reactStrictMode: true,
  productionBrowserSourceMaps: false,
  transpilePackages: ['@promptlab/content', '@promptlab/config'],
  outputFileTracingRoot: repoRoot,
  turbopack: { root: repoRoot },
};

export default nextConfig;
