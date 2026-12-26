"""The two teens' outer wing tips (12/25): on the sheet the grown-up covers them, so they ended blunt. This writes a
rough guide of the tip in the wing's own colours + a mask; cc-gen inpaints it (commands in README).
    wing_tips.py guide          -> ages/a3/tip/init.png + mask.png
    wing_tips.py use d:seed ... -> redo/a3_<seed>.png + the tip's shape in a3_alpha.png"""
import os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
W = r"F:\Software Builds\math-facts\tools\dragon-morph\work"
T = {  # wing skin outline to the tip, top bone line, colours, mask
    "glimmer": dict(skin=[(905, 398), (925, 396), (950, 411), (972, 438), (989, 468), (998, 500), (984, 482), (965, 467), (940, 459), (915, 461)],
                    bone=[(908, 393), (927, 399), (950, 413), (971, 440), (987, 469), (997, 497)], fill=(222, 170, 72), line=(196, 128, 44), w=9,
                    mask=[(915, 384), (960, 400), (1012, 470), (1012, 516), (980, 512), (940, 490), (925, 462), (925, 420)]),
    "storm": dict(skin=[(925, 455), (962, 474), (981, 505), (994, 534), (1001, 564), (985, 545), (962, 532), (930, 526)],
                  bone=[(944, 455), (963, 477), (981, 506), (993, 535), (1000, 561)], fill=(104, 104, 120), line=(44, 74, 104), w=11,
                  mask=[(955, 462), (985, 486), (1014, 550), (1012, 580), (975, 560), (940, 545), (938, 505)]),
}
if sys.argv[1] == "guide":
    for d, t in T.items():
        A = os.path.join(W, f"{d}-puppet", "ages", "a3"); os.makedirs(os.path.join(A, "tip"), exist_ok=True)
        im = Image.open(os.path.join(A, "redo", "a3_502.png")).convert("RGB")
        m = Image.new("L", im.size, 0); ImageDraw.Draw(m).polygon(t["mask"], fill=255)
        g = im.copy(); q = ImageDraw.Draw(g); q.polygon(t["mask"], fill=(255, 255, 255)); q.polygon(t["skin"], fill=t["fill"]); q.line(t["bone"], fill=t["line"], width=t["w"], joint="curve")
        m = m.filter(ImageFilter.GaussianBlur(4)); m.save(os.path.join(A, "tip", "mask.png"))
        Image.composite(g.filter(ImageFilter.GaussianBlur(1.2)), im, m).save(os.path.join(A, "tip", "init.png"))
else:
    for job in sys.argv[2:]:
        d, seed = job.split(":"); t = T[d]; A = os.path.join(W, f"{d}-puppet", "ages", "a3")
        old = Image.open(os.path.join(A, "redo", "a3_502.png")).convert("RGB"); new = Image.open(os.path.join(A, "tip", f"tip_{seed}.png")).convert("RGB")
        m = Image.open(os.path.join(A, "tip", "mask.png")); out = Image.composite(new, old, m); out.save(os.path.join(A, "redo", f"a3_{seed}.png"))
        keep = os.path.join(A, "tip", "a3_alpha_stencil.png")
        if not os.path.exists(keep):
            Image.open(os.path.join(A, "a3_alpha.png")).save(keep)
        ref = np.asarray(Image.open(keep).convert("L")).copy(); z = np.asarray(m) > 100
        ref[z] = np.where(np.asarray(out).min(axis=2)[z] < 215, 255, 0); Image.fromarray(ref).save(os.path.join(A, "a3_alpha.png")); print(d, seed)
