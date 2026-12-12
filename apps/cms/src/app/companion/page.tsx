import fs from 'node:fs'
import path from 'node:path'
import { headers } from 'next/headers'
import { getLoginSession } from 'outstatic/utils/auth'

/**
 * Owner-only content health companion. It renders reports/content-health.json
 * produced by `npm run seo:audit` from the real repository files and export.
 * Nothing here is fetched from Google, Resend or Cloudflare: provider
 * statistics stay in the provider dashboards linked below.
 */

export const dynamic = 'force-dynamic'

type Level = 'error' | 'warning' | 'recommendation' | 'pass'
interface Check { id: string; level: Level; message: string; fix?: string; evidence?: string }
interface DocReport {
  id: string; collection: string; slug: string; title: string; file: string; status: string; live: boolean
  url?: string; wordCount: number; checks: Check[]; counts: Record<Level, number>
}
interface BacklogItem {
  day: number; cluster: string; title: string; slug: string; primary: string; secondary: string[]; state: string
}
interface Report {
  generatedAt: string
  mode: string
  siteName: string
  counts: Record<string, { published: number; draft: number; live: number }>
  totals: Record<Level, number>
  launchBlockers: string[]
  output: { checked: boolean; reason?: string; errors: string[]; warnings: string[]; pages: number; sitemapUrls: number }
  media: { src: string; originalKB: number; largestWebpKB: number; flags: string[] }[]
  backlog: BacklogItem[]
  docs: DocReport[]
}

const REPO_ROOT = path.resolve(process.cwd(), '..', '..')
const REPORT = path.join(REPO_ROOT, 'reports', 'content-health.json')
const PREVIEW_DIR = path.join(REPO_ROOT, 'reports', 'newsletter-preview')

interface PreviewIndex {
  generatedAt: string
  mode: string
  note: string
  emails: { name: string; subject: string; preheader: string }[]
}

function NewsletterPreviews() {
  const file = path.join(PREVIEW_DIR, 'index.json')
  if (!fs.existsSync(file)) {
    return (
      <p className="mt-3 text-sm text-slate-600">
        No previews yet. Run <code className="rounded bg-slate-100 px-1">npm run newsletter:preview</code> from the repository root.
      </p>
    )
  }
  const index = JSON.parse(fs.readFileSync(file, 'utf8')) as PreviewIndex
  return (
    <div className="mt-3">
      <p className="text-sm text-slate-600">
        Generated {new Date(index.generatedAt).toLocaleString()} ({index.mode}). {index.note} Nothing here sends email:
        approve campaigns through the Worker admin API or the Resend dashboard.
      </p>
      <div className="mt-4 grid gap-6 lg:grid-cols-2">
        {index.emails.map((e) => {
          const htmlFile = path.join(PREVIEW_DIR, `${e.name}.html`)
          const html = fs.existsSync(htmlFile) ? fs.readFileSync(htmlFile, 'utf8') : ''
          return (
            <figure key={e.name} className="rounded border p-3">
              <figcaption className="text-sm">
                <span className="font-semibold">{e.subject}</span>
                <span className="block text-xs text-slate-600">{e.preheader}</span>
              </figcaption>
              {/* Sandboxed with no permissions: no scripts, forms or navigation. */}
              <iframe title={`Preview: ${e.subject}`} srcDoc={html} sandbox="" className="mt-3 h-[520px] w-full rounded border bg-white" />
            </figure>
          )
        })}
      </div>
    </div>
  )
}

const PROVIDERS = [
  { label: 'Resend (contacts, broadcasts, delivery statistics)', href: 'https://resend.com/' },
  { label: 'Google Analytics 4', href: 'https://analytics.google.com/' },
  { label: 'Google Search Console', href: 'https://search.google.com/search-console' },
  { label: 'Google AdSense', href: 'https://adsense.google.com/' },
  { label: 'Cloudflare Pages deployments', href: 'https://dash.cloudflare.com/' },
]

const LEVEL_STYLE: Record<Level, string> = {
  error: 'border-red-700 text-red-800 bg-red-50',
  warning: 'border-amber-700 text-amber-900 bg-amber-50',
  recommendation: 'border-slate-500 text-slate-800 bg-slate-50',
  pass: 'border-emerald-700 text-emerald-900 bg-emerald-50',
}
const LEVEL_LABEL: Record<Level, string> = { error: 'Error', warning: 'Warning', recommendation: 'Recommendation', pass: 'Pass' }

