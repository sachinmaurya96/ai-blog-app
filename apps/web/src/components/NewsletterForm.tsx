'use client';

import { useCallback, useEffect, useId, useRef, useState, type FormEvent } from 'react';

export interface NewsletterClientConfig {
  mode: 'off' | 'worker' | 'provider-form';
  apiUrl?: string;
  formUrl?: string;
  turnstileSiteKey?: string;
  privacyHref: string;
  source: string;
}

type Status =
  | { kind: 'idle' }
  | { kind: 'submitting' }
  | { kind: 'success' }
  | { kind: 'error'; message: string; field?: 'email' | 'consent' };

const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,255}\.[^\s@]{2,}$/;

interface TurnstileApi {
  render: (el: HTMLElement, opts: Record<string, unknown>) => string;
  reset: (id?: string) => void;
}

function loadTurnstile(): Promise<TurnstileApi> {
  const w = window as unknown as { turnstile?: TurnstileApi };
  if (w.turnstile) return Promise.resolve(w.turnstile);
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    s.async = true;
    s.onload = () => (w.turnstile ? resolve(w.turnstile) : reject(new Error('Turnstile unavailable')));
    s.onerror = () => reject(new Error('Turnstile failed to load'));
    document.head.appendChild(s);
  });
}

export function NewsletterForm({ config }: { config: NewsletterClientConfig }) {
  const emailId = useId();
  const consentId = useId();
  const errorId = useId();
  const [status, setStatus] = useState<Status>({ kind: 'idle' });
  const [captchaToken, setCaptchaToken] = useState<string>('');
  const [captchaError, setCaptchaError] = useState<string>('');
  const widgetRef = useRef<HTMLDivElement>(null);
  const widgetId = useRef<string | undefined>(undefined);
  const [wantCaptcha, setWantCaptcha] = useState(false);

  const needsCaptcha = config.mode === 'worker' && Boolean(config.turnstileSiteKey);

  // Load Turnstile lazily, only after the reader starts using the form.
  useEffect(() => {
    if (!needsCaptcha || !wantCaptcha || widgetId.current || !widgetRef.current) return;
    let cancelled = false;
    loadTurnstile()
      .then((t) => {
        if (cancelled || !widgetRef.current) return;
        widgetId.current = t.render(widgetRef.current, {
          sitekey: config.turnstileSiteKey,
          callback: (token: string) => setCaptchaToken(token),
          'expired-callback': () => setCaptchaToken(''),
          'error-callback': () => setCaptchaError('The spam check could not load. Reload the page and try again.'),
          appearance: 'interaction-only',
        });
      })
      .catch(() => setCaptchaError('The spam check could not load. Check your connection or try again later.'));
    return () => {
      cancelled = true;
    };
  }, [needsCaptcha, wantCaptcha, config.turnstileSiteKey]);

  const onFocus = useCallback(() => setWantCaptcha(true), []);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const email = String(form.get('email') ?? '').trim();
    const consent = form.get('consent') === 'on';
    if (!EMAIL.test(email) || email.length > 320) {
      setStatus({ kind: 'error', field: 'email', message: 'Enter a valid email address, like name@example.org.' });
      return;
    }
    if (!consent) {
      setStatus({ kind: 'error', field: 'consent', message: 'Tick the box to confirm you want to receive the newsletter.' });
      return;
    }
    if (needsCaptcha && !captchaToken) {
      setStatus({ kind: 'error', message: 'Please wait for the spam check to finish, then submit again.' });
      setWantCaptcha(true);
      return;
    }
    setStatus({ kind: 'submitting' });
    try {
      const res = await fetch(`${config.apiUrl}/v1/subscribe`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email, consent: true, captchaToken, source: config.source }),
        credentials: 'omit',
      });
      if (res.status === 202) {
        setStatus({ kind: 'success' });
        return;
      }
      const message =
        res.status === 429
          ? 'Too many attempts. Please wait a while before trying again.'
          : res.status === 503
            ? 'Sign-ups are temporarily unavailable. Please try again later.'
            : res.status === 400
              ? 'That request could not be accepted. Check the email address and try again.'
              : 'Something went wrong on our side. Please try again later.';
      setStatus({ kind: 'error', message });
    } catch {
      setStatus({ kind: 'error', message: 'Could not reach the newsletter service. Check your connection and try again.' });
    } finally {
      if (widgetId.current) {
        (window as unknown as { turnstile?: TurnstileApi }).turnstile?.reset(widgetId.current);
        setCaptchaToken('');
      }
    }
  }

  if (config.mode === 'off') {
    return (
      <p className="text-[0.9375rem] leading-relaxed text-muted">
        Sign-ups are not open yet. Until they are, the{' '}
        <a className="link" href="/rss.xml">
          RSS feed
        </a>{' '}
        lists every new article.
      </p>
    );
  }

  if (config.mode === 'provider-form') {
    return (
      <div>
        <a className="btn btn-primary" href={config.formUrl} rel="noopener">
          Subscribe on our email provider’s form
        </a>
        <p className="mt-3 text-[0.8125rem] text-muted">
          The form is hosted by our email provider and asks you to confirm by email.{' '}
          <a className="link" href={config.privacyHref}>
            Privacy policy
          </a>
        </p>
      </div>
    );
  }

  if (status.kind === 'success') {
    return (
      <div role="status" className="rounded-lg border border-accent/40 bg-tint px-4 py-4 text-[0.9375rem]">
        <p className="font-semibold text-ink">Check your inbox.</p>
        <p className="mt-1 text-muted">
          If the address can receive the newsletter, a confirmation link is on its way. Nothing is sent until you
          confirm. It can take a few minutes — check your spam folder too.
        </p>
      </div>
    );
  }

  const emailInvalid = status.kind === 'error' && status.field === 'email';
  const consentInvalid = status.kind === 'error' && status.field === 'consent';

  return (
    <form noValidate onSubmit={onSubmit} onFocusCapture={onFocus} className="font-sans" aria-describedby={errorId}>
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="flex-1">
          <label htmlFor={emailId} className="sr-only">
            Email address
          </label>
          <input
            id={emailId}
            name="email"
            type="email"
            autoComplete="email"
            inputMode="email"
            required
            maxLength={320}
            placeholder="you@example.org"
            aria-invalid={emailInvalid || undefined}
            aria-describedby={emailInvalid ? errorId : undefined}
            className="field"
          />
        </div>
        <button type="submit" className="btn btn-primary shrink-0" disabled={status.kind === 'submitting'}>
          {status.kind === 'submitting' ? 'Sending…' : 'Subscribe'}
        </button>
      </div>
      <div className="mt-3 flex items-start gap-3">
        <input
          id={consentId}
          name="consent"
          type="checkbox"
          required
          aria-invalid={consentInvalid || undefined}
          aria-describedby={consentInvalid ? errorId : undefined}
          className="mt-1 size-5 shrink-0 accent-[var(--color-accent)]"
        />
        <label htmlFor={consentId} className="text-[0.875rem] leading-relaxed text-muted">
          Email me the newsletter. I can unsubscribe at any time. See the{' '}
          <a className="link" href={config.privacyHref}>
            privacy policy
          </a>
          .
        </label>
      </div>
      {needsCaptcha && <div ref={widgetRef} className="mt-3" />}
      <p id={errorId} role="alert" className="mt-3 min-h-[1.25rem] text-[0.875rem] text-error">
        {status.kind === 'error' ? status.message : captchaError}
      </p>
      <noscript>
        <p className="text-[0.875rem] text-muted">
          Subscribing needs JavaScript for the spam check. You can follow the RSS feed instead.
        </p>
      </noscript>
    </form>
  );
}
