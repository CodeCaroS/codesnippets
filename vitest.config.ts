import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    projects: ['shared', 'server', 'client', 'e2e'],
    coverage: {
      provider: 'v8',
      include: ['{server,client,shared}/src/**/*.{ts,tsx}'],
      exclude: ['**/*.test.{ts,tsx}', '**/test/**', 'client/src/main.tsx', 'server/src/index.ts'],
      reporter: ['text-summary', 'html'],
      reportsDirectory: 'reports/coverage',
      // Screens are proven by the executable specification; this guards the fast tests.
      thresholds: { statements: 84, branches: 80, functions: 77, lines: 85 },
    },
  },
});
