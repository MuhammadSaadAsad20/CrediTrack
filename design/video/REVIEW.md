# Review: explainer (14 Dec 2026)

- **check:** 0 errors. One warning: `captions.html` is long (97 caption groups in one file). This is accepted, because one host holds every caption group.
- **snapshot --review:** I looked at all 30 beats and 14 seams.
- **Fixed during review:**
  - The text column sat too high; it is now vertically centred.
  - Rounded line caps showed as dots on the architecture scene before its edges were drawn.
  - Four sub-lines were on screen too briefly to read; the affected scenes got extra hold time.
  - Some labels were below the 28 px size limit.
  - Initial hidden states were set at 0 s; they are now set in CSS.
- **Known limits:**
  - The TTS voice says "Ali" as "Ollie" in places, and "SECP" runs together. This is a limit of the local voice model. Re-record with a human voice for the final viva if you want it exact.
  - There is no music bed under the voice. HeyGen music needs a sign-in. The promo has an original synthesised bed instead.
- **Data:** all people, CNICs, lenders and amounts are fictional.

## Corrections (26 Dec 2026)

- The unlicensed demo lender is now "Qarzilla". The old name was too close to Fauri Cash, a real SECP-approved app.
- Scene 7 now shows the borrower uploading their own credit report. It no longer says loans arrive automatically (see docs/adr/0004).
- Paying Qarzilla lifts Credit Health to 81, the figure the prototype calculates. It said 66.
- Captions sit on a white pill, so they stay readable over a zoomed-in phone.
- New length: 169.6 s.
