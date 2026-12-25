import os, sys
import numpy as np
from PIL import Image, ImageOps
sys.path.insert(0, r"F:\Software Builds\math-facts\tools\dragon-morph\puppet")
import samcut

ROOT = r"F:\Software Builds\math-facts\tools\dragon-morph\work"
# (dragon, sheet, positive taps, "not" taps) in full-size sheet pixels (1536x640)
B = [
    ("ember", "x_706", [(180, 500), (140, 400), (250, 460)], [(460, 440), (60, 370)]),
    ("stone", "x_708", [(190, 520), (190, 440), (60, 410), (320, 410), (300, 560)], [(460, 480)]),
    ("shadow", "w_702", [(200, 480), (180, 400), (300, 440)], [(60, 340), (520, 440)]),
    ("glimmer", "w_703", [(160, 520), (170, 420), (70, 470), (260, 470)], [(440, 480)]),
    ("storm", "w_702", [(200, 520), (220, 420), (80, 390), (300, 390), (82, 550), (75, 530)], [(500, 460)]),
]
only = sys.argv[1:]
views = []
for d, sheet, pos, neg in B:
    if only and d not in only:
        continue
    img = os.path.join(ROOT, "looks", d, sheet + ".png")
    out = os.path.join(ROOT, f"{d}-puppet", "ages", "a1")
    os.makedirs(out, exist_ok=True)
    m = samcut.cut(img, pos, neg)
    rgb = np.asarray(Image.open(img).convert("RGB"))
    cut = Image.fromarray(np.dstack([rgb, (m * 255).astype("uint8")]), "RGBA")
    if d == "storm":  # Ryan 12/25: the Storm baby faces the other way -> mirror this cut only
        cut = ImageOps.mirror(cut)
    Image.fromarray((m * 255).astype("uint8")).save(os.path.join(out, "sheet_mask.png"))
    cut.save(os.path.join(out, "sheet_cut.png"))
    ys, xs = np.nonzero(m)
    print(f"{d}: {int(m.sum())} px, box {xs.min()},{ys.min()}-{xs.max()},{ys.max()}")
    v = cut.crop(cut.getbbox())
    bg = Image.new("RGBA", v.size, (255, 120, 200, 255)); bg.alpha_composite(v)
    views.append(bg.convert("RGB").resize((v.width * 2, v.height * 2)))
if views:
    W = sum(v.width for v in views) + 10 * len(views); H = max(v.height for v in views)
    s = Image.new("RGB", (W, H), "white"); x = 0
    for v in views:
        s.paste(v, (x, 0)); x += v.width + 10
    s.save(os.path.join(ROOT, "looks", "_baby_cuts.png"))
