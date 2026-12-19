"""Frost Wing puppet: the frost egg's crack + shatter pieces, cut from the egg picture itself (2026-12-19).

    egg_break.py <egg_dir> <out_dir>

<egg_dir> holds egg.png (src/assets/art/egg-frost.webp as PNG, unchanged), shell_mask.png (SAM: the shell
without its snow pile), pile_501.png + hole.npy (the SDXL fill of the pile that was hidden behind the egg,
a x4 crop of PILE_BOX).

The shell is split by a watershed on its own brightness, so the break lines run along the white frost ferns
painted on it. Answers 1-2 light the ferns from the trunk up and open the cracks from the top; answer 3
breaks it into exactly those pieces.
Writes shell / pile_back / pile_front / inner / o1..o3 (glow + cracks per answer) / p00.. (pieces) .webp
and egg.json.
"""
import json, os, sys
import numpy as np, cv2
from PIL import Image
from skimage.segmentation import watershed, find_boundaries

PILE_BOX = (0, 240, 326, 400)
TOP = (140, 42)          # where the cracks start (the dragon pushes from the top)
TRUNK = (100, 322)       # the foot of the painted frost tree: the glow climbs from here
CRACK_R = [95, 190, 9999]
FERN_R = [125, 245, 9999]
PIECE_GAP = 56           # min distance between piece seeds (~18 pieces)


def rgba(rgb, a):
    return Image.fromarray(np.dstack([rgb.astype(np.uint8), np.clip(a, 0, 255).astype(np.uint8)]), "RGBA")


def save(im, name, out, meta, crop=True):
    a = np.asarray(im)[:, :, 3]
    ys, xs = np.nonzero(a > 2)
    x0, y0, x1, y1 = (xs.min(), ys.min(), xs.max() + 1, ys.max() + 1) if crop else (0, 0, im.width, im.height)
    im.crop((x0, y0, x1, y1)).save(os.path.join(out, name + ".webp"), "WEBP", quality=90, method=6)
    meta[name] = {"x": int(x0), "y": int(y0), "w": int(x1 - x0), "h": int(y1 - y0)}


