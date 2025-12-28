import { test, expect } from "bun:test";
import { chunkHtmlContent, chunkTextContent } from "../src/chunker";

test("chunkHtmlContent splits paragraphs and long paragraphs", () => {
  const html = `
    <article>
      <p>Short paragraph one.</p>
      <p>Short paragraph two.</p>
      <p>Long paragraph. Sentence one. Sentence two. Sentence three. Sentence four. Sentence five. Sentence six. Sentence seven. Sentence eight.</p>
    </article>
  `;

  const chunks = chunkHtmlContent(html, { longParagraphSentenceThreshold: 6, sentenceGroupSize: 3 });
  // Expect first two paragraphs as single chunks, long paragraph split into groups of 3 sentences => 3 groups
  expect(chunks.length).toBe(1 + 1 + 3);
  expect(chunks[0].text).toContain("Short paragraph one");
  expect(chunks[1].text).toContain("Short paragraph two");
  // last chunk should contain sentence eight
  expect(chunks[chunks.length - 1].text).toContain("Sentence eight");
});

test("chunkTextContent fallback on plain text", () => {
  const text = `First paragraph.

Second paragraph is longer. It has a sentence. Another sentence. Yet another sentence. And one more.`;
  const chunks = chunkTextContent(text, { longParagraphSentenceThreshold: 4, sentenceGroupSize: 2 });
  // first paragraph is single chunk, second splits into groups of 2 sentences -> expect 1 + 2
  expect(chunks.length).toBe(3);
});
