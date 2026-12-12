import type { Metadata } from 'next';
import { URLS } from '@promptlab/config/site';
import { Breadcrumbs, PageIntro } from '@/components/editorial';
import { TokenAction } from '@/components/TokenAction';
import { pageMetadata } from '@/lib/meta';
import { getSite } from '@/lib/site';

export function generateMetadata(): Metadata {
  return pageMetadata({
    title: 'Unsubscribe',
    description: 'Stop receiving the newsletter.',
    path: URLS.newsletterUnsubscribe(),
    noindex: true,
  });
}

export default function NewsletterUnsubscribePage() {
  const { env } = getSite();
  return (
    <>
      <PageIntro
        title="Unsubscribe"
        breadcrumbs={
          <Breadcrumbs items={[{ name: 'Home', href: '/' }, { name: 'Newsletter', href: URLS.newsletter() }, { name: 'Unsubscribe' }]} />
        }
      />
      <div className="container-page mt-10">
        <div className="max-w-xl">
          <TokenAction action="unsubscribe" apiUrl={env.newsletter.apiUrl} enabled={env.newsletter.mode === 'worker'} />
        </div>
      </div>
    </>
  );
}
