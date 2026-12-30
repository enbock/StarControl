import { expect, test as base } from '@playwright/test';
import type { Page } from '@playwright/test';
import { openDeck, VIEWPORTS } from './support/deckPage.js';
import { BROWSER_ARGS, openDeckViewHarness } from './support/deckViewPage.js';
import { recordPageErrors } from './support/pageErrors.js';

const FONT_FAMILY = 'Saira Condensed';
const FALLBACK_FAMILY = 'sans-serif';
const LIGHT_WEIGHT = '300';
const BOLD_WEIGHT = '700';
const LIGHT_FILE = 'SairaCondensed-Light.ttf';
const BOLD_FILE = 'SairaCondensed-Bold.ttf';
const FONT_PATH_PREFIX = '/fonts/';
const LICENCE_PATH = '/fonts/OFL.txt';
const FONT_CONTENT_TYPE = 'font/ttf';
const LICENCE_CONTENT_TYPE = 'text/plain; charset=utf-8';
const LICENCE_MARKER = 'SIL Open Font License';
const GET_METHOD = 'GET';
const OK_STATUS = 200;
const PROBE_TEXT = 'QUANTUM NAVIGATION 0123456789';
const FONT_BOX_PROBE_SIZE_PX = 32;
const FONT_BOX_MIN_PX = 30;
const FONT_BOX_MAX_PX = 33;

interface FontFaceReport {
  readonly family: string;
  readonly weight: string;
  readonly status: string;
}

interface AnswerRecord {
  readonly method: string;
  readonly pathname: string;
  readonly status: number;
  readonly contentType: string;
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

test.use({ launchOptions: { args: BROWSER_ARGS } });

function faceStatusesOf(faces: readonly FontFaceReport[]): Record<string, string> {
  return Object.fromEntries(
    faces
      .filter((face) => face.family === FONT_FAMILY)
      .map((face) => [face.weight, face.status]),
  );
}

function readFaces(page: Page): Promise<FontFaceReport[]> {
  return page.evaluate(() =>
    Array.from(document.fonts).map((face) => ({
      family: face.family,
      weight: face.weight,
      status: face.status,
    })),
  );
}

for (const viewport of VIEWPORTS) {
  test.describe(viewport.name, () => {
    test.use({ viewport: viewport.size });

    test('loads both Saira Condensed faces on the deck page and renders with them', async ({
      page,
    }) => {
      await openDeck(page);
      const probe = await page.evaluate(
        ({ family, fallbackFamily, text, lightWeight, boldWeight, probeSizePx }) => {
          const measure = (font: string): TextMetrics => {
            const context = document.createElement('canvas').getContext('2d');
            if (context === null) {
              throw new Error('The canvas probe has no 2d context.');
            }
            context.font = font;
            return context.measureText(text);
          };
          const fontBoxOf = (weight: string): number => {
            const metrics = measure(`${weight} ${probeSizePx}px "${family}"`);
            return metrics.fontBoundingBoxAscent + metrics.fontBoundingBoxDescent;
          };
          return {
            faces: Array.from(document.fonts).map((face) => ({
              family: face.family,
              weight: face.weight,
              status: face.status,
            })),
            bodyFamily: getComputedStyle(document.body).fontFamily,
            lightWidth: measure(`${lightWeight} 64px "${family}"`).width,
            lightFallbackWidth: measure(`${lightWeight} 64px ${fallbackFamily}`).width,
            boldWidth: measure(`${boldWeight} 64px "${family}"`).width,
            boldFallbackWidth: measure(`${boldWeight} 64px ${fallbackFamily}`).width,
            lightFontBox: fontBoxOf(lightWeight),
            boldFontBox: fontBoxOf(boldWeight),
          };
        },
        {
          family: FONT_FAMILY,
          fallbackFamily: FALLBACK_FAMILY,
          text: PROBE_TEXT,
          lightWeight: LIGHT_WEIGHT,
          boldWeight: BOLD_WEIGHT,
          probeSizePx: FONT_BOX_PROBE_SIZE_PX,
        },
      );

      expect(faceStatusesOf(probe.faces)).toEqual({
        [LIGHT_WEIGHT]: 'loaded',
        [BOLD_WEIGHT]: 'loaded',
      });
      expect(probe.bodyFamily.startsWith(`"${FONT_FAMILY}"`)).toBe(true);
      expect(probe.lightWidth).not.toBe(probe.lightFallbackWidth);
      expect(probe.boldWidth).not.toBe(probe.boldFallbackWidth);
      expect(probe.lightFontBox).toBeGreaterThanOrEqual(FONT_BOX_MIN_PX);
      expect(probe.lightFontBox).toBeLessThanOrEqual(FONT_BOX_MAX_PX);
      expect(probe.boldFontBox).toBeGreaterThanOrEqual(FONT_BOX_MIN_PX);
      expect(probe.boldFontBox).toBeLessThanOrEqual(FONT_BOX_MAX_PX);
    });

    test('serves both fonts and the licence from the deck origin with their content types', async ({
      page,
    }) => {
      const requestedUrls: string[] = [];
      const answers: AnswerRecord[] = [];
      page.on('request', (request) => {
        requestedUrls.push(request.url());
      });
      page.on('response', (response) => {
        answers.push({
          method: response.request().method(),
          pathname: new URL(response.url()).pathname,
          status: response.status(),
          contentType: response.headers()['content-type'] ?? '',
        });
      });

      await openDeck(page);

      const deckOrigin = new URL(page.url()).origin;
      expect(requestedUrls.filter((url) => new URL(url).origin !== deckOrigin)).toEqual([]);
      for (const fontFile of [LIGHT_FILE, BOLD_FILE]) {
        const pathname = `${FONT_PATH_PREFIX}${fontFile}`;
        expect(answers).toContainEqual({
          method: GET_METHOD,
          pathname,
          status: OK_STATUS,
          contentType: FONT_CONTENT_TYPE,
        });
      }
      const licence = await page.request.get(LICENCE_PATH);
      expect(licence.status()).toBe(OK_STATUS);
      expect(licence.headers()['content-type']).toBe(LICENCE_CONTENT_TYPE);
      expect(await licence.text()).toContain(LICENCE_MARKER);
    });

    test('serves both fonts through the harness font route and loads both faces', async ({
      page,
    }) => {
      const harness = await openDeckViewHarness(page);

      await expect.poll(() => harness.servedFonts).toContain(LIGHT_FILE);
      await expect.poll(() => harness.servedFonts).toContain(BOLD_FILE);
      expect(faceStatusesOf(await readFaces(page))).toEqual({
        [LIGHT_WEIGHT]: 'loaded',
        [BOLD_WEIGHT]: 'loaded',
      });
    });
  });
}
