"""Build the other-eggs look-picker page.
Usage: build_page.py <picks.json>
picks.json = [{"id","name","color","about","eggAlt","looks":[{"letter","src","name","desc"}]}]
Writes index.html + egg-<id>.webp + <id>-<letter>.webp next to this file. The sheets are NOT mirrored:
mirroring would put the grown-up on the left (the page labels baby left, grown-up right), as on Frost's page."""
import json, os, sys
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ART = r"F:\Software Builds\math-facts\src\assets\art"
dragons = json.load(open(sys.argv[1], encoding="utf-8"))

out = []
for d in dragons:
    egg = Image.open(os.path.join(ART, f"egg-{d['id']}.webp")).convert("RGBA")
    egg.thumbnail((240, 320))
    egg_fn = f"egg-{d['id']}.webp"
    egg.save(os.path.join(HERE, egg_fn), "WEBP", quality=90, method=6)
    looks = []
    for c in d["looks"]:
        im = Image.open(c["src"]).convert("RGB")
        fn = f"{d['id']}-{c['letter'].lower()}.webp"
        im.save(os.path.join(HERE, fn), "WEBP", quality=86, method=6)
        looks.append({"letter": c["letter"], "file": fn, "name": c["name"], "desc": c.get("desc", ""),
                      "w": im.width, "h": im.height})
    out.append({"id": d["id"], "name": d["name"], "color": d["color"], "about": d["about"],
                "egg": egg_fn, "eggAlt": d["eggAlt"], "looks": looks})

data = json.dumps(out, ensure_ascii=False).replace("<", "\\u003c")
page = open(os.path.join(HERE, "template.html"), encoding="utf-8").read().replace("__DATA_JSON__", data)
open(os.path.join(HERE, "index.html"), "w", encoding="utf-8", newline="\n").write(page)
print("wrote index.html:", ", ".join(f"{d['id']} {len(d['looks'])}" for d in out))
