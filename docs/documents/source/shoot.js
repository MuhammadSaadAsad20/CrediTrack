// Drives the locally running app and admin panel with made-up details and saves screenshots. Deletes nothing.
const pp = require('puppeteer-core'), fs = require('fs'), os = require('os'), path = require('path');
const OUT = path.join(__dirname, process.env.OUT || 'shots');
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const env = Object.fromEntries(fs.readFileSync(path.join(os.homedir(), '.creditrack', 'dev.env'), 'utf8').split(/\r?\n/).filter((l) => l.includes('=') && l[0] !== '#').map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]));
const day = (n) => new Date(Date.now() + 5 * 3600e3 + n * 864e5);
const M = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const label = (d) => `${d.getUTCDate()} ${M[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
const only = process.argv[2]; // "admin" takes the admin screenshots only

async function borrower(b) {
  const p = await (await b.createBrowserContext()).newPage();
  const W = 390, H = 844;
  await p.setViewport({ width: W, height: H, deviceScaleFactor: 2 });
  const text = () => p.evaluate(() => document.body.innerText);
  const click = async (t, exact = true) => {
    for (let i = 0; i < 24; i++) {
      const ok = await p.evaluate((t, exact) => {
        const vis = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
        const m = (s) => s && (exact ? s.trim() === t : s.includes(t));
        const els = [...document.querySelectorAll('[role=button],[role=checkbox],[role=tab],[role=link],[role=radio],button,a')].filter(vis);
        const e = els.filter((x) => m(x.getAttribute('aria-label')) || m(x.textContent)).pop();
        if (!e) return false;
        e.scrollIntoView({ block: 'center' }); e.click(); return true;
      }, t, exact);
      if (ok) { await sleep(450); return; }
      await sleep(250);
    }
    throw new Error('no button: ' + t + ' | ' + (await text()).slice(0, 500));
  };
  const has = async (t) => { for (let i = 0; i < 40; i++) { if ((await text()).includes(t)) return sleep(500); await sleep(250); } throw new Error('no text: ' + t + ' | ' + (await text()).slice(0, 500)); };
  const fill = async (i, v) => { const vis = []; for (const e of await p.$$('input')) if (await e.isVisible()) vis.push(e); await vis[i].click(); await p.keyboard.down('Control'); await p.keyboard.press('a'); await p.keyboard.up('Control'); await vis[i].type(v, { delay: 15 }); };
  const shot = async (name, tall = false) => {
    let h = H;
    if (tall) { // grow the window until the page's own scroll area fits
      const extra = await p.evaluate(() => Math.max(0, ...[...document.querySelectorAll('div')].filter((e) => e.getBoundingClientRect().height > 0 && getComputedStyle(e).overflowY === 'auto').map((e) => e.scrollHeight - e.clientHeight)));
      h = H + extra; await p.setViewport({ width: W, height: h, deviceScaleFactor: 2 }); await sleep(500);
    }
    await p.evaluate(() => { if (document.activeElement) document.activeElement.blur(); document.querySelectorAll('div').forEach((e) => { if (getComputedStyle(e).overflowY === 'auto') e.scrollTop = 0; }); });
    await sleep(300); await p.screenshot({ path: path.join(OUT, name + '.png') });
    if (tall) await p.setViewport({ width: W, height: H, deviceScaleFactor: 2 });
    console.log(name, h);
  };
  const quiet = () => p.evaluate(() => { const e = [...document.querySelectorAll('[role=status] [role=button]')].pop(); if (e) e.click(); }).then(() => sleep(300));
  const pin = async (s) => { for (const c of s) { await p.keyboard.press(c); await sleep(120); } await sleep(700); };

  await p.goto('http://localhost:3100', { waitUntil: 'networkidle2', timeout: 90000 });
  await has('Borrow safely.');
  const phone = '30099' + String(Date.now()).slice(-5);
  await fill(0, phone.slice(0, 3) + ' ' + phone.slice(3)); await fill(1, '3520212345671');
  await p.evaluate(() => document.querySelector('[role=checkbox]').click()); await sleep(300);
  await shot('01-signin'); await click('Send code'); await has('Demo code'); await shot('02-code');
  const code = (await text()).match(/Demo code: (\d{6})/)[1];
  await fill(0, code); await has('Create a 4-digit PIN'); await shot('03-pin');
  await pin('4826'); await has('Enter it once more'); await pin('4826');
  await has('Add your credit'); await shot('04-start');
  await click('Try Ali’s sample report'); await has('We found'); await shot('05-check-report', true);
  await click('Looks right, continue'); await has('Assalam'); await quiet(); await shot('06-home', true);
  await click('See why.', false); await has('What is shaping it'); await shot('07-health', true); await click('Back');
  await click('Analyse'); await has('Missed-payment risk'); await shot('08-analyse-low', true); await click('Back');
  console.log(JSON.stringify(await p.evaluate(() => [...document.querySelectorAll('[role=tab],[role=button],a')].filter((e) => e.getBoundingClientRect().height > 0).map((e) => e.getAttribute('aria-label') || e.textContent))));
  await click('Lenders').catch(() => click('Lender Check')); await has('Check a loan app');
  await fill(0, 'Qarzilla'); await has('Not on SECP'); await shot('09-lender-bad', true);
  await fill(0, 'Paisayaar'); await has('On SECP’s approved list'); await shot('10-lender-ok', true);
  await click('Home');
  await click('Add Loan'); await has('Amount you received');
  await fill(0, 'Qarzilla'); await fill(1, '12000');
  const pick = async (field, n) => {
    await click(field, false);
    const want = day(n), now = day(0);
    // The calendar opens on the chosen month, or on this month when nothing is chosen.
    let back = (now.getUTCFullYear() - want.getUTCFullYear()) * 12 + now.getUTCMonth() - want.getUTCMonth();
    while (back-- > 0) await click('Previous month');
    await click(label(want));
  };
  await pick('Day you took it', -30); await fill(2, '14400'); await pick('Due date', -2); await sleep(500);
  await shot('11-add-loan', true); await click('Save loan'); await has('Assalam'); await sleep(600); await shot('22-reminder'); await quiet(); await shot('12-home-late', true);
  await click('See why.', false); await has('What is shaping it'); await shot('13-health-late', true); await click('Back');
  await click('Analyse'); await has('Missed-payment risk'); await shot('14-analyse-high', true); await click('Back');
  await click('Loan Calculator'); await has('Amount offered'); await fill(0, 'Rozi Credit'); await fill(1, '20000'); await fill(3, '3600'); await has('New-loan Check'); await shot('15-calculator', true); await click('Back');
  await click('Open Rozi Credit'); await has('Left to pay'); await shot('16-loan', true); await click('Back'); await click('Open Qarzilla'); await has('Left to pay'); await shot('23-loan-late', true); await click('Back');
  await click('See why.', false); await click('Add a score myself'); await fill(0, '430'); await fill(1, '600'); await shot('17-add-score', true); await click('Back');
  await click('Profile'); await has('How we protect you'); await shot('18-profile', true);
  const hide = (v) => p.evaluate((v) => { Object.defineProperty(document, 'visibilityState', { value: v ? 'hidden' : 'visible', configurable: true }); Object.defineProperty(document, 'hidden', { value: v, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); window.dispatchEvent(new Event(v ? 'blur' : 'focus')); }, v);
  await hide(true); await sleep(300); await hide(false); await has('Enter your PIN'); await shot('21-lock'); await pin('4826'); await has('How we protect you');
  await click('اردو'); await sleep(900); await shot('19-profile-urdu', true);
  await click('ہوم', false);
  await sleep(900); await shot('20-home-urdu', true);
}

async function admin(b) {
  const a = await (await b.createBrowserContext()).newPage();
  await a.setViewport({ width: 1280, height: 860, deviceScaleFactor: 1.5 });
  const shot = async (n) => { await a.screenshot({ path: path.join(OUT, n + '.png') }); console.log(n); };
  await a.goto('http://localhost:5173', { waitUntil: 'networkidle2' }); await shot('a-signin');
  await a.type('input[type=email]', env.ADMIN_EMAIL); await a.type('input[type=password]', env.ADMIN_PASSWORD); await a.click('form button'); await a.waitForSelector('.shell');
  for (const id of ['overview', 'lenders', 'borrowers', 'reminders', 'model', 'settings']) { await a.evaluate((id) => { location.hash = id; }, id); await a.mouse.move(5, 855); await sleep(1300); await shot('a-' + id); }
  await a.evaluate(() => { location.hash = 'lenders'; }); await sleep(1200);
  await a.evaluate(() => [...document.querySelectorAll('button')].find((e) => e.textContent.includes('Import new')).click()); await sleep(600); await shot('a-import');
}

(async () => {
  const b = await pp.launch({ executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true, args: ['--hide-scrollbars'] });
  try { await Promise.all([only === 'admin' ? null : borrower(b), only === 'app' ? null : admin(b)]); } finally { await b.close(); }
})().catch((e) => { console.error(e.message); process.exit(1); });
