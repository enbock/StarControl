import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { chromium } from '@playwright/test';

const iconsDirectory = path.resolve(import.meta.dirname, '..', 'src/Application/Deck/View/AppIcons');

const rasterJobs = [
  { master: 'icon.svg', output: 'icon-192.png', size: 192, transparent: true },
  { master: 'icon.svg', output: 'icon-512.png', size: 512, transparent: true },
  { master: 'icon-maskable.svg', output: 'icon-maskable-512.png', size: 512, transparent: false },
];

const frameStyle = [
  'html, body { margin: 0; padding: 0; }',
  '#icon-frame { position: fixed; inset: 0; margin: 0; padding: 0; overflow: hidden; background: transparent; }',
  '#icon-frame svg { display: block; width: 100%; height: 100%; }',
].join(' ');

function frameDocument(svgMarkup) {
  return `<!DOCTYPE html><html><head><style>${frameStyle}</style></head><body><div id="icon-frame">${svgMarkup}</div></body></html>`;
}

async function rasterise(context, job) {
  const page = await context.newPage();
  try {
    await page.setViewportSize({ width: job.size, height: job.size });
    const svgMarkup = await readFile(path.join(iconsDirectory, job.master), 'utf8');
    await page.setContent(frameDocument(svgMarkup));
    const png = await page.screenshot({ omitBackground: job.transparent });
    await writeFile(path.join(iconsDirectory, job.output), png);
  } finally {
    await page.close();
  }
}

async function main() {
  const browser = await chromium.launch();
  try {
    const context = await browser.newContext({ deviceScaleFactor: 1 });
    try {
      for (const job of rasterJobs) {
        await rasterise(context, job);
      }
    } finally {
      await context.close();
    }
  } finally {
    await browser.close();
  }
}

main().catch((error) => {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
});
