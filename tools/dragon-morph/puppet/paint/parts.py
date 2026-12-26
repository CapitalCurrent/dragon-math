"""Step 2.6: part masks on the picked painting (SAM 2.1, CPU). Wings one by one; horns one by one, then joined.
Writes rig/<part>_mask.png and a check view looks/_parts_<age>.png. 2026-12-25."""
import os, sys
import numpy as np
from scipy import ndimage
from PIL import Image, ImageDraw
sys.path.insert(0, r"F:\Software Builds\math-facts\tools\dragon-morph\puppet")
import samcut

W = r"F:\Software Builds\math-facts\tools\dragon-morph\work"
P = lambda s: [tuple(float(v) for v in p.split(",")) for p in s.split()]
# part: list of (pos, neg) cuts that are OR-ed together
J = {
    "ember": {"wing": [("781,477 678,395", "617,824 271,355")],
              "wing2": [("180,558", "271,355 617,824 302,639")],
              "horns": [("312,131", "271,355"), ("495,161", "271,355")]},
    "stone": {"wing": [("979,209", "612,312 593,578")],
              "wing2": [("226,231 305,302 167,204 408,253", "612,312 593,578 979,209 561,450"), ("468,381", "561,450 612,312")],
              "horns": [("510,129", "612,312"), ("673,119", "612,312"), ("602,160", "612,312")]},
    "shadow": {"wing": [("870,300 1000,290 760,440 835,230 920,420", "640,300 690,560 850,690")],
               "wing2": [("200,250 330,330 450,430 390,200 405,330", "560,330 580,560 500,550")],
               "horns": [("530,160 510,210", "560,330 610,200"), ("715,130 715,210", "640,300 610,200")]},
    "glimmer": {"wing": [("786,510", "503,398 503,723")],
                "wing2": [("199,510", "503,398 503,723")],
                "horns": [("330,162 389,225", "503,398 199,510 786,510"), ("590,142 634,225", "503,398 199,510 786,510")]},
    "storm": {"wing": [("817,278 636,309 890,184 636,153 558,484 597,562 539,460 597,421", "293,379 414,681 383,562")],
              "wing2": [("114,258", "293,379 414,681")],
              "horns": [("274,178", "293,379"), ("435,178", "293,379")]},
}
# the older ages: "dragon:age"
J |= {
    "ember:a2": {"wing": [("750,500 620,400 700,330 800,560 520,600 590,320", "400,900 250,392 420,700")],
                 "wing2": [("110,560 170,560 75,640 210,560", "280,560 100,450 250,700 150,760")],
                 "horns": [("430,200 360,250 500,200", "250,392 380,330"), ("230,200 180,240 290,175", "250,392 200,300")]},
    "ember:a3": {"wing": [("750,480 620,380 700,310 800,540 520,580 590,280", "400,900 250,330 420,650")],
                 "wing2": [("110,510 90,600 170,520 200,520", "280,520 100,400 250,700 130,740")],
                 "horns": [("430,170 350,220 500,160", "250,330 380,270"), ("220,150 180,190 280,125", "250,330 200,240")]},
    "ember:a4": {"wing": [("750,520 620,430 700,360 800,590 520,610 590,340", "400,900 280,371 420,700")],
                 "wing2": [("100,580 60,650 160,560 210,560 88,400", "300,560 150,430 280,700 160,780")],
                 "horns": [("430,230 350,270 500,220", "280,371 390,330"), ("230,220 200,250 290,190", "280,371 220,290")]},
}
# wing arms SAM will not take (dark bone on a dark body), traced on the painting; the outline comes from the cut
ARM = {("ember", "wing"): [(452, 566), (480, 552), (510, 540), (540, 524), (562, 500), (592, 520), (575, 575), (530, 592),
                           (505, 612), (487, 642), (470, 614), (456, 590)],
       ("ember", "wing2"): [(210, 490), (244, 490), (258, 512), (279, 538), (270, 575), (256, 606), (244, 618), (246, 580), (234, 540)]}
COL = {"wing": (0, 255, 0), "wing2": (0, 160, 255), "horns": (255, 255, 0)}
views = []
for d in (sys.argv[1:] or [k for k in J if ":" not in k]):
    name, age = (d.split(":") + ["a1"])[:2]
    rig = os.path.join(W, f"{name}-puppet", "ages", age, "rig")
    pic = os.path.join(rig, "pic_nobg.png")
    rgba = Image.open(pic).convert("RGBA")
    flat = Image.new("RGBA", rgba.size, (255, 255, 255, 255)); flat.alpha_composite(rgba)
    tmp = os.path.join(rig, "_flat.png"); flat.convert("RGB").save(tmp)
    a = np.asarray(rgba)[:, :, 3] > 40
    view = np.asarray(flat.convert("RGB")).astype(float)
    done = {}
    for part, cuts in J[d].items():
        m = np.zeros(a.shape, bool)
        for pos, neg in cuts:
            m |= samcut.cut(tmp, P(pos), P(neg))
        if (d, part) in ARM:
            im = Image.new("L", rgba.size, 0); ImageDraw.Draw(im).polygon(ARM[(d, part)], fill=255)
            m |= (np.asarray(im) > 0) & a
        # 12/25: one smooth outline, no specks inside, no crumbs outside, and the part owns its own soft rim
        m = ndimage.gaussian_filter(ndimage.binary_fill_holes(m).astype(np.float32), 2.2) > 0.5
        l, n = ndimage.label(m); sz = ndimage.sum(m, l, range(1, n + 1)); m = np.isin(l, [k for k, z in enumerate(sz, 1) if z > 0.04 * max(sz)])
        rim = ndimage.binary_dilation(m, iterations=5) & (np.asarray(rgba)[:, :, 3] > 0) & ~ndimage.binary_erosion(a, iterations=4)
        m = (m | rim) & (np.asarray(rgba)[:, :, 3] > 0)
        done[part] = m
    # a loose bit the parts left behind (a thumb claw at the wing's top) belongs to the part it touches
    rest = a & ~np.any(list(done.values()), axis=0)
    l, n = ndimage.label(ndimage.binary_opening(rest, iterations=2)); sz = ndimage.sum(rest, l, range(1, n + 1))
    body = l == 1 + int(np.argmax(sz))
    loose, n = ndimage.label(rest & ~ndimage.binary_dilation(body, iterations=4, mask=rest))
    for k in range(1, n + 1):
        near = ndimage.binary_dilation(loose == k, iterations=3)
        hit = {p: int((near & q).sum()) for p, q in done.items()}; best = max(hit, key=hit.get)
        if hit[best]:
            done[best] = done[best] | (loose == k)
    for part, m in done.items():
        Image.fromarray((m * 255).astype("uint8")).save(os.path.join(rig, f"{part}_mask.png"))
        view[m] = view[m] * 0.45 + np.array(COL[part]) * 0.55
        print(d, part, int(m.sum()), flush=True)
    os.remove(tmp)
    v = Image.fromarray(view.astype("uint8"))
    views.append(v.resize((v.width // 2, v.height // 2)))
s = Image.new("RGB", (sum(v.width for v in views) + 10 * len(views), max(v.height for v in views)), "white"); x = 0
for v in views:
    s.paste(v, (x, 0)); x += v.width + 10
s.save(os.path.join(W, "looks", f"_parts_{(sys.argv[1:] or ['a1'])[0].replace(':', '_')}.png"))
