# CrediTrack

A credit-awareness app for borrowers in Pakistan. It shows where your credit stands, tracks every loan, warns before a payment is missed, and checks whether a loan app is on SECP's approved list.

Final Year Project, BS(CS), Iqra University. Muhammad Saad Asad, Muhammad Mustafa Ali, Muhammad Usman Khan, Taha Faisal. Supervisor: Mr. Raheel Sarwar.

| Folder | What it is |
| --- | --- |
| `app/` | The borrower's app for Android and the browser (Expo, React Native, TypeScript), in English and Urdu |
| `admin/` | The admin panel (React, Vite) |
| `server/` | The backend (Rust, Axum, SQLx) that owns every calculation, runs the AI model and sends reminders |
| `ml/` | Simulated borrowers, model training and the [evaluation report](ml/report.md) (Python) |
| `dev/` | Starts everything on a laptop, for the demo or for development |
| `design/` | Pictures of every screen, taken from the running app, and the two videos |
| `docs/` | The six project [documents](docs/documents) (Word), [decisions](docs/adr), and the [usability test](docs/usability-test) |

See it: the [narrated video](design/deliverables/CrediTrack-explainer.mp4) (2:52), the [promo](design/deliverables/CrediTrack-promo-60s.mp4) (1:00), and the [board of every screen](design/gui/CrediTrack-GUI-overview-board.png).

Words such as Credit Health and Missed-payment Risk are defined in [GLOSSARY.md](GLOSSARY.md).

## Show the demo

Double-click **CrediTrack-demo.cmd**. It installs and builds what is missing (several minutes the first time, seconds after that), starts everything on a clean demo database, and opens the app and the admin panel. It needs no internet once built. Close the window to stop.

A phone or second laptop on the same Wi-Fi can open the address the window prints. Windows may ask to let Node.js and the server through its firewall. Anyone on that network can reach the demo, so use made-up details only.

The story to show:

1. Sign in, create a PIN, press **Try Ali’s sample report**. Credit Health is 87.
2. **Lender Check**: Qarzilla is not on SECP’s list.
3. **Add Loan**: Qarzilla, Rs 12,000 taken 30 days ago, Rs 14,400 due 2 days ago. Credit Health falls to 59.
4. **Analyse**: the risk is 97%, with the reasons and the debt cycle.
5. Open the loan and press **Mark as paid**. Credit Health rises to 82.
6. **Loan Calculator**: Rozi Credit, Rs 20,000 for 30 days with Rs 3,600 in fees costs 219% a year and breaks SECP’s cap.

## Develop

You need [Node.js](https://nodejs.org) 22 or newer and [Rust](https://rustup.rs). PostgreSQL comes with `dev/`. Install once, then start:

```
npm install --prefix app
npm install --prefix admin
npm install --prefix dev
node dev/dev.mjs
```

The first start compiles the server and takes several minutes. Then open:

- App: http://localhost:3100. Use a made-up mobile number and CNIC. The sign-in code is shown on the screen.
- Admin panel: http://localhost:5173. The email and password are in `.creditrack/dev.env` in your home folder.

**As a phone app:** install Expo Go, join the laptop's Wi-Fi, leave `dev.mjs` running, and run `npx expo start` in `app/`. Windows may ask to let ports 8080 and 8081 through its firewall.

## What is real and what is not

| Works | Not yet |
| --- | --- |
| Accounts, sign-in codes, PIN lock at 2 minutes, sign-out at 5 | Demo mode shows the code on screen. Real SMS needs a Twilio account (below) |
| Credit Health, loan costs, SECP limits, debt cycles, new-loan check | Credit Health weights are our own judgement. The [SECP limits](docs/adr/0005-secp-nano-loan-rules.md) come from press reports, not from the circulars |
| Missed-payment Risk from a trained XGBoost model, with reasons | Trained on **simulated** borrowers only, so its accuracy on real people is unknown. Home Credit data is not used yet |
| Reading the CrediTrack sample report (`app/sample/`) | Each real bureau layout needs its own reader |
| Lender Check against SECP's list of 29 Sep 2026 (30 apps); admins import newer lists | SECP's separate register of lending companies is not loaded |
| Reminders 3, 2 and 1 days before, on the day, and daily while late, until paid | In a browser they show inside the open app. Notifications are not yet tried on a real phone, and push needs an Expo (EAS) project |

Rozi Credit, Qistly and Qarzilla are invented lenders, Ali Raza is fictional, and the admin panel marks its simulated borrowers "demo".

**Never put a real credit report in this repository.**

## Real SMS and hosting

The server reads these settings:

| Setting | For |
| --- | --- |
| `DATABASE_URL` | A PostgreSQL database |
| `CREDITRACK_SECRET` | A long random text that signs sessions and scrambles CNICs. Changing it locks out existing accounts |
| `CREDITRACK_DEMO` | `true` shows codes on screen and adds the demo data. Leave it out when real people use the app |
| `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM` | Sending SMS. The server will not start without these or demo mode |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | The first admin account |
| `CREDITRACK_ORIGINS` | Web addresses allowed to call the server |
| `PORT` | 8080 unless set |

Put the server behind HTTPS. Point the app at it with `EXPO_PUBLIC_API_URL` and the admin panel with `VITE_API_URL`.

## Tests

The server tests need only the database: stop `dev.mjs`, run `node dev/dev.mjs db`, and set `DATABASE_URL` to `postgres://creditrack:PASSWORD@localhost:5544/creditrack`, with `PG_PASSWORD` from `.creditrack/dev.env` as the password.

```
cargo test                  # in server/
npm test                    # in app/ and in admin/
npm run typecheck           # in app/
```

After changing an SQL query, run `cargo sqlx prepare` in `server/`. To retrain the model, install `ml/requirements.txt` in Python 3.12 and run `python train.py` in `ml/`. It rewrites the model files in `server/model/` and the evaluation report.

## Rebuild the documents, pictures and videos

- **Word documents:** in `docs/documents/source/`, run `npm install`, then `npm run build`. The files appear in `out/`; `topdf.ps1 -Dir <full path of out>` fills in their contents pages with Word. `node shoot.js` retakes the screenshots from a clean demo.
- **Screen pictures:** start the demo, then run `npm install` and `python build_all.py` in `design/gui/`.
- **Videos:** see [design/video/SPEC.md](design/video/SPEC.md).

## New SECP list

Save SECP's list as a CSV with the columns `app,company,category`. In the admin panel choose **SECP lender list**, then **Import new SECP list**. It shows what is new and what was dropped before anything changes.
