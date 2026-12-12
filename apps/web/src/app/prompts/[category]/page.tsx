import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { URLS } from '@promptlab/config/site';
import { findCategory, resourcesInCategory } from '@promptlab/content';
import { ArticleBody } from '@/components/ArticleBody';
import { Breadcrumbs, EmptyState, JsonLd, PageIntro, ResourceGrid } from '@/components/editorial';
import { NewsletterSignup } from '@/components/NewsletterSignup';
import { breadcrumbLd, graph, ogImageFor, pageMetadata } from '@/lib/meta';
import { EMPTY_PARAM, paramsOrSentinel } from '@/lib/routes';
import { getSite } from '@/lib/site';

export const dynamicParams = false;

export function generateStaticParams() {
  return paramsOrSentinel(
    'category',
    getSite().index.categories.map((c) => c.slug),
  );
}

type Props = { params: Promise<{ category: string }> };

function load(slug: string) {
  const { index } = getSite();
  const category = slug === EMPTY_PARAM ? undefined : findCategory(index, slug);
  return category ? { category, items: resourcesInCategory(index, category.slug) } : undefined;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const data = load((await params).category);
  if (!data) return {};
  return pageMetadata({
    title: `${data.category.title} prompts`,
    description: data.category.description,
    path: URLS.category(data.category.slug),
    // Empty hubs are thin: keep them out of the index until they have content.
    noindex: data.items.length === 0 || data.category.fixture,
    image: ogImageFor(data.category.cover?.src, data.category.cover?.alt ?? data.category.title),
  });
}

export default async function CategoryPage({ params }: Props) {
  const data = load((await params).category);
  if (!data) notFound();
  const { category, items } = data;
  const crumbs = [
    { name: 'Home', path: '/' },
    { name: 'Prompts', path: URLS.promptsHub() },
    { name: category.title, path: URLS.category(category.slug) },
  ];
  return (
    <>
      <JsonLd data={graph(breadcrumbLd(crumbs))} />
      <PageIntro
        eyebrow="Category"
        title={category.title}
        breadcrumbs={
          <Breadcrumbs
            items={[{ name: 'Home', href: '/' }, { name: 'Prompts', href: URLS.promptsHub() }, { name: category.title }]}
          />
        }
      >
        <p>{category.description}</p>
      </PageIntro>
      <div className="container-page mt-12">
        {category.body.trim() && (
          <div className="mb-14 max-w-[720px]">
            <ArticleBody docId={category.id} slug={category.slug} markdown={category.body} fixture={category.fixture} />
          </div>
        )}
        {items.length > 0 ? (
          <>
            <h2 className="sr-only">Resources in {category.title}</h2>
            <ResourceGrid items={items} />
          </>
        ) : (
          <EmptyState title="Nothing published here yet">
            <p>Resources in this category are still being tested. They will appear here once published.</p>
          </EmptyState>
        )}
      </div>
      <div className="container-page mt-20">
        <NewsletterSignup source={`category-${category.slug}`} />
      </div>
    </>
  );
}
