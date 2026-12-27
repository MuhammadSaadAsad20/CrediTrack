/**
 * Photographs the real app and admin panel for the design board and the videos, telling Ali's story from sign-in to
 * the late loan. Also measures where things are on each screen, so the videos can ring and zoom them.
 *
 *   1. Start a clean demo:  CrediTrack-demo.cmd        2. python build_all.py   (runs this file)
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

const here = dirname(fileURLToPath(import.meta.url)), OUT = join(here, 'png');
const W = 390, H = 844, INSET = 34; // INSET: room for the phone's own status bar
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const env = Object.fromEntries(readFileSync(join(homedir(), '.creditrack', 'dev.env'), 'utf8').split(/\r?\n/).filter((l) => /^\w+=/.test(l)).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1).trim()]));
const rects = {};

/** Runs in the page. `spec` is [from, to, extra below, inset] (texts, @ for an aria-label, a number for an input) or a single text for the box around it. */
function measure(spec) {
  const seen = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && e.checkVisibility({ visibilityProperty: true }); };
  const leaf = (t) => {
    if (t[0] === '@') return [...document.querySelectorAll('[aria-label]')].filter((e) => seen(e) && e.getAttribute('aria-label').startsWith(t.slice(1))).pop();
    const all = [...document.querySelectorAll('#root *')].filter((e) => seen(e) && ![...e.children].some((c) => c.textContent.trim().startsWith(t)));
    const e = all.filter((e) => e.textContent.trim() === t).pop() ?? all.filter((e) => e.textContent.trim().startsWith(t)).pop();
    if (!e) throw new Error('not on screen: ' + t);
    return e;
  };
  const at = (x) => (typeof x === 'number' ? [...document.querySelectorAll('input')].filter(seen)[x].parentElement : leaf(x)).getBoundingClientRect();
  if (Array.isArray(spec)) { const [from, to, below = 0, inset = 0] = spec, a = at(from), b = at(to); return [20 + inset, a.top, 350 - 2 * inset, b.bottom + below - a.top].map(Math.round); }
  let e = leaf(spec);
  while (['rgba(0, 0, 0, 0)', 'rgb(255, 255, 255)'].includes(getComputedStyle(e).backgroundColor)) e = e.parentElement;
  const r = e.getBoundingClientRect();
  return [r.left, r.top, r.width, r.height].map(Math.round);
}

