"""Build the other-eggs look-picker page.
Usage: build_page.py <picks.json>
picks.json = [dragon, ...] (round 1) or {"key": "look2", "intro": "...", "dragons": [dragon, ...]} (later rounds)
dragon = {"id","name","color","about","eggAlt","looks":[{"letter","src","name","desc"}],
          "first": {"letter","src","name"} (optional: the earlier pick, shown for comparing), "changes": ["..."] (optional)}
Notes under each dragon save to review/<id>-<key> = {verdict: approve|change, note, at}.
Picks save to the page's database at picks/<id>-<key> (round 1: key "look").
Run it from (or copy it into) the folder the page is built in, with template.html beside it: writes index.html
+ egg-<id>.webp + <id>-<letter>.webp there. The sheets are NOT mirrored: mirroring would put the grown-up on
the left (the page labels baby left, grown-up right), as on Frost's page."""
import json, os, sys
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ART = r"F:\Software Builds\math-facts\src\assets\art"
spec = json.load(open(sys.argv[1], encoding="utf-8"))
if isinstance(spec, list):
    spec = {"key": "look", "dragons": spec}
ROUND1_INTRO = ("Frost Wing has her dragon now. Here are ideas for the other five eggs. Each picture shows one dragon "
                "as a baby, a kid, a teen and a grown-up. Tap a picture to see it big, and press <b>This one!</b> on "
                "your favourite for each egg. You can pick for one egg or all five, and change your mind any time.")


def sheet(src, fn):
    im = Image.open(src).convert("RGB")
    im.save(os.path.join(HERE, fn), "WEBP", quality=86, method=6)
    return im.width, im.height


out = []
for d in spec["dragons"]:
    egg = Image.open(os.path.join(ART, f"egg-{d['id']}.webp")).convert("RGBA")
    egg.thumbnail((240, 320))
    egg_fn = f"egg-{d['id']}.webp"
    egg.save(os.path.join(HERE, egg_fn), "WEBP", quality=90, method=6)
    looks = []
    for c in d["looks"]:
        fn = f"{d['id']}-{c['letter'].lower()}.webp"
        w, h = sheet(c["src"], fn)
        looks.append({"letter": c["letter"], "file": fn, "name": c["name"], "desc": c.get("desc", ""), "w": w, "h": h})
    row = {"id": d["id"], "name": d["name"], "color": d["color"], "about": d["about"],
           "egg": egg_fn, "eggAlt": d["eggAlt"], "looks": looks}
    if d.get("first"):
        f = d["first"]
        fn = f"{d['id']}-first.webp"
        w, h = sheet(f["src"], fn)
        row["first"] = {"letter": f["letter"], "name": f["name"], "file": fn, "w": w, "h": h}
        row["changes"] = d.get("changes", [])
    out.append(row)

data = json.dumps(out, ensure_ascii=False).replace("<", "\\u003c")
page = open(os.path.join(HERE, "template.html"), encoding="utf-8").read()
page = page.replace("__DATA_JSON__", data).replace("__KEY__", spec["key"]).replace("__INTRO__", spec.get("intro", ROUND1_INTRO))
open(os.path.join(HERE, "index.html"), "w", encoding="utf-8", newline="\n").write(page)
print("wrote index.html (key %s):" % spec["key"], ", ".join(f"{d['id']} {len(d['looks'])}" for d in out))
