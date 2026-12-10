import { defineConfig, devices } from '@playwright/test';

const port = process.env.PORT || 4317;
const base = `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: '.',
  testMatch: '*.spec.mjs',
  reporter: 'list',
  // @external tests need network: run them with --grep @external
  grepInvert: process.argv.some((a) => a.includes('@external')) ? undefined : /@external/,
  use: { baseURL: base, locale: 'hu-HU' },
  webServer: { command: 'node serve.mjs', url: base, reuseExistingServer: false },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
});
