"""An egg that stands on its own stand (Ember's: Iona's pick of 9/6), ready for the puppet engine (12/26).
    egg_stand.py <config.json>
The picture is used as painted: the EGG is cut from the STAND along the egg's own outline ("rim", source px; the egg
hides the stand, never the other way round, so nothing has to be invented). What Ryan and Iona ruled on 9/6 holds:
only the black parts crack, the orange spirals stay whole (a crack passes them unseen), only the egg shakes, the
stand stays still. The stand's own reflection is baked: each foot flips about the row where IT touches the floor."""
import json, os, sys
import numpy as np, cv2
from PIL import Image, ImageDraw
from scipy.interpolate import PchipInterpolator
from skimage.graph import MCP_Geometric
from skimage.segmentation import find_boundaries
HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); rel = lambda p: p if os.path.isabs(p) else os.path.join(HERE, p)
C = json.load(open(sys.argv[1])); out = rel(C["out"]); os.makedirs(out, exist_ok=True)
for f in os.listdir(out):
    if f.endswith((".webp", ".json")): os.remove(os.path.join(out, f))
W, H = C["size"]; k = C["scale"]; ox, oy = C["cx"] - C["egg_cx"] * k, C["top_at"] - C["egg_top"] * k     # canvas = source * k + (ox, oy)
yy, xx = np.mgrid[0:H, 0:W]; meta = {"size": [W, H], "parts": {}, "pieces": []}; P = meta["parts"]
src = np.asarray(Image.open(rel(C["src"])).convert("RGBA")).astype(np.float32); h, w = src.shape[:2]

# its own colour out to the rim (no grey studio light on the outline), and a smooth outline
al = src[..., 3]; solid = cv2.erode((al > 235).astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5))).astype(bool)
from scipy import ndimage
iy, ix = ndimage.distance_transform_edt(~solid, return_distances=False, return_indices=True); col = src[..., :3][iy, ix]
n, lab, st, _ = cv2.connectedComponentsWithStats((al > 128).astype(np.uint8)); al = np.where(lab == 1 + st[1:, 4].argmax(), al, np.where(al > 128, 0, al))
al = np.clip((cv2.GaussianBlur(al, (0, 0), 1.6) - 96) / 80, 0, 1)

# the egg's lower outline, from its own edge in the picture
rim = np.array(C["rim"], float); f = PchipInterpolator(rim[:, 0], rim[:, 1]); S = 4; big = Image.new("L", (w * S, h * S), 0); d = ImageDraw.Draw(big)
xs = np.linspace(rim[0, 0], rim[-1, 0], 600); d.polygon([(0, 0)] + [(0, rim[0, 1] * S)] + [(x * S, float(f(x)) * S) for x in xs] + [(w * S, rim[-1, 1] * S), (w * S, 0)], fill=255)
egg_m = np.asarray(big.resize((w, h), Image.LANCZOS)).astype(np.float32) / 255
egg_m[:C["stand_top"]] = 1          # above the stand's highest claw everything is egg


def place(rgb, a, gap=0):            # source px -> the egg canvas (area averaging, premultiplied)
    M = np.array([[1, 0, 0], [0, 1, 0]], np.float32); q = 4
    M = np.array([[k * q, 0, ox * q + (k * q - 1) / 2], [0, k * q, oy * q + (k * q - 1) / 2]], np.float32)
    big = cv2.warpAffine(np.dstack([rgb * a[..., None], a * 255]).astype(np.float32), M, (W * q, H * q), flags=cv2.INTER_CUBIC, borderValue=(0, 0, 0, 0))
    s = cv2.resize(big, (W, H), interpolation=cv2.INTER_AREA); A = np.clip(s[..., 3], 0, 255); return np.clip(s[..., :3] / np.maximum(s[..., 3:], 1e-3) * 255, 0, 255), A


rgba = lambda rgb, a: Image.fromarray(np.dstack([np.clip(rgb, 0, 255).astype(np.uint8), np.clip(a, 0, 255).astype(np.uint8)]), "RGBA")
def save(im, name, crop=True):
    a = np.asarray(im)[:, :, 3]; ys, xs = np.nonzero(a > 2); b = (xs.min(), ys.min(), xs.max() + 1, ys.max() + 1) if crop else (0, 0, im.width, im.height)
    im.crop(b).save(os.path.join(out, name + ".webp"), "WEBP", quality=92, method=6); P[name] = {"x": int(b[0]), "y": int(b[1]), "w": int(b[2] - b[0]), "h": int(b[3] - b[1])}


