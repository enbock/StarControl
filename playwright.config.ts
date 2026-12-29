import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './test/functional',
  fullyParallel: true,
  workers: 4,
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:8429',
    viewport: { width: 2700, height: 1224 },
    hasTouch: true,
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { browserName: 'chromium' },
    },
  ],
  webServer: {
    command: 'node build/CompositionRoot/ServerMain.js',
    url: 'http://127.0.0.1:8429/',
    env: {
      STARCONTROL_HOST: '127.0.0.1',
      STARCONTROL_PORT: '8429',
      STARCONTROL_SITE_DIR: 'dist/site',
      STARCONTROL_DEMO: '1',
    },
    reuseExistingServer: false,
    timeout: 30000,
  },
});
