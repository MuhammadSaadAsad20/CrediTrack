/**
 * Writes sample/ali-raza-sample-report.pdf, the fictional Credit Report used for the upload demo.
 * Dates are placed around the demo day:  npm run sample -- 2027-01-05   (default: today)
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { delimiter, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { dayOf } from '../src/logic/dates';

const day = process.argv[2] ?? dayOf(new Date());
if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) throw new Error('Give the demo day as YYYY-MM-DD.');
const browser = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(existsSync);
if (!browser) throw new Error('Microsoft Edge or Google Chrome is needed to make the PDF.');

// The server owns the report's wording, so the PDF always matches what it can read.
const home = homedir();
const text = execFileSync('cargo', ['run', '--quiet', '--', 'sample-report', day], {
  cwd: resolve('../server'), encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'],
  env: { ...process.env, SQLX_OFFLINE: 'true', CARGO_TARGET_DIR: join(home, '.creditrack', 'target'), PATH: join(home, '.cargo', 'bin') + delimiter + process.env.PATH },
});
const body = text.trim().split('\n').map((l, i) => (i === 0 ? `<h1>${l}</h1>` : i === 1 ? `<p class="note">${l}</p>` : /^Loan \d+$/.test(l) ? `<h2>${l}</h2>` : `<p>${l}</p>`)).join('\n');
const page = `<!doctype html><meta charset="utf-8"><title>Sample report</title><style>
@page{margin:18mm}body{font:13px/1.65 Segoe UI,Arial,sans-serif;color:#0B1B33}h1{font-size:24px;color:#007A4D;margin:0}h2{font-size:17px;margin:18px 0 4px}p{margin:0}
.note{background:#FFF3D6;padding:8px 12px;margin:10px 0 16px;font-weight:600}</style>${body}`;

const work = mkdtempSync(join(tmpdir(), 'creditrack-'));
mkdirSync('sample', { recursive: true });
const out = resolve('sample/ali-raza-sample-report.pdf');
try {
  writeFileSync(join(work, 'report.html'), page);
  execFileSync(browser, ['--headless=new', '--disable-gpu', `--user-data-dir=${join(work, 'profile')}`, '--no-pdf-header-footer', `--print-to-pdf=${out}`, pathToFileURL(join(work, 'report.html')).href], { stdio: 'ignore', timeout: 60_000 });
} finally {
  try { rmSync(work, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch { /* the browser may still hold its profile */ }
}
console.log(`Wrote ${out} for a demo on ${day}`);
