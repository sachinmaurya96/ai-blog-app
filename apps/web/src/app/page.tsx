import type { Metadata } from 'next';
import { URLS } from '@promptlab/config/site';
import { allResources, categoriesWithContent, featuredResource } from '@promptlab/content';
import {
  categoryLabel,
  EmptyState,
  FixtureBadge,
  JsonLd,
  resourceHref,
  ResourceGrid,
  ResourceMeta,
  SectionHeading,
} from '@/components/editorial';
import { ArrowRightIcon, DownloadIcon, SearchIcon } from '@/components/icons';
import { NewsletterSignup } from '@/components/NewsletterSignup';
import { Picture } from '@/components/Picture';
import { formatBytes, plural } from '@/lib/format';
import { graph, organizationLd, pageMetadata } from '@/lib/meta';
import { getSite } from '@/lib/site';

export function generateMetadata(): Metadata {
  const { env } = getSite();
  return pageMetadata({
    title: `${env.siteName} — AI prompts and skills for photographers and designers`,
    absoluteTitle: true,
    description:
      'Tested AI prompts for photography, product images, graphic design and 3D, plus downloadable Claude skills — each documented with the model, date and limitations.',
    path: '/',
  });
}

export default function HomePage() {
  const { env, index, downloads } = getSite();
  const resources = allResources(index);
  const cats = categoriesWithContent(index);
  const featured = featuredResource(index);
  const latest = resources.filter((r) => r.collection === 'posts' && r.id !== featured?.id).slice(0, 6);
  const skills = index.skills.slice(0, 4);

  const website = {
    '@type': 'WebSite',
    '@id': `${env.siteUrl}/#website`,
    url: `${env.siteUrl}/`,
    name: env.siteName,
    publisher: { '@id': `${env.siteUrl}/#organization` },
    inLanguage: 'en',
  };

  return (
    <>
      <JsonLd data={graph(organizationLd(), website)} />

      {/* Hero: promise + search, with a typographic index of the library. */}
      <section aria-labelledby="hero-title" className="border-b border-line">
        <div className="container-page grid gap-12 pt-12 pb-14 md:pt-16 md:pb-20 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] lg:gap-20">
          <div>
            <p className="eyebrow">AI prompts &amp; skills for visual work</p>
            <h1 id="hero-title" className="mt-4 max-w-[17ch] text-[length:var(--text-display)] leading-[1.06]">
              Prompts and skills, documented like a field notebook.
            </h1>
            <p className="mt-6 max-w-[54ch] text-[1.0625rem] leading-relaxed text-muted md:text-[1.125rem]">
              Copy-ready prompts for portraits, product shots, posters and 3D scenes, and downloadable Claude
              skills. Each one notes the model it was tested with, the date, and where it falls short.
            </p>
            <form role="search" action={URLS.search()} method="get" className="mt-8 flex max-w-xl flex-col gap-3 sm:flex-row">
              <label htmlFor="hero-search" className="sr-only">
                Search prompts and skills
              </label>
              <div className="relative flex-1">
                <SearchIcon size={18} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted" />
                <input
                  id="hero-search"
                  name="q"
                  type="search"
                  placeholder="Try “window light portrait”"
                  className="field pl-10"
                  autoComplete="off"
                />
              </div>
              <button type="submit" className="btn btn-primary">
                Search
              </button>
            </form>
          </div>

          <nav aria-labelledby="index-title" className="self-end">
            <p id="index-title" className="eyebrow !text-muted">
              The library
            </p>
            {cats.length > 0 ? (
              <ol className="mt-4 border-t border-ink/80">
                {cats.map(({ category, count }, i) => (
                  <li key={category.slug} className="border-b border-line">
                    <a
                      href={URLS.category(category.slug)}
                      className="group grid min-h-14 grid-cols-[2.25rem_1fr_auto] items-baseline gap-3 py-3.5 text-ink no-underline"
                    >
                      <span className="font-mono text-[0.8125rem] text-muted">{String(i + 1).padStart(2, '0')}</span>
                      <span className="font-serif text-[1.25rem] leading-snug group-hover:text-accent group-hover:underline">
                        {category.title}
                      </span>
                      <span className="text-[0.8125rem] text-muted">{plural(count, 'resource')}</span>
                    </a>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="mt-4 border-t border-ink/80 pt-4 text-[0.9375rem] leading-relaxed text-muted">
                Categories appear here as soon as their first tested resource is published.
              </p>
            )}
          </nav>
        </div>
      </section>

      {resources.length === 0 ? (
        <div className="container-page mt-16">
          <EmptyState title="The first resources are in editorial review">
            <p>
              Articles are published only after every prompt in them has been tested and the results checked. Read
              how that works in the{' '}
              <a className="link" href={URLS.page('editorial-policy')}>
                editorial policy
              </a>
              , or follow the{' '}
              <a className="link" href={URLS.rss()}>
                RSS feed
              </a>{' '}
              to hear when they go live.
            </p>
          </EmptyState>
        </div>
      ) : (
        <>
          {featured && featured.cover && (
            <section aria-labelledby="featured-title" className="container-page mt-14 md:mt-20">
              <article className="group relative grid gap-8 md:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] md:items-center lg:gap-14">
                <div className="overflow-hidden rounded-[var(--radius-card)] bg-wash">
                  <Picture
                    src={featured.cover.src}
                    alt={featured.cover.alt}
                    priority
                    sizes="(min-width: 1024px) 660px, (min-width: 768px) 55vw, 92vw"
                    imgClassName="aspect-[4/3] w-full object-cover transition-transform duration-200 group-hover:scale-[1.01]"
                  />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <p className="eyebrow">Featured · {categoryLabel(featured.category)}</p>
                    {featured.fixture && <FixtureBadge />}
                  </div>
                  <h2 id="featured-title" className="mt-3 text-[length:var(--text-h2)] leading-[1.15]">
                    <a href={resourceHref(featured)} className="text-ink no-underline after:absolute after:inset-0 hover:text-accent">
                      {featured.title}
                    </a>
                  </h2>
                  <p className="mt-4 text-[1.0625rem] leading-relaxed text-muted">{featured.description}</p>
                  <div className="mt-5">
                    <ResourceMeta r={featured} />
                  </div>
                  <span className="link mt-6 inline-flex items-center gap-1.5 text-[0.9375rem] font-medium">
                    Read the {featured.collection === 'skills' ? 'skill' : 'article'}
                    <ArrowRightIcon size={16} />
                  </span>
                </div>
              </article>
            </section>
          )}

          {latest.length > 0 && (
            <section aria-labelledby="latest" className="container-page mt-20 md:mt-24">
              <SectionHeading id="latest" title="Latest articles" href={URLS.blog()} linkLabel="All articles" />
              <div className="mt-10">
                <ResourceGrid items={latest} />
              </div>
            </section>
          )}

          {skills.length > 0 && (
            <section aria-labelledby="skills" className="container-page mt-20 md:mt-24">
              <SectionHeading
                id="skills"
                title="Downloadable skills"
                href={URLS.skills()}
                linkLabel="All skills"
                description="Folders with a SKILL.md you can install in Claude. File sizes and checksums are computed from the actual download."
              />
              <ul className="mt-8 divide-y divide-line border-y border-line">
                {skills.map((s) => {
                  const d = downloads.entries[s.downloadPath];
                  return (
                    <li key={s.id} className="grid gap-4 py-6 md:grid-cols-[minmax(0,1fr)_auto] md:items-center md:gap-10">
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="eyebrow">v{s.version}</p>
                          {s.fixture && <FixtureBadge />}
                        </div>
                        <h3 className="mt-1.5 font-serif text-[1.375rem] leading-snug">
                          <a href={URLS.skill(s.slug)} className="text-ink no-underline hover:text-accent hover:underline">
                            {s.title}
                          </a>
                        </h3>
                        <p className="mt-1.5 max-w-[70ch] text-[0.9375rem] text-muted">{s.description}</p>
                        {s.compatibleTools.length > 0 && (
                          <p className="mt-2 text-[0.8125rem] text-muted">Works with {s.compatibleTools.join(', ')}</p>
                        )}
                      </div>
                      <a href={URLS.skill(s.slug)} className="btn btn-secondary justify-self-start">
                        <DownloadIcon size={17} />
                        {d ? `${d.type.toUpperCase()} · ${formatBytes(d.bytes)}` : 'Details'}
                      </a>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
        </>
      )}

      <div className="container-page mt-20 md:mt-24">
        <NewsletterSignup source="home" />
      </div>
    </>
  );
}