async function borrower(browser) {
  const p = await (await browser.createBrowserContext()).newPage();
  const cdp = await p.createCDPSession();
  const size = (h) => p.setViewport({ width: W, height: h, deviceScaleFactor: 3 });
  await size(H);
  await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: INSET, topMax: INSET } });
  const text = () => p.evaluate(() => document.body.innerText);
  const has = async (t) => { for (let i = 0; i < 60; i++) { if ((await text()).includes(t)) return sleep(500); await sleep(200); } throw new Error(`"${t}" did not appear. Is this a clean demo? On screen: ${(await text()).slice(0, 300)}`); };
  const click = async (t, exact = true) => {
    for (let i = 0; i < 30; i++) {
      const ok = await p.evaluate((t, exact) => {
        const is = (s) => s && (exact ? s.trim() === t : s.includes(t));
        const e = [...document.querySelectorAll('[role=button],[role=checkbox],[role=link],[role=radio]')].filter((x) => x.getBoundingClientRect().height > 0 && (is(x.getAttribute('aria-label')) || is(x.textContent))).pop();
        e?.click();
        return !!e;
      }, t, exact);
      if (ok) return sleep(450);
      await sleep(200);
    }
    throw new Error('no button: ' + t);
  };
  const fill = async (i, v) => { const vis = []; for (const e of await p.$$('input')) if (await e.isVisible()) vis.push(e); await vis[i].click({ count: 3 }); await vis[i].type(v, { delay: 10 }); };
  const pin = async () => { for (const c of '4826') { await p.keyboard.press(c); await sleep(120); } await sleep(700); };
  const quiet = () => p.evaluate(() => [...document.querySelectorAll('[role=status] [role=button]')].pop()?.click()).then(() => sleep(300));
  const shot = async (id, name, areas = {}) => {
    const extra = await p.evaluate(() => Math.max(0, ...[...document.querySelectorAll('div')].filter((e) => e.getBoundingClientRect().height > 0 && getComputedStyle(e).overflowY === 'auto').map((e) => e.scrollHeight - e.clientHeight)));
    const h = H + extra;
    await size(h);
    await sleep(500);
    await p.evaluate(() => { document.activeElement?.blur(); document.querySelectorAll('div').forEach((e) => { if (e.scrollTop) e.scrollTop = 0; }); });
    await sleep(300);
    rects[id] = { h };
    for (const [k, spec] of Object.entries(areas)) rects[id][k] = await p.evaluate(measure, spec);
    await p.screenshot({ path: join(OUT, name + '.png') });
    await size(H);
    console.log(name, h);
  };
  const pick = async (field, days) => {
    const now = new Date(Date.now() + 5 * 3600e3), want = new Date(now.getTime() + days * 864e5);
    await click(field, false);
    for (let n = (now.getUTCFullYear() - want.getUTCFullYear()) * 12 + now.getUTCMonth() - want.getUTCMonth(); n > 0; n--) await click('Previous month');
    await click(`${want.getUTCDate()} ${want.toLocaleString('en', { month: 'short', timeZone: 'UTC' })} ${want.getUTCFullYear()}`);
  };

  await p.goto('http://localhost:3100', { waitUntil: 'networkidle2' });
  await has('Borrow safely.');
  await fill(0, '300 1234567'); await fill(1, '3520212345671');
  await p.evaluate(() => document.querySelector('[role=checkbox]').click()); await sleep(300);
  await shot('signin', '01-welcome-sign-in', { phone: ['Mobile number', 0], cnic: ['CNIC number', 1] });
  await click('Send code'); await has('Demo code');
  const code = (await text()).match(/Demo code: (\d{6})/)[1];
  await fill(0, code.slice(0, 5));
  await shot('otp', '02a-code-entry-otp', { otp: ['Code', 0] });
  await fill(0, code); await has('Create a 4-digit PIN');
  await shot('createpin', '02b-code-entry-create-pin');
  await pin(); await has('Enter it once more'); await pin(); await has('Add your credit');
  await shot('report', '02d-add-credit-report', { upload: ['Upload my credit report', 'Choose PDF', 16] });
  await click('Try Ali’s sample report'); await has('We found'); await click('Looks right, continue'); await has('Assalam'); await quiet();
  await click('Add Loan'); await has('Amount you received');
  await fill(0, 'Qarzilla'); await fill(1, '12000'); await pick('Day you took it', -30); await fill(2, '14400'); await pick('Due date', -2); await has('Not on SECP');
  await shot('addloan', '05-add-loan', { lender: ['Lender (app or company)', 'Not on SECP’s list of', 12] });
  await click('Save loan'); await has('is late'); await quiet();
  await shot('home', '03-home', { dues: ['To pay this week', 'Rs\u00a014,400 of this'], gauge: ['Credit Health', 'Fair'], official: ['Official score', 'Official score'] });
  await click('See why.', false); await has('What is shaping it');
  await shot('health', '04-credit-health', { factors: ['What is shaping it', '3 of 3 paid'], tip: 'Best next step' });
  await click('Back');
  await click('Loan Calculator'); await has('Amount offered'); await fill(0, 'Rozi Credit'); await fill(1, '20000'); await fill(3, '3600'); await has('New-loan Check');
  await shot('calc', '06-loan-calculator', { payback: ['Amount offered', 'Yearly rate'], limits: ['SECP limits', 'Highest yearly rate'], check: ['New-loan Check', 'Pay Qarzilla first', 14] });
  await click('Back');
  await click('Analyse'); await has('Missed-payment risk');
  await shot('analyse', '07-analyse', { risk: ['Missed-payment risk', 'An AI estimate'], why: ['How we got there', 'Your risk'], cycle: 'This looks like a debt cycle' });
  await click('Back');
  await click('Open Qistly'); await has('Left to pay');
  await shot('loan', '08-loan-details', { next: 'Next payment', rem: ['Reminders for', 'Every day while'] });
  await click('Back');
  await click('Lender Check'); await has('Check a loan app'); await fill(0, 'Qarzilla'); await has('Not on SECP');
  await shot('lender', '09-lender-check', { result: 'Not on SECP’s approved list', perms: ['This app asks for', 'Your SMS', 0, 14] });
  await click('Profile'); await has('How we protect you');
  await shot('profile', '10-profile-settings');
  const hide = (v) => p.evaluate((v) => { for (const [k, x] of [['visibilityState', v ? 'hidden' : 'visible'], ['hidden', v]]) Object.defineProperty(document, k, { value: x, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }, v);
  await hide(true); await sleep(300); await hide(false); await has('Enter your PIN');
  await shot('pinlock', '02c-code-entry-pin-lock', { session: ['Session ends', 'Session ends'], pins: ['@0 of 4', '@0 of 4', 0, 105] });
  await pin(); await has('How we protect you');
  await click('اردو'); await sleep(900); await click('ہوم', false); await sleep(900);
  await shot('home-ur', '03u-home-urdu');
  await click('جائزہ', false); await sleep(1200);
  await shot('analyse-ur', '07u-analyse-urdu');
}

async function admin(browser) {
  const p = await (await browser.createBrowserContext()).newPage();
  await p.setViewport({ width: 1440, height: 900, deviceScaleFactor: 2 });
  await p.goto('http://localhost:5173', { waitUntil: 'networkidle2' });
  await p.type('input[type=email]', env.ADMIN_EMAIL); await p.type('input[type=password]', env.ADMIN_PASSWORD);
  await p.click('form button'); await p.waitForSelector('.shell');
  for (const [id, name] of [['lenders', '11a-admin-secp-lender-list'], ['overview', '11b-admin-overview']]) {
    await p.evaluate((id) => { location.hash = id; }, id);
    await p.waitForSelector('table'); await sleep(1200);
    await p.screenshot({ path: join(OUT, name + '.png') });
    console.log(name);
  }
}

mkdirSync(OUT, { recursive: true });
const browser = await puppeteer.launch({ executablePath: process.env.BROWSER ?? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', args: ['--hide-scrollbars'] });
try { await borrower(browser); await admin(browser); } finally { await browser.close(); }
writeFileSync(join(here, '..', 'video', 'build', 'rects.json'), JSON.stringify(rects, null, 1));
