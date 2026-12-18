import { defineConfig } from '@playwright/test';
const baseURL = 'http://127.0.0.1:3217';
export default defineConfig({
  testDir: './e2e',
  workers: 1,
  timeout: 60000,
  use: { baseURL, channel: process.env.PW_CHANNEL, serviceWorkers: 'block' },
  projects: [
    {
      name: 'mobile',
      use: {
        viewport: { width: 360, height: 780 },
        isMobile: true,
        hasTouch: true,
      },
    },
    { name: 'desktop', use: { viewport: { width: 1280, height: 800 } } },
  ],
  webServer: [
    {
      command: 'node e2e/home-api.mjs',
      url: 'http://127.0.0.1:3218/api/v1/promotions',
    },
    {
      command:
        'node node_modules/next/dist/bin/next dev --hostname 127.0.0.1 --port 3217',
      url: baseURL + '/carrito',
      timeout: 120000,
      env: {
        API_ORIGIN: 'http://127.0.0.1:3218',
        NEXT_TELEMETRY_DISABLED: '1',
      },
    },
  ],
});
