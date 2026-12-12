import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { findPost } from '@promptlab/content';
import { ArticleView } from '@/components/ArticleView';
import { articleMetadata } from '@/lib/meta';
import { EMPTY_PARAM, paramsOrSentinel } from '@/lib/routes';
import { getSite } from '@/lib/site';

export const dynamicParams = false;

export function generateStaticParams() {
  return paramsOrSentinel(
    'slug',
    getSite().index.posts.map((p) => p.slug),
  );
}

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const post = slug === EMPTY_PARAM ? undefined : findPost(getSite().index, slug);
  return post ? articleMetadata(post) : {};
}

export default async function PostPage({ params }: Props) {
  const { slug } = await params;
  const post = slug === EMPTY_PARAM ? undefined : findPost(getSite().index, slug);
  if (!post) notFound();
  return <ArticleView doc={post} />;
}
