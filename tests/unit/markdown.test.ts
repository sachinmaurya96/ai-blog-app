import { toHtml } from 'hast-util-to-html';
import { describe, expect, it } from 'vitest';
import { parsePromptBlock, renderMarkdown } from '@promptlab/content';

const html = (md: string) => toHtml(renderMarkdown(md).hast);

describe('renderMarkdown sanitisation', () => {
  const attacks: [string, string][] = [
    ['script tag', '<script>alert(1)</script>'],
    ['inline event handler', '<img src="/x.jpg" onerror="alert(1)">'],
    ['iframe', '<iframe src="https://evil.example"></iframe>'],
    ['style injection', '<style>body{display:none}</style>'],
    ['svg with script', '<svg><script>alert(1)</script></svg>'],
    ['MDX import', "import Evil from './evil'\n\n<Evil />"],
    ['MDX expression', '{alert(1)}\n\n<div onClick={() => alert(1)}>x</div>'],
    ['form', '<form action="https://evil.example"><input name="password"></form>'],
  ];
  for (const [name, md] of attacks) {
    it(`drops ${name}`, () => {
      const out = html(md);
      expect(out).not.toMatch(/<script|onerror|<iframe|<style|<form|<svg|onClick|<Evil/i);
    });
  }

  it('removes javascript:, data: and vbscript: links', () => {
    const out = html('[a](javascript:alert(1)) [b](data:text/html,<script>) [c](vbscript:x) [d](https://ok.example)');
    expect(out).not.toMatch(/javascript:|data:text|vbscript:/i);
    expect(out).toContain('href="https://ok.example"');
  });

  it('adds noopener to external links and keeps internal links untouched', () => {
    const out = html('[ext](https://example.org) [int](/blog/x/)');
    expect(out).toMatch(/href="https:\/\/example\.org" rel="noopener noreferrer"/);
    expect(out).toContain('<a href="/blog/x/">int</a>');
  });

  it('demotes H1 to H2 so pages keep a single H1 and adds heading ids', () => {
    const out = html('# Title\n\n## Section');
    expect(out).not.toContain('<h1');
    expect(out).toContain('<h2 id="title">Title</h2>');
  });

  it('turns fenced code into structured blocks, never raw HTML', () => {
    const r = renderMarkdown('```js\nconst x = "<script>";\n```');
    expect(r.blocks).toEqual([{ kind: 'code', id: 'code-1', language: 'js', text: 'const x = "<script>";' }]);
    expect(toHtml(r.hast)).not.toContain('<script');
  });

  it('extracts prompt blocks with metadata', () => {
    const r = renderMarkdown('```prompt\ntitle: Base\nmodel: Model X 2\ntested: 2026-12-01\n---\nA portrait by a window\n```');
    expect(r.blocks[0]).toEqual({
      kind: 'prompt',
      id: 'prompt-1',
      title: 'Base',
      model: 'Model X 2',
      tested: '2026-12-01',
      notes: undefined,
      text: 'A portrait by a window',
    });
    expect(r.analysis.prompts).toBe(1);
  });

  it('treats a prompt without a header as plain prompt text', () => {
    expect(parsePromptBlock('just a prompt\n---\nwith a rule')).toEqual({ text: 'just a prompt\n---\nwith a rule' });
  });

  it('turns a stand-alone image into a figure with caption', () => {
    const r = renderMarkdown('![Alt text](/media/uploads/a.jpg "A caption")');
    expect(r.blocks[0]).toMatchObject({ kind: 'figure', src: '/media/uploads/a.jpg', alt: 'Alt text', caption: 'A caption' });
    expect(r.analysis.images).toEqual([{ src: '/media/uploads/a.jpg', alt: 'Alt text', caption: 'A caption' }]);
  });

  it('wraps tables in a focusable scroll region', () => {
    expect(html('| a | b |\n| - | - |\n| 1 | 2 |')).toMatch(/<div class="table-scroll" tabindex="0" role="region" aria-label="Scrollable table"><table>/);
  });

  it('computes word count, reading time, TOC and first paragraph', () => {
    const words = Array.from({ length: 450 }, (_, i) => `word${i}`).join(' ');
    const r = renderMarkdown(`Intro paragraph here.\n\n## One\n\n${words}\n\n### Two\n\nEnd.`);
    expect(r.analysis.firstParagraph).toBe('Intro paragraph here.');
    expect(r.toc.map((t) => t.text)).toEqual(['One', 'Two']);
    expect(r.analysis.readingMinutes).toBe(2);
  });
});
