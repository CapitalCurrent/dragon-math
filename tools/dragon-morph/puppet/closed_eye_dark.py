"""Closed eyes for a DARK dragon (Ember, 12/25): SDXL left pale smudges, because the eye's cream rim bled into the
rough fill. Here the lid is made from the dragon's own skin: every eye pixel takes the colour of the nearest skin well
outside the eye, the skin's own texture is laid back on (a patch from the brow), and the lid gets a soft round shade,
a lighter fold and a black lash. Then SDXL may repaint it lightly (cc-gen --denoise 0.35).
    closed_eye_dark.py <pic_nobg> <out_dir> <near cx,cy,rx,ry> <far cx,cy,rx,ry> <texture x,y>
-> <out_dir>/lid.png (canvas size, RGB) for rig_age.py, eye_crop / eye_mask / eye_rough for the repaint"""
import json, os, sys
import cv2, numpy as np
from PIL import Image
from scipy import ndimage

src, out = sys.argv[1], sys.argv[2]; os.makedirs(out, exist_ok=True)
near, far = ([float(v) for v in a.split(",")] for a in sys.argv[3:5]); tx, ty = (int(v) for v in sys.argv[5].split(","))
pic = np.asarray(Image.open(src).convert("RGBA")); rgb = pic[..., :3].astype(np.float32); solid = pic[..., 3] > 200
H, W = solid.shape; yy, xx = np.mgrid[0:H, 0:W]
r = lambda e, k: ((xx - e[0]) / (e[2] * k)) ** 2 + ((yy - e[1]) / (e[3] * k)) ** 2
lid = rgb.copy()
sm = cv2.GaussianBlur(rgb, (0, 0), 5)
tone = lambda c: np.minimum(c, np.median(c))                          # keep it charcoal: no lava spots in the lid
for e, k_src in ((near, 1.22), (far, 1.35)):
    eye = r(e, 1.12) < 1
    lum = sm.max(axis=2)
    skin = solid & (r(e, k_src) >= 1) & (r(e, 1.9) < 1) & (lum < np.percentile(lum[solid & (r(e, k_src) >= 1) & (r(e, 1.9) < 1)], 65)) & (rgb.max(2) - rgb.min(2) < 45)
    _, (iy, ix) = ndimage.distance_transform_edt(~skin, return_indices=True)
    fill = cv2.GaussianBlur(sm[iy, ix], (0, 0), e[3] * 0.28)
    if e is near:                                                        # the brow's texture, high-pass
        s = int(e[2] * 1.4); t = rgb[ty - s:ty + s, tx - s:tx + s]; hp = (t - cv2.GaussianBlur(t, (0, 0), 7)).mean(axis=2, keepdims=True)
        y0, x0 = int(e[1]) - s, int(e[0]) - s; tex = np.zeros_like(rgb); tex[y0:y0 + 2 * s, x0:x0 + 2 * s] = np.clip(hp, -26, 30); fill = fill + tex * 0.8
        q = np.sqrt(np.clip(r(e, 1.0), 0, 1)); light = np.clip(-(yy - e[1]) / e[3], -1, 1)
        fill = fill * (1.10 + 0.16 * light - 0.22 * q ** 3)[..., None]                    # a round lid over the eyeball
    a = np.clip((1.12 - np.sqrt(r(e, 1.0))) / 0.10, 0, 1)[..., None]
    lid = lid * (1 - a) + fill * a
lay = lid.clip(0, 255).astype(np.uint8).copy()
for e, w in ((near, max(4, int(near[3] * 0.10))),):      # the far eye is a sliver: just its lid (a lash there read as a stray "v")
    t = np.linspace(0, 1, 101); cx, cy, rx, ry = e
    if e is far: cx += rx * 0.25; rx *= 0.8
    lash = np.stack([cx - 0.92 * rx + 1.84 * rx * t, cy + 0.10 * ry + 0.44 * ry * np.sin(np.pi * t)], 1)
    fold = np.stack([cx - 0.74 * rx + 1.48 * rx * t, cy - 0.44 * ry + 0.26 * ry * np.sin(np.pi * t)], 1)
    S = 8; P = lambda c: (c * S).astype(np.int32)[:, None]
    under = lay.copy(); cv2.polylines(under, [P(lash - [0, w * 0.9])], False, (112, 112, 124), w, cv2.LINE_AA, 3); lay = cv2.addWeighted(under, 0.45, lay, 0.55, 0)
    f2 = lay.copy(); cv2.polylines(f2, [P(fold)], False, (14, 14, 20), max(2, w // 2), cv2.LINE_AA, 3); lay = cv2.addWeighted(f2, 0.55, lay, 0.45, 0)
    cv2.polylines(lay, [P(lash)], False, (6, 6, 10), w, cv2.LINE_AA, 3)
Image.fromarray(lay).save(os.path.join(out, "lid.png"))
side = int(near[2] * 4.8); bx, by = int(max(0, near[0] - side / 2)), int(max(0, near[1] - side / 2)); box = [bx, by, bx + side, by + side]
f = lambda im: Image.fromarray(im).crop(box).resize((1024, 1024), Image.LANCZOS)
f(np.where(solid[..., None], lay, 255).astype(np.uint8)).save(os.path.join(out, "eye_rough.png"))
f((np.clip((1.06 - np.sqrt(r(near, 1.0))) / 0.06, 0, 1) * 255).astype(np.uint8)).save(os.path.join(out, "eye_mask.png"))
json.dump({"box": box, "near": near, "far": far}, open(os.path.join(out, "eye_box.json"), "w")); print(out, "box", box)
