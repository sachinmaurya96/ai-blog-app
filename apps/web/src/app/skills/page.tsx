import type { Metadata } from 'next';
import { URLS } from '@promptlab/config/site';
import { Breadcrumbs, EmptyState, PageIntro, ResourceGrid } from '@/components/editorial';
import { NewsletterSignup } from '@/components/NewsletterSignup';
import { pageMetadata } from '@/lib/meta';
import { getSite } from '@/lib/site';

export function generateMetadata(): Metadata {
  return pageMetadata({
    title: 'Downloadable Claude skills',
    description:
      'Downloadable Claude skills (SKILL.md folders) for creative work, with install steps, version history, file size and checksum.',
    path: URLS.skills(),
  });
}

export default function SkillsPage() {
  const { index } = getSite();
  return (
    <>
      <PageIntro
        eyebrow="Downloads"
        title="Skills"
        breadcrumbs={<Breadcrumbs items={[{ name: 'Home', href: '/' }, { name: 'Skills' }]} />}
      >
        <p>
          Each skill is a folder with a SKILL.md file you can add to Claude. Pages list the version, the tools it was
          tested with, the exact file size and a SHA-256 checksum.
        </p>
      </PageIntro>
      <div className="container-page mt-12">
        {index.skills.length > 0 ? (
          <ResourceGrid items={index.skills} headingLevel={2} />
        ) : (
          <EmptyState title="No skills published yet">
            <p>Skills are published only after they have been installed and tested end to end.</p>
          </EmptyState>
        )}
      </div>
      <div className="container-page mt-20">
        <NewsletterSignup source="skills" />
      </div>
    </>
  );
}
