"""Gridded zoom of a picture region, for measuring cut lines (Frost Wing puppet tools, 2026-12-19).

    gridview.py <picture> <out.png> x0 y0 x1 y1 [scale=2] [step=20] [bg=dark|none]
"""
import sys
from PIL import Image, ImageDraw
src, out = sys.argv[1], sys.argv[2]
x0, y0, x1, y1 = (int(v) for v in sys.argv[3:7])
scale = int(sys.argv[7]) if len(sys.argv) > 7 else 2
step = int(sys.argv[8]) if len(sys.argv) > 8 else 20
im = Image.open(src).convert("RGBA")
bg = Image.new("RGBA", im.size, (40, 40, 60, 255)); bg.alpha_composite(im)
c = bg.convert("RGB").crop((x0, y0, x1, y1)).resize(((x1 - x0) * scale, (y1 - y0) * scale), Image.LANCZOS)
d = ImageDraw.Draw(c)
for x in range((x0 // step + 1) * step, x1, step):
    X = (x - x0) * scale; major = x % (step * 5) == 0
    d.line([(X, 0), (X, c.height)], fill=(255, 0, 0) if major else (150, 40, 40), width=1); d.text((X + 2, 2), str(x), fill=(255, 90, 90))
for y in range((y0 // step + 1) * step, y1, step):
    Y = (y - y0) * scale; major = y % (step * 5) == 0
    d.line([(0, Y), (c.width, Y)], fill=(0, 220, 0) if major else (40, 120, 40), width=1); d.text((2, Y + 2), str(y), fill=(90, 255, 90))
c.save(out)
