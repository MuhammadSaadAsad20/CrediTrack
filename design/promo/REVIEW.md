# Review: 60 s promo (14 Dec 2026)

- **Format:** 1920×1080, 30 fps, 60 s. 120 BPM, so every cut and word lands on the 0.5 s grid.
- **Music:** `assets/music/bed.wav`, synthesised from scratch by `build/music.py`. It is original and has no samples or licence issues. The beat drops at 16 s, on the logo reveal. To use other music, replace the file and keep `id="music"`.
- **check:** 0 errors. One info-level overlap in p02: the two statistics share a position but are never on screen at the same time.
- **snapshot --review:** I looked at all scenes, plus extra frames at 2.5, 7 and 14 s.
- **Fixed during review:**
  - Headlines collided with sub-lines; each pair is now one stacked column.
  - Frame 0 was empty; the first word is now shown from 0 s.
  - The statistics held still for 3.5 s; they now drift slowly.
- **Structure:**
  1. Problem: "Borrowing is easy. Knowing the cost isn't."
  2. 1,800% and 260+.
  3. CrediTrack reveal.
  4. Five features: Credit Health, Lender Check, true cost, AI warning, reminders.
  5. English and Urdu.
  6. "Borrow safely." end card.
- **Rebuild:** `python build/gen.py` (scenes) and `python build/music.py` (music).

## Corrections (26 Dec 2026)

- Screens updated: the unlicensed demo lender is now "Qarzilla", and the Official Score is labelled "your report".

## SECP's newer limits (26 Dec 2026)

- The screens show Credit Health 59 and the new calculator limits. The AI scene says 97% (it said 68%). See docs/adr/0005.
- check: 0 errors.

## The app's new look (27 Dec 2026)

- Every screen is now a photograph of the working app (`../gui/capture.mjs`). Colours, logo and phone match it: white page, cover-green blocks, no shadows, gradients or tilted phones.
- The comma in "1,800%" touched the line below; there is more room now.
- Music, length and structure are unchanged. check: 0 errors.
