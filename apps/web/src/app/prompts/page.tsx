import type { Metadata } from 'next';
import { URLS } from '@promptlab/config/site';
import { categoriesWithContent, resourcesInCategory } from '@promptlab/content';
import { Breadcrumbs, EmptyState, PageIntro, ResourceCard } from '@/components/editorial';
import { ArrowRightIcon } from '@/components/icons';
import { plural } from '@/lib/format';
import { pageMetadata } from '@/lib/meta';
import { getSite } from '@/lib/site';

export function generateMetadata(): Metadata {
  return pageMetadata({
    title: 'Prompt library by category',
    description:
      'Browse AI prompts by category: photography, product design, graphic design, 3D illustration and AI skills — each tested and documented.',
    path: URLS.promptsHub(),
  });
}

export default function PromptsHubPage() {
  const { index } = getSite();
  const cats = categoriesWithContent(index);
  return (
    <>
      <PageIntro
        eyebrow="Library"
        title="Prompt library"
        breadcrumbs={<Breadcrumbs items={[{ name: 'Home', href: '/' }, { name: 'Prompts' }]} />}
      >
        <p>Prompts grouped by the kind of image you are making. Each category opens with what to expect from it.</p>
      </PageIntro>
      <div className="container-page mt-12 space-y-20">
        {cats.length === 0 && (
          <EmptyState title="No categories have published resources yet">
            <p>Categories appear here as soon as their first tested resource is published.</p>
          </EmptyState>
        )}
        {cats.map(({ category, count }) => {
          const top = resourcesInCategory(index, category.slug).slice(0, 3);
          return (
            <section key={category.slug} aria-labelledby={`cat-${category.slug}`}>
              <div className="grid gap-4 border-t border-ink/80 pt-5 md:grid-cols-[minmax(0,1fr)_auto] md:items-end">
                <div>
                  <h2 id={`cat-${category.slug}`} className="text-[length:var(--text-h2)] leading-tight">
                    <a href={URLS.category(category.slug)} className="text-ink no-underline hover:text-accent hover:underline">
                      {category.title}
                    </a>
                  </h2>
                  <p className="mt-2 max-w-[65ch] text-[0.9375rem] leading-relaxed text-muted">{category.description}</p>
                </div>
                <a href={URLS.category(category.slug)} className="link inline-flex min-h-11 items-center gap-1.5 text-[0.9375rem] font-medium">
                  {plural(count, 'resource')}
                  <ArrowRightIcon size={16} />
                </a>
              </div>
              <ul className="mt-8 grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
                {top.map((r) => (
                  <li key={r.id}>
                    <ResourceCard r={r} />
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </>
  );
}
