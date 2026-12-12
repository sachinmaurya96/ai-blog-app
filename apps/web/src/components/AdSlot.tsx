import { getSite } from '@/lib/site';
import { AdUnit } from './AdUnit';

/**
 * Renders an AdSense unit only when every gate passes: live mode, owner
 * approval flag, valid publisher and slot IDs, production deploy and real
 * content. In off/verify/preview/fixture builds this renders nothing and no
 * ad code is requested. Space is reserved to avoid layout shift.
 */
export function AdSlot({ placement }: { placement: 'article-end' }) {
  const { env } = getSite();
  const { ads } = env;
  const allowed =
    ads.mode === 'live' &&
    ads.approved &&
    Boolean(ads.publisherId) &&
    Boolean(ads.articleSlot) &&
    env.deployEnv === 'production' &&
    env.contentMode === 'production';
  if (!allowed) return null;
  return (
    <aside aria-label="Advertisement" className="ad-slot no-print my-14" data-placement={placement} data-pagefind-ignore="">
      <p className="mb-2 text-[0.6875rem] tracking-[0.1em] text-muted uppercase">Advertisement</p>
      <div className="min-h-[280px]">
        <AdUnit client={ads.publisherId!} slot={ads.articleSlot!} />
      </div>
    </aside>
  );
}
