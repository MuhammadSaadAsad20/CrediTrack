"""Generate the CrediTrack explainer as a HyperFrames project.

Reads the narration timings (build/tr/*.json), the screen rectangles (build/rects.json) and
writes index.html + compositions/*.html. Re-run after changing the script, the voice or a screen.
Every timed element is written into the HTML; this script only does the arithmetic.
"""
import json, re, subprocess, difflib, html, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
B = ROOT / "build"
SCRIPT = {x["id"]: x for x in json.load(open(B / "script.json"))}
RECTS = json.load(open(B / "rects.json"))
IDS = [f"s{i:02d}" for i in range(1, 16)]

LEAD = 0.35      # silence before the voice in each scene
TAIL = 0.55      # hold after the voice ends

def dur(p):
    return float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(p)]).decode())

def words(sid):
    w = json.load(open(B / "tr" / f"{sid}.json"))
    return w if isinstance(w, list) else w["words"]

VOICE = {sid: dur(ROOT / "assets" / "voice" / f"{sid}.wav") for sid in IDS}
EXTRA = {"s06": 1.7, "s09": 0.9, "s10": 1.6, "s13": 1.2, "s15": 1.0}
SDUR = {sid: round(LEAD + VOICE[sid] + TAIL + EXTRA.get(sid, 0), 3) for sid in IDS}
START, t = {}, 0.0
for sid in IDS:
    START[sid] = round(t, 3); t += SDUR[sid]
TOTAL = round(t, 3)

def norm(s): return re.sub(r"[^a-z0-9]", "", s.lower())

def cue(sid, word, n=1, off=-0.12):
    """Scene-local time a little before the n-th spoken word that starts with `word`."""
    k = 0
    for w in words(sid):
        if norm(w["text"]).startswith(norm(word)):
            k += 1
            if k == n: return round(max(0.0, LEAD + w["start"] + off), 3)
    raise SystemExit(f"cue not found: {sid} {word} #{n}")

# ---------------------------------------------------------------- screens
SCREEN = {  # id: (png, css height)
    "signin": ("01-welcome-sign-in", 844), "otp": ("02a-code-entry-otp", 844), "pinlock": ("02c-code-entry-pin-lock", 844), "report": ("02d-add-credit-report", 844),
    "home": ("03-home", 844), "health": ("04-credit-health", 1000), "addloan": ("05-add-loan", 930),
    "calc": ("06-loan-calculator", 1075), "analyse": ("07-analyse", 1000), "loan": ("08-loan-details", 1000),
    "lender": ("09-lender-check", 900), "home-ur": ("03u-home-urdu", 910),
}
K = 0.94                      # phone screen scale (390 css px -> 367 px)
VW, VH = round(390 * K), round(844 * K)
PH_X, PH_Y = 1268, 60         # phone screen top-left in the frame
BZ = 13                       # bezel

def pan_for(scr, hl):
    """Pan (px, scaled) so the highlight sits in view."""
    h = SCREEN[scr][1]
    if not hl or h <= 844: return 0
    x, y, w, hh = RECTS[scr][hl]
    want = (y + hh / 2) - 844 / 2
    return round(max(0, min(h - 844, want)) * K)

# ---------------------------------------------------------------- shared css
CSS = """
#root{position:absolute;inset:0;font-family:Inter,sans-serif;color:#0B1B33;background:#EEF3F1;overflow:hidden}
.panel{position:absolute;left:1088px;top:40px;width:752px;height:860px;border-radius:56px;background:#D9F3E7}
.panel i{position:absolute;right:-120px;bottom:-160px;width:520px;height:520px;border-radius:50%%;background:#C3EBD8}
.txt{position:absolute;left:150px;top:340px;width:880px}
.hd{position:absolute;left:0;top:0;width:880px}
.hd .h{font-size:84px;line-height:1.04;font-weight:900;letter-spacing:-.03em}
.hd .h em{font-style:normal;color:#00975F}
.hd .h b{color:#D92D20;font-weight:900}
.hd .sub{font-size:36px;line-height:1.32;font-weight:500;color:#47566E;margin-top:28px;max-width:820px}
.ph{position:absolute;left:%dpx;top:%dpx;width:%dpx;height:%dpx}
.bez{position:absolute;inset:0;border-radius:58px;background:#0B1B33;box-shadow:0 30px 60px rgba(11,27,51,.28)}
.vp{position:absolute;left:%dpx;top:%dpx;width:%dpx;height:%dpx;border-radius:46px;overflow:hidden;background:#F3F6F9}
.scr{position:absolute;left:0;top:0;width:%dpx}
.scr img{display:block;width:%dpx}
.scr{opacity:0}
.scr.first{opacity:1}
.hd{opacity:0}
.hd.first{opacity:1}
.ring{opacity:0;position:absolute;border:5px solid #00B67A;border-radius:22px;background:rgba(0,182,122,.07)}
.ring.bad{border-color:#EF4444;background:rgba(239,68,68,.06)}
""" % (PH_X - BZ, PH_Y - BZ, VW + 2 * BZ, VH + 2 * BZ, BZ, BZ, VW, VH, VW, VW)

