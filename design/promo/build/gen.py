"""Generate the 60 s CrediTrack promo (no narration, music bed, kinetic type).

120 BPM: a beat is 0.5 s, a bar 2 s. Every cut and word lands on the grid.
Writes index.html + compositions/*.html. Screen rectangles come from ../video/build/rects.json.
"""
import json, pathlib, html

ROOT = pathlib.Path(__file__).resolve().parent.parent
RECTS = json.load(open(ROOT.parent / "video" / "build" / "rects.json"))
BEAT = 0.5

SCREEN = {"home": ("03-home", 844), "lender": ("09-lender-check", 900), "calc": ("06-loan-calculator", 1075),
          "analyse": ("07-analyse", 1000), "loan": ("08-loan-details", 1000), "home-ur": ("03u-home-urdu", 910)}
K = 1.0
VW, VH, BZ = 390, 844, 14

BASE = """
#root{position:absolute;inset:0;font-family:Inter,sans-serif;color:#0B1B33;background:#EEF3F1;overflow:hidden}
.w{display:inline-block;opacity:0;margin-right:.22em}
.big{position:absolute;font-weight:900;letter-spacing:-.045em;line-height:.98}
.em{color:#00975F}.bad{color:#D92D20}
.ph{position:absolute;width:%dpx;height:%dpx}
.bez{position:absolute;inset:0;border-radius:62px;background:#0B1B33;box-shadow:0 40px 80px rgba(11,27,51,.30)}
.vp{position:absolute;left:%dpx;top:%dpx;width:%dpx;height:%dpx;border-radius:48px;overflow:hidden;background:#F3F6F9}
.scr{position:absolute;left:0;top:0;width:%dpx}.scr img{display:block;width:%dpx}
.ring{opacity:0;position:absolute;border:6px solid #00B67A;border-radius:22px;background:rgba(0,182,122,.08)}
.ring.r{border-color:#EF4444;background:rgba(239,68,68,.07)}
.blob{position:absolute;border-radius:50%%;background:#D9F3E7}
""" % (VW + 2 * BZ, VH + 2 * BZ, BZ, BZ, VW, VH, VW, VW)

def comp(cid, body, js, css=""):
    return f"""<template>
  <style>
{BASE}
{css}
  </style>
  <div id="root" data-composition-id="{cid}" data-width="1920" data-height="1080">
{body}
  </div>
  <script>
    const tl = gsap.timeline({{ paused: true }});
{js}
    window.__timelines["{cid}"] = tl;
  </script>
</template>
"""

def words(cid, key, text, t0, step=BEAT, cls="", first_static=False):
    """Kinetic words: each word slams up on the beat. text may hold <em>/<b> markers as |em:word| ."""
    parts = text.split(" ")
    h, j = [], []
    for i, w in enumerate(parts):
        c = ""
        if w.startswith("!"): c, w = " bad", w[1:]
        elif w.startswith("+"): c, w = " em", w[1:]
        wid = f"{cid}-{key}{i}"
        if first_static and i == 0:
            h.append(f'<span class="w{c}" id="{wid}" style="opacity:1">{html.escape(w)}</span>'); continue
        h.append(f'<span class="w{c}" id="{wid}">{html.escape(w)}</span>')
        j.append(f'    tl.fromTo("#{wid}", {{opacity:0, y:70, rotation:3}}, {{opacity:1, y:0, rotation:0, duration:0.32, ease:"power4.out"}}, {round(t0 + i * step, 3)});')
    return "".join(h), "\n".join(j)

