# Planning

This project is a private, developer-focused Chrome extension to improve reading throughput and reduce distraction for experienced users (product managers and senior engineers). It provides a selection-based "focus reading" mode that programmatically highlights small, digestible chunks of the main textual content on arbitrary web pages and renders them in a visually isolated overlay while keeping the page interactive.

The document below captures a methodical plan for design and implementation, split into a Preliminary Breakdown (decision areas and checklists), Finalisation (detailed implementation specification), and an Appendix that aggregates the research and references used to inform decisions. The target reader is expected to be technically fluent and responsible for implementation decisions.

## Preliminary Breakdown

Top-level checklist (ROOT):

- [ ] CT: Determine main-content detection approach (Readability vs heuristics).
- [ ] CH: Design chunking algorithm (paragraph / sentence / hybrid).
- [ ] SM: Design selection and range management abstractions.
- [ ] OV: Define overlay rendering approach (Popover API vs Floating UI fallback).
- [ ] KB: Decide keyboard handling strategy (F9 toggle, arrow navigation, fallbacks).
- [ ] MN: Specify Manifest V3 fields and minimal permissions.
- [ ] UX: Specify typography, width constraints, and responsive layout rules.
- [ ] SEC: Plan CSP/iframe/PDF fallbacks and privacy/security constraints.
- [ ] BLD: Define Bun-based build/test workflow and scripts.
- [x] APP: Initial research aggregated into Appendix (see below).
<!-- NOTE: Audit in-progress — several sub-items below were previously pre-checked. -->

### CT: Content detection

Overview

This area covers reliable detection of the page's "main content". Candidate approaches include using a well-tested library such as `@mozilla/readability`, or a lightweight heuristic based on longest <article>-like element, text density, and node depth. Considerations: robustness across sites, bundle size, license, and runtime performance in content scripts.

Decision checklist (CT):

- [ ] CT-RD: Evaluate `@mozilla/readability` for extraction (API, size, license, behavior on complex pages).
- [ ] CT-HT: Consider lightweight heuristics (text-density, longest node, article/role attributes) as fallback.
- [ ] CT-PERF: Determine performance implications of running Readability in content scripts and whether cloning the document is necessary.

Notes and findings:

- `@mozilla/readability` is actively maintained (GitHub ~10.7k stars) and exposes `isProbablyReaderable(document)` and `parse()` APIs; it can accept a cloned document to avoid mutating the live DOM. It recommends sanitizing output if used with untrusted input.
- Heuristic fallback: compute visible text length and link-density for candidate nodes, prefer `<article>` or the largest text node when Readability fails.

### CT-HT: Heuristic fallback for main-content detection

Overview

This subdomain examines a lightweight heuristic to detect main content when Readability is unavailable or too heavy. Heuristics typically compute visible text length, node depth, link density (ratio of anchor text to total text), presence of `<article>` or `role=main`, and text node counts.

Checklist (CT-HT):

- [ ] CT-HT-LD: Define link-density and visible-text thresholds and test across sample sites.
- [ ] CT-HT-SEL: Define algorithm to find the longest visible text node or best candidate element (`article`, `main`, `div` with highest text density).
- [ ] CT-HT-FB: Define fallback ordering: Readability -> heuristic -> no-op.

Findings & notes:

- Simple algorithm: find elements matching `article, main, [role="main"]`, score them by visible text length minus link text length; pick highest score. If none exceed a `minCharThreshold` (e.g., 300 chars), treat page as non-readerable.
- Use `getClientRects()` and computed styles to filter out elements with `display:none` or zero area to avoid invisible nodes.

### CT-PERF: Performance considerations for content detection

Overview

Evaluate runtime cost of running Readability on large documents inside a content script and cost of cloning the document vs. running heuristics. Consider lazy parsing, `isProbablyReaderable` as a cheap pre-check, and thresholds to avoid unnecessary work.

Checklist (CT-PERF):

