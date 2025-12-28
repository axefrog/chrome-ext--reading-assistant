# Content-detection heuristics & thresholds

This document summarises a conservative heuristic fallback and tuned thresholds derived from a small smoke-run (`results/readability-smoke-fetch.json`). Use these values as initial defaults and iterate after wider testing.

Summary of observed parse timings (sample): median parseTime ≈ 325ms, 95th ≈ 1912ms. Parsed text lengths vary widely (74 — tiny, 199k — encyclopedia). Based on this:

- Decision: Use Readability-first but gate and schedule parse work. If `isProbablyReaderable` is true, run `parse()` on a cloned document but with a timeout and off-main scheduling. If `isProbablyReaderable` is false or parse times out/returns very small content, run the heuristic fallback.

Recommended numeric thresholds (initial):

- minCharThreshold: 400
- linkDensityThreshold: 0.33
- parseTimeoutMs: 1000  # abort parse after 1s and fallback to heuristic
- parseMedianHintMs: 300
- maxSentencesBeforeSplit: 6
- sentenceGroupSize: 3  # group 3-5 sentences when splitting long paragraphs

Pseudocode

```text
function detectMainContent(document) -> { rootNode, method }
  if (Readability.isProbablyReaderable(document)) {
    // schedule parse off the critical path
    scheduleIdle(() => {
      const clone = document.cloneNode(true);
      const parsed = timedParse(clone, parseTimeoutMs);
      if (parsed && parsed.textContent.length >= minCharThreshold) {
        return { rootNode: parsed.contentDom || parsed, method: 'readability' };
      }
      // parse failed or too-small -> fall through to heuristic
    });
    // optimistically also compute heuristic in parallel (cheap) and use if parse delayed
  }

  // Heuristic fallback (fast):
  const candidate = heuristicFind(document, { minCharThreshold, linkDensityThreshold });
  if (candidate) return { rootNode: candidate, method: 'heuristic' };

  return { rootNode: null, method: 'none' };

function timedParse(documentClone, timeoutMs) -> parsed|null
  // run parse synchronously but enforce a timeout by racing with a timer
  return Promise.race([
    Promise.resolve(new Readability(documentClone).parse()),
    new Promise((_, reject) => setTimeout(() => reject(new Error('parse-timeout')), timeoutMs))
  ]).catch(() => null);

function heuristicFind(document, { minCharThreshold, linkDensityThreshold })
  // find article/main elements, score by visible text length minus link text length
  const candidates = document.querySelectorAll('article, main, [role="main"], body > div');
  let best = null; let bestScore = 0;
  for (el of candidates) {
    const visibleText = getVisibleText(el);
    const linkText = getVisibleText(el, 'a');
    const linkDensity = linkText.length / Math.max(1, visibleText.length);
    const score = visibleText.length * (1 - linkDensity);
    if (visibleText.length >= minCharThreshold && linkDensity <= linkDensityThreshold && score > bestScore) {
      best = el; bestScore = score;
    }
  }
  return best;
```

Integration notes

- Use `isProbablyReaderable(document)` as an inexpensive gate.
- Always parse a clone to avoid mutating the live page.
- Use `requestIdleCallback` or `setTimeout(...,0)` to schedule parse off the critical path, and set a parse timeout (1s) to avoid long blocking on heavy pages.
- Collect telemetry (local-only debug logs) for parseTimeMs and parsedTextLength to refine thresholds.
# Content-Transformation Heuristics & Fallbacks

This document specifies a concise fallback algorithm (Readability -> heuristic -> no-op) and recommended numeric thresholds for deciding when to apply content transformation when Readability either fails or is considered unsuitable.

**Algorithm (high level)**

1. Attempt to parse the page with `Readability(document)`.
   - If `parse()` returns a non-null article with sufficient text, accept it.
2. If Readability fails or returns very small content, run the heuristic fallback.
3. If the heuristic also fails to identify article-like content, do nothing (no-op).

**Pseudocode**

```pseudo
function selectContent(document):
  // Attempt Readability first
  try:
    article = Readability(document).parse()
  catch e:
    article = null

  if article != null:
    if article.textContent.length >= minCharThreshold:
      return { source: 'readability', content: article }

  // Heuristic fallback
  heuristicResult = heuristicDetect(document)
  if heuristicResult.isArticle:
    content = heuristicExtract(document, heuristicResult)
    if content.length >= minCharThreshold:
      return { source: 'heuristic', content }

  // Otherwise, no-op
  return { source: 'none', content: null }

function heuristicDetect(document):
  bodyText = extractVisibleText(document.body)
  linkDensity = countLinkText(bodyText) / bodyText.length
  sentenceCount = countSentences(bodyText)

  isArticle = (bodyText.length >= minCharThreshold)
              and (linkDensity <= linkDensityThreshold)
              and (sentenceCount >= minSentencesThreshold)

  return { isArticle, bodyText, linkDensity, sentenceCount }

function heuristicExtract(document, heuristicResult):
  // If the body is long, return it; otherwise try grouping paragraphs
  if heuristicResult.bodyText.length >= minCharThreshold:
    return heuristicResult.bodyText

  // Split into paragraph-like blocks and return the largest contiguous group
  blocks = splitIntoParagraphs(document)
  groups = groupAdjacent(blocks, maxSentencesBeforeSplit)
  best = pickGroupWithMostSentences(groups, groupSentenceCount)
  return joinText(best)
```

**Recommended numeric thresholds**

- `minCharThreshold = 400`
  - Rationale: Balances excluding short posts, comments, and sidebars while including typical article intros and longer blog posts.
- `linkDensityThreshold = 0.33` (33%)
  - Rationale: Article content tends to have substantially more plain text than links; higher link density usually indicates navigation/TOC or link lists.
- `minSentencesThreshold = 6`
  - Rationale: Ensures content has some minimum narrative length; helps filter out lists or very short notes.
- `maxSentencesBeforeSplit = 5`
  - Rationale: When grouping paragraphs, split very long paragraphs to avoid combining unrelated blocks.
- `groupSentenceCount = 8`
  - Rationale: Prefer contiguous blocks totaling ~8 sentences to identify a coherent article segment.

If you run the provided smoke tests and observe parsedTextLength statistics, tune `minCharThreshold` to sit around the 10th percentile of observed article lengths to avoid false positives while still capturing most articles.

**Integration notes**

- Keep Readability-first: it provides robust structural extraction and metadata (title, byline, excerpt). Use the heuristic only as a fallback.
- When calling Readability in a live page, call it on a cloned DOM (`document.cloneNode(true)` or a serialized clone) to avoid mutations to the live page and to allow safe re-parsing.
- Log parseTimeMs (the script records this) and consider a timeout fallback if parse exceeds ~2000ms.

**Incorporation instructions**

1. Add this selection wrapper around your content-script entry point.
2. Call Readability first and accept results that meet `minCharThreshold`.
3. If Readability returns null or too-short text, call `heuristicDetect` using visible-text extraction (ignore hidden elements and stopwords), compute link density and sentence counts, and apply thresholds above.
4. If heuristic selects content, mark the source as `heuristic` for telemetry.

**Notes on tuning**

- If your site set has many short but legitimate articles (e.g., news briefs), lower `minCharThreshold` to 250.
- If you get many false positives from list pages (index pages), lower `linkDensityThreshold` or increase `minSentencesThreshold`.
