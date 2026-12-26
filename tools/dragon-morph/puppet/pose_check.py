"""Render a rigged age in its extreme poses, to look for gaps, ghosts and seams (Frost Wing puppet, 2026-12-19).

    pose_check.py <rig_dir> <out.png> [grow wing,head,tail,antler = 1.16,0.94,1.12,1.16]

Moves the parts exactly as the page does (same pivots, same order, same mouth fill), on a dark cave colour:
rest · full flap with the grown wing · chomp (jaw open, head tilt, shrunk head) · tail flick + grown tail and
antlers · all growing at once · the far wing flapping too.
"""
import json, math, os, sys
import numpy as np
from PIL import Image, ImageDraw

rig_dir, out = sys.argv[1], sys.argv[2]
JAW, FAR = float(os.environ.get("JAW", -17)), float(os.environ.get("FAR", -14))   # Ember: JAW=-13 FAR=14
gw, gh, gt, ga = (float(v) for v in (sys.argv[3] if len(sys.argv) > 3 else "1.16,0.94,1.12,1.16").split(","))
rig = json.load(open(os.path.join(rig_dir, "rig.json")))
W, H = rig["canvas"]
P = {k: tuple(v) for k, v in rig["pivots"].items()}


def mul(m, n):
    return [m[0]*n[0]+m[2]*n[1], m[1]*n[0]+m[3]*n[1], m[0]*n[2]+m[2]*n[3], m[1]*n[2]+m[3]*n[3], m[0]*n[4]+m[2]*n[5]+m[4], m[1]*n[4]+m[3]*n[5]+m[5]]
T = lambda x, y: [1, 0, 0, 1, x, y]
S = lambda x, y=None: [x, 0, 0, x if y is None else y, 0, 0]
def R(d):
    r = math.radians(d); c, s = math.cos(r), math.sin(r); return [c, s, -s, c, 0, 0]
about = lambda m, p: mul(mul(T(*p), m), T(-p[0], -p[1]))
at = lambda m, p: (m[0]*p[0]+m[2]*p[1]+m[4], m[1]*p[0]+m[3]*p[1]+m[5])
I = [1, 0, 0, 1, 0, 0]


def inv(m):
    a, b, c, d, e, f = m; det = a * d - b * c
    return [d / det, -b / det, -c / det, a / det, (c * f - d * e) / det, (b * e - a * f) / det]


layers = {}
for n, box in rig["parts"].items():
    im = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    im.alpha_composite(Image.open(os.path.join(rig_dir, n + ".webp")).convert("RGBA"), (box["x"], box["y"]))
    layers[n] = im


def place(canvas, im, m):
    a, b, c, d, e, f = inv(m)   # PIL wants output -> input: x_in = a*x + c*y + e
    canvas.alpha_composite(im.transform((W, H), Image.AFFINE, (a, c, e, b, d, f), resample=Image.BILINEAR))


def render(q):
    cv = Image.new("RGBA", (W, H), (14, 26, 44, 255))
    head = mul(about(R(q.get("head", 0)), P["head"]), about(S(q.get("hs", 1)), P["headscale"]))
    if "farwing" in layers:
        place(cv, layers["farwing"], about(mul(R(q.get("far", 0)), S(q.get("ws", 1))), P["farwing"]))
    place(cv, layers["wing"], about(mul(R(q.get("wing", 0)), S(q.get("ws", 1))), P["wing"]))
    place(cv, layers["base"], I)
    place(cv, layers["tail"], about(mul(R(q.get("tail", 0)), S(q.get("ts", 1))), P["tail"]))
    jaw = about(R(q.get("jaw", 0)), P["jaw"])
    if q.get("jaw", 0) < -0.3:      # the inside of the mouth, as the page draws it
        line = rig["mouth_line"]; low = [at(jaw, p) for p in line][::-1]
        a, b = line[0], low[-1]; gap = math.hypot(a[0] - b[0], a[1] - b[1])
        lips = ((a[0] + b[0]) / 2 + 0.45 * gap, (a[1] + b[1]) / 2)
        maw = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        ImageDraw.Draw(maw).polygon([tuple(p) for p in line] + low + [lips], fill=(70, 30, 70, 255))
        place(cv, maw, head)
    place(cv, layers["head"], head)
    if rig.get("fangs"):
        fl = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(fl)
        for part in rig["fangs"].split("Z"):
            nums = [float(v) for v in part.replace("M", " ").replace("L", " ").split()]
            if len(nums) == 6: d.polygon(list(zip(nums[0::2], nums[1::2])), fill=(244, 251, 255, 255), outline=(159, 198, 220, 255))
        place(cv, fl, head)
    place(cv, layers["jaw"], mul(head, jaw))
    if q.get("eye"):
        e = layers["eye_shut"].copy(); e.putalpha(e.getchannel("A").point(lambda v: int(v * q["eye"])))
        place(cv, e, head)
    place(cv, layers["antler"], mul(head, about(S(q.get("as", 1)), P["antler"])))
    return cv.convert("RGB")


poses = [("rest", {}),
         ("flap + grown wing", {"wing": -22, "ws": gw, "far": FAR}),
         ("chomp, head shrunk", {"jaw": JAW, "head": 5, "hs": gh}),
         ("tail flick, grown tail + antlers", {"tail": 9, "ts": gt, "as": ga, "eye": 1}),
         ("all grown", {"ws": gw, "hs": gh, "ts": gt, "as": ga}),
         ("settle down", {"wing": 8, "far": -FAR * 0.4, "tail": -6, "head": -3})]
cell = 520
sheet = Image.new("RGB", (cell * 3, (cell + 26) * 2), (8, 14, 24))
dr = ImageDraw.Draw(sheet)
for i, (name, q) in enumerate(poses):
    im = render(q); im.thumbnail((cell, cell))
    x, y = (i % 3) * cell, (i // 3) * (cell + 26)
    sheet.paste(im, (x, y + 26)); dr.text((x + 8, y + 6), name, fill=(220, 240, 255))
sheet.save(out)
for name, q in poses[1:3]:
    render(q).save(out.replace(".png", "_" + name.split()[0].replace(",", "") + ".png"))
print("ok", out)
