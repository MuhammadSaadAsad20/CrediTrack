# OTP on every sign-in, with a short PIN Lock

Every sign-in needs an SMS OTP, even on a phone the **Borrower** has used before. After 2 minutes of inactivity, or as soon as the app goes to the background, it enters **PIN Lock** (PIN or fingerprint; three wrong PINs fall back to OTP). After 5 minutes of inactivity the session expires (**Session Expiry**) and a new OTP is required. We accept the per-SMS cost and the failures in weak-signal areas, in exchange for strong protection of financial data on shared or lost phones.

## Considered Options

- **OTP once per device, then PIN or fingerprint**: cheaper and works offline, but a phone that is shared or stolen stays signed in indefinitely.