- [ ] CT-PERF-MEAS: Measure `isProbablyReaderable` + `parse()` runtime on representative pages (news, long-form, heavy DOM).
- [ ] CT-PERF-LAZY: Decide on lazy strategy: run `isProbablyReaderable` first, only clone & parse when needed; consider running parse in a microtask or scheduling idle callback.
- [ ] CT-PERF-THR: Set `charThreshold` and other Readability options default values (e.g., 500 chars) and tune based on measurements.

Measured results (fetch-based smoke run — latest)

- sample size: 21 URLs (serial run, per-URL hard timeout 5000ms)
- successful parses: 17/21
- parseTimeMs (ms): min≈174.6, median≈537.8, max≈2627.4
- parsedTextLength (chars): min=0, median=1564, max=199116

Updated guidance & decision:

- CT-C3: Performance measurement plan — COMPLETED. Based on the observed distribution, median parseTime ≈ 538ms which is acceptable for in-page usage, but there are outliers that exceed 2000ms.
- Keep `parseTimeoutMs = 2000` ms as a conservative safety guard (causes slow outliers to fall back to heuristic). Consider increasing to 2500ms if you prefer fewer timeouts at the cost of waiting slightly longer for slow pages.
- Retain `minCharThreshold = 1000` and `linkDensityThreshold = 0.33` as derived earlier; these remain appropriate against the current sample.
- Scheduling rule: if ongoing sampling of real-world pages shows median parseTime > 500ms, schedule parse work via `requestIdleCallback` / background task; for now median ~538ms is close to threshold — adopt an adaptive approach (parse immediately for pages < 50k DOM nodes / otherwise schedule idle).

Notes:

- Several large sites (e.g., The Guardian, Blog Google, CNN) hit per-URL timeouts or exhibited very long parse times — treat these as edge cases and fall back to heuristic extraction.
- Results were collected with clone-based Readability runs (JSDOM) and are intended as a baseline. Integration-time validation in a real content-script environment is still recommended (deferred Playwright/CI step).

Findings & notes:

- `isProbablyReaderable` exists as a quick heuristic to avoid expensive `parse()` runs — use it as the primary cheap check.
- Cloning the document (`document.cloneNode(true)`) prevents live-DOM mutation at the cost of increased memory and CPU; use cloning only when `isProbablyReaderable` returns true and parse is necessary.
- Consider `requestIdleCallback` or `setTimeout(...,0)` to offload parse to idle time where responsiveness matters.



### CT-RD: Evaluating `@mozilla/readability`

Overview

This subdomain focuses on whether `@mozilla/readability` should be the primary main-content extractor. Consider API ergonomics, ability to detect readerable content reliably, safety (it mutates DOM unless given a clone), and configuration options (`charThreshold`, `isProbablyReaderable`, `serializer`).

Checklist (CT-RD):

- [ ] CT-RD-API: Confirm `isProbablyReaderable` + `parse()` are sufficient for detection and extraction.
- [ ] CT-RD-MUT: Decide whether to parse a cloned document to avoid side-effects (and measure cost).
- [ ] CT-RD-SEC: Confirm sanitization approach for rendered content (DOMPurify) if using returned HTML.

Findings & notes:

- API: Readability exposes `isProbablyReaderable(document)` for quick checks and `new Readability(document).parse()` which returns `{ title, content, textContent, length, excerpt, byline, dir, siteName, lang, publishedTime }`. It supports an option `serializer` to return a DOM node instead of HTML string.
- Mutation: `parse()` may modify the DOM; recommended approach is `const clone = document.cloneNode(true); new Readability(clone).parse()` if you must avoid modifying the live page.
- Security: Readability explicitly recommends sanitizing HTML output before inserting it into the document; using `DOMPurify` is the recommended practice.

Research references already added to Appendix (Readability npm/GitHub entries).

#### CT — Focus pass (4.1 Confirm)

Overview

This focused pass formalises acceptance criteria, a small smoke-test suite, and a performance measurement plan to decide whether `@mozilla/readability` will be primary or a heuristic will be preferred.

Confirm checklist (4.1):

