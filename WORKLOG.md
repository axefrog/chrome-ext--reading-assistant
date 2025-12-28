# Worklog

2025-12-28 — Playwright smoke-test run stalled during `chromium.launch()` and later appeared to hang.

Actions taken:
- Increased Playwright launch timeout and added safer launch args.
- Added per-URL timeout (120s) and a global watchdog (10 minutes) to avoid indefinite stalls.
- Added incremental result writes and improved error logging.

Next steps:
- Re-run `bun run smoke:readability`.
- If stalls continue, capture a Playwright debug trace or run with `DEBUG=pw:api` to diagnose slow launch.

Coordinator note:
- Added `scripts/coordinate.ts` — a generic coordinator that runs any child command and kills it if a configured timeout elapses. Always run scripts through the coordinator to avoid indefinite stalls.
- Example: `bun scripts/coordinate.ts --timeout=600000 -- bun scripts/smoke-readability.ts`
- DO NOT run `scripts/smoke-readability.ts` directly; use the coordinator wrapper.

Notes:
- Use Bun for package management and running the script (`bun run smoke:readability`).
- If you terminate runs manually, paste `results/readability-smoke.json` here for analysis.

2025-12-28 — Playwright headful diagnostic attempted and timed out during browser launch.

Details:
- Ran `scripts/diag-playwright-headful.ts` under `scripts/coordinate.ts` with a 120s coordinator timeout and 60s Playwright launch timeout.
- Observed error: `launch: Timeout 60000ms exceeded.` Playwright reported a launched pid but the API call did not complete within the Playwright launch timeout. See console logs for the `Call log` provided by Playwright.
- Outcome: headful diagnostic failed to complete. Proceeding to run a headless diagnostic and to collect more debug output (pw:api logs, traces) if headless also fails.

Persisted artifacts:
- No screenshot produced (launch failed). Playwright printed a child process pid but timed out at the API boundary.

Next steps (immediate):
- Run a headless diagnostic to compare behavior. If headless also stalls, collect `DEBUG=pw:api` logs and consider running Playwright with `channel: 'chrome'` or using the fetch-based harness as the canonical source of metrics.

2025-12-28 — Playwright headless diagnostic attempted and also timed out during browser launch.

Details:
- Ran `scripts/diag-playwright-headless.ts` under `scripts/coordinate.ts` with a 120s coordinator timeout and 60s Playwright launch timeout.
- Observed error: `launch: Timeout 60000ms exceeded.` The Playwright call spawned a child process (pid visible) but did not complete within Playwright's API launch timeout.
- Outcome: headless diagnostic also failed to complete.

Next diagnostic action:
- Re-run with Playwright debug logging enabled (`DEBUG=pw:api`) and an extended Playwright launch timeout to capture lower-level logs. If that still fails, use the fetch-based harness as the primary measurement source and document Playwright instability in the planning Appendix.

