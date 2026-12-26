"""Step 2.6: part masks on the picked painting (SAM 2.1, CPU). Wings one by one; horns one by one, then joined.
Writes rig/<part>_mask.png and a check view looks/_parts_<age>.png. 2026-12-25."""
import os, sys
import numpy as np
from scipy import ndimage
from PIL import Image
sys.path.insert(0, r"F:\Software Builds\math-facts\tools\dragon-morph\puppet")
import samcut

W = r"F:\Software Builds\math-facts\tools\dragon-morph\work"
P = lambda s: [tuple(float(v) for v in p.split(",")) for p in s.split()]
age = "a1"
# part: list of (pos, neg) cuts that are OR-ed together
J = {
    "ember": {"wing": [("786,476 682,392", "620,828 268,352")],
              "wing2": [("176,558", "268,352 620,828 300,640")],
              "horns": [("310,124", "268,352"), ("496,155", "268,352")]},
    "stone": {"wing": [("984,206", "612,310 592,580")],
              "wing2": [("220,228 300,300 160,200 405,250", "612,310 592,580 984,206 560,450"), ("465,380", "560,450 612,310")],  # 12/25 soft repaint: one tap took the far wing
              "horns": [("508,124", "612,310"), ("674,114", "612,310"), ("602,156", "612,310")]},
    "shadow": {"wing": [("540,250 640,220 500,350 560,420", "300,380 700,480 800,380")],
               "wing2": [("760,360 820,380 680,470", "540,250 500,350 300,380")],
               "horns": [("250,180 280,130 220,240", "200,380 300,330"), ("420,180 480,140 380,240", "200,380 300,330 540,250")]},
    "glimmer": {"wing": [("796,506", "506,392 506,724")],
                "wing2": [("196,506", "506,392 506,724")],
                "horns": [("330,150 390,215", "506,392 196,506 796,506"), ("595,130 640,215", "506,392 196,506 796,506")]},
    "storm": {"wing": [("826,268 640,300 900,172 640,140 560,480 600,560 540,455 600,415", "288,372 412,682 380,560")],  # 12/25: + the arm and top bones
              "wing2": [("104,248", "288,372 412,682")],
              "horns": [("268,166", "288,372"), ("434,166", "288,372")]},
}
COL = {"wing": (0, 255, 0), "wing2": (0, 160, 255), "horns": (255, 255, 0)}
views = []
for d in (sys.argv[1:] or J):
    rig = os.path.join(W, f"{d}-puppet", "ages", age, "rig")
    pic = os.path.join(rig, "pic_nobg.png")
    rgba = Image.open(pic).convert("RGBA")
    flat = Image.new("RGBA", rgba.size, (255, 255, 255, 255)); flat.alpha_composite(rgba)
    tmp = os.path.join(rig, "_flat.png"); flat.convert("RGB").save(tmp)
    a = np.asarray(rgba)[:, :, 3] > 40
    view = np.asarray(flat.convert("RGB")).astype(float)
    for part, cuts in J[d].items():
        m = np.zeros(a.shape, bool)
        for pos, neg in cuts:
            m |= samcut.cut(tmp, P(pos), P(neg))
        m = ndimage.binary_fill_holes(m) & a  # 12/25: no specks left behind inside a part (Ember's wing root)
        Image.fromarray((m * 255).astype("uint8")).save(os.path.join(rig, f"{part}_mask.png"))
        view[m] = view[m] * 0.45 + np.array(COL[part]) * 0.55
        print(d, part, int(m.sum()), flush=True)
    os.remove(tmp)
    v = Image.fromarray(view.astype("uint8"))
    views.append(v.resize((v.width // 2, v.height // 2)))
s = Image.new("RGB", (sum(v.width for v in views) + 10 * len(views), max(v.height for v in views)), "white"); x = 0
for v in views:
    s.paste(v, (x, 0)); x += v.width + 10
s.save(os.path.join(W, "looks", f"_parts_{age}.png"))