def phone(cid, x, y, scr, hl=None, t_in=0.0, enter="up", punch=None, bad=False, tilt=0):
    png, h = SCREEN[scr]
    pan = 0
    if hl and h > 844:
        rx, ry, rw, rh = RECTS[scr][hl]
        pan = round(max(0, min(h - 844, ry + rh / 2 - 422)))
    ring = ""
    if hl:
        rx, ry, rw, rh = RECTS[scr][hl]; p = 6
        ring = f'<div class="ring{" r" if bad else ""}" id="{cid}-ring" style="left:{rx-p}px;top:{ry-p}px;width:{rw+2*p}px;height:{rh+2*p}px"></div>'
    body = f'''  <div class="ph" id="{cid}-ph" style="left:{x}px;top:{y}px" data-layout-allow-overflow><div class="bez"></div><div class="vp">
    <div class="scr" id="{cid}-scr"><img src="assets/screens/{png}.png" alt="{scr}">{ring}</div></div></div>'''
    fr = {"up": "y:900, rotation:%d" % (tilt + 6), "left": "x:-900, rotation:%d" % (tilt - 8), "right": "x:900, rotation:%d" % (tilt + 8)}[enter]
    to = {"up": "y:0", "left": "x:0", "right": "x:0"}[enter]
    js = [f'    tl.fromTo("#{cid}-ph", {{{fr}}}, {{{to}, rotation:{tilt}, duration:0.7, ease:"power4.out"}}, {t_in});']
    if pan:
        js.append(f'    tl.to("#{cid}-scr", {{y:{-pan}, duration:0.9, ease:"power2.inOut"}}, {t_in + 0.8});')
    if hl:
        js.append(f'    tl.fromTo("#{cid}-ring", {{opacity:0, scale:1.08}}, {{opacity:1, scale:1, duration:0.3, ease:"power3.out"}}, {t_in + 1.5});')
    if punch:
        rx, ry, rw, rh = RECTS[scr][hl]
        ox, oy = BZ + rx + rw / 2, BZ + ry + rh / 2 - pan
        js.append(f'    tl.to("#{cid}-ph", {{scale:{punch}, rotation:0, transformOrigin:"{round(ox)}px {round(oy)}px", duration:0.8, ease:"power3.inOut"}}, {t_in + 2.0});')
    return body, "\n".join(js)

S, LEN = {}, {}

# p01 · 0-8 · problem ------------------------------------------------------
a_h, a_j = words("p01", "a", "Borrowing is easy.", 0.0, first_static=True)
b_h, b_j = words("p01", "b", "Knowing the !cost !isn't.", 4.0)
S["p01"] = comp("p01", f"""  <div class="big" id="p01-a" style="left:150px;top:330px;font-size:150px;width:1600px">{a_h}</div>
  <div class="big" id="p01-b" style="left:150px;top:330px;font-size:150px;width:1700px">{b_h}</div>""",
    a_j + "\n" + '    tl.to("#p01-a", {opacity:0, y:-60, duration:0.25, ease:"power2.in"}, 3.7);\n' + b_j)
LEN["p01"] = 8

# p02 · 8-16 · numbers -----------------------------------------------------
S["p02"] = comp("p02", """  <div class="n" id="p02-n1"><div class="v bad" id="p02-v1">1,800%</div><div class="l">interest charged by some loan apps</div></div>
  <div class="n" id="p02-n2"><div class="v bad" id="p02-v2">260+</div><div class="l">illegal lending apps flagged or removed</div></div>
  <div class="src">Figures as cited in our project proposal (NCCIA, SECP)</div>""",
    """    tl.fromTo("#p02-n1", {opacity:0}, {opacity:1, duration:0.05}, 0);
    tl.fromTo("#p02-v1", {scale:1.6, opacity:0}, {scale:1, opacity:1, duration:0.4, ease:"power4.out"}, 0);
    tl.fromTo("#p02-v1", {x:0}, {x:40, duration:3.2, ease:"none"}, 0.4);
    tl.fromTo("#p02-v2", {x:0}, {x:40, duration:3.4, ease:"none"}, 4.4);
    tl.to("#p02-n1", {opacity:0, x:-120, duration:0.25, ease:"power2.in"}, 3.75);
    tl.fromTo("#p02-n2", {opacity:0}, {opacity:1, duration:0.05}, 4.0);
    tl.fromTo("#p02-v2", {scale:1.6, opacity:0}, {scale:1, opacity:1, duration:0.4, ease:"power4.out"}, 4.0);
    tl.fromTo(".src", {opacity:0}, {opacity:1, duration:0.3}, 0.6);""",
    """.n{position:absolute;left:150px;top:230px;opacity:0}
.n .v{font-size:330px;font-weight:900;letter-spacing:-.06em;line-height:1;transform-origin:left center}
.n .l{font-size:56px;font-weight:700;margin-top:10px}
.src{position:absolute;left:150px;top:860px;font-size:30px;font-weight:500;color:#47566E;opacity:0}""")
LEN["p02"] = 8

