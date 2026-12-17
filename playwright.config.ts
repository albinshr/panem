import { defineConfig } from '@playwright/test';

const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? 'http://127.0.0.1:4181';

export default defineConfig({
  testDir: './tests/browser',
  outputDir: './tests/browser/.results',
  fullyParallel: true,
  workers: 3,
  use: {
    baseURL,
    browserName: 'chromium',
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
    // Most tests exercise the returning-reader atlas; the orientation spec removes this key.
    storageState: {
      cookies: [],
      origins: [{ origin: baseURL, localStorage: [{ name: 'panem-atlas-orientation-v1', value: 'dismissed' }] }],
    },
  },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1440, height: 900 } } },
    { name: 'mobile-360', use: { viewport: { width: 360, height: 800 }, isMobile: true, hasTouch: true } },
  ],
  webServer: process.env.PLAYWRIGHT_BASE_URL ? undefined : {
    // The build is a separate step: never silently test the dev server or rebuild stale output.
    command: 'npm run preview -- --host 127.0.0.1 --port 4181 --strictPort --bypass-lock',
    url: baseURL,
    reuseExistingServer: false,
  },
});
