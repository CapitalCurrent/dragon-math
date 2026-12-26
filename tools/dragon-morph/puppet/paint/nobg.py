"""Step 2.5: the picked painting -> rig/pic.png + rig/pic_nobg.png (BiRefNet on the CPU, one at a time, then cleaned).
    nobg.py dragon:age:seed [dragon:age:seed ...]        KEEP_RAW=1 re-cleans from the saved raw cut (no BiRefNet)

The raw BiRefNet cut stays as rig/pic_nobg_raw.png. Cleaning (12/25, Ryan: "make them all smooth and precise"):
  - the stencil's outline (aN_alpha.png, from the original sheet) is the referee: well inside it is always solid
    (a pale claw or Storm's white-hot arrow is not a hole), well outside it is always empty
  - the outline is smoothed into one even curve, and stray specks and pinholes go
  - white that bled into the rim is swapped for the dragon's own colour, so there is no pale line on the dark sky
"""
import importlib.util, os, shutil, sys, time
import numpy as np
from PIL import Image
from scipy import ndimage

W = r"F:\Software Builds\math-facts\tools\dragon-morph\work"


# paper that even BiRefNet kept, found by eye on the finished cuts (canvas x, y, radius)
PAPER = {("stone", "a1", 502): [(492, 568, 26)], ("stone", "a3", 502): [(230, 439, 26)], ("glimmer", "a4", 502): [(370, 145, 6)]}


def clean(rgb, a, ref, paper_at=()):
    """rgb HxWx3 float, a and ref HxW 0..1 -> RGBA uint8"""
    r = ref > 0.5
    a = np.clip(a / 0.98, 0, 1)
    paper = (rgb.min(2) > 226) & (np.ptp(rgb, axis=2) < 22) & (a < 0.6)   # white AND BiRefNet sees a gap: real paper
    yy, xx = np.ogrid[:a.shape[0], :a.shape[1]]
    for px, py, pr in paper_at:
        paper |= ((xx - px) ** 2 + (yy - py) ** 2 < pr ** 2) & (rgb.min(2) > 205) & (np.ptp(rgb, axis=2) < 34)
        a[ndimage.binary_dilation(paper, iterations=1) & ((xx - px) ** 2 + (yy - py) ** 2 < (pr + 2) ** 2)] = 0
    a[ndimage.binary_erosion(r, iterations=6) & ~ndimage.binary_dilation(paper, iterations=2)] = 1
    a[~ndimage.binary_dilation(r, iterations=9)] = 0
    a = np.clip((ndimage.gaussian_filter(a, 1.6) - 0.5) * 2.4 + 0.5, 0, 1)
    solid = a > 0.5
    lab, n = ndimage.label(solid)
    if n > 1:
        sz = ndimage.sum(solid, lab, range(1, n + 1))
        a[ndimage.binary_dilation(np.isin(lab, [i for i, z in enumerate(sz, 1) if z < 200]), iterations=4)
          & ~ndimage.binary_dilation(lab == 1 + int(np.argmax(sz)), iterations=2)] = 0
        solid = a > 0.5
    hole = ndimage.binary_fill_holes(solid) & ~solid
    lab, n = ndimage.label(hole)
    for i, sl in enumerate(ndimage.find_objects(lab), 1):
        if (lab[sl] == i).sum() < 60 and not paper[sl][lab[sl] == i].any():
            a[sl][lab[sl] == i] = 1
    solid = a > 0.5
    deep = ndimage.binary_erosion(solid, iterations=5)
    thin = ndimage.binary_erosion(solid, iterations=2) & ~ndimage.binary_dilation(deep, iterations=7)
    inner = deep | thin
    dist, idx = ndimage.distance_transform_edt(~inner, return_indices=True)
    near = ndimage.gaussian_filter(rgb, (1.2, 1.2, 0))[idx[0], idx[1]]
    paler = np.clip((rgb.mean(2) - near.mean(2) - 6) / 18, 0, 1)      # 0 = its own colour, 1 = washed out by white
    paler[inner] = 0
    paler = np.maximum(paler, np.clip(1 - a * 1.4, 0, 1))              # outermost pixels always take the dragon's colour
    out = rgb * (1 - paler[..., None]) + near * paler[..., None]
    return np.dstack([np.round(out), np.round(a * 255)]).clip(0, 255).astype("uint8")


if __name__ == "__main__":
    cg = None
    for job in sys.argv[1:]:
        d, age, seed = job.split(":")
        A = os.path.join(W, f"{d}-puppet", "ages", age)
        rig = os.path.join(A, "rig"); os.makedirs(rig, exist_ok=True)
        pic, raw = os.path.join(rig, "pic.png"), os.path.join(rig, "pic_nobg_raw.png")
        t = time.time()
        if not (os.environ.get("KEEP_RAW") and os.path.exists(raw)):
            if cg is None:
                spec = importlib.util.spec_from_file_location("ccgen", r"F:\Software Builds\ComfyUI_Windows_portable\cc-gen.py")
                cg = importlib.util.module_from_spec(spec); spec.loader.exec_module(cg)
            shutil.copyfile(os.path.join(A, "redo", f"{age}_{seed}.png"), pic)
            open(os.path.join(rig, "PICKED.txt"), "w").write(f"{age}_{seed}.png (picked 2026-12-25)\n")
            os.replace(cg.remove_bg(pic, "birefnet-general"), raw)
        rgb = np.asarray(Image.open(pic).convert("RGB")).astype(np.float32)
        a = np.asarray(Image.open(raw).convert("RGBA"))[..., 3].astype(np.float32) / 255
        ref = np.asarray(Image.open(os.path.join(A, f"{age}_alpha.png")).convert("L")).astype(np.float32) / 255
        Image.fromarray(clean(rgb, a, ref, PAPER.get((d, age, int(seed)), ())), "RGBA").save(os.path.join(rig, "pic_nobg.png"))
        print(f"{d} {age}: {time.time() - t:.0f}s", flush=True)