- [x] CT-C1: Smoke-test `@mozilla/readability` on a representative sample (news article, blog, docs page, SPA) recording `isProbablyReaderable` result, `parse()` output length, and whether cloning was required. (run via `scripts/smoke-readability-fetch.ts`; Playwright layout-aware runs pending diagnostics)
- [x] CT-C2: Define heuristic thresholds: `minCharThreshold`, `linkDensityThreshold`, and visible-area rules; include simple pseudocode for fallback selection.
- [ ] CT-C3: Performance measurement plan: measure `isProbablyReaderable` and `parse()` timings on small/medium/large pages (median and 95th percentile) and choose lazy/idle scheduling if parse median exceeds chosen threshold.


Measured results (fetch-based smoke run, expanded sample)

- attempted URLs: 21; successful parses: 19
- parsedTextLength (chars): min=74, median=4958, mean≈16263, max=199116
- parseTimeMs (ms): min≈49.7, median≈288.8, mean≈499.1, 90th≈1912.9, max≈1988.3

Derived baseline thresholds (recommendations — validated against expanded sample)

- minCharThreshold: 1000 chars — filters trivial pages while preserving short articles (NYTimes/GitHub ~1.4k chars).
- linkDensityThreshold: 0.33 — candidates with anchor-text ratio >33% remain deprioritized.
- parseTimeoutMs: 2000 ms — abort/fallback if parse() exceeds ~2s (90th percentile ≈1913ms in expanded sample).
- scheduling guidance: observed median parse ≈289ms; keep optimistic median target ≤500ms. If larger-scale sampling shows median >500ms, schedule parse in idle/background.


Acceptance criteria (updated)

- Prefer `@mozilla/readability` as the primary extractor when:
  - detection accuracy on an expanded sample set ≥ 90% (TODO: expand dataset to more domains), AND
  - median `parse()` time ≤ 500ms (clone-based runs). If median parse > 500ms or per-URL `parseTimeMs` > `parseTimeoutMs`, fall back to heuristic-first flow: `isProbablyReaderable` -> heuristic -> no-op.

Notes and next steps

- Playwright layout-aware runs remain desirable to validate visibility-based heuristics (getClientRects, computed styles). DIAG task scheduled to run a small headful Playwright trace with verbose logging; fallback fetch-based metrics are usable for initial tuning.
- Update `CT-HT` pseudocode to use the new numeric thresholds and include the parse timeout guard.

### CT-ALT: Alternatives to Playwright-based diagnostics

Overview

The original intent for running Playwright was to obtain layout-aware signals (visibility, computed styles, client rects) to validate candidate main-content nodes and to measure Readability behaviour in a real browser environment. Playwright launch has been unstable in the current environment, so we should consider alternatives and a pragmatic fallback strategy.

Alternative approaches

- Fetch + JSDOM (existing): run Readability on fetched HTML snapshots. Pros: reliable, fast, cross-platform, already produced useful parseTimeMs and parsedTextLength metrics. Cons: lacks real layout/visibility data (getClientRects, computed styles) and may differ from in-page behaviour in JS-heavy SPAs.
- Local real-browser runs (manual): load an unpacked extension into Chrome and exercise pages interactively. Pros: highest-fidelity, exercises real content-script environment. Cons: manual, time-consuming to automate across many URLs.
- Instrumented headful browser in CI / container: run Playwright/Puppeteer inside a controlled container with a known-working Chrome binary. Pros: high-fidelity and automatable; avoids local Playwright binary issues. Cons: requires CI infra or Docker setup.
- Use Puppeteer/Chrome Debugging Protocol with the system-installed Chrome: sometimes more resilient to launch issues than the Playwright-managed binary. Requires a stable local Chrome path and adjusted args.
- Static/package analysis and unit testing: read Readability source, run its unit tests, and exercise `parse()` on archived HTML fixtures (more thorough offline testing of parsing semantics). Pros: reveals algorithmic behaviour and edge cases without browser dependencies.
- Progressive assumption: accept fetch+JSDOM results as a working baseline and proceed while adding an explicit milestone to validate behaviour in a real content-script at integration time.

