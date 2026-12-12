import type { TocEntry } from '@promptlab/content';
import { ChevronDownIcon } from './icons';

function TocList({ toc }: { toc: TocEntry[] }) {
  return (
    <ol className="space-y-1.5 text-[0.9375rem] leading-snug">
      {toc.map((t) => (
        <li key={t.id} className={t.depth === 3 ? 'pl-4' : ''}>
          <a
            href={`#${t.id}`}
            className="inline-block py-1 text-muted no-underline hover:text-accent hover:underline"
          >
            {t.text}
          </a>
        </li>
      ))}
    </ol>
  );
}

/** Collapsible on small screens (works without JS). */
export function MobileToc({ toc }: { toc: TocEntry[] }) {
  if (toc.length < 2) return null;
  return (
    <details className="toc my-8 rounded-[var(--radius-card)] border border-line bg-surface lg:hidden">
      <summary className="flex min-h-12 cursor-pointer items-center justify-between px-4 text-[0.9375rem] font-semibold">
        On this page
        <ChevronDownIcon size={18} className="toc-chevron transition-transform duration-150" />
      </summary>
      <nav aria-label="Table of contents" className="border-t border-line px-4 py-3">
        <TocList toc={toc} />
      </nav>
    </details>
  );
}

/** Sticky rail on wide screens, only when the list fits the viewport. */
export function RailToc({ toc }: { toc: TocEntry[] }) {
  if (toc.length < 2) return null;
  return (
    <nav
      aria-label="Table of contents"
      className="sticky top-8 hidden max-h-[calc(100vh-4rem)] overflow-y-auto lg:block"
    >
      <p className="eyebrow !text-muted">On this page</p>
      <div className="mt-3 border-l border-line pl-4">
        <TocList toc={toc} />
      </div>
    </nav>
  );
}