def scene_file(sid, body, script, extra_css=""):
    return f"""<template>
  <style>
{CSS}
{extra_css}
  </style>
  <div id="root" data-composition-id="{sid}" data-width="1920" data-height="1080">
{body}
  </div>
  <script>
    const tl = gsap.timeline({{ paused: true }});
{script}
    window.__timelines["{sid}"] = tl;
  </script>
</template>
"""

def heads_html(sid, heads):
    out = []
    for i, (_, h, sub) in enumerate(heads):
        first = ' first' if i == 0 and heads[0][0] == 0 else ''
        out.append(f'    <div class="hd{first}" id="{sid}-hd{i}"><div class="h" id="{sid}-h{i}">{h}</div><div class="sub" id="{sid}-sb{i}">{sub}</div></div>')
    return '  <div class="txt">\n' + "\n".join(out) + "\n  </div>"

def heads_js(sid, heads):
    js = []
    for i, (t0, _, _) in enumerate(heads):
        t1 = heads[i + 1][0] if i + 1 < len(heads) else None
        if t0 == 0:
            if t1 is not None: js.append(f'    tl.to("#{sid}-hd{i}", {{opacity:0, duration:0.18, ease:"power2.in"}}, {t1 - 0.2});')
            continue
        js.append(f'    tl.fromTo("#{sid}-h{i}", {{clipPath:"inset(0% 100% -20% 0%)"}}, {{clipPath:"inset(0% 0% -20% 0%)", duration:0.5, ease:"power3.out"}}, {t0});')
        js.append(f'    tl.set("#{sid}-hd{i}", {{opacity:1}}, {t0});')
        js.append(f'    tl.fromTo("#{sid}-sb{i}", {{opacity:0}}, {{opacity:1, duration:0.35, ease:"power2.out"}}, {t0 + 0.35});')
        if t1 is not None:
            js.append(f'    tl.to("#{sid}-hd{i}", {{opacity:0, duration:0.18, ease:"power2.in"}}, {t1 - 0.2});')
    return "\n".join(js)

def phone(sid, beats, enter=False, ring_bad=()):
    """beats: [(t, screen, highlight or None, punch)]. Builds the phone, its screens, rings and moves."""
    screens = []
    for _, s, _, _ in beats:
        if s not in screens: screens.append(s)
    h = [f'  <div class="ph" id="{sid}-ph" data-layout-allow-overflow><div class="bez"></div><div class="vp">']
    for s in screens:
        png, ch = SCREEN[s]
        first = ' first' if s == screens[0] else ''
        h.append(f'    <div class="scr{first}" id="{sid}-scr-{s}"><img src="assets/screens/{png}.png" alt="{s}">')
        for _, s2, hl, _ in beats:
            if s2 == s and hl and f'id="{sid}-r-{s}-{hl}"' not in "".join(h):
                x, y, w, hh = RECTS[s][hl]; pad = 6
                cls = "ring bad" if hl in ring_bad else "ring"
                h.append(f'      <div class="{cls}" id="{sid}-r-{s}-{hl}" style="left:{round((x-pad)*K)}px;top:{round((y-pad)*K)}px;width:{round((w+2*pad)*K)}px;height:{round((hh+2*pad)*K)}px"></div>')
        h.append("    </div>")
    h.append("  </div></div>")
    js = []
    if enter:
        js.append(f'    tl.fromTo("#{sid}-ph", {{y:1000}}, {{y:0, duration:0.8, ease:"power3.out"}}, 0.15);')
    cur, cur_hl, punched = None, None, False
    for t0, s, hl, punch in beats:
        if s != cur:
            if cur is not None:  # app-style push: new screen slides in from the right
                js.append(f'    tl.fromTo("#{sid}-scr-{s}", {{opacity:1, xPercent:100}}, {{xPercent:0, duration:0.45, ease:"power3.inOut"}}, {t0});')
                js.append(f'    tl.to("#{sid}-scr-{cur}", {{xPercent:-30, duration:0.45, ease:"power3.inOut"}}, {t0});')
                js.append(f'    tl.set("#{sid}-scr-{cur}", {{opacity:0}}, {t0 + 0.46});')
            cur = s
        if cur_hl and cur_hl != (s, hl):
            js.append(f'    tl.to("#{sid}-r-{cur_hl[0]}-{cur_hl[1]}", {{opacity:0, duration:0.2}}, {t0 - 0.05});')
            cur_hl = None
        py = pan_for(s, hl)
        js.append(f'    tl.to("#{sid}-scr-{s}", {{y:{-py}, duration:0.7, ease:"power2.inOut"}}, {t0 - 0.25 if t0 > 0.3 else 0});')
        if hl:
            js.append(f'    tl.fromTo("#{sid}-r-{s}-{hl}", {{opacity:0, scale:1.06}}, {{opacity:1, scale:1, duration:0.35, ease:"power3.out"}}, {t0 + 0.2});')
            cur_hl = (s, hl)
        if punch and hl:
            x, y, w, hh = RECTS[s][hl]
            ox = BZ + (x + w / 2) * K; oy = BZ + (y + hh / 2) * K - py
            js.append(f'    tl.to("#{sid}-ph", {{scale:1.22, transformOrigin:"{round(ox)}px {round(oy)}px", duration:0.6, ease:"power3.inOut"}}, {t0 + 0.15});')
            punched = True
        elif punched:
            js.append(f'    tl.to("#{sid}-ph", {{scale:1, duration:0.5, ease:"power3.inOut"}}, {t0 - 0.1});')
            punched = False
    return "\n".join(h), "\n".join(js)

