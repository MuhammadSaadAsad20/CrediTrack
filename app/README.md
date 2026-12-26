# CrediTrack prototype

A working prototype for phones and the browser (Expo SDK 58, React Native, TypeScript).

## Run it

```
npm install
npm run web        # opens in the browser
npm start          # scan the QR code with Expo Go (phone and laptop on the same Wi-Fi)
```

Use a made-up mobile number and CNIC. The sign-in code is shown on the screen.

## What is real and what is not

| Works for real | Stands in for the final version |
| --- | --- |
| Credit Health, loan costs, SECP limits, debt-cycle check | Missed-payment risk uses fixed rules, not the trained model |
| Lender Check against SECP's list of 29 Sep 2026 (30 apps) | The list is a saved copy; it does not update itself |
| Reading the CrediTrack-format sample report (browser only) | A reader for real bureau reports is not built |
| New code per sign-in, PIN Lock at 2 min, sign-out at 5 min | The code is shown on screen, not sent by SMS |
| Reminder dates | No notifications are sent |
| Data kept on this device only, not encrypted | No server or database yet |

Rozi Credit, Qistly and Qarzilla are invented for the demo. Ali Raza is fictional.

## Commands

```
npm test                          # logic tests
npm run typecheck
npx expo lint
npm run sample -- 2027-01-05      # remake the sample PDF for a demo day
```

Never put a real credit report in this repository. Keep one, if you need it, in `private/` (ignored by git).
