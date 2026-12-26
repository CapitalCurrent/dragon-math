"""Check every cut-out against its painting (12/25, Ryan: "no bad cuts, make them all smooth and precise").

    audit_cuts.py [dragon:age ...]        (default: every age that has rig/pic_nobg.png)

Per cut it counts, on the painting's own pixels:
  islands  bits of alpha cut off from the dragon (specks)
  holes    see-through spots INSIDE the dragon where the painting is not white (a gap between an arm and the
           belly is white on the painting, so it is not counted)
  missed   painted pixels (not white) next to the dragon that the cut left out
  rim      near-white pixels kept on the outline (a white halo on the dark game background)
  lost/extra_vs_sheet   pixels of the original sheet's dragon that the cut lacks / has too many
  rough    outline pixels a gentle smoothing would move, per 1000 (stair-steps and teeth score high)
  fringe   how much lighter the soft edge is than the colour just inside it (white bleeding into the edge)
and writes looks/_audit_<dragon>.png: each age on the game's dark sky, so a halo or a nick shows.
"""
import glob, json, os, sys
import numpy as np
from PIL import Image
from scipy import ndimage

W = r"F:\Software Builds\math-facts\tools\dragon-morph\work"
DARK = (13, 21, 38)


def load(d, age, name="pic_nobg.png"):
    rig = os.path.join(W, f"{d}-puppet", "ages", age, "rig")
    pic = np.asarray(Image.open(os.path.join(rig, "pic.png")).convert("RGB")).astype(np.float32)
    cut = np.asarray(Image.open(os.path.join(rig, name)).convert("RGBA")).astype(np.float32)
    return pic, cut


def audit(pic, cut, ref=None):
    a = cut[..., 3] / 255.0
    solid = a > 0.5
    lab, n = ndimage.label(solid)
    sizes = ndimage.sum(solid, lab, range(1, n + 1)) if n else np.array([0])
    main = int(np.argmax(sizes)) + 1
    islands = [int(s) for i, s in enumerate(sizes, 1) if i != main]
    ink = pic.min(axis=2) < 225                      # painted, not the white background
    filled = ndimage.binary_fill_holes(solid)
    hole = filled & ~solid
    hl, hn = ndimage.label(hole)
    bad_holes = [int((hl == i).sum()) for i in range(1, hn + 1) if ink[hl == i].mean() > 0.5 and (hl == i).sum() >= 6]
    near = ndimage.binary_dilation(solid, iterations=12) & ~solid
    missed = near & ink & (a < 0.5)
    ml, mn = ndimage.label(missed)
    msz = ndimage.sum(missed, ml, range(1, mn + 1)) if mn else []
    miss = sorted(((int(s), sl) for s, sl in zip(msz, ndimage.find_objects(ml))), key=lambda t: -t[0])
    miss = [(s, (sl[1].start, sl[0].start, sl[1].stop, sl[0].stop)) for s, sl in miss if s >= 25]
    edge = solid & ~ndimage.binary_erosion(solid, iterations=3)
    rim = int((edge & (pic.min(axis=2) > 240)).sum())
    soft = (a > 0.05) & (a < 0.95)
    inner = a > 0.97
    _, idx = ndimage.distance_transform_edt(~inner, return_indices=True)
    lum = cut[..., :3] @ np.array([0.299, 0.587, 0.114], np.float32)
    fr = float((lum[soft] - lum[idx[0][soft], idx[1][soft]]).mean()) if soft.any() else 0.0
    # rough: outline pixels that a gentle smoothing would move, per 1000 outline pixels (stair-steps, teeth)
    smooth = ndimage.gaussian_filter(solid.astype(np.float32), 2.5) > 0.5
    line = int((solid & ~ndimage.binary_erosion(solid)).sum())
    more = {"rough": round(1000 * float((smooth ^ solid).sum()) / line)}
    if ref is not None:                               # against the ORIGINAL sheet's outline
        r = ref > 127
        more["lost_vs_sheet"] = int((ndimage.binary_erosion(r, iterations=4) & ~solid).sum())
        more["extra_vs_sheet"] = int((solid & ~ndimage.binary_dilation(r, iterations=6)).sum())
    return more | {"islands": len(islands), "island_px": sum(islands), "holes": len(bad_holes), "hole_px": sum(bad_holes),
            "missed": len(miss), "missed_px": sum(s for s, _ in miss), "missed_boxes": [b for _, b in miss[:6]],
            "rim_px": rim, "fringe": round(fr, 1), "alpha_max": int(cut[..., 3].max())}


def on_dark(cut, h=420):
    im = Image.fromarray(cut.astype(np.uint8), "RGBA")
    bg = Image.new("RGBA", im.size, DARK + (255,)); bg.alpha_composite(im)
    bg = bg.convert("RGB")
    return bg.resize((round(bg.width * h / bg.height), h), Image.LANCZOS)


if __name__ == "__main__":
    jobs = sys.argv[1:] or sorted(f"{p.split(os.sep)[-5].replace('-puppet', '')}:{p.split(os.sep)[-3]}"
                                  for p in glob.glob(os.path.join(W, "*-puppet", "ages", "a*", "rig", "pic_nobg.png"))
                                  if "frost" not in p)
    name = os.environ.get("CUT", "pic_nobg.png")
    views = {}
    for job in jobs:
        d, age = job.split(":")
        pic, cut = load(d, age, name)
        f = os.path.join(W, f"{d}-puppet", "ages", age, f"{age}_alpha.png")
        ref = np.asarray(Image.open(f).convert("L")) if os.path.exists(f) and "_hard" not in name else None
        r = audit(pic, cut, ref)
        print(d, age, json.dumps(r), flush=True)
        views.setdefault(d, []).append(on_dark(cut))
    for d, vs in views.items():
        s = Image.new("RGB", (sum(v.width for v in vs) + 12 * len(vs), vs[0].height), DARK); x = 0
        for v in vs:
            s.paste(v, (x, 0)); x += v.width + 12
        s.save(os.path.join(W, "looks", f"_audit_{d}.png"))