PANEL = '  <div class="panel" data-layout-ignore><i></i></div>'

def phone_scene(sid, heads, beats, enter=False, ring_bad=()):
    ph_html, ph_js = phone(sid, beats, enter, ring_bad)
    body = "\n".join([PANEL, ph_html, heads_html(sid, heads)])
    return scene_file(sid, body, ph_js + "\n" + heads_js(sid, heads))

c = cue
S = {}
# 1 · Ali ---------------------------------------------------------------
S["s01"] = scene_file("s01", "\n".join([PANEL, f"""  <div id="s01-cards" data-layout-allow-overflow>
    <div class="lc" id="s01-c1" style="left:1190px;top:150px"><div class="nm">Rozi Credit</div><div class="am">Rs 13,500</div><div class="tg ok">Licensed app</div></div>
    <div class="lc" id="s01-c2" style="left:1200px;top:380px"><div class="nm">Qistly</div><div class="am">Rs 26,000</div><div class="tg ok">Buy now, pay later</div></div>
    <div class="lc bad" id="s01-c3" style="left:1180px;top:610px"><div class="nm">Qarzilla</div><div class="am">Rs 14,400</div><div class="tg bad">Unlicensed</div></div>
    <div class="stamp" id="s01-stamp" style="left:1520px;top:640px">NOT ON SECP LIST</div>
    <svg id="s01-loop" class="loop" width="260" height="560" viewBox="0 0 260 560" style="left:1580px;top:190px"><path id="s01-loop-p" d="M200 420 C 250 290, 200 110, 50 40" fill="none" stroke="#F5A000" stroke-width="7" stroke-linecap="round" stroke-dasharray="6 0"/><path d="M50 40 l31 -5 M50 40 l14 27" stroke="#F5A000" stroke-width="7" stroke-linecap="round" fill="none" id="s01-loop-h"/></svg>
    <div class="lbl2" id="s01-loopl" style="left:1642px;top:400px">Borrowed<br>to repay</div>
  </div>""", heads_html("s01", [(0, 'Meet <em>Ali.</em>', 'A delivery rider. Three lenders. One of them unlicensed.'),
                                  (c("s01", "took"), 'A new loan to repay an old one.', 'The start of a debt cycle.')])]),
    f"""    tl.fromTo("#s01-c1", {{opacity:0, x:120, rotation:4}}, {{opacity:1, x:0, rotation:-3, duration:0.5, ease:"power3.out"}}, {c("s01","three")});
    tl.fromTo("#s01-c2", {{opacity:0, x:120, rotation:6}}, {{opacity:1, x:0, rotation:2, duration:0.5, ease:"power3.out"}}, {c("s01","three") + 0.25});
    tl.fromTo("#s01-c3", {{opacity:0, x:120, rotation:-2}}, {{opacity:1, x:0, rotation:-1, duration:0.5, ease:"power3.out"}}, {c("s01","three") + 0.5});
    tl.fromTo("#s01-stamp", {{opacity:0, scale:1.6, rotation:-14}}, {{opacity:1, scale:1, rotation:-8, duration:0.22, ease:"power4.in"}}, {c("s01","unlicensed")});
    tl.set("#s01-loop", {{opacity:1}}, {c("s01","repay")});
    tl.fromTo("#s01-loop-p", {{strokeDasharray:"0 900"}}, {{strokeDasharray:"900 0", duration:0.9, ease:"power2.inOut"}}, {c("s01","repay")});
    tl.fromTo("#s01-loop-h", {{opacity:0}}, {{opacity:1, duration:0.15}}, {c("s01","repay") + 0.75});
    tl.fromTo("#s01-loopl", {{opacity:0}}, {{opacity:1, duration:0.3}}, {c("s01","repay") + 0.6});
""" + heads_js("s01", [(0,0,0),(c("s01","took"),0,0)]),
    """.lc,.stamp,.loop,.lbl2,.st{opacity:0}
.lc{position:absolute;width:420px;border-radius:30px;background:#fff;padding:30px 34px;box-shadow:0 18px 40px rgba(11,27,51,.14)}
.lc .nm{font-size:30px;font-weight:700}
.lc .am{font-size:54px;font-weight:900;letter-spacing:-.02em;margin-top:6px}
.lc .tg{display:inline-block;margin-top:14px;font-size:28px;font-weight:700;padding:6px 14px;border-radius:12px}
.lc .tg.ok{background:#E3F8EF;color:#007A4D}.lc .tg.bad{background:#FDECEC;color:#B42318}
.lc.bad{box-shadow:inset 0 0 0 3px #FBC6C6,0 18px 40px rgba(11,27,51,.14)}.lc.bad .am{color:#D92D20}
.stamp{position:absolute;font-size:30px;font-weight:900;letter-spacing:.04em;color:#D92D20;border:5px solid #D92D20;border-radius:12px;padding:8px 14px;background:rgba(255,255,255,.85)}
.loop{position:absolute}
.lbl2{position:absolute;font-size:28px;font-weight:800;color:#9A5B00;line-height:1.15}""")

