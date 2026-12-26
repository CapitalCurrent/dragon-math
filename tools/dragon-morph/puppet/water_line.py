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

The nest's reflection (Ryan 12/25: "there should be no gap between the bottom of the rock nest and the reflection
of it in the water"). A thing resting on water meets its own reflection where it touches the water. Mirroring the
whole nest about the floor line (egg px 395) left a gap of twice its height above the floor in every column (the
pile's front stones touch at egg px 342-398: the ring of the nest lies further back at its sides). So:
  - the front of the pile is mirrored about its own contact curve: each column's lowest pixel, smoothed (the highest
    bottom over 61 px, then a soft blur) so the crystals stay whole. Baked: egg/pile_front_r.webp, its box in
    egg.json parts (drawn in the egg's own frame, not flipped).
  - the back of the pile and the shell (the shell rocks, so it stays live) are mirrored about BACK_LINE: where the
    middle of the nest meets the water, between the back stones' bottoms (~339) and the front's (~390).
    egg.json "reflect": {"back_line": BACK_LINE}.
"""
import json, os, sys
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter1d, minimum_filter1d

WATER = np.array([23, 74, 108], np.float32)      # the painted puddle at the floor line (#174a6c)
GLINT = np.array([214, 243, 255], np.float32)
DEPTH = 5.5           # cave px of the object under the water
TOUCH = 7.0           # cave px: a foot column whose bottom is this close to the floor stands in the water
GLINT_W = 1.3         # cave px: half-width of the bright line at the water level
EGG_SCALE = 0.75      # cave px per egg px (frostPuppet.js ES)
MID_SIZE = [0.225, 0.29, 0.42, 0.57]   # cave px per painting px in the middle of each age (GROW)
THEMES = {"frost": None,      # another dragon: the tint of her own pool, its glint, and her sizes (4th arg: growth plan)
          "ember": dict(water=[74, 30, 16], glint=[255, 206, 140], contact=True)}
BACK_LINE = 368       # egg px: where the middle of the nest (the shell, the back stones) meets the water
CONTACT_W, CONTACT_SIG = 61, 14   # egg px: the front's contact curve (highest bottom over W, then a blur)


GLINT_A, EVEN = 0.55, 0      # themes with contact: a softer line, its height evened out over EVEN columns (no stair-steps)


def wet_overlay(alpha, floor_y, depth, touch, glint_w, contact=None):
    """alpha: HxW float 0..1 of the object (its own canvas); floor_y: the floor row in that canvas (touch=None:
    every column is wet). contact: the alpha that decides where each column meets the water (default alpha)."""
    H, W = alpha.shape
    out = np.zeros((H, W, 4), np.float32)
    solid = (alpha if contact is None else contact) > 0.5
    even = None
    if EVEN:
        b = np.array([solid[:, x].nonzero()[0].max() if solid[:, x].any() else np.nan for x in range(W)], np.float32); ok = ~np.isnan(b)
        w = gaussian_filter1d(ok.astype(np.float32), EVEN); even = gaussian_filter1d(np.where(ok, b, 0), EVEN) / np.maximum(w, 1e-3)
    for x in range(W):
        rows = np.nonzero(solid[:, x])[0]
        if not len(rows):
            continue
        yb = rows.max()
        gap = (floor_y if np.isscalar(floor_y) else floor_y[x]) - yb
        if touch is not None and gap > touch:
            continue                                  # this column does not reach the water
        k = 1.0 if touch is None else float(np.clip(1 - max(gap, 0) / touch, 0, 1)) ** 0.7
        top = (even[x] if even is not None else yb) - depth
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
                ga = GLINT_A * g * k * a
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
    floor_y = meta.get('floor', 395) + 3          # egg px 395 sits on the floor line; the pile's front tips reach 398
    rgba = wet_overlay(alpha, floor_y, DEPTH / meta.get('es', EGG_SCALE), None, GLINT_W / meta.get('es', EGG_SCALE), contact=pile)
    x0, y0, x1, y1 = tight(rgba)
    Image.fromarray(rgba[y0:y1, x0:x1]).save(os.path.join(d, 'pile_wet.webp'), lossless=True)
    meta['parts']['pile_wet'] = {'x': x0, 'y': y0, 'w': x1 - x0, 'h': y1 - y0}
    json.dump(meta, open(os.path.join(d, 'egg.json'), 'w', encoding='utf-8'), indent=1)
    print('egg', meta['parts']['pile_wet'], 'columns', int((rgba[..., 3] > 0).any(0).sum()))


def contact_curve(alpha):
    """per column: the row where it meets the water (its lowest opaque pixel), as a smooth curve that never sits
    more than a pixel below a column's own bottom (so no column shows a gap above its reflection)."""
    H, W = alpha.shape
    solid = alpha > 0.5
    b = np.array([solid[:, x].nonzero()[0].max() if solid[:, x].any() else -1 for x in range(W)], np.float32)
    has = b >= 0
    filled = np.where(has, b, b[has].max())
    return gaussian_filter1d(minimum_filter1d(filled, CONTACT_W), CONTACT_SIG), has


def mirror_about(rgba, line, has):
    """out[y, x] = rgba[2 line(x) - y, x] below the line: the picture upside down about a curve. Bilinear in y."""
    H, W = rgba.shape[:2]
    out = np.zeros((H + 200, W, 4), np.float32)
    ys = np.arange(H + 200, dtype=np.float32)
    src = rgba.astype(np.float32)
    for x in range(W):
        if not has[x]:
            continue
        sy = 2 * line[x] - ys
        ok = (ys > line[x]) & (sy >= 0) & (sy <= H - 1)
        y0 = np.floor(sy[ok]).astype(int); f = (sy[ok] - y0)[:, None]; y1 = np.minimum(y0 + 1, H - 1)
        out[ys[ok].astype(int), x] = src[y0, x] * (1 - f) + src[y1, x] * f
    return np.clip(out, 0, 255).astype(np.uint8)


def egg_reflection(frost):
    d = os.path.join(frost, 'egg')
    meta = json.load(open(os.path.join(d, 'egg.json'), encoding='utf-8'))
    W, H = meta['size']
    p = meta['parts']['pile_front']
    rgba = np.zeros((H, W, 4), np.uint8)
    rgba[p['y']:p['y'] + p['h'], p['x']:p['x'] + p['w']] = np.asarray(Image.open(os.path.join(d, 'pile_front.webp')).convert('RGBA'))
    line, has = contact_curve(rgba[..., 3].astype(np.float32) / 255)
    r = mirror_about(rgba, line, has)
    x0, y0, x1, y1 = tight(r)
    Image.fromarray(r[y0:y1, x0:x1]).save(os.path.join(d, 'pile_front_r.webp'), quality=88, method=6)
    meta['parts']['pile_front_r'] = {'x': x0, 'y': y0, 'w': x1 - x0, 'h': y1 - y0}
    back_line = meta['reflect']['back_line'] if 'floor' in meta else BACK_LINE
    meta['reflect'] = {'back_line': back_line}
    json.dump(meta, open(os.path.join(d, 'egg.json'), 'w', encoding='utf-8'), indent=1)
    cols = np.nonzero(has)[0]
    print('egg reflection', meta['parts']['pile_front_r'], 'contact', round(float(line[cols].min()), 1), '-',
          round(float(line[cols].max()), 1), 'back_line', back_line)


def foot_line(base, tail, floor):
    """per column: the row where she meets the water. Her far foot and the tail lying behind her touch it further
    back (higher up the picture) than the near foot; between them the line runs straight, past them it stays."""
    H, W = base.shape; a = np.maximum(base, tail) > 0.5; lim = 0.062 * H
    b = np.array([a[:, x].nonzero()[0].max() if a[:, x].any() else -1 for x in range(W)], np.float32)
    ok = (b >= 0) & (floor + 6 - b < lim); xs = np.nonzero(ok)[0]
    low = -minimum_filter1d(-np.where(ok, b, -1e6), 9)          # a toe's own bottom, not the notch beside it
    return gaussian_filter1d(np.interp(np.arange(W), xs, low[xs]), 7).astype(np.float32)


def feet_reflection(d, rig):
    """base_r / tail_r.webp: her body and tail upside down about that line, so no part that stands or lies in the
    water shows a gap above its reflection (Ryan 12/25, asked for on Frost's nest)."""
    W, H = rig['canvas']; pic = {}
    for n in ('base', 'tail'):
        p = rig['parts'][n]; c = np.zeros((H, W, 4), np.uint8); c[p['y']:p['y'] + p['h'], p['x']:p['x'] + p['w']] = np.asarray(Image.open(os.path.join(d, n + '.webp')).convert('RGBA')); pic[n] = c
    line = foot_line(pic['base'][..., 3] / 255, pic['tail'][..., 3] / 255, rig['feet'][1]); rig['refl'] = {}
    for n, c in pic.items():
        r = mirror_about(c, line, np.ones(W, bool)); r[int(line.max()) + 200:] = 0       # only the part the pool can show
        x0, y0, x1, y1 = tight(r); Image.fromarray(r[y0:y1, x0:x1]).save(os.path.join(d, n + '_r.webp'), quality=84, method=6); rig['refl'][n] = {'x': x0, 'y': y0, 'w': x1 - x0, 'h': y1 - y0}
    px, py = rig['pivots']['tail']; rig['refl']['pivot'] = [px, round(float(2 * line[int(px)] - py), 1)]
    return line


def age(frost, i):
    d = os.path.join(frost, f'a{i + 1}')
    rig = json.load(open(os.path.join(d, 'rig.json'), encoding='utf-8'))
    b = rig['parts']['base']
    a = np.asarray(Image.open(os.path.join(d, 'base.webp')).convert('RGBA'))[..., 3].astype(np.float32) / 255
    s = MID_SIZE[i]
    floor = rig['feet'][1] - b['y']
    if CONTACT:
        floor = feet_reflection(d, rig)[b['x']:b['x'] + b['w']] - b['y'] + 2
        floor[int(0.595 * rig['canvas'][0]) - b['x']:] = 1e6       # her feet only: the tail lies beside the water line, not in it
    rgba = wet_overlay(a, floor, DEPTH / s, TOUCH / s, GLINT_W / s)
    Image.fromarray(rgba).save(os.path.join(d, 'feet_wet.webp'), lossless=True)
    rig['wet'] = dict(b)
    json.dump(rig, open(os.path.join(d, 'rig.json'), 'w', encoding='utf-8'), separators=(',', ':'))
    print(f'a{i + 1}', 'columns', int((rgba[..., 3] > 0).any(0).sum()), 'depth rig px', round(DEPTH / s, 1))


CONTACT = False
if __name__ == '__main__':
    frost = sys.argv[1]
    if len(sys.argv) > 2 and THEMES[sys.argv[2]]:
        WATER, GLINT = (np.array(THEMES[sys.argv[2]][k], np.float32) for k in ('water', 'glint'))
        MID_SIZE = [float(v) for v in sys.argv[3].split(',')]
        CONTACT = THEMES[sys.argv[2]].get('contact', False); GLINT_A, EVEN = 0.32, 5
    if not json.load(open(os.path.join(frost, 'egg', 'egg.json'), encoding='utf-8')).get('stand'):   # egg_stand.py bakes its own
        egg(frost)
        egg_reflection(frost)
    for i in range(4):
        age(frost, i)
