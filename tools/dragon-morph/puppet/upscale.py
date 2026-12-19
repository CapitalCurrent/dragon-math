"""4x-UltraSharp upscale of a cut-out, placed on a white canvas sized for SDXL (2026-12-19).

    upscale.py <rgba_cut.png> <out_dir> <name> [canvas WxH=960x1088] [fill=0.88]
    -> <name>_up4.png (raw 4x), <name>_white.png (on white, fitted to the canvas), <name>_place.json
"""
import importlib.util, json, os, sys
from PIL import Image

cg_spec = importlib.util.spec_from_file_location("ccgen", r"F:\Software Builds\ComfyUI_Windows_portable\cc-gen.py")
cg = importlib.util.module_from_spec(cg_spec); cg_spec.loader.exec_module(cg)

src, out, name = sys.argv[1], sys.argv[2], sys.argv[3]
CW, CH = (int(v) for v in (sys.argv[4] if len(sys.argv) > 4 else "960x1088").split("x"))
FILL = float(sys.argv[5]) if len(sys.argv) > 5 else 0.88
os.makedirs(out, exist_ok=True)

im = Image.open(src).convert("RGBA")
im = im.crop(im.getbbox())
white = Image.new("RGBA", im.size, (255, 255, 255, 255)); white.alpha_composite(im)
tmp = os.path.join(out, f"{name}_crop_white.png"); white.convert("RGB").save(tmp)
alpha = im.split()[3]
wf = {
    "1": {"class_type": "LoadImage", "inputs": {"image": cg.stage_image(tmp)}},
    "2": {"class_type": "UpscaleModelLoader", "inputs": {"model_name": cg.UPSCALER}},
    "3": {"class_type": "ImageUpscaleWithModel", "inputs": {"upscale_model": ["2", 0], "image": ["1", 0]}},
    "4": {"class_type": "SaveImage", "inputs": {"filename_prefix": f"cc_up4_{name}", "images": ["3", 0]}},
}
up = Image.open(cg.generate(wf, "4x upscale")[0]).convert("RGB")
up.save(os.path.join(out, f"{name}_up4.png"))
a4 = alpha.resize(up.size, Image.LANCZOS)
# fit into the canvas: FILL of its height (or width), bottom-centred with a small floor margin
s = min(CH * FILL / up.height, CW * 0.94 / up.width)
w, h = round(up.width * s), round(up.height * s)
upr, ar = up.resize((w, h), Image.LANCZOS), a4.resize((w, h), Image.LANCZOS)
x, y = (CW - w) // 2, CH - h - round(CH * 0.04)
canvas = Image.new("RGB", (CW, CH), (255, 255, 255))
canvas.paste(upr, (x, y), ar)
canvas.save(os.path.join(out, f"{name}_white.png"))
json.dump({"canvas": [CW, CH], "box": [x, y, w, h], "scale_from_cut": s * up.width / im.width},
          open(os.path.join(out, f"{name}_place.json"), "w"))
print(f"{name}: cut {im.size} -> 4x {up.size} -> placed {w}x{h} at {x},{y} on {CW}x{CH}")
