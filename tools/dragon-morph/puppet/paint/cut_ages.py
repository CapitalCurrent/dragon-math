import os, sys
import numpy as np
from PIL import Image
sys.path.insert(0, r"F:\Software Builds\math-facts\tools\dragon-morph\puppet")
import samcut

ROOT = r"F:\Software Builds\math-facts\tools\dragon-morph\work"
SHEET = {"ember": "x_706", "stone": "x_708", "shadow": "w_702", "glimmer": "w_703", "storm": "w_702"}
P = lambda s: [tuple(float(v) for v in p.split(",")) for p in s.split()]
# (dragon, age, positive taps, "not" taps) in full-size sheet pixels (1536x640)
T = [
    ("ember", "a2", "420,480 400,340 560,380 350,405 615,500 365,485", "180,500 800,440 310,270"),
    ("ember", "a3", "760,460 710,260 920,300 720,560 800,570 900,520 760,400 680,380 690,350 680,460 970,490", "460,460 1200,460 630,200"),
    ("ember", "a4", "1120,440 1090,160 1380,260 1400,520", "840,480 980,60"),
    ("stone", "a2", "450,500 430,340 620,320 640,570", "190,520 780,480"),
    ("stone", "a3", "780,480 730,240 940,300 1003,505 995,495 727,531 742,571", "460,480 1160,440"),
    ("stone", "a4", "1120,400 1060,160 1400,220 1480,540", "800,480"),
    ("shadow", "a2", "480,480 460,320 660,360 360,310 660,500", "200,480 840,440"),
    ("shadow", "a3", "820,440 780,240 660,180 1000,240", "480,480 1240,440"),
    ("shadow", "a4", "1180,440 1120,180 1400,200 1050,160 1440,480", "880,480 1390,480"),
    ("glimmer", "a2", "400,500 400,340 300,380 580,380 580,480", "160,520 760,480"),
    ("glimmer", "a3", "720,480 700,240 600,240 840,280 900,480", "400,500 1120,440"),
    ("glimmer", "a4", "1060,440 1000,160 1360,180 880,200 1440,440", "720,480"),
    ("storm", "a2", "480,500 460,360 410,320 640,360 680,560", "200,520 840,440"),
    ("storm", "a3", "820,440 780,240 680,200 1000,240", "480,500 1200,440"),
    ("storm", "a4", "1180,440 1080,140 1360,200 1480,440 1100,560 1200,580", "840,440"),
]
only = sys.argv[1:]
rows = {}
for d, age, pos, neg in T:
    if only and d not in only:
        continue
    img = os.path.join(ROOT, "looks", d, SHEET[d] + ".png")
    out = os.path.join(ROOT, f"{d}-puppet", "ages", age)
    os.makedirs(out, exist_ok=True)
    m = samcut.cut(img, P(pos), P(neg))
    from scipy import ndimage
    rgb0 = np.asarray(Image.open(img).convert("RGB"))
    m = ndimage.binary_fill_holes(m) & (m | ~(rgb0.min(axis=2) > 232))  # fill holes, but not with white background
    rgb = np.asarray(Image.open(img).convert("RGB"))
    cut = Image.fromarray(np.dstack([rgb, (m * 255).astype("uint8")]), "RGBA")
    Image.fromarray((m * 255).astype("uint8")).save(os.path.join(out, "sheet_mask.png"))
    cut.save(os.path.join(out, "sheet_cut.png"))
    ys, xs = np.nonzero(m)
    print(f"{d} {age}: {int(m.sum())} px, box {xs.min()},{ys.min()}-{xs.max()},{ys.max()}", flush=True)
    bg = Image.new("RGBA", cut.size, (255, 120, 200, 255)); bg.alpha_composite(cut)
    rows.setdefault(d, []).append(bg.convert("RGB"))
# one row per dragon: the three cuts laid over pink at sheet scale (pink shows what was kept)
if rows:
    H = 640 // 2
    s = Image.new("RGB", (1536 // 2 * 3, H * len(rows)), "white")
    for r, (d, ims) in enumerate(rows.items()):
        for i, im in enumerate(ims):
            s.paste(im.resize((768, 320)), (i * 768, r * H))
    s.save(os.path.join(ROOT, "looks", "_age_cuts.png"))
