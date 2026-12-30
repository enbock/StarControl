import { expect, test as base } from '@playwright/test';
import type { APIResponse, Page } from '@playwright/test';
import {
  SLOT_COUNT,
  VIEWPORTS,
  expectSnapshotShape,
  openDeck,
  readPageStructure,
  watchStateSocket,
} from './support/deckPage.js';
import { recordPageErrors } from './support/pageErrors.js';

const APP_NAME = 'StarControl';
const MANIFEST_PATH = '/manifest.webmanifest';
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
const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] as const;
const IHDR_TYPE_START = 12;
const IHDR_WIDTH_START = 16;
const IHDR_HEIGHT_START = 20;
const SETTINGS_BUTTON_NAME = 'Settings';
const PER_CHANNEL_TOLERANCE = 2;
const SAFE_CIRCLE_RATIO = 0.8;
const FULLY_OPAQUE_ALPHA = 255;
const TRANSPARENT_ALPHA = 0;

type ColourName = 'page' | 'contour' | 'tile' | 'cyan' | 'green' | 'amber';
type RgbColour = readonly [number, number, number];

const DECK_PALETTE: Record<ColourName, RgbColour> = {
  page: [0x1a, 0x23, 0x2d],
  contour: [0x26, 0x31, 0x3d],
  tile: [0x0e, 0x14, 0x1b],
  cyan: [0x4d, 0xb8, 0xff],
  green: [0x00, 0xe6, 0xb0],
  amber: [0xfa, 0xc8, 0x48],
};
const ANY_ICON_COLOURS: readonly ColourName[] = ['page', 'tile', 'cyan', 'green', 'amber'];

interface ManifestIcon {
  readonly src: string;
  readonly sizes: string;
  readonly type: string;
  readonly purpose: string;
}

interface WebManifest {
  readonly name: string;
  readonly short_name: string;
  readonly start_url: string;
  readonly scope: string;
  readonly display: string;
  readonly orientation: string;
  readonly background_color: string;
  readonly theme_color: string;
  readonly icons: readonly ManifestIcon[];
}

interface ManifestAnswer {
  readonly response: APIResponse;
  readonly manifest: WebManifest;
  readonly manifestUrl: URL;
}

interface PngHeader {
  readonly width: number;
  readonly height: number;
}

interface PixelProbeOptions {
  readonly source: string;
  readonly palette: Record<ColourName, RgbColour>;
  readonly blendColours: readonly RgbColour[];
  readonly tolerance: number;
  readonly safeCircleRatio: number;
}

interface IconPixelReport {
  readonly width: number;
  readonly height: number;
  readonly cornerAlpha: number;
  readonly minimumAlpha: number;
  readonly opaqueColourCounts: Readonly<Record<string, number>>;
  readonly outsideSafeCircleCount: number;
  readonly outsideSafeCircleBlendViolations: number;
}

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

async function requestManifest(page: Page): Promise<ManifestAnswer> {
  const response = await page.request.get(MANIFEST_PATH);
  expect(response.status()).toBe(OK_STATUS);
  return {
    response,
    manifest: JSON.parse(await response.text()) as WebManifest,
    manifestUrl: new URL(response.url()),
  };
}

function readPngHeader(bytes: Buffer): PngHeader {
  expect([...bytes.subarray(0, PNG_SIGNATURE.length)]).toEqual([...PNG_SIGNATURE]);
  expect(bytes.subarray(IHDR_TYPE_START, IHDR_WIDTH_START).toString('latin1')).toBe('IHDR');
  return {
    width: bytes.readUInt32BE(IHDR_WIDTH_START),
    height: bytes.readUInt32BE(IHDR_HEIGHT_START),
  };
}

function readIconPixels(page: Page, source: string): Promise<IconPixelReport> {
  const options: PixelProbeOptions = {
    source,
    palette: DECK_PALETTE,
    blendColours: [DECK_PALETTE.page, DECK_PALETTE.contour],
    tolerance: PER_CHANNEL_TOLERANCE,
    safeCircleRatio: SAFE_CIRCLE_RATIO,
  };
  return page.evaluate(async (probeOptions) => {
    const image = new Image();
    image.src = probeOptions.source;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (context === null) {
      throw new Error('The icon probe canvas has no 2d context.');
    }
    context.drawImage(image, 0, 0);
    const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
    const opaqueColourCounts: Record<string, number> = {};
    for (const name of Object.keys(probeOptions.palette)) {
      opaqueColourCounts[name] = 0;
    }
    let minimumAlpha = 255;
    for (let pixel = 0; pixel < canvas.width * canvas.height; pixel += 1) {
      const offset = pixel * 4;
      const alpha = data[offset + 3] ?? 0;
      minimumAlpha = Math.min(minimumAlpha, alpha);
      if (alpha !== 255) {
        continue;
      }
      for (const [name, colour] of Object.entries(probeOptions.palette)) {
        const matches =
          Math.abs((data[offset] ?? 0) - colour[0]) <= probeOptions.tolerance &&
          Math.abs((data[offset + 1] ?? 0) - colour[1]) <= probeOptions.tolerance &&
          Math.abs((data[offset + 2] ?? 0) - colour[2]) <= probeOptions.tolerance;
        if (matches) {
          opaqueColourCounts[name] = (opaqueColourCounts[name] ?? 0) + 1;
        }
      }
    }
    const centre = canvas.width / 2;
    const safeRadius = centre * probeOptions.safeCircleRatio;
    let outsideSafeCircleCount = 0;
    let outsideSafeCircleBlendViolations = 0;
    for (let y = 0; y < canvas.height; y += 1) {
      for (let x = 0; x < canvas.width; x += 1) {
        if (Math.hypot(x + 0.5 - centre, y + 0.5 - centre) <= safeRadius) {
          continue;
        }
        outsideSafeCircleCount += 1;
        const offset = (y * canvas.width + x) * 4;
        let liesOnBlend = true;
        for (let channel = 0; channel < 3; channel += 1) {
          const first = probeOptions.blendColours[0]?.[channel] ?? 0;
          const second = probeOptions.blendColours[1]?.[channel] ?? 0;
          const low = Math.min(first, second) - probeOptions.tolerance;
          const high = Math.max(first, second) + probeOptions.tolerance;
          const value = data[offset + channel] ?? 0;
          if (value < low || value > high) {
            liesOnBlend = false;
            break;
          }
        }
        if (!liesOnBlend) {
          outsideSafeCircleBlendViolations += 1;
        }
      }
    }
    return {
      width: canvas.width,
      height: canvas.height,
      cornerAlpha: data[3] ?? 0,
      minimumAlpha,
      opaqueColourCounts,
      outsideSafeCircleCount,
      outsideSafeCircleBlendViolations,
    };
  }, options);
}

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
      expect(structure.imagery).toEqual([{ tag: 'svg', inSettingsButton: true }]);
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
