import json,glob,os,collections
d=json.load(open(max(glob.glob(".hyperframes/artifacts/checks/*.json"),key=os.path.getmtime),encoding="utf8")); out=collections.defaultdict(list)
def walk(o):
    if isinstance(o,dict):
        if "code" in o and "severity" in o: out[(o["severity"],o["code"])].append(o)
        for v in o.values(): walk(v)
    elif isinstance(o,list):
        for v in o: walk(v)
walk(d)
for (sev,code),L in sorted(out.items()):
    print(sev,code,len(L))
    for o in L[:4]: print("   ",(o.get("message") or "")[:230], "|", o.get("sourceFile") or "", o.get("time",""))
