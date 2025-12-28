// Paragraph-first chunker implementation
// - Parses HTML content (assumes Readability content innerHTML or raw article HTML)
// - Splits into paragraph-level chunks; long paragraphs are split into sentence groups

import { JSDOM } from "jsdom";

export type Chunk = {
  id: number;
  text: string;
  paragraphIndex: number;
  sentenceCount: number;
};

export type ChunkOptions = {
  longParagraphSentenceThreshold?: number; // > this -> split
  longParagraphCharThreshold?: number; // > this -> split
  sentenceGroupSize?: number; // preferred sentences per group for splits
};

const DEFAULTS: Required<ChunkOptions> = {
  longParagraphSentenceThreshold: 6,
  longParagraphCharThreshold: 500,
  sentenceGroupSize: 3,
};

function normalizeWhitespace(s: string) {
  return s.replace(/\s+/g, " ").trim();
}

function splitIntoSentences(text: string): string[] {
  // Lightweight sentence splitter: split on sentence-ending punctuation followed by space
  // This is intentionally conservative and good enough for chunking purposes.
  const sentences: string[] = [];
  const re = /([^.!?\n]+[.!?])(?:\s+|$)/g;
  let m: RegExpExecArray | null;
  let lastIndex = 0;
  while ((m = re.exec(text)) !== null) {
    sentences.push(m[1].trim());
    lastIndex = re.lastIndex;
  }
  if (lastIndex < text.length) {
    const tail = text.slice(lastIndex).trim();
    if (tail) sentences.push(tail);
  }
  return sentences.length ? sentences : [text];
}

export function chunkHtmlContent(html: string, opts?: ChunkOptions): Chunk[] {
  const options = { ...DEFAULTS, ...(opts || {}) };
  const dom = new JSDOM(html);
  const doc = dom.window.document;

  // Prefer explicit <p> elements under the body/article; fall back to top-level text nodes
  const paragraphs: string[] = [];

  // Look for p elements first
  const pEls = Array.from(doc.querySelectorAll("p"));
  if (pEls.length > 0) {
    for (const p of pEls) {
      const txt = normalizeWhitespace(p.textContent || "");
      if (txt) paragraphs.push(txt);
    }
  } else {
    // fallback: split body text by two newlines
    const bodyText = normalizeWhitespace(doc.body.textContent || "");
    for (const part of bodyText.split(/\n{2,}|\r\n{2,}/)) {
      const txt = normalizeWhitespace(part);
      if (txt) paragraphs.push(txt);
    }
  }

  const chunks: Chunk[] = [];
  let chunkId = 0;

  paragraphs.forEach((para, pIdx) => {
    const charLen = para.length;
    const sentences = splitIntoSentences(para);
    if (
      sentences.length <= options.longParagraphSentenceThreshold &&
      charLen <= options.longParagraphCharThreshold
    ) {
      chunks.push({ id: chunkId++, text: para, paragraphIndex: pIdx, sentenceCount: sentences.length });
      return;
    }

    // split into groups of sentenceGroupSize
    const groupSize = Math.max(2, options.sentenceGroupSize);
    for (let i = 0; i < sentences.length; i += groupSize) {
      const group = sentences.slice(i, i + groupSize).join(" ");
      chunks.push({ id: chunkId++, text: normalizeWhitespace(group), paragraphIndex: pIdx, sentenceCount: splitIntoSentences(group).length });
    }
  });

  return chunks;
}

export function chunkTextContent(text: string, opts?: ChunkOptions): Chunk[] {
  // helper when only plain text is available; split paragraphs by blank lines
  const html = `<body>${text.replace(/(\r\n|\n){2,}/g, "</p><p>")}</body>`;
  return chunkHtmlContent(html, opts);
}