function Badge({ level, n }: { level: Level; n?: number }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-xs font-semibold ${LEVEL_STYLE[level]}`}>
      {LEVEL_LABEL[level]}
      {n !== undefined && <span>· {n}</span>}
    </span>
  )
}

function editHref(d: DocReport): string {
  return `/outstatic/${d.collection}/${d.slug}`
}

export default async function CompanionPage() {
  const host = (await headers()).get('host') ?? ''
  if (!/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host)) {
    return <main className="p-10">The companion is only available on localhost.</main>
  }
  const session = await getLoginSession()
  if (!session) {
    return (
      <main className="mx-auto max-w-2xl p-10 font-sans">
        <h1 className="text-2xl font-semibold">Content health companion</h1>
        <p className="mt-4">Sign in to the Outstatic dashboard first; the companion uses the same GitHub session.</p>
        <a className="mt-6 inline-block rounded bg-emerald-800 px-4 py-2 text-white" href="/outstatic">
          Open the dashboard
        </a>
      </main>
    )
  }

  if (!fs.existsSync(REPORT)) {
    return (
      <main className="mx-auto max-w-2xl p-10 font-sans">
        <h1 className="text-2xl font-semibold">Content health companion</h1>
        <p className="mt-4">No report has been generated yet. From the repository root, run:</p>
        <pre className="mt-3 rounded bg-slate-900 p-4 text-sm text-white">npm run build:web &amp;&amp; npm run seo:audit</pre>
        <p className="mt-3 text-sm text-slate-600">Then reload this page. The report is built only from local files.</p>
      </main>
    )
  }

  const report = JSON.parse(fs.readFileSync(REPORT, 'utf8')) as Report
  const docs = [...report.docs].sort(
    (a, b) => b.counts.error - a.counts.error || b.counts.warning - a.counts.warning || a.file.localeCompare(b.file),
  )

  return (
    <main className="mx-auto max-w-6xl p-6 font-sans text-slate-900 md:p-10">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b pb-6">
        <div>
          <p className="text-xs font-semibold tracking-widest text-emerald-800 uppercase">{report.siteName} · local only</p>
          <h1 className="mt-1 text-3xl font-semibold">Content health</h1>
          <p className="mt-2 text-sm text-slate-600">
            Generated {new Date(report.generatedAt).toLocaleString()} from {report.mode} content. Refresh with{' '}
            <code className="rounded bg-slate-100 px-1">npm run build:web &amp;&amp; npm run seo:audit</code>. Checks are
            editorial heuristics, not Google rankings or scores.
          </p>
        </div>
        <a className="rounded border border-slate-400 px-4 py-2 text-sm" href="/outstatic">
          Back to Outstatic
        </a>
      </header>

      <section aria-labelledby="overview" className="mt-8">
        <h2 id="overview" className="text-xl font-semibold">Overview</h2>
        <div className="mt-4 grid gap-4 md:grid-cols-5">
          {Object.entries(report.counts).map(([col, c]) => (
            <div key={col} className="rounded border p-4">
              <p className="text-sm font-semibold capitalize">{col}</p>
              <p className="mt-2 text-sm">
                {c.live} live · {c.draft} draft{c.published - c.live > 0 ? ` · ${c.published - c.live} published but not live` : ''}
              </p>
            </div>
          ))}
        </div>
        <p className="mt-4 flex flex-wrap gap-2">
          {(['error', 'warning', 'recommendation', 'pass'] as Level[]).map((l) => (
            <Badge key={l} level={l} n={report.totals[l]} />
          ))}
        </p>
      </section>

      {report.launchBlockers.length > 0 && (
        <section aria-labelledby="launch" className="mt-10 rounded border border-red-700 bg-red-50 p-5">
          <h2 id="launch" className="text-lg font-semibold text-red-900">Before launch ({report.launchBlockers.length})</h2>
          <ul className="mt-3 list-disc space-y-1 pl-5 text-sm">
            {report.launchBlockers.map((b) => (
              <li key={b}>{b}</li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="output" className="mt-10">
        <h2 id="output" className="text-xl font-semibold">Static export</h2>
        {report.output.checked ? (
          <div className="mt-3 text-sm">
            <p>
              {report.output.pages} HTML pages · {report.output.sitemapUrls} sitemap URLs · {report.output.errors.length} errors ·{' '}
              {report.output.warnings.length} warnings
            </p>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              {report.output.errors.map((e) => (
                <li key={e} className="text-red-800">{e}</li>
              ))}
              {report.output.warnings.map((w) => (
                <li key={w} className="text-amber-900">{w}</li>
              ))}
            </ul>
          </div>
        ) : (
          <p className="mt-3 text-sm text-slate-600">Not checked: {report.output.reason}</p>
        )}
      </section>

      <section aria-labelledby="docs" className="mt-10">
        <h2 id="docs" className="text-xl font-semibold">Documents</h2>
        <div className="mt-4 space-y-3">
          {docs.map((d) => (
            <details key={d.id} className="rounded border p-4" open={d.counts.error > 0}>
              <summary className="flex cursor-pointer flex-wrap items-center gap-3">
                <span className="font-semibold">{d.title}</span>
                <span className="text-xs text-slate-600">
                  {d.collection} · {d.live ? 'live' : d.status} · {d.wordCount} words
                </span>
                {d.counts.error > 0 && <Badge level="error" n={d.counts.error} />}
                {d.counts.warning > 0 && <Badge level="warning" n={d.counts.warning} />}
                {d.counts.recommendation > 0 && <Badge level="recommendation" n={d.counts.recommendation} />}
              </summary>
              <p className="mt-2 text-xs text-slate-600">
                {d.file} ·{' '}
                <a className="text-emerald-800 underline" href={editHref(d)}>
                  Edit in Outstatic
                </a>
              </p>
              <ul className="mt-3 space-y-2 text-sm">
                {d.checks
                  .filter((c) => c.level !== 'pass')
                  .map((c, i) => (
                    <li key={`${c.id}-${i}`} className="flex flex-col gap-1 md:flex-row md:gap-3">
                      <Badge level={c.level} />
                      <span>
                        {c.message}
                        {c.fix && <span className="block text-slate-600">Fix: {c.fix}</span>}
                      </span>
                    </li>
                  ))}
                {d.checks.every((c) => c.level === 'pass') && <li className="text-emerald-900">No issues found by these checks.</li>}
              </ul>
            </details>
          ))}
        </div>
      </section>

      <section aria-labelledby="media" className="mt-10">
        <h2 id="media" className="text-xl font-semibold">Media budget</h2>
        {report.media.length === 0 ? (
          <p className="mt-3 text-sm text-slate-600">No images are referenced by live content.</p>
        ) : (
          <table className="mt-3 w-full text-left text-sm">
            <thead>
              <tr className="border-b"><th className="py-2">Image</th><th>Original</th><th>Largest WebP</th><th>Notes</th></tr>
            </thead>
            <tbody>
              {report.media.map((m) => (
                <tr key={m.src} className="border-b">
                  <td className="py-2 font-mono text-xs">{m.src}</td>
                  <td>{m.originalKB} KB</td>
                  <td>{m.largestWebpKB} KB</td>
                  <td>{m.flags.join('; ') || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section aria-labelledby="backlog" className="mt-10">
        <h2 id="backlog" className="text-xl font-semibold">30-day editorial backlog</h2>
        <p className="mt-1 text-sm text-slate-600">
          From content-plan/30-day-keywords.csv. Keywords are research candidates; volumes and difficulty are blank until
          measured with a real tool.
        </p>
        <table className="mt-3 w-full text-left text-sm">
          <thead>
            <tr className="border-b"><th className="py-2">Day</th><th>Title</th><th>Primary keyword</th><th>State</th></tr>
          </thead>
          <tbody>
            {report.backlog.map((b) => (
              <tr key={b.day} className="border-b align-top">
                <td className="py-2">{b.day}</td>
                <td>
                  {b.title}
                  <span className="block font-mono text-xs text-slate-500">{b.slug}</span>
                </td>
                <td>
                  {b.primary}
                  <span className="block text-xs text-slate-500">{b.secondary.join(' · ')}</span>
                </td>
                <td>{b.state}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section aria-labelledby="newsletter" className="mt-10">
        <h2 id="newsletter" className="text-xl font-semibold">Newsletter previews</h2>
        <NewsletterPreviews />
      </section>

      <section aria-labelledby="providers" className="mt-10 mb-16">
        <h2 id="providers" className="text-xl font-semibold">Provider dashboards</h2>
        <p className="mt-1 text-sm text-slate-600">Real subscriber, traffic and revenue figures live only in these services.</p>
        <ul className="mt-3 list-disc space-y-1 pl-5 text-sm">
          {PROVIDERS.map((p) => (
            <li key={p.href}>
              <a className="text-emerald-800 underline" href={p.href} rel="noopener noreferrer">
                {p.label}
              </a>
            </li>
          ))}
        </ul>
      </section>
    </main>
  )
}