# 2 · numbers -------------------------------------------------------------
stats = [("s02-n1", "eighteen", "1,800%", "interest charged by some loan apps", "NCCIA"),
         ("s02-n2", "two", "260+", "illegal lending apps flagged or removed", "SECP"),
         ("s02-n3", "twelve", "12%", "of adults are in the State Bank's credit records", "State Bank of Pakistan")]
sb = [PANEL]
for i, (nid, w, big, lab, src) in enumerate(stats):
    sb.append(f'  <div class="st" id="{nid}"><div class="big" id="{nid}-b">{big}</div><div class="lab">{lab}</div><div class="src">Source: {src}, as cited in our proposal</div></div>')
sjs = []
for i, (nid, w, big, *_ ) in enumerate(stats):
    t0 = c("s02", w)
    sjs.append(f'    tl.fromTo("#{nid}", {{opacity:0, y:40}}, {{opacity:1, y:0, duration:0.45, ease:"power3.out"}}, {t0});')
    sjs.append(f'    tl.fromTo("#{nid}-b", {{scale:0.86}}, {{scale:1, duration:0.6, ease:"back.out(1.6)"}}, {t0});')
    if i + 1 < len(stats):
        sjs.append(f'    tl.to("#{nid}", {{opacity:0, y:-30, duration:0.25, ease:"power2.in"}}, {c("s02", stats[i+1][1]) - 0.3});')
H2 = [(0.3, 'Ali is <em>not alone.</em>', 'Borrowing is easy. Knowing the cost is not.')]
S["s02"] = scene_file("s02", "\n".join(sb + [heads_html("s02", H2)]), "\n".join(sjs) + "\n" + heads_js("s02", H2),
    """.st{position:absolute;left:1150px;top:250px;width:640px}
.st .big{font-size:190px;font-weight:900;letter-spacing:-.05em;line-height:1;color:#D92D20;transform-origin:left bottom}
#s02-n3 .big{color:#0B1B33}
.st .lab{font-size:40px;font-weight:700;line-height:1.2;margin-top:20px}
.st .src{font-size:28px;font-weight:500;color:#47566E;margin-top:22px}""")

# 3 · intro ---------------------------------------------------------------
H3 = [(0.25, '<span class="lockup"><span class="mk"><svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6.5A8 8 0 1 0 18 17.5"/><path d="m9 12 2.5 2.5L16 10"/></svg></span>CrediTrack</span>',
       'See your credit. Track every loan. Know if the next loan is safe.')]
