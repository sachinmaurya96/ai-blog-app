// Flat config. Next.js rules (incl. jsx-a11y, react-hooks) apply to the web
// app; TypeScript rules apply everywhere. apps/cms has its own lint setup.
import js from '@eslint/js';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';
import globals from 'globals';
import tseslint from 'typescript-eslint';

const scope = (configs, files) => configs.map((c) => ({ ...c, files }));

export default [
  {
    ignores: [
      '**/node_modules/**',
      '**/.next/**',
      '**/out/**',
      '**/.wrangler/**',
      'apps/cms/**',
      'apps/web/next-env.d.ts',
      'apps/web/.generated/**',
      'reports/**',
      'playwright-report/**',
      'test-results/**',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  ...scope(nextVitals, ['apps/web/**/*.{ts,tsx,mjs}']),
  ...scope(nextTs, ['apps/web/**/*.{ts,tsx}']),
  {
    languageOptions: { globals: { ...globals.node } },
    rules: {
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
      '@typescript-eslint/consistent-type-imports': ['error', { fixStyle: 'inline-type-imports' }],
      'no-console': 'off',
    },
  },
  {
    files: ['apps/web/**/*.{ts,tsx,mjs}'],
    settings: { next: { rootDir: 'apps/web/' } },
    languageOptions: { globals: { ...globals.browser } },
    rules: {
      // Static export: plain anchors give full-page loads and need no router payloads.
      '@next/next/no-html-link-for-pages': 'off',
      'jsx-a11y/no-noninteractive-tabindex': ['error', { tags: ['pre'], roles: ['region'] }],
    },
  },
  {
    files: ['apps/newsletter/**/*.ts'],
    languageOptions: { globals: { ...globals.serviceworker } },
  },
];
