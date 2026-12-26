// pdf.js is loaded by URL in the browser, so Metro does not have to bundle it.
import { copyFileSync, mkdirSync } from 'node:fs';
mkdirSync('public/pdf', { recursive: true });
for (const f of ['pdf.min.mjs', 'pdf.worker.min.mjs']) copyFileSync(`node_modules/pdfjs-dist/legacy/build/${f}`, `public/pdf/${f}`);
