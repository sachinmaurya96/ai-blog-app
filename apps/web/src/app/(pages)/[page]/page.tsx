import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PAGE_SLUGS, URLS } from '@promptlab/config/site';
import { findPage } from '@promptlab/content';
import { AnalyticsChoice } from '@/components/Analytics';
import { ArticleBody } from '@/components/ArticleBody';
import { Breadcrumbs, PageIntro } from '@/components/editorial';
import { formatDate, isoDate } from '@/lib/format';
import { pageMetadata } from '@/lib/meta';
import { EMPTY_PARAM, paramsOrSentinel } from '@/lib/routes';
import { getSite } from '@/lib/site';

export const dynamicParams = false;

export function generateStaticParams() {
  const live = new Set(getSite().index.pages.map((p) => p.slug));
  return paramsOrSentinel(
    'page',
    PAGE_SLUGS.filter((s) => live.has(s)),
  );
}

type Props = { params: Promise<{ page: string }> };

function load(slug: string) {
  return slug === EMPTY_PARAM ? undefined : findPage(getSite().index, slug);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const page = load((await params).page);
  if (!page) return {};
  return pageMetadata({ title: page.title, description: page.description, path: URLS.page(page.slug), noindex: page.fixture });
}

/** Facts derived from this build's configuration, so the policy cannot drift from reality. */
function ActiveServices() {
  const { env } = getSite();
  const rows: [string, string][] = [
    ['Hosting', 'Static files served by Cloudflare Pages. Cloudflare processes request data such as IP addresses to deliver and protect the site.'],
    [
      'Newsletter',
      env.newsletter.mode === 'worker'
        ? 'Enabled. Email addresses are stored by our email provider (Resend) after you confirm. A Cloudflare Worker handles sign-up and Cloudflare Turnstile checks for spam.'
        : env.newsletter.mode === 'provider-form'
          ? 'Enabled through a form hosted by our email provider, which stores your address after you confirm.'
          : 'Not active. No email addresses are collected.',
    ],
    [
      'Analytics',
      env.analytics.gaId
        ? `Google Analytics 4, loaded only after you consent${env.analytics.consentMode === 'cmp' ? ' through the consent dialog' : ''}. Events cover page views, prompt copies, skill downloads and confirmed sign-ups; no email addresses or prompt text are sent.`
        : 'Not active. No analytics scripts or cookies are used.',
    ],
    [
      'Advertising',
      env.ads.mode === 'live' && env.ads.approved
        ? 'Google AdSense ads are shown on some long articles, subject to your consent choices.'
        : 'Not active. No advertising scripts are loaded.',
    ],
    ['Search', 'Runs entirely in your browser from a static index. Search terms are not sent to us.'],
    ['Cookies', env.analytics.gaId || (env.ads.mode === 'live' && env.ads.approved) ? 'Only those set by the services above, after consent.' : 'None.'],
  ];
  return (
    <section aria-labelledby="active-services" className="mt-14 rounded-[var(--radius-card)] border border-line bg-surface p-5 md:p-7">
      <h2 id="active-services" className="font-serif text-[1.5rem] leading-tight">
        What this site currently uses
      </h2>
      <p className="mt-2 text-[0.875rem] text-muted">Generated from the site’s live configuration when it was last built.</p>
      <dl className="mt-5 divide-y divide-line font-sans text-[0.9375rem]">
        {rows.map(([k, v]) => (
          <div key={k} className="grid gap-1 py-3 md:grid-cols-[10rem_1fr] md:gap-6">
            <dt className="font-semibold">{k}</dt>
            <dd className="leading-relaxed text-muted">{v}</dd>
          </div>
        ))}
      </dl>
      {env.analytics.gaId && env.analytics.consentMode === 'basic' && (
        <div className="mt-5 border-t border-line pt-5">
          <AnalyticsChoice />
        </div>
      )}
    </section>
  );
}

export default async function StaticPage({ params }: Props) {
  const page = load((await params).page);
  if (!page) notFound();
  return (
    <>
      <PageIntro
        title={page.title}
        breadcrumbs={<Breadcrumbs items={[{ name: 'Home', href: '/' }, { name: page.title }]} />}
      >
        <p>{page.description}</p>
        {page.updatedAt && (
          <p className="mt-3 text-[0.875rem]">
            Last updated <time dateTime={isoDate(page.updatedAt)}>{formatDate(page.updatedAt)}</time>
          </p>
        )}
      </PageIntro>
      <div className="container-page mt-12">
        <div className="max-w-[720px]">
          <ArticleBody docId={page.id} slug={page.slug} markdown={page.body} fixture={page.fixture} />
          {page.slug === 'privacy-policy' && <ActiveServices />}
        </div>
      </div>
    </>
  );
}