rgb, shell_a = place(col, al * egg_m); s_rgb, s_a = place(col, al * (1 - egg_m)); save(rgba(rgb, shell_a), "shell"); save(rgba(s_rgb, s_a), "pile_front")

# the stand upside down in the water: the two front claws about their toes, the two back feet about theirs
X = lambda x: ox + x * k; Y = lambda y: oy + y * k
def flip(rgb_, a_, lines):
    o = np.zeros((H + 200, W, 4), np.float32); ys = np.arange(H + 200, dtype=np.float32); line = np.interp(np.arange(W), [X(x) for x, _ in lines], [Y(y) for _, y in lines]); s = np.dstack([rgb_ * (a_[..., None] / 255), a_])
    for x in range(W):
        sy = 2 * line[x] - ys; ok = (ys > line[x]) & (sy >= 0) & (sy < H - 1); y0 = np.floor(sy[ok]).astype(int); t = (sy[ok] - y0)[:, None]; o[ys[ok].astype(int), x] = s[y0, x] * (1 - t) + s[y0 + 1, x] * t
    return o
back = np.zeros((H, W), bool)
for x0, y0, x1, y1 in C["back_feet"]: back |= (xx >= X(x0)) & (xx < X(x1)) & (yy >= Y(y0)) & (yy < Y(y1))
rb, rf = flip(s_rgb, s_a * back, C["back_line"]), flip(s_rgb, s_a * ~back, C["front_line"]); r = rf + rb * (1 - rf[..., 3:] / 255)
save(rgba(r[..., :3] / np.maximum(r[..., 3:], 1) * 255, r[..., 3]), "pile_front_r")

# the lowest pixels of each foot look wet
wet = np.zeros((H, W, 4), np.float32); dep = C["wet_depth"]
for part, lines in ((back, C["back_line"]), (~back, C["front_line"])):
    line = np.interp(np.arange(W), [X(x) for x, _ in lines], [Y(y) for _, y in lines]); u = (yy - (line - dep)) / dep; a = s_a / 255 * part; t = np.where(u >= 0, 0.35 + 0.5 * np.clip(u, 0, 1), 0) * a
    g = np.clip(1 - np.abs(yy - (line - dep)) / 1.6, 0, 1) * 0.32 * a; tot = g + t * (1 - g); c = (np.array(C["glint"])[None, None] * g[..., None] + np.array(C["water"])[None, None] * (t * (1 - g))[..., None]) / np.maximum(tot, 1e-3)[..., None]
    wet = np.where(tot[..., None] > 0, np.dstack([c, tot * 255]), wet)
save(rgba(wet[..., :3], wet[..., 3]), "pile_wet")

# cracks: along the dark gaps between the black scales; never on the orange
R, G, B = rgb[..., 0], rgb[..., 1], rgb[..., 2]; hot = ((R > 120) & (R > 1.7 * B)).astype(np.uint8); hot = cv2.morphologyEx(hot, cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8)); orange = cv2.dilate(hot, np.ones((3, 3), np.uint8)).astype(bool)
L = cv2.GaussianBlur(rgb @ np.array([0.299, 0.587, 0.114], np.float32), (0, 0), 0.9); L[orange] = np.median(L[~orange & (shell_a > 200)]); ke = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (13, 13)); ridge = np.clip((cv2.morphologyEx(L, cv2.MORPH_CLOSE, ke) - L) / C["ridge"], 0, 1)
inside = cv2.erode((shell_a > 128).astype(np.uint8), np.ones((9, 9), np.uint8)).astype(bool); rng = np.random.default_rng(C.get("seed", 7)); cand = np.argwhere(inside & ~orange); rng.shuffle(cand); seeds = []
for y, x in cand:
    if all((y - a) ** 2 + (x - b) ** 2 >= C["gap"] ** 2 for a, b in seeds): seeds.append((y, x))
