import type { Metadata } from 'next';
import { URLS } from '@promptlab/config/site';
import { categoriesWithContent } from '@promptlab/content';
import { Breadcrumbs, PageIntro } from '@/components/editorial';
import { SearchClient } from '@/components/SearchClient';
import { pageMetadata } from '@/lib/meta';
import { getSite } from '@/lib/site';

export function generateMetadata(): Metadata {
  return pageMetadata({
    title: 'Search',
    description: 'Search every published prompt, skill and article.',
    path: URLS.search(),
    noindex: true,
  });
}

export default function SearchPage() {
  const cats = categoriesWithContent(getSite().index);
  return (
    <>
      <PageIntro title="Search" breadcrumbs={<Breadcrumbs items={[{ name: 'Home', href: '/' }, { name: 'Search' }]} />}>
        <p>Search runs in your browser from a static index — your search terms are not sent anywhere.</p>
      </PageIntro>
      <div className="container-page mt-10">
        <div className="max-w-[860px]">
        <SearchClient />
        <noscript>
          <div className="mt-8 rounded-[var(--radius-card)] border border-line bg-surface p-5">
            <p>Search needs JavaScript. You can browse instead:</p>
            <ul className="mt-3 list-disc pl-5">
              <li>
                <a className="link" href={URLS.blog()}>
                  All articles
                </a>
              </li>
              <li>
                <a className="link" href={URLS.skills()}>
                  All skills
                </a>
              </li>
              {cats.map(({ category }) => (
                <li key={category.slug}>
                  <a className="link" href={URLS.category(category.slug)}>
                    {category.title}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </noscript>
        </div>
      </div>
    </>
  );
}
