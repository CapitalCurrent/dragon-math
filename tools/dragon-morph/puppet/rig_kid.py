"""Frost Wing puppet: cut the young dragon into the parts the page moves (2026-12-19).

    rig_kid.py <rig_dir> <out_dir>

<rig_dir> holds kid_nobg.png (BiRefNet cut of the repainted kid), wing2_mask.png (SAM wing incl. its arm
bone) and eye/eyeshut2_413.png (the painted closed eye, a 4x crop of box EYE_BOX). The cut lines below are
measured on that picture (960x1088, facing LEFT; the page mirrors it).

Every part is a full-canvas cut, so at rest the layers add back up to the painting exactly:
  wing  (behind)  = the wing + a hidden root that runs on under the body (nearest wing colour), so a flap
                    never opens a gap at the shoulder
  base            = the body without wing, head, jaw and tail curl
  tail            = the tail curl, fading into the base over a 20 px overlap
  head            = head + antlers + ear, fading into the neck over a 50 px overlap, jaw cut out
  jaw             = the lower jaw, hinged at the mouth corner
  eye_shut        = the closed eye, laid over the head for a blink
Writes <out_dir>/<part>.webp (each cropped to its own box) + rig.json (boxes, pivots, mouth line).
"""
import json, os, sys
import numpy as np, cv2
from PIL import Image
from scipy import ndimage

NECK_Y, NECK_FADE = 490, 50          # head fully opaque above 490, gone by 540
HEAD_X = 470                          # below the antlers (y>330) the head stops left of the wing
TAIL_X, TAIL_Y, TAIL_FADE = 828, 925, 20
PIVOTS = {"wing": (395, 625), "head": (320, 505), "jaw": (236, 436), "tail": (880, 935)}
# the mouth line, snout tip -> mouth corner -> hinge: the jaw's top edge and the upper lip's bottom edge
MOUTH = [(48, 442), (63, 440), (90, 438), (130, 435), (170, 432), (200, 429), (216, 427), (236, 436)]
JAW_POLY = MOUTH + [(250, 448), (252, 468), (230, 474), (120, 474), (60, 464), (42, 448)]
EYE_BOX = (71, 240, 327, 496)         # the crop eye/eye_crop.png was made from (x4)
EYE = (199, 368, 50, 44)              # centre + radii of the closed-eye patch (canvas px)
MARKS = {"mouth": (118, 448), "nostril": (88, 392), "snout": (46, 430), "eye": (199, 368), "feet_y": 1035}


def save_part(rgb, a, name, out, parts):
    a = np.clip(a, 0, 255).astype(np.uint8)
    ys, xs = np.nonzero(a > 2)
    x0, y0 = max(0, xs.min() - 2), max(0, ys.min() - 2)
    x1, y1 = min(a.shape[1], xs.max() + 3), min(a.shape[0], ys.max() + 3)
    im = Image.fromarray(np.dstack([rgb[y0:y1, x0:x1], a[y0:y1, x0:x1]]), "RGBA")
    im.save(os.path.join(out, name + ".webp"), "WEBP", quality=90, method=6)
    parts[name] = {"x": int(x0), "y": int(y0), "w": int(x1 - x0), "h": int(y1 - y0)}
    return im


