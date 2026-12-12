import type { ReactNode } from 'react';
import { URLS } from '@promptlab/config/site';
import type { Resource } from '@promptlab/content';
import { formatDate, isoDate } from '@/lib/format';
import { jsonLdString } from '@/lib/meta';
import { getSite } from '@/lib/site';
import { Picture } from './Picture';
import { ArrowRightIcon } from './icons';

export function resourceHref(r: Resource): string {
  return r.collection === 'posts' ? URLS.post(r.slug) : URLS.skill(r.slug);
}

export function categoryLabel(slug: string): string {
  return getSite().index.categories.find((c) => c.slug === slug)?.title ?? slug;
}

export function JsonLd({ data }: { data: unknown }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(data) }} />;
}

export function FixtureBadge() {
  return (
    <span className="inline-flex items-center rounded-full border border-dashed border-field bg-surface px-2 py-0.5 text-[0.6875rem] font-semibold tracking-[0.08em] text-muted uppercase">
      Fixture
    </span>
  );
}

export function Breadcrumbs({ items }: { items: { name: string; href?: string }[] }) {
  return (
    <nav aria-label="Breadcrumb" className="text-[0.875rem] text-muted">
      <ol className="flex flex-wrap items-center gap-x-2 gap-y-1">
        {items.map((item, i) => (
          <li key={`${item.name}-${i}`} className="flex items-center gap-2">
            {item.href ? (
              <a href={item.href} className="text-muted underline-offset-2 hover:text-accent hover:underline">
                {item.name}
              </a>
            ) : (
              <span aria-current="page" className="text-ink">
                {item.name}
              </span>
            )}
            {i < items.length - 1 && (
              <span aria-hidden="true" className="text-line">
                /
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

export function PageIntro({
  eyebrow,
  title,
  children,
  breadcrumbs,
}: {
  eyebrow?: string;
  title: string;
  children?: ReactNode;
  breadcrumbs?: ReactNode;
}) {
  return (
    <div className="border-b border-line">
      <div className="container-page pt-8 pb-10 md:pt-12 md:pb-14">
        {breadcrumbs}
        {eyebrow && <p className={`eyebrow ${breadcrumbs ? 'mt-8' : ''}`}>{eyebrow}</p>}
        <h1 className="mt-3 max-w-[22ch] text-[length:var(--text-display)] leading-[1.08]">{title}</h1>
        {children && <div className="mt-5 max-w-[62ch] text-[1.0625rem] leading-relaxed text-muted">{children}</div>}
      </div>
    </div>
  );
}

export function ResourceMeta({ r }: { r: Resource }) {
  return (
    <p className="text-[0.8125rem] text-muted">
      <time dateTime={isoDate(r.publishedAt)}>{formatDate(r.publishedAt)}</time>
      {r.collection === 'skills' && (
        <>
          <span aria-hidden="true"> · </span>v{r.version}
        </>
      )}
    </p>
  );
}

export function ResourceCard({
  r,
  headingLevel = 3,
  priority = false,
}: {
  r: Resource;
  headingLevel?: 2 | 3;
  priority?: boolean;
}) {
  const H = `h${headingLevel}` as const;
  return (
    <article className="group relative flex flex-col">
      <div className="overflow-hidden rounded-[var(--radius-card)] bg-wash">
        {r.cover ? (
          <Picture
            src={r.cover.src}
            alt={r.cover.alt}
            sizes="(min-width: 1024px) 380px, (min-width: 768px) 45vw, 92vw"
            priority={priority}
            imgClassName="aspect-[3/2] w-full object-cover transition-transform duration-200 ease-[var(--ease-quiet)] group-hover:scale-[1.015]"
          />
        ) : (
          <div aria-hidden="true" className="flex aspect-[3/2] items-end bg-tint p-5">
            <span className="font-serif text-[2.5rem] leading-none text-accent/30">{r.title.slice(0, 1)}</span>
          </div>
        )}
      </div>
      <div className="mt-4 flex items-center gap-2">
        <p className="eyebrow">{r.collection === 'skills' ? 'Skill' : categoryLabel(r.category)}</p>
        {r.fixture && <FixtureBadge />}
      </div>
      <H className="mt-2 font-serif text-[1.375rem] leading-[1.25] tracking-[-0.01em]">
        <a href={resourceHref(r)} className="text-ink no-underline after:absolute after:inset-0 hover:text-accent">
          {r.title}
        </a>
      </H>
      <p className="line-clamp-3 mt-2 text-[0.9375rem] leading-relaxed text-muted">{r.description}</p>
      <div className="mt-3">
        <ResourceMeta r={r} />
      </div>
    </article>
  );
}

export function ResourceGrid({ items, headingLevel = 3 }: { items: Resource[]; headingLevel?: 2 | 3 }) {
  return (
    <ul className="grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((r) => (
        <li key={r.id}>
          <ResourceCard r={r} headingLevel={headingLevel} />
        </li>
      ))}
    </ul>
  );
}

export function EmptyState({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="rounded-[var(--radius-card)] border border-dashed border-field bg-surface px-6 py-10 text-center md:px-10">
      <p className="font-serif text-[1.5rem]">{title}</p>
      <div className="mx-auto mt-3 max-w-[52ch] text-[0.9375rem] leading-relaxed text-muted">{children}</div>
    </div>
  );
}

export function SectionHeading({
  id,
  title,
  href,
  linkLabel,
  description,
}: {
  id: string;
  title: string;
  href?: string;
  linkLabel?: string;
  description?: string;
}) {
  return (
    <div className="flex flex-col gap-3 border-t border-ink/80 pt-5 md:flex-row md:items-end md:justify-between">
      <div>
        <h2 id={id} className="text-[length:var(--text-h2)] leading-[1.18]">
          {title}
        </h2>
        {description && <p className="mt-2 max-w-[60ch] text-[0.9375rem] text-muted">{description}</p>}
      </div>
      {href && (
        <a href={href} className="link inline-flex min-h-11 items-center gap-1.5 text-[0.9375rem] font-medium">
          {linkLabel}
          <ArrowRightIcon size={16} />
        </a>
      )}
    </div>
  );
}

export function FixtureNotice() {
  return (
    <div role="note" className="border-b border-dashed border-field bg-wash">
      <p className="container-page py-2.5 text-[0.8125rem] leading-snug text-muted">
        <strong className="font-semibold text-ink">Fixture preview.</strong> Every article, image and download on
        this build is illustrative test content for layout and QA — not tested prompts and not published work.
      </p>
    </div>
  );
}
