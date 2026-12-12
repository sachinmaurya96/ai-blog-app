import type { Element, ElementContent, Root as HastRoot, Text } from 'hast';
import type { Root as MdastRoot } from 'mdast';
import { toString as hastToString } from 'hast-util-to-string';
import rehypeSanitize, { defaultSchema, type Options as SanitizeSchema } from 'rehype-sanitize';
import rehypeSlug from 'rehype-slug';
import remarkGfm from 'remark-gfm';
import remarkParse from 'remark-parse';
import remarkRehype from 'remark-rehype';
import { unified } from 'unified';
import { SKIP, visit } from 'unist-util-visit';

/**
 * Markdown is rendered as data, never as code:
 *  - raw HTML and MDX/JSX are dropped (remark-rehype without allowDangerousHtml),
 *  - the result is sanitised against an explicit allow-list,
 *  - fenced ```prompt blocks, other code blocks and stand-alone images become
 *    structured blocks that the web app maps to known React components.
 */

export interface PromptBlockData {
  kind: 'prompt';
  id: string;
  title?: string;
  model?: string;
  tested?: string;
  notes?: string;
  text: string;
}

export interface CodeBlockData {
  kind: 'code';
  id: string;
  language?: string;
  text: string;
}

export interface FigureBlockData {
  kind: 'figure';
  id: string;
  src: string;
  alt: string;
  caption?: string;
}

export type BlockData = PromptBlockData | CodeBlockData | FigureBlockData;

export interface TocEntry {
  id: string;
  text: string;
  depth: 2 | 3;
}

export interface MarkdownAnalysis {
  wordCount: number;
  readingMinutes: number;
  headings: { depth: number; text: string; id: string }[];
  links: { href: string; text: string }[];
  images: { src: string; alt: string; caption?: string }[];
  firstParagraph: string;
  plainText: string;
  prompts: number;
}

export interface RenderedMarkdown {
  hast: HastRoot;
  blocks: BlockData[];
  toc: TocEntry[];
  analysis: MarkdownAnalysis;
}

/** Custom element names the web app maps to React components. */
export const BLOCK_TAG = 'x-block';
export const SCROLL_TABLE_CLASS = 'table-scroll';

const PROMPT_META_KEYS = new Set(['title', 'model', 'tested', 'notes']);

/** Parses optional `key: value` header lines above a `---` separator. */
export function parsePromptBlock(raw: string): Omit<PromptBlockData, 'kind' | 'id'> {
  const text = raw.replace(/\r\n?/g, '\n').replace(/\n+$/, '');
  const lines = text.split('\n');
  const sep = lines.findIndex((l) => l.trim() === '---');
  if (sep > 0 && sep <= 6) {
    const header = lines.slice(0, sep);
    const meta: Record<string, string> = {};
    const allMeta = header.every((line) => {
      const m = /^\s*([A-Za-z]+)\s*:\s*(.+?)\s*$/.exec(line);
      if (!m || !PROMPT_META_KEYS.has(m[1]!.toLowerCase())) return false;
      meta[m[1]!.toLowerCase()] = m[2]!;
      return true;
    });
    if (allMeta) {
      return {
        title: meta.title,
        model: meta.model,
        tested: meta.tested,
        notes: meta.notes,
        text: lines.slice(sep + 1).join('\n').trim(),
      };
    }
  }
  return { text: text.trim() };
}

