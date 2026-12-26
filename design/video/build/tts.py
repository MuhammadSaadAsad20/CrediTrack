"""Generate the narration with Microsoft neural TTS (edge-tts), one file per scene,
with word timings for captions and cue points. Output: assets/voice/<id>.mp3 + build/words.json"""
import asyncio, json, subprocess, sys, edge_tts
VOICE = "en-US-AndrewNeural"
async def one(item):
    c = edge_tts.Communicate(item["text"], VOICE, rate="-3%", boundary="WordBoundary")
    audio, words = bytearray(), []
    async for ch in c.stream():
        if ch["type"] == "audio": audio += ch["data"]
        elif ch["type"] == "WordBoundary":
            words.append({"text": ch["text"], "start": round(ch["offset"]/1e7, 3), "end": round((ch["offset"]+ch["duration"])/1e7, 3)})
    p = f"assets/voice/{item['id']}.mp3"
    open(p, "wb").write(audio)
    dur = float(subprocess.check_output(["ffprobe","-v","error","-show_entries","format=duration","-of","csv=p=0",p]).decode())
    return {"id": item["id"], "duration": round(dur,3), "words": words}
async def main():
    items = json.load(open("build/script.json"))
    only = set(sys.argv[1:])
    old = {}
    try: old = {x["id"]: x for x in json.load(open("build/words.json"))}
    except Exception: pass
    for it in items:
        if only and it["id"] not in only: continue
        old[it["id"]] = await one(it); print(it["id"], old[it["id"]]["duration"])
    json.dump([old[i["id"]] for i in items if i["id"] in old], open("build/words.json","w"), indent=1)
asyncio.run(main())