ph_html, ph_js = phone("s03", [(0, "signin", None, False)], enter=True)
S["s03"] = scene_file("s03", "\n".join([PANEL, ph_html, heads_html("s03", H3)]), ph_js + "\n" + heads_js("s03", H3),
    """.lockup{display:inline-flex;align-items:center;gap:28px}
.mk{width:120px;height:120px;border-radius:36px;background:linear-gradient(140deg,#14D392,#00A66E 55%,#007A4D);display:inline-grid;place-items:center}
.mk svg{width:76px;height:76px}""")

# 4-11 · the app --------------------------------------------------------
S["s04"] = phone_scene("s04",
    [(0.25, 'Sign in with an <em>OTP.</em>', 'Phone number, CNIC and a one-time code. Every time.'),
     (c("s04", "leaves"), 'Locked when you <em>leave.</em>', 'PIN after 2 minutes idle or leaving the app. A new OTP after 5 minutes.')],
    [(0, "signin", None, False), (c("s04", "phone"), "signin", "phone", False), (c("s04", "cnic"), "signin", "cnic", False),
     (c("s04", "one"), "otp", "otp", False), (c("s04", "leaves"), "pinlock", "pins", False), (c("s04", "five"), "pinlock", "session", False)])
S["s05"] = phone_scene("s05",
    [(0.25, 'Dues <em>first.</em>', 'Rs 24,100 due this week. The late one shows in red.'),
     (c("s05", "then"), 'One number: <em>Credit Health.</em>', '59 out of 100, Fair. The official bureau score stays separate.')],
    [(0, "home", None, False), (c("s05", "owes"), "home", "dues", False), (c("s05", "credit"), "home", "gauge", True), (c("s05", "official"), "home", "official", False)])
S["s06"] = phone_scene("s06",
    [(0.2, 'Why it\'s <em>59.</em>', 'What is helping, and what is hurting.'),
     (c("s06", "single"), 'The best <em>next step.</em>', 'Pay Qarzilla\'s Rs 14,400 now, and it could rise to about 82.')],
    [(0, "health", None, False), (c("s06", "late"), "health", "factors", False), (c("s06", "single"), "health", "tip", True)])
S["s07"] = phone_scene("s07",
    [(0.2, 'Upload your <em>own report.</em>', 'CrediTrack reads your loans and official score from it.'),
     (c("s07", "ones"), 'Add what it <em>misses.</em>', 'App loans, buy-now-pay-later.'),
     (c("s07", "checks"), 'Every lender <em>checked.</em>', 'Against SECP\'s approved list, as you type.')],
    [(0, "report", None, False), (c("s07", "uploads"), "report", "upload", False), (c("s07", "ones"), "addloan", None, False), (c("s07", "checks"), "addloan", "lender", True)], ring_bad=("lender",))
S["s08"] = phone_scene("s08",
    [(0.2, '<b>Not approved</b> by SECP.', 'And it asks for contacts, photos and SMS.')],
    [(0, "lender", None, False), (c("s08", "not"), "lender", "result", False), (c("s08", "contacts"), "lender", "perms", True)], ring_bad=("result", "perms"))
S["s09"] = phone_scene("s09",
    [(0.2, 'The <em>true cost.</em>', 'Borrow Rs 20,000, pay back Rs 23,600: about 219% a year.'),
     (c("s09", "flags"), 'SECP limits, <em>checked.</em>', 'SECP allows 90% a year. That is Rs 1,479 here, not Rs 3,600.'),
     (c("s09", "high"), 'New-loan Check: <b>High risk.</b>', 'Pay the late loan first.')],
    [(0, "calc", None, False), (c("s09", "true"), "calc", "payback", False), (c("s09", "flags"), "calc", "limits", False), (c("s09", "high"), "calc", "check", False)],
    ring_bad=("check",))
S["s10"] = phone_scene("s10",
    [(0.2, 'AI that warns <em>early.</em>', '97% chance of a missed payment in the next 30 days.'),
     (c("s10", "explains"), 'Every reason, in <em>plain words.</em>', 'In English or Urdu.'),
     (c("s10", "debt"), 'Debt cycle <em>caught.</em>', 'A loan on 14 Nov paid one due 16 Nov.')],
    [(0, "analyse", None, False), (c("s10", "predicts"), "analyse", "risk", False), (c("s10", "explains"), "analyse", "why", False), (c("s10", "debt"), "analyse", "cycle", True)],
    ring_bad=("risk",))
S["s11"] = phone_scene("s11",
    [(0.2, 'Reminders at <em>3, 2 and 1</em> days.', 'And on the due day, and when a payment is late.'),
     (c("s11", "stop"), 'Mark as paid. <em>Reminders stop.</em>', '')],
    [(0, "loan", "rem", False), (c("s11", "stop"), "loan", "next", True)])
