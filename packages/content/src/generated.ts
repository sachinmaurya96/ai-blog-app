import fs from 'node:fs';
import path from 'node:path';
import { generatedDir } from './paths.ts';

/** Written by scripts/prepare-media.ts before `next build`. */
export interface MediaVariant {
  width: number;
  url: string;
}

export interface MediaEntry {
  src: string;
  width: number;
  height: number;
  /** Bytes of the original upload. */
  bytes: number;
  avif: MediaVariant[];
  webp: MediaVariant[];
  /** Largest re-encoded JPEG/PNG for clients without WebP/AVIF. */
  fallback: { url: string; width: number; height: number; bytes: number };
  /** 1200x630 crop for Open Graph / X cards. */
  og: { url: string; width: number; height: number };
}

export interface MediaManifest {
  generatedAt: string;
  mode: string;
  entries: Record<string, MediaEntry>;
}

export interface DownloadEntry {
  downloadPath: string;
  url: string;
  filename: string;
  bytes: number;
  sha256: string;
  type: 'zip' | 'md';
  files: string[];
}

export interface DownloadManifest {
  generatedAt: string;
  mode: string;
  entries: Record<string, DownloadEntry>;
}

function readJson<T>(root: string, name: string): T | undefined {
  const file = path.join(generatedDir(root), name);
  if (!fs.existsSync(file)) return undefined;
  return JSON.parse(fs.readFileSync(file, 'utf8')) as T;
}

export function readMediaManifest(root: string): MediaManifest {
  return readJson<MediaManifest>(root, 'media-manifest.json') ?? { generatedAt: '', mode: '', entries: {} };
}

export function readDownloadManifest(root: string): DownloadManifest {
  return readJson<DownloadManifest>(root, 'downloads-manifest.json') ?? { generatedAt: '', mode: '', entries: {} };
}

export function writeGenerated(root: string, name: string, data: unknown): string {
  const dir = generatedDir(root);
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, name);
  fs.writeFileSync(file, `${JSON.stringify(data, null, 2)}\n`);
  return file;
}
