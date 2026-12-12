import { afterEach, describe, expect, it } from 'vitest';
import { blockingIssues, loadContent, parseFrontmatter, resolveInside } from '@promptlab/content';
import { doc, NOW, seedValidSite, tempRepo } from './helpers';

let cleanup: (() => void) | undefined;
afterEach(() => cleanup?.());

function setup() {
  const repo = tempRepo();
  cleanup = repo.cleanup;
  seedValidSite(repo.write);
  return repo;
}

const post = (extra: Record<string, unknown>) =>
  doc({
    title: 'Another',
    status: 'published',
    slug: 'another',
    publishedAt: '2026-12-02T10:00:00.000Z',
    description: 'Another post.',
    category: 'photography',
    authorSlug: 'ada',
    ...extra,
  });

describe('loadContent', () => {
  it('loads a valid published site with no blocking issues', () => {
    const { root } = setup();
    const index = loadContent({ root, mode: 'production', now: NOW });
    expect(index.posts.map((p) => p.id)).toEqual(['post:hello-light']);
    expect(blockingIssues(index)).toEqual([]);
  });

  it('excludes drafts and records their text as private markers', () => {
    const { root, write } = setup();
    write('outstatic/content/posts/another.md', post({ status: 'draft', title: 'Secret draft headline' }));
    const index = loadContent({ root, mode: 'production', now: NOW });
    expect(index.posts.map((p) => p.slug)).toEqual(['hello-light']);
    expect(index.privateMarkers).toContain('Secret draft headline');
  });

  it('rejects future-dated published documents (no scheduling configured)', () => {
    const { root, write } = setup();
    write('outstatic/content/posts/another.md', post({ publishedAt: '2027-01-01T00:00:00.000Z' }));
    const index = loadContent({ root, mode: 'production', now: NOW });
    expect(index.posts.map((p) => p.slug)).toEqual(['hello-light']);
    expect(blockingIssues(index).map((i) => i.rule)).toContain('date.future');
  });

  it('accepts Outstatic Tags objects and normalises them to strings', () => {
    const { root, write } = setup();
    write('outstatic/content/posts/another.md', post({ tags: [{ label: 'Portrait', value: 'portrait' }, 'light'] }));
    const index = loadContent({ root, mode: 'production', now: NOW });
    expect(index.posts.find((p) => p.slug === 'another')?.tags).toEqual(['Portrait', 'light']);
  });

  it('flags fixtures inside production content', () => {
    const { root, write } = setup();
    write('outstatic/content/posts/another.md', post({ fixture: true }));
    const rules = blockingIssues(loadContent({ root, mode: 'production', now: NOW })).map((i) => i.rule);
    expect(rules).toContain('fixture.leak');
  });

  it('rejects MDX documents instead of executing them', () => {
    const { root, write } = setup();
    write('outstatic/content/posts/evil.mdx', post({ slug: 'evil' }) + "\nimport X from 'x'\n");
    const index = loadContent({ root, mode: 'production', now: NOW });
    expect(index.issues.map((i) => i.rule)).toContain('file.mdx-unsupported');
    expect(index.all.some((d) => d.slug === 'evil')).toBe(false);
  });

  it('requires the slug to match the file name', () => {
    const { root, write } = setup();
    write('outstatic/content/posts/another.md', post({ slug: 'different' }));
    expect(loadContent({ root, mode: 'production', now: NOW }).issues.map((i) => i.rule)).toContain('slug.filename-mismatch');
  });

  it('requires published category and author references', () => {
    const { root, write } = setup();
    write('outstatic/content/posts/another.md', post({ authorSlug: 'nobody', category: '3d' }));
    const rules = blockingIssues(loadContent({ root, mode: 'production', now: NOW })).map((i) => i.rule);
    expect(rules).toEqual(expect.arrayContaining(['ref.author', 'ref.category']));
  });

  it('rejects SVG, traversal and missing images, and requires alt text', () => {
    const { root, write } = setup();
    write('media/uploads/ok.jpg', Buffer.from([0xff, 0xd8, 0xff]));
    write('outstatic/content/posts/another.md', post({ coverImage: '/media/uploads/evil.svg', coverAlt: 'x' }));
    write(
      'outstatic/content/posts/third.md',
      post({ slug: 'third', title: 'Third', coverImage: '/media/uploads/../../etc/passwd.jpg', coverAlt: 'x' }),
    );
    write('outstatic/content/posts/fourth.md', post({ slug: 'fourth', title: 'Fourth', coverImage: '/media/uploads/ok.jpg' }));
    write('outstatic/content/posts/fifth.md', post({ slug: 'fifth', title: 'Fifth', coverImage: '/media/uploads/nope.jpg', coverAlt: 'y' }));
    const rules = blockingIssues(loadContent({ root, mode: 'production', now: NOW })).map((i) => `${i.file}:${i.rule}`);
    expect(rules).toEqual(
      expect.arrayContaining([
        'outstatic/content/posts/another.md:media.type',
        'outstatic/content/posts/third.md:media.path',
        'outstatic/content/posts/fourth.md:media.alt',
        'outstatic/content/posts/fifth.md:media.missing',
      ]),
    );
  });

  it('rejects unsafe canonical overrides', () => {
    const { root, write } = setup();
    write('outstatic/content/posts/another.md', post({ canonicalOverride: 'javascript:alert(1)' }));
    expect(blockingIssues(loadContent({ root, mode: 'production', now: NOW })).map((i) => i.rule)).toContain('seo.canonical');
  });

  it('reports invalid frontmatter with file and field', () => {
    const { root, write } = setup();
    write('outstatic/content/posts/another.md', post({ category: 'not-a-category' }));
    const issue = loadContent({ root, mode: 'production', now: NOW }).issues.find((i) => i.rule === 'frontmatter.invalid');
    expect(issue).toMatchObject({ file: 'outstatic/content/posts/another.md', field: 'category', affectsLive: true });
  });

  it('validates skill downloads against the allow-list', () => {
    const { root, write } = setup();
    write('skills-src/good/SKILL.md', '---\nname: good\n---\n');
    const skill = (slug: string, downloadPath: string) =>
      post({ slug, title: slug, version: '1.0.0', downloadPath, license: 'MIT', installGuide: 'Unzip it.' });
    write('outstatic/content/skills/good.md', skill('good', 'skills-src/good'));
    write('outstatic/content/skills/escape.md', skill('escape', 'skills-src/../../secrets'));
    write('outstatic/content/skills/remote.md', skill('remote', 'https://evil.example/x.zip'));
    const index = loadContent({ root, mode: 'production', now: NOW });
    const rules = blockingIssues(index).map((i) => `${i.file}:${i.rule}`);
    expect(index.skills.map((s) => s.slug)).toEqual(expect.arrayContaining(['good']));
    expect(rules).toEqual(
      expect.arrayContaining(['outstatic/content/skills/escape.md:download.missing', 'outstatic/content/skills/remote.md:download.path']),
    );
    expect(rules.some((r) => r.startsWith('outstatic/content/skills/good.md'))).toBe(false);
  });
});

