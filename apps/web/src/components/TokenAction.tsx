'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { track } from '@/lib/analytics';

type Phase =
  | { kind: 'ready' }
  | { kind: 'working' }
  | { kind: 'done' }
  | { kind: 'error'; message: string };

interface TokenActionProps {
  action: 'confirm' | 'unsubscribe';
  apiUrl?: string;
  enabled: boolean;
}

const COPY = {
  confirm: {
    button: 'Confirm my subscription',
    working: 'Confirming…',
    done: 'You’re subscribed. The next issue will arrive in your inbox — every email has a one-click unsubscribe link.',
    expired: 'This confirmation link has expired or has already been used. Subscribe again to receive a fresh link.',
    intro: 'Press the button to confirm that you want to receive the newsletter. Nothing happens until you do.',
  },
  unsubscribe: {
    button: 'Unsubscribe',
    working: 'Unsubscribing…',
    done: 'You’re unsubscribed and will not receive further newsletters. You can subscribe again at any time.',
    expired: 'This unsubscribe link is no longer valid. Use the unsubscribe link in your most recent email instead.',
    intro: 'Press the button to stop receiving the newsletter.',
  },
} as const;

let capturedToken: string | undefined;

/** Reads #token=… once; later reads return the same value after the hash is cleared. */
function readToken(): string {
  capturedToken ??= new URLSearchParams(window.location.hash.slice(1)).get('token') ?? '';
  return capturedToken;
}

const noopSubscribe = () => () => {};
const TOKEN_PATTERN = /^[A-Za-z0-9_.-]{20,600}$/;

/**
 * The token arrives in the URL fragment (#token=…), which browsers never send
 * to servers or in Referer headers. Opening the page changes nothing: only an
 * explicit button press sends a POST, so link scanners cannot act on it.
 */
export function TokenAction({ action, apiUrl, enabled }: TokenActionProps) {
  const token = useSyncExternalStore(noopSubscribe, readToken, () => null);
  const [phase, setPhase] = useState<Phase>({ kind: 'ready' });
  const copy = COPY[action];

  // Drop the token from the address bar and history once it has been read.
  useEffect(() => {
    if (token !== null && window.location.hash) window.history.replaceState(null, '', window.location.pathname);
  }, [token]);

  if (!enabled) {
    return (
      <p className="text-muted">
        The newsletter service is not active on this site, so there is nothing to {action === 'confirm' ? 'confirm' : 'change'}.
      </p>
    );
  }

  async function submit() {
    setPhase({ kind: 'working' });
    try {
      const res = await fetch(`${apiUrl}/v1/${action}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ token: token ?? '' }),
        credentials: 'omit',
      });
      if (res.ok) {
        setPhase({ kind: 'done' });
        if (action === 'confirm') track('newsletter_confirmed');
        return;
      }
      setPhase({
        kind: 'error',
        message:
          res.status === 410 || res.status === 404
            ? copy.expired
            : res.status === 429
              ? 'Too many attempts. Please wait a few minutes and try again.'
              : res.status === 503
                ? 'The newsletter service is temporarily unavailable. Please try again later.'
                : 'That did not work. Please try again in a few minutes.',
      });
    } catch {
      setPhase({ kind: 'error', message: 'Could not reach the newsletter service. Check your connection and try again.' });
    }
  }

  return (
    <div aria-live="polite">
      {token === null && <p className="text-muted">Reading your link…</p>}
      {token !== null && !TOKEN_PATTERN.test(token) && (
        <p className="text-error">
          This link is incomplete. Open it directly from the email, or copy the whole link into your browser.
        </p>
      )}
      {token !== null && TOKEN_PATTERN.test(token) && phase.kind !== 'done' && (
        <>
          <p className="leading-relaxed text-muted">{copy.intro}</p>
          <button type="button" className="btn btn-primary mt-6" onClick={submit} disabled={phase.kind === 'working'}>
            {phase.kind === 'working' ? copy.working : copy.button}
          </button>
          {phase.kind === 'error' && (
            <p role="alert" className="mt-4 text-error">
              {phase.message}
            </p>
          )}
        </>
      )}
      {phase.kind === 'done' && (
        <div role="status" className="rounded-lg border border-accent/40 bg-tint px-4 py-4">
          <p className="leading-relaxed">{copy.done}</p>
        </div>
      )}
      <noscript>
        <p className="mt-4 text-muted">This step needs JavaScript so that the action only happens when you press the button.</p>
      </noscript>
    </div>
  );
}
