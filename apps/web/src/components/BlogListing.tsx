import { POSTS_PER_PAGE, URLS } from '@promptlab/config/site';
import { paginate } from '@promptlab/content';
import { getSite } from '@/lib/site';
import { Breadcrumbs, EmptyState, PageIntro, ResourceGrid } from './editorial';
import { NewsletterSignup } from './NewsletterSignup';

export function blogPages() {
  return paginate(getSite().index.posts, POSTS_PER_PAGE);
}

export function BlogListing({ page }: { page: number }) {
  const pages = blogPages();
  const items = pages[page - 1] ?? [];
  const total = pages.length;
  return (
    <>
      <PageIntro
        eyebrow={page > 1 ? `Page ${page} of ${total}` : 'Articles'}
        title="Blog"
        breadcrumbs={<Breadcrumbs items={[{ name: 'Home', href: '/' }, { name: 'Blog' }]} />}
      >
        <p>
          Tutorials and prompt collections, newest first. Every article lists the model and date its prompts were
          tested.
        </p>
      </PageIntro>
      <div className="container-page mt-12">
        {items.length > 0 ? (
          <ResourceGrid items={items} headingLevel={2} />
        ) : (
          <EmptyState title="No articles published yet">
            <p>
              The first articles are being tested and edited. Follow the{' '}
              <a className="link" href={URLS.rss()}>
                RSS feed
              </a>{' '}
              to be notified.
            </p>
          </EmptyState>
        )}
        {total > 1 && (
          <nav aria-label="Pagination" className="mt-16 flex items-center justify-between border-t border-line pt-6">
            {page > 1 ? (
              <a className="btn btn-secondary" href={URLS.blog(page - 1)} rel="prev">
                ← Newer
              </a>
            ) : (
              <span />
            )}
            <p className="text-[0.875rem] text-muted">
              Page {page} of {total}
            </p>
            {page < total ? (
              <a className="btn btn-secondary" href={URLS.blog(page + 1)} rel="next">
                Older →
              </a>
            ) : (
              <span />
            )}
          </nav>
        )}
      </div>
      <div className="container-page mt-20">
        <NewsletterSignup source="blog" />
      </div>
    </>
  );
}
