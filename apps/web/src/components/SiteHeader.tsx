'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { URLS } from '@promptlab/config/site';
import { MenuIcon, SearchIcon } from './icons';

const NAV = [
  { href: URLS.promptsHub(), label: 'Prompts' },
  { href: URLS.skills(), label: 'Skills' },
  { href: URLS.blog(), label: 'Blog' },
];

export function SiteHeader({ siteName }: { siteName: string }) {
  const pathname = usePathname() ?? '/';
  const menu = useRef<HTMLDetailsElement>(null);
  const isCurrent = (href: string) => (pathname.startsWith(href) ? 'page' : undefined);

  // Progressive enhancement: Escape closes the no-JS <details> menu.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && menu.current?.open) {
        menu.current.open = false;
        menu.current.querySelector('summary')?.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);
  return (
    <header role="banner" className="border-b border-line bg-paper">
      <div className="container-page flex min-h-16 items-center justify-between gap-4 py-3 md:min-h-[72px]">
        <a
          href="/"
          className="font-serif text-[1.375rem] leading-none tracking-[-0.02em] text-ink no-underline md:text-[1.5rem]"
        >
          {siteName}
        </a>

        <nav aria-label="Primary" className="hidden md:block">
          <ul className="flex items-center gap-1">
            {NAV.map((item) => (
              <li key={item.href}>
                <a
                  href={item.href}
                  aria-current={isCurrent(item.href)}
                  className="inline-flex min-h-11 items-center rounded-full px-3.5 text-[0.9375rem] text-ink no-underline transition-colors duration-150 hover:bg-wash aria-[current=page]:font-semibold aria-[current=page]:text-accent"
                >
                  {item.label}
                </a>
              </li>
            ))}
            <li>
              <a
                href={URLS.search()}
                aria-current={isCurrent(URLS.search())}
                className="inline-flex min-h-11 items-center gap-2 rounded-full px-3.5 text-[0.9375rem] text-ink no-underline transition-colors duration-150 hover:bg-wash aria-[current=page]:font-semibold"
              >
                <SearchIcon size={17} />
                Search
              </a>
            </li>
            <li className="ml-2">
              <a href={URLS.newsletter()} className="btn btn-secondary min-h-11 py-2 text-[0.875rem]">
                Newsletter
              </a>
            </li>
          </ul>
        </nav>

        <div className="flex items-center gap-1 md:hidden">
          <a
            href={URLS.search()}
            className="inline-flex size-11 items-center justify-center rounded-full text-ink hover:bg-wash"
          >
            <SearchIcon size={20} />
            <span className="sr-only">Search</span>
          </a>
          <details ref={menu} className="nav-disclosure relative">
            <summary className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-field px-4 text-[0.9375rem] text-ink hover:border-ink">
              <MenuIcon size={18} />
              Menu
            </summary>
            <nav
              aria-label="Primary"
              className="absolute right-0 z-20 mt-2 w-[min(18rem,calc(100vw-2rem))] rounded-[10px] border border-line bg-surface p-2 shadow-[0_8px_30px_rgba(32,33,36,0.08)]"
            >
              <ul>
                {[...NAV, { href: URLS.search(), label: 'Search' }, { href: URLS.newsletter(), label: 'Newsletter' }].map(
                  (item) => (
                    <li key={item.href}>
                      <a
                        href={item.href}
                        aria-current={isCurrent(item.href)}
                        className="flex min-h-11 items-center rounded-lg px-3 text-base text-ink no-underline hover:bg-wash aria-[current=page]:font-semibold aria-[current=page]:text-accent"
                      >
                        {item.label}
                      </a>
                    </li>
                  ),
                )}
              </ul>
            </nav>
          </details>
        </div>
      </div>
    </header>
  );
}