# p03 · 16-20 · reveal (the drop) -----------------------------------------
S["p03"] = comp("p03", """  <div id="p03-g"></div>
  <div id="p03-lk"><span id="p03-mk"><svg viewBox="0 0 24 24" fill="none" stroke="#00975F" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6.5A8 8 0 1 0 18 17.5"/><path d="m9 12 2.5 2.5L16 10"/></svg></span><span id="p03-wm">CrediTrack</span></div>
  <div id="p03-tg">Know your credit. Borrow safely.</div>""",
    """    tl.fromTo("#p03-g", {clipPath:"circle(0% at 50% 50%)"}, {clipPath:"circle(75% at 50% 50%)", duration:0.6, ease:"power3.inOut"}, 0);
    tl.fromTo("#p03-mk", {scale:0, rotation:-90}, {scale:1, rotation:0, duration:0.6, ease:"back.out(1.8)"}, 0.35);
    tl.fromTo("#p03-wm", {clipPath:"inset(0% 100% -20% 0%)"}, {clipPath:"inset(0% 0% -20% 0%)", duration:0.5, ease:"power3.out"}, 0.75);
    tl.fromTo("#p03-tg", {opacity:0, y:30}, {opacity:1, y:0, duration:0.4, ease:"power3.out"}, 1.5);""",
    """#p03-g{position:absolute;inset:0;background:#00975F}
#p03-lk{position:absolute;left:0;right:0;top:380px;display:flex;justify-content:center;align-items:center;gap:40px}
#p03-mk{width:190px;height:190px;border-radius:56px;background:#fff;display:grid;place-items:center}
#p03-mk svg{width:120px;height:120px}
#p03-wm{font-size:170px;font-weight:900;letter-spacing:-.04em;color:#fff}
#p03-tg{position:absolute;left:0;right:0;top:640px;text-align:center;font-size:56px;font-weight:700;color:#E3F8EF}""")
LEN["p03"] = 4

# p04-p08 · features --------------------------------------------------------
def feature(cid, line, sub, scr, hl, side, punch=None, bad=False, tilt=0):
    tx = 150 if side == "right" else 1000
    px = 1250 if side == "right" else 230
    w_h, w_j = words(cid, "t", line, 0.5)
    ph_h, ph_j = phone(cid, px, 104, scr, hl, 0.0, "up" if side == "right" else "left", punch, bad, tilt)
    blob = f'  <div class="blob" style="left:{px - 260}px;top:140px;width:900px;height:900px" data-layout-ignore></div>'
    body = f"""{blob}
{ph_h}
  <div class="col" style="left:{tx}px"><div class="hd" id="{cid}-t">{w_h}</div>
  <div class="sub" id="{cid}-s">{sub}</div></div>"""
    js = ph_j + "\n" + w_j + f'\n    tl.fromTo("#{cid}-s", {{opacity:0, y:20}}, {{opacity:1, y:0, duration:0.35, ease:"power3.out"}}, 2.5);'
    return comp(cid, body, js, """.col{position:absolute;top:540px;width:780px;transform:translateY(-50%)}
.hd{font-size:118px;font-weight:900;letter-spacing:-.045em;line-height:1}
.sub{margin-top:40px;width:740px;font-size:46px;line-height:1.25;font-weight:600;color:#47566E}""")

S["p04"] = feature("p04", "See your +Credit +Health", "One number, 0 to 100, kept separate from bureau scores.", "home", "gauge", "right", punch=1.35)
S["p05"] = feature("p05", "Check any +lender", "Not on SECP's list? You'll know before you borrow.", "lender", "result", "left", bad=True, tilt=-3)
S["p06"] = feature("p06", "Know the +true +cost", "Rs 20,000 for 30 days costs about 219% a year.", "calc", "payback", "right", punch=1.3, tilt=3)
S["p07"] = feature("p07", "AI that warns you +early", "97% chance of a missed payment, and every reason why.", "analyse", "risk", "left", bad=True, tilt=-3)
S["p08"] = feature("p08", "Reminders before every +due +date", "3, 2 and 1 days before, on the day, and when late.", "loan", "rem", "right", tilt=3)
for k in ("p04", "p05", "p06", "p07", "p08"): LEN[k] = 6

