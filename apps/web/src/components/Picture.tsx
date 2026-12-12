import { getSite } from '@/lib/site';

interface PictureProps {
  src: string;
  alt: string;
  /** `sizes` attribute describing the rendered width. */
  sizes: string;
  /** Only the single LCP image on a page should be eager. */
  priority?: boolean;
  className?: string;
  imgClassName?: string;
}

/**
 * Responsive image from build-time Sharp derivatives (AVIF, WebP, fallback)
 * with intrinsic width/height so the browser reserves space (no CLS).
 */
export function Picture({ src, alt, sizes, priority = false, className, imgClassName }: PictureProps) {
  const entry = getSite().media.entries[src];
  const loading = priority ? 'eager' : 'lazy';
  if (!entry) {
    // Only reachable in `next dev` before scripts/prepare-media.ts has run.
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={src} alt={alt} loading={loading} decoding="async" className={imgClassName} />
    );
  }
  const srcSet = (variants: { width: number; url: string }[]) => variants.map((v) => `${v.url} ${v.width}w`).join(', ');
  return (
    <picture className={className}>
      <source type="image/avif" srcSet={srcSet(entry.avif)} sizes={sizes} />
      <source type="image/webp" srcSet={srcSet(entry.webp)} sizes={sizes} />
      <img
        src={entry.fallback.url}
        width={entry.width}
        height={entry.height}
        alt={alt}
        loading={loading}
        decoding={priority ? 'sync' : 'async'}
        fetchPriority={priority ? 'high' : 'auto'}
        className={imgClassName}
      />
    </picture>
  );
}
