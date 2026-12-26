"""Frost Wing puppet: cut one age of the dragon into the parts the page moves (2026-12-19, step 3).

    rig_age.py <config.json>

Generalises rig_kid.py (step 2) to every age. The config holds the cut lines measured on that age's picture
(paths are relative to tools/dragon-morph). The picture faces LEFT; the page mirrors it.

Every part is a full-canvas cut, so at rest the layers add back up to the painting exactly:
  farwing (behind) = the far wing (older ages), with a hidden root that runs on under the body
  wing             = the near wing + a hidden root (nearest wing colour), so a flap or a grow never opens a gap
  base             = the body without wings, head, jaw and tail curl
  tail             = the tail curl, fading into the base over a short overlap
  head             = head + ear, fading into the neck; jaw and antlers cut out; the dark inside of the mouth
                     sits under the jaw, and the skull under the antler roots is filled in
  jaw              = the lower jaw, hinged at the mouth corner
  eye_shut         = the closed eye(s), laid over the head for a blink
  antler           = both antlers, on top of the head, so they can grow
Also writes, for the part-by-part growing and the age change:
  <part>_deep.webp = the same part a little deeper blue with a few more glints (cross-faded in as she grows;
                     same pixels, same shape, so it can never show a double image)
  glow.webp        = her white silhouette, for the frost-swirl age change
  rig.json         = boxes, pivots, mouth line, fangs, marks, feet, sparkle points
"""
import json, os, sys
import numpy as np, cv2
from PIL import Image
from scipy import ndimage

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))   # tools/dragon-morph


def rel(p):
    return p if os.path.isabs(p) else os.path.join(HERE, p)


def save_part(rgb, a, name, out, parts, deep=True):
    a = np.clip(a, 0, 255).astype(np.uint8)
    ys, xs = np.nonzero(a > 2)
    x0, y0 = max(0, xs.min() - 2), max(0, ys.min() - 2)
    x1, y1 = min(a.shape[1], xs.max() + 3), min(a.shape[0], ys.max() + 3)
    crop_rgb, crop_a = rgb[y0:y1, x0:x1], a[y0:y1, x0:x1]
    Image.fromarray(np.dstack([crop_rgb, crop_a]), "RGBA").save(os.path.join(out, name + ".webp"), "WEBP", quality=90, method=6)
    if deep:
        Image.fromarray(np.dstack([deepen(crop_rgb, crop_a, seed=len(name) * 7 + x0), crop_a]), "RGBA").save(
            os.path.join(out, name + "_deep.webp"), "WEBP", quality=88, method=6)
    parts[name] = {"x": int(x0), "y": int(y0), "w": int(x1 - x0), "h": int(y1 - y0)}


# per dragon ("theme" in the config; Frost's values are the defaults): the twin that fades in as she grows, her
# silhouette for the age change, the dark of her mouth, and which pixels may twinkle
THEME = "frost"
GLOW = {"frost": (236, 250, 255), "ember": (255, 226, 168)}
MAW = {"frost": ([42, 24, 64], [122, 51, 88]), "ember": ([38, 10, 8], [168, 52, 24])}


def scale_mask(hsv):
    """Her own scales (not belly, claws or eyes): where a glint may sit."""
    h, s, v = (hsv[..., i].astype(int) for i in range(3))
    if THEME == "ember":
        return (v > 28) & (v < 120) & ~((s > 120) & ((h < 20) | (h > 168)))
    return (s > 70) & (np.abs(h - 102) < 22)


