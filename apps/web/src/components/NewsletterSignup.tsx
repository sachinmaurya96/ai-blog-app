import { URLS } from '@promptlab/config/site';
import { getSite } from '@/lib/site';
import { NewsletterForm, type NewsletterClientConfig } from './NewsletterForm';

export function newsletterClientConfig(source: string): NewsletterClientConfig {
  const { env } = getSite();
  return {
    mode: env.newsletter.mode,
    apiUrl: env.newsletter.apiUrl,
    formUrl: env.newsletter.formUrl,
    turnstileSiteKey: env.newsletter.turnstileSiteKey,
    privacyHref: URLS.page('privacy-policy'),
    source,
  };
}

/** Quiet newsletter block placed near the footer — never a modal. */
export function NewsletterSignup({ source, headingLevel = 2 }: { source: string; headingLevel?: 2 | 3 }) {
  const H = `h${headingLevel}` as const;
  return (
    <section aria-labelledby={`newsletter-${source}`} className="no-print">
      <div className="grid gap-8 rounded-[var(--radius-card)] border border-line bg-surface p-6 md:grid-cols-[1fr_1.15fr] md:items-center md:p-10">
        <div>
          <p className="eyebrow">Newsletter</p>
          <H id={`newsletter-${source}`} className="mt-2 text-[length:var(--text-h3)] leading-tight">
            One considered email a week, only when there is something worth sending.
          </H>
          <p className="mt-3 text-[0.9375rem] leading-relaxed text-muted">
            New tested prompts and skills, with the notes that did not fit in the article. You confirm by email
            before anything is sent, and every issue has a one-click unsubscribe.
          </p>
        </div>
        <NewsletterForm config={newsletterClientConfig(source)} />
      </div>
    </section>
  );
}
