"""The painted set of one dragon for the approval page: its four FINAL cut-outs (rig/pic_nobg.png) in a row, each at
its size on the sheet, feet on one line, not overlapping.   painted_sheet.py dragon [dragon ...] -> looks/<d>/painted.png"""
import json, os, sys
from PIL import Image

W = r"F:\Software Builds\math-facts\tools\dragon-morph\work"
K, GAP, PAD = 1.5, 26, 24          # output scale vs the 1536x640 sheet; px between dragons; margin
for d in sys.argv[1:]:
    row = []
    for age in ("a1", "a2", "a3", "a4"):
        A = os.path.join(W, f"{d}-puppet", "ages", age)
        p = json.load(open(os.path.join(A, f"{age}_place.json")))
        im = Image.open(os.path.join(A, "rig", "pic_nobg.png")).convert("RGBA")
        f = K / p["scale_from_cut"]
        im = im.resize((round(im.width * f), round(im.height * f)), Image.LANCZOS)
        row.append(im.crop(im.getchannel("A").point(lambda v: 255 if v > 20 else 0).getbbox()))
    w = sum(i.width for i in row) + GAP * 3 + PAD * 2; h = max(i.height for i in row) + PAD * 2
    out = Image.new("RGBA", (w, h), "white"); x = PAD
    for i in row:
        out.alpha_composite(i, (x, h - PAD - i.height)); x += i.width + GAP
    out.convert("RGB").save(os.path.join(W, "looks", d, "painted.png")); print(d, out.size)
