import { expect, test as base } from '@playwright/test';
import {
  ANY_ICON_COLOURS,
  MANIFEST_PATH,
  SLOT_COUNT,
  VIEWPORTS,
  expectSnapshotShape,
  openDeck,
  readIconPixels,
  readPageStructure,
  readPngHeader,
  requestManifest,
  watchStateSocket,
} from './support/deckPage.js';
import { recordPageErrors } from './support/pageErrors.js';

const APP_NAME = 'StarControl';
const MANIFEST_MEDIA_TYPE = 'application/manifest+json';
const PNG_MEDIA_TYPE = 'image/png';
const MARKDOWN_MEDIA_TYPE = 'text/markdown; charset=utf-8';
const APP_ICON_PATH_PREFIX = '/app-icons/';
const ICON_LICENCE_PATH = '/app-icons/LICENSE.md';
const OWN_WORK_STATEMENT = 'own work of this project';
const OK_STATUS = 200;
const DISPLAY_MODE = 'fullscreen';
const ORIENTATION = 'landscape';
const DECK_PAGE_COLOUR = '#1a232d';
const ICON_PURPOSES = ['any', 'maskable'] as const;
const MASKABLE_PURPOSE = 'maskable';
const REQUIRED_ICONS = [
  { sizes: '192x192', purpose: 'any' },
  { sizes: '512x512', purpose: 'any' },
  { sizes: '512x512', purpose: 'maskable' },
] as const;
const SETTINGS_BUTTON_NAME = 'Settings';
const FULLY_OPAQUE_ALPHA = 255;
const TRANSPARENT_ALPHA = 0;

const test = base.extend<{ pageErrors: string[] }>({
  pageErrors: [
    async ({ page }, use) => {
      const pageErrors = recordPageErrors(page);
      await use(pageErrors);
      expect(pageErrors).toEqual([]);
    },
    { auto: true },
  ],
});

