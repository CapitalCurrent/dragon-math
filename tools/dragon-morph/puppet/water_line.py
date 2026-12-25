"""Water lines: where the egg's nest and her feet stand IN the puddle, the bottom few pixels look wet.

    water_line.py <frost_dir>                 e.g. public/frost   (writes the pictures + adds their boxes to the json)

Ryan 12/24: "it still looks like the egg and nest are floating above the puddle". Something standing in shallow
water has its lowest pixels under the water's surface, with a thin bright line where the surface meets it. This
bakes that, for each column of the picture whose lowest opaque pixel touches the floor:
  - the bottom DEPTH cave px are tinted toward the puddle's own colour (stronger at the very bottom)
  - a soft light line sits at the water level
For her feet, columns whose lowest pixel is higher up (a raised toe, her belly) are left dry. For the nest, every
column of the pile is wet: the pile lies on the floor all round the egg, so each column's lowest pile pixel is
where that part of it meets the water (further back = higher up the picture).

Writes egg/pile_wet.webp (egg px, the egg picture's full canvas) + its box in egg.json parts, and aN/feet_wet.webp
(the base part's box, so it is drawn with the body) + "wet": box in aN/rig.json.
"""
import json, os, sys
import numpy as np
from PIL import Image

WATER = np.array([23, 74, 108], np.float32)      # the painted puddle at the floor line (#174a6c)
GLINT = np.array([214, 243, 255], np.float32)
DEPTH = 5.5           # cave px of the object under the water
TOUCH = 7.0           # cave px: a foot column whose bottom is this close to the floor stands in the water
GLINT_W = 1.3         # cave px: half-width of the bright line at the water level
EGG_SCALE = 0.75      # cave px per egg px (frostPuppet.js ES)
MID_SIZE = [0.225, 0.29, 0.42, 0.57]   # cave px per painting px in the middle of each age (GROW)


def wet_overlay(alpha, floor_y, depth, touch, glint_w, contact=None):
    """alpha: HxW float 0..1 of the object (its own canvas); floor_y: the floor row in that canvas (touch=None:
    every column is wet). contact: the alpha that decides where each column meets the water (default alpha)."""
    H, W = alpha.shape
    out = np.zeros((H, W, 4), np.float32)
    solid = (alpha if contact is None else contact) > 0.5
    for x in range(W):
        rows = np.nonzero(solid[:, x])[0]
        if not len(rows):
            continue
        yb = rows.max()
        gap = floor_y - yb
        if touch is not None and gap > touch:
            continue                                  # this column does not reach the water
        k = 1.0 if touch is None else float(np.clip(1 - max(gap, 0) / touch, 0, 1)) ** 0.7
        top = yb - depth
        y0 = max(int(np.floor(top)) - 2, 0)
        for y in range(y0, yb + 1):
            a = alpha[y, x]
            if a <= 0:
                continue
            u = (y - top) / depth                     # 0 at the water level -> 1 at the bottom
            if u >= 0:
                t = (0.35 + 0.5 * min(u, 1)) * k * a
                out[y, x, :3] = WATER
                out[y, x, 3] = t
            g = max(0.0, 1 - abs(y - top) / glint_w)  # the bright line where the surface touches
            if g > 0:
                ga = 0.55 * g * k * a
                tot = ga + out[y, x, 3] * (1 - ga)
                if tot > 0:
                    out[y, x, :3] = (GLINT * ga + out[y, x, :3] * out[y, x, 3] * (1 - ga)) / tot
                out[y, x, 3] = tot
    rgba = np.zeros((H, W, 4), np.uint8)
    rgba[..., :3] = np.clip(out[..., :3], 0, 255).astype(np.uint8)
    rgba[..., 3] = np.clip(out[..., 3] * 255, 0, 255).astype(np.uint8)
    return rgba


def tight(rgba):
    ys, xs = np.nonzero(rgba[..., 3] > 0)
    return int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1


def egg(frost):
    d = os.path.join(frost, 'egg')
    meta = json.load(open(os.path.join(d, 'egg.json'), encoding='utf-8'))
    W, H = meta['size']
    def layer(names):
        al = np.zeros((H, W), np.float32)
        for name in names:
            p = meta['parts'][name]
            a = np.asarray(Image.open(os.path.join(d, name + '.webp')).convert('RGBA'))[..., 3].astype(np.float32) / 255
            region = al[p['y']:p['y'] + a.shape[0], p['x']:p['x'] + a.shape[1]]
            region[:] = 1 - (1 - region) * (1 - a)
        return al
    alpha, pile = layer(('pile_back', 'shell', 'pile_front')), layer(('pile_back', 'pile_front'))
    floor_y = 395 + 3          # egg px 395 sits on the floor line; the pile's front tips reach 398
    rgba = wet_overlay(alpha, floor_y, DEPTH / EGG_SCALE, None, GLINT_W / EGG_SCALE, contact=pile)
    x0, y0, x1, y1 = tight(rgba)
    Image.fromarray(rgba[y0:y1, x0:x1]).save(os.path.join(d, 'pile_wet.webp'), lossless=True)
    meta['parts']['pile_wet'] = {'x': x0, 'y': y0, 'w': x1 - x0, 'h': y1 - y0}
    json.dump(meta, open(os.path.join(d, 'egg.json'), 'w', encoding='utf-8'), indent=1)
    print('egg', meta['parts']['pile_wet'], 'columns', int((rgba[..., 3] > 0).any(0).sum()))


def age(frost, i):
    d = os.path.join(frost, f'a{i + 1}')
    rig = json.load(open(os.path.join(d, 'rig.json'), encoding='utf-8'))
    b = rig['parts']['base']
    a = np.asarray(Image.open(os.path.join(d, 'base.webp')).convert('RGBA'))[..., 3].astype(np.float32) / 255
    s = MID_SIZE[i]
    rgba = wet_overlay(a, rig['feet'][1] - b['y'], DEPTH / s, TOUCH / s, GLINT_W / s)
    Image.fromarray(rgba).save(os.path.join(d, 'feet_wet.webp'), lossless=True)
    rig['wet'] = dict(b)
    json.dump(rig, open(os.path.join(d, 'rig.json'), 'w', encoding='utf-8'), separators=(',', ':'))
    print(f'a{i + 1}', 'columns', int((rgba[..., 3] > 0).any(0).sum()), 'depth rig px', round(DEPTH / s, 1))


if __name__ == '__main__':
    frost = sys.argv[1]
    egg(frost)
    for i in range(4):
        age(frost, i)
