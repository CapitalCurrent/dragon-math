"""4x-UltraSharp upscale of a cut-out, placed on a white canvas sized for SDXL (2026-12-19).

    upscale.py <rgba_cut.png> <out_dir> <name> [canvas WxH=960x1088] [fill=0.88]
    -> <name>_up4.png (raw 4x), <name>_white.png (on white, fitted to the canvas), <name>_alpha.png (its outline),
       <name>_place.json ("sheet_box" = where the crop sat on the sheet)

12/25 (Ryan: "make them all smooth and precise"): the colour and the outline are scaled up APART. The upscaler
draws little teeth on any hard edge, and the repaint traces them. So it gets the dragon with its own colours bled
outward (no edge to draw on), and the outline is the sheet's soft edge, enlarged as one smooth curve.
"""
import importlib.util, json, os, sys
import numpy as np
from PIL import Image
from scipy import ndimage

cg_spec = importlib.util.spec_from_file_location("ccgen", r"F:\Software Builds\ComfyUI_Windows_portable\cc-gen.py")
cg = importlib.util.module_from_spec(cg_spec); cg_spec.loader.exec_module(cg)

src, out, name = sys.argv[1], sys.argv[2], sys.argv[3]
CW, CH = (int(v) for v in (sys.argv[4] if len(sys.argv) > 4 else "960x1088").split("x"))
FILL = float(sys.argv[5]) if len(sys.argv) > 5 else 0.88
PAD = 6            # sheet px of white kept round the dragon
SMOOTH = 2.6       # outline smoothing, in 4x px (0.65 sheet px: removes stair-steps, keeps claw tips)
os.makedirs(out, exist_ok=True)

arr = np.asarray(Image.open(src).convert("RGBA"))
arr = np.pad(arr, ((PAD, PAD), (PAD, PAD), (0, 0)), constant_values=255)
m = arr[..., 3] > 127
m[:PAD] = m[-PAD:] = False; m[:, :PAD] = m[:, -PAD:] = False
ys, xs = np.nonzero(m)
x0, y0, x1, y1 = xs.min() - PAD, ys.min() - PAD, xs.max() + 1 + PAD, ys.max() + 1 + PAD
rgb, m = arr[y0:y1, x0:x1, :3].astype(np.float32), m[y0:y1, x0:x1]
box = (int(x0 - PAD), int(y0 - PAD), int(x1 - PAD), int(y1 - PAD))      # back in sheet px
# the soft edge: how much of the dragon's own colour (2 px further in) each rim pixel still holds
deep = ndimage.binary_erosion(m, iterations=3)
thin = ndimage.binary_erosion(m, iterations=1) & ~ndimage.binary_dilation(deep, iterations=4)     # claws, tips, curls
inner = deep | thin
_, idx = ndimage.distance_transform_edt(~inner, return_indices=True)
near = rgb[idx[0], idx[1]]
d = 255 - near
a = np.clip(((255 - rgb) * d).sum(2) / np.maximum((d * d).sum(2), 1), 0, 1)
a[ndimage.binary_erosion(m, iterations=1)] = 1
a[(d * d).sum(2) < 3 * 40 ** 2] = m[(d * d).sum(2) < 3 * 40 ** 2]       # pale parts: the mask itself
a[~ndimage.binary_dilation(m, iterations=1)] = 0
a[~m & (rgb.min(2) < 200)] = 0                                          # a neighbour touching the dragon
a = np.where(m, np.maximum(a, 0.5), np.minimum(a, 0.5))
pale = rgb.mean(2) > near.mean(2) + 14                                  # white mixed into the 3 rim pixels
bleed = np.where((inner | (ndimage.binary_erosion(m, iterations=1) & ~pale))[..., None], rgb, near)
tmp = os.path.join(out, f"{name}_bleed.png"); Image.fromarray(bleed.astype("uint8")).save(tmp)
flat = rgb * a[..., None] + 255 * (1 - a[..., None])
Image.fromarray(np.round(np.where(m[..., None], rgb, flat)).astype("uint8")).save(os.path.join(out, f"{name}_crop_white.png"))
wf = {
    "1": {"class_type": "LoadImage", "inputs": {"image": cg.stage_image(tmp)}},
    "2": {"class_type": "UpscaleModelLoader", "inputs": {"model_name": cg.UPSCALER}},
    "3": {"class_type": "ImageUpscaleWithModel", "inputs": {"upscale_model": ["2", 0], "image": ["1", 0]}},
    "4": {"class_type": "SaveImage", "inputs": {"filename_prefix": f"cc_up4_{name}", "images": ["3", 0]}},
}
up = np.asarray(Image.open(cg.generate(wf, "4x upscale")[0]).convert("RGB")).astype(np.float32)
H, W4 = up.shape[:2]
a4 = np.asarray(Image.fromarray(a.astype(np.float32), "F").resize((W4, H), Image.BICUBIC))
a4 = ndimage.gaussian_filter(a4, SMOOTH)
a4 = np.clip((a4 - 0.5) * 3.0 + 0.5, 0, 1)                              # back to a crisp, even edge
white = up * a4[..., None] + 255 * (1 - a4[..., None])
up4 = Image.fromarray(np.round(white).astype("uint8")); up4.save(os.path.join(out, f"{name}_up4.png"))
# fit into the canvas: FILL of its height (or width), bottom-centred with a small floor margin
s = min(CH * FILL / H, CW * 0.94 / W4)
w, h = round(W4 * s), round(H * s)
x, y = (CW - w) // 2, CH - h - round(CH * 0.04)
canvas = Image.new("RGB", (CW, CH), (255, 255, 255)); canvas.paste(up4.resize((w, h), Image.LANCZOS), (x, y))
canvas.save(os.path.join(out, f"{name}_white.png"))
line = Image.new("L", (CW, CH), 0); line.paste(Image.fromarray(np.round(a4 * 255).astype("uint8")).resize((w, h), Image.LANCZOS), (x, y))
line.save(os.path.join(out, f"{name}_alpha.png"))
json.dump({"canvas": [CW, CH], "box": [x, y, w, h], "scale_from_cut": w / (box[2] - box[0]), "sheet_box": list(box)},
          open(os.path.join(out, f"{name}_place.json"), "w"))
print(f"{name}: cut {m.shape[1]}x{m.shape[0]} -> 4x {W4}x{H} -> placed {w}x{h} at {x},{y} on {CW}x{CH}")
