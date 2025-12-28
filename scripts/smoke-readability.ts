import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import { chromium } from 'playwright';
import { Readability } from '@mozilla/readability';
import { JSDOM } from 'jsdom';
import { performance } from 'perf_hooks';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function main() {
  const samplePath = path.join(__dirname, 'sample-urls.json');
  const urls: string[] = JSON.parse(await fs.readFile(samplePath, 'utf8'));

  const resultsDir = path.join(process.cwd(), 'results');
  await fs.mkdir(resultsDir, { recursive: true });
  const outPath = path.join(resultsDir, 'readability-smoke.json');

  // safe-run: create browser and ensure cleanup on error
  let browser = null;
  const results: any[] = [];
    const PER_URL_TIMEOUT_MS = 15_000; // per-URL timeout (15s)

  try {
      // use a reasonable launch timeout to detect stalled browser startup
      browser = await chromium.launch({ headless: true, timeout: 30000, args: ['--no-sandbox','--disable-gpu'] });
    const context = await browser.newContext();
    const page = await context.newPage();

    for (const url of urls) {
      const result: any = {
        url,
        isProbablyReaderable: false,
        parseTimeMs: null,
        parsedTextLength: 0,
        cloneUsed: true,
        errors: null
      };

      // wrap per-URL work in a timeout race to avoid indefinite stalls
      try {
        await Promise.race([
          (async () => {
            // page load timeout: 10s
            await page.goto(url, { waitUntil: 'load', timeout: 10000 });
            const html = await page.content();

            // Use JSDOM to create a Document for Readability
            const dom = new JSDOM(html, { url });
            const originalDoc = dom.window.document;

            // If the Readability package exposes isProbablyReaderable, try it first
            let isProb: boolean | null = null;
            try {
              const anyRead = Readability as any;
              if (typeof anyRead.isProbablyReaderable === 'function') {
                try {
                  isProb = anyRead.isProbablyReaderable(originalDoc);
                } catch (e) {
                  isProb = null;
                }
              }
            } catch (e) {
              isProb = null;
            }

            // Use a serialised clone to avoid mutating the original DOM
            const cloneDoc = new JSDOM(dom.serialize()).window.document;

            // Measure parse time precisely with a small parse timeout
            const t0 = performance.now();
            let parsed: any = null;
            try {
              parsed = new Readability(cloneDoc).parse();
            } finally {
              const t1 = performance.now();
              result.parseTimeMs = Math.max(0, t1 - t0);
            }

            result.parsedTextLength = parsed?.textContent ? parsed.textContent.trim().length : 0;
            result.cloneUsed = true; // we always use a clone to protect original DOM

            if (typeof isProb === 'boolean') {
              result.isProbablyReaderable = isProb;
            } else {
              // Fallback heuristic: treat as readerable when parsed text length exceeds 200 chars
              result.isProbablyReaderable = result.parsedTextLength > 200;
            }
          })(),
          new Promise((_, reject) => setTimeout(() => reject(new Error('Per-URL timeout')), PER_URL_TIMEOUT_MS))
        ]);
      } catch (err: any) {
        result.errors = String(err?.stack ?? err?.message ?? err);
      }

      results.push(result);
      // Persist incrementally
      await fs.writeFile(outPath, JSON.stringify(results, null, 2), 'utf8');
      console.log(`Processed: ${url} -> ${result.parsedTextLength} chars, ${result.parseTimeMs}ms, err=${result.errors ? 'yes' : 'no'}`);
    }
  } finally {
    try {
      if (browser) await browser.close();
    } catch (e) {
      console.error('Error closing browser:', e);
    }
    console.log(`All done (or aborted). Results written to ${outPath}`);
  }
}

// run with global watchdog to prevent indefinite stalls
const GLOBAL_TIMEOUT_MS = 30_000; // 30 seconds global watchdog

async function runWithGlobalTimeout() {
  try {
    await Promise.race([
      main(),
      new Promise((_, reject) => setTimeout(() => reject(new Error('GLOBAL_TIMEOUT_EXCEEDED')), GLOBAL_TIMEOUT_MS))
    ]);
  } catch (e) {
    console.error('Run aborted:', e?.message ?? e);
    process.exitCode = 1;
  }
}

runWithGlobalTimeout();