S["s12"] = phone_scene("s12",
    [(0.2, 'English and <em>Urdu.</em>', 'Every screen, right to left in Urdu.')],
    [(0, "home", None, False), (c("s12", "english") + 0.4, "home-ur", None, False)])

# 13 · admin --------------------------------------------------------------
H13 = [(0.2, 'The admin <em>panel.</em>', 'Keeps SECP\'s lender list up to date.'),
       (c("s13", "shows"), 'Are reminders <em>working?</em>', '81% of payments made on time after a reminder (demo data).')]
S["s13"] = scene_file("s13", "\n".join([f"""  <div class="win" id="s13-win" data-layout-allow-overflow>
    <div class="wbar" data-layout-ignore><i></i><i></i><i></i><span>admin.creditrack.app</span></div>
    <div class="wvp"><img id="s13-a" src="assets/screens/11a-admin-secp-lender-list.png" alt="lender list"><img id="s13-b" src="assets/screens/11b-admin-overview.png" alt="overview"></div>
  </div>""", heads_html("s13", H13).replace('class="txt"', 'class="txt" style="width:560px;top:300px"')]),
    f"""    tl.fromTo("#s13-win", {{x:900}}, {{x:0, duration:0.8, ease:"power3.out"}}, 0.1);
    tl.fromTo("#s13-b", {{opacity:0}}, {{opacity:1, duration:0.4}}, {c("s13","shows")});
""" + heads_js("s13", H13),
    """.win{position:absolute;left:760px;top:130px;width:1100px;border-radius:22px;background:#fff;box-shadow:0 30px 70px rgba(11,27,51,.22);overflow:hidden}
.wbar{height:44px;background:#E9EEF3;display:flex;align-items:center;gap:9px;padding:0 18px}
.wbar i{width:13px;height:13px;border-radius:50%;background:#C5CED9}
.wbar span{margin-left:16px;font-size:18px;font-weight:600;color:#6B7A90}
.wvp{position:relative;width:1100px;height:688px}
.wvp img{position:absolute;left:0;top:0;width:1100px}
#s13-b{opacity:0}
#s13 .hd .h, #root .hd .h{}
.txt .hd{width:560px}.txt .hd .h{font-size:76px}.txt .hd .sub{font-size:34px}""")

# 14 · architecture -------------------------------------------------------
nodes = [("app", 150, 300, 430, 150, "Android app", "React Native (Expo)", "react"),
         ("adm", 150, 560, 430, 150, "Admin panel", "React", "react"),
         ("rust", 720, 260, 560, 490, "Rust backend", "API, auth, reminders, risk", "rust"),
         ("db", 1420, 230, 400, 140, "PostgreSQL", "via SQLx", "postgres"),
         ("tw", 1420, 440, 400, 140, "Twilio", "OTP by SMS", "twilio"),
         ("ex", 1420, 650, 400, 140, "Expo Push", "Due Reminders", "expo")]
nb = []
for nid, x, y, w, h, t1, t2, _ in nodes:
    nb.append(f'  <div class="nd" id="s14-{nid}" style="left:{x}px;top:{y}px;width:{w}px;height:{h}px"><div class="t1">{t1}</div><div class="t2">{t2}</div></div>')
nb.append('  <div class="ml" id="s14-ml" style="left:770px;top:470px;width:460px"><div class="t1">Risk model · ONNX</div><div class="t2">trained in Python, runs inside Rust</div></div>')
nb.append("""  <svg class="ed" width="1920" height="1080" viewBox="0 0 1920 1080">
    <path id="s14-e1" d="M580 375 H720" /><path id="s14-e2" d="M580 635 H720" />
    <path id="s14-e3" d="M1280 300 H1420" /><path id="s14-e4" d="M1280 510 H1420" /><path id="s14-e5" d="M1280 720 H1420" />
  </svg>""")
H14 = [(0.2, 'How it\'s <em>built.</em>', '')]
appear = [("app", c("s14", "react")), ("adm", c("s14", "react") + 0.3), ("rust", c("s14", "rust")), ("db", c("s14", "postgres")),
          ("tw", c("s14", "twilio")), ("ex", c("s14", "expo")), ("ml", c("s14", "model"))]
edges = {"e1": "rust", "e2": "rust", "e3": "db", "e4": "tw", "e5": "ex"}
j = []
for nid, t0 in appear:
    j.append(f'    tl.fromTo("#s14-{nid}", {{opacity:0, scale:0.92}}, {{opacity:1, scale:1, duration:0.4, ease:"back.out(1.5)"}}, {t0});')
