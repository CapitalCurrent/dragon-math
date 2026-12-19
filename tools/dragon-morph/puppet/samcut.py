"""SAM 2.1 cut-outs from tap points (CPU, ~5 s). Part of the Frost Wing puppet tools (2026-12-19).

    samcut.py <image> <out_dir> <name> "x,y x,y ..." ["nx,ny ..."]   positive points, then "not this" points
    -> <out_dir>/<name>_mask.png (white = part, largest connected piece only) + <name>_cut.png (RGBA, full size)

As a module: cut(img_path, pos, neg) -> bool mask (H, W).
"""
import os, sys
import numpy as np
from PIL import Image

NODE = r"F:\Software Builds\ComfyUI_Windows_portable\ComfyUI\custom_nodes\ComfyUI-SAM2"
CKPT = r"F:\Software Builds\ComfyUI_Windows_portable\ComfyUI\models\sam2\sam2.1_hiera_large.pt"
_pred = {"p": None, "img": None}


def _predictor():
    if _pred["p"] is None:
        sys.path.insert(0, NODE)
        from hydra import initialize_config_dir
        from hydra.core.global_hydra import GlobalHydra
        from sam2.build_sam import build_sam2
        from sam2.sam2_image_predictor import SAM2ImagePredictor
        if GlobalHydra().is_initialized():
            GlobalHydra.instance().clear()
        initialize_config_dir(config_dir=os.path.join(NODE, "sam2_configs"), version_base=None)
        _pred["p"] = SAM2ImagePredictor(build_sam2("sam2_1_hiera_large.yaml", CKPT, device="cpu"))
    return _pred["p"]


def largest_piece(m):
    from scipy import ndimage
    lbl, n = ndimage.label(m)
    if n <= 1:
        return m
    sizes = ndimage.sum(m, lbl, range(1, n + 1))
    return lbl == (int(np.argmax(sizes)) + 1)


def cut(img_path, pos, neg=(), keep_largest=True):
    p = _predictor()
    im = Image.open(img_path).convert("RGB")
    if _pred["img"] != img_path:
        p.set_image(np.asarray(im)); _pred["img"] = img_path
    pts = np.array(list(pos) + list(neg), dtype=np.float32)
    lab = np.array([1] * len(pos) + [0] * len(neg), dtype=np.int32)
    masks, scores, _ = p.predict(point_coords=pts, point_labels=lab, multimask_output=(len(pos) == 1 and not neg))
    m = masks[int(np.argmax(scores))] > 0.5
    return largest_piece(m) if keep_largest else m


def _pts(s):
    return [tuple(float(v) for v in p.split(",")) for p in s.split()] if s else []


if __name__ == "__main__":
    img, out, name = sys.argv[1], sys.argv[2], sys.argv[3]
    pos, neg = _pts(sys.argv[4]), _pts(sys.argv[5] if len(sys.argv) > 5 else "")
    os.makedirs(out, exist_ok=True)
    m = cut(img, pos, neg)
    Image.fromarray((m * 255).astype("uint8")).save(os.path.join(out, f"{name}_mask.png"))
    rgb = np.asarray(Image.open(img).convert("RGB"))
    Image.fromarray(np.dstack([rgb, (m * 255).astype("uint8")]), "RGBA").save(os.path.join(out, f"{name}_cut.png"))
    ys, xs = np.nonzero(m)
    print(f"{name}: {int(m.sum())} px, box {xs.min()},{ys.min()}-{xs.max()},{ys.max()}")
