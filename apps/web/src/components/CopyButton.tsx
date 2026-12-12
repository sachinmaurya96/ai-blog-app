'use client';

import { useState, useSyncExternalStore } from 'react';
import { track, type AnalyticsEvent, type EventParams } from '@/lib/analytics';
import { CheckIcon, CopyIcon } from './icons';

type State = 'idle' | 'copied' | 'failed';

const subscribe = () => () => {};

/** True only after hydration, so the button never renders dead without JS. */
function useHydrated(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}

function selectText(targetId: string) {
  const el = document.getElementById(targetId);
  if (!el) return;
  const range = document.createRange();
  range.selectNodeContents(el);
  const sel = window.getSelection();
  sel?.removeAllRanges();
  sel?.addRange(range);
  el.focus();
}

interface CopyButtonProps<E extends AnalyticsEvent> {
  text: string;
  /** id of the element holding the text, selected if clipboard access fails. */
  targetId: string;
  label: string;
  event?: { name: E; params: EventParams<E> };
  className?: string;
}

export function CopyButton<E extends AnalyticsEvent>({ text, targetId, label, event, className }: CopyButtonProps<E>) {
  const hydrated = useHydrated();
  const [state, setState] = useState<State>('idle');

  if (!hydrated) return null;

  async function copy() {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard API unavailable');
      await navigator.clipboard.writeText(text);
      setState('copied');
      if (event) track(event.name, event.params);
      window.setTimeout(() => setState('idle'), 2400);
    } catch {
      // Leave the text selected so the reader can copy it manually.
      setState('failed');
      selectText(targetId);
    }
  }

  return (
    <span className="inline-flex items-center gap-2">
      <button
        type="button"
        onClick={copy}
        className={
          className ??
          'inline-flex min-h-11 items-center gap-2 rounded-full border border-field bg-surface px-4 text-[0.875rem] font-semibold text-ink transition-colors duration-150 hover:border-ink'
        }
      >
        {state === 'copied' ? <CheckIcon size={16} /> : <CopyIcon size={16} />}
        {state === 'copied' ? 'Copied' : label}
      </button>
      <span role="status" aria-live="polite" className={state === 'failed' ? 'text-[0.8125rem] text-error' : 'sr-only'}>
        {state === 'copied' && 'Copied to clipboard.'}
        {state === 'failed' && 'Copy failed — text selected, press Ctrl+C or ⌘C.'}
      </span>
    </span>
  );
}
