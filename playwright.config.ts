import { defineConfig } from '@playwright/test';

const SERVER_COMMAND = 'node build/CompositionRoot/ServerMain.js';
const DEMO_SERVER_PORT = 8429;
const OFFLINE_SERVER_PORT = 8430;
const WEB_SERVER_TIMEOUT_MS = 30000;

export default defineConfig({
  testDir: './test/functional',
  fullyParallel: true,
  workers: 4,
  reporter: 'list',
  use: {
    baseURL: `http://127.0.0.1:${DEMO_SERVER_PORT}`,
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
  webServer: [
    {
      command: SERVER_COMMAND,
      url: `http://127.0.0.1:${DEMO_SERVER_PORT}/`,
      env: {
        STARCONTROL_HOST: '127.0.0.1',
        STARCONTROL_PORT: String(DEMO_SERVER_PORT),
        STARCONTROL_SITE_DIR: 'dist/site',
        STARCONTROL_DEMO: '1',
      },
      reuseExistingServer: false,
      timeout: WEB_SERVER_TIMEOUT_MS,
    },
    {
      command: SERVER_COMMAND,
      url: `http://127.0.0.1:${OFFLINE_SERVER_PORT}/`,
      env: {
        STARCONTROL_HOST: '127.0.0.1',
        STARCONTROL_PORT: String(OFFLINE_SERVER_PORT),
        STARCONTROL_SITE_DIR: 'dist/site',
        STARCONTROL_GAME_PASSPHRASE: 'test-passphrase',
        STARCONTROL_GAME_PORT: '1',
      },
      reuseExistingServer: false,
      timeout: WEB_SERVER_TIMEOUT_MS,
    },
  ],
});
