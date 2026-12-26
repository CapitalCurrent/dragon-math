"""The Storm grown-up's far wing (12/25). On the sheet the teen's wing hides its lower half, so the engine painted it:
sheet_own.py puts a rough guide in the traced shape, then SDXL inpaints it (seeds 911-914, denoise 0.6, mask + init in
storm-puppet/ages/a4/farwing/). 911 won. This lays 911's wing under the chin of a4_502 (chin + chest stay 502's own)
-> redo/a4_911.png, and gives the outline referee (a4_alpha.png) the new wing's shape."""
import json, os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
A = r"F:\Software Builds\math-facts\tools\dragon-morph\work\storm-puppet\ages\a4"
p = json.load(open(os.path.join(A, "a4_place.json"))); bx, by = p["box"][:2]; sx, sy = p["sheet_box"][:2]; k = p["scale_from_cut"]
T = lambda q: [(bx + (x - sx) * k, by + (y - sy) * k) for x, y in q]
old = Image.open(os.path.join(A, "redo", "a4_502.png")).convert("RGB")
new = Image.open(os.path.join(A, "farwing", "fw_911.png")).convert("RGB")
area = T([(1000, 243), (1013, 247), (1022, 252), (1036, 253), (1050, 251), (1063, 248), (1100, 262), (1100, 340), (1060, 372), (1000, 372)])
# 911 drew its chin a little lower: the strip under 502's chin gets the wing skin from just below it, mirrored up
a = np.asarray(new).copy(); chin = T([(1000, 243), (1013, 247), (1022, 252), (1036, 253), (1050, 251), (1063, 248)])
cx, cy = zip(*chin)
for x in range(int(cx[0]), int(cx[-1])):
    y = int(np.interp(x, cx, cy)) - 3
    a[y:y + 26, x] = a[y + 26:y + 52, x][::-1]
new = Image.fromarray(a)
m = Image.new("L", old.size, 0); ImageDraw.Draw(m).polygon(area, fill=255)
out = Image.composite(new, old, m.filter(ImageFilter.GaussianBlur(1.2))); out.save(os.path.join(A, "redo", "a4_911.png"))
ref0 = os.path.join(A, "farwing", "a4_alpha_stencil.png")
if not os.path.exists(ref0):
    Image.open(os.path.join(A, "a4_alpha.png")).save(ref0)
ref = np.asarray(Image.open(ref0).convert("L")).copy()
ink = np.asarray(out).min(axis=2) < 215
z = np.asarray(m) > 127
ref[z] = np.where(ink[z], 255, 0)
Image.fromarray(ref).save(os.path.join(A, "a4_alpha.png")); print("a4_911.png + a4_alpha.png")