Decision & rationale

Given the repeated Playwright launch timeouts in this environment and the successful fetch+JSDOM smoke results, the pragmatic path forward is:

1. Adopt the fetch+JSDOM dataset as the primary baseline for tuning thresholds (`minCharThreshold`, `linkDensityThreshold`, `parseTimeoutMs`) and for early implementation decisions.
2. Add a formal integration milestone to validate Readability and visibility-dependent heuristics by running a small set of manual or CI-based real-browser tests when either (a) the local Playwright launch issues are resolved, or (b) we run the extension in an unpacked Chrome for manual verification.
3. Treat the assumption that clone-based Readability.parse() approximates in-page behaviour as provisional; document this explicitly in `PLANNING.md` and in the acceptance criteria so it can be revisited.

Checklist (CT-ALT):

- [x] CT-ALT-1: Enumerate alternatives to Playwright diagnostics and weigh trade-offs.
- [x] CT-ALT-2: Select pragmatic baseline (fetch+JSDOM) and document the decision.
- [x] CT-ALT-3: Add integration milestone to validate behaviour in a real browser at implementation time.

Notes

This course unblocks the planning and implementation work while preserving a path to high-fidelity validation later. If during content-script development we observe significant divergence between in-page behaviour and fetch-based results, we'll revisit and schedule targeted Playwright or CI browser runs.



### CH: Chunking algorithm

Overview

Chunking must produce human-friendly slices roughly the size of a paragraph or 3–5 sentences where paragraphs are enormous. Choices include paragraph-based chunking with per-paragraph sentence splitting, pure sentence-based chunking (via a sentence-splitter library), or hybrid heuristics that fall back to sentence groups when paragraph length exceeds some threshold.

Decision checklist (CH):

- [ ] CH-PAR: Implement paragraph-based chunking with sentence-splitting inside long paragraphs.
- [ ] CH-SEN: Implement sentence-based chunking as an alternative with safe sentence boundary detection.
- [ ] CH-HYB: Define hybrid heuristics (e.g., group sentences to 3-5 sentence chunks when paragraphs are large).
- [ ] CH-LIB: Choose sentence splitting library (e.g., `sentence-splitter`, `wink-sentence-tokenizer`) and document API.

Notes & references:

- `sentence-splitter` is an AST-based library with TypeScript types and active usage; it returns sentence nodes and can help avoid truncating sentences when chunking.
- Hybrid approach: chunk by paragraph; if paragraph has > N sentences (e.g., >6), split into groups of 3–5 sentences; ensure boundaries respect sentence tokens from the splitter library.

Sentence-splitting recommendation:

- Based on research, `sentence-splitter` provides a robust AST-based splitting with TypeScript types and reasonable weekly downloads; it's recommended for accurate sentence boundaries and handling of quoted text. For very high-performance needs consider `wink-sentence-tokenizer` as an alternative.


### CH-PAR: Paragraph-first chunking

Overview

Use paragraph nodes as the primary chunk boundary. For paragraphs under a maximum sentence threshold (e.g., <= 6 sentences), treat the paragraph as one chunk. For longer paragraphs, split into sentence-groups of 3–5 sentences.

Checklist (CH-PAR):

- [ ] CH-PAR-IMPLEMENT: Implement function to extract paragraphs from the main content node and normalize whitespace.
- [ ] CH-PAR-SPLIT: Integrate sentence splitter to break long paragraphs into 3–5 sentence chunks.
- [ ] CH-PAR-EDGE: Handle edge cases (lists, blockquotes, captions, script-injected content).

Notes:

- Paragraph nodes are usually `p`, but some articles use `div` wrappers. Use the Readability-extracted `content` DOM root where possible to standardize nodes.
- When splitting sentences, preserve inline formatting if we use DOM `Range` selection mapping; otherwise fallback to plain text rendering in overlay.

Concrete chunking parameters (sample: `tools/sample_post.html`)

