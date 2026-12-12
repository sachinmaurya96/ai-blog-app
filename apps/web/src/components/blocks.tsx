import type { CodeBlockData, FigureBlockData, PromptBlockData } from '@promptlab/content';
import { formatDate } from '@/lib/format';
import { CopyButton } from './CopyButton';
import { Picture } from './Picture';

export function PromptBlock({
  block,
  docSlug,
  fixture,
}: {
  block: PromptBlockData;
  docSlug: string;
  fixture: boolean;
}) {
  const textId = `${block.id}-text`;
  const tested =
    block.tested && !Number.isNaN(Date.parse(block.tested))
      ? formatDate(new Date(block.tested).toISOString())
      : block.tested;
  return (
    <figure
      className="not-prose my-8 overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface font-sans"
      aria-labelledby={`${block.id}-label`}
    >
      <div className="flex flex-col gap-3 border-b border-line px-4 py-3 sm:flex-row sm:items-center sm:justify-between md:px-5">
        <div className="min-w-0">
          <p id={`${block.id}-label`} className="text-[0.9375rem] font-semibold text-ink">
            <span className="eyebrow mr-2">Prompt</span>
            {block.title ?? 'Copy-ready prompt'}
          </p>
          {block.model ? (
            <p className="mt-1 text-[0.8125rem] text-muted">
              Tested with {block.model}
              {tested ? ` · ${tested}` : ''}
            </p>
          ) : (
            fixture && <p className="mt-1 text-[0.8125rem] text-muted">Not tested — illustrative fixture text.</p>
          )}
        </div>
        <CopyButton
          text={block.text}
          targetId={textId}
          label="Copy prompt"
          event={{ name: 'copy_prompt', params: { post_slug: docSlug, prompt_id: block.id } }}
        />
      </div>
      <pre
        id={textId}
        tabIndex={0}
        aria-label={`Prompt text: ${block.title ?? block.id}`}
        className="m-0 bg-surface px-4 py-4 font-mono text-[0.875rem] leading-[1.7] break-words whitespace-pre-wrap text-ink md:px-5 md:text-[0.9375rem]"
      >
        <code>{block.text}</code>
      </pre>
      {block.notes && (
        <figcaption className="border-t border-line bg-wash px-4 py-3 text-[0.875rem] leading-relaxed text-muted md:px-5">
          {block.notes}
        </figcaption>
      )}
      <noscript>
        <p className="border-t border-line px-4 py-2 text-[0.8125rem] text-muted md:px-5">
          Select the prompt text above and copy it with Ctrl+C or ⌘C.
        </p>
      </noscript>
    </figure>
  );
}

export function CodeBlock({ block }: { block: CodeBlockData }) {
  const textId = `${block.id}-text`;
  return (
    <div className="not-prose my-7 overflow-hidden rounded-[var(--radius-card)] border border-line bg-[#fbfaf7] font-sans">
      <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-1.5">
        <p className="text-[0.75rem] font-semibold tracking-[0.08em] text-muted uppercase">
          {block.language ? block.language : 'Code'}
        </p>
        <CopyButton
          text={block.text}
          targetId={textId}
          label="Copy"
          className="inline-flex min-h-11 items-center gap-2 rounded-full px-3 text-[0.8125rem] font-semibold text-ink hover:bg-wash"
        />
      </div>
      <pre
        id={textId}
        tabIndex={0}
        aria-label={`${block.language ?? 'Code'} example (scrolls horizontally)`}
        className="m-0 overflow-x-auto px-4 py-4 font-mono text-[0.8125rem] leading-[1.65] text-ink md:text-[0.875rem]"
      >
        <code>{block.text}</code>
      </pre>
    </div>
  );
}

export function FigureBlock({ block }: { block: FigureBlockData }) {
  return (
    <figure className="not-prose my-10">
      <Picture
        src={block.src}
        alt={block.alt}
        sizes="(min-width: 1024px) 720px, 92vw"
        imgClassName="w-full rounded-[var(--radius-card)] bg-wash"
      />
      {block.caption && (
        <figcaption className="mt-3 font-sans text-[0.875rem] leading-relaxed text-muted">{block.caption}</figcaption>
      )}
    </figure>
  );
}
