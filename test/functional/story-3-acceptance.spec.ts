import { expect, test as base } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { compositeOver, contrastRatio, parseRgbColor, withOpacity } from './support/contrast.js';
import { SLOT_COUNT, VIEWPORTS } from './support/deckPage.js';
import {
  ACTION_WARNING_TAG,
  BROWSER_ARGS,
  BUTTON_FACE_CAPTION_TAG,
  BUTTON_FACE_VALUE_TAG,
  BUTTON_SLOT_STATE,
  BUTTON_TYPE_ATTRIBUTE,
  DATA_STATE_ATTRIBUTE,
  DECK_PAGE_TAG,
  DECK_PICKER_TAG,
  EDIT_MODE_ATTRIBUTE,
  EDIT_MODE_ON_VALUE,
  EMPTY_SLOT_STATE,
  FIRST_SLOT_INDEX,
  NEGATIVE_SETTLE_MS,
  OFFLINE_BANNER_TAG,
  OFFLINE_SLOT_STATE,
  PICKER_OPTIONS_TAG,
  QDRIVE_CAPTION,
  QUANTUM_TRAVEL_TYPE,
  SECOND_SLOT_INDEX,
  activeElementInSlot,
  anyActiveElementInSlot,
  enterEditMode,
  leaveEditMode,
  mockActionEndpoint,
  mockLayoutEndpoint,
  openDeckViewHarness,
  openPickerForSlot,
  readProbeCounts,
  slotAt,
  slotsWith,
} from './support/deckViewPage.js';
import { recordPageErrors } from './support/pageErrors.js';
import { offlineStateSnapshot, onlineStateSnapshot } from './support/stateSnapshots.js';

const STUB_PROBE_TYPE = 'stub-probe';
const UNREGISTERED_TYPE = 'not-registered';
const THIRD_SLOT_INDEX = 2;
const STUB_PROBE_CAPTION = 'STUB';
const OFFLINE_BANNER_WORD = 'OFFLINE';
const OFFLINE_BANNER_TEXT = `${STUB_PROBE_CAPTION} ${OFFLINE_BANNER_WORD}`;
const ACCEPTED_OUTCOME_BODY = '{"status":"accepted"}';
const STUB_VALUE_SELECTOR = '[data-stub-value]';
const HIGH_HYDROGEN_FUEL = 0.9;
const LOW_HYDROGEN_FUEL = 0.5;
const MIN_BANNER_FONT_PX = 18.66;
const MIN_BANNER_FONT_WEIGHT = 700;
const MIN_BANNER_CONTRAST = 3;
const MIN_CAPTION_CONTRAST = 4.5;
const MUTATION_QUIET_MS = 700;
const DECK_MARKER = 'alive';
const SLOT_STATE_VALUES = [EMPTY_SLOT_STATE, BUTTON_SLOT_STATE, OFFLINE_SLOT_STATE];

interface BannerTextReport {
  readonly text: string;
  readonly fontSizePx: number;
  readonly fontWeight: number;
  readonly whiteSpace: string;
  readonly lineCount: number;
  readonly textInsideSlot: boolean;
  readonly color: string;
}