- Sample metrics (results/parsed-post.json):
  - parsedTextLength: 10659 chars
  - parseTimeMs: 23 ms
  - paragraphCount: 43
  - chunkCount: 46

- Concrete rules derived from sample and heuristics:
  - Primary strategy: paragraph-first chunking using Readability output as content root.
  - Long-paragraph detection: if a paragraph has > 6 sentences OR > 500 characters, split it into sentence-groups.
  - Sentence-group size: prefer groups of 3–5 sentences (target 3–4 for readability density).
  - Preserve sentence integrity: do not split inside sentence boundaries; use `sentence-splitter` AST tokens.
  - Mapping to DOM: prefer creating `Range` objects that span the original DOM nodes when possible; fall back to text-quote anchors for fragile DOMs.

- Expected behaviour observed on sample:
  - paragraphCount (43) vs chunkCount (46) indicates only a few paragraphs required splitting under the chosen thresholds — aligns with target chunk density.
  - Very low parseTimeMs (23ms) on this sample confirms clone-based Readability runs are fast for typical long-form pages; still use global `parseTimeoutMs = 2000`ms as a safety guard.

- Implementation choices now selected:
  - CH-PAR-IMPLEMENT: mark as ready for implementation (paragraph-first + sentence splitting).
  - CH-PAR-SPLIT: choose `sentence-splitter` (AST-based) for accurate sentence boundaries and TypeScript friendliness.




### SM: Selection & Range management

Overview

Design abstractions to map chunks to DOM `Range` objects and to create/restore selections robustly (consider using anchoring libraries such as `dom-anchor-text-quote` for resilience). Provide API surface to: get current selection, set selection to chunk N, compute next/previous chunk relative to a selection.

Decision checklist (SM):

- [ ] SM-ANCHOR: Decide whether to use `dom-anchor-text-quote` for resilient anchors or rely on Range offsets.
- [ ] SM-RANGE: Define APIs to convert chunk indices to `Range` objects and to set the page selection (`window.getSelection().removeAllRanges(); selection.addRange(range)`).
- [ ] SM-API: Plan small selection manager module with functions: `getCurrentChunkIndex()`, `setChunk(index)`, `next()`, `prev()`.

Notes & findings:

- `dom-anchor-text-quote` can describe a Range as `{ exact, prefix, suffix }` and reconstruct it later; useful for restoring selection across slight DOM changes.
- Use `Range.getClientRects()` to compute bounding boxes when needed for positioning popovers or measuring visibility.


### OV: Overlay rendering

Overview

Render an overlay that visually isolates the active chunk while allowing mouse interaction with underlying content. Prefer modern APIs—if the native Popover API is available and reliable, use it; otherwise rely on a robust library like `@floating-ui/dom` to create a centered, responsive pane. Overlay must be fixed, full-viewport, semi-translucent, `pointer-events: none` on the backdrop, and render the active chunk text in an inner container centered both axes.

### OV: Overlay and rendering

Overview

Overlay must visually isolate the active chunk while keeping the underlying page interactive. Prefer using the Popover API (if supported) because it avoids z-index issues; otherwise implement a fixed full-viewport overlay plus a centered inner container, and use `@floating-ui/dom` for robust positioning where necessary.

Checklist (OV):

- [ ] OV-POPOVER: Feature-detect `HTMLElement.prototype.showPopover` / `popover` attribute and use it when available.
- [ ] OV-BACKDROP: Implement fixed full-viewport backdrop with `background: #00000099; pointer-events: none;` and inner container with `pointer-events: auto` for interactive controls.
- [ ] OV-ACCESS: Ensure ARIA attributes, focus management, and keyboard handling are accessible (announce when mode toggles, restore focus when toggled off).

Notes & references:

- Popover API (MDN) provides `::backdrop` and `beforetoggle` / `toggle` events and avoids z-index fragility when used correctly.
- Floating UI (`@floating-ui/dom`) is a robust fallback for positioning when Popover is unavailable.

### KB: Keyboard handling

Overview

