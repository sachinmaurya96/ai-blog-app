import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { findSkill } from '@promptlab/content';
import { ArticleView } from '@/components/ArticleView';
import { articleMetadata } from '@/lib/meta';
import { EMPTY_PARAM, paramsOrSentinel } from '@/lib/routes';
import { getSite } from '@/lib/site';

export const dynamicParams = false;

export function generateStaticParams() {
  return paramsOrSentinel(
    'slug',
    getSite().index.skills.map((s) => s.slug),
  );
}

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const skill = slug === EMPTY_PARAM ? undefined : findSkill(getSite().index, slug);
  return skill ? articleMetadata(skill) : {};
}

export default async function SkillPage({ params }: Props) {
  const { slug } = await params;
  const skill = slug === EMPTY_PARAM ? undefined : findSkill(getSite().index, slug);
  if (!skill) notFound();
  return <ArticleView doc={skill} />;
}