for (const viewport of VIEWPORTS) {
  test.describe(viewport.name, () => {
    test.use({ viewport: viewport.size });

    test('serves the manifest with the manifest media type and the install fields', async ({
      page,
    }) => {
      const { response, manifest, manifestUrl } = await requestManifest(page);
      expect(response.headers()['content-type']).toBe(MANIFEST_MEDIA_TYPE);
      expect(manifest.name).toBe(APP_NAME);
      expect(manifest.short_name).toBe(APP_NAME);
      const siteRoot = new URL('/', manifestUrl);
      const startUrl = new URL(manifest.start_url, manifestUrl);
      const scopeUrl = new URL(manifest.scope, manifestUrl);
      expect(startUrl.origin).toBe(manifestUrl.origin);
      expect(scopeUrl.origin).toBe(manifestUrl.origin);
      expect(scopeUrl.pathname).toBe(siteRoot.pathname);
      expect(startUrl.pathname).toBe(siteRoot.pathname);
      expect(startUrl.pathname.startsWith(scopeUrl.pathname)).toBe(true);
      expect(manifest.display).toBe(DISPLAY_MODE);
      expect(manifest.orientation).toBe(ORIENTATION);
      expect(manifest.background_color).toBe(DECK_PAGE_COLOUR);
      expect(manifest.theme_color).toBe(DECK_PAGE_COLOUR);
      expect(manifest.icons.length).toBeGreaterThan(0);
      for (const icon of manifest.icons) {
        expect(icon.type, icon.src).toBe(PNG_MEDIA_TYPE);
        expect(ICON_PURPOSES, icon.src).toContain(icon.purpose);
      }
    });

    test('serves every listed icon as a PNG with its declared pixel size', async ({ page }) => {
      const { manifest, manifestUrl } = await requestManifest(page);
      for (const icon of manifest.icons) {
        const iconUrl = new URL(icon.src, manifestUrl);
        expect(iconUrl.origin, icon.src).toBe(manifestUrl.origin);
        expect(iconUrl.pathname.startsWith(APP_ICON_PATH_PREFIX), icon.src).toBe(true);
        const iconResponse = await page.request.get(iconUrl.href);
        expect(iconResponse.status(), icon.src).toBe(OK_STATUS);
        expect(iconResponse.headers()['content-type'], icon.src).toBe(PNG_MEDIA_TYPE);
        const header = readPngHeader(await iconResponse.body());
        expect(`${header.width}x${header.height}`, icon.src).toBe(icon.sizes);
      }
      const declaredIcons = manifest.icons.map((icon) => ({
        sizes: icon.sizes,
        purpose: icon.purpose,
      }));
      for (const requiredIcon of REQUIRED_ICONS) {
        expect(declaredIcons).toContainEqual({
          sizes: requiredIcon.sizes,
          purpose: requiredIcon.purpose,
        });
      }
    });

    test('links the manifest and the theme colour in the page head and leaves the deck unchanged', async ({
      page,
    }) => {
      const firstSnapshotWatch = watchStateSocket(page);
      await openDeck(page);
      const head = await page.evaluate(() => ({
        manifestHrefs: Array.from(document.head.querySelectorAll('link[rel="manifest"]')).map(
          (link) => link.getAttribute('href'),
        ),
        themeColours: Array.from(document.head.querySelectorAll('meta[name="theme-color"]')).map(
          (meta) => meta.getAttribute('content'),
        ),
      }));
      expect(head.manifestHrefs).toEqual([MANIFEST_PATH]);
      expect(head.themeColours).toEqual([DECK_PAGE_COLOUR]);

      await expect(page.locator('deck-page')).toBeVisible();
      await expect(page.locator('deck-slot')).toHaveCount(SLOT_COUNT);
      await expect(page.getByRole('button', { name: SETTINGS_BUTTON_NAME })).toBeVisible();
      expectSnapshotShape(await firstSnapshotWatch.firstSnapshot);

      const metrics = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        scrollHeight: document.documentElement.scrollHeight,
        innerWidth: window.innerWidth,
        innerHeight: window.innerHeight,
      }));
      expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.innerWidth);
      expect(metrics.scrollHeight).toBeLessThanOrEqual(metrics.innerHeight);

      const structure = await readPageStructure(page);
      expect(structure.texts).toEqual([]);
      expect(structure.imagery).toEqual([
        { tag: 'svg', inSettingsButton: false },
        { tag: 'svg', inSettingsButton: true },
      ]);
    });

    test('ships own-art icons in the deck palette and a licence note', async ({ page }) => {
      const licence = await page.request.get(ICON_LICENCE_PATH);
      expect(licence.status()).toBe(OK_STATUS);
      expect(licence.headers()['content-type']).toBe(MARKDOWN_MEDIA_TYPE);
      expect(await licence.text()).toContain(OWN_WORK_STATEMENT);

      const { manifest } = await requestManifest(page);
      await openDeck(page);
      for (const icon of manifest.icons) {
        const report = await readIconPixels(page, icon.src);
        expect(`${report.width}x${report.height}`, icon.src).toBe(icon.sizes);
        if (icon.purpose === MASKABLE_PURPOSE) {
          expect(report.minimumAlpha, icon.src).toBe(FULLY_OPAQUE_ALPHA);
          expect(report.outsideSafeCircleCount, icon.src).toBeGreaterThan(0);
          expect(report.outsideSafeCircleBlendViolations, icon.src).toBe(0);
        } else {
          expect(report.cornerAlpha, icon.src).toBe(TRANSPARENT_ALPHA);
          for (const colourName of ANY_ICON_COLOURS) {
            expect(
              report.opaqueColourCounts[colourName] ?? 0,
              `${icon.src} ${colourName}`,
            ).toBeGreaterThan(0);
          }
        }
      }
    });
  });
}

test.describe('serving', () => {
  test('serves the page and the manifest from the real server without fetching the manifest on load', async ({
    page,
  }) => {
    const requestedUrls: string[] = [];
    page.on('request', (request) => requestedUrls.push(request.url()));
    await openDeck(page);
    const deckOrigin = new URL(page.url()).origin;
    expect(requestedUrls.length).toBeGreaterThan(0);
    expect(requestedUrls.filter((url) => new URL(url).origin !== deckOrigin)).toEqual([]);
    expect(requestedUrls.filter((url) => new URL(url).pathname === MANIFEST_PATH)).toEqual([]);
    const manifestResponse = await page.request.get(MANIFEST_PATH);
    expect(manifestResponse.status()).toBe(OK_STATUS);
    expect(new URL(manifestResponse.url()).origin).toBe(deckOrigin);
  });
});