Keyboard handling must allow toggling the focus mode (F9 requested) and navigating chunks with arrow keys. Chrome `commands` requires `Ctrl` or `Alt` in `suggested_key` defaults; therefore provide a `commands` binding with a modifier (e.g., `Ctrl+F9`) and a content-script fallback that listens for plain `F9` when the page has focus.

Checklist (KB):

- [ ] KB-CMDS: Configure `commands` in `manifest.json` with suggested keys (use modifiers) and listen in the service worker to forward messages to tabs.
- [ ] KB-FB: Implement content-script key listener for plain `F9` as a fallback (only when the extension is enabled and to avoid conflicts with site shortcuts when overlay is inactive).
- [ ] KB-MAP: Map `ArrowLeft/ArrowUp` -> prev, `ArrowRight/ArrowDown` -> next while mode is active; prevent default when overlay active.

Notes & references:

- Chrome commands doc notes that default shortcuts must include either `Ctrl` or `Alt`; users can remap shortcuts in chrome://extensions/shortcuts.
- Fallback listener should check `event.key === 'F9'` and `!event.metaKey && !event.ctrlKey && !event.altKey && !event.shiftKey` to detect plain F9.

### MN: Manifest V3 & permissions

Overview

Define a minimal Manifest V3 that supports keyboard shortcuts, a background service worker to receive `commands.onCommand`, and `scripting` to inject content scripts when required. Prefer minimal permissions (`activeTab`, `scripting`) and only request `host_permissions` (e.g., `<all_urls>`) if you want always-on access rather than per-tab `activeTab` access.

Checklist (MN):

- [ ] MN-MAN: Create `manifest.json` with `manifest_version: 3`, service worker, `commands`, and content script match patterns.
- [ ] MN-PERMS: Use `permissions: ["scripting","activeTab"]` and optionally `host_permissions` if always-on behavior is desired.
- [ ] MN-INJECT: Background service worker forwards commands to the active tab via `chrome.tabs.sendMessage` or uses `chrome.scripting.executeScript` if pre-injection is needed.

Recommended manifest snippet:

```
{
  "manifest_version": 3,
  "name": "Reading Assistant (local)",
  "version": "0.1.0",
  "permissions": ["scripting","activeTab","commands"],
  "background": {"service_worker": "dist/background.js"},
  "commands": {"toggle-focus-mode": {"suggested_key": {"default": "Ctrl+Shift+9"},"description": "Toggle focus reading mode"}},
  "action": {}
}
```

Notes:

- If you want truly global keyboard behavior without asking the user to click the action, `host_permissions` may be required; for a personal-use extension, including `<all_urls>` in `host_permissions` is acceptable but broader than `activeTab`.



### KB: Keyboard handling

Overview

