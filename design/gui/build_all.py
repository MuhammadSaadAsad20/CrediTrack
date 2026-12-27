"""Photograph the running app (capture.mjs), draw the overview board, and copy the pictures to the videos.

Usage:  start CrediTrack-demo.cmd, run `npm install` in this folder once, then  python build_all.py
        python build_all.py board     redraws only the board
"""
import pathlib, shutil, subprocess, sys, tempfile
from PIL import Image

HERE = pathlib.Path(__file__).resolve().parent
OUT = HERE / "png"
BROWSER = r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"

if "board" not in sys.argv: subprocess.run(["node", "capture.mjs"], cwd=HERE, check=True)

board = HERE / "CrediTrack-GUI-overview-board.png"
with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as prof:
    subprocess.run([BROWSER, "--headless=new", "--disable-gpu", "--hide-scrollbars", f"--user-data-dir={prof}", "--window-size=3300,7000",
                    "--virtual-time-budget=8000", f"--screenshot={board}", (HERE / "board.html").as_uri()], check=True, capture_output=True, timeout=120)
im = Image.open(board).convert("RGB")
# The page ends with a black line that marks where to cut.
end = next(y for y in range(im.height - 1, 0, -1) if im.getpixel((5, y)) == (0, 0, 0))
im = im.crop((0, 0, im.width, end - 5)); im.save(board, optimize=True)
im.save(HERE / "CrediTrack-GUI-overview-board.pdf", resolution=150); print("board", im.size)

for v in ("video", "promo"):
    for f in OUT.glob("*.png"): shutil.copy2(f, HERE.parent / v / "assets" / "screens" / f.name)
print("video copies updated")
