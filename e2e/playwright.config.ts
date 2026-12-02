import { defineConfig, devices } from '@playwright/test';
import { defineBddConfig } from 'playwright-bdd';

const testDir = defineBddConfig({
  features: '../docs/spec/*.feature',
  featuresRoot: '../docs/spec',
  steps: ['support/world.ts', 'steps/*.ts'],
  outputDir: '.features-gen',
});

export default defineConfig({
  testDir,
  timeout: 45_000,
  expect: { timeout: 10_000 },
  forbidOnly: true,
  retries: 0,
  reporter: [['list'], ['html', { open: 'never' }], ['./support/proof-reporter.ts']],
  use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 }, trace: 'retain-on-failure' },
  projects: [
    { name: 'spec', grepInvert: /@docker/, fullyParallel: true },
    { name: 'docker', grep: /@docker/, fullyParallel: false, workers: 1 },
  ],
});