describe('parseFrontmatter', () => {
  it('parses YAML without custom tags or aliases', () => {
    expect(parseFrontmatter('---\ntitle: A\nstatus: draft\n---\nBody').data).toEqual({ title: 'A', status: 'draft' });
    expect(() => parseFrontmatter('---\na: &x 1\nb: *x\n---\n')).toThrow();
    expect(() => parseFrontmatter('---\nx: !!js/function "function(){}"\n---\n')).toThrow();
  });

  it('keeps ISO timestamps as strings', () => {
    expect(parseFrontmatter('---\npublishedAt: 2026-12-01T10:00:00.000Z\n---\n').data.publishedAt).toBe('2026-12-01T10:00:00.000Z');
  });

  it('requires a frontmatter block', () => {
    expect(() => parseFrontmatter('no frontmatter')).toThrow(/Missing YAML frontmatter/);
    expect(() => parseFrontmatter('---\ntitle: x\n')).toThrow(/Unterminated/);
  });
});

describe('resolveInside', () => {
  it('blocks traversal and encoded separators', () => {
    expect(resolveInside('/base', 'a/b.jpg')).toBe('/base/a/b.jpg');
    for (const bad of ['../x', 'a/../../x', '/etc/passwd', 'a\\b', '%2e%2e/x', 'a\0b']) {
      expect(resolveInside('/base', bad)).toBeNull();
    }
  });
});
