"""Any dragon's egg, ready for the puppet engine: shell, nest, cracks, inner light, pieces (12/25, from egg_break.py).
    egg_make.py <config.json>
config: work dir "nest" (full.png = egg + nest, empty.png = nest alone, egg_seen.png), "egg", "out", egg position
"at" and canvas "size" (egg px), "floor" (the row on the floor line), "es" (cave px per egg px), "line" = which painted
lines the shell breaks along ("dark" veins, "light" ferns), colours, and where the crack starts / the light climbs from.
The shell is the egg picture itself, unchanged. egg.json also carries what the engine needs: cx, floor, es, back_line."""
import importlib.util, json, os, sys
import numpy as np, cv2
from PIL import Image
from skimage.segmentation import find_boundaries
from skimage.graph import MCP_Geometric
HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
rel = lambda p: p if os.path.isabs(p) else os.path.join(HERE, p)
C = json.load(open(sys.argv[1])); N, out = rel(C["nest"]), rel(C["out"]); os.makedirs(out, exist_ok=True)
W, H = C["size"]; ex, ey = C["at"]; yy, xx = np.mgrid[0:H, 0:W]; meta = {"size": [W, H], "parts": {}, "pieces": []}; P = meta["parts"]
rgba = lambda rgb, a: Image.fromarray(np.dstack([np.clip(rgb, 0, 255).astype(np.uint8), np.clip(a, 0, 255).astype(np.uint8)]), "RGBA")


def save(im, name, crop=True):
    a = np.asarray(im)[:, :, 3]; ys, xs = np.nonzero(a > 2)
    b = (xs.min(), ys.min(), xs.max() + 1, ys.max() + 1) if crop else (0, 0, im.width, im.height)
    im.crop(b).save(os.path.join(out, name + ".webp"), "WEBP", quality=90, method=6)
    P[name] = {"x": int(b[0]), "y": int(b[1]), "w": int(b[2] - b[0]), "h": int(b[3] - b[1])}


def nest_cut(f):          # the painted nest without its white ground, at egg px
    c = os.path.join(N, os.path.splitext(f)[0] + "_nobg.png")
    if not os.path.exists(c):
        s = importlib.util.spec_from_file_location("ccgen", r"F:\Software Builds\ComfyUI_Windows_portable\cc-gen.py"); cg = importlib.util.module_from_spec(s); s.loader.exec_module(cg); cg.remove_bg(os.path.join(N, f), "birefnet-general")
    a = np.asarray(Image.open(c).convert("RGBA").resize((W, H), Image.LANCZOS)).astype(np.float32)
    al = np.clip((a[..., 3] - 40) * 255 / 190, 0, 255); solid = al > 200          # its own colour on the rim: no pale line
    _, idx = cv2.distanceTransformWithLabels((~cv2.erode(solid.astype(np.uint8), np.ones((3, 3), np.uint8)).astype(bool)).astype(np.uint8), cv2.DIST_L2, 5)
    from scipy import ndimage
    ix = ndimage.distance_transform_edt(~cv2.erode(solid.astype(np.uint8), np.ones((3, 3), np.uint8)).astype(bool), return_distances=False, return_indices=True)
    return np.where(solid[..., None], a[..., :3], a[..., :3][ix[0], ix[1]]), al


egg = np.asarray(Image.open(rel(C["egg"])).convert("RGBA")).astype(np.float32); rgb = np.zeros((H, W, 3), np.float32); shell_a = np.zeros((H, W), np.float32)
h, w = egg.shape[:2]; rgb[ey:ey + h, ex:ex + w] = egg[..., :3]; shell_a[ey:ey + h, ex:ex + w] = egg[..., 3]
save(rgba(rgb, shell_a), "shell")
b_rgb, b_a = nest_cut("empty.png"); b_a[yy < C["nest_top"]] = 0; save(rgba(b_rgb, b_a), "pile_back")
f_rgb, f_a = nest_cut("full.png"); ke3 = np.ones((3, 3), np.uint8)
f_a = np.maximum(f_a, b_a)                            # the two paintings share every stone outside the hole
if C.get("front_same", True): f_rgb = np.asarray(Image.open(os.path.join(N, "full.png")).convert("RGB").resize((W, H), Image.LANCZOS)).astype(np.float32); f_rgb = np.where((b_a < 250)[..., None], b_rgb, f_rgb)
seen = np.asarray(Image.open(os.path.join(N, "egg_seen.png")).convert("L").resize((W, H), Image.LANCZOS)).astype(np.float32) / 255
seen = cv2.dilate(seen, ke3, iterations=2)          # not the egg's own dark rim
f_a = f_a * (1 - np.clip(cv2.GaussianBlur(seen, (0, 0), 0.8) * 1.3, 0, 1)) * (yy > C["front_from"]); save(rgba(f_rgb, f_a), "pile_front")

