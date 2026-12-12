'use client';

import { useCallback, useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { safeExcerpt } from '@/lib/search';

interface PagefindResultData {
  url: string;
  excerpt: string;
  meta: { title?: string; image?: string; image_alt?: string; type?: string };
  filters?: Record<string, string[]>;
}

interface PagefindApi {
  init: () => Promise<void>;
  options: (o: Record<string, unknown>) => Promise<void>;
  search: (q: string) => Promise<{ results: { id: string; data: () => Promise<PagefindResultData> }[] }>;
}

type State =
  | { kind: 'idle' }
  | { kind: 'loading' }
  | { kind: 'done'; query: string; results: PagefindResultData[]; total: number }
  | { kind: 'error'; message: string };

let pagefindPromise: Promise<PagefindApi> | undefined;

function loadPagefind(): Promise<PagefindApi> {
  pagefindPromise ??= (async () => {
    const pf = (await import(/* webpackIgnore: true */ '/pagefind/pagefind.js' as string)) as PagefindApi;
    await pf.options({ excerptLength: 26 });
    await pf.init();
    return pf;
  })();
  return pagefindPromise;
}

const PAGE_SIZE = 10;

export function SearchClient() {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<State>({ kind: 'idle' });
  const [limit, setLimit] = useState(PAGE_SIZE);
  const seq = useRef(0);

  const run = useCallback(async (q: string) => {
    const trimmed = q.trim();
    const id = ++seq.current;
    if (!trimmed) {
      setState({ kind: 'idle' });
      return;
    }
    setState({ kind: 'loading' });
    try {
      const pf = await loadPagefind();
      const res = await pf.search(trimmed);
      const data = await Promise.all(res.results.slice(0, 40).map((r) => r.data()));
      if (id === seq.current) setState({ kind: 'done', query: trimmed, results: data, total: res.results.length });
    } catch {
      if (id === seq.current) {
        setState({
          kind: 'error',
          message:
            'Search is unavailable right now. The search index is created by the production build; if you are offline, reconnect and try again.',
        });
      }
    }
  }, []);

  // Support /search/?q=… from the homepage form.
  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get('q') ?? '';
    if (q && inputRef.current) {
      inputRef.current.value = q;
      void run(q);
    }
  }, [run]);

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    setLimit(PAGE_SIZE);
    const query = inputRef.current?.value ?? '';
    const url = new URL(window.location.href);
    if (query.trim()) url.searchParams.set('q', query.trim());
    else url.searchParams.delete('q');
    window.history.replaceState(null, '', url);
    void run(query);
  }

  return (
    <div>
      <form role="search" onSubmit={onSubmit} className="flex flex-col gap-3 sm:flex-row">
        <label htmlFor={inputId} className="sr-only">
          Search prompts, skills and articles
        </label>
        <input
          ref={inputRef}
          id={inputId}
          type="search"
          name="q"
          placeholder="Search prompts, skills and articles"
          className="field flex-1"
          autoComplete="off"
        />
        <button type="submit" className="btn btn-primary">
          Search
        </button>
      </form>

      <div aria-live="polite" className="mt-10">
        {state.kind === 'loading' && <p className="text-muted">Searching…</p>}
        {state.kind === 'error' && <p className="text-error">{state.message}</p>}
        {state.kind === 'done' && (
          <>
            <p className="text-[0.9375rem] text-muted">
              {state.total === 0
                ? `No results for “${state.query}”. Try a broader word such as “portrait” or “product”.`
                : `${state.total} ${state.total === 1 ? 'result' : 'results'} for “${state.query}”`}
            </p>
            <ol className="mt-6 divide-y divide-line border-y border-line">
              {state.results.slice(0, limit).map((r) => (
                <li key={r.url} className="py-6">
                  {r.meta.type && <p className="eyebrow">{r.meta.type}</p>}
                  <h2 className="mt-1.5 font-serif text-[1.375rem] leading-snug">
                    <a href={r.url} className="text-ink no-underline hover:text-accent hover:underline">
                      {r.meta.title ?? r.url}
                    </a>
                  </h2>
                  <p
                    className="mt-2 text-[0.9375rem] leading-relaxed text-muted [&_mark]:bg-tint [&_mark]:px-0.5 [&_mark]:text-ink"
                    dangerouslySetInnerHTML={{ __html: safeExcerpt(r.excerpt) }}
                  />
                </li>
              ))}
            </ol>
            {state.results.length > limit && (
              <button type="button" className="btn btn-secondary mt-8" onClick={() => setLimit((l) => l + PAGE_SIZE)}>
                Show more results
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}