def deepen_ember(rgb, a, seed=0):
    """Hotter lava: the red and orange cells burn brighter and yellower at their hearts, with a soft glow spilling on
    the scales beside them; the charcoal turns a little blacker; a sprinkle of tiny ember glints."""
    hsv = cv2.cvtColor(rgb, cv2.COLOR_RGB2HSV).astype(np.float32); h, s, v = hsv[..., 0], hsv[..., 1], hsv[..., 2]
    red = np.clip((s - 120) / 60, 0, 1) * np.clip((v - 95) / 60, 0, 1) * ((h < 22) | (h > 170))
    f = rgb.astype(np.float32); hot = red[..., None]
    lit = np.clip(f * np.array([1.16, 1.22, 1.0]) + np.array([14, 12, 0]) * np.clip((v - 150) / 90, 0, 1)[..., None], 0, 255)
    dark = f * (0.90 + 0.10 * np.clip((v - 110) / 60, 0, 1))[..., None]
    out = lit * hot + dark * (1 - hot)
    spill = cv2.GaussianBlur((red * np.clip((v - 170) / 60, 0, 1)).astype(np.float32), (0, 0), 9)[..., None]
    out = out + np.array([95, 32, 6]) * spill * (1 - hot)
    rng = np.random.default_rng(seed); ys, xs = np.nonzero(scale_mask(cv2.cvtColor(rgb, cv2.COLOR_RGB2HSV)) & (a > 250)); n = int(len(xs) / 5200)
    if n:
        g = np.zeros(a.shape, np.float32)
        for i in rng.choice(len(xs), size=n, replace=False): cv2.circle(g, (int(xs[i]), int(ys[i])), int(rng.integers(1, 3)), 1.0, -1, cv2.LINE_AA)
        g = np.clip(cv2.GaussianBlur(g, (0, 0), 1.2) * 1.6, 0, 1)[..., None]
        out = out * (1 - 0.8 * g) + np.array([255, 170, 70]) * 0.8 * g
    return np.clip(out, 0, 255).astype(np.uint8)


def deepen(rgb, a, seed=0):
    """A little deeper, richer ice blue on the blue scales (belly, antlers, eyes and mouth untouched), with a
    sprinkle of soft white glints: the look she grows toward before the next painting takes over."""
    if THEME == "ember":
        return deepen_ember(rgb, a, seed)
    hsv = cv2.cvtColor(rgb, cv2.COLOR_RGB2HSV).astype(np.float32)   # H 0..180
    h, s, v = hsv[..., 0], hsv[..., 1], hsv[..., 2]
    blue = np.clip((s - 45) / 40, 0, 1) * np.clip(1 - np.abs(h - 102) / 22, 0, 1)
    hsv[..., 0] = h + 3 * blue
    hsv[..., 1] = np.clip(s * (1 + 0.20 * blue), 0, 255)
    hsv[..., 2] = np.clip(v * (1 - 0.09 * blue), 0, 255)
    out = cv2.cvtColor(hsv.astype(np.uint8), cv2.COLOR_HSV2RGB).astype(np.float32)
    rng = np.random.default_rng(seed)
    H, W = a.shape
    n = int((blue > 0.6).sum() / 2600)
    ys, xs = np.nonzero((blue > 0.6) & (a > 250))
    if n and len(xs):
        pick = rng.choice(len(xs), size=min(n, len(xs)), replace=False)
        g = np.zeros((H, W), np.float32)
        for i in pick:
            cv2.circle(g, (int(xs[i]), int(ys[i])), int(rng.integers(1, 3)), 1.0, -1, cv2.LINE_AA)
        g = np.clip(cv2.GaussianBlur(g, (0, 0), 1.1) * 1.6, 0, 1)[..., None]
        out = out * (1 - 0.85 * g) + np.array([240, 252, 255]) * 0.85 * g
    return np.clip(out, 0, 255).astype(np.uint8)


def band_assign(part, other_core, solid, width):
    """Give the soft rim just outside a SAM mask to the part when it is nearer the part than the other core."""
    band = cv2.dilate(part.astype(np.uint8), np.ones((width, width), np.uint8)).astype(bool) & solid & ~part
    d_part = ndimage.distance_transform_edt(~part)
    d_other = ndimage.distance_transform_edt(~other_core)
    return part | (band & (d_part < d_other))


