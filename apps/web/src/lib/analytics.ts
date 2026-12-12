/**
 * Client-side analytics facade. Events are dropped unless GA4 was loaded after
 * consent (see components/Analytics.tsx). Only the events and parameters in
 * docs/07-adsense-analytics.md are allowed; anything resembling an email
 * address or token is rejected, and prompt text is never sent.
 */

export const EVENT_PARAMS = {
  copy_prompt: ['post_slug', 'prompt_id'],
  download_skill: ['skill_slug', 'skill_version'],
  newsletter_confirmed: [],
  share_click: ['channel', 'post_slug'],
} as const;

export type AnalyticsEvent = keyof typeof EVENT_PARAMS;
export type EventParams<E extends AnalyticsEvent> = Partial<Record<(typeof EVENT_PARAMS)[E][number], string>>;

const EMAIL_LIKE = /[^\s@]+@[^\s@]+\.[^\s@]+/;
const SAFE_VALUE = /^[a-z0-9][a-z0-9._:-]{0,79}$/i;
const DEDUP_WINDOW_MS = 2000;

type Gtag = (command: 'event', name: string, params: Record<string, string>) => void;

interface AnalyticsWindow {
  gtag?: Gtag;
  __plAnalyticsReady?: boolean;
}

const recent = new Map<string, number>();

/** Validates and filters params; returns null if the event must not be sent. */
export function sanitizeEvent<E extends AnalyticsEvent>(
  name: E,
  params: EventParams<E> = {},
): Record<string, string> | null {
  if (!(name in EVENT_PARAMS)) return null;
  const allowed = new Set<string>(EVENT_PARAMS[name]);
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(params) as [string, string | undefined][]) {
    if (value === undefined) continue;
    if (!allowed.has(key)) return null;
    if (EMAIL_LIKE.test(value) || !SAFE_VALUE.test(value)) return null;
    out[key] = value;
  }
  return out;
}

/** Returns true if the event was handed to gtag. */
export function track<E extends AnalyticsEvent>(name: E, params?: EventParams<E>, now = Date.now()): boolean {
  const clean = sanitizeEvent(name, params);
  if (!clean) return false;
  const key = `${name}:${JSON.stringify(clean)}`;
  const last = recent.get(key);
  if (last !== undefined && now - last < DEDUP_WINDOW_MS) return false;
  recent.set(key, now);
  if (typeof window === 'undefined') return false;
  const w = window as unknown as AnalyticsWindow;
  if (!w.__plAnalyticsReady || typeof w.gtag !== 'function') return false;
  w.gtag('event', name, clean);
  return true;
}

/** Test helper. */
export function resetAnalyticsDedup(): void {
  recent.clear();
}
