import { expect } from '@playwright/test';
import type { Locator } from '@playwright/test';
import { openDeck, SLOT_COUNT, test, VIEWPORTS } from './deckPage.js';

interface SlotState {
  state: string | null;
  opacity: number;
}

function slotStatesOf(locator: Locator): Promise<SlotState[]> {
  return locator.evaluateAll((slots) =>
    slots.map((slot) => ({
      state: slot.getAttribute('data-state'),
      opacity: Number(getComputedStyle(slot).opacity),
    })),
  );
}

function slotMarkupOf(locator: Locator): Promise<string[]> {
  return locator.evaluateAll((slots) => slots.map((slot) => slot.outerHTML));
}

for (const viewport of VIEWPORTS) {
  test.describe(viewport.name, () => {
    test.use({ viewport: viewport.size });

    test('shows every slot as a dimmed empty placeholder', async ({ page }) => {
      await openDeck(page);
      const slotStates = await slotStatesOf(page.locator('deck-slot'));
      expect(slotStates).toHaveLength(SLOT_COUNT);
      for (const slotState of slotStates) {
        expect(slotState.state).toBe('empty');
        expect(slotState.opacity).toBeLessThan(1);
        expect(slotState.opacity).toBeGreaterThan(0);
      }
    });

    test('renders no content, control or imagery inside a slot', async ({ page }) => {
      await openDeck(page);
      const slots = page.locator('deck-slot');
      const slotContent = await slots.evaluateAll((elements) =>
        elements.map((element) => ({
          childCount: element.childElementCount,
          hasButton: element.querySelector('button') !== null,
          hasImagery: element.querySelector('img, svg') !== null,
          hasTabIndex: element.hasAttribute('tabindex'),
        })),
      );
      expect(slotContent).toHaveLength(SLOT_COUNT);
      for (const content of slotContent) {
        expect(content.childCount).toBe(0);
        expect(content.hasButton).toBe(false);
        expect(content.hasImagery).toBe(false);
        expect(content.hasTabIndex).toBe(false);
      }

      const focusableSlots = await slots.evaluateAll((elements) =>
        elements.map((element) => {
          (element as HTMLElement).focus();
          return document.activeElement === element;
        }),
      );
      expect(focusableSlots).toEqual(Array.from({ length: SLOT_COUNT }, () => false));
    });

    test('tapping and clicking every empty slot changes nothing', async ({ page }) => {
      const sentFrames: string[] = [];
      page.on('websocket', (webSocket) => {
        webSocket.on('framesent', (event) => sentFrames.push(String(event.payload)));
      });

      await openDeck(page);
      const slots = page.locator('deck-slot');
      const urlBefore = page.url();
      const markupBefore = await slotMarkupOf(slots);

      const requests: string[] = [];
      page.on('request', (request) => requests.push(`${request.method()} ${request.url()}`));
      const navigations: string[] = [];
      page.on('framenavigated', (frame) => navigations.push(frame.url()));

      for (let slotIndex = 0; slotIndex < SLOT_COUNT; slotIndex += 1) {
        await slots.nth(slotIndex).tap();
        await slots.nth(slotIndex).click();
      }

      expect(page.url()).toBe(urlBefore);
      expect(navigations).toEqual([]);
      expect(requests).toEqual([]);
      expect(sentFrames).toEqual([]);
      expect(await slotMarkupOf(slots)).toEqual(markupBefore);

      const focusMovedIntoSlot = await page.evaluate(() =>
        Array.from(document.querySelectorAll('deck-slot')).some((slot) => slot.contains(document.activeElement)),
      );
      expect(focusMovedIntoSlot).toBe(false);
    });
  });
}
