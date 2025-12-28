#!/usr/bin/env bash
# Install dependencies and Playwright Chromium, then run the TypeScript smoke script.

set -euo pipefail

echo "Installing npm deps..."
npm install

echo "Installing Playwright browsers (Chromium)..."
npx playwright install chromium

echo "Running readability smoke test..."
node --loader ts-node/esm scripts/smoke-readability.ts

echo "Done. Results in results/readability-smoke.json"