const sanitizeSchema: SanitizeSchema = {
  ...defaultSchema,
  // Single H1 per page: Markdown headings start at H2 (see remarkDemoteH1).
  tagNames: (defaultSchema.tagNames ?? []).filter((t) => t !== 'h1'),
  protocols: {
    ...defaultSchema.protocols,
    href: ['http', 'https', 'mailto'],
    src: ['http', 'https'],
  },
  attributes: {
    ...defaultSchema.attributes,
    a: ['href', 'title'],
    img: ['src', 'alt', 'title'],
    code: [['className', /^language-[a-z0-9+#-]{1,32}$/]],
  },
};

function remarkDemoteH1() {
  return (tree: MdastRoot) => {
    visit(tree, 'heading', (node) => {
      if (node.depth === 1) node.depth = 2;
    });
  };
}

function isWhitespaceText(node: ElementContent): boolean {
  return node.type === 'text' && node.value.trim() === '';
}

function el(tagName: string, properties: Element['properties'], children: ElementContent[] = []): Element {
  return { type: 'element', tagName, properties, children };
}

function isExternal(href: string): boolean {
  return /^https?:\/\//i.test(href);
}

interface EnhanceState {
  blocks: BlockData[];
}

function rehypeEnhance(state: EnhanceState) {
  return () => (tree: HastRoot) => {
    let promptCount = 0;
    let codeCount = 0;
    let figureCount = 0;

    visit(tree, 'element', (node, index, parent) => {
      if (!parent || index === undefined) return;

      // Fenced code blocks: ```prompt -> prompt block, otherwise code block.
      if (node.tagName === 'pre') {
        const code = node.children.find((c): c is Element => c.type === 'element' && c.tagName === 'code');
        if (!code) return;
        const classes = (code.properties?.className as string[] | undefined) ?? [];
        const language = classes.find((c) => c.startsWith('language-'))?.slice('language-'.length);
        const raw = hastToString(code);
        let data: BlockData;
        if (language === 'prompt') {
          promptCount += 1;
          data = { kind: 'prompt', id: `prompt-${promptCount}`, ...parsePromptBlock(raw) };
        } else {
          codeCount += 1;
          data = { kind: 'code', id: `code-${codeCount}`, language, text: raw.replace(/\n$/, '') };
        }
        state.blocks.push(data);
        parent.children[index] = el(BLOCK_TAG, { dataBlock: state.blocks.length - 1 });
        return SKIP;
      }

      // A paragraph that only holds one image becomes a figure.
      if (node.tagName === 'p') {
        const meaningful = node.children.filter((c) => !isWhitespaceText(c));
        const only = meaningful[0];
        if (meaningful.length === 1 && only?.type === 'element' && only.tagName === 'img') {
          figureCount += 1;
          const src = String(only.properties?.src ?? '');
          const data: FigureBlockData = {
            kind: 'figure',
            id: `figure-${figureCount}`,
            src,
            alt: String(only.properties?.alt ?? ''),
            caption: only.properties?.title ? String(only.properties.title) : undefined,
          };
          state.blocks.push(data);
          parent.children[index] = el(BLOCK_TAG, { dataBlock: state.blocks.length - 1 });
          return SKIP;
        }
        return;
      }

      if (node.tagName === 'a') {
        const href = String(node.properties?.href ?? '');
        if (isExternal(href)) node.properties = { ...node.properties, rel: ['noopener', 'noreferrer'] };
        return;
      }

      if (node.tagName === 'img') {
        node.properties = { ...node.properties, loading: 'lazy', decoding: 'async' };
        return;
      }

      // Wide tables scroll inside a focusable, labelled region.
      if (node.tagName === 'table') {
        parent.children[index] = el(
          'div',
          { className: [SCROLL_TABLE_CLASS], tabIndex: 0, role: 'region', ariaLabel: 'Scrollable table' },
          [node],
        );
        return SKIP;
      }
    });
  };
}

function collectAnalysis(tree: HastRoot, blocks: BlockData[]): { analysis: MarkdownAnalysis; toc: TocEntry[] } {
  const headings: MarkdownAnalysis['headings'] = [];
  const links: MarkdownAnalysis['links'] = [];
  const images: MarkdownAnalysis['images'] = [];
  const toc: TocEntry[] = [];
  let firstParagraph = '';
  const textParts: string[] = [];

  visit(tree, 'element', (node) => {
    const m = /^h([2-6])$/.exec(node.tagName);
    if (m) {
      const depth = Number(m[1]);
      const text = hastToString(node).trim();
      const id = String(node.properties?.id ?? '');
      headings.push({ depth, text, id });
      if ((depth === 2 || depth === 3) && id) toc.push({ id, text, depth });
    }
    if (node.tagName === 'a') links.push({ href: String(node.properties?.href ?? ''), text: hastToString(node) });
    if (node.tagName === 'img') {
      images.push({ src: String(node.properties?.src ?? ''), alt: String(node.properties?.alt ?? '') });
    }
    if (node.tagName === 'p' && !firstParagraph) firstParagraph = hastToString(node).trim();
  });

  visit(tree, 'text', (node: Text) => {
    textParts.push(node.value);
  });
  for (const block of blocks) {
    if (block.kind === 'figure') images.push({ src: block.src, alt: block.alt, caption: block.caption });
    if (block.kind === 'prompt' || block.kind === 'code') textParts.push(block.text);
  }

  const plainText = textParts.join(' ').replace(/\s+/g, ' ').trim();
  const wordCount = plainText ? plainText.split(' ').filter((w) => /[\p{L}\p{N}]/u.test(w)).length : 0;
  return {
    toc,
    analysis: {
      wordCount,
      readingMinutes: Math.max(1, Math.round(wordCount / 225)),
      headings,
      links,
      images,
      firstParagraph,
      plainText,
      prompts: blocks.filter((b) => b.kind === 'prompt').length,
    },
  };
}

export function renderMarkdown(markdown: string): RenderedMarkdown {
  const state: EnhanceState = { blocks: [] };
  const processor = unified()
    .use(remarkParse)
    .use(remarkGfm)
    .use(remarkDemoteH1)
    .use(remarkRehype)
    .use(rehypeSanitize, sanitizeSchema)
    .use(rehypeSlug)
    .use(rehypeEnhance(state));
  const hast = processor.runSync(processor.parse(markdown)) as HastRoot;
  const { analysis, toc } = collectAnalysis(hast, state.blocks);
  return { hast, blocks: state.blocks, toc, analysis };
}

const cache = new Map<string, RenderedMarkdown>();

/** Memoised render; static builds render the same body from several routes. */
export function renderMarkdownCached(key: string, markdown: string): RenderedMarkdown {
  const cacheKey = `${key}\u0000${markdown}`;
  let hit = cache.get(cacheKey);
  if (!hit) {
    hit = renderMarkdown(markdown);
    cache.set(cacheKey, hit);
  }
  return hit;
}
