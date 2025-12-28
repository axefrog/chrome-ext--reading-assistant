import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import { chromium } from 'playwright';
import { performance } from 'perf_hooks';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function main() {
  const samplePath = path.join(__dirname, 'sample-urls.json');
  const urls: string[] = JSON.parse(await fs.readFile(samplePath, 'utf8'));
  const url = urls[0];

  const outDir = path.join(process.cwd(), 'results');
  await fs.mkdir(outDir, { recursive: true });

  console.log('DIAG: starting headful Playwright diagnostic');
  console.log('DIAG: target URL ->', url);

  const tStart = performance.now();
  let browser = null;
  try {
    console.log('DIAG: launching browser (headless: false, timeout: 60000)');
    const launchT0 = performance.now();
    browser = await chromium.launch({ headless: false, timeout: 60000, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });
    const launchT1 = performance.now();
    console.log(`DIAG: browser launched in ${(launchT1 - launchT0).toFixed(2)} ms`);

    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await context.newPage();

    page.on('console', msg => console.log('PAGE_CONSOLE:', msg.text()));
    page.on('pageerror', err => console.error('PAGE_ERROR:', err));
    page.on('response', resp => console.log(`PAGE_RESP: ${resp.status()} ${resp.url()}`));

    console.log('DIAG: navigating to URL (timeout 30000)');
    const navT0 = performance.now();
    await page.goto(url, { waitUntil: 'load', timeout: 30000 });
    const navT1 = performance.now();
    console.log(`DIAG: navigation finished in ${(navT1 - navT0).toFixed(2)} ms`);

    // Save a screenshot to confirm visible rendering
    const shotPath = path.join(outDir, 'diag-headful-screenshot.png');
    await page.screenshot({ path: shotPath, fullPage: false });
    console.log('DIAG: screenshot written to', shotPath);

    const html = await page.content();
    const outPath = path.join(outDir, 'diag-headful-page.html');
    await fs.writeFile(outPath, html, 'utf8');
    console.log('DIAG: page HTML written to', outPath);

    const tEnd = performance.now();
    console.log(`DIAG: completed end-to-end in ${(tEnd - tStart).toFixed(2)} ms`);
  } catch (err: any) {
    console.error('DIAG: error during diagnostic:', err?.stack ?? err?.message ?? err);
    process.exitCode = 1;
  } finally {
    try {
      if (browser) {
        await browser.close();
        console.log('DIAG: browser closed');
      }
    } catch (e) {
      console.error('DIAG: error closing browser', e);
    }
  }
}

main();
