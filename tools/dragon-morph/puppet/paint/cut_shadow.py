"""Shadow Fang, round-3 pick A (y_801): cut all four ages (SAM 2.1, CPU), holes filled but not with white.
Ryan + Iona picked it 12/25. -> work/shadow-puppet/ages/a1..a4/sheet_cut.png + sheet_mask.png, looks/_shadow_cuts.png"""
import os, sys
import numpy as np
from PIL import Image
from scipy import ndimage
sys.path.insert(0, r"F:\Software Builds\math-facts\tools\dragon-morph\puppet")
import samcut

W = r"F:\Software Builds\math-facts\tools\dragon-morph\work"
IMG = os.path.join(W, "looks", "shadow", "y_801.png")
P = lambda s: [tuple(float(v) for v in p.split(",")) for p in s.split()]
T = {
    "a1": ("190,520 195,450 80,430 320,440 290,560 180,590 220,590", "330,330 440,500"),
    "a2": ("450,500 430,380 340,340 600,400 580,560 420,600 500,600", "200,520 720,450"),
    "a3": ("790,450 760,270 620,240 930,320 900,560 960,480 790,600 860,600", "450,500 1100,400 1010,180"),
    "a4": ("1120,400 1060,170 1350,200 990,200 1300,540 1450,430 1100,600 1200,600 975,140 990,230 1030,280", "800,450 950,330 930,380"),
}
rgb = np.asarray(Image.open(IMG).convert("RGB"))
white = rgb.min(axis=2) > 232
views = []
for age in (sys.argv[1:] or T):
    pos, neg = T[age]
    m = samcut.cut(IMG, P(pos), P(neg))
    m = ndimage.binary_fill_holes(m) & (m | ~white)
    out = os.path.join(W, "shadow-puppet", "ages", age); os.makedirs(out, exist_ok=True)
    Image.fromarray((m * 255).astype("uint8")).save(os.path.join(out, "sheet_mask.png"))
    cut = Image.fromarray(np.dstack([rgb, (m * 255).astype("uint8")]), "RGBA")
    cut.save(os.path.join(out, "sheet_cut.png"))
    ys, xs = np.nonzero(m)
    print(f"{age}: {int(m.sum())} px, box {xs.min()},{ys.min()}-{xs.max()},{ys.max()}", flush=True)
    v = cut.crop(cut.getbbox()); bg = Image.new("RGBA", v.size, (255, 120, 200, 255)); bg.alpha_composite(v)
    views.append(bg.convert("RGB"))
s = Image.new("RGB", (sum(v.width for v in views) + 10 * len(views), max(v.height for v in views)), "white"); x = 0
for v in views:
    s.paste(v, (x, s.height - v.height)); x += v.width + 10
s.save(os.path.join(W, "looks", "_shadow_cuts.png"))
