import type { Page } from '@playwright/test';

export function recordPageErrors(page: Page): string[] {
  const pageErrors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') {
      pageErrors.push(`console error: ${message.text()}`);
    }
  });
  page.on('pageerror', (error) => {
    pageErrors.push(`page error: ${error.message}`);
  });
  return pageErrors;
}
