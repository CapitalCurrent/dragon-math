# Side-by-side pictures of Frost Wing, now vs the per-answer plan, standing on one floor at one scale.
import json, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from seam_fit import AG, compose, now_q
from grow_plan import params, SPANS

FONT = 'C:/Windows/Fonts/segoeuib.ttf'
f_big = ImageFont.truetype(FONT, 34); f_med = ImageFont.truetype(FONT, 26); f_sm = ImageFont.truetype('C:/Windows/Fonts/segoeui.ttf', 22)
BG = (6, 26, 46); FLOORC = (18, 48, 74); LINE = (139, 233, 255)
NAMES = ['baby', 'young', 'teen', 'grown-up']

def age_of(n):
    for i in range(3, -1, -1):
        if n >= SPANS[i][0]: return i

def now_state(n):
    i = age_of(n); s, e = SPANS[i]; gv = (n - s) / (e - s)
    q = now_q(i, gv); q['tint'] = 0.85 * gv
    return i, q

def new_state(n, age=None):
    i = age_of(n) if age is None else age
    return i, params(i, n)

def figure(i, q, W=1500, H=900, fx=750, fy=860):
    img = compose(i, q, W=W, H=H, fx=fx, fy=fy, tint=q.get('tint', 0), mirror=True)
    return img

def strip(cells, title, out, scale=1.0, gap=30):
    """cells: list of rows; each row = (row label, [(caption, i, q), ...])"""
    rendered = [[(c, figure(i, q)) for c, i, q in row] for _, row in cells]
    # one crop box for every figure (same floor, same scale), from the union of their silhouettes
    boxes = [np.array(im)[:, :, 3].nonzero() for row in rendered for _, im in row]
    x0 = min(b[1].min() for b in boxes) - 20; x1 = max(b[1].max() for b in boxes) + 20
    y0 = min(b[0].min() for b in boxes) - 30; y1 = 900
    cw, ch = x1 - x0, y1 - y0
    ncol = max(len(r) for r in rendered); lab_w = 150
    Wt = lab_w + ncol * cw + (ncol - 1) * gap + 30; Ht = 70 + len(rendered) * (ch + 60) + 10
    page = Image.new('RGB', (Wt, Ht), BG); d = ImageDraw.Draw(page)
    d.text((20, 16), title, font=f_big, fill=(234, 246, 255))
    for r, ((rlab, row), rrow) in enumerate(zip(cells, rendered)):
        top = 70 + r * (ch + 60) + 40
        d.text((20, top + ch // 2 - 16), rlab, font=f_med, fill=LINE if rlab != 'Now' else (169, 200, 226))
        floor_y = top + (860 - y0)
        for c, (cap, im) in enumerate(rrow):
            left = lab_w + c * (cw + gap)
            d.rectangle([left, floor_y, left + cw, top + ch], fill=FLOORC)
            page.paste(im.crop((x0, y0, x1, y1)), (left, top), im.crop((x0, y0, x1, y1)))
            d.text((left + 8, top - 34), cap, font=f_sm, fill=(234, 246, 255))
    if scale != 1: page = page.resize((int(Wt * scale), int(Ht * scale)), Image.LANCZOS)
    page.save(out)
    print(out, page.size)

if __name__ == '__main__':
    OUT = sys.argv[1]
    cap = lambda n: f'Answer {n} · {NAMES[age_of(n)]}'
    # 1. the baby stage into the first swirl (what Ryan asked about)
    strip([('Now', [(cap(n), *now_state(n)) for n in (3, 4, 5, 6)]),
           ('Fixed', [(cap(n), *new_state(n)) for n in (3, 4, 5, 6)])],
          'Baby to young: now vs fixed (same floor, same scale)', OUT + '/cmp_baby.png', scale=0.7)
    # 2. the other two swirls
    for a, b, tag in ((10, 11, 'young_teen'), (16, 17, 'teen_grown')):
        strip([('Now', [(cap(a), *now_state(a)), (cap(b), *now_state(b))]),
               ('Fixed', [(cap(a), *new_state(a)), (cap(b), *new_state(b))])],
              f'Answer {a} to {b}: now vs fixed', OUT + f'/cmp_{tag}.png', scale=0.6)
    # 3. the hidden swap moment in the fix: the old age grown to the swirl answer vs the new age (should match)
    strip([('Swap', [('baby at 6', *new_state(6, 0)), ('young at 6', *new_state(6, 1)),
                     ('young at 11', *new_state(11, 1)), ('teen at 11', *new_state(11, 2))])],
          'Inside the swirl (fixed): the swap should not change her size', OUT + '/cmp_swap.png', scale=0.6)
    strip([('Swap', [('teen at 17', *new_state(17, 2)), ('grown-up at 17', *new_state(17, 3))])],
          'Inside the swirl (fixed): teen to grown-up', OUT + '/cmp_swap3.png', scale=0.6)
    # 4. the whole round, fixed, every answer
    strip([('Fixed', [(str(n), *new_state(n)) for n in range(3, 21)])], 'Every answer, fixed', OUT + '/cmp_all_new.png', scale=0.35, gap=0)
    strip([('Now', [(str(n), *now_state(n)) for n in range(3, 21)])], 'Every answer, now', OUT + '/cmp_all_now.png', scale=0.35, gap=0)
