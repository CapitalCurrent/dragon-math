"""Cut each age from the ORIGINAL sheet by its own ink, so nothing is lost (12/25, Ryan: "look at the original
renders and make sure all cuts look correct").

    sheet_own.py [dragon ...]

A SAM tap cut drops thin or odd-coloured bits: back spikes, tail tips, toes, even Ember's whole second wing. Here
every painted (not white) pixel of the sheet is kept. The SAM cuts only say WHO owns it: each one grows through
the ink, all four at the same speed, until they meet. Ink that touches no dragon (Ember's smoke puffs, sparkles)
stays out. Writes sheet_cut.png (alpha = the new mask; the SAM one is kept as sheet_cut_sam.png), sheet_mask.png
and a check view looks/_own_<dragon>.png (one colour per age, red = ink nobody owns).
"""
import os, shutil, sys
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

W = r"F:\Software Builds\math-facts\tools\dragon-morph\work"
SHEET = {"ember": "x_706", "stone": "x_708", "shadow": "y_801", "glimmer": "w_703", "storm": "w_702"}
AGES = ("a1", "a2", "a3", "a4")
MIRRORED = {("storm", "a1")}          # its cut is flipped (it faced the other way)
# (dragon, x0, y0, x1, y1): ink here goes to this age, whatever is nearest (a far wing behind a neighbour's wing)
GIVE = [("storm", "a4", 985, 60, 1034, 200)]
# where the Storm teen's wing crosses in front of the grown-up's far wing: the wing's top edge, traced on the sheet
CROSS = [(985, 232), (1000, 238), (1012, 245), (1022, 250), (1030, 255), (1040, 266), (1048, 274), (1060, 288),
         (1070, 300), (1080, 314), (1087, 324)]
ZONE = {("storm", "a4"): CROSS[2:] + [(1100, 324), (1100, 236), (1012, 236)],
        ("storm", "a3"): CROSS + [(1083, 336), (985, 336)]}
# parts a neighbour hides: a rough colour guide in the traced shape, for the engine to paint (never a paste)
GUIDE = {("storm", "a3"): [([(1068, 468), (1043, 502), (1062, 503), (1072, 503), (1079, 507)], (255, 249, 176), (255, 226, 60))],
         ("storm", "a4"): [(CROSS[2:] + [(1072, 334), (1052, 322), (1036, 352), (1022, 312)], (116, 122, 148), (52, 74, 100))]}
# Storm's glowing arrow tail tips (box, how blue a pixel may be and still be arrow): the soft halo is light, not
# dragon, so it goes; the white-hot middle is dragon, so it is kept and tinted pale yellow (or it reads as a hole)
ARROW = {("storm", "a1"): (52, 440, 116, 512, 170), ("storm", "a2"): (646, 468, 710, 542, 170),
         ("storm", "a4"): (1436, 372, 1534, 480, 170)}
CORE = (255, 249, 176)
# white paper seen through a gap that the ink test took for paint (a point inside the gap), checked by eye
PAPER = {("shadow", "a4"): [(1057, 223)], ("ember", "a1"): [(136, 464)]}
# a neighbour's glow stuck to this age: nothing light in this box is its own
NOTMINE = {("storm", "a4"): (1034, 466, 1082, 512)}
INK = 238                             # min(r,g,b) under this is paint; the sheets' white is 252+
COL = [(255, 160, 0), (0, 200, 90), (0, 140, 255), (190, 80, 255)]



def poly(shape, pts, k=4):
    im = Image.new("L", (shape[1] * k, shape[0] * k), 0)
    ImageDraw.Draw(im).polygon([(x * k, y * k) for x, y in pts], fill=255)
    return np.asarray(im.resize((shape[1], shape[0]), Image.BOX)) > 127


