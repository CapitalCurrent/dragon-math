"""Rough flame and fire-jet shapes on black for the engine to paint from (12/25). Asked in words alone it adds logs, or
a face ("tongue of fire").   fire_init.py <out_dir>  -> flame_i0..3.png (832x1216), jet_i0..1.png (1216x640)"""
import os, sys
import numpy as np
from PIL import Image
from scipy import ndimage
out = sys.argv[1]; rng = np.random.default_rng(12)
def ramp(v):      # heat 0..1 -> black, red, orange, yellow, near white
    xs = [0, .18, .4, .62, .82, 1]; c = np.array([[0, 0, 0], [120, 18, 0], [240, 84, 6], [255, 160, 30], [255, 222, 110], [255, 250, 214]], float)
    return np.stack([np.interp(v, xs, c[:, k]) for k in range(3)], -1).astype("uint8")
def noise(h, w, s, sy): return ndimage.gaussian_filter(rng.standard_normal((h, w)), (sy, s)) * np.sqrt(s * sy) * 3.5
for i in range(4):
    H, W = 1216, 832; y, x = np.mgrid[0:H, 0:W]; t = 1 - y / (H - 60); n1, n2 = noise(H, W, 40, 90), noise(H, W, 18, 60); v = np.zeros((H, W))
    for cx, top, wd in [(0, .93, 1.0), (-.42 - .1 * i % .2, .52 + .08 * (i % 3), .62), (.44, .60 - .07 * (i % 2), .6)]:
        u = np.clip(t / top, 0, 2); half = 205 * wd * np.clip(u + .1, 0, 1) ** .22 * np.clip(1 - u, 0, 1) ** .8 + 1e-3
        mid = W / 2 + cx * 230 * (1 - .35 * u) + 46 * np.sin(u * 5 + i * 1.7 + cx) * u + 34 * n1 * u
        v = np.maximum(v, np.where(u < 1, np.clip(1.12 - np.abs(x - mid) / half, 0, 1) * (1 - .55 * u) ** .55, 0))
    v = np.clip(v * (1 + .30 * n2), 0, 1) * np.clip((H - 40 - y) / 60, 0, 1); Image.fromarray(ramp(ndimage.gaussian_filter(v, 3))).save(os.path.join(out, f"flame_i{i}.png"))
for i in range(2):
    H, W = 640, 1216; y, x = np.mgrid[0:H, 0:W]; u = (x - 30) / (W - 90); n1, n2 = noise(H, W, 80, 26), noise(H, W, 46, 16)
    half = 26 + 190 * np.clip(u, 0, 1) ** .85; mid = H / 2 + 26 * n1 * np.clip(u, 0, 1)
    v = np.where((u > 0), np.clip(1.15 - np.abs(y - mid) / half, 0, 1), 0) * np.clip((1.02 - u) / .22, 0, 1) ** .6 * (1 - .3 * np.clip(u, 0, 1)); v = np.clip(v * (1 + .36 * n2), 0, 1)
    Image.fromarray(ramp(ndimage.gaussian_filter(v, 3))).save(os.path.join(out, f"jet_i{i}.png"))