tm = dict(appear)
for e, n in edges.items():
    j.append(f'    tl.fromTo("#s14-{e}", {{strokeDasharray:"0 200", opacity:0}}, {{strokeDasharray:"200 0", opacity:1, duration:0.4, ease:"power2.out"}}, {tm[n] + 0.15});')
S["s14"] = scene_file("s14", "\n".join(nb + ['  <div class="txt" style="top:80px">' + heads_html("s14", H14).split('<div class="txt">')[1]]),
    "\n".join(j) + "\n" + heads_js("s14", H14),
    """.nd,.ml{opacity:0}
.nd{position:absolute;border-radius:28px;background:#fff;box-shadow:0 14px 34px rgba(11,27,51,.12);padding:28px 32px}
#s14-rust{background:#0B1B33;color:#fff}
#s14-rust .t2{color:#AEBBCD}
.nd .t1{font-size:38px;font-weight:800;letter-spacing:-.01em}
.nd .t2{font-size:28px;font-weight:500;color:#47566E;margin-top:8px}
.ml{position:absolute;border-radius:22px;background:#00B67A;color:#fff;padding:24px 28px}
.ml .t1{font-size:32px;font-weight:800}.ml .t2{font-size:28px;font-weight:500;margin-top:6px;color:#E3F8EF}
.ed{position:absolute;left:0;top:0}
.ed path{opacity:0;fill:none;stroke:#00975F;stroke-width:6;stroke-linecap:round}""")

# 15 · close --------------------------------------------------------------
H15 = [(0.2, 'No lending. No <em>official scores.</em>', 'Credit Health is CrediTrack\'s own measure, kept separate from bureau scores.'),
       (c("s15", "helps"), 'Borrow less. <em>Borrow safely.</em>', '')]
S["s15"] = scene_file("s15", "\n".join([PANEL, """  <div class="cr" id="s15-cr">
    <div class="lk"><span class="mk"><svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6.5A8 8 0 1 0 18 17.5"/><path d="m9 12 2.5 2.5L16 10"/></svg></span>CrediTrack</div>
    <div class="ln">Final Year Project · Department of Computer Science · Batch 2023</div>
    <div class="ln"><b>Supervisor</b> Mr. Raheel Sarwar</div>
    <div class="ln"><b>Team</b> Muhammad Saad Asad · Muhammad Mustafa Ali · Muhammad Usman Khan · Taha Faisal</div>
  </div>""", heads_html("s15", H15)]),
    f"""    tl.fromTo("#s15-cr", {{opacity:0, x:80}}, {{opacity:1, x:0, duration:0.6, ease:"power3.out"}}, {c("s15","helps")});
""" + heads_js("s15", H15),
    """.cr{position:absolute;left:1160px;top:200px;width:620px}
.cr .lk{display:flex;align-items:center;gap:22px;font-size:58px;font-weight:900;letter-spacing:-.02em;margin-bottom:36px}
.cr .mk{width:96px;height:96px;border-radius:30px;background:linear-gradient(140deg,#14D392,#00A66E 55%,#007A4D);display:grid;place-items:center}
.cr .mk svg{width:60px;height:60px}
.cr .ln{font-size:29px;line-height:1.4;font-weight:500;color:#0B1B33;margin-top:16px}
.cr{opacity:0}
.cr .ln b{display:block;font-size:28px;letter-spacing:.06em;text-transform:uppercase;color:#007A4D;font-weight:800}""")

# ---------------------------------------------------------------- captions
def caption_groups():
    groups = []
    for sid in IDS:
        disp = SCRIPT[sid]["text"].replace("—", " ").split()
        tw = words(sid)
        a = [norm(x) for x in disp]; b = [norm(x["text"]) for x in tw]
        sm = difflib.SequenceMatcher(None, a, b, autojunk=False)
        times = [None] * len(disp)
        for blk in sm.get_matching_blocks():
            for k in range(blk.size):
                times[blk.a + k] = (tw[blk.b + k]["start"], tw[blk.b + k]["end"])
        # fill gaps by interpolation between known neighbours
        known = [i for i, x in enumerate(times) if x]
        for i in range(len(times)):
            if times[i] is None:
                lo = max([k for k in known if k < i], default=None); hi = min([k for k in known if k > i], default=None)
                t0 = times[lo][1] if lo is not None else 0.0
                t1 = times[hi][0] if hi is not None else VOICE[sid]
                span = [k for k in range(len(times)) if (lo is None or k > lo) and (hi is None or k < hi)]
                n = span.index(i); step = (t1 - t0) / len(span)
                times[i] = (t0 + n * step, t0 + (n + 1) * step)
        cur = []
        for i, wd in enumerate(disp):
            cur.append(i)
            brk = wd.endswith((".", ",", ":", "?")) and len(cur) >= 2 or len(cur) >= 5
            if i + 1 < len(disp) and times[i + 1][0] - times[i][1] > 0.35 and len(cur) >= 2: brk = True
            if brk or i == len(disp) - 1:
                g0 = START[sid] + LEAD + times[cur[0]][0] - 0.05
                g1 = START[sid] + LEAD + times[cur[-1]][1] + 0.12
                groups.append([round(g0, 3), round(g1, 3), " ".join(disp[k] for k in cur)])
                cur = []
    for i in range(len(groups) - 1):  # one group at a time
        if groups[i][1] > groups[i + 1][0] - 0.02: groups[i][1] = round(groups[i + 1][0] - 0.02, 3)
    return groups