def main(src, out):
    os.makedirs(out, exist_ok=True)
    egg = np.asarray(Image.open(os.path.join(src, "egg.png")).convert("RGBA")).astype(np.float32)
    rgb, alpha = egg[:, :, :3], egg[:, :, 3]
    H, W = alpha.shape
    yy, xx = np.mgrid[0:H, 0:W]
    sam = np.asarray(Image.open(os.path.join(src, "shell_mask.png"))) > 127
    shell_reg = cv2.dilate(sam.astype(np.uint8), np.ones((5, 5), np.uint8)).astype(bool) | (yy < 265)
    shell_a = alpha * shell_reg
    meta = {"size": [W, H], "parts": {}, "pieces": []}
    P = meta["parts"]

    save(rgba(rgb, shell_a), "shell", out, P)
    save(rgba(rgb, alpha * ~shell_reg), "pile_front", out, P)

    # the pile behind the egg: SDXL fill, background removed, only inside the hole
    from rembg import remove, new_session
    fill = Image.open(os.path.join(src, "pile_501.png")).convert("RGB")
    cut = remove(fill, session=new_session("birefnet-general"))
    bw, bh = PILE_BOX[2] - PILE_BOX[0], PILE_BOX[3] - PILE_BOX[1]
    cut = np.asarray(cut.resize((bw, bh), Image.LANCZOS)).astype(np.float32)
    hole = np.load(os.path.join(src, "hole.npy"))
    hole = cv2.dilate(hole.astype(np.uint8), np.ones((5, 5), np.uint8)).astype(bool)
    back_rgb = np.zeros((H, W, 3), np.float32); back_a = np.zeros((H, W), np.float32)
    back_rgb[PILE_BOX[1]:PILE_BOX[3], PILE_BOX[0]:PILE_BOX[2]] = cut[:, :, :3]
    back_a[PILE_BOX[1]:PILE_BOX[3], PILE_BOX[0]:PILE_BOX[2]] = cut[:, :, 3]
    soft_hole = cv2.GaussianBlur(hole.astype(np.float32), (0, 0), 1.5)
    save(rgba(back_rgb, back_a * soft_hole), "pile_back", out, P)

    # pieces: a geodesic Voronoi where crossing a bright fern line costs a lot, so the borders between
    # pieces settle on the painted frost ferns (a plain watershed on brightness gave 2 giant pieces)
    L = cv2.GaussianBlur(rgb @ np.array([0.299, 0.587, 0.114], np.float32), (0, 0), 1.2)
    ridge = np.clip((L - cv2.morphologyEx(L, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (13, 13)))) / 45, 0, 1)
    inside = cv2.erode((shell_a > 128).astype(np.uint8), np.ones((9, 9), np.uint8)).astype(bool)
    rng = np.random.default_rng(7)
    cand = np.argwhere(inside & (ridge < 0.2)); rng.shuffle(cand)
    seeds = []
    for y, x in cand:
        if all((y - sy) ** 2 + (x - sx) ** 2 >= PIECE_GAP ** 2 for sy, sx in seeds):
            seeds.append((y, x))
    from skimage.graph import MCP_Geometric
    region = shell_a > 8
    cost = np.where(region, 1.0 + 14.0 * ridge, np.inf)
    best = np.full((H, W), np.inf); labels = np.zeros((H, W), np.int32)
    for i, (y, x) in enumerate(seeds):
        c, _ = MCP_Geometric(cost).find_costs([(y, x)])
        better = c < best
        best[better] = c[better]; labels[better] = i + 1
    labels[~region] = 0
    meta["piece_count"] = len(seeds)

    # crack lines = the piece borders inside the shell (not its outline)
    inner = cv2.erode((shell_a > 128).astype(np.uint8), np.ones((7, 7), np.uint8)).astype(bool)
    border = find_boundaries(labels, mode="thick") & inner
    d_top = np.hypot(xx - TOP[0], yy - TOP[1])
    fern = (ridge > 0.3) & (yy > 55) & inner                     # the thin white ferns + snowflakes
    d_trunk = np.hypot(xx - TRUNK[0], yy - TRUNK[1])
    for k in range(3):
        core = (border & (d_top < CRACK_R[k])).astype(np.float32)
        core_glow = cv2.GaussianBlur(core, (0, 0), 2.6)
        f = (fern & (d_trunk < FERN_R[k])).astype(np.float32)
        f_soft = cv2.GaussianBlur(f, (0, 0), 0.7); f_halo = cv2.GaussianBlur(f, (0, 0), 2.8)
        a = np.clip(f_soft * 150 + f_halo * 150 + core_glow * 420 + core * 235, 0, 255)
        col = np.zeros((H, W, 3), np.float32)
        col[:] = (110, 210, 255)          # the ferns glow ice-cyan; the crack cores burn white
        white = np.clip(core * 1.0 + f_soft * 0.35, 0, 1)[..., None]
        col = col * (1 - white) + 255 * white
        save(rgba(col, a * (shell_a / 255)), f"o{k + 1}", out, P, crop=False)

    # inner light, brighter at each answer (the page sets its opacity)
    cx, cy = 128, 175
    r = np.hypot((xx - cx) / 125, (yy - cy) / 165)
    glow = np.clip(1 - r, 0, 1) ** 1.4
    col = np.zeros((H, W, 3), np.float32); col[:] = (190, 240, 255)
    save(rgba(col, glow * 255 * (shell_a / 255)), "inner", out, P, crop=False)

    # the pieces, each with a lit broken edge (ice shards catch the light)
    for i in range(1, len(seeds) + 1):
        m = labels == i
        if m.sum() < 30:
            continue
        edge = find_boundaries(m, mode="inner") & inner
        edge = cv2.dilate(edge.astype(np.uint8), np.ones((2, 2), np.uint8)).astype(bool) & m
        prgb = rgb.copy(); prgb[edge] = prgb[edge] * 0.35 + np.array([215, 245, 255]) * 0.65
        name = f"p{i:02d}"
        save(rgba(prgb, shell_a * m), name, out, P)
        ys, xs = np.nonzero(m)
        meta["pieces"].append({"id": name, "cx": float(xs.mean()), "cy": float(ys.mean()), "n": int(m.sum())})

    meta["top"], meta["trunk"] = TOP, TRUNK
    with open(os.path.join(out, "egg.json"), "w") as f:
        json.dump(meta, f, indent=1)

    # proof: the pieces + the pile add back up to the egg picture
    canvas = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    for n in ["pile_back"] + [p["id"] for p in meta["pieces"]] + ["pile_front"]:
        q = P[n]; canvas.alpha_composite(Image.open(os.path.join(out, n + ".webp")), (q["x"], q["y"]))
    c = np.asarray(canvas).astype(int); vis = alpha > 200
    d = np.abs(c[:, :, :3] - rgb.astype(int))[vis].max(axis=1)
    print(f"{len(meta['pieces'])} pieces | rest check: pixels off by >16: {int((d > 16).sum())} of {int(vis.sum())}"
          f" | holes: {int(((c[:, :, 3] < 200) & vis).sum())}")
    dbg = rgb.astype(np.uint8).copy(); dbg[find_boundaries(labels, mode="thick")] = (255, 40, 40)
    Image.fromarray(dbg).resize((W * 2, H * 2), Image.NEAREST).save(os.path.join(src, "_pieces_view.png"))


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
