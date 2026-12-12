import type { Metadata } from 'next';
import { URLS } from '@promptlab/config/site';
import { BlogListing } from '@/components/BlogListing';
import { pageMetadata } from '@/lib/meta';

export function generateMetadata(): Metadata {
  return pageMetadata({
    title: 'Blog: AI prompt tutorials and collections',
    description:
      'Tutorials and copy-ready AI prompt collections for photography, product images, graphic design and 3D, each with the model and date it was tested.',
    path: URLS.blog(),
  });
}

export default function BlogPage() {
  return <BlogListing page={1} />;
}
