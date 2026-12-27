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

## SECP's newer limits (26 Dec 2026)

- Scenes 5, 6, 9 and 10 now use the current figures: Credit Health 59, rising to about 82; risk 97%; fees capped at 90% a year (Rs 1,479 on this offer). Before: 58, 81, 68% and the Rs 25,000 limit. See docs/adr/0005.
- Voice lines 5, 9 and 10 were recorded again with the same voice.
- Letters such as "g" and "p" were cut off at the bottom of the headlines; the reveal mask now leaves room for them.
- Scene 1: the "borrowed to repay" arrow crossed the stamp and its label covered Qistly's amount. Both are moved.
- check: 0 errors. New length: 170.9 s.

## The app's new look (27 Dec 2026)

- Every screen is now a photograph of the working app and admin panel (`../gui/capture.mjs`), not a drawing. The phone's status bar is added in the video; everything under it is the app.
- Ground, phone, cards and logo now match the app: white page, cover-green block, ruled lines, no shadows or gradients.
- Scene 1 shows the three loans as one account page with a total.
- Text that no longer matched the app is corrected: the debt-cycle dates, and the admin scene, which quoted an 81% figure that the admin panel does not show.
- The voice is unchanged. Scenes 1 and 10 hold slightly longer so their last line can be read.
- **Fixed during review:** rings touched the text they circled; zoomed phones ran into the captions; names in the credits broke across lines.
- check: 0 errors, one accepted warning (`captions.html` is long). New length: 171.8 s.
