import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { absoluteUrl } from '@promptlab/config';
import { URLS } from '@promptlab/config/site';
import { findAuthor, resourcesByAuthor } from '@promptlab/content';
import { ArticleBody } from '@/components/ArticleBody';
import { Breadcrumbs, EmptyState, JsonLd, ResourceGrid } from '@/components/editorial';
import { Picture } from '@/components/Picture';
import { breadcrumbLd, graph, pageMetadata } from '@/lib/meta';
import { EMPTY_PARAM, paramsOrSentinel } from '@/lib/routes';
import { getSite } from '@/lib/site';

export const dynamicParams = false;

export function generateStaticParams() {
  return paramsOrSentinel(
    'slug',
    getSite().index.authors.map((a) => a.slug),
  );
}

type Props = { params: Promise<{ slug: string }> };

function load(slug: string) {
  const { index } = getSite();
  const author = slug === EMPTY_PARAM ? undefined : findAuthor(index, slug);
  return author ? { author, items: resourcesByAuthor(index, author.slug) } : undefined;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const data = load((await params).slug);
  if (!data) return {};
  return pageMetadata({
    title: data.author.title,
    description: data.author.description,
    path: URLS.author(data.author.slug),
    type: 'profile',
    noindex: data.items.length === 0 || data.author.fixture,
  });
}

export default async function AuthorPage({ params }: Props) {
  const data = load((await params).slug);
  if (!data) notFound();
  const { author, items } = data;
  const { env } = getSite();
  const url = absoluteUrl(env.siteUrl, URLS.author(author.slug));
  const person = {
    '@type': 'ProfilePage',
    '@id': url,
    url,
    mainEntity: {
      '@type': 'Person',
      name: author.title,
      description: author.description,
      ...(author.role ? { jobTitle: author.role } : {}),
      ...(author.links.length ? { sameAs: author.links.map((l) => l.url) } : {}),
    },
  };
  return (
    <>
      <JsonLd data={graph(person, breadcrumbLd([{ name: 'Home', path: '/' }, { name: author.title, path: URLS.author(author.slug) }]))} />
      <div className="border-b border-line">
        <div className="container-page pt-8 pb-12 md:pt-12">
          <Breadcrumbs items={[{ name: 'Home', href: '/' }, { name: author.title }]} />
          <div className="mt-10 flex flex-col gap-6 md:flex-row md:items-start md:gap-10">
            {author.avatar && (
              <Picture
                src={author.avatar.src}
                alt={author.avatar.alt}
                sizes="128px"
                priority
                imgClassName="size-28 rounded-full object-cover md:size-32"
              />
            )}
            <div className="max-w-[62ch]">
              <p className="eyebrow">Author</p>
              <h1 className="mt-3 text-[length:var(--text-display)] leading-[1.08]">{author.title}</h1>
              {author.role && <p className="mt-3 text-[1.0625rem] text-muted">{author.role}</p>}
              <p className="mt-4 text-[1.0625rem] leading-relaxed">{author.description}</p>
              {author.links.length > 0 && (
                <ul className="mt-5 flex flex-wrap gap-x-5 gap-y-1 text-[0.9375rem]">
                  {author.links.map((l) => (
                    <li key={l.url}>
                      <a href={l.url} rel="me noopener" className="link">
                        {l.label}
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      </div>
      <div className="container-page mt-12 grid gap-16 lg:grid-cols-[minmax(0,720px)_1fr]">
        {(author.body.trim() || author.expertise) && (
          <section aria-labelledby="about-author">
            <h2 id="about-author" className="text-[length:var(--text-h2)] leading-tight">
              About
            </h2>
            {author.expertise && <p className="mt-4 font-serif text-[1.125rem] leading-relaxed">{author.expertise}</p>}
            {author.body.trim() && (
              <div className="mt-5">
                <ArticleBody docId={author.id} slug={author.slug} markdown={author.body} fixture={author.fixture} />
              </div>
            )}
          </section>
        )}
      </div>
      <section aria-labelledby="author-resources" className="container-page mt-16">
        <h2 id="author-resources" className="border-t border-ink/80 pt-5 text-[length:var(--text-h2)] leading-tight">
          Published resources
        </h2>
        <div className="mt-8">
          {items.length > 0 ? (
            <ResourceGrid items={items} />
          ) : (
            <EmptyState title="No published resources yet">
              <p>Articles by {author.title} will be listed here once they are published.</p>
            </EmptyState>
          )}
        </div>
      </section>
    </>
  );
}