def root_fill(rgb, alpha, part, under, pivot, near, radius, yy, xx, below=None):
    """Pixels of `under` near the part (and near its pivot) take the colour of the nearest part pixel."""
    dist = ndimage.distance_transform_edt(~part)
    # colour from the nearest SOLID part pixel: the cut's faint edge pixels carry near-black colour
    _, (iy, ix) = ndimage.distance_transform_edt(~(part & (alpha >= 250)), return_indices=True)
    px, py = pivot
    root = under & ~part & (dist < near) & (((xx - px) ** 2 + (yy - py) ** 2) < radius ** 2)
    if below is not None:      # nothing hidden further below the hinge than this: a high flap would swing it out
        root &= (yy < py + below) | (dist < 14)      # (a thin strip stays: no hairline of light along the seam)
    out = rgb.copy(); out[root] = rgb[iy[root], ix[root]]
    out = np.where(root[..., None], cv2.GaussianBlur(out, (0, 0), 2), out).astype(np.uint8)
    a = alpha * part; a[root] = 255
    return out, a


def main(cfg_path):
    global THEME
    cfg = json.load(open(cfg_path)); THEME = cfg.get("theme", "frost")
    out = rel(cfg["out"]); os.makedirs(out, exist_ok=True)
    pic = np.asarray(Image.open(rel(cfg["picture"])).convert("RGBA"))
    rgb = pic[:, :, :3].copy()
    alpha = np.clip(pic[:, :, 3].astype(np.float32) * 255 / 248, 0, 255)   # BiRefNet tops out at ~250
    H, W = alpha.shape
    yy, xx = np.mgrid[0:H, 0:W]
    solid = alpha > 2
    opaque = alpha >= 235
    poly = lambda pts: cv2.fillPoly(np.zeros((H, W), np.uint8), [np.array(pts, np.int32)], 1).astype(bool)
    side = lambda cut: (xx * cut["n"][0] + yy * cut["n"][1]).astype(np.float32)   # distance along the cut's normal

    def load_mask(key):
        m = np.asarray(Image.open(rel(cfg[key])).convert("L")) > 127
        return ndimage.binary_fill_holes(m) & solid

    # ---- wings ----
    wing = load_mask("wing_mask")
    if cfg.get("wing_add"):
        for pts in cfg["wing_add"]:
            wing |= poly(pts) & solid
    keep_out = np.zeros((H, W), bool)
    for pts in cfg.get("wing_keep_out", []):
        keep_out |= poly(pts)
    wing &= ~keep_out
    wing = band_assign(wing, opaque & ~cv2.dilate(wing.astype(np.uint8), np.ones((9, 9), np.uint8)).astype(bool), solid, 11)
    wing &= ~keep_out
    far = np.zeros((H, W), bool)
    if cfg.get("far_wing_mask"):
        far = load_mask("far_wing_mask") & ~wing
        for pts in cfg.get("far_add", []):
            far |= poly(pts) & solid & ~wing
        far = band_assign(far, opaque & ~wing & ~cv2.dilate(far.astype(np.uint8), np.ones((9, 9), np.uint8)).astype(bool), solid & ~wing, 9)
        far &= ~keep_out
    # bits of wing that SAM left out (a claw on the wing's top, specks on its edge) are islands that touch no
    # body: give each to the wing it is nearest, or they would stay behind on the body when the wing moves
    lbl, n = ndimage.label(solid & ~(wing | far))
    if n > 1:
        sizes = ndimage.sum(np.ones_like(lbl), lbl, range(1, n + 1))
        main = int(np.argmax(sizes)) + 1
        d_w = ndimage.distance_transform_edt(~wing)
        d_f = ndimage.distance_transform_edt(~far) if far.any() else np.full((H, W), 1e9)
        moved = 0
        for i in range(1, n + 1):
            if i == main: continue
            isl = lbl == i
            dw, df = d_w[isl].min(), d_f[isl].min()
            if min(dw, df) <= 15:
                (wing if dw <= df else far)[isl] = True; moved += int(isl.sum())
        print("wing islands moved:", moved, "px")
    wings = wing | far

    # ---- head, jaw, antlers, tail ----
    neck, tcut = cfg["neck"], cfg["tail_cut"]
    jaw = poly(cfg["mouth"] + cfg["jaw_rest"]) & solid & ~wings
    head_reg = solid & ~wings & poly(cfg["head_poly"]) & (side(neck) < neck["c"] + neck["w"])
    head_ramp = np.clip((neck["c"] + neck["w"] - side(neck)) / neck["w"], 0, 1)
    tail_reg = solid & ~wings & poly(cfg["tail_poly"]) & (side(tcut) < tcut["c"] + tcut["w"])
    tail_ramp = np.clip((tcut["c"] + tcut["w"] - side(tcut)) / tcut["w"], 0, 1)
    antler = load_mask("antler_mask") & head_reg & (side(neck) < neck["c"])
    head_core = head_reg & ~antler & opaque & ~jaw
    antler = band_assign(antler, head_core & ~cv2.dilate(antler.astype(np.uint8), np.ones((7, 7), np.uint8)).astype(bool), head_reg, 9)

    parts = {}
    # pivots: measured, or "auto" = where the part meets the body
    P = dict(cfg["pivots"])
    touch = lambda part, other: part & cv2.dilate(other.astype(np.uint8), np.ones((7, 7), np.uint8)).astype(bool)
    cen = lambda m: [int(round(xx[m].mean())), int(round(yy[m].mean()))]
    body_core = opaque & ~wings
    auto = {"wing": lambda: cen(touch(wing, body_core & ~far)),
            "farwing": lambda: cen(touch(far, body_core)),
            "antler": lambda: cen(touch(antler, head_core)),
            "tail": lambda: cen(tail_reg & (np.abs(side(tcut) - tcut["c"]) < 3)),
            "head": lambda: cen(head_reg & (np.abs(side(neck) - neck["c"]) < 3)),
            "jaw": lambda: list(cfg["mouth"][-1])}
    for k, f in auto.items():
        if P.get(k, "auto") == "auto" and (k != "farwing" or far.any()):
            P[k] = f()
    P.setdefault("headscale", P["head"])
    if far.any():
        f_rgb, f_a = root_fill(rgb, alpha, far, (alpha >= 250) & ~far, P["farwing"], *cfg.get("far_root", [60, 140]), yy, xx, cfg.get("root_below"))
        if cfg.get("far_head"):
            # the far wing runs on behind her head and chin, so a nod or a smaller head never bares its cut edge.
            # The colour comes from well inside the wing: its rim beside the head is dark with the head's outline
            hd = cv2.dilate((head_reg | jaw).astype(np.uint8), np.ones((17, 17), np.uint8)).astype(bool)
            core = far & (alpha >= 250) & ~hd
            d, (iy, ix) = ndimage.distance_transform_edt(~core, return_indices=True)
            hid = (d < 90) & ((far & hd) | poly(cfg["far_head"]) & (cv2.erode(((head_reg | jaw) & (alpha >= 250)).astype(np.uint8), np.ones((5, 5), np.uint8)) > 0)
                               | (cv2.dilate(far.astype(np.uint8), np.ones((9, 9), np.uint8)).astype(bool) & (head_reg | jaw) & (alpha >= 250)))   # (no hairline between the two)
            f = f_rgb.copy(); f[hid] = rgb[iy[hid], ix[hid]]
            f_rgb = np.where(hid[..., None], cv2.GaussianBlur(f, (0, 0), 2.5), f).astype(np.uint8)
            f_a[hid & (alpha >= 250)] = 255
        save_part(f_rgb, f_a, "farwing", out, parts)
    w_rgb, w_a = root_fill(rgb, alpha, wing, (alpha >= 250) & ~wings, P["wing"], *cfg.get("wing_root", [70, 150]), yy, xx, cfg.get("root_below"))
    save_part(w_rgb, w_a, "wing", out, parts)

    base_a = alpha.copy()
    base_a[wings] = 0
    base_a[head_reg & (side(neck) < neck["c"])] = 0
    base_a[jaw] = 0
    base_a[tail_reg & (side(tcut) < tcut["c"])] = 0
    save_part(rgb, base_a, "base", out, parts)
    save_part(rgb, alpha * tail_reg * tail_ramp, "tail", out, parts)

    # head: jaw and antlers cut out; under the jaw the dark inside of the mouth (3 px inside the jaw, so it
    # never shows past the chin at rest); under the antler roots the skull, filled from the nearest head colour
    head_a = alpha * head_reg * head_ramp
    head_a[jaw] = 0
    head_a[antler] = 0
    h_rgb = rgb.copy()
    dist, (iy, ix) = ndimage.distance_transform_edt(~head_core, return_indices=True)
    ax, ay = P["antler"]
    roots = antler & (alpha >= 250) & (dist < cfg.get("antler_root", 26)) & (((xx - ax) ** 2 + (yy - ay) ** 2) < cfg.get("antler_root_r", 90) ** 2)
    h_rgb[roots] = rgb[iy[roots], ix[roots]]
    h_rgb = np.where(roots[..., None], cv2.GaussianBlur(h_rgb, (0, 0), 2.5), h_rgb).astype(np.uint8)
    head_a[roots] = 255
    inside = cv2.erode(jaw.astype(np.uint8), np.ones((7, 7), np.uint8)).astype(bool)
    m0, m1 = cfg["mouth_fill"]
    t = np.clip((yy - m0) / max(1, m1 - m0), 0, 1)[..., None]
    mouth_rgb = (np.array(MAW[THEME][0]) * (1 - t) + np.array(MAW[THEME][1]) * t).astype(np.uint8)
    h_rgb = np.where(inside[..., None], mouth_rgb, h_rgb)
    head_a[inside] = 255
    save_part(h_rgb, head_a, "head", out, parts)
    save_part(rgb, alpha * jaw, "jaw", out, parts)
    save_part(rgb, alpha * antler, "antler", out, parts)

    # closed eye(s): each painted crop back down to canvas scale, in a feathered ellipse
    e_rgb = rgb.copy(); e_a = np.zeros((H, W), np.float32)
    for e in cfg["eyes"]:
        x0, y0, x1, y1 = e["box"]
        shut = np.asarray(Image.open(rel(e["img"])).convert("RGB").resize((x1 - x0, y1 - y0), Image.LANCZOS))
        e_rgb[y0:y1, x0:x1] = shut
        cx, cy, rx, ry = e["ell"]
        ell = cv2.ellipse(np.zeros((H, W), np.float32), (cx, cy), (rx, ry), e.get("angle", 0), 0, 360, 1.0, -1)
        e_a = np.maximum(e_a, cv2.GaussianBlur(ell, (0, 0), max(2, rx / 16)))
    save_part(e_rgb, e_a * 255 * solid, "eye_shut", out, parts)

    # her white silhouette for the age change
    g = cv2.GaussianBlur(cv2.dilate((alpha / 255).astype(np.float32), np.ones((5, 5), np.uint8)), (0, 0), 3)
    g_rgb = np.full((H, W, 3), GLOW[THEME], np.uint8)
    save_part(g_rgb, np.clip(g * 255, 0, 255), "glow", out, parts, deep=False)

    # where she stands: between the hind feet, on the lowest opaque row
    rows = np.nonzero(opaque.any(axis=1))[0]
    feet = [int(cfg["feet_x"]), int(rows.max()) - 6]     # claws sink a hair into the floor line
    ys, xs = np.nonzero(solid)
    bbox = [int(xs.min()), int(ys.min()), int(xs.max()), int(ys.max())]

    # twinkle points on the blue scales (not the cream belly), per part, so they ride with it
    hsv = cv2.cvtColor(rgb, cv2.COLOR_RGB2HSV)
    scales = scale_mask(hsv)
    rng = np.random.default_rng(11)

    def pick(mask, n, gap):
        m = cv2.erode(mask.astype(np.uint8), np.ones((9, 9), np.uint8)).astype(bool) & scales
        ys, xs = np.nonzero(m); pts = []
        for i in rng.permutation(len(xs)):
            q = (int(xs[i]), int(ys[i]))
            if all((q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2 > gap * gap for p in pts):
                pts.append(q)
                if len(pts) >= n: break
        return pts
    eye_zone = np.zeros((H, W), bool)
    for e in cfg["eyes"]:
        cx, cy, rx, ry = e["ell"]; eye_zone |= ((xx - cx) / (rx * 1.5)) ** 2 + ((yy - cy) / (ry * 1.5)) ** 2 < 1
    unit = (bbox[3] - bbox[1]) / 30
    spark = {"base": pick(base_a > 250, 40, unit * 1.6), "wing": pick(wing & opaque, 18, unit * 2),
             "head": pick(head_core & ~eye_zone & ~poly(cfg["mouth"] + cfg["jaw_rest"]), 10, unit * 1.4)}

    fangs = " ".join("M{} {} L{} {} L{} {} Z".format(*[round(v, 1) for q in f for v in q]) for f in cfg.get("fangs", []))
    order = (["farwing"] if far.any() else []) + ["wing", "base", "tail", "head", "jaw", "eye_shut", "antler"]
    rig_json = {"canvas": [W, H], "parts": parts, "pivots": P, "mouth_line": cfg["mouth"], "marks": cfg["marks"],
                "fangs": fangs, "feet": feet, "bbox": bbox, "spark": spark, "order": order, "glow": list(GLOW[THEME])}
    with open(os.path.join(out, "rig.json"), "w") as f:
        json.dump(rig_json, f, indent=1)

    # proof: the parts at rest must add back up to the painting
    canvas = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    for n in [o for o in order if o != "eye_shut"]:
        p = parts[n]
        canvas.alpha_composite(Image.open(os.path.join(out, n + ".webp")), (p["x"], p["y"]))
    c = np.asarray(canvas).astype(int); k = np.dstack([rgb, alpha.astype(np.uint8)]).astype(int)
    vis = (k[:, :, 3] > 200)
    d = np.abs(c[:, :, :3] - k[:, :, :3])[vis].max(axis=1)
    bad = np.zeros((H, W), bool); bad[vis] = d > 12
    dv = (np.asarray(Image.open(rel(cfg["picture"])).convert("RGB")) * 0.35).astype(np.uint8)
    dv[bad] = (255, 0, 0)
    Image.fromarray(dv).save(os.path.join(out, "_rest_diff.png"))
    print("rest check: pixels off by >12:", int((d > 12).sum()), "of", int(vis.sum()),
          "| alpha holes:", int(((c[:, :, 3] < 200) & vis).sum()), "| feet", feet, "| bbox", bbox)
    print({n: (p["w"], p["h"]) for n, p in parts.items()})
    # debug view: every part tinted on a dark ground
    tint = {"farwing": (120, 80, 255), "wing": (255, 90, 90), "base": (90, 200, 120), "tail": (255, 200, 60),
            "head": (90, 160, 255), "jaw": (255, 120, 255), "antler": (255, 255, 255)}
    view = Image.new("RGBA", (W, H), (16, 24, 40, 255))
    for n in [o for o in order if o != "eye_shut"]:
        p = parts[n]; im = np.asarray(Image.open(os.path.join(out, n + ".webp"))).astype(np.float32)
        im[..., :3] = im[..., :3] * 0.45 + np.array(tint[n]) * 0.55
        view.alpha_composite(Image.fromarray(im.astype(np.uint8), "RGBA"), (p["x"], p["y"]))
    dv = cv2.cvtColor(np.asarray(view.convert("RGB")), cv2.COLOR_RGB2BGR).copy()
    for k, q in P.items():
        cv2.circle(dv, (int(q[0]), int(q[1])), 7, (0, 0, 0), -1); cv2.circle(dv, (int(q[0]), int(q[1])), 5, (0, 255, 255), -1)
        cv2.putText(dv, k, (int(q[0]) + 8, int(q[1]) - 6), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (255, 255, 255), 1, cv2.LINE_AA)
    cv2.polylines(dv, [np.array(cfg["mouth"], np.int32)], False, (0, 0, 255), 2)
    cv2.circle(dv, tuple(int(v) for v in feet), 8, (255, 0, 255), -1)
    cv2.imwrite(os.path.join(out, "_parts_view.png"), dv)


if __name__ == "__main__":
    main(sys.argv[1])
