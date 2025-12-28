Mapping a flat string index back to the DOM is a classic challenge because the browser's `Selection` and `Range` APIs require specific **DOM Nodes** and **local offsets** within those nodes, rather than a global index.

Since you are using **Vanilla TypeScript**, the most robust approach is to use a `TreeWalker` to traverse the text nodes of the document while keeping a running count of the characters encountered.

### The Strategy: Character Accumulation

To make this work, your "extraction" logic and your "selection" logic must treat the DOM exactly the same (e.g., how you handle newlines or hidden elements).

1. **Iterate** through all text nodes within the target container (usually `document.body`).
2. **Track** the cumulative length of text seen so far.
3. **Identify** the specific text nodes where your `start` and `end` offsets fall.
4. **Calculate** the local offset within those specific nodes.
5. **Apply** the range to the `window.getSelection()`.

### Implementation

Here is a clean, dependency-free TypeScript function to handle this:

```typescript
/**
 * Programmatically sets the browser selection based on global text offsets.
 */
function setSelectionByOffsets(container: HTMLElement, start: number, end: number): void {
  const selection = window.getSelection();
  if (!selection) return;

  const range = document.createRange();
  let currentOffset = 0;
  let startNode: Node | null = null;
  let startLocalOffset = 0;
  let endNode: Node | null = null;
  let endLocalOffset = 0;

  // TreeWalker to find only text nodes
  const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT, null);

  let currentNode = walker.nextNode();
  while (currentNode) {
    const textLength = currentNode.textContent?.length || 0;

    // Check if start offset is within this node
    if (!startNode && currentOffset + textLength >= start) {
      startNode = currentNode;
      startLocalOffset = start - currentOffset;
    }

    // Check if end offset is within this node
    if (!endNode && currentOffset + textLength >= end) {
      endNode = currentNode;
      endLocalOffset = end - currentOffset;
      break; // Found both, we can stop
    }

    currentOffset += textLength;
    currentNode = walker.nextNode();
  }

  if (startNode && endNode) {
    range.setStart(startNode, startLocalOffset);
    range.setEnd(endNode, endLocalOffset);

    selection.removeAllRanges();
    selection.addRange(range);

    // Optional: Scroll the selection into view
    const rect = range.getBoundingClientRect();
    if (rect.top < 0 || rect.bottom > window.innerHeight) {
      startNode.parentElement?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }
}

```

---

### Crucial Considerations

#### 1. Content Extraction Parity

If your "clean" string was generated using `element.innerText`, it likely normalized whitespace and ignored hidden elements (like `<script>` or CSS-hidden divs). If you use `node.textContent` in your `TreeWalker`, the offsets will drift because `textContent` includes hidden text and raw whitespace.

> **Recommendation:** Ensure your extraction logic uses the exact same property (`textContent` is generally more predictable for index mapping) as your `TreeWalker` traversal.

#### 2. The "Collapsed Whitespace" Trap

Browsers often collapse multiple spaces in the HTML source into a single space in the viewport. If your extraction logic used a regex to "clean" the string (e.g., `.replace(/\s+/g, ' ')`), your indices will no longer match the DOM nodes. You must perform the selection mapping against the **unmodified** text content of the nodes.

#### 3. Shadow DOM

If the Chrome extension needs to select text inside Web Components or certain site-specific widgets, a standard `TreeWalker` on `document.body` won't see inside Shadow Roots. You would need to check for `shadowRoot` and traverse those separately.
