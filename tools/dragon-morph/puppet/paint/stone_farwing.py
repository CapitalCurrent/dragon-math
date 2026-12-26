"""Stone's kid and teen get a proper far wing (Iona + Ryan, 12/25: "The middle 2 ages seem to be missing a wing").
The sheet shows only a sliver of it beside the neck. Same way as Storm's: a rough guide behind the neck, where the
grown-up's wing sits, in the grown-up's own wing colours; then SDXL inpaints it. Head, neck and chest stay as painted.
    stone_farwing.py guide            -> ages/<age>/farwing/init.png + mask.png
    stone_farwing.py use a2:seed ...  -> redo/<age>_<seed>.png + the wing's shape in <age>_alpha.png"""
import os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage
W = r"F:\Software Builds\math-facts\tools\dragon-morph\work\stone-puppet\ages"
T = {
    "a2": dict(wing=[(72, 420), (68, 500), (82, 594), (99, 556), (124, 541), (152, 552), (176, 604), (200, 578), (222, 532), (245, 492), (245, 420)],
               sliver=[(176, 438), (236, 440), (242, 492), (228, 530), (216, 548), (196, 480)],
               bones=[[(74, 425), (71, 500), (82, 590)], [(140, 425), (160, 515), (176, 600)]], arm=[(196, 425), (216, 480), (236, 520)]),
    "a3": dict(wing=[(80, 405), (76, 490), (90, 594), (108, 556), (134, 541), (161, 553), (186, 606), (212, 578), (236, 532), (262, 480), (250, 405)],
               sliver=[(188, 420), (244, 414), (260, 466), (250, 512), (232, 548), (210, 500)],
               bones=[[(82, 410), (79, 490), (90, 590)], [(150, 410), (170, 515), (186, 602)]], arm=[(206, 410), (226, 475), (246, 520)]),
}
SEED = {"a2": 502, "a3": 502}


def region(shape, pts):
    m = Image.new("L", (shape[1], shape[0]), 0); ImageDraw.Draw(m).polygon(pts, fill=255); return np.asarray(m) > 0


for job in (["a2", "a3"] if sys.argv[1] == "guide" else sys.argv[2:]):
    age = job.split(":")[0]; t = T[age]; A = os.path.join(W, age); F = os.path.join(A, "farwing"); os.makedirs(F, exist_ok=True)
    old = Image.open(os.path.join(A, "redo", f"{age}_{SEED[age]}.png")).convert("RGB"); o = np.asarray(old)
    sliver = region(o.shape[:2], t["sliver"]) & ~((o[..., 0] > 205) & (o[..., 2] < 170))     # not the cream neck
    ink = ndimage.binary_opening(o.min(axis=2) < 225, iterations=1)
    body = ndimage.binary_opening(ndimage.binary_fill_holes(ink & ~sliver), iterations=2)    # head, neck, chest: untouched
    if sys.argv[1] == "guide":
        g = old.copy(); q = ImageDraw.Draw(g)
        q.polygon(t["sliver"], fill=(255, 255, 255)); q.polygon(t["wing"], fill=(176, 98, 74))
        for b in t["bones"]: q.line(b, fill=(96, 74, 54), width=9, joint="curve")
        q.line(t["arm"], fill=(116, 92, 66), width=20, joint="curve"); q.line(t["wing"][2:8], fill=(120, 66, 50), width=4)
        shade = np.asarray(g.filter(ImageFilter.GaussianBlur(1.5))).astype(float)
        y = np.arange(o.shape[0])[:, None, None]; shade *= np.clip(0.62 + (y - 430) / 260, 0.62, 1.0)  # the chin's shadow
        wing = region(o.shape[:2], t["wing"]) | sliver
        out = np.where((wing & ~body)[..., None] & region(o.shape[:2], t["wing"])[..., None], shade, np.where((sliver & ~body)[..., None], 255, o))
        Image.fromarray(out.astype("uint8")).save(os.path.join(F, "init.png"))
        m = ndimage.binary_dilation(wing, iterations=12) & ~ndimage.binary_erosion(body, iterations=3)
        Image.fromarray((m * 255).astype("uint8")).filter(ImageFilter.GaussianBlur(2)).save(os.path.join(F, "mask.png"))
    else:
        seed = job.split(":")[1]; new = np.asarray(Image.open(os.path.join(F, f"fw_{seed}.png")).convert("RGB")).astype(float)
        near = ndimage.binary_dilation(region(o.shape[:2], t["wing"]) | sliver, iterations=16)
        # the engine's own blend all over the inpaint mask (it reaches 3 px into chin + neck): no white seam
        k = np.asarray(Image.open(os.path.join(F, "mask.png")).convert("L")).astype(float) / 255
        k = np.clip(ndimage.gaussian_filter(ndimage.binary_dilation(k > 0.04, iterations=2).astype(float), 1.0), 0, 1)[..., None]
        out = new * k + o * (1 - k)
        # what paper is left between wing and body (a sliver a few px wide) takes the wing's colour beside it
        pale = (out.min(axis=2) > 196) & (np.ptp(out, axis=2) < 30) & near
        l, n = ndimage.label(pale); sz = ndimage.sum(pale, l, range(1, n + 1))
        crumbs = ndimage.binary_dilation(np.isin(l, [q for q, z in enumerate(sz, 1) if z < 400]), iterations=2) & near
        skin = region(o.shape[:2], t["wing"]) & ~body & ~crumbs & ~ndimage.binary_dilation(pale, iterations=2)
        idx = ndimage.distance_transform_edt(~skin, return_distances=False, return_indices=True)
        fill = ndimage.gaussian_filter(out[idx[0], idx[1]], (1.5, 1.5, 0))
        c = ndimage.gaussian_filter(crumbs.astype(float), 0.8)[..., None]; out = np.round(out * (1 - c) + fill * c).clip(0, 255).astype("uint8")
        Image.fromarray(out).save(os.path.join(A, "redo", f"{age}_{seed}.png"))
        keep = os.path.join(F, "alpha_stencil.png")
        if not os.path.exists(keep): Image.open(os.path.join(A, f"{age}_alpha.png")).save(keep)
        ref = np.asarray(Image.open(keep).convert("L")).copy(); z = near & ~body
        ref[z] = np.where(out.min(axis=2)[z] < 215, 255, 0); Image.fromarray(ref).save(os.path.join(A, f"{age}_alpha.png")); print(age, seed)
