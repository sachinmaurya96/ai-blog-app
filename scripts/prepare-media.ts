/**
 * Stages ONLY assets referenced by live documents into apps/web/public:
 *  - responsive AVIF/WebP derivatives + a JPEG/PNG fallback + a 1200x630 OG crop
 *  - deterministic ZIPs (or copies) of skill downloads, with size and SHA-256
 *  - a default social image
 * Stale files from earlier builds are deleted, so a draft's assets can never
 * linger in the export. Next.js image optimisation is not used (static export).
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { zipSync, type Zippable } from 'fflate';
import { IMAGE_WIDTHS, parsePublicEnv } from '@promptlab/config';
import {
  loadContent,
  mediaSources,
  renderMarkdownCached,
  resolveInside,
  resolveMediaPath,
  skillSourceRoots,
  writeGenerated,
  type ContentIndex,
  type DownloadEntry,
  type MediaEntry,
} from '@promptlab/content';
import { repoRoot, walk } from './lib/util.ts';

const WEB_PUBLIC = (root: string) => path.join(root, 'apps', 'web', 'public');
const IMG_DIR = 'media/img';
const DL_DIR = 'downloads';
/** Fixed timestamp so identical inputs always produce byte-identical ZIPs. */
const ZIP_MTIME = new Date('2020-01-01T00:00:00Z');

function sha(buf: Buffer | Uint8Array, alg = 'sha256'): string {
  return crypto.createHash(alg).update(buf).digest('hex');
}

function baseName(src: string): string {
  return path
    .basename(src, path.extname(src))
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48);
}

/** Every image src referenced by a live document. */
export function referencedImages(index: ContentIndex): Set<string> {
  const refs = new Set<string>();
  for (const doc of index.all.filter((d) => d.live)) {
    if ('cover' in doc && doc.cover) refs.add(doc.cover.src);
    if ('avatar' in doc && doc.avatar) refs.add(doc.avatar.src);
    if (doc.collection === 'posts' || doc.collection === 'skills') {
      for (const img of renderMarkdownCached(doc.id, doc.body).analysis.images) refs.add(img.src);
    }
  }
  return refs;
}

async function processImage(
  src: string,
  file: string,
  outDir: string,
  produced: Set<string>,
): Promise<MediaEntry> {
  const input = fs.readFileSync(file);
  const hash = sha(input, 'sha1').slice(0, 10);
  const name = `${baseName(src)}-${hash}`;
  const meta = await sharp(input).metadata();
  if (!meta.width || !meta.height) throw new Error(`Cannot read dimensions of ${src}`);
  const { width, height } = meta;
  const widths = [...new Set([...IMAGE_WIDTHS.filter((w) => w < width), Math.min(width, 1920)])].sort((a, b) => a - b);
  const isPng = meta.format === 'png';

  const emit = async (filename: string, make: () => Promise<Buffer>) => {
    produced.add(filename);
    const out = path.join(outDir, filename);
    if (!fs.existsSync(out)) fs.writeFileSync(out, await make());
    return { url: `/${IMG_DIR}/${filename}`, bytes: fs.statSync(out).size };
  };

  const avif = [];
  const webp = [];
  for (const w of widths) {
    avif.push({
      width: w,
      url: (await emit(`${name}-${w}.avif`, () => sharp(input).rotate().resize({ width: w }).avif({ quality: 55, effort: 3 }).toBuffer())).url,
    });
    webp.push({
      width: w,
      url: (await emit(`${name}-${w}.webp`, () => sharp(input).rotate().resize({ width: w }).webp({ quality: 78 }).toBuffer())).url,
    });
  }
  const fw = widths.at(-1)!;
  const fh = Math.round((height * fw) / width);
  const fallback = await emit(`${name}-${fw}.${isPng ? 'png' : 'jpg'}`, () =>
    isPng
      ? sharp(input).rotate().resize({ width: fw }).png({ compressionLevel: 9 }).toBuffer()
      : sharp(input).rotate().resize({ width: fw }).jpeg({ quality: 80, mozjpeg: true }).toBuffer(),
  );
  const og = await emit(`${name}-og.jpg`, () =>
    sharp(input).rotate().resize(1200, 630, { fit: 'cover', position: 'attention' }).jpeg({ quality: 82, mozjpeg: true }).toBuffer(),
  );
  return {
    src,
    width: fw,
    height: fh,
    bytes: input.length,
    avif,
    webp,
    fallback: { url: fallback.url, width: fw, height: fh, bytes: fallback.bytes },
    og: { url: og.url, width: 1200, height: 630 },
  };
}

function zipFolder(dir: string, topName: string): { zip: Uint8Array; files: string[] } {
  const files: string[] = [];
  const tree: Zippable = {};
  for (const abs of walk(dir)) {
    const rel = path.relative(dir, abs).split(path.sep).join('/');
    if (rel.split('/').some((seg) => seg.startsWith('.'))) continue; // no dotfiles
    const st = fs.lstatSync(abs);
    if (st.isSymbolicLink()) throw new Error(`Symlinks are not allowed in skill downloads: ${abs}`);
    if (st.size > 5 * 1024 * 1024) throw new Error(`File too large for a skill download (>5 MB): ${abs}`);
    files.push(`${topName}/${rel}`);
    tree[`${topName}/${rel}`] = [fs.readFileSync(abs), { mtime: ZIP_MTIME, level: 9 }];
  }
  if (files.length === 0) throw new Error(`Skill folder is empty: ${dir}`);
  return { zip: zipSync(tree, { mtime: ZIP_MTIME }), files };
}

