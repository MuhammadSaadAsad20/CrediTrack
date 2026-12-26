# CrediTrack app

The borrower's app (Expo SDK 58, React Native, TypeScript, Expo Router). Setup is in the [main README](../README.md).

The app does no credit calculations. It sends each change to the server and shows the answer.

- `src/app/` screens
- `src/state/` the connection to the server, sign-in, PIN lock and session times
- `src/i18n/` every sentence in English and Urdu. An English sentence without Urdu does not compile
- `src/platform/` notifications and fingerprint, with browser versions in `*.web.ts`

```
npm test
npm run typecheck
npx expo lint
npm run sample -- 2027-01-05      # remake the sample report for a demo day (needs Rust)
```
