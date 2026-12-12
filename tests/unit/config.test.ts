import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { adsTxtLine, colors, contrastPairs, contrastRatio, parsePublicEnv, PublicEnvError } from '@promptlab/config';
import { buildCsp } from '../../scripts/lib/headers';

const prod = {
  NEXT_PUBLIC_DEPLOY_ENV: 'production',
  NEXT_PUBLIC_SITE_URL: 'https://prompts.example.org',
};

describe('parsePublicEnv', () => {
  it('defaults to a safe, non-indexable development build with every integration off', () => {
    const env = parsePublicEnv({});
    expect(env).toMatchObject({
      deployEnv: 'development',
      indexable: false,
      newsletter: { mode: 'off' },
      ads: { mode: 'off', approved: false },
      analytics: { gaId: undefined },
    });
  });

  it('refuses production builds with a placeholder or non-https origin', () => {
    expect(() => parsePublicEnv({ NEXT_PUBLIC_DEPLOY_ENV: 'production' })).toThrow(PublicEnvError);
    expect(() => parsePublicEnv({ ...prod, NEXT_PUBLIC_SITE_URL: 'http://prompts.example.org' })).toThrow(/https/);
  });

  it('never builds fixtures as production', () => {
    expect(() => parsePublicEnv({ ...prod, NEXT_PUBLIC_CONTENT_MODE: 'fixtures' })).toThrow(/Fixture/);
  });

  it('is indexable only for real production content on a real host', () => {
    expect(parsePublicEnv(prod).indexable).toBe(true);
    expect(parsePublicEnv({ ...prod, NEXT_PUBLIC_DEPLOY_ENV: 'preview' }).indexable).toBe(false);
  });

  it('gates live ads behind approval, a valid ID, production and a CMP', () => {
    const ads = { NEXT_PUBLIC_ADS_MODE: 'live', NEXT_PUBLIC_ADSENSE_ID: 'ca-pub-1234567890123456' };
    expect(() => parsePublicEnv({ ...prod, ...ads })).toThrow(/APPROVED/);
    expect(() => parsePublicEnv({ ...prod, ...ads, NEXT_PUBLIC_ADS_APPROVED: 'true', NEXT_PUBLIC_CONSENT_MODE: 'basic' })).toThrow(/CMP/);
    expect(() => parsePublicEnv({ ...ads, NEXT_PUBLIC_ADS_APPROVED: 'true' })).toThrow(/production/);
    expect(() => parsePublicEnv({ ...prod, NEXT_PUBLIC_ADS_MODE: 'verify', NEXT_PUBLIC_ADSENSE_ID: 'pub-123' })).toThrow();
    expect(parsePublicEnv({ ...prod, ...ads, NEXT_PUBLIC_ADS_APPROVED: 'true' }).ads.mode).toBe('live');
  });

  it('never enables analytics outside production', () => {
    expect(parsePublicEnv({ NEXT_PUBLIC_GA_ID: 'G-ABC1234567' }).analytics.gaId).toBeUndefined();
    expect(parsePublicEnv({ ...prod, NEXT_PUBLIC_GA_ID: 'G-ABC1234567' }).analytics.gaId).toBe('G-ABC1234567');
    expect(() => parsePublicEnv({ NEXT_PUBLIC_GA_ID: 'UA-1' })).toThrow();
  });

  it('requires https, an API URL and Turnstile for production newsletter sign-ups', () => {
    expect(() => parsePublicEnv({ NEXT_PUBLIC_NEWSLETTER_MODE: 'worker' })).toThrow(/API_URL/);
    expect(() =>
      parsePublicEnv({ ...prod, NEXT_PUBLIC_NEWSLETTER_MODE: 'worker', NEXT_PUBLIC_NEWSLETTER_API_URL: 'https://api.example.org' }),
    ).toThrow(/TURNSTILE/);
  });
});

describe('ads.txt', () => {
  it('uses Google’s documented record and rejects invalid IDs', () => {
    expect(adsTxtLine('ca-pub-1234567890123456')).toBe('google.com, pub-1234567890123456, DIRECT, f08c47fec0942fa0');
    expect(() => adsTxtLine('ca-pub-123')).toThrow();
  });
});

describe('CSP', () => {
  it('opens no third-party origins when integrations are off', () => {
    const csp = buildCsp(parsePublicEnv({}));
    expect(csp).not.toMatch(/google|doubleclick|challenges\.cloudflare/);
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("frame-ancestors 'none'");
  });

  it('adds only the newsletter API and Turnstile when the newsletter is on', () => {
    const csp = buildCsp(
      parsePublicEnv({
        NEXT_PUBLIC_NEWSLETTER_MODE: 'worker',
        NEXT_PUBLIC_NEWSLETTER_API_URL: 'http://localhost:8787',
        NEXT_PUBLIC_TURNSTILE_SITE_KEY: '1x00000000000000000000AA',
      }),
    );
    expect(csp).toContain('connect-src \'self\' http://localhost:8787');
    expect(csp).toContain('https://challenges.cloudflare.com');
    expect(csp).not.toMatch(/google/);
  });
});

describe('design tokens', () => {
  const css = fs.readFileSync(path.join(import.meta.dirname, '../../apps/web/src/app/globals.css'), 'utf8');
  const cssVar = (name: string) => new RegExp(`--color-${name}:\\s*(#[0-9a-f]{6})`, 'i').exec(css)?.[1]?.toLowerCase();

  it('globals.css mirrors the design-system tokens', () => {
    const map: Record<keyof typeof colors, string> = {
      background: 'paper',
      surface: 'surface',
      ink: 'ink',
      muted: 'muted',
      accent: 'accent',
      accentHover: 'accent-hover',
      line: 'line',
      error: 'error',
      focus: 'focus',
    };
    for (const [token, varName] of Object.entries(map)) {
      expect(cssVar(varName), token).toBe(colors[token as keyof typeof colors].toLowerCase());
    }
  });

  it('meets WCAG contrast for every text/UI pair used', () => {
    for (const p of contrastPairs) {
      expect(contrastRatio(colors[p.fg], colors[p.bg]), `${p.fg} on ${p.bg} (${p.use})`).toBeGreaterThanOrEqual(p.min);
    }
    // Extra tokens: muted text on quiet blocks, form borders as UI components.
    expect(contrastRatio(colors.muted, cssVar('wash')!)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(colors.muted, cssVar('tint')!)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(cssVar('field')!, colors.background)).toBeGreaterThanOrEqual(3);
    expect(contrastRatio(cssVar('field')!, colors.surface)).toBeGreaterThanOrEqual(3);
  });
});