G = caption_groups()
cap_html = "\n".join(f'    <div class="cg" id="cap-{i}"><span>{html.escape(t)}</span></div>' for i, (_, _, t) in enumerate(G))
cap_js = []
for i, (g0, g1, _) in enumerate(G):
    cap_js.append(f'    tl.set("#cap-{i}", {{visibility:"visible"}}, {g0});')
    cap_js.append(f'    tl.to("#cap-{i}", {{opacity:1, duration:0.08}}, {g0});')
    cap_js.append(f'    tl.to("#cap-{i}", {{opacity:0, duration:0.1, ease:"power2.in"}}, {round(g1 - 0.1, 3)});')
    cap_js.append(f'    tl.set("#cap-{i}", {{opacity:0, visibility:"hidden"}}, {g1});')
CAPS = f"""<template>
  <style>
    #root{{position:absolute;inset:0;pointer-events:none}}
    .cg{{opacity:0;visibility:hidden;position:absolute;left:0;right:0;top:918px;text-align:center;font-family:Inter,sans-serif;font-size:44px;font-weight:700;color:#0B1B33;letter-spacing:-.005em;overflow:visible}}
    .cg span{{display:inline-block;background:#fff;border-radius:18px;padding:4px 24px 6px;box-shadow:0 6px 20px rgba(11,27,51,.12)}}
  </style>
  <div id="root" data-composition-id="captions" data-width="1920" data-height="1080" data-layout-allow-caption-zone>
{cap_html}
  </div>
  <script>
    const tl = gsap.timeline({{ paused: true }});
{chr(10).join(cap_js)}
    window.__timelines["captions"] = tl;
  </script>
</template>
"""

# ---------------------------------------------------------------- write
comp = ROOT / "compositions"; comp.mkdir(exist_ok=True)
for sid in IDS:
    (comp / f"{sid}.html").write_text(S[sid], encoding="utf8")
(comp / "captions.html").write_text(CAPS, encoding="utf8")

hosts = "\n".join(f'      <div id="{sid}" data-composition-id="{sid}" data-composition-src="compositions/{sid}.html" data-start="{START[sid]}" data-duration="{SDUR[sid]}" data-track-index="1" data-track-kind="graphics" data-width="1920" data-height="1080"></div>' for sid in IDS)
voices = "\n".join(f'      <audio id="vo-{sid}" class="clip" src="assets/voice/{sid}.wav" data-start="{round(START[sid] + LEAD, 3)}" data-duration="{round(VOICE[sid], 3)}" data-track-index="3" data-volume="1"></audio>' for sid in IDS)
INDEX = f"""<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=1920, height=1080" />
    <title>CrediTrack — explainer</title>
    <script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
    <style>
      * {{ margin: 0; padding: 0; box-sizing: border-box; }}
      html, body {{ margin: 0; width: 1920px; height: 1080px; overflow: hidden; background: #EEF3F1; }}
      #ground {{ position: absolute; inset: 0; background: #EEF3F1; }}
    </style>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-start="0" data-duration="{TOTAL}" data-width="1920" data-height="1080">
      <div id="ground"></div>
{hosts}
      <div id="captions" data-composition-id="captions" data-composition-src="compositions/captions.html" data-start="0" data-duration="{TOTAL}" data-track-index="2" data-track-kind="captions" data-width="1920" data-height="1080"></div>
{voices}
    </div>
    <script>
      const tl = gsap.timeline({{ paused: true }});
      window.__timelines["main"] = tl;
    </script>
  </body>
</html>
"""
(ROOT / "index.html").write_text(INDEX, encoding="utf8")
json.dump({"start": START, "dur": SDUR, "total": TOTAL, "captions": G}, open(B / "timing.json", "w"), indent=1)
print("total", TOTAL, "s ·", len(G), "caption groups")