def main(rig, out):
    os.makedirs(out, exist_ok=True)
    kid = np.asarray(Image.open(os.path.join(rig, "kid_nobg.png")).convert("RGBA"))
    rgb = kid[:, :, :3].copy()
    alpha = np.clip(kid[:, :, 3].astype(np.float32) * 255 / 248, 0, 255)   # BiRefNet tops out at ~250
    H, W = alpha.shape
    yy, xx = np.mgrid[0:H, 0:W]
    solid = alpha > 0
    wing = np.asarray(Image.open(os.path.join(rig, "wing2_mask.png"))) > 127
    # the wing's soft rim against the background sits just outside SAM's mask: give it to the wing, or a
    # faint outline of the wing would stay behind on the body layer when it flaps
    near_body = (xx < 540) & (yy > 560)          # the root, where the wing meets the back: keep SAM's line
    rim = cv2.dilate(wing.astype(np.uint8), np.ones((11, 11), np.uint8)).astype(bool) & solid
    rim &= (alpha < 235) | ~near_body
    wing = wing | (rim & (yy > 340) & (xx > 380))
    wing |= solid & (xx >= 470) & (yy >= 340) & (yy < 560)   # nothing but wing lives there

    poly = lambda pts: cv2.fillPoly(np.zeros((H, W), np.uint8), [np.array(pts, np.int32)], 1).astype(bool)
    jaw = poly(JAW_POLY) & solid & ~wing
    head_reg = solid & ~wing & ((yy < 330) | (xx < HEAD_X)) & (yy < NECK_Y + NECK_FADE)
    head_ramp = np.clip((NECK_Y + NECK_FADE - yy) / NECK_FADE, 0, 1)
    tail_reg = solid & ~wing & (xx > TAIL_X) & (yy > 820) & (yy < TAIL_Y + TAIL_FADE)
    tail_ramp = np.clip((TAIL_Y + TAIL_FADE - yy) / TAIL_FADE, 0, 1)

    parts = {}
    # wing + hidden root: body pixels near the shoulder take the colour of the nearest wing pixel
    dist, (iy, ix) = ndimage.distance_transform_edt(~wing, return_indices=True)
    px, py = PIVOTS["wing"]
    root = solid & ~wing & (dist < 70) & (((xx - px) ** 2 + (yy - py) ** 2) < 150 ** 2)
    w_rgb = rgb.copy(); w_rgb[root] = rgb[iy[root], ix[root]]
    w_rgb = np.where(root[..., None], cv2.GaussianBlur(w_rgb, (0, 0), 2), w_rgb).astype(np.uint8)
    w_a = alpha * wing; w_a[root] = 255
    save_part(w_rgb, w_a, "wing", out, parts)

    base_a = alpha.copy()
    base_a[wing] = 0
    base_a[head_reg & (yy < NECK_Y)] = 0
    base_a[jaw] = 0
    base_a[tail_reg & (yy < TAIL_Y)] = 0
    save_part(rgb, base_a, "base", out, parts)

    save_part(rgb, alpha * tail_reg * tail_ramp, "tail", out, parts)
    head_a = alpha * head_reg * head_ramp
    head_a[jaw] = 0
    # behind the jaw the head is the inside of the mouth (dark at the roof, warm at the tongue), kept 3 px
    # inside the jaw so it never shows past the chin at rest; it shows only where the open jaw uncovers it
    inside = cv2.erode(jaw.astype(np.uint8), np.ones((7, 7), np.uint8)).astype(bool)
    t = np.clip((yy - 428) / 40, 0, 1)[..., None]
    mouth_rgb = (np.array([42, 24, 64]) * (1 - t) + np.array([122, 51, 88]) * t).astype(np.uint8)
    h_rgb = np.where(inside[..., None], mouth_rgb, rgb)
    head_a[inside] = 255
    save_part(h_rgb, head_a, "head", out, parts)
    save_part(rgb, alpha * jaw, "jaw", out, parts)

    # closed eye: the painted 1024 crop back down to canvas scale, feathered ellipse
    shut = Image.open(os.path.join(rig, "eye", "eyeshut2_413.png")).convert("RGB")
    bw, bh = EYE_BOX[2] - EYE_BOX[0], EYE_BOX[3] - EYE_BOX[1]
    shut = np.asarray(shut.resize((bw, bh), Image.LANCZOS))
    e_rgb = rgb.copy(); e_rgb[EYE_BOX[1]:EYE_BOX[3], EYE_BOX[0]:EYE_BOX[2]] = shut
    cx, cy, rx, ry = EYE
    ell = cv2.ellipse(np.zeros((H, W), np.float32), (cx, cy), (rx, ry), 0, 0, 360, 1.0, -1)
    ell = cv2.GaussianBlur(ell, (0, 0), 3)
    save_part(e_rgb, ell * 255 * (alpha > 0), "eye_shut", out, parts)

    rig_json = {"canvas": [W, H], "parts": parts, "pivots": PIVOTS, "mouth_line": MOUTH, "marks": MARKS,
                "order": ["wing", "base", "tail", "head", "jaw", "eye_shut"]}
    with open(os.path.join(out, "rig.json"), "w") as f:
        json.dump(rig_json, f, indent=1)

    # proof: the parts at rest must add back up to the painting
    canvas = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    for n in ["wing", "base", "tail", "head", "jaw"]:   # (the mouth fill sits under the jaw)
        p = parts[n]
        canvas.alpha_composite(Image.open(os.path.join(out, n + ".webp")), (p["x"], p["y"]))
    c = np.asarray(canvas).astype(int); k = np.dstack([rgb, alpha.astype(np.uint8)]).astype(int)
    vis = (k[:, :, 3] > 200)
    d = np.abs(c[:, :, :3] - k[:, :, :3])[vis].max(axis=1)
    print("rest check: pixels off by >12:", int((d > 12).sum()), "of", int(vis.sum()),
          "| alpha holes:", int(((c[:, :, 3] < 200) & vis).sum()))
    print(json.dumps(parts))


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
