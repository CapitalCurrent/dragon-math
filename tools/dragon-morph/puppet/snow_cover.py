"""Snow settling in the cave: the Blizzard power's lasting mark (Ryan 12/25, the Frost Wing's five powers).

    snow_cover.py <cave-bg.webp> <frostPuppet.js> <out.webp> [preview.png]

After her blizzard, snow lies where snow would settle in this painting: on the tops of the boulders and the ledges
(a lit edge with darker rock or air above it), and as a patchy dusting over the floor. None on the puddle (it melts
in water) and none on sheer walls. Written at the painting's own size (1344 x 768), drawn exactly over it
("slice" into 1600 x 900), white-blue with a soft alpha, faded in by the engine.
"""
import re, sys
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter, maximum_filter, binary_dilation

cave_p, js_p, out_p = sys.argv[1:4]
prev_p = sys.argv[4] if len(sys.argv) > 4 else None
im = np.asarray(Image.open(cave_p).convert('RGB'), np.float32) / 255
H, W = im.shape[:2]
K = 1600 / W; OY = (900 - H * K) / 2           # painting px -> cave px: x * K, y * K + OY
L = gaussian_filter(im @ np.array([0.3, 0.55, 0.15], np.float32), 0.8)
cy = (np.arange(H) * K + OY)[:, None] * np.ones((1, W))

# the puddle (no snow on water), in painting px, a little bigger than the outline
js = open(js_p, encoding='utf-8').read()
d = ''.join(re.findall(r"'([^']*)'", re.search(r"const PUDDLE = ((?:'[^']*'\s*\+?\s*)+);", js).group(1)))
pts = [(float(a) / K, (float(b) - OY) / K) for a, b in re.findall(r'[ML]\s*(-?[\d.]+)\s+(-?[\d.]+)', d)]
pm = Image.new('L', (W, H), 0); ImageDraw.Draw(pm).polygon(pts, fill=255)
water = gaussian_filter((np.asarray(pm) > 127).astype(np.float32), 3)

rng = np.random.default_rng(1225)
def noise(sig):
    n = gaussian_filter(rng.standard_normal((H, W)).astype(np.float32), sig)
    return (n - n.mean()) / (n.std() + 1e-6)

# 1. tops: a lit pixel with darker rock / air a few px above it -> a cap of snow just below that edge
up = np.roll(L, 3, axis=0); up[:3] = L[:3]
edge = np.clip((L - up - 0.035) / 0.10, 0, 1) * np.clip((L - 0.16) / 0.25, 0, 1)
cap = np.zeros_like(edge)
for k in range(0, 5):                                  # the cap hangs a few px down from the edge
    cap = np.maximum(cap, np.roll(edge, k, axis=0) * (1 - k / 6))
cap = gaussian_filter(cap, 0.9)
cap *= np.clip((cy - 380) / 120, 0, 1)                  # the high walls are too steep to hold much
# 2. the floor: a patchy dusting, thicker where the rock is lit (the tops of the stones) and toward the front
floor = np.clip((cy - 712) / 40, 0, 1)
patch = np.clip(0.5 + 0.28 * noise(14) + 0.12 * noise(4), 0, 1) ** 1.4      # soft drifts, not grain
dust = floor * patch * (0.2 + 0.8 * np.clip((L - 0.1) / 0.3, 0, 1)) ** 1.3   # dark ground: less (it reads as fog)
a = np.clip(np.maximum(cap * 0.95, dust * 0.9), 0, 1) * (1 - water)
a = gaussian_filter(a, 0.7)
a = np.clip(a * (0.93 + 0.07 * noise(0.8)), 0, 0.9)
rgb = np.ones((H, W, 3), np.float32) * np.array([0.93, 0.97, 1.0], np.float32)
rgb *= (0.86 + 0.14 * np.clip(L / 0.5, 0, 1))[..., None]   # the snow is lit by the same moon
out = np.dstack([rgb, a])
Image.fromarray((out * 255 + 0.5).astype(np.uint8), 'RGBA').save(out_p, quality=82, alpha_quality=80, method=6)
if prev_p:
    comp = im * (1 - a[..., None]) + rgb * a[..., None]
    Image.fromarray((np.hstack([im, comp]) * 255).astype(np.uint8)).save(prev_p)
print('snow', W, 'x', H, 'mean alpha', round(float(a.mean()), 3))
