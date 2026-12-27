// Draws every diagram as a PNG in fig/. Mermaid for the standard ones, plain HTML for the overview pictures.
const pp = require('puppeteer-core'), fs = require('fs'), path = require('path');
const M = {
sequence_signin: [`sequenceDiagram
  actor B as Borrower
  participant A as App
  participant S as Server
  participant T as SMS (Twilio)
  participant D as Database
  B->>A: Mobile number, CNIC, consent
  A->>S: POST /auth/code
  S->>D: Save hash of code and CNIC (valid 5 minutes)
  alt Real mode
    S->>T: Send the 6-digit code
    T-->>B: SMS
  else Demo mode
    S-->>A: Code, shown on screen
  end
  B->>A: 6-digit code
  A->>S: POST /auth/verify
  S->>D: Count the try, compare the hashes
  S->>D: Create the session
  S-->>A: Session token, and whether a PIN exists
  opt No PIN yet
    B->>A: 4-digit PIN, twice
    A->>S: POST /me/pin
    S->>D: Save the Argon2 hash
  end
  A->>S: GET /me
  S-->>A: Full overview`, 900],
sequence_report: [`sequenceDiagram
  actor B as Borrower
  participant A as App
  participant S as Server
  participant D as Database
  B->>A: Choose PDF
  A->>S: POST /reports
  S->>S: Read the text in memory, check every line
  alt Not readable
    S-->>A: What is wrong (for example, unknown layout)
  else Readable
    S-->>A: Name, score and loans found
    B->>A: "Looks right, continue"
    A->>S: POST /reports?save=true
    S->>D: Replace Bureau Loans, keep Self-added Loans, save the score
    S->>S: Credit Health, risk, debt cycle, timeline
    S-->>A: Full overview
  end
  Note over S: The PDF itself is never stored`, 860],
sequence_reminder: [`sequenceDiagram
  participant C as Clock (every 10 minutes)
  participant S as Server
  participant D as Database
  participant E as Expo Push
  actor B as Borrower
  C->>S: Is it between 9 am and 9 pm in Pakistan?
  S->>D: Unpaid Repayments due within 3 days, or late
  S->>D: Claim one row per Borrower, Lender, due date and day
  Note over D: A second claim on the same day is refused, so nothing is sent twice
  S->>E: Send up to 100 at a time
  E-->>B: Due Reminder in English or Urdu
  E-->>S: Sent or failed
  S->>D: Record the result for the admin panel`, 900],
session_states: [`stateDiagram-v2
  direction LR
  [*] --> SignedOut
  SignedOut --> Open: Right SMS code
  Open --> Locked: 2 idle minutes, or leaving the app
  Locked --> Open: Right PIN or fingerprint
  Locked --> SignedOut: 3 wrong PINs
  Locked --> SignedOut: 5 idle minutes
  Open --> SignedOut: Sign out
  SignedOut: Signed out
  Locked: PIN Lock`, 900],
erd: [`erDiagram
  borrowers ||--o{ sessions : "signs in"
  borrowers ||--o{ loans : owes
  loans ||--|{ repayments : "is repaid by"
  borrowers ||--o{ scores : "has official"
  borrowers ||--o{ snapshots : "daily result"
  borrowers ||--o{ reminders : receives
  borrowers ||--o{ lender_checks : makes
  borrowers { bigint id PK
    text phone UK
    bytea cnic_mac
    text pin_hash
    boolean blocked }
  sessions { uuid id PK
    bigint borrower_id FK
    int pin_tries
    timestamptz last_used }
  loans { bigint id PK
    bigint borrower_id FK
    text lender
    text source
    bigint borrowed
    date taken }
  repayments { bigint id PK
    bigint loan_id FK
    date due
    bigint amount
    date paid_on }
  scores { bigint id PK
    bigint borrower_id FK
    date day
    text bureau
    int score
    boolean from_report }
  snapshots { bigint borrower_id PK
    date day PK
    int health
    int risk
    bigint overdue
    boolean debt_cycle }
  reminders { bigint id PK
    bigint borrower_id FK
    text kind
    date due
    date day
    text status }
  lender_checks { bigint borrower_id PK
    text name_key PK
    date day PK
    boolean approved }
`, 1100],
};
const css = `*{box-sizing:border-box}body{margin:0;font-family:"Segoe UI",Arial;color:#0B1B33;background:#fff}#f{padding:14px;display:inline-block;background:#fff}
.box{border:2px solid #0B1B33;border-radius:12px;padding:12px 16px;background:#fff}.g{border-color:#008755;background:#EAF8F1}.t{font-weight:700;font-size:17px}.s{font-size:14px;color:#33435C;line-height:1.45}
.ar{font-size:14px;color:#33435C;text-align:center;line-height:1.3}.ln{height:0;border-top:2.5px solid #33435C;position:relative;margin:4px 0}.ln:after,.both:before{content:"";position:absolute;right:-2px;top:-7px;border:6px solid transparent;border-left:9px solid #33435C}.both:before{right:auto;left:-2px;border-left:6px solid transparent;border-right:9px solid #33435C;margin-left:-6px}`;
const arrow = (t) => `<div class="ar" style="width:128px"><div>${t}</div><div class="ln both"></div></div>`;
const H = {
pipeline: (() => { const b = (n, t, x) => `<div class="box ${n > 5 ? 'g' : ''}" style="padding:10px 12px"><div class="t" style="font-size:16px">${n}. ${t}</div><div class="s">${x}</div></div>`, a = '<div style="font-size:24px;color:#33435C;align-self:center">&#8594;</div>';
  return `<div id="f" style="width:1000px"><div style="display:grid;grid-template-columns:1fr 26px 1fr 26px 1fr 26px 1fr;gap:14px 6px">${[b(1, 'Simulate', '29,000 made-up borrowers'), a, b(2, 'Measure', 'Nine facts about each'), a, b(3, 'Train', 'Three models on 20,000'), a, b(4, 'Choose', 'Tune on another 4,000'), b(5, 'Test once', '5,000 never seen before'), a, b(6, 'Export', 'One ONNX file'), a, b(7, 'Compare', '60 cases: Rust against Python'), a, b(8, 'Use', 'The server predicts and explains')].join('')}</div></div>`; })(),
architecture: `<div id="f" style="width:1000px"><div style="display:flex;gap:10px;align-items:center">
 <div style="width:235px;display:grid;gap:22px"><div class="box"><div class="t">Borrower app</div><div class="s">React Native (Expo), TypeScript.<br>Shows results in English and Urdu. Does no credit calculations.</div></div>
 <div class="box"><div class="t">Admin panel</div><div class="s">React (Vite), TypeScript.<br>SECP list, borrowers, reminders, model.</div></div></div>
 ${arrow('HTTPS<br>JSON')}
 <div class="box g" style="width:290px"><div class="t">CrediTrack server</div><div class="s">Rust (Axum, SQLx)</div>
 ${['Sign-in and sessions', 'Report reader', 'Credit rules and calculator', 'Risk model (ONNX) with reasons', 'Lender Check', 'Reminder sender'].map((x) => `<div style="background:#fff;border:1.5px solid #008755;border-radius:8px;padding:6px 10px;margin-top:7px;font-size:14.5px">${x}</div>`).join('')}</div>
 ${arrow('SQL')}
 <div style="width:180px;display:grid;gap:14px"><div class="box"><div class="t">PostgreSQL</div><div class="s">12 tables</div></div></div></div>
 <div style="display:flex;gap:16px;margin-top:20px;padding-left:180px"><div class="box" style="width:240px;border-style:dashed"><div class="t">Twilio</div><div class="s">Sends sign-in codes by SMS. Not used in demo mode.</div></div>
 <div class="box" style="width:240px;border-style:dashed"><div class="t">Expo Push</div><div class="s">Delivers Due Reminders to phones.</div></div>
 <div class="box" style="width:270px;border-style:dashed"><div class="t">Python training</div><div class="s">Runs on a laptop only. Its output is one model file inside the server.</div></div></div>
 <div class="s" style="margin-top:10px;padding-left:180px">Dashed boxes are outside services or offline tools.</div></div>`,
usecase: (() => {
  const L = ['Sign in with an SMS code', 'Upload a Credit Report', 'Record an Official Score', 'Add, pay or delete a Loan', 'See Credit Health and next step', 'See Missed-payment Risk and why', 'Check a Lender', 'Check an offer (calculator)', 'Receive Due Reminders', 'Delete the account'];
  const R = ['Sign in with a password', 'Import a new SECP list', 'Add, edit or delete a Lender', 'Block or unblock a Borrower', 'Watch reminders and model results'];
  const man = (x, y, n) => `<g transform="translate(${x},${y})" stroke="#0B1B33" stroke-width="3" fill="none"><circle r="13" cy="-34"/><path d="M0-21V14M-20-8H20M0 14L-16 40M0 14L16 40"/><text y="64" text-anchor="middle" stroke="none" fill="#0B1B33" font-size="17" font-weight="700">${n}</text></g>`;
  const oval = (x, y, t, w) => `<ellipse cx="${x}" cy="${y}" rx="${w}" ry="24" fill="#EAF8F1" stroke="#008755" stroke-width="2"/><text x="${x}" y="${y + 5}" text-anchor="middle" font-size="15" fill="#0B1B33">${t}</text>`;
  let s = '';
  L.forEach((t, i) => { const y = 78 + i * 58; s += `<path d="M112 340L200 ${y}" stroke="#7A879B" stroke-width="1.5"/>` + oval(335, y, t, 136); });
  R.forEach((t, i) => { const y = 136 + i * 82; s += `<path d="M888 300L805 ${y}" stroke="#7A879B" stroke-width="1.5"/>` + oval(670, y, t, 136); });
  return `<div id="f"><svg width="1000" height="660" font-family="Segoe UI">${`<rect x="175" y="8" width="660" height="640" rx="14" fill="#fff" stroke="#0B1B33" stroke-width="2"/><text x="505" y="36" text-anchor="middle" font-size="18" font-weight="700" fill="#0B1B33">CrediTrack</text>`}${s}${man(84, 340, 'Borrower')}${man(920, 300, 'Admin')}</svg></div>`;
})(),
screens: (() => {
  const b = (t, s = '', c = '') => `<div class="box ${c}" style="padding:9px 12px;border-width:1.8px"><div class="t" style="font-size:15px">${t}</div>${s ? `<div class="s" style="font-size:13px">${s}</div>` : ''}</div>`;
  const row = (l, a, n) => `<div class="ar" style="text-align:left;font-weight:700;padding-top:10px">${l}</div><div style="display:grid;grid-template-columns:repeat(${n},1fr);gap:10px">${a}</div>`;
  return `<div id="f" style="width:1000px"><div style="display:grid;grid-template-columns:120px 1fr;gap:14px 12px">${row('Signed out', b('Sign in', 'number, code, PIN'), 3)}${row('First time', b('Add your credit', 'upload or type') + b('Check your report'), 3)}${row('Tabs', b('Home', '', 'g') + b('Lender Check', '', 'g') + b('Profile', 'language, PIN, sign out, delete', 'g'), 3)}${row('From Home', b('Credit Health', 'factors, next step, scores') + b('Analyse', 'risk, reasons, history') + b('Add a loan') + b('Loan Calculator') + b('Loan details', 'pay, reminders'), 5)}${row('Over all', b('PIN Lock', 'after 2 idle minutes or on leaving'), 3)}</div></div>`;
})(),
};
(async () => {
  const b = await pp.launch({ executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true });
  const p = await b.newPage(); await p.setViewport({ width: 1500, height: 1200, deviceScaleFactor: 2 });
  for (const [n, html] of Object.entries(H)) { await p.setContent(`<style>${css}</style>${html}`); await (await p.$('#f')).screenshot({ path: `fig/${n}.png` }); }
  for (const [n, [src, w]] of Object.entries(M)) {
    await p.setContent(`<style>body{margin:0;background:#fff}#f{width:${w}px;padding:6px;background:#fff}#f svg{max-width:100%!important;width:100%}</style><div id="f"></div>`);
    await p.addScriptTag({ path: 'node_modules/mermaid/dist/mermaid.min.js' });
    await p.evaluate(async (src) => {
      mermaid.initialize({ startOnLoad: false, theme: 'base', fontFamily: 'Segoe UI', themeVariables: { fontFamily: 'Segoe UI', fontSize: '15px', primaryColor: '#EAF8F1', primaryBorderColor: '#008755', primaryTextColor: '#0B1B33', lineColor: '#33435C', secondaryColor: '#F1F4F9', tertiaryColor: '#fff', noteBkgColor: '#FFF4D6', noteBorderColor: '#C98A00', actorBkg: '#EAF8F1', actorBorder: '#008755', labelBoxBkgColor: '#F1F4F9', activationBkgColor: '#fff' }, sequence: { mirrorActors: false, messageAlign: 'center', wrap: true, width: 150 }, er: { layoutDirection: 'TB' } });
      document.getElementById('f').innerHTML = (await mermaid.render('g', src)).svg;
    }, src);
    await new Promise((r) => setTimeout(r, 200)); await (await p.$('#f')).screenshot({ path: `fig/${n}.png` }); console.log(n);
  }
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
