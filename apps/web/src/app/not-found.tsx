import type { Metadata } from 'next';
import { URLS } from '@promptlab/config/site';

export const metadata: Metadata = {
  title: 'Page not found',
  robots: { index: false, follow: true },
};

export default function NotFound() {
  return (
    <div className="container-page py-20 md:py-28">
      <p className="eyebrow">Error 404</p>
      <h1 className="mt-4 max-w-[18ch] text-[length:var(--text-display)] leading-[1.08]">This page is not in the library.</h1>
      <p className="mt-5 max-w-[56ch] text-[1.0625rem] leading-relaxed text-muted">
        The link may be mistyped, or the resource may have moved. Try searching, or start from one of these:
      </p>
      <ul className="mt-8 flex flex-wrap gap-3">
        <li>
          <a className="btn btn-primary" href={URLS.search()}>
            Search the library
          </a>
        </li>
        <li>
          <a className="btn btn-secondary" href="/">
            Homepage
          </a>
        </li>
        <li>
          <a className="btn btn-secondary" href={URLS.blog()}>
            Latest articles
          </a>
        </li>
      </ul>
    </div>
  );
}
