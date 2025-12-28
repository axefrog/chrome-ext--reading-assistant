This is a classic “string offset → DOM Range” problem. There’s no built-in API that does this directly, so the best approach is to **walk the text nodes in document order and map character offsets to a Range**.

Below is the **robust, production-grade pattern** used by reader modes, annotation tools, and extensions like Hypothes.is.

---

## High-level approach (recommended)

1. **Traverse visible text nodes** in the document in reading order
2. **Accumulate character counts** until you reach your `startOffset` and `endOffset`
3. **Create a DOM `Range`** using the corresponding text nodes and intra-node offsets
4. **Apply it to `window.getSelection()`**
5. (Optional) **Scroll into view**

This avoids relying on DOM structure, which is brittle.

---

## Core implementation

### Step 1: Collect text nodes

```js
function getTextNodes(root = document.body) {
  const walker = document.createTreeWalker(
    root,
    NodeFilter.SHOW_TEXT,
    {
      acceptNode(node) {
        if (!node.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
        if (!node.parentElement) return NodeFilter.FILTER_REJECT;

        const style = window.getComputedStyle(node.parentElement);
        if (style.display === "none" || style.visibility === "hidden") {
          return NodeFilter.FILTER_REJECT;
        }

        return NodeFilter.FILTER_ACCEPT;
      }
    }
  );

  const nodes = [];
  while (walker.nextNode()) {
    nodes.push(walker.currentNode);
  }
  return nodes;
}
```

---

### Step 2: Convert string offsets → DOM Range

```js
function rangeFromOffsets(start, end, root = document.body) {
  const textNodes = getTextNodes(root);

  let charCount = 0;
  let startNode, startOffset;
  let endNode, endOffset;

  for (const node of textNodes) {
    const textLength = node.nodeValue.length;

    if (!startNode && charCount + textLength >= start) {
      startNode = node;
      startOffset = start - charCount;
    }

    if (charCount + textLength >= end) {
      endNode = node;
      endOffset = end - charCount;
      break;
    }

    charCount += textLength;
  }

  if (!startNode || !endNode) {
    throw new Error("Offsets out of bounds");
  }

  const range = document.createRange();
  range.setStart(startNode, startOffset);
  range.setEnd(endNode, endOffset);

  return range;
}
```

---

### Step 3: Apply selection

```js
function selectOffsets(start, end) {
  const range = rangeFromOffsets(start, end);
  const selection = window.getSelection();
  selection.removeAllRanges();
  selection.addRange(range);

  range.startContainer.parentElement?.scrollIntoView({
    behavior: "smooth",
    block: "center"
  });
}
```

Usage:

```js
selectOffsets(120, 250);
```

---

## Important gotchas (and how to handle them)

### 1. Whitespace normalization

Your extracted content string must match the DOM’s text concatenation exactly.

**Best practice:**
Generate your “content string” using the **same traversal logic** as above so offsets stay aligned.

---

### 2. Layout-dependent text

CSS `::before`, `::after`, hidden elements, collapsed whitespace, or JS-rendered content can desync offsets.

**Mitigation:**

* Ignore pseudo-content
* Filter invisible text nodes
* Avoid `innerText` (it reflows text)

---

### 3. Iframes

Selections **cannot cross iframe boundaries**.

If content may be inside iframes:

* Detect iframe roots
* Perform selection inside the correct frame

---

### 4. React / SPA re-renders

Ranges become invalid after DOM updates.

**Solution:**

* Recompute range after navigation/render
* Or store `(nodePath, offset)` instead of raw offsets

---

## Alternative approaches (when offsets are unstable)

### ✅ XPath / TextQuoteSelector (Hypothes.is style)

Store:

```json
{
  "exact": "selected text",
  "prefix": "...",
  "suffix": "..."
}
```

Then re-locate via fuzzy matching.

More resilient across DOM changes, but slower.

---

### ❌ CSS selectors

Not viable for arbitrary text selections.

---

## TL;DR (best practice)

> **Use a TreeWalker to map global string offsets to text nodes and build a DOM Range.**

This is:

* Fast
* Deterministic
* Chrome-extension safe
* Battle-tested
