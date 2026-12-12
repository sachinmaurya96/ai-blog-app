'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';

/**
 * GA4 loader. Nothing is requested from Google unless a measurement ID is
 * configured for a production deploy AND consent was given:
 *  - consentMode "cmp": waits for a Google-certified CMP via the IAB TCF v2
 *    API (__tcfapi) and requires purpose 1 consent; fails closed without one.
 *  - consentMode "basic": our own accept/decline banner. It is NOT a certified
 *    CMP and must not be relied on for EEA/UK/Swiss ad personalisation.
 */

export const CONSENT_KEY = 'pl-analytics-consent-v1';
type Choice = 'granted' | 'denied' | null;

interface TcData {
  eventStatus?: string;
  gdprApplies?: boolean;
  purpose?: { consents?: Record<string, boolean> };
}
type TcfApi = (cmd: string, version: number, cb: (data: TcData, ok: boolean) => void) => void;

interface GtagWindow {
  dataLayer?: unknown[];
  gtag?: (...args: unknown[]) => void;
  __plAnalyticsReady?: boolean;
  __tcfapi?: TcfApi;
}

function readChoice(): Choice {
  try {
    const v = window.localStorage.getItem(CONSENT_KEY);
    return v === 'granted' || v === 'denied' ? v : null;
  } catch {
    return null;
  }
}

const listeners = new Set<() => void>();
function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export function setAnalyticsChoice(choice: Exclude<Choice, null>) {
  try {
    window.localStorage.setItem(CONSENT_KEY, choice);
  } catch {
    // storage unavailable: choice lasts for this page only
  }
  listeners.forEach((l) => l());
}

function loadGtag(gaId: string) {
  const w = window as unknown as GtagWindow;
  if (w.__plAnalyticsReady) return;
  w.dataLayer = w.dataLayer ?? [];
  w.gtag = function gtag() {
    // gtag requires the `arguments` object itself.
    // eslint-disable-next-line prefer-rest-params
    w.dataLayer!.push(arguments);
  };
  w.gtag('consent', 'default', {
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
    analytics_storage: 'granted',
  });
  w.gtag('js', new Date());
  w.gtag('config', gaId, { allow_google_signals: false, allow_ad_personalization_signals: false });
  const s = document.createElement('script');
  s.async = true;
  s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(gaId)}`;
  document.head.appendChild(s);
  w.__plAnalyticsReady = true;
}

function useHydrated() {
  return useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
}

export function Analytics({ gaId, consentMode }: { gaId?: string; consentMode: 'cmp' | 'basic' }) {
  const hydrated = useHydrated();
  const choice = useSyncExternalStore(subscribe, readChoice, () => null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (!gaId) return;
    if (consentMode === 'basic') {
      if (choice === 'granted') loadGtag(gaId);
      return;
    }
    const w = window as unknown as GtagWindow;
    if (typeof w.__tcfapi !== 'function') return; // no CMP: fail closed
    w.__tcfapi('addEventListener', 2, (data, ok) => {
      if (!ok) return;
      if (data.eventStatus !== 'tcloaded' && data.eventStatus !== 'useractioncomplete') return;
      if (data.gdprApplies === false || data.purpose?.consents?.['1']) loadGtag(gaId);
    });
  }, [gaId, consentMode, choice]);

  if (!gaId || consentMode !== 'basic' || !hydrated || choice !== null || dismissed) return null;

  return (
    <div
      role="region"
      aria-label="Analytics consent"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface shadow-[0_-8px_30px_rgba(32,33,36,0.08)]"
    >
      <div className="container-page flex flex-col gap-4 py-4 md:flex-row md:items-center md:justify-between">
        <p className="max-w-[70ch] text-[0.9375rem] leading-relaxed">
          May we use Google Analytics to count visits and which resources are copied or downloaded? No ads, no
          personal profiles. See the{' '}
          <a href="/privacy-policy/" className="link">
            privacy policy
          </a>
          .
        </p>
        <div className="flex shrink-0 gap-3">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              setAnalyticsChoice('denied');
              setDismissed(true);
            }}
          >
            Decline
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              setAnalyticsChoice('granted');
              setDismissed(true);
            }}
          >
            Allow analytics
          </button>
        </div>
      </div>
    </div>
  );
}

/** Lets readers change their analytics choice (privacy page). */
export function AnalyticsChoice() {
  const hydrated = useHydrated();
  const choice = useSyncExternalStore(subscribe, readChoice, () => null);
  if (!hydrated) return null;
  return (
    <div className="flex flex-wrap items-center gap-3 font-sans text-[0.9375rem]">
      <span>
        Your current analytics choice:{' '}
        <strong>{choice === 'granted' ? 'allowed' : choice === 'denied' ? 'declined' : 'not set'}</strong>
      </span>
      <button type="button" className="btn btn-secondary" onClick={() => setAnalyticsChoice('denied')}>
        Decline
      </button>
      <button type="button" className="btn btn-secondary" onClick={() => setAnalyticsChoice('granted')}>
        Allow
      </button>
    </div>
  );
}
