import { URLS } from '@promptlab/config/site';
import { RssIcon } from './icons';

interface FooterProps {
  siteName: string;
  social: { label: string; url: string }[];
  pages: { slug: string; title: string }[];
}

export function SiteFooter({ siteName, social, pages }: FooterProps) {
  const has = (slug: string) => pages.find((p) => p.slug === slug);
  const pageLink = (slug: string) => {
    const p = has(slug);
    return p ? { href: URLS.page(slug), label: p.title } : undefined;
  };
  const columns = [
    {
      title: 'Library',
      links: [
        { href: URLS.promptsHub(), label: 'Prompts' },
        { href: URLS.skills(), label: 'Skills' },
        { href: URLS.blog(), label: 'Blog' },
        { href: URLS.search(), label: 'Search' },
      ],
    },
    {
      title: 'About',
      links: [
        pageLink('about'),
        pageLink('editorial-policy'),
        pageLink('contact'),
        { href: URLS.newsletter(), label: 'Newsletter' },
      ].filter((l): l is { href: string; label: string } => Boolean(l)),
    },
    {
      title: 'Legal',
      links: [pageLink('privacy-policy'), pageLink('terms'), pageLink('disclaimer')].filter(
        (l): l is { href: string; label: string } => Boolean(l),
      ),
    },
  ].filter((c) => c.links.length > 0);

  return (
    <footer role="contentinfo" className="mt-24 border-t border-line bg-wash">
      <div className="container-page grid gap-10 py-14 md:grid-cols-[1.4fr_repeat(3,1fr)]">
        <div className="max-w-sm">
          <p className="font-serif text-2xl tracking-[-0.02em]">{siteName}</p>
          <p className="mt-3 text-[0.9375rem] leading-relaxed text-muted">
            Prompts and skills for photographers and designers, documented with the model, date and limits of
            each test.
          </p>
          <a href={URLS.rss()} className="link mt-4 inline-flex min-h-11 items-center gap-2 text-[0.9375rem]">
            <RssIcon size={16} />
            RSS feed
          </a>
        </div>
        {columns.map((col) => (
          <nav key={col.title} aria-label={col.title}>
            <h2 className="eyebrow !text-muted">{col.title}</h2>
            <ul className="mt-3 space-y-0.5">
              {col.links.map((l) => (
                <li key={l.href}>
                  <a
                    href={l.href}
                    className="inline-flex min-h-10 items-center text-[0.9375rem] text-ink no-underline hover:text-accent hover:underline"
                  >
                    {l.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div className="border-t border-line">
        <div className="container-page flex flex-col gap-3 py-6 text-[0.875rem] text-muted md:flex-row md:items-center md:justify-between">
          <p>
            © {new Date().getUTCFullYear()} {siteName}
          </p>
          {social.length > 0 && (
            <ul className="flex flex-wrap gap-x-5 gap-y-1" aria-label="Social profiles">
              {social.map((s) => (
                <li key={s.url}>
                  <a href={s.url} rel="me noopener" className="link">
                    {s.label}
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </footer>
  );
}
