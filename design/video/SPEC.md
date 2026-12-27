# CrediTrack explainer: spec

- **Format:** 1920×1080, 30 fps, 171.8 s, H.264 + AAC.
- **Voice:** Kokoro `am_michael` at speed 1.0, read from `build/sNN.txt`.
- **Captions:** burned in, Inter 700 44 px, navy on a white pill, centred, top edge at 918 px. Groups of 2–5 words, each hidden as soon as it ends.
- **Ground:** white, with a flat cover-green block (#00492F) behind the phone, like the app’s Home. No glow, gradients or shadows.
- **Type:**
  - Headline: Inter 800, 84 px, −0.03 em, left-aligned at x = 150. The key word is set in green #007A4D, or red #B42318 for a warning.
  - Sub line: Inter 500, 36 px, #47566E.
- **Phone:** the GUI PNGs scaled to 0.94 (367×793 px viewport), navy bezel of 13 px, top-left corner at (1255, 47).
- **Motion:**
  - Headlines reveal left to right over 0.5 s (power3.out) and land on the anchor word from the transcript, 0.12 s early.
  - Screen changes push in from the right over 0.45 s.
  - Rings: a 5 px green or red outline at the rectangle that `../gui/capture.mjs` measured on the real screen.
  - Punch-ins scale to 1.22 over 0.6 s.
  - Scenes change with hard cuts.
- **Scenes:**
  1. Ali's three lenders.
  2. Three proposal statistics.
  3. Brand.
  4. Sign-in, OTP and PIN Lock.
  5. Home and Credit Health.
  6. Credit Health detail.
  7. Uploading the borrower's own credit report, Add Loan and Lender Check.
  8. Unlicensed lender.
  9. Calculator and SECP limits.
  10. AI risk and debt cycle.
  11. Reminders.
  12. Urdu.
  13. Admin panel.
  14. Architecture.
  15. Scope, team and supervisor.
- **Banned:** a narrator reading the on-screen text word for word, three cards in a row, a logo docked in a corner, everything centred, a title over a dimmed screenshot.

## Rebuild

1. Edit `build/script.json`.
2. Re-run TTS and transcription for the changed lines.
3. Run `python build/gen.py`.
4. Run `npx hyperframes check`, then render.

If a GUI screen changes, run `python build_all.py` in `design/gui/`. It photographs the running demo, redraws the board, copies them into both videos and rewrites `build/rects.json`.
