#!/usr/bin/env bun
import fs from 'fs/promises';
import path from 'path';
import { performance } from 'perf_hooks';
import { JSDOM } from 'jsdom';
import { Readability } from '@mozilla/readability';

function splitSentences(text){
  return text
    .replace(/\n+/g, ' ')
    .trim()
    .match(/[^.!?]+[.!?]+(\s|$)|[^.!?]+$/g) || [text];
}

function chunkParagraph(parText, maxSentences=5){
  const sents = splitSentences(parText);
  if (sents.length <= maxSentences) return [parText.trim()];
  const chunks = [];
  for (let i=0;i<sents.length;i+=maxSentences){
    const slice = sents.slice(i, i+maxSentences).join(' ').trim();
    if (slice) chunks.push(slice);
  }
  return chunks;
}

async function main(){
  const argv = process.argv.slice(2);
  if (argv.length === 0){
    console.error('Usage: bun tools/parse-html.js path/to/file.html');
    process.exit(2);
  }
  const filePath = path.resolve(argv[0]);
  const html = await fs.readFile(filePath, 'utf8');
  const dom = new JSDOM(html, { url: 'https://example.local/' });
  const doc = dom.window.document;
  const t0 = performance.now();
  const parsed = new Readability(doc).parse();
  const t1 = performance.now();

  const text = (parsed?.textContent || '').trim();
  const rawContent = parsed?.content || '';
  // crude paragraph extraction from content HTML
  const paragraphs = rawContent
    .replace(/<\s*br\s*\/?>/gi, '\n')
    .replace(/<\/?p[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .split(/\n+/)
    .map(s => s.trim())
    .filter(Boolean);

  const chunks = [];
  paragraphs.forEach((p, idx) => {
    const groups = chunkParagraph(p, 5);
    groups.forEach(g => chunks.push({ paragraphIndex: idx, charLength: g.length, text: g }));
  });

  const out = {
    filename: path.basename(filePath),
    title: parsed?.title || null,
    excerpt: parsed?.excerpt || null,
    parsedTextLength: text.length,
    parseTimeMs: Math.round(t1 - t0),
    paragraphCount: paragraphs.length,
    chunkCount: chunks.length,
    topChunksSample: chunks.slice(0,6),
  };

  const resultsDir = path.join(process.cwd(), 'results');
  try { await fs.mkdir(resultsDir, { recursive: true }); } catch(e){}
  const outPath = path.join(resultsDir, 'parsed-post.json');
  await fs.writeFile(outPath, JSON.stringify({ meta: out, chunks }, null, 2), 'utf8');
  console.log(JSON.stringify({ meta: out }, null, 2));
  console.log('Wrote results to', outPath);
}

main().catch(err => { console.error(err); process.exit(2); });
