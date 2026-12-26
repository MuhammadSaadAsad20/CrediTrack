"""Render each mobile screen in screens.html to a PNG at 3x (phone resolution).

Usage:  python render.py [screen-id ...]
Needs Microsoft Edge (or Chrome) installed; uses its headless screenshot mode.
"""
import pathlib, re, subprocess, sys, shutil

HERE = pathlib.Path(__file__).resolve().parent
OUT = HERE / "png"
OUT.mkdir(exist_ok=True)
BROWSERS = [r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
            r"C:\Program Files\Google\Chrome\Application\chrome.exe"]
BROWSER = next(b for b in BROWSERS if pathlib.Path(b).exists())

# order + file names for the hand-over
ORDER = [("signin", "01-welcome-sign-in"), ("otp", "02a-code-entry-otp"), ("createpin", "02b-code-entry-create-pin"),
         ("report", "02d-add-credit-report"), ("pinlock", "02c-code-entry-pin-lock"), ("home", "03-home"), ("health", "04-credit-health"),
         ("addloan", "05-add-loan"), ("calc", "06-loan-calculator"), ("analyse", "07-analyse"),
         ("loan", "08-loan-details"), ("lender", "09-lender-check"), ("profile", "10-profile-settings"),
         ("home-ur", "03u-home-urdu"), ("analyse-ur", "07u-analyse-urdu")]

def heights(html):
    h = {}
    for m in re.finditer(r'<section class="screen[^"]*" id="([^"]+)"(?: style="--h:(\d+)px")?', html):
        h[m.group(1)] = int(m.group(2) or 844)
    return h

def shot(page, sid, w, h, out, scale=3):
    url = (HERE / page).as_uri() + f"?mode=export#{sid}"
    subprocess.run([BROWSER, "--headless=new", "--disable-gpu", "--hide-scrollbars",
                    f"--force-device-scale-factor={scale}", f"--window-size={w},{h}",
                    "--virtual-time-budget=8000", "--run-all-compositor-stages-before-draw",
                    f"--screenshot={out}", url], check=True, capture_output=True, timeout=120)

if __name__ == "__main__":
    html = (HERE / "screens.html").read_text(encoding="utf8")
    hs = heights(html)
    want = set(sys.argv[1:])
    for sid, name in ORDER:
        if want and sid not in want: continue
        out = OUT / f"{name}.png"
        shot("screens.html", sid, 390, hs[sid], out)
        print("ok", out.name, hs[sid])
