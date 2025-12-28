#!/usr/bin/env bun
import fs from 'fs/promises';
import path from 'path';
import { performance } from 'perf_hooks';
import { spawn } from 'child_process';

const PER_URL_TIMEOUT_MS = 5000;

async function fetchWithTimeout(url: string, timeout = PER_URL_TIMEOUT_MS) {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeout);
  const t0 = performance.now();
  try {
    const res = await fetch(url, { signal: controller.signal });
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
  const samplePath = path.join(process.cwd(), 'scripts', 'sample-urls.json');
  const urls: string[] = JSON.parse(await fs.readFile(samplePath, 'utf8'));
  const resultsDir = path.join(process.cwd(), 'results');
  await fs.mkdir(resultsDir, { recursive: true });
  const outPath = path.join(resultsDir, 'readability-smoke-fetch.json');
  const results: any[] = [];

  console.log(`Starting fetch-run: ${urls.length} URLs — per-URL timeout ${PER_URL_TIMEOUT_MS}ms; output -> ${outPath}`);

  for (let i = 0; i < urls.length; i++) {
    const url = urls[i];
    const result: any = { url, fetchOk: false, fetchTimeMs: null, status: null, parseTimeMs: null, parsedTextLength: 0, errors: null };
    console.log(`[${i + 1}/${urls.length}] Starting ${url} — will abort after ${PER_URL_TIMEOUT_MS}ms`);
    const estRemainingMs = (urls.length - (i + 1)) * PER_URL_TIMEOUT_MS;
    console.log(`Estimated worst-case remaining: ~${Math.ceil(estRemainingMs / 1000)}s`);
    try {
      // Run per-URL work in a child process so we can kill it if it exceeds PER_URL_TIMEOUT_MS
      const perUrlPromise = new Promise<void>((resolve, reject) => {
        const child = spawn('bun', ['scripts/parse-single.ts', url], { stdio: ['ignore', 'pipe', 'pipe'], detached: false });
        let stdout = '';
        let stderr = '';
        const onData = (b: Buffer) => { stdout += b.toString(); };
        const onErr = (b: Buffer) => { stderr += b.toString(); };
        if (child.stdout) child.stdout.on('data', onData);
        if (child.stderr) child.stderr.on('data', onErr);

        const killChild = () => {
          try {
            if (child.pid) {
              if (process.platform === 'win32') {
                spawn('taskkill', ['/PID', String(child.pid), '/T', '/F']);
              } else {
                try { process.kill(-child.pid, 'SIGKILL'); } catch (e) { process.kill(child.pid, 'SIGKILL'); }
              }
            }
          } catch (e) { /* ignore */ }
        };

        const timer = setTimeout(() => {
          killChild();
          reject(new Error('per-url-timeout'));
        }, PER_URL_TIMEOUT_MS);

        child.on('exit', (code) => {
          clearTimeout(timer);
          try {
            if (stdout) {
              const parsed = JSON.parse(stdout);
              // merge fields
              result.fetchOk = parsed.fetchOk ?? result.fetchOk;
              result.fetchTimeMs = parsed.fetchTimeMs ?? result.fetchTimeMs;
              result.status = parsed.status ?? result.status;
              result.parseTimeMs = parsed.parseTimeMs ?? result.parseTimeMs;
              result.parsedTextLength = parsed.parsedTextLength ?? result.parsedTextLength;
              result.errors = parsed.error ?? result.errors;
            }
          } catch (e) {
            result.errors = result.errors ?? `child-parse-json-error: ${String(e)}`;
          }
          resolve();
        });

        child.on('error', (e) => {
          clearTimeout(timer);
          reject(e);
        });
      });
      await perUrlPromise;
    } catch (err: any) {
      if (String(err?.message ?? err) === 'per-url-timeout') {
        result.errors = 'per-url-timeout';
        console.log(`[${i + 1}/${urls.length}] ERROR: per-url-timeout after ${PER_URL_TIMEOUT_MS}ms`);
      } else {
        result.errors = String(err?.stack ?? err?.message ?? err);
      }
    }
    results.push(result);
    await fs.writeFile(outPath, JSON.stringify(results, null, 2), 'utf8');
    console.log(`Processed ${url}: fetch ${result.fetchOk} parsed ${result.parsedTextLength} chars errors=${result.errors}`);
  }
  // Summary
  const successful = results.filter(r => r.fetchOk && r.parsedTextLength && !r.errors);
  const parseTimes = results.map(r => r.parseTimeMs).filter(n => typeof n === 'number') as number[];
  const parsedLengths = results.map(r => r.parsedTextLength).filter(n => typeof n === 'number') as number[];
  const fmt = (n: number) => Math.round(n * 10) / 10;
  const median = (arr: number[]) => { if (arr.length === 0) return 0; const s = arr.slice().sort((a,b)=>a-b); const m = Math.floor(s.length/2); return s.length%2? s[m] : (s[m-1]+s[m])/2; };
  console.log(`Fetch-run complete. results: total=${results.length} successfulParses=${successful.length}`);
  console.log(`parseTimeMs: min=${fmt(Math.min(...parseTimes||[0]))} median=${fmt(median(parseTimes))} max=${fmt(Math.max(...parseTimes||[0]))}`);
  console.log(`parsedTextLength: min=${Math.min(...parsedLengths||[0])} median=${median(parsedLengths)} max=${Math.max(...parsedLengths||[0])}`);
  console.log(`Results written to ${outPath}`);
}

main().catch((e) => { console.error('Fatal:', e); process.exit(1); });
