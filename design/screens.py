"""What both videos need to know about the app's screens: the pictures, where things are on them, and the phone's own bars."""
import json, pathlib

RECTS = json.load(open(pathlib.Path(__file__).resolve().parent / "video" / "build" / "rects.json"))
PNG = {"signin": "01-welcome-sign-in", "otp": "02a-code-entry-otp", "pinlock": "02c-code-entry-pin-lock", "report": "02d-add-credit-report",
       "home": "03-home", "health": "04-credit-health", "addloan": "05-add-loan", "calc": "06-loan-calculator", "analyse": "07-analyse",
       "loan": "08-loan-details", "lender": "09-lender-check", "home-ur": "03u-home-urdu"}
SCREEN = {s: (png, RECTS[s]["h"]) for s, png in PNG.items()}  # id: (picture, height in app pixels)
STATUS, TABS = 34, {"home": 69, "home-ur": 73}

PAD_X, PAD_Y = 12, 8  # how far a ring stands off what it rings

def bars(s, k):
    """The status bar, and the tab bar where it sits on a phone: both stay put while the screen behind them scrolls."""
    bg, ink = ("#00492F", "#fff") if s.startswith("home") else ("#fff", "#0B1B33")
    top = f'''<div data-layout-ignore style="position:absolute;left:0;top:0;width:{390 * k:.1f}px;height:{STATUS * k:.1f}px;background:{bg}"><svg width="{390 * k:.1f}" height="{STATUS * k:.1f}" viewBox="0 0 390 {STATUS}"><text x="26" y="23" font-family="Inter" font-size="14" font-weight="600" fill="{ink}">9:41</text><circle cx="195" cy="17" r="6" fill="#0B1B33"/><rect x="338" y="12" width="22" height="11" rx="3" fill="none" stroke="{ink}" stroke-width="1.3"/><rect x="340" y="14" width="15" height="7" rx="1.5" fill="{ink}"/><rect x="361.5" y="15.5" width="1.8" height="4" fill="{ink}"/></svg></div>'''
    if s not in TABS: return top
    return top + f'''<div data-layout-ignore style="position:absolute;left:0;top:{(844 - TABS[s]) * k:.1f}px;width:{390 * k:.1f}px;height:{TABS[s] * k:.1f}px;background:url(assets/screens/{PNG[s]}.png) left bottom/{390 * k:.1f}px auto no-repeat"></div>'''
