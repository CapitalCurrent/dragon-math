# A per-answer growth plan for Frost Wing: smooth curves for her size, head, wings, tail tip and antlers
# across the WHOLE round, so a frost swirl changes the painting but never her size. Each age looks exactly
# like its own painting in the middle of its answers; near a swirl it eases toward the next age.
import json, os, sys, math
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from seam_fit import AG, RIG, S, transforms, now_q

SPANS = [(3, 5), (6, 10), (11, 16), (17, 20)]
MID = [4, 8, 13.5, 18.5]
START_K = 0.80            # the baby hatches at 80 % of the old size, so she fits inside her egg
EYE = [[292, 390], [199, 368], [195, 324], [205, 353]]
SNOUT = [RIG[i]['marks']['snout'] for i in range(4)]
FEET = [RIG[i]['feet'] for i in range(4)]
diag = lambda b: math.hypot(b['w'], b['h'])

# what each painting is "naturally", per px of eye height (feet to eye)
eyeH = [FEET[i][1] - EYE[i][1] for i in range(4)]
nat = []
for i in range(4):
    P = RIG[i]['parts']
    nat.append(dict(face=math.dist(SNOUT[i], EYE[i]) / eyeH[i], wing=diag(P['wing']) / eyeH[i],
                    tail=diag(P['tail']) / eyeH[i], antler=diag(P['antler']) / eyeH[i]))

# her eye height: equal steps from the (smaller) hatchling to the same grown-up size as before
H3 = START_K * eyeH[0] * AG[0]['ks']
H20 = eyeH[3] * AG[3]['ks'] * AG[3]['size']
H = lambda n: H3 * (H20 / H3) ** ((n - 3) / 17)

def curve(key):
    """log-linear through each painting's own proportion at the middle of its answers, flat past the ends"""
    xs, ys = MID, [math.log(nat[i][key]) for i in range(4)]
    def f(n):
        if n <= xs[0]: return math.exp(ys[0])
        if n >= xs[-1]: return math.exp(ys[-1])
        for k in range(3):
            if xs[k] <= n <= xs[k + 1]:
                u = (n - xs[k]) / (xs[k + 1] - xs[k]); return math.exp(ys[k] + u * (ys[k + 1] - ys[k]))
    return f
R = {k: curve(k) for k in ('face', 'wing', 'tail', 'antler')}
# her face (snout to eye) in cave px: never smaller than at the answer before (it may only hold or grow)
FACE = {}
for _n in range(3, 21): FACE[_n] = max(R['face'](_n) * H(_n), FACE.get(_n - 1, 0))

# taller and less round: a gentle stretch that builds over an age's last answers (head + wings keep their shape)
def stretch(i, n):
    s, e = SPANS[i]
    if i >= 2: return 1.0, 1.0
    if i == 0:                                                   # the baby: from her first answer
        u = (n - 3) / (SPANS[1][0] - 3); return 1 - 0.07 * u, 1 + 0.13 * u
    u = max(0.0, (n - MID[i]) / (SPANS[i + 1][0] - MID[i]))     # 0 at mid-age -> 1 at the swirl
    return 1 - 0.05 * u, 1 + 0.09 * u

def params(i, n):
    sx, sy = stretch(i, n)
    q = dict(size=1.0, ws=1.0, hs=1.0, ts=1.0, sx=sx, sy=sy, **{'as': 1.0})
    # hs: the head is scaled about the neck, which also moves the eye: solve size and head together
    for _ in range(4):
        M = transforms(i, q)['head']
        e = M @ np.array([*EYE[i], 1.0])
        eye_h = FEET[i][1] - e[1]          # in painting px, after head scale + stretch
        q['size'] = H(n) / eye_h
        q['hs'] = FACE[n] / (math.dist(SNOUT[i], EYE[i]) * q['size'])
    ehs = eye_h / eyeH[i]                  # how much taller/shorter her eye sits than in the painting
    q['ws'] = R['wing'](n) / nat[i]['wing'] * ehs
    q['ts'] = R['tail'](n) / nat[i]['tail'] * ehs
    q['as'] = R['antler'](n) / nat[i]['antler'] * ehs / q['hs']
    q['tint'] = 0.85 * (n - 3) / 17        # deeper blue across the whole round, never reset by a swirl
    return q

def plan():
    out = {}
    for i in range(4):
        hi = SPANS[i + 1][0] if i < 3 else 20
        out[AG[i]['id']] = {str(n): {k: round(v, 4) for k, v in params(i, n).items()} for n in range(SPANS[i][0], hi + 1)}
    return out

if __name__ == '__main__':
    p = plan()
    for a, rows in p.items():
        for n, q in rows.items():
            print(a, n.rjust(2), ' '.join(f"{k}={v:.3f}" for k, v in q.items()))
    json.dump(p, open(sys.argv[1] if len(sys.argv) > 1 else 'grow_plan.json', 'w'), indent=1)
