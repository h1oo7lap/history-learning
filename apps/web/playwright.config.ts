import { defineConfig, devices } from '@playwright/test';
import { resolve } from 'node:path';

const artifactRoot = resolve('D:/history/A266g-browser-artifacts');

export default defineConfig({
  testDir: './e2e',
  testMatch: '**/*.e2e.ts',

  fullyParallel: false,
  workers: 1,
  retries: 0,
  forbidOnly: true,

  timeout: 60_000,

  expect: {
    timeout: 15_000,
  },

  outputDir: resolve(artifactRoot, 'test-results'),

  reporter: [
    ['list'],
    [
      'html',
      {
        outputFolder: resolve(artifactRoot, 'html-report'),
        open: 'never',
      },
    ],
  ],

  use: {
    baseURL: 'http://localhost:3002',

    actionTimeout: 15_000,
    navigationTimeout: 30_000,

    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
    video: 'retain-on-failure',
  },

  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'firefox',
      use: { ...devices['Desktop Firefox'] },
    },
    {
      name: 'webkit',
      use: { ...devices['Desktop Safari'] },
    },
  ],
});