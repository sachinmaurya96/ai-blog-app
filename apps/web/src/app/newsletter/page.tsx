import type { Metadata } from 'next';
import { URLS } from '@promptlab/config/site';
import { Breadcrumbs, PageIntro } from '@/components/editorial';
import { NewsletterForm } from '@/components/NewsletterForm';
import { newsletterClientConfig } from '@/components/NewsletterSignup';
import { pageMetadata } from '@/lib/meta';

export function generateMetadata(): Metadata {
  return pageMetadata({
    title: 'Newsletter',
    description:
      'A weekly email with newly tested AI prompts and Claude skills. Double opt-in, one-click unsubscribe, sent only when there is something useful.',
    path: URLS.newsletter(),
  });
}

export default function NewsletterPage() {
  return (
    <>
      <PageIntro
        eyebrow="Newsletter"
        title="New prompts and skills, once a week"
        breadcrumbs={<Breadcrumbs items={[{ name: 'Home', href: '/' }, { name: 'Newsletter' }]} />}
      >
        <p>
          A short digest of what was published and tested that week, plus notes that did not fit in the articles.
        </p>
      </PageIntro>
      <div className="container-page mt-12 grid gap-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <section aria-labelledby="subscribe" className="max-w-xl">
          <h2 id="subscribe" className="text-[length:var(--text-h3)] leading-tight">
            Subscribe
          </h2>
          <div className="mt-5">
            <NewsletterForm config={newsletterClientConfig('newsletter-page')} />
          </div>
        </section>
        <section aria-labelledby="how" className="max-w-xl">
          <h2 id="how" className="text-[length:var(--text-h3)] leading-tight">
            How it works
          </h2>
          <ol className="mt-5 list-decimal space-y-3 pl-5 text-[0.9375rem] leading-relaxed text-muted">
            <li>You enter your address and tick the consent box.</li>
            <li>We email a confirmation link. Nothing else is sent until you press the button on that page.</li>
            <li>After confirming you may receive one welcome email, then the weekly digest.</li>
            <li>Every email has a one-click unsubscribe link. Unsubscribing is immediate.</li>
          </ol>
          <p className="mt-6 text-[0.9375rem] leading-relaxed text-muted">
            Your address is stored by our email provider, never in our code repository or analytics. Details are in
            the{' '}
            <a className="link" href={URLS.page('privacy-policy')}>
              privacy policy
            </a>
            .
          </p>
        </section>
      </div>
    </>
  );
}
