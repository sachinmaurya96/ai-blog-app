import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { URLS } from '@promptlab/config/site';
import { BlogListing, blogPages } from '@/components/BlogListing';
import { pageMetadata } from '@/lib/meta';
import { EMPTY_PARAM, paramsOrSentinel } from '@/lib/routes';

export const dynamicParams = false;

export function generateStaticParams() {
  const pages = blogPages().length;
  return paramsOrSentinel(
    'page',
    Array.from({ length: Math.max(0, pages - 1) }, (_, i) => String(i + 2)),
  );
}

type Props = { params: Promise<{ page: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { page } = await params;
  if (page === EMPTY_PARAM) return {};
  return pageMetadata({
    title: `Blog — page ${page}`,
    description: `Older AI prompt tutorials and collections, page ${page}.`,
    path: URLS.blog(Number(page)),
  });
}

export default async function BlogPaginatedPage({ params }: Props) {
  const { page } = await params;
  const n = Number(page);
  if (page === EMPTY_PARAM || !Number.isInteger(n) || n < 2 || n > blogPages().length) notFound();
  return <BlogListing page={n} />;
}