region = shell_a > 8; cost = np.where(region, 1.0 + 9.0 * ridge, np.inf); best = np.full((H, W), np.inf); labels = np.zeros((H, W), np.int32)
for i, (y, x) in enumerate(seeds):
    c, _ = MCP_Geometric(cost).find_costs([(y, x)]); q = c < best; best[q] = c[q]; labels[q] = i + 1
labels[~region] = 0; inner = cv2.erode((shell_a > 128).astype(np.uint8), np.ones((5, 5), np.uint8)).astype(bool); border = find_boundaries(labels, mode="thick") & inner & ~orange
top = C["top"]; d_top = np.hypot(xx - top[0], yy - top[1]); keep = 1 - np.clip(cv2.GaussianBlur(orange.astype(np.float32), (0, 0), 0.8), 0, 1)
for j in range(3):
    core = np.clip(cv2.GaussianBlur((border & (d_top < C["crack_r"][j])).astype(np.float32), (0, 0), 0.9) * 1.7, 0, 1); glow = cv2.GaussianBlur(core, (0, 0), 2.8); a = (glow * 420 + core * 235) * keep
    c = np.array(C["glow"], np.float32) * (1 - core[..., None]) + np.array(C["core"], np.float32) * core[..., None]; save(rgba(c, a * shell_a / 255), f"o{j + 1}", crop=False)
# the light inside: the spirals flare up, the black stays black
cy = Y(C["egg_top"] + 0.52 * (C["egg_low"] - C["egg_top"])); rr = np.hypot((xx - C["cx"]) / (0.55 * C["egg_w"] * k), (yy - cy) / (0.55 * (C["egg_low"] - C["egg_top"]) * k)); hs = cv2.GaussianBlur(hot.astype(np.float32), (0, 0), 0.8); halo = cv2.GaussianBlur(hot.astype(np.float32), (0, 0), 7)
save(rgba(np.zeros((H, W, 3)) + C["light"], np.clip(1.15 - 0.75 * rr, 0, 1) * np.clip(hs * 0.85 + halo * 0.42, 0, 1) * 255 * shell_a / 255), "inner", crop=False)
for i in range(1, len(seeds) + 1):
    m = labels == i
    if m.sum() < 30: continue
    e = cv2.dilate((find_boundaries(m, mode="inner") & inner).astype(np.uint8), np.ones((3, 3), np.uint8)).astype(bool) & m; q = rgb.copy(); q[e] = q[e] * 0.35 + np.array(C["edge"]) * 0.65
    save(rgba(q, shell_a * m), f"p{i:02d}"); ys, xs_ = np.nonzero(m); meta["pieces"].append({"id": f"p{i:02d}", "cx": float(xs_.mean()), "cy": float(ys.mean()), "n": int(m.sum())})
lo = Y(C["egg_low"]); tp = Y(C["egg_top"]); mid = lambda t: round(tp + t * (lo - tp))
meta.update(piece_count=len(meta["pieces"]), top=top, cx=C["cx"], floor=C["floor"], es=C["es"], pivot=[C["cx"], round(Y(C["roll_y"]))], mid=[C["cx"], mid(0.45)], burst=[C["cx"], mid(0.55)], low=mid(0.75), stand=True, reflect={"back_line": round(Y(C["shell_line"]), 1)})
json.dump(meta, open(os.path.join(out, "egg.json"), "w"), indent=1)
v = Image.new("RGB", (W * 5, H), tuple(C.get("view_bg", [40, 22, 16])))
def put(i, names, bg=None):
    c = Image.new("RGBA", (W, H), tuple(bg) + (255,) if bg else (0, 0, 0, 0))
    for nm in names: c.alpha_composite(Image.open(os.path.join(out, nm + ".webp")).convert("RGBA"), (P[nm]["x"], P[nm]["y"]))
    v.paste(c.convert("RGB"), (i * W, 0), c)
put(0, ["shell", "pile_front", "pile_wet"]); put(1, ["shell", "inner", "o1", "pile_front"]); put(2, ["shell", "inner", "o2", "pile_front"]); put(3, ["shell", "inner", "o3", "pile_front"]); put(4, ["pile_front", "pile_wet"], [150, 170, 190])
v.save(rel(C["view"])); print(len(meta["pieces"]), "pieces", {n: P[n] for n in ("shell", "pile_front", "pile_front_r", "pile_wet")}, meta["pivot"], meta["reflect"])