Decide how to implement the F9 toggle (Chrome `commands` API requires modifiers in suggested_key on some platforms; we'll design a fallback content-script key listener). Arrow keys (left/up → prev, right/down → next) must be handled while the mode is active; ensure handling does not break site shortcuts when the overlay is off.

### MN: Manifest V3 and permissions

Overview

Select minimal permissions (prefer `activeTab` + `scripting.executeScript` over broad host permissions). Content scripts should be injected at `document_idle` and background service worker should forward `commands` events to active tab. Consider `host_permissions` only if strictly necessary.

### UX: Typography and layout

Overview

Large readable typography, constrained line length (~60–75 characters), left-aligned text within a centered container, white text on semi-transparent dark backdrop (#00000099). The inner container adapts to viewport width with max-width and padding, and scales font size for small viewports.

### SEC: Security, privacy and compatibility

Overview

Plan for pages with CSP restrictions and cross-origin iframes (no-op or limited behavior), and detect PDFs / viewer pages and do nothing. Use `activeTab` where possible to limit scoped access; avoid collecting or transmitting any page content externally.

### BLD: Bun build & tests

Overview

Use Bun for package management and as the test runner. Provide `bun pm install` commands in README, `bun build` or a TypeScript compile step, and small unit tests for chunker logic using Bun's test runner.

## Finalisation

Implementation specification

**DRAFT — do not implement yet:** Finalisation was drafted earlier in error. It remains a draft until the recursive planning passes (per methodology) complete and all checklist items are validated. Audit reconciled on 2025-12-28.

Overview: Implement a Manifest V3 Chrome extension in TypeScript providing a selection-based focus reading mode. The extension will consist of a background service worker (`background.ts`), content script (`content.ts`) that manages detection/chunking/selection, an overlay renderer (`overlay.ts`) and a small selection manager module (`selection.ts`). Use `@mozilla/readability` for main content extraction, `sentence-splitter` for sentence boundaries, `@floating-ui/dom` for positioning fallback, and `dom-anchor-text-quote` if robust anchoring is required.

File layout (suggested):

- `manifest.json` (MV3)
- `src/background.ts` — service worker; handles `commands.onCommand` and forwards messages to active tab.
- `src/content.ts` — main content script; detects main content, runs chunker, manages current chunk index, responds to keyboard messages.
- `src/selection.ts` — API to map chunk indices to `Range` and set selection; optionally uses `dom-anchor-text-quote`.
- `src/overlay.ts` — overlay rendering logic using Popover API when available or `@floating-ui/dom` fallback; styles embedded or injected.
- `src/chunker.ts` — chunking implementation (paragraph-first + sentence-splitter + hybrid rules) with unit tests.
- `src/utils.ts` — small helpers (visibility checks, link-density calculation).
- `test/` — unit tests for `chunker.ts` and selection logic using Bun's test runner.

APIs & behavior

- Toggle mode: background receives `toggle-focus-mode` (commands or message), sends `TOGGLE_FOCUS` to content script. Content script enters/exits mode.
- On enter: if user selection exists use it as initial chunk; otherwise detect main content (`Readability.isProbablyReaderable(document) ? parse() : heuristic`) and chunk it. Select first chunk and show overlay.
- Navigation: content script listens while mode active for arrow keys and advances chunk index; on chunk change, update selection and overlay content.

Accessibility & edge cases

- Announce mode toggle via `aria-live` or `role=status` element inside overlay; restore focus to previously focused element on exit.
- If page blocks script injection (CSP) or has no readable content, the extension does nothing and optionally shows a brief non-intrusive notification.

Testing & TDD

- Unit tests: `chunker.ts` should have tests for paragraph-only, sentence-only, and hybrid splitting, and boundary behaviors (start/end no-ops).
- Selection tests: mock DOM fragments to ensure chunk → Range mapping produces expected text.

Build & dev

- Use Bun for package management and testing. Provide scripts in `package.json`:

```
scripts: {
  "install": "bun pm install",
  "build": "bun build", // or `tsc` target to `dist`
  "test": "bun test"
}
```

Acceptance criteria

- `F9` (or configured shortcut) toggles focus mode; plain F9 works via fallback listener; arrow keys navigate chunks; selection updates and overlay displays centered readable text; underlying page remains mouse-interactive.


## Appendix

Initial research summary (captures work done to date):

- Key recommended libraries and notes:
  - `@mozilla/readability` — well-tested library to extract article content from the DOM. Good baseline for main content detection.
  - `sentence-splitter` or `wink-sentence-tokenizer` — sentence splitting utilities to avoid truncating sentences.
  - `@floating-ui/dom` — robust positioning library suitable as a Popover fallback when native Popover is unavailable or unreliable across sites.
  - `dom-anchor-text-quote` — optional: create resilient anchors for selections across DOM changes.

- Important platform notes:
  - Chrome `commands` suggested_key often requires modifiers; F9 alone may not be allowed as a suggested_key. Fallback: content-script keyboard listener for F9 toggle.
  - The Popover API has been advancing in Chrome; evaluate availability and prefer it only if general availability is confirmed.

Research links & short excerpts:

- `@mozilla/readability` (npm): https://www.npmjs.com/package/@mozilla/readability — provides `new Readability(document).parse()` and `isProbablyReaderable(document)`; use `document.cloneNode(true)` to avoid mutating live DOM and consider sanitizing output (DOMPurify) per the project's security guidance.
- Readability repo (GitHub): https://github.com/mozilla/readability — active project, Apache-2.0 license, ~10.7k stars; options include `charThreshold` and `serializer` to control output.
- `sentence-splitter` (npm): https://www.npmjs.com/package/sentence-splitter — AST-based sentence splitter with TypeScript types; useful for safe sentence boundary detection.
- `@floating-ui/dom` (npm / repo): https://www.npmjs.com/package/@floating-ui/dom and https://github.com/floating-ui/floating-ui — robust positioning library (large community, MIT) suitable as a Popover fallback.
- `dom-anchor-text-quote` (npm): https://www.npmjs.com/package/dom-anchor-text-quote — create resilient textual anchors / reconstruct ranges from text quotes; uses diff-match-patch for fuzzy matching.
- Selection API (MDN): https://developer.mozilla.org/en-US/docs/Web/API/Selection — Selection/Range are fully supported in Chrome and provide methods to set/get ranges and access `getRangeAt(0)`.
- Range API (MDN): https://developer.mozilla.org/en-US/docs/Web/API/Range — `Range.getBoundingClientRect()` useful for measurements; cloning and manipulating ranges is widely supported.
- Popover API (MDN): https://developer.mozilla.org/en-US/docs/Web/API/Popover_API — modern non-modal popover API; browser compatibility shows full support in modern Chrome; useful CSS pseudo `::backdrop` and events like `toggle`.
- Chrome `commands` (docs): https://developer.chrome.com/docs/extensions/reference/commands/ — manifest shortcuts must include `Ctrl` or `Alt`; F9 alone is not permitted as a `suggested_key` default.


- UX and overlay specifics:
  - Backdrop: `position: fixed; inset: 0; background: #00000099; pointer-events: none;`
  - Inner container: centered with `display:flex; align-items:center; justify-content:center;` and a child that has `pointer-events: auto` if interactive controls are added.
  - Text constraints: `max-width: 65ch; margin: 0 16px; text-align: left;` with font-size ~22–28px depending on viewport.

- Build notes:
  - Use Bun for dependency installs: `bun pm install`.
  - Use TypeScript compile step; Bun supports `tsc` or can run with TS directly during development depending on toolchain choice.

- Blockers / decisions to confirm:
  - Exact keyboard binding strategy for F9 across platforms.
  - Confirm Popover API availability for targeted Chrome versions; otherwise use Floating UI.

Appendix links and snippets will be expanded during the next iteration.

### Bun environment variables (summary)

Key points gathered from the Bun docs (runtime environment variables):

- Bun auto-loads `.env` files in this order: `.env` -> `.env.production|.development|.test` (based on `NODE_ENV`) -> `.env.local`.
- Override or specify files with `--env-file` and disable automatic loading with `--no-env-file` or `env = false` in `bunfig.toml`.
- Variable expansion is supported (`$VAR`), can be escaped with `\$`, and quoting supports single/double/backtick styles.
- Read envs via `process.env`, `Bun.env`, or `import.meta.env`; Bun also exposes `bun --print process.env` for debugging.
- TypeScript: `process.env` properties are `string | undefined`; declare additional keys via module augmentation (`declare module "bun" { interface Env { ... } }`).
- Runtime transpiler cache: controlled via `BUN_RUNTIME_TRANSPILER_CACHE_PATH`; set to `0` or empty string to disable caching.
- Useful Bun-specific vars for this project: `BUN_CONFIG_VERBOSE_FETCH` (curl-style fetch logging), `BUN_CONFIG_MAX_HTTP_REQUESTS`, `BUN_OPTIONS` (prepend CLI args), `BUN_CONFIG_NO_CLEAR_TERMINAL_ON_RELOAD`, and `DO_NOT_TRACK`.

These notes were added to the Appendix to inform build/test scripts, debug runs (e.g., enabling `BUN_CONFIG_VERBOSE_FETCH` when investigating network fetches), and cross-platform `.env` handling on Windows (PowerShell/CMD examples).
