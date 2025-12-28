#!/usr/bin/env bun
import { performance } from 'perf_hooks';
import { JSDOM } from 'jsdom';
import { Readability } from '@mozilla/readability';

const url = process.argv[2];
const FETCH_TIMEOUT_MS = 4000;

if (!url) {
  console.error('Usage: parse-single.ts <url>');
  process.exit(2);
}

async function fetchWithTimeout(u: string, timeout = FETCH_TIMEOUT_MS) {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeout);
  const t0 = performance.now();
  try {
    const res = await fetch(u, { signal: controller.signal });
    const t1 = performance.now();
    const text = await res.text();
    clearTimeout(id);
    return { ok: true, status: res.status, fetchTimeMs: Math.max(0, t1 - t0), text };
  } catch (err: any) {
    clearTimeout(id);
    return { ok: false, error: String(err?.message ?? err) };
  }
}

async function main() {
  const out: any = { url, fetchOk: false, fetchTimeMs: null, status: null, parseTimeMs: null, parsedTextLength: 0, error: null };
  const fetchRes = await fetchWithTimeout(url);
  if (!fetchRes.ok) {
    out.error = `fetch-error: ${fetchRes.error}`;
    console.error(out.error);
    process.stdout.write(JSON.stringify(out));
    process.exit(1);
  }
  out.fetchOk = true;
  out.status = fetchRes.status;
  out.fetchTimeMs = fetchRes.fetchTimeMs;

  try {
    const t0 = performance.now();
    const dom = new JSDOM(fetchRes.text, { url });
    const clone = new JSDOM(dom.serialize()).window.document;
    const parsed = new Readability(clone).parse();
    const t1 = performance.now();
    out.parseTimeMs = Math.max(0, t1 - t0);
    out.parsedTextLength = parsed?.textContent ? parsed.textContent.trim().length : 0;
    process.stdout.write(JSON.stringify(out));
    process.exit(0);
  } catch (e: any) {
    out.error = `parse-error: ${String(e?.message ?? e)}`;
    console.error(out.error);
    process.stdout.write(JSON.stringify(out));
    process.exit(1);
  }
}

main();
