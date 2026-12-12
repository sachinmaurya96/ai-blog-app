import type { Metadata } from 'next';
import { URLS } from '@promptlab/config/site';
import { Breadcrumbs, PageIntro } from '@/components/editorial';
import { TokenAction } from '@/components/TokenAction';
import { pageMetadata } from '@/lib/meta';
import { getSite } from '@/lib/site';

export function generateMetadata(): Metadata {
  return pageMetadata({
    title: 'Confirm your subscription',
    description: 'Confirm your newsletter subscription.',
    path: URLS.newsletterConfirm(),
    noindex: true,
  });
}

export default function NewsletterConfirmPage() {
  const { env } = getSite();
  return (
    <>
      <PageIntro
        title="Confirm your subscription"
        breadcrumbs={
          <Breadcrumbs items={[{ name: 'Home', href: '/' }, { name: 'Newsletter', href: URLS.newsletter() }, { name: 'Confirm your subscription' }]} />
        }
      />
      <div className="container-page mt-10">
        <div className="max-w-xl">
          <TokenAction action="confirm" apiUrl={env.newsletter.apiUrl} enabled={env.newsletter.mode === 'worker'} />
        </div>
      </div>
    </>
  );
}
