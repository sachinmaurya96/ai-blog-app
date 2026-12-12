import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

/** Creates a throwaway repository layout for content-loader tests. */
export function tempRepo(): { root: string; write: (rel: string, text: string | Buffer) => void; cleanup: () => void } {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'promptlab-test-'));
  fs.writeFileSync(path.join(root, 'package.json'), JSON.stringify({ name: 'promptlab' }));
  fs.mkdirSync(path.join(root, 'outstatic', 'content'), { recursive: true });
  const write = (rel: string, text: string | Buffer) => {
    const file = path.join(root, rel);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, text);
  };
  return { root, write, cleanup: () => fs.rmSync(root, { recursive: true, force: true }) };
}

export function doc(frontmatter: Record<string, unknown>, body = 'Body text for the document.'): string {
  const yaml = Object.entries(frontmatter)
    .map(([k, v]) => `${k}: ${typeof v === 'string' ? JSON.stringify(v) : JSON.stringify(v)}`)
    .join('\n');
  return `---\n${yaml}\n---\n\n${body}\n`;
}

/** A minimal valid published site: one category, one author, one post. */
export function seedValidSite(write: (rel: string, text: string | Buffer) => void): void {
  write(
    'outstatic/content/categories/photography.md',
    doc({ title: 'Photography', status: 'published', slug: 'photography', description: 'Photo prompts.', order: 1 }),
  );
  write(
    'outstatic/content/authors/ada.md',
    doc({ title: 'Ada', status: 'published', slug: 'ada', description: 'Writes about light.' }),
  );
  write(
    'outstatic/content/posts/hello-light.md',
    doc({
      title: 'Hello light',
      status: 'published',
      slug: 'hello-light',
      publishedAt: '2026-12-01T10:00:00.000Z',
      description: 'A post about light.',
      category: 'photography',
      authorSlug: 'ada',
    }),
  );
}

export const NOW = new Date('2026-12-12T12:00:00.000Z');
