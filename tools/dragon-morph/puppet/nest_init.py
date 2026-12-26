"""An egg picture with no base (Ember's) gets a nest: the rough guide the engine paints from (12/25).
    nest_init.py <egg.png> <out_dir>   -> with_egg.png + mask.png (1088x1024) and empty.png + mask_empty.png
Canvas = 2x the egg canvas the game uses (544x512): the egg itself (native 299x400) stands at x 122, y 24 unchanged,
its foot sunk in a low ring of dark stones with embers between them; floor line y 480."""
import os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
src, out = sys.argv[1], sys.argv[2]; os.makedirs(out, exist_ok=True)
egg = Image.open(src).convert("RGBA"); W, H, EX, EY, FL = 544, 512, 122, 24, 480
rng = np.random.default_rng(5); k = 2
def stones(d, back):
    n = 13 if back else 15
    for i in range(n):
        u = (i + 0.5) / n * 2 - 1; rx = 205 if back else 218
        x = 272 + rx * np.sin(u * np.pi / 2) + rng.uniform(-6, 6); lift = np.sqrt(max(0, 1 - ((x - 272) / 232) ** 2))
        y = (FL - 58 - 26 * lift) if back else (FL - 48 + 22 * lift); r = rng.uniform(24, 34) * (0.8 if back else 1.05)
        c = int(rng.uniform(26, 50)); pts = [(x + r * 1.15 * np.cos(a) * rng.uniform(.85, 1.1), y + r * 0.78 * np.sin(a) * rng.uniform(.85, 1.1)) for a in np.linspace(0, 2 * np.pi, 9)[:-1]]
        d.polygon([(px * k, py * k) for px, py in pts], fill=(c + 10, c, c)); d.line([(px * k, py * k) for px, py in pts[4:8]], fill=(c + 95, c + 45, c + 20), width=5)
def ring(with_egg):
    im = Image.new("RGB", (W * k, H * k), "white"); d = ImageDraw.Draw(im)
    d.ellipse([(272 - 215) * k, (FL - 96) * k, (272 + 215) * k, (FL - 4) * k], fill=(40, 20, 16)); stones(d, True)
    d.ellipse([(272 - 150) * k, (FL - 88) * k, (272 + 150) * k, (FL - 30) * k], fill=(190, 70, 16))
    if with_egg:
        e = egg.resize((egg.width * k, egg.height * k), Image.LANCZOS); im.paste(e.convert("RGB"), (EX * k, EY * k), e.getchannel("A"))
    d = ImageDraw.Draw(im); g = Image.new("L", im.size, 0); ImageDraw.Draw(g).ellipse([(272 - 190) * k, (FL - 62) * k, (272 + 190) * k, (FL - 2) * k], fill=170)
    im.paste((255, 120, 24), (0, 0), g.filter(ImageFilter.GaussianBlur(14)).crop((0, 0) + im.size).point(lambda v: v if v < 200 else 200)); stones(ImageDraw.Draw(im), False); return im
rng = np.random.default_rng(5); ring(True).save(os.path.join(out, "with_egg.png"))
rng = np.random.default_rng(5); ring(False).save(os.path.join(out, "empty.png"))
m = Image.new("L", (W * k, H * k), 0); d = ImageDraw.Draw(m); d.rectangle([0, (FL - 128) * k, W * k, H * k], fill=255)
e = np.zeros((H, W), bool); a = np.asarray(egg)[..., 3] > 128; e[EY:EY + 400, EX:EX + 299] = a[:H - EY]
keep = Image.fromarray(((e & (np.arange(H)[:, None] < FL - 82)) * 255).astype("uint8")).resize(m.size)
m = Image.composite(Image.new("L", m.size, 0), m, keep); m.filter(ImageFilter.GaussianBlur(4)).save(os.path.join(out, "mask.png"))
Image.new("L", m.size, 255).save(os.path.join(out, "mask_empty.png"))
