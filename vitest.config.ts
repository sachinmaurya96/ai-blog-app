import path from 'node:path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: { '@': path.resolve(import.meta.dirname, 'apps/web/src') },
  },
  test: {
    include: ['tests/unit/**/*.test.ts', 'apps/newsletter/test/**/*.test.ts'],
    environment: 'node',
    // Fixture images are git-ignored build artefacts; create them before tests load fixtures.
    globalSetup: ['tests/unit/global-setup.ts'],
    // Unit tests never touch the network; fetch is stubbed where needed.
    restoreMocks: true,
  },
});
