import { defineConfig } from '@playwright/test';
import { DECK_SERVERS, layoutEntries } from './test/functional/support/deckServers.js';
import type { DeckServer } from './test/functional/support/deckServers.js';

const SERVER_COMMAND = 'node build/CompositionRoot/ServerMain.js';
const DEMO_SERVER_PORT = 8429;
const WEB_SERVER_TIMEOUT_MS = 30000;

function webServerEntry(server: DeckServer) {
  const { port, online, layout, layoutFile } = server;
  return {
    command: SERVER_COMMAND,
    url: `http://127.0.0.1:${port}/`,
    env: {
      STARCONTROL_HOST: '127.0.0.1',
      STARCONTROL_PORT: String(port),
      STARCONTROL_SITE_DIR: 'dist/site',
      STARCONTROL_LAYOUT: layout === null ? '' : layoutEntries(layout),
      STARCONTROL_LAYOUT_FILE: layoutFile,
      ...(online
        ? { STARCONTROL_DEMO: '1' }
        : { STARCONTROL_DEMO: '', STARCONTROL_GAME_PASSPHRASE: 'test-passphrase', STARCONTROL_GAME_PORT: '1' }),
    },
    reuseExistingServer: false,
    timeout: WEB_SERVER_TIMEOUT_MS,
  };
}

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
  webServer: DECK_SERVERS.map(webServerEntry),
});
