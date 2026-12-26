"""Edge check for Ryan (12/25): the same spot on (1) the sheet, (2) the sheet cut (pink, the stencil), (3) the final
cut-out of the big painting (rig/pic_nobg.png). edge_check.py dragon age x0,y0,x1,y1(sheet px) -> looks/_edge_<d>_<age>.png"""
import json, os, sys
from PIL import Image, ImageDraw
W = r"F:\Software Builds\math-facts\tools\dragon-morph\work"
d, age, reg = sys.argv[1], sys.argv[2], [int(v) for v in sys.argv[3].split(",")]
A = os.path.join(W, f"{d}-puppet", "ages", age)
SHEETS = {"ember": "x_706", "stone": "x_708", "glimmer": "w_703", "storm": "w_702", "shadow": "y_801"}
sheet = Image.open(os.path.join(W, "looks", d, SHEETS[d] + ".png")).convert("RGBA")
cut = Image.open(os.path.join(A, "sheet_cut.png")).convert("RGBA")
place = json.load(open(os.path.join(A, f"{age}_place.json")))
bx, by, bw, bh = place["box"]
b = cut.getbbox(); s = bw / (b[2] - b[0])
x0, y0, x1, y1 = reg
H = 520; k = H / (y1 - y0)
def pink(im):
    bg = Image.new("RGBA", im.size, (255, 120, 200, 255)); bg.alpha_composite(im); return bg.convert("RGB")
p1 = sheet.crop(reg).convert("RGB").resize((round((x1 - x0) * k), H), Image.NEAREST)
p2 = pink(cut.crop(reg)).resize(p1.size, Image.NEAREST)
nob = Image.open(os.path.join(A, "rig", "pic_nobg.png")).convert("RGBA")
q = (round(bx + (x0 - b[0]) * s), round(by + (y0 - b[1]) * s), round(bx + (x1 - b[0]) * s), round(by + (y1 - b[1]) * s))
p3 = pink(nob.crop(q)).resize(p1.size, Image.LANCZOS)
out = Image.new("RGB", (p1.width * 3 + 40, H + 40), "white"); dr = ImageDraw.Draw(out)
for i, (im, lab) in enumerate([(p1, "1. the sheet (small)"), (p2, "2. my sheet cut = the stencil only"), (p3, "3. the FINAL cut of the big painting")]):
    out.paste(im, (i * (p1.width + 20), 40)); dr.text((i * (p1.width + 20) + 6, 12), lab, fill=(0, 0, 0))
out.save(os.path.join(W, "looks", f"_edge_{d}_{age}.png")); print("ok", q, round(s, 2))
