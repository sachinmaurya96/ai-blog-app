'use client';

import { track } from '@/lib/analytics';
import { CopyButton } from './CopyButton';

interface ShareLinksProps {
  url: string;
  title: string;
  slug: string;
  image?: string;
}

/** Plain share links (work without JS) plus a copy-link button. */
export function ShareLinks({ url, title, slug, image }: ShareLinksProps) {
  const links = [
    {
      channel: 'pinterest',
      label: 'Pinterest',
      href: `https://www.pinterest.com/pin/create/button/?url=${encodeURIComponent(url)}&description=${encodeURIComponent(title)}${image ? `&media=${encodeURIComponent(image)}` : ''}`,
    },
    {
      channel: 'linkedin',
      label: 'LinkedIn',
      href: `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`,
    },
    {
      channel: 'x',
      label: 'X',
      href: `https://x.com/intent/post?url=${encodeURIComponent(url)}&text=${encodeURIComponent(title)}`,
    },
  ];
  return (
    <div className="flex flex-wrap items-center gap-x-1 gap-y-2 font-sans">
      <span className="mr-2 text-[0.875rem] text-muted">Share</span>
      {links.map((l) => (
        <a
          key={l.channel}
          href={l.href}
          rel="noopener noreferrer nofollow"
          onClick={() => track('share_click', { channel: l.channel, post_slug: slug })}
          className="inline-flex min-h-11 items-center rounded-full px-3 text-[0.875rem] text-ink no-underline hover:bg-wash"
        >
          {l.label}
        </a>
      ))}
      <span id={`share-url-${slug}`} className="sr-only">
        {url}
      </span>
      <CopyButton
        text={url}
        targetId={`share-url-${slug}`}
        label="Copy link"
        event={{ name: 'share_click', params: { channel: 'copy_link', post_slug: slug } }}
        className="inline-flex min-h-11 items-center gap-2 rounded-full px-3 text-[0.875rem] text-ink hover:bg-wash"
      />
    </div>
  );
}