if __name__ == "__main__":
    for d in sys.argv[1:] or SHEET:
        rgb = np.asarray(Image.open(os.path.join(W, "looks", d, SHEET[d] + ".png")).convert("RGB"))
        rgb = rgb.copy()
        ink = ndimage.binary_opening(rgb.min(axis=2) < INK, iterations=1) | (rgb.min(axis=2) < 200)
        for (dd, age), (x0, y0, x1, y1, blue) in ARROW.items():
            if dd != d:
                continue
            c = rgb[y0:y1, x0:x1].astype(int)
            glow = (c[..., 0] > 190) & (c[..., 1] > 170) & (c[..., 0] - c[..., 2] > 8) | (c.min(axis=2) > 225)
            strong = glow & (c[..., 2] < blue)
            solid = ndimage.binary_closing(np.pad(strong | ~glow, 12), iterations=5)[12:-12, 12:-12]
            solid = ndimage.binary_fill_holes(solid)
            l, n = ndimage.label(solid)
            solid = l == 1 + int(np.argmax(ndimage.sum(solid, l, range(1, n + 1))))
            core = solid & glow & ~strong
            c[core] = CORE; c[~solid & glow] = 255
            rgb[y0:y1, x0:x1] = c.astype("uint8")
            ink[y0:y1, x0:x1] = solid | (~glow & ink[y0:y1, x0:x1])
        lab = np.zeros(ink.shape, np.uint8)
        for i, age in enumerate(AGES, 1):
            A = os.path.join(W, f"{d}-puppet", "ages", age)
            sam = os.path.join(A, "sheet_cut_sam.png")
            if not os.path.exists(sam):
                shutil.copyfile(os.path.join(A, "sheet_cut.png"), sam)
            m = np.asarray(Image.open(sam))[..., 3] > 127
            if (d, age) in MIRRORED:
                m = m[:, ::-1]
            lab[m & ink & (lab == 0)] = i
        for dd, age, x0, y0, x1, y1 in GIVE:
            if dd == d:
                box = np.zeros(ink.shape, bool); box[y0:y1, x0:x1] = True
                lab[box & ink & (lab == 0)] = AGES.index(age) + 1
        for (dd, age), pts in ZONE.items():
            if dd == d:
                z = poly(ink.shape, pts); i = AGES.index(age) + 1
                lab[z & ink & ((lab == 0) | ((lab == 3) if i == 4 else False))] = i
        for _ in range(260):          # grow through the ink, one pixel a turn, everyone at once
            g = ndimage.grey_dilation(lab, footprint=ndimage.generate_binary_structure(2, 1))
            new = ink & (lab == 0) & (g > 0)
            if not new.any():
                break
            lab[new] = g[new]
        view = rgb.astype(float)
        for i, age in enumerate(AGES, 1):
            A = os.path.join(W, f"{d}-puppet", "ages", age)
            m = lab == i
            l, n = ndimage.label(m, structure=np.ones((3, 3)))   # drop stray specks, keep real loose bits
            if n > 1:
                sz = ndimage.sum(m, l, range(1, n + 1)); m &= np.isin(l, [k for k, z in enumerate(sz, 1) if z >= 40])
            hole = ndimage.binary_fill_holes(m) & ~m             # pale paint inside the dragon (eye glints, claws)
            hl, hn = ndimage.label(hole)
            for k in range(1, hn + 1):
                if (hl == k).sum() < 60:
                    m |= hl == k
            pale = (rgb.min(axis=2) > 200) & (rgb.max(axis=2).astype(int) - rgb.min(axis=2) < 36)
            pl, _ = ndimage.label(pale)
            for px, py in PAPER.get((d, age), []):
                k = pl[py - 6:py + 7, px - 6:px + 7]; k = np.bincount(k[k > 0]).argmax()
                m &= ~(ndimage.binary_dilation(pl == k, iterations=2) & (rgb.min(axis=2) > 170))
            if (d, age) in NOTMINE:
                x0, y0, x1, y1 = NOTMINE[(d, age)]
                m[y0:y1, x0:x1] &= rgb[y0:y1, x0:x1, 2] < 150
                m[y0:y1, x0:x1] &= ~((rgb[y0:y1, x0:x1, 0] > 190) & (rgb[y0:y1, x0:x1, 1] > 170))
            own = rgb.copy()
            for pts, fill, line in GUIDE.get((d, age), []):
                g = poly(ink.shape, pts) & ~m
                if age == "a3":                                   # the arrow: only the tail's own paint stays over it
                    g = poly(ink.shape, pts) & ~(m & (rgb[..., 0] < 190))
                rim = g & ~ndimage.binary_erosion(poly(ink.shape, pts) | m, iterations=2)
                if age == "a3":                                   # the halo round the arrow is light, not dragon
                    b = np.zeros(ink.shape, bool); b[466:512, 1034:1080] = True
                    m &= ~(b & (rgb[..., 0] > 190)); own[b & ~m] = 255
                own[g] = fill; own[rim] = line; m = m | g
            sam = np.asarray(Image.open(os.path.join(A, "sheet_cut_sam.png")))[..., 3] > 127
            if (d, age) in MIRRORED:
                sam = sam[:, ::-1]
            out = np.dstack([own, (m * 255).astype("uint8")])
            if (d, age) in MIRRORED:
                out = out[:, ::-1]
            Image.fromarray(out.copy(), "RGBA").save(os.path.join(A, "sheet_cut.png"))
            Image.fromarray(out[..., 3].copy()).save(os.path.join(A, "sheet_mask.png"))
            view[m] = view[m] * 0.5 + np.array(COL[i - 1]) * 0.5
            print(f"{d} {age}: {int(sam.sum())} -> {int(m.sum())} px (+{int((m & ~sam).sum())} found, -{int((sam & ~m).sum())} white dropped)", flush=True)
        view[ink & (lab == 0)] = (255, 0, 0)
        Image.fromarray(view.astype("uint8")).save(os.path.join(W, "looks", f"_own_{d}.png"))