L = cv2.GaussianBlur(rgb @ np.array([0.299, 0.587, 0.114], np.float32), (0, 0), 1.2); ke = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (17, 17))
ridge = (cv2.morphologyEx(L, cv2.MORPH_CLOSE, ke) - L) / 55 if C["line"] == "dark" else (L - cv2.morphologyEx(L, cv2.MORPH_OPEN, ke)) / 45
ridge = np.clip(ridge, 0, 1); inside = cv2.erode((shell_a > 128).astype(np.uint8), np.ones((9, 9), np.uint8)).astype(bool)
rng = np.random.default_rng(C.get("seed", 7)); cand = np.argwhere(inside & (ridge < 0.2)); rng.shuffle(cand); seeds = []
for y, x in cand:
    if all((y - a) ** 2 + (x - b) ** 2 >= C["gap"] ** 2 for a, b in seeds): seeds.append((y, x))
region = shell_a > 8; cost = np.where(region, 1.0 + 14.0 * ridge, np.inf); best = np.full((H, W), np.inf); labels = np.zeros((H, W), np.int32)
for i, (y, x) in enumerate(seeds):
    c, _ = MCP_Geometric(cost).find_costs([(y, x)]); q = c < best; best[q] = c[q]; labels[q] = i + 1
labels[~region] = 0
inner = cv2.erode((shell_a > 128).astype(np.uint8), np.ones((7, 7), np.uint8)).astype(bool); border = find_boundaries(labels, mode="thick") & inner
top, trunk = C["top"], C["trunk"]; d_top, d_trunk = np.hypot(xx - top[0], yy - top[1]), np.hypot(xx - trunk[0], yy - trunk[1]); vein = (ridge > 0.35) & inner
for k in range(3):
    core = np.clip(cv2.GaussianBlur((border & (d_top < C["crack_r"][k])).astype(np.float32), (0, 0), 0.9) * 1.7, 0, 1); glow = cv2.GaussianBlur(core, (0, 0), 2.8); f = (vein & (d_trunk < C["vein_r"][k])).astype(np.float32)
    fs, fh = cv2.GaussianBlur(f, (0, 0), 0.8), cv2.GaussianBlur(f, (0, 0), 3.0); a = fs * 110 + fh * 60 + glow * 420 + core * 235
    wt = np.clip(core + fs * 0.25, 0, 1)[..., None]; col = np.array(C["glow"], np.float32) * (1 - wt) + np.array(C["core"], np.float32) * wt
    save(rgba(col, a * shell_a / 255), f"o{k + 1}", crop=False)
cx, cy = C["cx"], ey + h * 0.52; r = np.hypot((xx - cx) / (w * 0.5), (yy - cy) / (h * 0.5))
save(rgba(np.zeros((H, W, 3)) + C["light"], np.clip(1 - r, 0, 1) ** 1.4 * 255 * shell_a / 255), "inner", crop=False)
for i in range(1, len(seeds) + 1):
    m = labels == i
    if m.sum() < 30: continue
    e = cv2.dilate((find_boundaries(m, mode="inner") & inner).astype(np.uint8), np.ones((3, 3), np.uint8)).astype(bool) & m; q = rgb.copy(); q[e] = q[e] * 0.35 + np.array(C["edge"]) * 0.65
    save(rgba(q, shell_a * m), f"p{i:02d}"); ys, xs = np.nonzero(m); meta["pieces"].append({"id": f"p{i:02d}", "cx": float(xs.mean()), "cy": float(ys.mean()), "n": int(m.sum())})
meta.update(piece_count=len(meta["pieces"]), top=top, trunk=trunk, cx=C["cx"], floor=C["floor"], es=C["es"], pivot=[C["cx"], ey + h - 14], mid=[C["cx"], round(ey + h * 0.45)], burst=[C["cx"], round(ey + h * 0.55)], low=round(ey + h * 0.75))
meta["reflect"] = {"back_line": C["back_line"]}
json.dump(meta, open(os.path.join(out, "egg.json"), "w"), indent=1)
v = Image.new("RGB", (W * 4, H), tuple(C.get("view_bg", [40, 22, 16])))
def put(k, names):
    c = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    for n in names: c.alpha_composite(Image.open(os.path.join(out, n + ".webp")).convert("RGBA"), (P[n]["x"], P[n]["y"]))
    v.paste(c.convert("RGB"), (k * W, 0), c)
put(0, ["pile_back", "shell", "pile_front"]); put(1, ["pile_back", "shell", "inner", "o2", "pile_front"]); put(2, ["pile_back", "shell", "inner", "o3", "pile_front"]); put(3, ["pile_back", "pile_front"])
v.save(os.path.join(N, "_view.png")); print(len(meta["pieces"]), "pieces", P["pile_front"], P["pile_back"])
