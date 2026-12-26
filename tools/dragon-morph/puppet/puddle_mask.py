"""The puddle's soft edge: a mask for the reflections in the water (Ryan 12/25).

    puddle_mask.py <frostPuppet.js> <out.webp>      e.g. src/puppet/frostPuppet.js public/frost/puddle_mask.webp

The reflections are drawn only where the painted puddle is. A hard clip to its outline cut the egg's reflection
with a sharp line, which real water never does: the water thins out at its edge. This writes a luminance mask
(white = the reflection shows) from the PUDDLE outline in frostPuppet.js:
  - pulled EDGE_IN cave px inside the outline, then blurred by SOFT: the edge fades over a few px of the water
  - a gentle fade toward the viewer (FADE_TOP -> FADE_BOTTOM): nearer water reflects a little less (and the
    painting's own floor shows through more)
Box: the outline's bounds + PAD (cave px), SCALE mask px per cave px. frostPuppet.js keeps the same box
(PUDDLE_BOX): if the outline changes, run this again and copy the printed box there.
"""
import re, sys
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import binary_erosion, gaussian_filter

PAD, SCALE = 12, 2
EDGE_IN, SOFT = 3.0, 3.0          # cave px
FADE_TOP, FADE_BOTTOM, FADE_FROM, FADE_TO = 1.0, 0.62, 795, 872   # strength by cave y

src, out = sys.argv[1], sys.argv[2]
if len(sys.argv) > 4: FADE_FROM, FADE_TO = float(sys.argv[3]), float(sys.argv[4])      # another pool: where it fades (cave y)
js = open(src, encoding='utf-8').read()
m = re.search(r"const PUDDLE = ((?:'[^']*'\s*\+?\s*)+);", js)
d = ''.join(re.findall(r"'([^']*)'", m.group(1)))
pts = [(float(a), float(b)) for a, b in re.findall(r'[ML]\s*(-?[\d.]+)\s+(-?[\d.]+)', d)]
xs, ys = [p[0] for p in pts], [p[1] for p in pts]
x0, y0 = int(np.floor(min(xs))) - PAD, int(np.floor(min(ys))) - PAD
x1, y1 = int(np.ceil(max(xs))) + PAD, int(np.ceil(max(ys))) + PAD
W, H = (x1 - x0) * SCALE, (y1 - y0) * SCALE
im = Image.new('L', (W, H), 0)
ImageDraw.Draw(im).polygon([((x - x0) * SCALE, (y - y0) * SCALE) for x, y in pts], fill=255)
a = np.asarray(im) > 127
a = binary_erosion(a, iterations=int(round(EDGE_IN * SCALE)))
a = gaussian_filter(a.astype(np.float32), SOFT * SCALE)
cy = y0 + (np.arange(H) + 0.5) / SCALE
fade = FADE_TOP + (FADE_BOTTOM - FADE_TOP) * np.clip((cy - FADE_FROM) / (FADE_TO - FADE_FROM), 0, 1)
a = np.clip(a * fade[:, None], 0, 1)
g = (a * 255 + 0.5).astype(np.uint8)
Image.fromarray(np.stack([g, g, g], -1)).save(out, quality=90, method=6)
print(f"PUDDLE_BOX = {{ x: {x0}, y: {y0}, w: {x1 - x0}, h: {y1 - y0} }}", W, 'x', H)
