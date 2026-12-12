import type { ReactNode } from 'react';
import { Fragment, jsx, jsxs } from 'react/jsx-runtime';
import { toJsxRuntime, type Components } from 'hast-util-to-jsx-runtime';
import { BLOCK_TAG, renderMarkdownCached } from '@promptlab/content';
import { CodeBlock, FigureBlock, PromptBlock } from './blocks';

interface ArticleBodyProps {
  docId: string;
  slug: string;
  markdown: string;
  fixture: boolean;
  className?: string;
}

/**
 * Converts the sanitised hast tree to React elements. Only the structured
 * block placeholders map to components; nothing in content can introduce new
 * components, scripts or event handlers.
 */
export function ArticleBody({ docId, slug, markdown, fixture, className = 'prose' }: ArticleBodyProps) {
  const { hast, blocks } = renderMarkdownCached(docId, markdown);
  const components = {
    [BLOCK_TAG]: (props: Record<string, unknown>): ReactNode => {
      const block = blocks[Number(props['data-block'])];
      if (!block) return null;
      switch (block.kind) {
        case 'prompt':
          return <PromptBlock block={block} docSlug={slug} fixture={fixture} />;
        case 'code':
          return <CodeBlock block={block} />;
        case 'figure':
          return <FigureBlock block={block} />;
      }
    },
  } as unknown as Components;
  return (
    <div className={className} data-pagefind-body="">
      {toJsxRuntime(hast, { Fragment, jsx, jsxs, components, passKeys: true })}
    </div>
  );
}
