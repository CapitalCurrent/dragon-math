"""Snow settling in the cave: the Blizzard power's lasting mark (Ryan 12/25, the Frost Wing's five powers).

    snow_cover.py <cave-bg.webp> <frostPuppet.js> <out.webp> [preview.png]

v2 (Iona 12/25: "needs to leave more snow behind"): a real blanket, not a dusting. The floor is covered, with
drifts piled deeper against the walls and the big stones poking through; every boulder top and ledge gets a
thick cap; the lower walls catch snow on their ledges. None on the puddle (it melts in water). The snow keeps
the painting's own moonlight (bright toward the cave mouth, blue in the shadows), so it reads as snow and not
as fog. Written at the painting's own size (1344 x 768), drawn exactly over it ("slice" into 1600 x 900).
"""
import re, sys
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter, uniform_filter

cave_p, js_p, out_p = sys.argv[1:4]
prev_p = sys.argv[4] if len(sys.argv) > 4 else None
im = np.asarray(Image.open(cave_p).convert('RGB'), np.float32) / 255
H, W = im.shape[:2]
K = 1600 / W; OY = (900 - H * K) / 2           # painting px -> cave px: x * K, y * K + OY
L = gaussian_filter(im @ np.array([0.3, 0.55, 0.15], np.float32), 0.8)
cy = (np.arange(H) * K + OY)[:, None] * np.ones((1, W))
cx = (np.arange(W) * K)[None, :] * np.ones((H, 1))

# the puddle (no snow on water), in painting px
js = open(js_p, encoding='utf-8').read()
d = ''.join(re.findall(r"'([^']*)'", re.search(r"const PUDDLE = ((?:'[^']*'\s*\+?\s*)+);", js).group(1)))
pts = [(float(a) / K, (float(b) - OY) / K) for a, b in re.findall(r'[ML]\s*(-?[\d.]+)\s+(-?[\d.]+)', d)]
pm = Image.new('L', (W, H), 0); ImageDraw.Draw(pm).polygon(pts, fill=255)
water = np.clip(gaussian_filter((np.asarray(pm) > 127).astype(np.float32), 2.5) * 1.6, 0, 1)

rng = np.random.default_rng(1225)
def noise(sig):
    n = gaussian_filter(rng.standard_normal((H, W)).astype(np.float32), sig)
    return (n - n.mean()) / (n.std() + 1e-6)
def smooth(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0, 1)
    return t * t * (3 - 2 * t)

# 1. caps: a lit pixel with darker rock / air above it -> a thick cap hanging just below that edge
up = np.roll(L, 3, axis=0); up[:3] = L[:3]
edge = np.clip((L - up - 0.025) / 0.08, 0, 1) * np.clip((L - 0.12) / 0.22, 0, 1)
cap = np.zeros_like(edge)
for k in range(0, 9):
    cap = np.maximum(cap, np.roll(edge, k, axis=0) * (1 - k / 11))
cap = gaussian_filter(cap, 1.0)
cap = smooth(0.18, 0.5, cap)
cap *= np.clip((cy - 300) / 160, 0, 1)                  # the high walls are too steep to hold much

# 2. the floor blanket: the smooth ground gets covered (not the textured wall bases), piled up against both walls,
#    and the stones poke through: their lit tops are capped, their dark sides show
grad = gaussian_filter(np.hypot(*np.gradient(L)), 4)
smoothground = 1 - smooth(0.010, 0.022, grad)
Ls = gaussian_filter(L, 5)
floor = smooth(690, 735, cy) * np.maximum(smoothground * smooth(0.07, 0.14, Ls), smooth(775, 835, cy))   # dark rock faces stay bare
wall = np.maximum(np.clip(1 - cx / 330, 0, 1), np.clip((cx - 1240) / 360, 0, 1)) * smooth(760, 820, cy)
field = 0.70 + 0.16 * noise(26) + 0.07 * noise(7) + 0.25 * wall
loc = uniform_filter(L, 11)
stone = gaussian_filter(smooth(0.035, 0.09, loc - L), 1.2)
field -= 0.6 * stone * (1 - cap)
blanket = floor * smooth(0.45, 0.6, field)
# the other water: the bright blue pools (the moon on water) melt the snow too
blue = smooth(0.12, 0.25, im[..., 2] - im[..., 0]) * smooth(0.28, 0.42, L) * smooth(700, 760, cy)
wet = np.clip(water + gaussian_filter(blue, 2) * 1.5, 0, 1)
a = np.maximum(cap * 0.96, blanket * 0.94) * (1 - wet)
a = gaussian_filter(a, 0.8)

# 3. the colour: the painting's own moonlight, so the snow is bright toward the cave mouth and blue-grey in
#    the dark front; soft lumps (drifts) shade it, a few sparkles catch the moon
lum = np.clip(0.36 + 1.4 * Ls, 0, 1) * (1 + 0.07 * noise(9)) * (1 + np.clip(1.4 * (L - Ls), -0.15, 0.15))   # the ground's bumps show through
tint = np.array([0.90, 0.95, 1.0], np.float32)
rgb = np.clip(lum[..., None] * tint, 0, 1)
spark = (rng.random((H, W)) < 0.002) * (lum > 0.7) * (a > 0.5)
rgb[spark] = 1.0
a = np.clip(a, 0, 0.96)
out = np.dstack([rgb, a])
Image.fromarray((out * 255 + 0.5).astype(np.uint8), 'RGBA').save(out_p, quality=82, alpha_quality=80, method=6)
if prev_p:
    comp = im * (1 - a[..., None]) + rgb * a[..., None]
    Image.fromarray((np.hstack([im, comp]) * 255).astype(np.uint8)).save(prev_p)
print('snow', W, 'x', H, 'mean alpha', round(float(a.mean()), 3), 'floor cover', round(float((a[cy > 760] > 0.5).mean()), 2))
