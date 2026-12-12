import { URLS } from '@promptlab/config/site';
import { absoluteUrl as abs } from '@promptlab/config';
import {
  findAuthor,
  findCategory,
  lastModified,
  relatedResources,
  renderMarkdownCached,
  type Post,
  type Skill,
} from '@promptlab/content';
import { formatBytes, formatDate, isoDate } from '@/lib/format';
import { articleLd, articlePath, breadcrumbLd, graph, organizationLd } from '@/lib/meta';
import { getSite } from '@/lib/site';
import { ArticleBody } from './ArticleBody';
import { DownloadPanel } from './DownloadPanel';
import { Breadcrumbs, FixtureBadge, JsonLd, ResourceGrid, SectionHeading } from './editorial';
import { AdSlot } from './AdSlot';
import { NewsletterSignup } from './NewsletterSignup';
import { Picture } from './Picture';
import { ShareLinks } from './ShareLinks';
import { MobileToc, RailToc } from './Toc';

export function ArticleView({ doc }: { doc: Post | Skill }) {
  const { index, env, media, downloads } = getSite();
  const category = findCategory(index, doc.category);
  const author = findAuthor(index, doc.authorSlug);
  const related = relatedResources(index, doc);
  const { toc, analysis } = renderMarkdownCached(doc.id, doc.body);
  const isSkill = doc.collection === 'skills';
  const path = articlePath(doc);
  const url = abs(env.siteUrl, path);
  const modified = lastModified(doc);
  const showUpdated = doc.updatedAt && isoDate(doc.updatedAt) !== isoDate(doc.publishedAt);
  const coverOg = doc.cover ? media.entries[doc.cover.src]?.og.url : undefined;

  const sectionLabel = isSkill ? 'Skills' : 'Blog';
  const sectionHref = isSkill ? URLS.skills() : URLS.blog();
  const crumbs = [
    { name: 'Home', path: '/' },
    { name: sectionLabel, path: sectionHref },
    ...(category ? [{ name: category.title, path: URLS.category(category.slug) }] : []),
    { name: doc.title, path },
  ];

  const skillToc = isSkill
    ? [{ id: 'download-heading', text: 'Download', depth: 2 as const }, ...toc, { id: 'installation', text: 'Installation', depth: 2 as const }, ...(doc.changelog ? [{ id: 'changelog', text: 'Changelog', depth: 2 as const }] : [])]
    : toc;

  const download = isSkill ? downloads.entries[doc.downloadPath] : undefined;

  return (
    <>
      <JsonLd data={graph(organizationLd(), articleLd(doc, author), breadcrumbLd(crumbs))} />
      <article
        data-pagefind-filter={`category:${category?.title ?? doc.category}`}
        data-pagefind-meta={`type:${isSkill ? 'Skill' : 'Article'}`}
      >
        <header className="container-page pt-8 md:pt-12">
          <Breadcrumbs
            items={crumbs.map((c, i) => (i === crumbs.length - 1 ? { name: c.name } : { name: c.name, href: c.path }))}
          />
          <div className="mt-10 max-w-[52rem]">
            <div className="flex flex-wrap items-center gap-3">
              {category && (
                <a href={URLS.category(category.slug)} className="eyebrow no-underline hover:underline">
                  {isSkill ? `Skill · ${category.title}` : category.title}
                </a>
              )}
              {doc.fixture && <FixtureBadge />}
            </div>
            <h1
              className="mt-4 text-[length:var(--text-display)] leading-[1.08]"
              data-pagefind-meta="title"
            >
              {doc.title}
            </h1>
            <p className="mt-5 max-w-[60ch] font-serif text-[1.1875rem] leading-[1.6] text-[#3c4043] md:text-[1.3125rem]">
              {doc.description}
            </p>
            <ul className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-1 border-t border-line pt-4 text-[0.875rem] text-muted">
              {author && (
                <li>
                  By{' '}
                  <a href={URLS.author(author.slug)} className="font-semibold text-ink no-underline hover:text-accent hover:underline">
                    {author.title}
                  </a>
                </li>
              )}
              <li>
                Published <time dateTime={isoDate(doc.publishedAt)}>{formatDate(doc.publishedAt)}</time>
              </li>
              {showUpdated && (
                <li>
                  Updated <time dateTime={isoDate(modified)}>{formatDate(modified)}</time>
                </li>
              )}
              <li>{analysis.readingMinutes} min read</li>
            </ul>
            {doc.testedModel && (
              <p className="mt-2 text-[0.875rem] text-muted">
                Prompts tested with <span className="text-ink">{doc.testedModel}</span>
                {doc.testedAt ? ` on ${formatDate(doc.testedAt)}` : ''}. Results vary between runs and model versions.
              </p>
            )}
          </div>
        </header>

        {doc.cover && (
          <figure className="container-page mt-10 md:mt-12">
            <Picture
              src={doc.cover.src}
              alt={doc.cover.alt}
              priority
              sizes="(min-width: 1240px) 1176px, (min-width: 768px) calc(100vw - 48px), calc(100vw - 32px)"
              imgClassName="aspect-[3/2] w-full rounded-[var(--radius-card)] bg-wash object-cover lg:aspect-[2/1]"
            />
            {doc.cover.caption && (
              <figcaption className="mt-3 max-w-[72ch] text-[0.875rem] leading-relaxed text-muted">
                {doc.cover.caption}
              </figcaption>
            )}
          </figure>
        )}

        <div className="container-page mt-10 grid gap-12 md:mt-14 lg:grid-cols-[minmax(0,1fr)_240px] lg:gap-16">
          <div className="min-w-0 max-w-[720px]">
            <MobileToc toc={skillToc} />
            {isSkill && (
              <div className="mb-10">
                <DownloadPanel
                  slug={doc.slug}
                  version={doc.version}
                  license={doc.license}
                  compatibleTools={doc.compatibleTools}
                  lastTested={doc.lastTestedAt ? formatDate(doc.lastTestedAt) : undefined}
                  download={
                    download
                      ? {
                          url: download.url,
                          filename: download.filename,
                          bytesLabel: formatBytes(download.bytes),
                          sha256: download.sha256,
                          type: download.type,
                          files: download.files,
                        }
                      : undefined
                  }
                />
              </div>
            )}

            <ArticleBody docId={doc.id} slug={doc.slug} markdown={doc.body} fixture={doc.fixture} />

            {isSkill && (
              <section aria-labelledby="installation" className="mt-14">
                <h2 id="installation" className="text-[length:var(--text-h2)] leading-tight">
                  Installation
                </h2>
                <div className="mt-5">
                  <ArticleBody
                    docId={`${doc.id}:install`}
                    slug={doc.slug}
                    markdown={doc.installGuide}
                    fixture={doc.fixture}
                  />
                </div>
              </section>
            )}
            {isSkill && doc.changelog && (
              <section aria-labelledby="changelog" className="mt-14">
                <h2 id="changelog" className="text-[length:var(--text-h2)] leading-tight">
                  Changelog
                </h2>
                <div className="mt-5">
                  <ArticleBody docId={`${doc.id}:changelog`} slug={doc.slug} markdown={doc.changelog} fixture={doc.fixture} />
                </div>
              </section>
            )}

            <div className="mt-14 border-t border-line pt-6">
              <ShareLinks url={url} title={doc.title} slug={doc.slug} image={coverOg ? abs(env.siteUrl, coverOg) : undefined} />
            </div>

            {author && (
              <aside aria-label="About the author" className="mt-10 flex gap-5 rounded-[var(--radius-card)] bg-wash p-5 md:p-6">
                {author.avatar && (
                  <Picture
                    src={author.avatar.src}
                    alt={author.avatar.alt}
                    sizes="64px"
                    imgClassName="size-16 shrink-0 rounded-full object-cover"
                  />
                )}
                <div>
                  <p className="text-[0.8125rem] text-muted">Written by</p>
                  <p className="mt-0.5 font-serif text-[1.25rem]">
                    <a href={URLS.author(author.slug)} className="text-ink no-underline hover:text-accent hover:underline">
                      {author.title}
                    </a>
                  </p>
                  {author.role && <p className="text-[0.875rem] text-muted">{author.role}</p>}
                  <p className="mt-2 text-[0.9375rem] leading-relaxed">{author.description}</p>
                </div>
              </aside>
            )}

            {/* Long articles only, after the author box: never beside copy, download or share controls. */}
            {!isSkill && analysis.wordCount > 900 && <AdSlot placement="article-end" />}
          </div>

          <aside aria-label="Article tools" className="hidden lg:block">
            <RailToc toc={skillToc} />
          </aside>
        </div>
      </article>

      {related.length > 0 && (
        <section aria-labelledby="related" className="container-page mt-20">
          <SectionHeading id="related" title="Related resources" />
          <div className="mt-8">
            <ResourceGrid items={related} />
          </div>
        </section>
      )}

      <div className="container-page mt-20">
        <NewsletterSignup source={isSkill ? 'skill' : 'article'} />
      </div>
    </>
  );
}
