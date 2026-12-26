"""Re-render everything: mobile screens, admin screens, overview board, and the copies used by the videos.

Usage:  python build_all.py
"""
import concurrent.futures as cf, json, re, shutil, subprocess, tempfile, html
import render
from render import HERE, OUT, ORDER, BROWSER

def one(job):
    """Each browser gets its own profile, so several can run at the same time."""
    page, sid, w, h, out, scale = job
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as prof:
        subprocess.run([BROWSER, "--headless=new", "--disable-gpu", "--hide-scrollbars", f"--user-data-dir={prof}",
                        f"--force-device-scale-factor={scale}", f"--window-size={w},{h}", "--virtual-time-budget=8000",
                        "--run-all-compositor-stages-before-draw", f"--screenshot={out}", (HERE / page).as_uri() + f"?mode=export#{sid}"],
                       check=True, capture_output=True, timeout=120)
    return out.name

hs = render.heights((HERE / "screens.html").read_text(encoding="utf8"))
jobs = [("screens.html", sid, 390, hs[sid], OUT / f"{name}.png", 3) for sid, name in ORDER]
jobs += [("admin.html", "lenders", 1440, 900, OUT / "11a-admin-secp-lender-list.png", 2), ("admin.html", "overview", 1440, 900, OUT / "11b-admin-overview.png", 2)]
with cf.ThreadPoolExecutor(4) as ex: print(len(list(ex.map(one, jobs))), "screens")

from PIL import Image, ImageChops
board = HERE / "CrediTrack-GUI-overview-board.png"
one(("board.html", "x", 3300, 7000, board, 1))
im = Image.open(board).convert("RGB"); bg = Image.new("RGB", im.size, (0xEE, 0xF2, 0xF6))
im = im.crop((0, 0, im.width, ImageChops.difference(im, bg).getbbox()[3] + 80)); im.save(board)
im.save(HERE / "CrediTrack-GUI-overview-board.pdf", resolution=150); print("board", im.size)

with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as prof:
    dom = subprocess.run([BROWSER, "--headless=new", "--disable-gpu", f"--user-data-dir={prof}", "--virtual-time-budget=8000", "--dump-dom",
                          (HERE / "screens.html").as_uri() + "?mode=rects"], check=True, capture_output=True, timeout=120).stdout.decode("utf8")
rects = json.loads(html.unescape(re.search(r"<title>(.*?)</title>", dom, re.S).group(1)))
json.dump(rects, open(HERE.parent / "video" / "build" / "rects.json", "w"), indent=0)
for v in ("video", "promo"):
    for f in OUT.glob("*.png"): shutil.copy2(f, HERE.parent / v / "assets" / "screens" / f.name)
print("rects and video copies updated")