# p09 · 50-54 · bilingual -----------------------------------------------------
e_h, e_j = phone("p09", 1010, 104, "home", None, 0.0, "up", tilt=-4)
u_h, u_j = phone("p09u", 1460, 104, "home-ur", None, 0.5, "up", tilt=4)
u_h = u_h.replace('id="p09u-ph"', 'id="p09u-ph"')
w_h, w_j = words("p09", "t", "English +and +Urdu", 0.5)
S["p09"] = comp("p09", f"""{e_h}
{u_h}
  <div class="big" style="left:150px;top:380px;font-size:128px;width:800px">{w_h}</div>""", e_j + "\n" + u_j + "\n" + w_j)
LEN["p09"] = 4

# p10 · 54-60 · end card -------------------------------------------------------
w_h, w_j = words("p10", "t", "Borrow +safely.", 0.0, step=0.5)
S["p10"] = comp("p10", f"""  <div class="big" style="left:0;right:0;top:300px;font-size:190px;text-align:center">{w_h}</div>
  <div id="p10-lk"><span id="p10-mk"><svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6.5A8 8 0 1 0 18 17.5"/><path d="m9 12 2.5 2.5L16 10"/></svg></span>CrediTrack</div>
  <div id="p10-ft">Final Year Project · Supervisor: Mr. Raheel Sarwar</div>""",
    w_j + """
    tl.fromTo("#p10-lk", {opacity:0, y:30}, {opacity:1, y:0, duration:0.45, ease:"power3.out"}, 1.5);
    tl.fromTo("#p10-ft", {opacity:0}, {opacity:1, duration:0.4}, 2.0);""",
    """#p10-lk{position:absolute;left:0;right:0;top:600px;display:flex;justify-content:center;align-items:center;gap:26px;font-size:76px;font-weight:900;letter-spacing:-.03em;opacity:0}
#p10-mk{width:110px;height:110px;border-radius:34px;background:linear-gradient(140deg,#14D392,#00A66E 55%,#007A4D);display:grid;place-items:center}
#p10-mk svg{width:70px;height:70px}
#p10-ft{position:absolute;left:0;right:0;top:780px;text-align:center;font-size:36px;font-weight:600;color:#47566E;opacity:0}""")
LEN["p10"] = 6

ORDER = ["p01", "p02", "p03", "p04", "p05", "p06", "p07", "p08", "p09", "p10"]
(ROOT / "compositions").mkdir(exist_ok=True)
hosts, t = [], 0
for cid in ORDER:
    (ROOT / "compositions" / f"{cid}.html").write_text(S[cid], encoding="utf8")
    hosts.append(f'      <div id="{cid}" data-composition-id="{cid}" data-composition-src="compositions/{cid}.html" data-start="{t}" data-duration="{LEN[cid]}" data-track-index="1" data-track-kind="graphics" data-width="1920" data-height="1080"></div>')
    t += LEN[cid]
assert t == 60, t
(ROOT / "index.html").write_text(f"""<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=1920, height=1080" />
    <title>CrediTrack — 60 s promo</title>
    <script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
    <style>
      * {{ margin: 0; padding: 0; box-sizing: border-box; }}
      html, body {{ margin: 0; width: 1920px; height: 1080px; overflow: hidden; background: #EEF3F1; }}
    </style>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-start="0" data-duration="60" data-width="1920" data-height="1080">
{chr(10).join(hosts)}
      <audio id="music" class="clip" src="assets/music/bed.wav" data-start="0" data-duration="60" data-track-index="3" data-volume="0.9" data-timeline-role="music"></audio>
    </div>
    <script>
      const tl = gsap.timeline({{ paused: true }});
      window.__timelines["main"] = tl;
    </script>
  </body>
</html>
""", encoding="utf8")
print("ok")