async function defaultOgImage(publicDir: string, siteName: string): Promise<void> {
  const esc = siteName.replace(/[<>&"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="#faf9f6"/>
  <rect x="64" y="64" width="1072" height="502" fill="none" stroke="#e5e3dd" stroke-width="2"/>
  <rect x="64" y="64" width="12" height="502" fill="#346859"/>
  <text x="128" y="300" font-family="Georgia, 'Times New Roman', serif" font-size="96" fill="#202124">${esc}</text>
  <text x="132" y="372" font-family="Helvetica, Arial, sans-serif" font-size="32" fill="#626871">AI prompts and skills for photographers and designers</text>
</svg>`;
  await sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toFile(path.join(publicDir, 'og-default.png'));
}

export async function prepareMedia(index: ContentIndex, siteName: string): Promise<{ images: number; downloads: number; bytes: number }> {
  const root = index.root;
  const publicDir = WEB_PUBLIC(root);
  const imgDir = path.join(publicDir, IMG_DIR);
  const dlDir = path.join(publicDir, DL_DIR);
  fs.mkdirSync(imgDir, { recursive: true });
  fs.mkdirSync(dlDir, { recursive: true });

  const sources = mediaSources(root, index.mode);
  const produced = new Set<string>();
  const entries: Record<string, MediaEntry> = {};
  for (const src of [...referencedImages(index)].sort()) {
    const resolved = resolveMediaPath(src, sources);
    if (!resolved || !fs.existsSync(resolved.file)) {
      throw new Error(`Referenced image is missing or outside allowed folders: ${src}`);
    }
    entries[src] = await processImage(src, resolved.file, imgDir, produced);
  }
  // Remove derivatives that no live document references any more.
  for (const f of fs.readdirSync(imgDir)) if (!produced.has(f)) fs.rmSync(path.join(imgDir, f));

  const skillRoots = skillSourceRoots(root, index.mode);
  const downloads: Record<string, DownloadEntry> = {};
  const keepDl = new Set<string>();
  for (const skill of index.skills) {
    const p = skill.downloadPath.trim();
    const folder = Object.entries(skillRoots).find(([prefix]) => p.startsWith(prefix));
    let data: Uint8Array;
    let filename: string;
    let files: string[];
    let type: 'zip' | 'md';
    if (folder) {
      const dir = resolveInside(folder[1], p.slice(folder[0].length).replace(/\/+$/, ''));
      if (!dir) throw new Error(`Invalid skill folder: ${p}`);
      const top = path.basename(dir);
      ({ zip: data, files } = zipFolder(dir, top));
      filename = `${skill.slug}-${skill.version}.zip`;
      type = 'zip';
    } else {
      const media = resolveMediaPath(p, sources);
      if (!media) throw new Error(`Invalid download path: ${p}`);
      data = fs.readFileSync(media.file);
      const ext = path.extname(media.file).toLowerCase();
      type = ext === '.md' ? 'md' : 'zip';
      filename = `${skill.slug}-${skill.version}${ext}`;
      files = [];
    }
    fs.writeFileSync(path.join(dlDir, filename), data);
    keepDl.add(filename);
    downloads[p] = {
      downloadPath: p,
      url: `/${DL_DIR}/${filename}`,
      filename,
      bytes: data.byteLength,
      sha256: sha(Buffer.from(data)),
      type,
      files,
    };
  }
  for (const f of fs.readdirSync(dlDir)) if (!keepDl.has(f)) fs.rmSync(path.join(dlDir, f));

  await defaultOgImage(publicDir, siteName);

  const generatedAt = new Date().toISOString();
  writeGenerated(root, 'media-manifest.json', { generatedAt, mode: index.mode, entries });
  writeGenerated(root, 'downloads-manifest.json', { generatedAt, mode: index.mode, entries: downloads });
  const bytes = [...produced].reduce((n, f) => n + fs.statSync(path.join(imgDir, f)).size, 0);
  return { images: Object.keys(entries).length, downloads: Object.keys(downloads).length, bytes };
}

if (import.meta.main) {
  const root = repoRoot();
  if (process.env.CONTENT_MODE === 'fixtures') {
    const { generateFixtureMedia } = await import('./generate-fixture-media.ts');
    await generateFixtureMedia(root);
  }
  const index = loadContent({ root });
  const env = parsePublicEnv({ NEXT_PUBLIC_SITE_NAME: process.env.NEXT_PUBLIC_SITE_NAME });
  const t = Date.now();
  const res = await prepareMedia(index, env.siteName);
  console.log(
    `media:prepare (${index.mode}) — ${res.images} images, ${res.downloads} downloads, ${(res.bytes / 1024).toFixed(0)} KB of derivatives in ${((Date.now() - t) / 1000).toFixed(1)}s`,
  );
}
