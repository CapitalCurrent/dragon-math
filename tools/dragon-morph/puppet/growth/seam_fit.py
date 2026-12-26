# Fit the END of each Frost Wing age so it matches the START of the next one (same height, head, wings, body),
# using only what the puppet can do: overall size, per-part scale, and a gentle body stretch (taller + slimmer)
# with the head and wings kept their own shape. Prints the match now vs fitted, and saves the fit.
import json, os, sys
import numpy as np
from PIL import Image
from scipy.optimize import minimize

DRAGON = os.environ.get('DRAGON', 'frost')      # DRAGON=ember grow_plan.py ...
ROOT = f'F:/Software Builds/math-facts/tools/dragon-morph/work/{DRAGON}-puppet/round/'
K = 1.04
AG = [dict(id='a1', sheetH=245, sc=3.9079, grow=dict(w=1.22, h=0.93, t=1.12, a=1.2)),
      dict(id='a2', sheetH=311.9, sc=3.0687, grow=dict(w=1.15, h=0.95, t=1.1, a=1.15)),
      dict(id='a3', sheetH=416, sc=2.3015, grow=dict(w=1.12, h=0.96, t=1.08, a=1.12)),
      dict(id='a4', sheetH=571, sc=1.7754, grow=dict(w=1.06, h=0.98, t=1.05, a=1.06))]
if DRAGON == 'ember':     # sheet heights and painting px per sheet px (ages/aN/aN_place.json)
    for A, (hh, sc) in zip(AG, ((249, 3.6667), (350, 2.8276), (414, 2.5126), (563, 1.7447))): A['sheetH'], A['sc'] = hh, sc
for i, A in enumerate(AG):
    A['ks'] = K / A['sc']; A['size'] = AG[i + 1]['sheetH'] / A['sheetH'] if i < 3 else 1.08
RIG = [json.load(open(ROOT + A['id'] + '/rig.json')) for A in AG]
IMG = {}
def part(i, name, deep=False):
    key = (i, name, deep)
    if key not in IMG:
        IMG[key] = Image.open(ROOT + AG[i]['id'] + '/' + name + ('_deep' if deep else '') + '.webp').convert('RGBA')
    return IMG[key]

def S(sx, sy, p): return np.array([[sx, 0, p[0] - sx * p[0]], [0, sy, p[1] - sy * p[1]], [0, 0, 1]], float)

def transforms(i, q):
    """q: dict size, ws, hs, ts, as, sx, sy -> per-part 3x3 in painting coords (before root)"""
    r = RIG[i]; P = r['pivots']; f = r['feet']
    body = S(q['sx'], q['sy'], f)
    unst = lambda p: S(1 / q['sx'], 1 / q['sy'], p)      # keep the head and wings their own shape
    head = body @ unst(P['headscale']) @ S(q['hs'], q['hs'], P['headscale'])
    w = lambda p: body @ unst(p) @ S(q['ws'], q['ws'], p)
    return {'farwing': w(P.get('farwing', P['wing'])), 'wing': w(P['wing']), 'base': body,
            'tail': body @ S(q['ts'], q['ts'], P['tail']), 'head': head, 'jaw': head,
            'antler': head @ S(q['as'], q['as'], P['antler'])}

def compose(i, q, W=900, H=760, fx=300, fy=720, scale=1.0, tint=0.0, mirror=False, masks=False):
    r = RIG[i]; f = r['feet']; ks = q['size'] * scale
    sxr = -ks if mirror else ks
    root = np.array([[sxr, 0, fx - sxr * f[0]], [0, ks, fy - ks * f[1]], [0, 0, 1]])
    M = transforms(i, q); out = Image.new('RGBA', (W, H), (0, 0, 0, 0)); mk = {}
    for name in r['order']:
        if name == 'eye_shut': continue
        b = r['parts'][name]
        T = root @ M[name] @ np.array([[1, 0, b['x']], [0, 1, b['y']], [0, 0, 1]])
        inv = tuple(np.linalg.inv(T)[:2].flatten())
        layer = part(i, name).transform((W, H), Image.AFFINE, inv, resample=Image.BILINEAR)
        if masks: mk[name] = np.array(layer)[:, :, 3] > 60
        if tint > 0:
            d = part(i, name, True).transform((W, H), Image.AFFINE, inv, resample=Image.BILINEAR)
            a = np.array(d); a[:, :, 3] = (a[:, :, 3] * tint).astype(np.uint8)
            layer = Image.alpha_composite(layer, Image.fromarray(a))
        out = Image.alpha_composite(out, layer)
    if masks: return out, mk
    return out

def now_q(i, gv):
    A = AG[i]; G = A['grow']
    return dict(size=A['ks'] * (1 + (A['size'] - 1) * gv), ws=1 + (G['w'] - 1) * gv, hs=1 + (G['h'] - 1) * gv,
                ts=1 + (G['t'] - 1) * gv, **{'as': 1 + (G['a'] - 1) * gv}, sx=1.0, sy=1.0)

def iou(a, b): return (a & b).sum() / max(1, (a | b).sum())
def score(i, q, tgt):
    img, mk = compose(i, q, W=450, H=380, fx=150, fy=360, scale=0.5, masks=True)
    al = np.array(img)[:, :, 3] > 60
    return iou(al, tgt['all']), iou(mk['head'], tgt['head'])

def target(j, q):
    img, mk = compose(j, q, W=450, H=380, fx=150, fy=360, scale=0.5, masks=True)
    return {'all': np.array(img)[:, :, 3] > 60, 'head': mk['head']}

KEYS = ['size', 'ws', 'hs', 'ts', 'as', 'sx', 'sy']
BOUNDS = {'ws': (0.85, 1.5), 'hs': (0.55, 1.15), 'ts': (0.85, 1.45), 'as': (0.85, 1.45), 'sx': (0.88, 1.04), 'sy': (0.97, 1.16)}

def fit(i, start_q_next):
    tgt = target(i + 1, start_q_next)
    q0 = now_q(i, 1)
    def unpack(x):
        q = dict(zip(KEYS, x))
        for k, (lo, hi) in BOUNDS.items(): q[k] = float(np.clip(q[k], lo, hi))
        return q
    def cost(x):
        a, h = score(i, unpack(x), tgt); return -(a + h)
    x0 = np.array([q0[k] for k in KEYS])
    res = minimize(cost, x0, method='Nelder-Mead', options=dict(maxiter=500, xatol=1e-3, fatol=1e-4, initial_simplex=None))
    q = unpack(res.x)
    return q, score(i, q0, tgt), score(i, q, tgt)

if __name__ == '__main__':
    fits = {}
    for i in range(3):
        q, before, after = fit(i, now_q(i + 1, 0))
        fits[AG[i]['id']] = q
        print(f"{AG[i]['id']} end -> {AG[i+1]['id']} start   match now: body {before[0]:.0%} head {before[1]:.0%}   fitted: body {after[0]:.0%} head {after[1]:.0%}")
        print('   ', {k: round(v / (AG[i]['ks'] if k == 'size' else 1), 3) for k, v in q.items()}, '(size = x painting start)')
    json.dump(fits, open(sys.argv[1] if len(sys.argv) > 1 else 'seam_fits.json', 'w'), indent=1)
