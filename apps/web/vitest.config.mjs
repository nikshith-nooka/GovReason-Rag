import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    reporters: ['default', ['junit', { outputFile: 'reports/junit-unit.xml' }]],
    coverage: { provider: 'v8', include: ['cloudflare/*.js', 'src/lib/*.ts'], exclude: ['cloudflare/prepare.mjs'], reporter: ['text-summary', 'text', 'json-summary'], reportsDirectory: 'reports/coverage' },
  },
});
