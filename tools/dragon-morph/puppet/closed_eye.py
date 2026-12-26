"""Closed-eye patch for a puppet blink, step 1 of 2 (Frost Wing puppet tools, 2026-12-19).

    closed_eye.py <picture> <out_dir> "cx,cy,rx,ry[,lid]" ["cx,cy,rx,ry[,lid]" ...]

SDXL inpaint alone keeps an OPEN eye (step 2 lesson), so this paints a rough closed eye first: the eye is
filled from the skin around it (Telea), then a soft lid crease and a curved lash line are drawn. Step 2 is a
light SDXL inpaint over that rough paint (cc-gen --init eye_rough.png --mask eye_mask.png --denoise 0.55),
which turns it into painted skin. Writes eye_crop.png / eye_mask.png / eye_rough.png (1024 square) and
eye_box.json (the canvas box the crop came from, for rig_age.py). `lid` = how far the lash line bows down
(default 0.35 of ry). LASH / CREASE = "r,g,b" set the two line colours (default Frost's blues; Ember: a black lash
under a lighter grey lid edge, or the line is lost on her charcoal skin).
"""
import json, os, sys
import cv2, numpy as np

src, out = sys.argv[1], sys.argv[2]
bgr = lambda key, d: tuple(int(v) for v in os.environ.get(key, d).split(","))[::-1]
LASH, CREASE = bgr("LASH", "20,40,70"), bgr("CREASE", "60,120,150")
eyes = [[float(v) for v in e.split(",")] for e in sys.argv[3:]]
os.makedirs(out, exist_ok=True)
im = cv2.imread(src, cv2.IMREAD_UNCHANGED)
if im.shape[2] == 4:      # flatten a cut-out onto white
    a = im[:, :, 3:4] / 255.0
    im = (im[:, :, :3] * a + 255 * (1 - a)).astype(np.uint8)
H, W = im.shape[:2]
x0 = min(e[0] - e[2] * 2.4 for e in eyes); x1 = max(e[0] + e[2] * 2.4 for e in eyes)
y0 = min(e[1] - e[3] * 2.4 for e in eyes); y1 = max(e[1] + e[3] * 2.4 for e in eyes)
side = int(max(x1 - x0, y1 - y0)); cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
bx, by = int(max(0, min(W - side, cx - side / 2))), int(max(0, min(H - side, cy - side / 2)))
box = [bx, by, bx + side, by + side]
k = 1024 / side
crop = cv2.resize(im[by:by + side, bx:bx + side], (1024, 1024), interpolation=cv2.INTER_LANCZOS4)
mask = np.zeros((1024, 1024), np.uint8)
for e in eyes:
    ex, ey, rx, ry = (e[0] - bx) * k, (e[1] - by) * k, e[2] * k, e[3] * k
    cv2.ellipse(mask, (int(ex), int(ey)), (int(rx * 0.95), int(ry * 0.95)), 0, 0, 360, 255, -1)
m2 = cv2.dilate(mask, np.ones((15, 15), np.uint8))
fill = cv2.inpaint(crop, m2, 25, cv2.INPAINT_TELEA)
blur = cv2.GaussianBlur(fill, (0, 0), 18)
mf = cv2.GaussianBlur(m2, (0, 0), 12)[..., None] / 255.0
base = (blur * mf + fill * (1 - mf)).astype(np.uint8)
lay = base.copy()
for e in eyes:
    ex, ey, rx, ry = (e[0] - bx) * k, (e[1] - by) * k, e[2] * k, e[3] * k
    lid = e[4] if len(e) > 4 else 0.35
    t = np.linspace(0, 1, 101)
    lash = np.stack([ex - 0.78 * rx + 1.56 * rx * t, ey + 0.12 * ry + lid * ry * np.sin(np.pi * t)], 1).astype(np.int32)
    crease = np.stack([ex - 0.62 * rx + 1.24 * rx * t, ey - 0.22 * ry + 0.22 * ry * np.sin(np.pi * t)], 1).astype(np.int32)
    w = max(6, int(ry * 0.09))
    cv2.polylines(lay, [crease], False, CREASE, max(5, w // 2 + 2), cv2.LINE_AA)
    lay = cv2.addWeighted(lay, 0.5, base, 0.5, 0)
    cv2.polylines(lay, [lash], False, LASH, w, cv2.LINE_AA)
    base = lay.copy()
cv2.imwrite(os.path.join(out, "eye_crop.png"), crop)
cv2.imwrite(os.path.join(out, "eye_mask.png"), mask)
cv2.imwrite(os.path.join(out, "eye_rough.png"), lay)
json.dump({"box": box, "eyes": eyes}, open(os.path.join(out, "eye_box.json"), "w"))
print("box", box, "scale", round(k, 3))