interface BannerReport {
  readonly word: BannerTextReport;
  readonly caption: BannerTextReport;
  readonly slotOpacity: number;
  readonly slotBackground: string;
  readonly pageBackground: string;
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

for (const viewport of VIEWPORTS) {
  test.describe(viewport.name, () => {
    test.use({ viewport: viewport.size });

    test('AC 1: an offline snapshot turns the mounted button into a dimmed OFFLINE banner without a value', async ({
      page,
    }) => {
      const harness = await openDeckViewHarness(page);
      const slots = slotsWith(FIRST_SLOT_INDEX, STUB_PROBE_TYPE);
      await harness.send(
        onlineStateSnapshot({ revision: 1, slots, hydrogenFuel: HIGH_HYDROGEN_FUEL }),
      );

      const slot = slotAt(page, FIRST_SLOT_INDEX);
      await expect(slot).toHaveAttribute(DATA_STATE_ATTRIBUTE, BUTTON_SLOT_STATE);
      await expect(slot.locator('button')).toContainText('0.9');
      expect(await readProbeCounts(page)).toEqual({ creates: 1, updates: 1, destroys: 0, clicks: 0 });

      await harness.send(offlineStateSnapshot({ revision: 2, slots }));

      await expect(slot).toHaveAttribute(DATA_STATE_ATTRIBUTE, OFFLINE_SLOT_STATE);
      await expectOfflineBanner(slot);
      await expect(slot.locator('deck-button')).toHaveCount(0);
      await expect(slot).toContainText(OFFLINE_BANNER_TEXT);
      await expect(slot).not.toContainText(String(HIGH_HYDROGEN_FUEL));
      const dimmed = await readSlotOpacity(slot);
      expect(dimmed.opacity).toBeLessThan(1);
      expect(dimmed.opacity).toBeCloseTo(dimmed.offlineOpacityVariable, 5);
      expect(await readProbeCounts(page)).toEqual({ creates: 1, updates: 1, destroys: 1, clicks: 0 });

      const firstBanner = await slot.locator(OFFLINE_BANNER_TAG).elementHandle();
      if (firstBanner === null) {
        throw new Error('The offline slot has no banner element.');
      }
      await harness.send(offlineStateSnapshot({ revision: 3, slots }));
      await expect
        .poll(() => firstBanner.evaluate((banner) => banner.isConnected))
        .toBe(false);
      await expect(slot.locator(OFFLINE_BANNER_TAG)).toHaveCount(1);
      expect(await readProbeCounts(page)).toEqual({ creates: 1, updates: 1, destroys: 1, clicks: 0 });
    });

    test('AC 1: a cold-start offline snapshot shows the banner without creating a plugin, and the first online snapshot mounts it', async ({
      page,
    }) => {
      const harness = await openDeckViewHarness(page);
      const slots = slotsWith(FIRST_SLOT_INDEX, STUB_PROBE_TYPE);
      await harness.send(offlineStateSnapshot({ revision: 1, slots }));

      const slot = slotAt(page, FIRST_SLOT_INDEX);
      await expect(slot).toHaveAttribute(DATA_STATE_ATTRIBUTE, OFFLINE_SLOT_STATE);
      await expect(slot.locator(OFFLINE_BANNER_TAG)).toBeVisible();
      await expectOfflineBanner(slot);
      await expect(slot.locator('deck-button')).toHaveCount(0);
      expect(await readProbeCounts(page)).toEqual({ creates: 0, updates: 0, destroys: 0, clicks: 0 });

      await harness.send(
        onlineStateSnapshot({ revision: 2, slots, hydrogenFuel: HIGH_HYDROGEN_FUEL }),
      );
      await expect(slot).toHaveAttribute(DATA_STATE_ATTRIBUTE, BUTTON_SLOT_STATE);
      await expect(slot.locator(OFFLINE_BANNER_TAG)).toHaveCount(0);
      await expect(slot.locator('button')).toContainText('0.9');
      expect(await readProbeCounts(page)).toEqual({ creates: 1, updates: 1, destroys: 0, clicks: 0 });
    });

    test('AC 1: the OFFLINE word is large bold single-line text at 3:1 contrast and the caption reaches 4.5:1', async ({
      page,
    }) => {
      const harness = await openDeckViewHarness(page);
      await harness.send(
        offlineStateSnapshot({ revision: 1, slots: slotsWith(FIRST_SLOT_INDEX, STUB_PROBE_TYPE) }),
      );
      const slot = slotAt(page, FIRST_SLOT_INDEX);
      await expect(slot.locator(OFFLINE_BANNER_TAG)).toBeVisible();

      const report = await readBannerReport(slot);
      expect(report.word.fontSizePx).toBeGreaterThanOrEqual(MIN_BANNER_FONT_PX);
      expect(report.word.fontWeight).toBeGreaterThanOrEqual(MIN_BANNER_FONT_WEIGHT);
      expect(report.word.whiteSpace).toBe('nowrap');
      expect(report.word.lineCount).toBe(1);
      expect(report.word.textInsideSlot).toBe(true);
      expect(compositedContrast(report.word.color, report)).toBeGreaterThanOrEqual(
        MIN_BANNER_CONTRAST,
      );

      expect(report.caption.text).toBe(STUB_PROBE_CAPTION);
      expect(report.caption.textInsideSlot).toBe(true);
      expect(compositedContrast(report.caption.color, report)).toBeGreaterThanOrEqual(
        MIN_CAPTION_CONTRAST,
      );
    });

    test('AC 2: tapping or clicking an offline slot sends nothing and moves no focus into a slot', async ({
      page,
    }) => {
      const harness = await openDeckViewHarness(page);
      const slots = slotsWith(FIRST_SLOT_INDEX, STUB_PROBE_TYPE);
      await harness.send(onlineStateSnapshot({ revision: 1, slots }));
      const offlineSlot = slotAt(page, FIRST_SLOT_INDEX);
      await expect(offlineSlot.locator('button')).toContainText('STUB');

      await harness.send(offlineStateSnapshot({ revision: 2, slots }));
      await expect(offlineSlot).toHaveAttribute(DATA_STATE_ATTRIBUTE, OFFLINE_SLOT_STATE);
      await expect(offlineSlot.locator(OFFLINE_BANNER_TAG)).toHaveCount(1);

      await setDeckMarker(page, DECK_MARKER);
      const urlBefore = page.url();
      const requests: string[] = [];
      page.on('request', (request) => requests.push(`${request.method()} ${request.url()}`));
      const emptySlot = slotAt(page, SECOND_SLOT_INDEX);
      const settingsButton = page.getByRole('button', { name: 'Settings' });

      await offlineSlot.tap();
      await offlineSlot.click();
      await emptySlot.tap();
      await emptySlot.click();
      await settingsButton.tap();
      await settingsButton.click();
      await page.keyboard.press('Tab');

      expect(await readProbeCounts(page)).toEqual({ creates: 1, updates: 1, destroys: 1, clicks: 0 });
      expect(requests).toEqual([]);
      expect(page.url()).toBe(urlBefore);
      expect(await readDeckMarker(page)).toBe(DECK_MARKER);
      expect(await activeElementInSlot(page, FIRST_SLOT_INDEX)).toBe(false);
      expect(await anyActiveElementInSlot(page)).toBe(false);
    });

    test('AC 3: empty placeholders stay placeholders without a banner offline and online', async ({
      page,
    }) => {
      const harness = await openDeckViewHarness(page);
      const slots = slotsWith(FIRST_SLOT_INDEX, STUB_PROBE_TYPE);
      slots[SECOND_SLOT_INDEX] = null;
      slots[THIRD_SLOT_INDEX] = UNREGISTERED_TYPE;

      await harness.send(offlineStateSnapshot({ revision: 1, slots }));
      await expect(slotAt(page, FIRST_SLOT_INDEX)).toHaveAttribute(
        DATA_STATE_ATTRIBUTE,
        OFFLINE_SLOT_STATE,
      );
      await expectPlaceholderSlot(page, SECOND_SLOT_INDEX);
      await expectPlaceholderSlot(page, THIRD_SLOT_INDEX);
      await expect(page.locator(OFFLINE_BANNER_TAG)).toHaveCount(1);

      await harness.send(onlineStateSnapshot({ revision: 2, slots }));
      await expect(slotAt(page, FIRST_SLOT_INDEX)).toHaveAttribute(
        DATA_STATE_ATTRIBUTE,
        BUTTON_SLOT_STATE,
      );
      await expectPlaceholderSlot(page, SECOND_SLOT_INDEX);
      await expectPlaceholderSlot(page, THIRD_SLOT_INDEX);
      await expect(page.locator(OFFLINE_BANNER_TAG)).toHaveCount(0);
    });

    test('AC 5: reconnect clears the banners and shows live values again without reloading', async ({
      page,
    }) => {
      const harness = await openDeckViewHarness(page);
      const slots = slotsWith(FIRST_SLOT_INDEX, STUB_PROBE_TYPE);
      await harness.send(
        onlineStateSnapshot({ revision: 1, slots, hydrogenFuel: HIGH_HYDROGEN_FUEL }),
      );
      const slot = slotAt(page, FIRST_SLOT_INDEX);
      await expect(slot.locator(STUB_VALUE_SELECTOR)).toHaveText('0.9');
      await setDeckMarker(page, DECK_MARKER);

      await harness.send(offlineStateSnapshot({ revision: 2, slots }));
      await expect(slot).toHaveAttribute(DATA_STATE_ATTRIBUTE, OFFLINE_SLOT_STATE);
      await expect(slot.locator(OFFLINE_BANNER_TAG)).toBeVisible();

      await harness.send(
        onlineStateSnapshot({ revision: 3, slots, hydrogenFuel: LOW_HYDROGEN_FUEL }),
      );
      await expect(slot).toHaveAttribute(DATA_STATE_ATTRIBUTE, BUTTON_SLOT_STATE);
      await expect(page.locator(OFFLINE_BANNER_TAG)).toHaveCount(0);
      await expect(slot.locator('deck-button')).toHaveCount(1);
      await expect(slot.locator(STUB_VALUE_SELECTOR)).toHaveText('0.5');
      expect(await readProbeCounts(page)).toEqual({ creates: 2, updates: 2, destroys: 1, clicks: 0 });
      expect(await readDeckMarker(page)).toBe(DECK_MARKER);
    });

    test('AC 6: the view stays static without new snapshots and only knows empty, button and offline', async ({
      page,
    }) => {
      const harness = await openDeckViewHarness(page);
      const slots = slotsWith(FIRST_SLOT_INDEX, STUB_PROBE_TYPE);
      await harness.send(
        onlineStateSnapshot({ revision: 1, slots, hydrogenFuel: HIGH_HYDROGEN_FUEL }),
      );
      const slot = slotAt(page, FIRST_SLOT_INDEX);
      await expect(slot.locator(STUB_VALUE_SELECTOR)).toHaveText('0.9');

      const mutations = await page.evaluate(async (quietMs) => {
        const target = document.querySelector('deck-page');
        if (target === null) {
          throw new Error('The page has no <deck-page> element.');
        }
        const records: MutationRecord[] = [];
        const observer = new MutationObserver((batch) => {
          records.push(...batch);
        });
        observer.observe(target, { attributes: true, childList: true, subtree: true });
        await new Promise<void>((resolve) => {
          setTimeout(() => resolve(), quietMs);
        });
        observer.disconnect();
        return records.length;
      }, MUTATION_QUIET_MS);
      expect(mutations).toBe(0);

      const onlineStates = await slotStates(page);
      expect(onlineStates).toHaveLength(SLOT_COUNT);
      for (const slotState of onlineStates) {
        expect(SLOT_STATE_VALUES).toContain(slotState);
      }
      expect(onlineStates).not.toContain(OFFLINE_SLOT_STATE);
      await expect(page.locator(OFFLINE_BANNER_TAG)).toHaveCount(0);

      await harness.send(offlineStateSnapshot({ revision: 2, slots }));
      await expect(slot.locator(OFFLINE_BANNER_TAG)).toBeVisible();
      for (const slotState of await slotStates(page)) {
        expect(SLOT_STATE_VALUES).toContain(slotState);
      }

      await harness.send(
        onlineStateSnapshot({ revision: 3, slots, hydrogenFuel: LOW_HYDROGEN_FUEL }),
      );
      await expect(slot.locator(STUB_VALUE_SELECTOR)).toHaveText('0.5');
      const reconnectedStates = await slotStates(page);
      for (const slotState of reconnectedStates) {
        expect(SLOT_STATE_VALUES).toContain(slotState);
      }
      expect(reconnectedStates).not.toContain(OFFLINE_SLOT_STATE);
      await expect(page.locator(OFFLINE_BANNER_TAG)).toHaveCount(0);
    });

    test('AC 4: edit mode slot assignment works while the server is offline', async ({ page }) => {
      const harness = await openDeckViewHarness(page);
      const offlineSlots = slotsWith(FIRST_SLOT_INDEX, STUB_PROBE_TYPE);
      await harness.send(offlineStateSnapshot({ revision: 1, slots: offlineSlots }));
      const slot = slotAt(page, FIRST_SLOT_INDEX);
      await expect(slot).toHaveAttribute(DATA_STATE_ATTRIBUTE, OFFLINE_SLOT_STATE);
      await expect(slot.locator(OFFLINE_BANNER_TAG)).toHaveCount(1);

      const assignedSlots = slotsWith(FIRST_SLOT_INDEX, QUANTUM_TRAVEL_TYPE);
      const expectedBody = JSON.stringify({ slots: assignedSlots });
      const layoutEndpoint = await mockLayoutEndpoint(page, () => ({ body: expectedBody }));
      await enterEditMode(page);
      await openPickerForSlot(page, FIRST_SLOT_INDEX);
      await page
        .locator(`${PICKER_OPTIONS_TAG} button[${BUTTON_TYPE_ATTRIBUTE}="${QUANTUM_TRAVEL_TYPE}"]`)
        .click();
      await expect(page.locator(`${DECK_PICKER_TAG} dialog`)).toBeHidden();
      expect(layoutEndpoint.requests).toEqual([
        { method: 'PUT', contentType: 'application/json', body: expectedBody },
      ]);
      await expect(page.locator(DECK_PAGE_TAG)).toHaveAttribute(
        EDIT_MODE_ATTRIBUTE,
        EDIT_MODE_ON_VALUE,
      );

      await harness.send(offlineStateSnapshot({ revision: 2, slots: assignedSlots }));
      await expect(slot).toHaveAttribute(DATA_STATE_ATTRIBUTE, OFFLINE_SLOT_STATE);
      const banner = slot.locator(OFFLINE_BANNER_TAG);
      await expect(banner).toHaveCount(1);
      await expect(banner.locator(BUTTON_FACE_CAPTION_TAG)).toHaveText(QDRIVE_CAPTION);
      await expect(banner.locator(BUTTON_FACE_VALUE_TAG)).toHaveText(OFFLINE_BANNER_WORD);
      await expect(banner).toHaveText(`${QDRIVE_CAPTION} ${OFFLINE_BANNER_WORD}`);

      await leaveEditMode(page);
    });

    test('AC 2: the Action dispatch refuses to send while offline', async ({ page }) => {
      const endpoint = await mockActionEndpoint(page, () => ({ body: ACCEPTED_OUTCOME_BODY }));
      const harness = await openDeckViewHarness(page);
      const slots = slotsWith(FIRST_SLOT_INDEX, STUB_PROBE_TYPE);
      await harness.send(onlineStateSnapshot({ revision: 1, slots }));
      const slot = slotAt(page, FIRST_SLOT_INDEX);
      await expect(slot).toHaveAttribute(DATA_STATE_ATTRIBUTE, BUTTON_SLOT_STATE);
      await expect(slot.locator('button')).toContainText('STUB');

      await harness.send(offlineStateSnapshot({ revision: 2, slots }));
      await expect(slot).toHaveAttribute(DATA_STATE_ATTRIBUTE, OFFLINE_SLOT_STATE);
      await expect(slot.locator(OFFLINE_BANNER_TAG)).toHaveCount(1);
      await expect(slot.locator('button')).toHaveCount(0);

      await slot.tap();
      await slot.click();
      await page.waitForTimeout(NEGATIVE_SETTLE_MS);

      expect(endpoint.count()).toBe(0);
      expect(await slot.locator(ACTION_WARNING_TAG).count()).toBe(0);
      expect(await readProbeCounts(page)).toEqual({
        creates: 1,
        updates: 1,
        destroys: 1,
        clicks: 0,
      });
    });
  });
}

function slotStates(page: Page): Promise<(string | null)[]> {
  return page.evaluate(
    (stateAttribute) =>
      Array.from(document.querySelectorAll('deck-slot')).map((slot) =>
        slot.getAttribute(stateAttribute),
      ),
    DATA_STATE_ATTRIBUTE,
  );
}

function readSlotOpacity(
  slot: Locator,
): Promise<{ opacity: number; offlineOpacityVariable: number }> {
  return slot.evaluate((element) => ({
    opacity: Number(getComputedStyle(element).opacity),
    offlineOpacityVariable: Number.parseFloat(
      getComputedStyle(document.documentElement).getPropertyValue('--slot-offline-opacity'),
    ),
  }));
}

function readBannerReport(slot: Locator): Promise<BannerReport> {
  return slot.evaluate((slotElement, tagNames) => {
    const banner = slotElement.querySelector(tagNames.banner);
    if (!(banner instanceof HTMLElement)) {
      throw new Error('The slot has no <deck-offline-banner> element.');
    }
    const slotStyle = getComputedStyle(slotElement);
    const pageStyle = getComputedStyle(document.body);
    const slotRect = slotElement.getBoundingClientRect();
    const readText = (selector: string): BannerTextReport => {
      const element = banner.querySelector(selector);
      if (!(element instanceof HTMLElement)) {
        throw new Error(`The offline banner has no ${selector} element.`);
      }
      const style = getComputedStyle(element);
      const range = document.createRange();
      range.selectNodeContents(element);
      const lineCount = range.getClientRects().length;
      const textRect = range.getBoundingClientRect();
      const tolerance = 0.5;
      const textInsideSlot =
        lineCount > 0 &&
        textRect.left >= slotRect.left - tolerance &&
        textRect.right <= slotRect.right + tolerance &&
        textRect.top >= slotRect.top - tolerance &&
        textRect.bottom <= slotRect.bottom + tolerance;
      return {
        text: element.textContent ?? '',
        fontSizePx: Number.parseFloat(style.fontSize),
        fontWeight: Number(style.fontWeight),
        whiteSpace: style.whiteSpace,
        lineCount,
        textInsideSlot,
        color: style.color,
      };
    };
    return {
      word: readText(tagNames.value),
      caption: readText(tagNames.caption),
      slotOpacity: Number(slotStyle.opacity),
      slotBackground: slotStyle.backgroundColor,
      pageBackground: pageStyle.backgroundColor,
    };
  }, {
    banner: OFFLINE_BANNER_TAG,
    value: BUTTON_FACE_VALUE_TAG,
    caption: BUTTON_FACE_CAPTION_TAG,
  });
}

function compositedContrast(color: string, report: BannerReport): number {
  const pageBackground = parseRgbColor(report.pageBackground);
  const tileOverPage = compositeOver(
    withOpacity(parseRgbColor(report.slotBackground), report.slotOpacity),
    pageBackground,
  );
  const textOverTile = compositeOver(
    withOpacity(parseRgbColor(color), report.slotOpacity),
    tileOverPage,
  );
  return contrastRatio(textOverTile, tileOverPage);
}

async function expectOfflineBanner(slot: Locator): Promise<void> {
  const banner = slot.locator(OFFLINE_BANNER_TAG);
  await expect(banner).toHaveCount(1);
  await expect(banner).toHaveText(OFFLINE_BANNER_TEXT);
  await expect(banner.locator(BUTTON_FACE_CAPTION_TAG)).toHaveText(STUB_PROBE_CAPTION);
  await expect(banner.locator(BUTTON_FACE_VALUE_TAG)).toHaveText(OFFLINE_BANNER_WORD);
}

async function expectPlaceholderSlot(page: Page, slotIndex: number): Promise<void> {
  const slot = slotAt(page, slotIndex);
  await expect(slot).toHaveAttribute(DATA_STATE_ATTRIBUTE, EMPTY_SLOT_STATE);
  await expect(slot.locator(OFFLINE_BANNER_TAG)).toHaveCount(0);
  expect(await slot.evaluate((element) => element.childElementCount)).toBe(0);
}

function setDeckMarker(page: Page, value: string): Promise<void> {
  return page.evaluate((marker) => {
    (window as Window & { __deckMarker?: string }).__deckMarker = marker;
  }, value);
}

function readDeckMarker(page: Page): Promise<string | undefined> {
  return page.evaluate(() => (window as Window & { __deckMarker?: string }).__deckMarker);
}
