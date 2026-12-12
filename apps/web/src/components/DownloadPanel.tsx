'use client';

import { track } from '@/lib/analytics';
import { DownloadIcon } from './icons';

export interface DownloadInfo {
  url: string;
  filename: string;
  bytesLabel: string;
  sha256: string;
  type: 'zip' | 'md';
  files: string[];
}

interface DownloadPanelProps {
  slug: string;
  version: string;
  license: string;
  compatibleTools: string[];
  lastTested?: string;
  download?: DownloadInfo;
}

/**
 * Download block: real file type, size and checksum computed at build time.
 * No ads or unrelated actions are placed next to it.
 */
export function DownloadPanel({ slug, version, license, compatibleTools, lastTested, download }: DownloadPanelProps) {
  return (
    <section
      aria-labelledby="download-heading"
      className="rounded-[var(--radius-card)] border border-line bg-surface p-5 font-sans md:p-6"
    >
      <h2 id="download-heading" className="font-serif text-[1.5rem] leading-tight">
        Download
      </h2>
      <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-[0.9375rem]">
        <dt className="text-muted">Version</dt>
        <dd>{version}</dd>
        <dt className="text-muted">File</dt>
        <dd>{download ? `${download.type.toUpperCase()} · ${download.bytesLabel}` : 'Not available in this build'}</dd>
        <dt className="text-muted">License</dt>
        <dd>{license}</dd>
        {compatibleTools.length > 0 && (
          <>
            <dt className="text-muted">Works with</dt>
            <dd>{compatibleTools.join(', ')}</dd>
          </>
        )}
        {lastTested && (
          <>
            <dt className="text-muted">Last tested</dt>
            <dd>{lastTested}</dd>
          </>
        )}
      </dl>
      {download ? (
        <>
          <a
            href={download.url}
            download={download.filename}
            onClick={() => track('download_skill', { skill_slug: slug, skill_version: version })}
            className="btn btn-primary mt-5 w-full sm:w-auto"
          >
            <DownloadIcon size={18} />
            Download {download.type.toUpperCase()} ({download.bytesLabel})
          </a>
          <p className="mt-2 font-mono text-[0.8125rem] break-all text-muted">{download.filename}</p>
          {download.files.length > 0 && (
            <details className="mt-4 text-[0.875rem]">
              <summary className="min-h-11 cursor-pointer py-2 text-muted">
                Contents ({download.files.length} {download.files.length === 1 ? 'file' : 'files'})
              </summary>
              <ul className="mt-1 space-y-1 font-mono text-[0.8125rem] text-ink">
                {download.files.map((f) => (
                  <li key={f}>{f}</li>
                ))}
              </ul>
            </details>
          )}
          <p className="mt-3 text-[0.75rem] break-all text-muted">
            SHA-256 <span className="font-mono">{download.sha256}</span>
          </p>
        </>
      ) : (
        <p className="mt-5 text-[0.875rem] text-error">
          The download file was not generated. Run the build pipeline (npm run build:web) to package it.
        </p>
      )}
    </section>
  );
}
